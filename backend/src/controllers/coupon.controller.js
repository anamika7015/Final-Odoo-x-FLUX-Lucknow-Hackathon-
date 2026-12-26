import { EQUIPMENT_STATUS, ROLES } from '../constants/index.js';
import { Coupon, EquipmentListing } from '../models/index.js';
import {
  couponManagementFilter,
  listAvailableCoupons,
  previewCoupon,
} from '../services/coupon.service.js';
import { logAudit } from '../services/audit.service.js';
import { calculateBillableQuantity } from '../services/booking.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

const auditCoupon = (req, action, coupon, metadata = {}) =>
  logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action,
    resourceType: 'Coupon',
    resourceId: coupon._id,
    metadata,
  });

export const listCoupons = asyncHandler(async (req, res) => {
  const coupons = await Coupon.find(couponManagementFilter(req.user))
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, { message: 'Coupons fetched', data: coupons });
});

export const createCoupon = asyncHandler(async (req, res) => {
  try {
    const coupon = await Coupon.create({
      ...req.body,
      ownerId: req.user.role === ROLES.OWNER ? req.user._id : null,
    });
    await auditCoupon(req, 'COUPON_CREATED', coupon, { code: coupon.code });
    return sendSuccess(res, { statusCode: 201, message: 'Coupon created', data: coupon });
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'A coupon with this code already exists');
    throw error;
  }
});

export const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findOne({ _id: req.params.id, ...couponManagementFilter(req.user) });
  if (!coupon) throw new ApiError(404, 'Coupon not found or you do not have permission to edit it');
  if (req.body.status === 'ACTIVE' && new Date(req.body.expiresAt || coupon.expiresAt) <= new Date()) {
    throw new ApiError(400, 'An expired coupon cannot be activated');
  }
  Object.assign(coupon, req.body);
  if (new Date(coupon.expiresAt) <= new Date()) coupon.status = 'EXPIRED';
  try {
    await coupon.save();
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'A coupon with this code already exists');
    throw error;
  }
  await auditCoupon(req, 'COUPON_UPDATED', coupon, { fields: Object.keys(req.body) });
  return sendSuccess(res, { message: 'Coupon updated', data: coupon });
});

export const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findOne({ _id: req.params.id, ...couponManagementFilter(req.user) });
  if (!coupon) throw new ApiError(404, 'Coupon not found or you do not have permission to delete it');
  if (coupon.usageCount > 0) {
    coupon.status = 'INACTIVE';
    await coupon.save();
  } else {
    await coupon.deleteOne();
  }
  await auditCoupon(req, 'COUPON_DELETED', coupon, { code: coupon.code, usageCount: coupon.usageCount });
  return sendSuccess(res, { message: coupon.usageCount ? 'Coupon deactivated because it has booking history' : 'Coupon deleted', data: null });
});

export const validateBookingCoupon = asyncHandler(async (req, res) => {
  const { equipmentId, code, startDate, endDate, quantity, deliveryRequested = false, groupBooking } = req.body;
  const listing = await EquipmentListing.findById(equipmentId).lean();
  if (!listing || listing.status !== EQUIPMENT_STATUS.APPROVED) throw new ApiError(404, 'Equipment listing is not available');
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (end <= start) throw new ApiError(400, 'End date/time must be after start date/time');
  const billableQuantity = calculateBillableQuantity({
    rentalUnit: listing.pricing.unit,
    startDate: start,
    endDate: end,
    requestedQuantity: quantity,
  });
  const groupDiscountPercent = groupBooking?.isGroup && (groupBooking.memberCount || 0) >= 3 ? 5 : 0;
  const { coupon, pricing } = await previewCoupon({
    code,
    listing,
    quantity: billableQuantity,
    deliveryRequested,
    groupDiscountPercent,
  });
  return sendSuccess(res, {
    message: 'Coupon applied',
    data: {
      code: coupon.code,
      discountPercent: coupon.discountPercent,
      originalBaseAmount: pricing.originalBaseAmount,
      offerDiscount: pricing.offerDiscount,
      groupDiscount: pricing.groupDiscount,
      couponDiscount: pricing.couponDiscount,
      totalDiscount: pricing.totalDiscount,
      baseAmount: pricing.baseAmount,
      deliveryCharge: pricing.deliveryCharge,
      securityDeposit: pricing.securityDeposit,
      taxAmount: pricing.taxAmount,
      totalAmount: pricing.totalAmount,
    },
  });
});

export const listEquipmentCoupons = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findOne({
    _id: req.params.equipmentId,
    status: EQUIPMENT_STATUS.APPROVED,
  }).select('_id ownerId categoryId').lean();
  if (!listing) throw new ApiError(404, 'Equipment listing not found');
  const coupons = await listAvailableCoupons(listing);
  return sendSuccess(res, { message: 'Available coupons fetched', data: coupons });
});

export const listPublicCouponOffers = asyncHandler(async (_req, res) => {
  const now = new Date();
  const [coupons, listings] = await Promise.all([
    Coupon.find({
      status: 'ACTIVE',
      validFrom: { $lte: now },
      expiresAt: { $gt: now },
      $or: [{ usageLimit: null }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }],
    })
      .select('code discountPercent expiresAt minBookingAmount maxDiscount ownerId equipmentIds categoryIds')
      .sort({ discountPercent: -1 })
      .limit(100)
      .lean(),
    EquipmentListing.find({ status: EQUIPMENT_STATUS.APPROVED })
      .select('_id name ownerId categoryId')
      .lean(),
  ]);
  const offers = coupons.map((coupon) => {
    const matches = listings.filter((listing) =>
      (!coupon.ownerId || String(coupon.ownerId) === String(listing.ownerId)) &&
      (!coupon.equipmentIds.length || coupon.equipmentIds.some((id) => String(id) === String(listing._id))) &&
      (!coupon.categoryIds.length || coupon.categoryIds.some((id) => String(id) === String(listing.categoryId)))
    );
    if (!matches.length) return null;
    return {
      code: coupon.code,
      discountPercent: coupon.discountPercent,
      expiresAt: coupon.expiresAt,
      minBookingAmount: coupon.minBookingAmount,
      maxDiscount: coupon.maxDiscount,
      equipmentNames: matches.slice(0, 3).map((listing) => listing.name),
    };
  }).filter(Boolean).slice(0, 20);
  return sendSuccess(res, { message: 'Marketplace offers fetched', data: offers });
});
