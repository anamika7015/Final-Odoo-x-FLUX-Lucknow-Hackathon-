import mongoose from 'mongoose';

const operatorProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    mobileNumber: { type: String, required: true, trim: true },
    hourlyRate: { type: Number, min: 0, default: 0 },
    availabilityStatus: {
      type: String,
      enum: ['AVAILABLE', 'ON_TRIP', 'OFF_DUTY', 'UNAVAILABLE'],
      default: 'AVAILABLE',
      index: true,
    },
    assignmentLockToken: { type: String, default: null, select: false },
    assignmentLockUntil: { type: Date, default: null, select: false },
    profileDetails: {
      licenseNumber: { type: String, trim: true },
      experienceYears: { type: Number, min: 0, default: 0 },
      specializations: [{ type: String, trim: true }],
      village: { type: String, trim: true },
      notes: { type: String, trim: true },
    },
    inviteStatus: {
      type: String,
      enum: ['PENDING', 'ACCEPTED'],
      default: 'ACCEPTED',
    },
  },
  { timestamps: true }
);

operatorProfileSchema.index({ userId: 1 }, { unique: true });
operatorProfileSchema.index({ ownerId: 1, availabilityStatus: 1 });

export const OperatorProfile = mongoose.model('OperatorProfile', operatorProfileSchema);
