import mongoose from 'mongoose';

interface HeroContentRecord {
  key: string;
  headline: string;
  subtitle: string;
}

const heroContentSchema = new mongoose.Schema<HeroContentRecord>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'homepage',
    },
    headline: {
      type: String,
      required: true,
      maxlength: 180,
    },
    subtitle: {
      type: String,
      required: true,
      maxlength: 600,
    },
  },
  { timestamps: true }
);

const HeroContentModel =
  (mongoose.models.HeroContent as
    | mongoose.Model<HeroContentRecord>
    | undefined) ??
  mongoose.model<HeroContentRecord>('HeroContent', heroContentSchema);

export default HeroContentModel;
