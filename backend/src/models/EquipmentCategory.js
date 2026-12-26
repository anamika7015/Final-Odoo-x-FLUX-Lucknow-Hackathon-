import mongoose from 'mongoose';

const equipmentCategorySchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    icon: { type: String, trim: true, default: 'Tractor' },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

equipmentCategorySchema.index({ slug: 1 }, { unique: true });

export const EquipmentCategory = mongoose.model('EquipmentCategory', equipmentCategorySchema);
