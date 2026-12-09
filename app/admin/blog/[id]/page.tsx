'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ArrowLeft, Save, Upload, X, Eye } from 'lucide-react';
import QuillEditor from '@/components/QuillEditor';
import { toast } from 'sonner';
import { BLOG_CATEGORIES, stripHtml } from '@/lib/validations/blog';
import { slugify } from '@/lib/utils/slugify';

interface PostFormState {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  published: boolean;
  featuredImage: string;
  result: string;
  category: string;
  tags: string[];
  seo: {
    title: string;
    description: string;
    keywords: string[];
    canonicalUrl: string;
    ogImage: string;
  };
}

const initialPostState: PostFormState = {
  title: '',
  slug: '',
  content: '',
  excerpt: '',
  published: false,
  featuredImage: '',
  result: '',
  category: 'Legal Updates',
  tags: [],
  seo: {
    title: '',
    description: '',
    keywords: [],
    canonicalUrl: '',
    ogImage: '',
  },
};

export default function BlogPostEditor() {
  const router = useRouter();
  const params = useParams();
  const id = (params?.id as string) ?? 'new';
  const isNew = id === 'new';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultFileInputRef = useRef<HTMLInputElement>(null);

  const [post, setPost] = useState<PostFormState>(initialPostState);
  const [tagsInput, setTagsInput] = useState('');
  const [seoKeywordsInput, setSeoKeywordsInput] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<{
    featuredImage: File | null;
    result: File | null;
  }>({
    featuredImage: null,
    result: null,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const fetchPost = useCallback(async () => {
    try {
      const response = await fetch(`/api/blog/posts/${id}`, {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        const fallbackExcerpt = data.content
          ? stripHtml(data.content).slice(0, 200)
          : '';
        const loadedTags = Array.isArray(data.tags) ? data.tags : [];
        const loadedKeywords = Array.isArray(data.seo?.keywords)
          ? data.seo.keywords
          : [];
        setPost({
          title: data.title || '',
          slug: data.slug || '',
          content: data.content || '',
          excerpt: data.excerpt || fallbackExcerpt,
          published: data.published !== false,
          featuredImage: data.featuredImage || data.postImage || '',
          result: data.result || '',
          category: data.category || 'Legal Updates',
          tags: loadedTags,
          seo: {
            title: data.seo?.title || '',
            description: data.seo?.description || '',
            keywords: loadedKeywords,
            canonicalUrl: data.seo?.canonicalUrl || '',
            ogImage: data.seo?.ogImage || '',
          },
        });
        setTagsInput(loadedTags.join(', '));
        setSeoKeywordsInput(loadedKeywords.join(', '));
        setSlugEditedManually(true);
      } else {
        toast.error('Failed to fetch post');
      }
    } catch (error) {
      console.error('Error fetching post:', error);
      toast.error('Failed to fetch post');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!isNew) {
      fetchPost();
    }
  }, [isNew, fetchPost]);

  const uploadImageFile = async (file: File): Promise<string> => {
    const sigRes = await fetch('/api/upload', {
      method: 'GET',
      credentials: 'include',
    });

    if (sigRes.ok) {
      const sigData = await sigRes.json();
      if (sigData.mode === 'cloudinary') {
        const cloudForm = new FormData();
        cloudForm.append('file', file);
        cloudForm.append('api_key', sigData.apiKey);
        cloudForm.append('timestamp', String(sigData.timestamp));
        cloudForm.append('folder', sigData.folder);
        cloudForm.append('signature', sigData.signature);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000);
        try {
          const cloudRes = await fetch(
            `https://api.cloudinary.com/v1_1/${sigData.cloudName}/image/upload`,
            {
              method: 'POST',
              body: cloudForm,
              signal: controller.signal,
            }
          );
          const cloudJson = await cloudRes.json().catch(() => ({}));
          if (!cloudRes.ok || !cloudJson?.secure_url) {
            throw new Error(
              cloudJson?.error?.message || 'Cloudinary upload failed'
            );
          }
          return cloudJson.secure_url as string;
        } finally {
          clearTimeout(timeoutId);
        }
      }
    }

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/upload', {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || 'Upload failed');
    }

    const data = await response.json();
    return data.url as string;
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'featuredImage' | 'result' = 'featuredImage'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must not exceed 5 MB');
      return;
    }

    const previousUrl = post[field];
    if (previousUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(previousUrl);
    }

    const previewUrl = URL.createObjectURL(file);
    setPendingFiles((prev) => ({ ...prev, [field]: file }));
    setPost((prev) => ({ ...prev, [field]: previewUrl }));
  };

  const handleRemoveImage = (field: 'featuredImage' | 'result') => {
    const currentUrl = post[field];
    if (currentUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(currentUrl);
    }
    setPendingFiles((prev) => ({ ...prev, [field]: null }));
    setPost((prev) => ({ ...prev, [field]: '' }));
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!post.title.trim() || post.title.trim().length < 3) {
      newErrors.title = 'Title must be at least 3 characters';
    }
    if (!post.content.trim()) {
      newErrors.content = 'Content is required';
    }
    if (!post.excerpt.trim() || post.excerpt.trim().length < 10) {
      newErrors.excerpt = 'Excerpt must be at least 10 characters';
    }
    if (!post.featuredImage) {
      newErrors.featuredImage = 'Featured image is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error('Please fill in all required fields');
      return;
    }

    setSaving(true);

    try {
      let featuredImageUrl = post.featuredImage;
      let resultImageUrl = post.result;

      if (pendingFiles.featuredImage) {
        featuredImageUrl = await uploadImageFile(pendingFiles.featuredImage);
      }
      if (pendingFiles.result) {
        resultImageUrl = await uploadImageFile(pendingFiles.result);
      }

      const payload: PostFormState = {
        ...post,
        featuredImage: featuredImageUrl,
        result: resultImageUrl,
      };

      const response = await fetch(
        `/api/blog/posts${isNew ? '' : `/${id}`}`,
        {
          method: isNew ? 'POST' : 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(payload),
        }
      );

      if (response.ok) {
        if (post.featuredImage.startsWith('blob:')) {
          URL.revokeObjectURL(post.featuredImage);
        }
        if (post.result.startsWith('blob:')) {
          URL.revokeObjectURL(post.result);
        }
        toast.success(
          post.published ? 'Post published successfully' : 'Draft saved'
        );
        router.push('/admin/blog');
      } else {
        const error = await response.json();
        toast.error(error.error || 'Error saving post');
      }
    } catch (error) {
      console.error('Error saving post:', error);
      toast.error(
        error instanceof Error && error.name === 'AbortError'
          ? 'Image upload timed out after 30s. Please try a smaller image.'
          : error instanceof Error
          ? error.message
          : 'Error saving post'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="container mx-auto py-10 px-4">Loading post...</div>;
  }

  const seoTitlePreview = post.seo.title || post.title || 'Article Title';
  const seoDescPreview =
    post.seo.description ||
    post.excerpt ||
    'Article description will appear in search results.';
  const slugPreview = post.slug || slugify(post.title) || 'article-slug';

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center space-x-4">
          <Link href="/admin/blog">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
          <h1 className="text-2xl font-bold">
            {isNew ? 'New Blog Post' : 'Edit Blog Post'}
          </h1>
        </div>
        {!isNew && post.published && post.slug && (
          <Link
            href={`/blog/${post.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm">
              <Eye className="h-4 w-4 mr-2" />
              View Live
            </Button>
          </Link>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={post.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setPost((prev) => ({
                    ...prev,
                    title,
                    slug: slugEditedManually ? prev.slug : slugify(title),
                  }));
                }}
                required
                className={errors.title ? 'border-red-500' : ''}
              />
              {errors.title && (
                <p className="text-sm text-red-500 mt-1">{errors.title}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="slug">URL Slug</Label>
                <Input
                  id="slug"
                  value={post.slug}
                  onChange={(e) => {
                    setSlugEditedManually(true);
                    setPost((prev) => ({
                      ...prev,
                      slug: slugify(e.target.value),
                    }));
                  }}
                  placeholder="auto-generated-from-title"
                />
              </div>

              <div>
                <Label htmlFor="category">Category</Label>
                <Select
                  value={post.category}
                  onValueChange={(value) =>
                    setPost((prev) => ({ ...prev, category: value }))
                  }
                >
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {BLOG_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="excerpt">Excerpt *</Label>
              <Textarea
                id="excerpt"
                rows={3}
                value={post.excerpt}
                onChange={(e) =>
                  setPost((prev) => ({ ...prev, excerpt: e.target.value }))
                }
                required
                className={errors.excerpt ? 'border-red-500' : ''}
              />
              {errors.excerpt && (
                <p className="text-sm text-red-500 mt-1">{errors.excerpt}</p>
              )}
            </div>

            <div>
              <Label>Featured Image *</Label>
              <div className="mt-2">
                {post.featuredImage ? (
                  <div className="relative w-full h-48 mb-2 overflow-hidden rounded-lg border bg-muted">
                    <Image
                      src={post.featuredImage}
                      alt="Featured"
                      fill
                      className="object-cover max-h-48"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage('featuredImage')}
                      aria-label="Remove featured image"
                      className="absolute top-2 right-2 z-10 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 shadow"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div
                    className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary ${
                      errors.featuredImage ? 'border-red-500' : ''
                    }`}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm text-gray-500">
                      Click to select featured image (JPG, PNG, WebP, max 5MB)
                    </p>
                  </div>
                )}
                {errors.featuredImage && (
                  <p className="text-sm text-red-500 mt-1">
                    {errors.featuredImage}
                  </p>
                )}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => handleFileChange(e, 'featuredImage')}
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                />
              </div>
            </div>

            <div>
              <Label>Result Image (Optional)</Label>
              <div className="mt-2">
                {post.result ? (
                  <div className="relative w-full h-48 mb-2 overflow-hidden rounded-lg border bg-muted">
                    <Image
                      src={post.result}
                      alt="Case Result"
                      fill
                      className="object-cover max-h-48"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage('result')}
                      aria-label="Remove result image"
                      className="absolute top-2 right-2 z-10 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 shadow"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div
                    className="border-2 border-dashed rounded-lg p-5 text-center cursor-pointer hover:border-primary"
                    onClick={() => resultFileInputRef.current?.click()}
                  >
                    <Upload className="h-7 w-7 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm text-gray-500">
                      Click to select optional case result image (JPG, PNG,
                      WebP, max 5MB)
                    </p>
                  </div>
                )}
                <input
                  type="file"
                  ref={resultFileInputRef}
                  onChange={(e) => handleFileChange(e, 'result')}
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input
                id="tags"
                value={tagsInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setTagsInput(raw);
                  setPost((prev) => ({
                    ...prev,
                    tags: raw
                      .split(',')
                      .map((tag) => tag.trim())
                      .filter(Boolean),
                  }));
                }}
                placeholder="e.g. family law, parenting orders, sydney"
              />
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <Switch
                id="published"
                checked={post.published}
                onCheckedChange={(checked) =>
                  setPost((prev) => ({ ...prev, published: checked }))
                }
              />
              <Label htmlFor="published">
                {post.published ? 'Published (visible to public)' : 'Draft'}
              </Label>
            </div>

            <div className="space-y-4 border-t pt-4">
              <h3 className="font-semibold">SEO &amp; Search Preview</h3>

              <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
                <div className="text-xs text-muted-foreground">
                  https://proficientlegal.com.au/blog/{slugPreview}
                </div>
                <div className="text-base font-medium text-blue-700 truncate">
                  {seoTitlePreview}
                </div>
                <div className="text-xs text-muted-foreground line-clamp-2">
                  {seoDescPreview}
                </div>
              </div>

              <div>
                <div className="flex justify-between">
                  <Label htmlFor="seoTitle">SEO Title</Label>
                  <span className="text-xs text-muted-foreground">
                    {post.seo.title.length}/60 recommended
                  </span>
                </div>
                <Input
                  id="seoTitle"
                  value={post.seo.title}
                  onChange={(e) =>
                    setPost((prev) => ({
                      ...prev,
                      seo: { ...prev.seo, title: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <Label htmlFor="seoDescription">SEO Description</Label>
                  <span className="text-xs text-muted-foreground">
                    {post.seo.description.length}/160 recommended
                  </span>
                </div>
                <Textarea
                  id="seoDescription"
                  rows={2}
                  value={post.seo.description}
                  onChange={(e) =>
                    setPost((prev) => ({
                      ...prev,
                      seo: { ...prev.seo, description: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="seoKeywords">
                  SEO Keywords (comma-separated)
                </Label>
                <Input
                  id="seoKeywords"
                  value={seoKeywordsInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setSeoKeywordsInput(raw);
                    setPost((prev) => ({
                      ...prev,
                      seo: {
                        ...prev.seo,
                        keywords: raw
                          .split(',')
                          .map((k) => k.trim())
                          .filter(Boolean),
                      },
                    }));
                  }}
                />
              </div>
              <div>
                <Label htmlFor="canonicalUrl">
                  Canonical URL (optional override)
                </Label>
                <Input
                  id="canonicalUrl"
                  value={post.seo.canonicalUrl}
                  onChange={(e) =>
                    setPost((prev) => ({
                      ...prev,
                      seo: { ...prev.seo, canonicalUrl: e.target.value },
                    }))
                  }
                  placeholder={`https://proficientlegal.com.au/blog/${slugPreview}`}
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <Label htmlFor="content">Content *</Label>
            <div className="min-h-[500px]">
              <QuillEditor
                value={post.content}
                onChange={(content: string) =>
                  setPost((prev) => ({ ...prev, content }))
                }
              />
            </div>
            {errors.content && (
              <p className="text-sm text-red-500 mt-1">{errors.content}</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <Link href="/admin/blog">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving
              ? 'Saving...'
              : post.published
              ? 'Save & Publish'
              : 'Save Draft'}
          </Button>
        </div>
      </form>
    </div>
  );
}
