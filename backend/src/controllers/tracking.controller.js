import mongoose from 'mongoose';
import { Booking, EquipmentCategory, EquipmentListing, LocationHistory } from '../models/index.js';
import { broadcastTrackingStarted, broadcastTrackingStopped } from '../services/realtime.service.js';
import {
  canAccessTrackingBooking,
  canShareTrackingBooking,
  isTrackingLocationFresh,
  TRACKABLE_BOOKING_STATUSES,
} from '../services/tracking.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

function assertBookingId(bookingId) {
  if (!mongoose.isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid booking ID');
}

export const startTracking = asyncHandler(async (req, res) => {
  assertBookingId(req.params.bookingId);
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canShareTrackingBooking(req.user, booking)) {
    throw new ApiError(403, 'Only the assigned operator or equipment owner can start tracking');
  }
  if (!TRACKABLE_BOOKING_STATUSES.includes(booking.bookingStatus)) {
    throw new ApiError(400, 'Tracking is only available for an active equipment booking');
  }
  booking.trackingActive = true;
  await booking.save();
  broadcastTrackingStarted({ bookingId: booking._id, bookingStatus: booking.bookingStatus });
  return sendSuccess(res, {
    message: 'Tracking started',
    data: { bookingId: booking._id, trackingActive: true, bookingStatus: booking.bookingStatus },
  });
});

export const stopTracking = asyncHandler(async (req, res) => {
  assertBookingId(req.params.bookingId);
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canShareTrackingBooking(req.user, booking)) {
    throw new ApiError(403, 'Only the assigned operator or equipment owner can stop tracking');
  }
  booking.trackingActive = false;
  await booking.save();
  broadcastTrackingStopped({ bookingId: booking._id, bookingStatus: booking.bookingStatus });
  return sendSuccess(res, { message: 'Tracking stopped', data: { bookingId: booking._id, trackingActive: false } });
});

export const getLatestLocation = asyncHandler(async (req, res) => {
  assertBookingId(req.params.bookingId);
  const booking = await Booking.findById(req.params.bookingId)
    .populate({
      path: 'equipmentId',
      select: 'name equipmentCode images categoryId location',
      populate: { path: 'categoryId', select: 'name' },
    })
    .populate('operatorId', 'name phone')
    .populate('farmerId', 'name')
    .populate('ownerId', 'name')
    .populate('fieldId', 'fieldName village district coordinates')
    .lean();
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canAccessTrackingBooking(req.user, booking)) {
    throw new ApiError(403, 'Unauthorized tracking access');
  }

  return sendSuccess(res, {
    message: 'Latest location fetched',
    data: {
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      bookingStatus: booking.bookingStatus,
      trackingActive: booking.trackingActive,
      trackingStatus: booking.trackingActive
        ? (isTrackingLocationFresh(booking.latestLocation?.recordedAt) ? 'ONLINE' : booking.latestLocation ? 'OFFLINE' : 'WAITING')
        : 'STOPPED',
      latestLocation: booking.latestLocation || null,
      startDate: booking.startDate,
      endDate: booking.endDate,
      returnDueAt: booking.returnDueAt,
      actualReturnAt: booking.actualReturnAt,
      serverNow: new Date().toISOString(),
      equipment: booking.equipmentId,
      operator: booking.operatorId,
      farmer: booking.farmerId,
      owner: booking.ownerId,
      destinationField: booking.fieldId,
    },
  });
});

export const getLocationHistory = asyncHandler(async (req, res) => {
  assertBookingId(req.params.bookingId);
  const booking = await Booking.findById(req.params.bookingId).select('farmerId ownerId operatorId').lean();
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canAccessTrackingBooking(req.user, booking)) {
    throw new ApiError(403, 'Unauthorized tracking access');
  }

  const history = await LocationHistory.find({ bookingId: req.params.bookingId })
    .sort({ recordedAt: -1 })
    .limit(200)
    .lean();

  return sendSuccess(res, { message: 'Location history fetched', data: history });
});

export const listActiveTrackingSessions = asyncHandler(async (req, res) => {
  const { categoryId, bookingStatus } = req.query;
  const filter = {
    trackingActive: true,
    bookingStatus: { $in: TRACKABLE_BOOKING_STATUSES },
  };
  if (bookingStatus) {
    if (!TRACKABLE_BOOKING_STATUSES.includes(bookingStatus)) {
      throw new ApiError(400, 'Invalid active booking status filter');
    }
    filter.bookingStatus = bookingStatus;
  }
  if (categoryId) {
    if (!mongoose.isValidObjectId(categoryId)) throw new ApiError(400, 'Invalid equipment category ID');
    const equipmentIds = await EquipmentListing.find({ categoryId }).distinct('_id');
    filter.equipmentId = { $in: equipmentIds };
  }

  const [bookings, categories] = await Promise.all([
    Booking.find(filter)
      .populate({
        path: 'equipmentId',
        select: 'name equipmentCode images categoryId',
        populate: { path: 'categoryId', select: 'name' },
      })
      .populate('operatorId', 'name phone')
      .populate('farmerId', 'name phone')
      .populate('ownerId', 'name phone')
      .sort({ 'latestLocation.recordedAt': -1, updatedAt: -1 })
      .lean(),
    EquipmentCategory.find({ isActive: true }).select('name').sort({ name: 1 }).lean(),
  ]);
  const serverNow = new Date();
  const sessions = bookings.map((booking) => ({
    bookingId: booking._id,
    bookingNumber: booking.bookingNumber,
    bookingStatus: booking.bookingStatus,
    trackingActive: booking.trackingActive,
    trackingStatus: isTrackingLocationFresh(booking.latestLocation?.recordedAt, serverNow.getTime())
      ? 'ONLINE'
      : booking.latestLocation
        ? 'OFFLINE'
        : 'WAITING',
    latestLocation: booking.latestLocation || null,
    startDate: booking.startDate,
    endDate: booking.endDate,
    equipment: booking.equipmentId,
    operator: booking.operatorId,
    farmer: booking.farmerId,
    owner: booking.ownerId,
  }));
  return sendSuccess(res, {
    message: 'Active tracking sessions fetched',
    data: { sessions, categories, serverNow },
  });
});
