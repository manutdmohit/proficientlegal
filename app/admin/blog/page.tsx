'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';

interface BlogPostItem {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  category?: string;
  published: boolean;
  readingTime?: number;
  createdAt: string;
  publishedAt?: string;
  author?: {
    name?: string;
  };
}

interface BlogCommentItem {
  _id: string;
  content: string;
  status: 'pending' | 'approved' | 'rejected';
  source?: 'legacy';
  createdAt: string;
  author?: {
    name?: string;
    email?: string;
  };
  post?: {
    _id: string;
    title: string;
    slug: string;
  };
}

const PAGE_SIZE = 10;

export default function AdminBlogPage() {
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [comments, setComments] = useState<BlogCommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'true' | 'false'>('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    pages: 1,
    current: 1,
  });
  const [commentStatusFilter, setCommentStatusFilter] = useState<string>('all');
  const [commentPage, setCommentPage] = useState(1);
  const [commentPagination, setCommentPagination] = useState({
    total: 0,
    pages: 1,
    current: 1,
  });
  const [pendingCommentsCount, setPendingCommentsCount] = useState(0);
  const [postToDelete, setPostToDelete] = useState<BlogPostItem | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);
  const router = useRouter();

  const fetchPosts = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (statusFilter !== 'all') {
        params.set('published', statusFilter);
      }
      if (search.trim()) {
        params.set('search', search.trim());
      }

      const response = await fetch(`/api/blog/posts?${params.toString()}`, {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setPosts(data.posts || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
      } else {
        toast.error('Failed to load blog posts');
      }
    } catch (error) {
      console.error('Error fetching posts:', error);
      toast.error('Failed to load blog posts');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  const fetchComments = useCallback(async () => {
    try {
      setCommentsLoading(true);
      const params = new URLSearchParams({
        page: String(commentPage),
        limit: String(PAGE_SIZE),
      });
      if (commentStatusFilter !== 'all') {
        params.set('status', commentStatusFilter);
      }
      const response = await fetch(`/api/blog/comments?${params.toString()}`, {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setComments(data.comments || []);
        if (data.pagination) {
          setCommentPagination(data.pagination);
        }
        if (typeof data.pendingCount === 'number') {
          setPendingCommentsCount(data.pendingCount);
        }
      }
    } catch (error) {
      console.error('Error fetching comments:', error);
    } finally {
      setCommentsLoading(false);
    }
  }, [commentPage, commentStatusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPosts();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchPosts]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleTogglePublish = async (post: BlogPostItem) => {
    const isCurrentlyPublished = post.published !== false;
    try {
      const response = await fetch(`/api/blog/posts/${post._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ published: !isCurrentlyPublished }),
      });

      if (response.ok) {
        const updated = await response.json();
        setPosts((prev) =>
          prev.map((item) =>
            item._id === post._id ? { ...item, published: updated.published } : item
          )
        );
        toast.success(
          updated.published ? 'Post published' : 'Post moved to drafts'
        );
      } else {
        toast.error('Failed to update post status');
      }
    } catch (error) {
      console.error('Error toggling publish:', error);
      toast.error('Failed to update post status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!postToDelete) return;

    try {
      setDeletingPost(true);
      const response = await fetch(`/api/blog/posts/${postToDelete._id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (response.ok) {
        setPosts((prev) => prev.filter((post) => post._id !== postToDelete._id));
        setPostToDelete(null);
        fetchPosts();
        toast.success('Blog deleted');
      } else {
        toast.error('Failed to delete blog');
      }
    } catch (error) {
      console.error('Error deleting post:', error);
      toast.error('Failed to delete blog');
    } finally {
      setDeletingPost(false);
    }
  };

  const handleModerateComment = async (
    id: string,
    status: 'approved' | 'rejected'
  ) => {
    try {
      const response = await fetch(`/api/blog/comments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status }),
      });

      if (response.ok) {
        setComments((prev) =>
          prev.map((c) => (c._id === id ? { ...c, status } : c))
        );
        fetchComments();
        toast.success(`Comment ${status}`);
      } else {
        toast.error('Failed to update comment');
      }
    } catch (error) {
      console.error('Error moderating comment:', error);
      toast.error('Failed to update comment');
    }
  };

  const handleDeleteComment = async (id: string) => {
    if (!confirm('Delete this comment permanently?')) return;
    try {
      const response = await fetch(`/api/blog/comments/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (response.ok) {
        setComments((prev) => prev.filter((c) => c._id !== id));
        fetchComments();
        toast.success('Comment deleted');
      } else {
        toast.error('Failed to delete comment');
      }
    } catch (error) {
      console.error('Error deleting comment:', error);
      toast.error('Failed to delete comment');
    }
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Blog Management</h1>
          <p className="text-sm text-muted-foreground">
            Create, edit, publish, and optimize articles for Proficient Legal.
          </p>
        </div>
        <Link href="/admin/blog/new">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            New Post
          </Button>
        </Link>
      </div>

      <Tabs defaultValue="posts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="posts">
            Posts ({pagination.total || posts.length})
          </TabsTrigger>
          <TabsTrigger value="comments">
            Comments
            {pendingCommentsCount > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0 text-xs">
                {pendingCommentsCount}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="posts" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search posts by title, excerpt, or tag..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value: 'all' | 'true' | 'false') => {
                setStatusFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="true">Published</SelectItem>
                <SelectItem value="false">Drafts</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Author</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      Loading posts...
                    </TableCell>
                  </TableRow>
                ) : posts.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-8 text-muted-foreground"
                    >
                      No blog posts found. Create your first post to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  posts.map((post) => (
                    <TableRow key={post._id}>
                      <TableCell className="font-medium max-w-xs">
                        <div className="truncate">{post.title}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          /blog/{post.slug}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {post.category || 'Legal Updates'}
                        </Badge>
                      </TableCell>
                      <TableCell>{post.author?.name || 'Admin'}</TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(post)}
                          title="Click to toggle publish status"
                        >
                          <Badge
                            variant="outline"
                            className={
                              post.published !== false
                                ? 'cursor-pointer bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                : 'cursor-pointer bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100'
                            }
                          >
                            {post.published !== false ? 'Published' : 'Draft'}
                          </Badge>
                        </button>
                      </TableCell>
                      <TableCell>
                        {new Date(post.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {post.published !== false && (
                          <Link
                            href={`/blog/${post.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button variant="ghost" size="sm" title="View live">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => router.push(`/admin/blog/${post._id}`)}
                          title="Edit post"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPostToDelete(post)}
                          className="text-red-600 hover:text-red-700"
                          title="Delete post"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {!loading && pagination.total > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <p className="text-sm text-muted-foreground">
                Showing{' '}
                {posts.length === 0
                  ? 0
                  : (pagination.current - 1) * PAGE_SIZE + 1}
                –{(pagination.current - 1) * PAGE_SIZE + posts.length} of{' '}
                {pagination.total} posts (Page {pagination.current} of{' '}
                {pagination.pages})
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.current <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                {Array.from(
                  { length: Math.max(1, pagination.pages) },
                  (_, i) => i + 1
                ).map((pageNum) => (
                  <Button
                    key={pageNum}
                    variant={
                      pageNum === pagination.current ? 'default' : 'outline'
                    }
                    size="sm"
                    disabled={loading}
                    onClick={() => setPage(pageNum)}
                  >
                    {pageNum}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.current >= pagination.pages || loading}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.pages, p + 1))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="comments" className="space-y-4">
          <div className="flex justify-end">
            <Select
              value={commentStatusFilter}
              onValueChange={(value) => {
                setCommentStatusFilter(value);
                setCommentPage(1);
              }}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter comments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Comments</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Comment</TableHead>
                  <TableHead>Post</TableHead>
                  <TableHead>Author</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commentsLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      Loading comments...
                    </TableCell>
                  </TableRow>
                ) : comments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center py-8 text-muted-foreground"
                    >
                      No comments found.
                    </TableCell>
                  </TableRow>
                ) : (
                  comments.map((comment) => (
                    <TableRow key={comment._id}>
                      <TableCell className="max-w-md">
                        <p className="text-sm line-clamp-2">{comment.content}</p>
                        <span className="text-xs text-muted-foreground">
                          {new Date(comment.createdAt).toLocaleString()}
                        </span>
                      </TableCell>
                      <TableCell>
                        {comment.post ? (
                          <Link
                            href={`/blog/${comment.post.slug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                          >
                            <span className="max-w-[160px] truncate">
                              {comment.post.title}
                            </span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        ) : (
                          'Deleted post'
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {comment.author?.name || 'User'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {comment.author?.email}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            comment.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : comment.status === 'rejected'
                              ? 'bg-red-100 text-red-800 border-red-200'
                              : 'bg-amber-100 text-amber-800 border-amber-200'
                          }
                        >
                          {comment.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {comment.status !== 'approved' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleModerateComment(comment._id, 'approved')
                            }
                            title="Approve"
                            className="text-green-600 hover:text-green-700"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </Button>
                        )}
                        {comment.status !== 'rejected' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleModerateComment(comment._id, 'rejected')
                            }
                            title="Reject"
                            className="text-amber-600 hover:text-amber-700"
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteComment(comment._id)}
                          title="Delete"
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {!commentsLoading && commentPagination.total > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <p className="text-sm text-muted-foreground">
                Showing{' '}
                {comments.length === 0
                  ? 0
                  : (commentPagination.current - 1) * PAGE_SIZE + 1}
                –{(commentPagination.current - 1) * PAGE_SIZE + comments.length}{' '}
                of {commentPagination.total} comments (Page{' '}
                {commentPagination.current} of {commentPagination.pages})
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={commentPagination.current <= 1 || commentsLoading}
                  onClick={() => setCommentPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                {Array.from(
                  { length: Math.max(1, commentPagination.pages) },
                  (_, i) => i + 1
                ).map((pageNum) => (
                  <Button
                    key={pageNum}
                    variant={
                      pageNum === commentPagination.current
                        ? 'default'
                        : 'outline'
                    }
                    size="sm"
                    disabled={commentsLoading}
                    onClick={() => setCommentPage(pageNum)}
                  >
                    {pageNum}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    commentPagination.current >= commentPagination.pages ||
                    commentsLoading
                  }
                  onClick={() =>
                    setCommentPage((p) =>
                      Math.min(commentPagination.pages, p + 1)
                    )
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog
        open={Boolean(postToDelete)}
        onOpenChange={(open) => {
          if (!open && !deletingPost) {
            setPostToDelete(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Are you sure you want to delete this blog?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone.{' '}
              {postToDelete?.title ? (
                <>
                  &ldquo;<span className="font-medium text-foreground">{postToDelete.title}</span>&rdquo;{' '}
                </>
              ) : (
                'This blog post '
              )}
              and its comments will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingPost}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmDelete();
              }}
              disabled={deletingPost}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deletingPost ? 'Deleting...' : 'Delete Blog'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
