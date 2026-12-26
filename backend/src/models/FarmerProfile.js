import mongoose from 'mongoose';

const farmerProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    village: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, trim: true },
    totalLandAreaAcres: { type: Number, min: 0, default: 0 },
    preferredCrops: [{ type: String, trim: true }],
    farmDetails: { type: String, trim: true, maxlength: 1000 },
    preferredLanguage: { type: String, enum: ['en', 'hi'], default: 'en' },
  },
  { timestamps: true }
);

farmerProfileSchema.index({ userId: 1 }, { unique: true });
farmerProfileSchema.index({ district: 1, state: 1 });

export const FarmerProfile = mongoose.model('FarmerProfile', farmerProfileSchema);
