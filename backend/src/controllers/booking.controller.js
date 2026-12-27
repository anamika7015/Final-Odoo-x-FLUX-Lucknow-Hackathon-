import { env } from '../config/env.js';
import {
  ACCOUNT_STATUS,
  BOOKING_STATUS,
  BOOKING_TRANSITIONS,
  EQUIPMENT_STATUS,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
  ROLES,
  UNIT_AVAILABILITY,
} from '../constants/index.js';
import {
  Booking,
  Coupon,
  DepositTransaction,
  EquipmentListing,
  EquipmentUnit,
  FarmerField,
  FarmerProfile,
  JobLog,
  OwnerProfile,
  OperatorAssignment,
  User,
} from '../models/index.js';
import {
  calculateBillableQuantity,
  calculateBookingPricing,
  findAvailableUnit,
  releaseUnitReservationLock,
} from '../services/booking.service.js';
import { previewCoupon, releaseCouponReservation, reserveCoupon } from '../services/coupon.service.js';
import {
  broadcastAvailabilityUpdate,
  broadcastOperatorStatusUpdate,
} from '../services/realtime.service.js';
import { createNotification } from '../services/notification.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';
import { generateCode } from '../utils/crypto.js';

export const createBooking = asyncHandler(async (req, res) => {
  const { equipmentId, couponCode, startDate, endDate, quantity, fieldId, deliveryRequested = false, notes = '', groupBooking } = req.body;
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (end <= start) {
    throw new ApiError(400, 'End date/time must be after start date/time');
  }
  if (start < new Date(Date.now() - 5 * 60 * 1000)) {
    throw new ApiError(400, 'Booking start date cannot be in the past');
  }

  const listing = await EquipmentListing.findById(equipmentId).lean();
  if (!listing || listing.status !== EQUIPMENT_STATUS.APPROVED) {
    throw new ApiError(404, 'Equipment listing is not available for booking');
  }
  const ownerIsActive = await User.exists({
    _id: listing.ownerId,
    role: ROLES.OWNER,
    accountStatus: ACCOUNT_STATUS.ACTIVE,
  });
  if (!ownerIsActive) {
    throw new ApiError(404, 'Equipment listing is not available for booking');
  }

  const field = fieldId
    ? await FarmerField.findOne({ _id: fieldId, farmerId: req.user._id }).lean()
    : null;
  if (fieldId && !field) throw new ApiError(400, 'Selected field not found');
  const farmerProfile = deliveryRequested && !field
    ? await FarmerProfile.findOne({ userId: req.user._id })
      .select('village district state pincode location')
      .lean()
    : null;
  const locationSnapshot = (source) => source ? {
    address: {
      village: source.village || '',
      district: source.district || '',
      state: source.state || '',
      pincode: source.pincode || '',
    },
  } : null;
  const deliverySource = field || farmerProfile;
  const hasDeliveryAddress = deliverySource && [
    deliverySource.village,
    deliverySource.district,
    deliverySource.state,
    deliverySource.pincode,
  ].some(Boolean);
  const deliveryLocation = hasDeliveryAddress
    ? locationSnapshot(deliverySource)
    : null;
  if (deliveryRequested && !deliveryLocation) {
    throw new ApiError(400, 'Select a saved field or complete your profile address before requesting delivery');
  }
  const equipmentLocation = {
    address: {
      village: listing.location?.village || '',
      district: listing.location?.district || '',
      state: listing.location?.state || '',
      pincode: listing.location?.pincode || '',
    },
  };

  // Atomic check for an available physical machine unit
  const availableUnit = await findAvailableUnit({
    listingId: listing._id,
    startDate: start,
    endDate: end,
  });

  if (!availableUnit) {
    throw new ApiError(409, 'All units for this equipment are already booked for the selected period.');
  }

  // Calculate queue position for transparent fair scheduling
  const queueCount = await Booking.countDocuments({
    equipmentId: listing._id,
    bookingStatus: { $in: [BOOKING_STATUS.PENDING_PAYMENT, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.READY] },
  });

  const groupDiscountPercent = groupBooking?.isGroup && (groupBooking.memberCount || 0) >= 3 ? 5 : 0;
  const billableQuantity = calculateBillableQuantity({
    rentalUnit: listing.pricing.unit,
    startDate: start,
    endDate: end,
    requestedQuantity: quantity,
  });
  const pricingSnapshot = calculateBookingPricing({
    listing,
    quantity: billableQuantity,
    deliveryRequested,
    groupDiscountPercent,
  });
  let coupon = null;
  let couponReserved = null;
  let finalPricingSnapshot = pricingSnapshot;
  if (couponCode) {
    try {
      const preview = await previewCoupon({
        code: couponCode,
        listing,
        quantity: billableQuantity,
        deliveryRequested,
        groupDiscountPercent,
      });
      coupon = preview.coupon;
      finalPricingSnapshot = preview.pricing;
      couponReserved = await reserveCoupon(coupon);
    } catch (error) {
      await releaseUnitReservationLock(availableUnit._id, availableUnit.reservationLockToken);
      throw error;
    }
  }

  const holdExpiresAt = new Date(Date.now() + env.bookingHoldMinutes * 60 * 1000);
  let booking;
  try {
    [booking] = await Booking.create([{
      bookingNumber: generateCode('BK'),
      farmerId: req.user._id,
      ownerId: listing.ownerId,
      equipmentId: listing._id,
      equipmentUnitId: availableUnit._id,
      couponId: couponReserved?._id || null,
      couponUsageStatus: couponReserved ? 'RESERVED' : 'NONE',
      fieldId: fieldId || null,
      equipmentLocation,
      deliveryLocation: deliveryRequested || field ? deliveryLocation : null,
      startDate: start,
      endDate: end,
      returnDueAt: end,
      holdExpiresAt,
      rentalUnit: listing.pricing.unit,
      quantity: billableQuantity,
      deliveryRequested,
      pricingSnapshot: finalPricingSnapshot,
      bookingStatus: BOOKING_STATUS.PENDING_PAYMENT,
      paymentStatus: PAYMENT_STATUS.PENDING,
      queuePosition: queueCount + 1,
      groupBooking: groupBooking?.isGroup
        ? {
            isGroup: true,
            groupName: groupBooking.groupName || 'Farmer Group',
            memberCount: groupBooking.memberCount || 1,
            agreedDiscountPercent: groupDiscountPercent,
          }
        : { isGroup: false, memberCount: 1, agreedDiscountPercent: 0 },
      notes,
      statusHistory: [
        {
          status: BOOKING_STATUS.PENDING_PAYMENT,
          note: `Temporary hold created for unit ${availableUnit.assetCode}`,
          changedBy: req.user._id,
        },
      ],
    }]);
  } catch (error) {
    if (couponReserved) {
      await Coupon.updateOne(
        { _id: couponReserved._id, usageCount: { $gt: 0 } },
        { $inc: { usageCount: -1 } }
      );
    }
    throw error;
  } finally {
    await releaseUnitReservationLock(availableUnit._id, availableUnit.reservationLockToken);
  }

  // Create deposit record if deposit applies
  if (finalPricingSnapshot.securityDeposit > 0) {
    await DepositTransaction.create({
      bookingId: booking._id,
      farmerId: req.user._id,
      ownerId: listing.ownerId,
      depositAmount: finalPricingSnapshot.securityDeposit,
      refundableAmount: finalPricingSnapshot.securityDeposit,
      status: 'HELD',
    });
  }

  await Promise.all([
    createNotification({
      userId: req.user._id,
      title: 'Booking Hold Created',
      message: `Booking ${booking.bookingNumber} created. Please complete payment within ${env.bookingHoldMinutes} minutes to confirm.`,
      type: NOTIFICATION_TYPES.BOOKING_CREATED,
      relatedBookingId: booking._id,
      alsoEmail: true,
      idempotencyKey: `booking-created-farmer-${booking._id}`,
    }),
    createNotification({
      userId: listing.ownerId,
      title: `New Booking Request: ${booking.bookingNumber}`,
      message: `A farmer submitted a booking request for ${listing.name}. Complete the booking review from your owner dashboard.`,
      type: NOTIFICATION_TYPES.BOOKING_CREATED,
      relatedBookingId: booking._id,
      alsoEmail: true,
      idempotencyKey: `booking-created-owner-${booking._id}`,
    }),
  ]);
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId, bookingStatus: booking.bookingStatus });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Booking hold created successfully',
    data: booking,
  });
});

