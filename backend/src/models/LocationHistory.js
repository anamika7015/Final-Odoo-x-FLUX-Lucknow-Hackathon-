import mongoose from 'mongoose';

const locationHistorySchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    equipmentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentUnit', required: true },
    operatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sharedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sharedByRole: { type: String, enum: ['OWNER', 'OPERATOR'], default: 'OPERATOR' },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    accuracy: { type: Number, default: 0 },
    heading: { type: Number, default: null },
    speed: { type: Number, default: null },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

locationHistorySchema.index({ location: '2dsphere' });
locationHistorySchema.index({ bookingId: 1, recordedAt: -1 });
// TTL retention policy: 30 days
locationHistorySchema.index({ recordedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const LocationHistory = mongoose.model('LocationHistory', locationHistorySchema);
