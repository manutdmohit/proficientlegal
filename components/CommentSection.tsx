'use client';

import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

interface Comment {
  _id: string;
  content: string;
  createdAt: string;
  author?: {
    name?: string;
  };
  parent?: string;
}

interface CommentSectionProps {
  postId: string;
  comments: Comment[];
}

export default function CommentSection({
  postId,
  comments,
}: CommentSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [newComment, setNewComment] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [localComments, setLocalComments] = useState(comments);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLocalComments(comments);
  }, [comments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !email.trim() || !newComment.trim()) {
      toast.error('Please enter your name, email, and comment');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/blog/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          content: newComment.trim(),
          postId,
          parentId: replyTo,
        }),
      });

      if (response.ok) {
        toast.success('Comment submitted and awaiting admin approval');
        setName('');
        setEmail('');
        setNewComment('');
        setReplyTo(null);
      } else {
        const err = await response.json().catch(() => ({}));
        toast.error(err.error || 'Error submitting comment');
      }
    } catch (error) {
      console.error('Error submitting comment:', error);
      toast.error('Error submitting comment');
    } finally {
      setLoading(false);
    }
  };

  const renderComment = (comment: Comment, level = 0) => {
    const replies = localComments.filter((c) => c.parent === comment._id);

    return (
      <div key={comment._id} className={`${level > 0 ? 'ml-8 mt-4' : 'mt-6'}`}>
        <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-4">
          <div className="flex items-center text-sm text-slate-500 mb-2">
            <span className="font-semibold text-slate-800">
              {comment.author?.name || 'Guest'}
            </span>
            <span className="mx-2">•</span>
            <time dateTime={comment.createdAt}>
              {format(new Date(comment.createdAt), 'MMM d, yyyy')}
            </time>
          </div>
          <p className="text-slate-700 whitespace-pre-line">{comment.content}</p>
          <button
            type="button"
            onClick={() => setReplyTo(comment._id)}
            className="text-sm text-primary hover:underline mt-2"
          >
            Reply
          </button>
        </div>
        {replies.map((reply) => renderComment(reply, level + 1))}
      </div>
    );
  };

  const topLevelComments = localComments.filter((c) => !c.parent);

  return (
    <div className="mt-12">
      <h2 className="text-2xl font-bold mb-6">
        Comments ({localComments.length})
      </h2>

      <form
        onSubmit={handleSubmit}
        className="mb-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="comment-name">Name *</Label>
            <Input
              id="comment-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              required
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="comment-email">Email *</Label>
            <Input
              id="comment-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="mt-1"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="comment-content">
            {replyTo ? 'Reply *' : 'Leave a Comment *'}
          </Label>
          <Textarea
            id="comment-content"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder={replyTo ? 'Write a reply...' : 'Share your thoughts...'}
            className="mt-1"
            rows={4}
            required
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={loading}>
              {loading
                ? 'Submitting...'
                : replyTo
                ? 'Post Reply'
                : 'Submit Comment'}
            </Button>
            {replyTo && (
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-sm text-slate-500 hover:text-slate-700"
              >
                Cancel Reply
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Your email will not be published. Comments require admin approval
            before appearing.
          </p>
        </div>
      </form>

      {topLevelComments.length === 0 ? (
        <p className="text-sm text-slate-500">
          No comments yet. Be the first to share your thoughts.
        </p>
      ) : (
        <div className="space-y-4">
          {topLevelComments.map((comment) => renderComment(comment))}
        </div>
      )}
    </div>
  );
}
