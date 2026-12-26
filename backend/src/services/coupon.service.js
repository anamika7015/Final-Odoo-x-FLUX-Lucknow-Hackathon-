import { ROLES } from '../constants/index.js';
import { Booking, Coupon } from '../models/index.js';
import { ApiError } from '../utils/api.js';
import { calculateBookingPricing } from './booking.service.js';

const isIdIn = (values, id) => values.some((value) => String(value) === String(id));

export function couponManagementFilter(actor) {
  return actor.role === ROLES.SUPER_ADMIN
    ? {}
    : { ownerId: actor._id };
}

export function assertCouponApplies(coupon, listing, now = new Date()) {
  if (!coupon || coupon.status !== 'ACTIVE') throw new ApiError(400, 'Coupon is not active');
  if (new Date(coupon.validFrom) > now) throw new ApiError(400, 'Coupon is not valid yet');
  if (new Date(coupon.expiresAt) <= now) throw new ApiError(400, 'Coupon has expired');
  if (coupon.ownerId && String(coupon.ownerId) !== String(listing.ownerId)) {
    throw new ApiError(400, 'Coupon is not valid for this equipment');
  }
  if (coupon.equipmentIds?.length && !isIdIn(coupon.equipmentIds, listing._id)) {
    throw new ApiError(400, 'Coupon is not valid for this equipment');
  }
  if (coupon.categoryIds?.length && !isIdIn(coupon.categoryIds, listing.categoryId)) {
    throw new ApiError(400, 'Coupon is not valid for this equipment category');
  }
  if (coupon.usageLimit != null && coupon.usageCount >= coupon.usageLimit) {
    throw new ApiError(400, 'Coupon usage limit has been reached');
  }
}

export async function previewCoupon({
  code,
  listing,
  quantity,
  deliveryRequested,
  groupDiscountPercent,
}) {
  const coupon = await Coupon.findOne({ code: code.trim().toUpperCase() }).lean();
  assertCouponApplies(coupon, listing);
  const beforeCoupon = calculateBookingPricing({
    listing,
    quantity,
    deliveryRequested,
    groupDiscountPercent,
  });
  if (beforeCoupon.baseAmount < Number(coupon.minBookingAmount || 0)) {
    throw new ApiError(400, `Booking minimum for this coupon is ₹${coupon.minBookingAmount}`);
  }
  const pricing = calculateBookingPricing({
    listing,
    quantity,
    deliveryRequested,
    groupDiscountPercent,
    coupon,
  });
  return { coupon, pricing };
}

export async function reserveCoupon(coupon) {
  const now = new Date();
  const filter = {
    _id: coupon._id,
    status: 'ACTIVE',
    validFrom: { $lte: now },
    expiresAt: { $gt: now },
  };
  if (coupon.usageLimit != null) filter.usageCount = { $lt: coupon.usageLimit };
  const reserved = await Coupon.findOneAndUpdate(filter, { $inc: { usageCount: 1 } }, { new: true }).lean();
  if (!reserved) throw new ApiError(409, 'Coupon is no longer available');
  return reserved;
}

export async function releaseCouponReservation(booking) {
  if (!booking.couponId || booking.couponUsageStatus !== 'RESERVED') return false;
  const updated = await Booking.updateOne(
    { _id: booking._id, couponUsageStatus: 'RESERVED' },
    { $set: { couponUsageStatus: 'RELEASED' } }
  );
  if (!updated.modifiedCount) return false;
  await Coupon.updateOne(
    { _id: booking.couponId, usageCount: { $gt: 0 } },
    { $inc: { usageCount: -1 } }
  );
  return true;
}

export async function listAvailableCoupons(listing) {
  const now = new Date();
  const coupons = await Coupon.find({
    status: 'ACTIVE',
    ownerId: { $in: [null, listing.ownerId] },
    validFrom: { $lte: now },
    expiresAt: { $gt: now },
    $and: [
      { $or: [{ equipmentIds: { $size: 0 } }, { equipmentIds: listing._id }] },
      { $or: [{ categoryIds: { $size: 0 } }, { categoryIds: listing.categoryId }] },
      { $or: [{ usageLimit: null }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] },
    ],
  })
    .select('code discountPercent expiresAt minBookingAmount maxDiscount ownerId')
    .sort({ discountPercent: -1 })
    .lean();
  return coupons;
}