export const listMyBookings = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = { farmerId: req.user._id };
  if (status) filter.bookingStatus = status;

  const bookings = await Booking.find(filter)
    .populate('equipmentId', 'name images pricing location')
    .populate('equipmentUnitId', 'assetCode condition')
    .populate('ownerId', 'name phone')
    .populate('operatorId', 'name phone')
    .populate('fieldId', 'fieldName village district state areaAcres coordinates coordinatesCaptured')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, { message: 'Bookings fetched', data: bookings });
});

export const getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('equipmentId', 'name images pricing location operatorIncluded dieselIncluded deliveryAvailable rentalConditions')
    .populate('equipmentUnitId', 'assetCode condition availabilityStatus')
    .populate('farmerId', 'name phone email')
    .populate('ownerId', 'name phone email')
    .populate('operatorId', 'name phone')
    .populate('fieldId', 'fieldName village district state areaAcres cropType coordinates')
    .lean();

  if (!booking) throw new ApiError(404, 'Booking not found');

  const userId = String(req.user._id);
  const allowed =
    req.user.role === ROLES.SUPER_ADMIN ||
    String(booking.farmerId._id) === userId ||
    String(booking.ownerId._id) === userId ||
    String(booking.operatorId?._id) === userId;

  if (!allowed) throw new ApiError(403, 'Unauthorized to view this booking');

  const [ownerBusiness, deposit] = await Promise.all([
    OwnerProfile.findOne({ userId: booking.ownerId._id })
      .select('businessDetails.businessName address.village address.district address.state')
      .lean(),
    DepositTransaction.findOne({ bookingId: booking._id }).lean(),
  ]);

  return sendSuccess(res, {
    message: 'Booking detail fetched',
    data: { booking, ownerBusiness, deposit },
  });
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, farmerId: req.user._id });
  if (!booking) throw new ApiError(404, 'Booking not found');

  if (![BOOKING_STATUS.PENDING_PAYMENT, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.READY].includes(booking.bookingStatus)) {
    throw new ApiError(400, 'This booking can no longer be cancelled');
  }

  booking.bookingStatus = BOOKING_STATUS.CANCELLED;
  booking.cancellationReason = req.body.reason || 'Cancelled by farmer';
  booking.statusHistory.push({
    status: BOOKING_STATUS.CANCELLED,
    note: booking.cancellationReason,
    changedBy: req.user._id,
  });
  if (booking.paymentStatus === PAYMENT_STATUS.PAID) {
    booking.paymentStatus = PAYMENT_STATUS.REFUND_PENDING;
  }
  await booking.save();
  broadcastAvailabilityUpdate({ equipmentId: booking.equipmentId, ownerId: booking.ownerId, bookingStatus: booking.bookingStatus });
  if (booking.paymentStatus !== PAYMENT_STATUS.REFUND_PENDING) {
    await releaseCouponReservation(booking);
  }

  await EquipmentUnit.updateOne(
    { _id: booking.equipmentUnitId, activeBookingId: booking._id },
    { $set: { availabilityStatus: UNIT_AVAILABILITY.AVAILABLE, activeBookingId: null } }
  );

  await createNotification({
    userId: booking.ownerId,
    title: `Booking Cancelled: ${booking.bookingNumber}`,
    message: `The farmer cancelled booking ${booking.bookingNumber}. Reason: ${booking.cancellationReason}`,
    type: NOTIFICATION_TYPES.SCHEDULE_CHANGE,
    relatedBookingId: booking._id,
    alsoEmail: true,
  });

  return sendSuccess(res, { message: 'Booking cancelled successfully', data: booking });
});

