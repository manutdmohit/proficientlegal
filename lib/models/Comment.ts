import mongoose, { Schema, Document } from 'mongoose';
import '@/app/models/User';
import '@/lib/models/Post';

export interface IComment extends Document {
  post: mongoose.Types.ObjectId;
  author?: mongoose.Types.ObjectId;
  guestName?: string;
  guestEmail?: string;
  content: string;
  parent?: mongoose.Types.ObjectId;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<IComment>(
  {
    post: {
      type: Schema.Types.ObjectId,
      ref: 'BlogPost',
      required: [true, 'Post reference is required'],
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    guestName: {
      type: String,
      trim: true,
    },
    guestEmail: {
      type: String,
      trim: true,
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
      trim: true,
    },
    parent: {
      type: Schema.Types.ObjectId,
      ref: 'Comment',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
  }
);

// Create indexes
CommentSchema.index({ post: 1, createdAt: -1 });
CommentSchema.index({ author: 1 });
CommentSchema.index({ status: 1 });

export const Comment =
  mongoose.models.BlogComment ||
  mongoose.model<IComment>('BlogComment', CommentSchema, 'comments');
