import { z } from 'zod';

export const BLOG_CATEGORIES = [
  'Family Law',
  'Property Law',
  'Immigration Law',
  'Commercial Law',
  'Criminal Law',
  'Legal Updates',
  'Case Studies',
] as const;

export const seoSchema = z
  .object({
    title: z.string().trim().max(120, 'SEO title is too long').optional().default(''),
    description: z
      .string()
      .trim()
      .max(320, 'SEO description is too long')
      .optional()
      .default(''),
    keywords: z.array(z.string().trim()).optional().default([]),
    canonicalUrl: z.string().trim().optional().default(''),
    ogImage: z.string().trim().optional().default(''),
  })
  .optional();

export const createPostSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  slug: z.string().trim().max(200).optional(),
  content: z.string().trim().min(1, 'Content is required'),
  excerpt: z.string().trim().min(10, 'Excerpt must be at least 10 characters').max(500),
  featuredImage: z.string().trim().min(1, 'Featured image is required'),
  result: z.string().trim().optional().default(''),
  category: z.string().trim().max(80).optional().default('Legal Updates'),
  tags: z
    .array(z.string().trim())
    .optional()
    .default([])
    .transform((arr) => arr.filter(Boolean)),
  published: z.boolean().optional().default(false),
  seo: seoSchema,
});

export const updatePostSchema = createPostSchema.partial();

export const createCommentSchema = z.object({
  postId: z.string().trim().min(1, 'Post ID is required'),
  content: z
    .string()
    .trim()
    .min(2, 'Comment must be at least 2 characters')
    .max(2000, 'Comment cannot exceed 2000 characters'),
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name is too long')
    .optional(),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .max(150, 'Email is too long')
    .optional(),
  parentId: z.string().trim().optional().nullable(),
});

export const moderateCommentSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']),
});

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function calculateReadingTime(html: string): number {
  const text = stripHtml(html);
  if (!text) return 1;
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(wordCount / 200));
}
