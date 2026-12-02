import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import { authOptions } from '@/lib/auth';
import { Comment } from '@/lib/models/Comment';
import { Post } from '@/lib/models/Post';
import connectDB from '@/app/config/database';
import { createCommentSchema } from '@/lib/validations/blog';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const postId = searchParams.get('postId');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10)
    );

    const query: Record<string, unknown> = {};
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      query.status = status;
    }
    if (postId) {
      if (!mongoose.Types.ObjectId.isValid(postId)) {
        return NextResponse.json(
          { error: 'Invalid post ID' },
          { status: 400 }
        );
      }
      query.post = postId;
    }

    const comments = await Comment.find(query)
      .sort({ createdAt: -1 })
      .populate('author', 'name email')
      .populate('post', 'title slug')
      .lean();

    const normalizedComments = comments.map((c: any) => ({
      ...c,
      author: c.author || {
        name: c.guestName || 'Guest',
        email: c.guestEmail || '',
      },
    }));

    let legacyComments: Array<Record<string, unknown>> = [];
    const postQuery: Record<string, unknown> = {
      'comments.0': { $exists: true },
    };
    if (query.post) {
      postQuery._id = query.post;
    }

    const postsWithLegacyComments = await Post.find(postQuery)
      .select('title slug comments createdAt')
      .lean();

    legacyComments = postsWithLegacyComments.flatMap((postDoc: any) =>
      (postDoc.comments || [])
        .map((c: any, idx: number) => ({
          _id: c._id ? String(c._id) : `legacy-${postDoc._id}-${idx}`,
          content: c.comment,
          status: c.status || 'pending',
          source: 'legacy',
          createdAt: c.createdAt || postDoc.createdAt,
          author: {
            name: c.name || 'Anonymous',
            email: c.email || '',
          },
          post: {
            _id: String(postDoc._id),
            title: postDoc.title,
            slug: postDoc.slug,
          },
        }))
        .filter(
          (c: any) =>
            Boolean(c.content) && (!status || c.status === status)
        )
    );

    const allComments = [...normalizedComments, ...legacyComments].sort(
      (a: any, b: any) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const total = allComments.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const current = Math.min(page, pages);
    const paginatedComments = allComments.slice(
      (current - 1) * limit,
      current * limit
    );
    const pendingCount = allComments.filter(
      (c: any) => c.status === 'pending'
    ).length;

    return NextResponse.json({
      comments: paginatedComments,
      pendingCount,
      pagination: {
        total,
        pages,
        current,
      },
    });
  } catch (error) {
    console.error('Error fetching comments:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createCommentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { postId, content, parentId, name, email } = parsed.data;

    if (!name || !email) {
      return NextResponse.json(
        { error: 'Name and email are required to post a comment' },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return NextResponse.json({ error: 'Invalid post ID' }, { status: 400 });
    }

    if (parentId && !mongoose.Types.ObjectId.isValid(parentId)) {
      return NextResponse.json(
        { error: 'Invalid parent comment ID' },
        { status: 400 }
      );
    }

    await connectDB();

    const postExists = await Post.exists({
      _id: postId,
      published: { $ne: false },
    });
    if (!postExists) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    if (parentId) {
      const parentExists = await Comment.exists({
        _id: parentId,
        post: postId,
      });
      if (!parentExists) {
        return NextResponse.json(
          { error: 'Parent comment not found for this post' },
          { status: 404 }
        );
      }

      const reply = await Comment.create({
        post: new mongoose.Types.ObjectId(postId),
        guestName: name,
        guestEmail: email,
        content,
        parent: new mongoose.Types.ObjectId(parentId),
        status: 'pending',
      });

      return NextResponse.json(
        {
          _id: String(reply._id),
          content: reply.content,
          status: reply.status,
          createdAt: reply.createdAt,
          author: { name },
        },
        { status: 201 }
      );
    }

    const embeddedComment = {
      _id: new mongoose.Types.ObjectId(),
      name,
      email,
      comment: content,
      status: 'pending' as const,
      createdAt: new Date(),
    };

    await Post.updateOne(
      { _id: new mongoose.Types.ObjectId(postId) },
      { $push: { comments: embeddedComment } },
      { strict: false }
    );

    return NextResponse.json(
      {
        _id: String(embeddedComment._id),
        content: embeddedComment.comment,
        status: embeddedComment.status,
        createdAt: embeddedComment.createdAt,
        author: { name: embeddedComment.name },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating comment:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