export const confirmBookingReturn = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  const isAuthorizedOwner =
    req.user.role === ROLES.OWNER && String(booking.ownerId) === String(req.user._id);
  if (!isAuthorizedOwner && req.user.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Only the rental owner or Super Admin can confirm this return');
  }
  if (!(BOOKING_TRANSITIONS[booking.bookingStatus] || []).includes(BOOKING_STATUS.RETURNED)) {
    throw new ApiError(400, 'This booking is not ready to be marked as returned');
  }

  const actualReturnAt = booking.actualReturnAt || new Date();
  booking.bookingStatus = BOOKING_STATUS.RETURNED;
  booking.actualReturnAt = actualReturnAt;
  booking.statusHistory.push({
    status: BOOKING_STATUS.RETURNED,
    note: 'Equipment return confirmed',
    changedBy: req.user._id,
    changedAt: actualReturnAt,
  });
  await Promise.all([
    booking.save(),
    EquipmentUnit.updateOne(
      { _id: booking.equipmentUnitId },
      { $set: { availabilityStatus: UNIT_AVAILABILITY.AVAILABLE, activeBookingId: null } }
    ),
    OperatorAssignment.updateOne(
      { bookingId: booking._id },
      { $set: { status: 'COMPLETED' } }
    ),
  ]);
  broadcastAvailabilityUpdate({
    equipmentId: booking.equipmentId,
    ownerId: booking.ownerId,
    bookingStatus: booking.bookingStatus,
  });
  if (booking.operatorId) {
    broadcastOperatorStatusUpdate({
      operatorId: booking.operatorId,
      ownerId: booking.ownerId,
      status: 'AVAILABLE',
    });
  }
  await createNotification({
    userId: booking.farmerId,
    title: `Equipment Returned: ${booking.bookingNumber}`,
    message: `The rental owner confirmed return of the equipment at ${actualReturnAt.toLocaleString('en-IN')}.`,
    titleHi: `उपकरण वापसी की पुष्टि: ${booking.bookingNumber}`,
    messageHi: `किराया मालिक ने ${booking.bookingNumber} के उपकरण की वापसी की पुष्टि कर दी है (${actualReturnAt.toLocaleString('hi-IN')}).`,
    type: NOTIFICATION_TYPES.EQUIPMENT_RETURNED,
    relatedBookingId: booking._id,
    idempotencyKey: `equipment-returned-${booking._id}`,
    alsoEmail: true,
  });
  return sendSuccess(res, {
    message: 'Equipment return confirmed',
    data: { bookingId: booking._id, bookingStatus: booking.bookingStatus, actualReturnAt },
  });
});

