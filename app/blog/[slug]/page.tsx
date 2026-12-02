import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { format } from 'date-fns';
import { notFound } from 'next/navigation';
import { Post } from '@/lib/models/Post';
import { Comment } from '@/lib/models/Comment';
import connectDB from '@/app/config/database';
import CommentSection from '@/components/CommentSection';
import { Header } from '@/components/layout/header';
import Breadcrumbs from '@/app/components/Breadcrumbs';
import ArticleSchema from '@/app/components/ArticleSchema';
import { stripHtml } from '@/lib/validations/blog';
import { Clock } from 'lucide-react';

export const dynamic = 'force-dynamic';

const BASE_URL = 'https://proficientlegal.com.au';

interface LegacyEmbeddedComment {
  _id?: string;
  name?: string;
  email?: string;
  comment?: string;
  status?: 'pending' | 'approved' | 'rejected';
  createdAt?: string;
}

interface PostData {
  _id: string;
  title: string;
  content: string;
  excerpt?: string;
  slug: string;
  published?: boolean;
  featuredImage?: string;
  postImage?: string;
  result?: string;
  category?: string;
  readingTime?: number;
  tags?: string[];
  comments?: LegacyEmbeddedComment[];
  createdAt: string;
  updatedAt?: string;
  publishedAt?: string;
  author?: {
    name?: string;
  };
  seo?: {
    title?: string;
    description?: string;
    keywords?: string[];
    canonicalUrl?: string;
    ogImage?: string;
  };
}

interface CommentData {
  _id: string;
  content: string;
  createdAt: string;
  author: {
    name: string;
  };
  parent?: string;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  await connectDB();

  const post = (await Post.findOne({ slug, published: { $ne: false } })
    .select('title content excerpt featuredImage postImage publishedAt updatedAt createdAt seo')
    .lean()) as PostData | null;

  if (!post) {
    return {
      title: 'Post Not Found | Proficient Legal',
      description: 'The requested blog post could not be found.',
    };
  }

  const title = post.seo?.title || `${post.title} | Proficient Legal`;
  const description =
    post.seo?.description ||
    stripHtml(post.excerpt || post.content.slice(0, 320));
  const canonicalUrl = post.seo?.canonicalUrl || `${BASE_URL}/blog/${slug}`;
  const ogImage = post.seo?.ogImage || post.featuredImage || post.postImage;
  const resolvedOgImage = ogImage
    ? ogImage.startsWith('http')
      ? ogImage
      : `${BASE_URL}${ogImage}`
    : undefined;

  return {
    title,
    description,
    keywords: post.seo?.keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: 'article',
      publishedTime: post.publishedAt || post.createdAt,
      modifiedTime: post.updatedAt || post.createdAt,
      images: resolvedOgImage ? [{ url: resolvedOgImage, alt: post.title }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: resolvedOgImage ? [resolvedOgImage] : undefined,
    },
  };
}

async function getPost(slug: string) {
  await connectDB();
  const post = (await Post.findOne({ slug, published: { $ne: false } })
    .populate('author', 'name')
    .lean()) as PostData | null;

  if (!post) {
    notFound();
  }

  const [comments, relatedPosts] = await Promise.all([
    Comment.find({
      post: post._id,
      status: 'approved',
    })
      .populate('author', 'name')
      .sort({ createdAt: -1 })
      .lean(),
    Post.find({
      _id: { $ne: post._id },
      published: { $ne: false },
      ...(post.tags && post.tags.length > 0
        ? { tags: { $in: post.tags } }
        : post.category
        ? { category: post.category }
        : {}),
    })
      .limit(3)
      .select('title slug excerpt content featuredImage postImage createdAt publishedAt category')
      .populate('author', 'name')
      .lean(),
  ]);

  const legacyComments: CommentData[] = Array.isArray(post.comments)
    ? post.comments
        .filter((c) => Boolean(c?.comment) && c.status === 'approved')
        .map((c, index) => ({
          _id: c._id ? String(c._id) : `legacy-${post._id}-${index}`,
          content: c.comment || '',
          createdAt: c.createdAt
            ? new Date(c.createdAt).toISOString()
            : new Date(post.createdAt).toISOString(),
          author: {
            name: c.name || 'Anonymous',
          },
        }))
    : [];

  const normalizedDbComments: CommentData[] = (
    JSON.parse(JSON.stringify(comments)) as Array<
      CommentData & { guestName?: string }
    >
  ).map((c) => ({
    ...c,
    author: {
      name: c.author?.name || c.guestName || 'Guest',
    },
  }));

  const mergedComments = [...normalizedDbComments, ...legacyComments].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return {
    post: JSON.parse(JSON.stringify(post)) as PostData,
    comments: mergedComments,
    relatedPosts: JSON.parse(JSON.stringify(relatedPosts)) as PostData[],
  };
}

