import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import { authOptions } from '@/lib/auth';
import { Comment } from '@/lib/models/Comment';
import { Post } from '@/lib/models/Post';
import connectDB from '@/app/config/database';
import { moderateCommentSchema } from '@/lib/validations/blog';

function parseLegacyCommentId(id: string) {
  const match = id.match(/^legacy-([a-f0-9]{24})-(\d+)$/i);
  if (!match) return null;
  return { postId: match[1], index: parseInt(match[2], 10) };
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = moderateCommentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    await connectDB();

    const legacyTarget = parseLegacyCommentId(id);
    if (legacyTarget) {
      const result = await Post.updateOne(
        {
          _id: new mongoose.Types.ObjectId(legacyTarget.postId),
          [`comments.${legacyTarget.index}`]: { $exists: true },
        },
        {
          $set: {
            [`comments.${legacyTarget.index}.status`]: parsed.data.status,
          },
        },
        { strict: false }
      );
      if (result.matchedCount === 0) {
        return NextResponse.json(
          { error: 'Comment not found' },
          { status: 404 }
        );
      }
      return NextResponse.json({ _id: id, status: parsed.data.status });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Invalid comment ID' },
        { status: 400 }
      );
    }

    const updated = await Comment.findByIdAndUpdate(
      id,
      { status: parsed.data.status },
      { new: true }
    )
      .populate('author', 'name email')
      .populate('post', 'title slug')
      .lean();

    if (updated) {
      return NextResponse.json(updated);
    }

    // Fallback: embedded comment stored with its own _id on Post.comments
    const embeddedResult = await Post.updateOne(
      { 'comments._id': new mongoose.Types.ObjectId(id) },
      { $set: { 'comments.$.status': parsed.data.status } },
      { strict: false }
    );
    if (embeddedResult.matchedCount > 0) {
      return NextResponse.json({ _id: id, status: parsed.data.status });
    }

    return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
  } catch (error) {
    console.error('Error moderating comment:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const legacyTarget = parseLegacyCommentId(id);
    if (legacyTarget) {
      const post = await Post.findById(legacyTarget.postId);
      if (!post || !post.comments?.[legacyTarget.index]) {
        return NextResponse.json(
          { error: 'Comment not found' },
          { status: 404 }
        );
      }
      post.comments.splice(legacyTarget.index, 1);
      post.markModified('comments');
      await post.save();
      return NextResponse.json({ message: 'Comment deleted successfully' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Invalid comment ID' },
        { status: 400 }
      );
    }

    const deleted = await Comment.findByIdAndDelete(id);
    if (deleted) {
      await Comment.deleteMany({ parent: id });
      return NextResponse.json({ message: 'Comment deleted successfully' });
    }

    const pullResult = await Post.updateOne(
      { 'comments._id': new mongoose.Types.ObjectId(id) },
      { $pull: { comments: { _id: new mongoose.Types.ObjectId(id) } } }
    );

    if (pullResult.modifiedCount > 0) {
      return NextResponse.json({ message: 'Comment deleted successfully' });
    }

    return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
  } catch (error) {
    console.error('Error deleting comment:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
