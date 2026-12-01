import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import { authOptions } from '@/lib/auth';
import { Post } from '@/lib/models/Post';
import { Comment } from '@/lib/models/Comment';
import connectDB from '@/app/config/database';
import { slugify } from '@/lib/utils/slugify';
import { deleteImages } from '@/lib/utils/deleteImages';
import {
  calculateReadingTime,
  updatePostSchema,
} from '@/lib/validations/blog';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid post ID' }, { status: 400 });
    }

    await connectDB();
    const post = await Post.findById(id).populate('author', 'name').lean();

    if (!post) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    const postRecord = post as { published?: boolean };
    if (postRecord.published === false) {
      const session = await getServerSession(authOptions);
      if (!session?.user || session.user.role !== 'admin') {
        return NextResponse.json({ error: 'Post not found' }, { status: 404 });
      }
    }

    return NextResponse.json(post);
  } catch (error) {
    console.error('Error fetching post:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid post ID' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updatePostSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await connectDB();

    const post = await Post.findById(id);
    if (!post) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    const {
      title,
      slug: requestedSlug,
      content,
      excerpt,
      featuredImage,
      result,
      category,
      tags,
      published,
      seo,
    } = parsed.data;

    if (requestedSlug !== undefined && requestedSlug.trim() !== '') {
      const normalizedSlug = slugify(requestedSlug);
      if (normalizedSlug && normalizedSlug !== post.slug) {
        const existingPost = await Post.findOne({
          slug: normalizedSlug,
          _id: { $ne: id },
        });
        if (existingPost) {
          return NextResponse.json(
            { error: 'A post with this slug already exists' },
            { status: 400 }
          );
        }
        post.slug = normalizedSlug;
      }
    } else if (title && title !== post.title && !post.slug) {
      post.slug = slugify(title);
    }

    const wasPublished = post.published !== false;

    if (!post.author && session.user.id) {
      post.author = new mongoose.Types.ObjectId(session.user.id);
    }

    if (title !== undefined) post.title = title;
    if (content !== undefined) {
      post.content = content;
      post.readingTime = calculateReadingTime(content);
    }
    if (excerpt !== undefined) post.excerpt = excerpt;
    if (featuredImage !== undefined) post.featuredImage = featuredImage;
    if (result !== undefined) post.result = result || undefined;
    if (category !== undefined) post.category = category;
    if (tags !== undefined) post.tags = tags;
    if (published !== undefined) {
      post.published = published;
      if (published && !wasPublished && !post.publishedAt) {
        post.publishedAt = new Date();
      }
    }
    if (seo !== undefined) {
      post.seo = {
        title: seo.title ?? post.seo?.title ?? '',
        description: seo.description ?? post.seo?.description ?? '',
        keywords: seo.keywords ?? post.seo?.keywords ?? [],
        canonicalUrl: seo.canonicalUrl ?? post.seo?.canonicalUrl ?? '',
        ogImage: seo.ogImage ?? post.seo?.ogImage ?? '',
      };
    }

    await post.save();

    return NextResponse.json(post);
  } catch (error) {
    console.error('Error updating post:', error);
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

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid post ID' }, { status: 400 });
    }

    await connectDB();

    const post = await Post.findById(id);
    if (!post) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    const imageUrls: string[] = [];
    if (post.featuredImage?.startsWith('/images/blog/')) {
      imageUrls.push(post.featuredImage);
    }
    if (post.result?.startsWith('/images/blog/')) {
      imageUrls.push(post.result);
    }

    const contentImages = post.content?.match(/<img[^>]+src="([^">]+)"/g) || [];
    contentImages.forEach((imgTag: string) => {
      const src = imgTag.match(/src="([^"]+)"/)?.[1];
      if (src && src.startsWith('/images/blog/')) {
        imageUrls.push(src);
      }
    });

    await Promise.all([
      Post.findByIdAndDelete(id),
      Comment.deleteMany({ post: id }),
    ]);

    if (imageUrls.length > 0) {
      await deleteImages(imageUrls);
    }

    return NextResponse.json({ message: 'Post deleted successfully' });
  } catch (error) {
    console.error('Error deleting post:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
