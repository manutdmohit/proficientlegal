import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import { authOptions } from '@/lib/auth';
import { Post } from '@/lib/models/Post';
import connectDB from '@/app/config/database';
import { slugify } from '@/lib/utils/slugify';
import {
  calculateReadingTime,
  createPostSchema,
} from '@/lib/validations/blog';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function generateUniqueSlug(baseSlug: string): Promise<string> {
  const normalizedBase = baseSlug || `post-${Date.now()}`;
  let slug = normalizedBase;
  let counter = 1;

  while (await Post.exists({ slug })) {
    slug = `${normalizedBase}-${counter}`;
    counter++;
  }

  return slug;
}

export async function GET(req: Request) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    const isAdmin = session?.user?.role === 'admin';

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10)
    );
    const tag = searchParams.get('tag')?.trim();
    const category = searchParams.get('category')?.trim();
    const search = searchParams.get('search')?.trim();
    const publishedParam = searchParams.get('published');

    const query: Record<string, unknown> = {};

    if (isAdmin) {
      if (publishedParam === 'true') {
        query.published = { $ne: false };
      } else if (publishedParam === 'false') {
        query.published = false;
      }
    } else {
      query.published = { $ne: false };
    }

    if (tag) {
      query.tags = tag;
    }

    if (category && category !== 'all') {
      query.category = category;
    }

    if (search) {
      const safePattern = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { title: safePattern },
        { excerpt: safePattern },
        { tags: safePattern },
        { category: safePattern },
      ];
    }

    const [posts, total] = await Promise.all([
      Post.find(query)
        .sort({ publishedAt: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('author', 'name')
        .lean(),
      Post.countDocuments(query),
    ]);

    return NextResponse.json({
      posts,
      pagination: {
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
        current: page,
      },
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createPostSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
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

    await connectDB();

    const baseSlug = slugify(requestedSlug || title);
    const slug = await generateUniqueSlug(baseSlug);
    const readingTime = calculateReadingTime(content);

    const post = await Post.create({
      title,
      slug,
      content,
      excerpt,
      featuredImage,
      result: result || undefined,
      category,
      tags,
      published,
      publishedAt: published ? new Date() : undefined,
      readingTime,
      seo: seo || { title: '', description: '', keywords: [] },
      author: new mongoose.Types.ObjectId(session.user.id),
    });

    return NextResponse.json(post, { status: 201 });
  } catch (error) {
    console.error('Error creating post:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
