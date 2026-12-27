import mongoose from 'mongoose';

const subsidyClaimSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  equipmentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentUnit', required: true },
  purchaseCost: { type: Number, min: 0, required: true },
  subsidyPercent: { type: Number, min: 0, max: 100, default: 40 },
  status: { type: String, enum: ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'RECEIVED'], default: 'DRAFT', index: true },
  applicationReference: { type: String, trim: true, default: '' },
  submittedAt: { type: Date, default: null },
  receivedAt: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
}, { timestamps: true });

subsidyClaimSchema.index({ ownerId: 1, status: 1, createdAt: -1 });

export const SubsidyClaim = mongoose.model('SubsidyClaim', subsidyClaimSchema);