export const getBookingJobLog = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).select('farmerId ownerId operatorId').lean();
  if (!booking) throw new ApiError(404, 'Booking not found');
  const userId = String(req.user._id);
  if (req.user.role !== ROLES.SUPER_ADMIN && ![booking.farmerId, booking.ownerId, booking.operatorId].some((id) => String(id) === userId)) {
    throw new ApiError(403, 'You cannot view this job record');
  }
  const jobLog = await JobLog.findOne({ bookingId: req.params.id }).lean();
  return sendSuccess(res, { message: 'Job record fetched', data: jobLog });
});

export const confirmJobLog = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, farmerId: req.user._id });
  if (!booking) throw new ApiError(404, 'Booking not found');
  const jobLog = await JobLog.findOne({ bookingId: booking._id });
  if (!jobLog || jobLog.status !== 'COMPLETED') throw new ApiError(409, 'The operator has not submitted a completed job record yet');
  jobLog.farmerConfirmation = true;
  jobLog.farmerConfirmedAt = new Date();
  jobLog.status = 'CONFIRMED';
  const listing = await EquipmentListing.findById(booking.equipmentId).lean();
  if (listing) {
    const measuredQuantity = listing.pricing.unit === 'HOUR'
      ? Number((jobLog.endMeterReading - jobLog.startMeterReading).toFixed(2))
      : listing.pricing.unit === 'ACRE' ? Number(jobLog.areaCovered) : Number(booking.quantity);
    if (measuredQuantity > 0) {
      const coupon = booking.couponId ? await Coupon.findById(booking.couponId).lean() : null;
      booking.quantity = measuredQuantity;
      booking.pricingSnapshot = calculateBookingPricing({
        listing,
        quantity: measuredQuantity,
        deliveryRequested: booking.deliveryRequested,
        groupDiscountPercent: booking.groupBooking?.agreedDiscountPercent || 0,
        coupon,
      });
    }
  }
  await jobLog.save();
  await booking.save();
  await createNotification({
    userId: booking.ownerId,
    title: `Work confirmed: ${booking.bookingNumber}`,
    message: `The farmer confirmed ${jobLog.areaCovered} acres and ${Math.max(0, jobLog.endMeterReading - jobLog.startMeterReading)} equipment hours. Final bill: ₹${booking.pricingSnapshot.totalAmount}.`,
    type: NOTIFICATION_TYPES.SCHEDULE_CHANGE,
    relatedBookingId: booking._id,
  });
  await createNotification({
    userId: booking.farmerId,
    title: `Final work bill: ${booking.bookingNumber}`,
    message: `Confirmed work: ${jobLog.areaCovered} acres, ${Math.max(0, jobLog.endMeterReading - jobLog.startMeterReading)} equipment hours. Final bill ₹${booking.pricingSnapshot.totalAmount}.`,
    messageHi: `आपके काम का विवरण दर्ज हो गया है। अंतिम बिल ₹${booking.pricingSnapshot.totalAmount} है।`,
    type: NOTIFICATION_TYPES.SCHEDULE_CHANGE,
    relatedBookingId: booking._id,
    alsoEmail: true,
    alsoSms: true,
  });
  return sendSuccess(res, { message: 'Work record confirmed', data: jobLog });
});

export const requestExtension = asyncHandler(async (req, res) => {
  const { requestedEndDate, reason = '' } = req.body;
  const booking = await Booking.findOne({ _id: req.params.id, farmerId: req.user._id });
  if (!booking) throw new ApiError(404, 'Booking not found');

  const nextEnd = new Date(requestedEndDate);
  if (Number.isNaN(nextEnd.getTime()) || nextEnd <= booking.endDate) {
    throw new ApiError(400, 'Requested end date must be after the current end date');
  }

  booking.extensionRequests.push({ requestedEndDate: nextEnd, reason, status: 'PENDING' });
  await booking.save();

  await createNotification({
    userId: booking.ownerId,
    title: `Extension Requested: ${booking.bookingNumber}`,
    message: `Farmer requested an extension until ${nextEnd.toLocaleString('en-IN')}.`,
    type: NOTIFICATION_TYPES.SCHEDULE_CHANGE,
    relatedBookingId: booking._id,
  });

  return sendSuccess(res, { message: 'Extension request submitted', data: booking.extensionRequests });
});