function stripDuplicateLeadingTitle(html: string, title: string): string {
  let cleaned = html.replace(/^(?:\s|<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>)+/i, '');

  // Always strip a leading <h1> in body content since the page already renders <h1>{post.title}</h1>
  const h1Match = cleaned.match(/^\s*<h1\b[^>]*>[\s\S]*?<\/h1>\s*/i);
  if (h1Match) {
    return cleaned.slice(h1Match[0].length);
  }

  // Also strip a leading <h2>, <h3>, or <p> if its text duplicates the post title
  const firstBlockMatch = cleaned.match(
    /^\s*<(h2|h3|p)\b[^>]*>([\s\S]*?)<\/\1>\s*/i
  );
  if (firstBlockMatch) {
    const normalize = (s: string) =>
      stripHtml(s).toLowerCase().replace(/\s+/g, ' ').trim();
    if (normalize(firstBlockMatch[2]) === normalize(title)) {
      cleaned = cleaned.slice(firstBlockMatch[0].length);
    }
  }

  return cleaned;
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { post, comments, relatedPosts } = await getPost(slug);

  const displayDate = post.publishedAt || post.createdAt;
  const modifiedDate = post.updatedAt || displayDate;
  const authorName = post.author?.name || 'Proficient Legal';
  const articleUrl = post.seo?.canonicalUrl || `${BASE_URL}/blog/${post.slug}`;
  const displayImage = post.featuredImage || post.postImage;
  const schemaImage = displayImage
    ? displayImage.startsWith('http')
      ? displayImage
      : `${BASE_URL}${displayImage}`
    : `${BASE_URL}/proficient-legal-logo.png`;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <ArticleSchema
        title={post.seo?.title || post.title}
        description={
          post.seo?.description ||
          stripHtml(post.excerpt || post.content.slice(0, 320))
        }
        image={schemaImage}
        datePublished={new Date(displayDate).toISOString()}
        dateModified={new Date(modifiedDate).toISOString()}
        authorName={authorName}
        url={articleUrl}
      />

      <main className="flex-1 container mx-auto pt-28 sm:pt-32 pb-10 px-4 sm:px-6 lg:px-8">
        <article className="max-w-4xl mx-auto">
          <Breadcrumbs
            items={[
              { name: 'Home', path: '/' },
              { name: 'Blog', path: '/blog' },
              { name: post.title, path: `/blog/${post.slug}` },
            ]}
          />

          {displayImage && (
            <div className="w-full mb-8 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              <Image
                src={displayImage}
                alt={post.title}
                width={1200}
                height={800}
                className="w-full h-auto max-h-[650px] object-contain mx-auto"
                priority
                sizes="(max-width: 768px) 100vw, 896px"
              />
            </div>
          )}

          <header className="mb-6 sm:mb-8">
            {post.category && (
              <Link
                href={`/blog?category=${encodeURIComponent(post.category)}`}
                className="inline-block mb-3 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium"
              >
                {post.category}
              </Link>
            )}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-4 leading-tight">
              {post.title}
            </h1>
            <div className="flex flex-wrap items-center text-muted-foreground mb-4 gap-2 text-sm sm:text-base">
              <span>{authorName}</span>
              <span>•</span>
              <time dateTime={displayDate}>
                {format(new Date(displayDate), 'MMMM d, yyyy')}
              </time>
              {post.readingTime && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {post.readingTime} min read
                  </span>
                </>
              )}
            </div>
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/blog?tag=${encodeURIComponent(tag)}`}
                    className="px-2.5 py-1 bg-muted text-muted-foreground rounded-full text-sm hover:bg-muted/80"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </header>

          <div
            className="prose prose-lg max-w-none mb-10"
            dangerouslySetInnerHTML={{
              __html: stripDuplicateLeadingTitle(post.content, post.title),
            }}
          />

          {post.result && (
            <div className="mb-10 p-4 sm:p-6 bg-emerald-50/70 rounded-lg border border-emerald-200">
              <h2 className="text-lg sm:text-xl font-semibold text-emerald-900 mb-4">
                Case Result
              </h2>
              <div className="w-full rounded-lg overflow-hidden border border-emerald-100 bg-white">
                <Image
                  src={post.result}
                  alt={`${post.title} - Case Result`}
                  width={900}
                  height={650}
                  className="w-full h-auto object-contain"
                />
              </div>
            </div>
          )}

          <aside className="rounded-lg border bg-muted/30 p-6 mb-10">
            <h2 className="text-lg font-semibold mb-2">
              Need tailored legal advice?
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              This article provides general information only and does not
              constitute legal advice. Speak with a Proficient Legal lawyer for
              advice specific to your situation.
            </p>
            <Link
              href="/book-consultation"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Book a Consultation
            </Link>
          </aside>

          <CommentSection postId={post._id} comments={comments} />

          {relatedPosts.length > 0 && (
            <div className="mt-8 sm:mt-12 pt-6 sm:pt-8 border-t">
              <h2 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">
                Related Articles
              </h2>
              <div className="grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {relatedPosts.map((relatedPost) => {
                  const relatedImage =
                    relatedPost.featuredImage || relatedPost.postImage;
                  return (
                  <div
                    key={relatedPost._id}
                    className="border rounded-lg overflow-hidden hover:shadow-lg transition-shadow bg-card"
                  >
                    {relatedImage && (
                      <Link href={`/blog/${relatedPost.slug}`} className="block">
                        <div className="relative h-40 sm:h-44 md:h-48 w-full">
                          <Image
                            src={relatedImage}
                            alt={relatedPost.title}
                            fill
                            className="object-cover"
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          />
                        </div>
                      </Link>
                    )}
                    <div className="p-4">
                      <h3 className="font-bold mb-2">
                        <Link
                          href={`/blog/${relatedPost.slug}`}
                          className="hover:text-primary transition-colors"
                        >
                          {relatedPost.title}
                        </Link>
                      </h3>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {stripHtml(
                          relatedPost.excerpt ||
                            (relatedPost.content
                              ? relatedPost.content.slice(0, 200)
                              : '')
                        )}
                      </p>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
