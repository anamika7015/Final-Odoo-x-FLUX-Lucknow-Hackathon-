import mongoose from 'mongoose';

const sparePartSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    sku: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 3 },
    unitCost: { type: Number, min: 0, default: 0 },
    compatibleModels: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const SparePart = mongoose.model('SparePart', sparePartSchema);
