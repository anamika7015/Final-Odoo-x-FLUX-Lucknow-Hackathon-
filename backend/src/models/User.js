import mongoose from 'mongoose';
import { ACCOUNT_STATUS, ROLES } from '../constants/index.js';

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    avatar: { type: String, trim: true, default: '' },
    avatarPublicId: { type: String, trim: true, default: '', select: false },
    passwordHash: { type: String, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    authVersion: { type: Number, default: 0, select: false },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.FARMER,
      index: true,
    },
    accountStatus: {
      type: String,
      enum: Object.values(ACCOUNT_STATUS),
      default: ACCOUNT_STATUS.ACTIVE,
      index: true,
    },
    roleSelected: { type: Boolean, default: true },
    profileCompleted: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ googleId: 1 }, { unique: true, sparse: true });

export const User = mongoose.model('User', userSchema);
