import mongoose, { Schema, Document } from 'mongoose';
import '@/app/models/User';

export interface IPost extends Document {
  title: string;
  slug: string;
  content: string;
  excerpt?: string;
  featuredImage?: string;
  postImage?: string;
  result?: string;
  category?: string;
  tags: string[];
  published: boolean;
  publishedAt?: Date;
  readingTime?: number;
  author?: mongoose.Types.ObjectId;
  seo: {
    title: string;
    description: string;
    keywords: string[];
    canonicalUrl?: string;
    ogImage?: string;
  };
  comments: [
    {
      name: string;
      email: string;
      comment: string;
      status?: 'pending' | 'approved' | 'rejected';
      createdAt: Date;
    },
  ];
  createdAt: Date;
  updatedAt: Date;
}

const PostSchema = new Schema<IPost>(
  {
    title: {
      type: String,
      required: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
    },
    content: {
      type: String,
      required: true,
    },
    excerpt: {
      type: String,
    },
    featuredImage: {
      type: String,
    },
    postImage: {
      type: String,
    },
    result: {
      type: String,
    },
    category: {
      type: String,
      default: 'Legal Updates',
      trim: true,
    },
    tags: [
      {
        type: String,
      },
    ],
    published: {
      type: Boolean,
      default: false,
    },
    publishedAt: {
      type: Date,
    },
    readingTime: {
      type: Number,
      default: 1,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    seo: {
      title: String,
      description: String,
      keywords: [String],
      canonicalUrl: String,
      ogImage: String,
    },
    comments: [
      {
        name: String,
        email: String,
        comment: String,
        status: {
          type: String,
          enum: ['pending', 'approved', 'rejected'],
          default: 'pending',
        },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  },
);

// Create indexes for search and filtering
PostSchema.index({ title: 'text', content: 'text', excerpt: 'text' });
PostSchema.index({ published: 1, publishedAt: -1, createdAt: -1 });
PostSchema.index({ category: 1, published: 1 });
PostSchema.index({ tags: 1 });

export const Post =
  mongoose.models.BlogPost ||
  mongoose.model<IPost>('BlogPost', PostSchema, 'posts');
