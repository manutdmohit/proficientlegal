import mongoose from 'mongoose';

const contactDetailsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'primary',
    },
    address: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.models.ContactDetails ||
  mongoose.model('ContactDetails', contactDetailsSchema);
