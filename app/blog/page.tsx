import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { format } from 'date-fns';
import { Post } from '@/lib/models/Post';
import connectDB from '@/app/config/database';
import { Header } from '@/components/layout/header';
import Breadcrumbs from '@/app/components/Breadcrumbs';
import { BLOG_CATEGORIES, stripHtml } from '@/lib/validations/blog';
import { blogMetadata } from '../metadata';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Scale,
  Search,
  X,
} from 'lucide-react';

export const metadata: Metadata = blogMetadata;
export const dynamic = 'force-dynamic';

interface PostListItem {
  _id: string;
  title: string;
  content?: string;
  excerpt?: string;
  slug: string;
  featuredImage?: string;
  postImage?: string;
  category?: string;
  readingTime?: number;
  tags?: string[];
  createdAt: string;
  publishedAt?: string;
  author?: {
    name?: string;
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function getPosts(searchParams: {
  [key: string]: string | string[] | undefined;
}) {
  await connectDB();

  const page = Math.max(1, Number(searchParams.page) || 1);
  const limit = 10;
  const tag = typeof searchParams.tag === 'string' ? searchParams.tag.trim() : '';
  const category =
    typeof searchParams.category === 'string'
      ? searchParams.category.trim()
      : '';
  const search =
    typeof searchParams.search === 'string' ? searchParams.search.trim() : '';

  const query: Record<string, unknown> = { published: { $ne: false } };
  if (tag) query.tags = tag;
  if (category) query.category = category;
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

  return {
    posts: JSON.parse(JSON.stringify(posts)) as PostListItem[],
    pagination: {
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
      current: page,
    },
    filters: { tag, category, search },
  };
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedSearchParams = await searchParams;
  const { posts, pagination, filters } = await getPosts(resolvedSearchParams);

  const buildHref = (overrides: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const nextCategory =
      overrides.category !== undefined ? overrides.category : filters.category;
    const nextTag = overrides.tag !== undefined ? overrides.tag : filters.tag;
    const nextSearch =
      overrides.search !== undefined ? overrides.search : filters.search;
    const nextPage = overrides.page !== undefined ? overrides.page : 1;

    if (nextCategory) params.set('category', String(nextCategory));
    if (nextTag) params.set('tag', String(nextTag));
    if (nextSearch) params.set('search', String(nextSearch));
    if (Number(nextPage) > 1) params.set('page', String(nextPage));

    const qs = params.toString();
    return qs ? `/blog?${qs}` : '/blog';
  };

  const hasActiveFilters = Boolean(
    filters.category || filters.tag || filters.search
  );
  const showFeatured =
    !hasActiveFilters && pagination.current === 1 && posts.length > 0;
  const featuredPost = showFeatured ? posts[0] : null;
  const gridPosts = showFeatured ? posts.slice(1) : posts;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70">
      <Header />

      {/* Editorial Masthead */}
      <section className="relative bg-gradient-to-br from-[#002850] via-[#003b73] to-[#0056a8] text-white pt-28 sm:pt-32 pb-14 sm:pb-16 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #ffffff 1px, transparent 1px), radial-gradient(circle at 80% 75%, #ffffff 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl relative z-10">
          <div className="[&_nav]:text-blue-100/90 [&_nav]:my-0 [&_a:hover]:text-white [&_span[aria-current]]:text-white mb-6">
            <Breadcrumbs
              items={[
                { name: 'Home', path: '/' },
                { name: 'Blog', path: '/blog' },
              ]}
            />
          </div>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium tracking-wide uppercase text-blue-100 mb-4 backdrop-blur-sm">
              <Scale className="h-3.5 w-3.5" />
              Proficient Legal Journal
            </div>
            <h1
              className="text-3xl sm:text-5xl font-bold tracking-tight text-white mb-4 leading-tight"
              style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
            >
              Legal Insights, Case Studies &amp; Updates
            </h1>
            <p className="text-base sm:text-lg text-blue-100/90 leading-relaxed mb-8">
              Clear, practical analysis on Australian immigration, family,
              property, commercial, and criminal law from our solicitors and
              counsel.
            </p>
          </div>

          <form
            action="/blog"
            method="GET"
            className="max-w-2xl flex flex-col sm:flex-row gap-2.5 bg-white/10 p-2 rounded-xl border border-white/20 backdrop-blur-md"
          >
            {filters.category && (
              <input type="hidden" name="category" value={filters.category} />
            )}
            <div className="relative flex-1">
              <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                name="search"
                defaultValue={filters.search}
                placeholder="Search articles, visa subclasses, or legal topics..."
                className="w-full rounded-lg bg-white text-slate-900 placeholder:text-slate-400 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-lg bg-white text-[#003b73] text-sm font-semibold hover:bg-blue-50 transition-colors shrink-0"
            >
              Search Articles
            </button>
          </form>
        </div>
      </section>

      <main className="flex-1 container mx-auto py-10 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-6xl">
        {/* Category Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-8 mb-8 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/blog"
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                !filters.category && !filters.tag
                  ? 'bg-[#003b73] text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-[#0056a8] hover:text-[#0056a8]'
              }`}
            >
              All Topics
            </Link>
            {BLOG_CATEGORIES.map((category) => (
              <Link
                key={category}
                href={buildHref({ category, tag: '', page: 1 })}
                className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                  filters.category === category
                    ? 'bg-[#003b73] text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-[#0056a8] hover:text-[#0056a8]'
                }`}
              >
                {category}
              </Link>
            ))}
          </div>

          {hasActiveFilters && (
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#003b73] bg-white border border-slate-200 px-3 py-1.5 rounded-full"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters ({pagination.total})
            </Link>
          )}
        </div>

        {/* Empty State */}
        {posts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
            <BookOpen className="h-10 w-10 text-[#0056a8] mx-auto mb-3 opacity-80" />
            <h2
              className="text-xl font-bold text-slate-900 mb-2"
              style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
            >
              No matching articles found
            </h2>
            <p className="text-slate-600 text-sm mb-6 max-w-md mx-auto">
              Try adjusting your search keywords or clearing your topic filters
              to browse all published articles.
            </p>
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0056a8] text-white text-sm font-semibold hover:bg-[#003b73] transition-colors"
            >
              View All Articles
            </Link>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Featured Lead Story */}
            {featuredPost && (
              <article className="group bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 grid grid-cols-1 lg:grid-cols-12">
                <Link
                  href={`/blog/${featuredPost.slug}`}
                  className="lg:col-span-7 relative h-64 sm:h-80 lg:h-auto lg:min-h-[360px] overflow-hidden bg-slate-100 block"
                >
                  <Image
                    src={
                      featuredPost.featuredImage ||
                      featuredPost.postImage ||
                      '/images/teams/darren-ho.jpg'
                    }
                    alt={featuredPost.title}
                    fill
                    priority
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 1024px) 100vw, 60vw"
                  />
                  <span className="absolute top-4 left-4 z-10 rounded-full bg-[#003b73]/90 backdrop-blur-sm px-3 py-1 text-xs font-semibold tracking-wide uppercase text-white">
                    Featured Article
                  </span>
                </Link>

                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-3">
                      {featuredPost.category && (
                        <Link
                          href={buildHref({
                            category: featuredPost.category,
                            page: 1,
                          })}
                          className="px-2.5 py-1 rounded-full bg-blue-50 text-[#0056a8] font-semibold"
                        >
                          {featuredPost.category}
                        </Link>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {format(
                          new Date(
                            featuredPost.publishedAt || featuredPost.createdAt
                          ),
                          'MMMM d, yyyy'
                        )}
                      </span>
                      {featuredPost.readingTime && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {featuredPost.readingTime} min read
                        </span>
                      )}
                    </div>

                    <h2
                      className="text-2xl sm:text-3xl font-bold text-[#002850] mb-3 leading-snug group-hover:text-[#0056a8] transition-colors"
                      style={{
                        fontFamily: 'var(--font-playfair), Georgia, serif',
                      }}
                    >
                      <Link href={`/blog/${featuredPost.slug}`}>
                        {featuredPost.title}
                      </Link>
                    </h2>

                    <p className="text-slate-600 text-sm sm:text-base leading-relaxed line-clamp-4 mb-5">
                      {stripHtml(
                        featuredPost.excerpt ||
                          (featuredPost.content
                            ? featuredPost.content.slice(0, 360)
                            : '')
                      )}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-slate-500">
                      By {featuredPost.author?.name || 'Proficient Legal'}
                    </span>
                    <Link
                      href={`/blog/${featuredPost.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0056a8] hover:text-[#003b73] transition-colors"
                    >
                      Read Full Article
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                </div>
              </article>
            )}

            {/* Editorial Article Grid */}
            {gridPosts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
                {gridPosts.map((post) => {
                  const displayDate = post.publishedAt || post.createdAt;
                  const displayImage =
                    post.featuredImage ||
                    post.postImage ||
                    '/images/teams/darren-ho.jpg';
                  const cleanExcerpt = stripHtml(
                    post.excerpt ||
                      (post.content ? post.content.slice(0, 320) : '')
                  );

                  return (
                    <article
                      key={post._id}
                      className="group flex flex-col bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300"
                    >
                      <Link
                        href={`/blog/${post.slug}`}
                        className="relative h-52 w-full overflow-hidden bg-slate-100 block"
                      >
                        <Image
                          src={displayImage}
                          alt={post.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        />
                        {post.category && (
                          <span className="absolute top-3 left-3 z-10 rounded-full bg-white/95 backdrop-blur-sm px-2.5 py-0.5 text-xs font-semibold text-[#003b73] shadow-sm">
                            {post.category}
                          </span>
                        )}
                      </Link>

                      <div className="p-5 sm:p-6 flex flex-col flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2.5">
                          <time dateTime={displayDate}>
                            {format(new Date(displayDate), 'MMM d, yyyy')}
                          </time>
                          {post.readingTime && (
                            <>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {post.readingTime} min read
                              </span>
                            </>
                          )}
                        </div>

                        <h2
                          className="text-lg sm:text-xl font-bold text-[#002850] mb-2.5 leading-snug line-clamp-2 group-hover:text-[#0056a8] transition-colors"
                          style={{
                            fontFamily: 'var(--font-playfair), Georgia, serif',
                          }}
                        >
                          <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                        </h2>

                        <p className="text-slate-600 text-sm leading-relaxed line-clamp-3 mb-4 flex-1">
                          {cleanExcerpt}
                        </p>

                        {post.tags && post.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-4">
                            {post.tags.slice(0, 3).map((tag) => (
                              <Link
                                key={tag}
                                href={buildHref({ tag, page: 1 })}
                                className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-xs hover:bg-blue-50 hover:text-[#0056a8] transition-colors"
                              >
                                #{tag}
                              </Link>
                            ))}
                          </div>
                        )}

                        <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="text-slate-500 font-medium truncate">
                            {post.author?.name || 'Proficient Legal'}
                          </span>
                          <Link
                            href={`/blog/${post.slug}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#0056a8] hover:text-[#003b73] shrink-0"
                          >
                            Read More
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Pagination */}
        {posts.length > 0 && (
          <nav
            aria-label="Blog pagination"
            className="flex justify-center mt-12 gap-2"
          >
            {Array.from({ length: pagination.pages }, (_, i) => i + 1).map(
              (pageNum) => (
                <Link
                  key={pageNum}
                  href={buildHref({ page: pageNum })}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    pageNum === pagination.current
                      ? 'bg-[#003b73] text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-[#0056a8] hover:text-[#0056a8]'
                  }`}
                >
                  {pageNum}
                </Link>
              )
            )}
          </nav>
        )}

        {/* Legal Consultation CTA */}
        <section className="mt-14 rounded-2xl bg-gradient-to-r from-[#003b73] to-[#0056a8] text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-md">
          <div className="max-w-2xl">
            <h2
              className="text-2xl sm:text-3xl font-bold mb-2"
              style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
            >
              Need Advice on Your Legal Matter?
            </h2>
            <p className="text-blue-100 text-sm sm:text-base">
              Speak directly with our experienced Australian lawyers in Sydney,
              Melbourne, or Brisbane for confidential, practical guidance.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/book-consultation"
              className="px-5 py-3 rounded-lg bg-white text-[#003b73] text-sm font-semibold hover:bg-blue-50 transition-colors"
            >
              Book a Consultation
            </Link>
            <Link
              href="/free-enquiry"
              className="px-5 py-3 rounded-lg border border-white/30 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
            >
              Free Enquiry
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
