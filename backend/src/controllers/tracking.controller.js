import { BOOKING_STATUS, ROLES } from '../constants/index.js';
import { Booking, LocationHistory } from '../models/index.js';
import { broadcastTrackingStarted, broadcastTrackingStopped } from '../services/realtime.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

const TRACKABLE_STATUSES = [
  BOOKING_STATUS.CONFIRMED,
  BOOKING_STATUS.READY,
  BOOKING_STATUS.ON_THE_WAY,
  BOOKING_STATUS.IN_PROGRESS,
  BOOKING_STATUS.RETURN_PENDING,
  BOOKING_STATUS.OVERDUE,
];

function canAccessTracking(user, booking) {
  const uid = String(user._id);
  const idOf = (value) => String(value?._id || value);
  return (
    user.role === ROLES.SUPER_ADMIN ||
    idOf(booking.farmerId) === uid ||
    idOf(booking.ownerId) === uid ||
    idOf(booking.operatorId) === uid
  );
}

function canShareTracking(user, booking) {
  return (
    (user.role === ROLES.OPERATOR && String(booking.operatorId) === String(user._id)) ||
    (user.role === ROLES.OWNER && String(booking.ownerId) === String(user._id))
  );
}

export const startTracking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canShareTracking(req.user, booking)) {
    throw new ApiError(403, 'Only the assigned operator or equipment owner can start tracking');
  }
  if (!TRACKABLE_STATUSES.includes(booking.bookingStatus)) {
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
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canShareTracking(req.user, booking)) {
    throw new ApiError(403, 'Only the assigned operator or equipment owner can stop tracking');
  }
  booking.trackingActive = false;
  await booking.save();
  broadcastTrackingStopped({ bookingId: booking._id, bookingStatus: booking.bookingStatus });
  return sendSuccess(res, { message: 'Tracking stopped', data: { bookingId: booking._id, trackingActive: false } });
});

export const getLatestLocation = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId)
    .populate('equipmentId', 'name images location')
    .populate('operatorId', 'name phone')
    .populate('farmerId', 'name')
    .populate('ownerId', 'name')
    .populate('fieldId', 'fieldName village district coordinates')
    .lean();
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canAccessTracking(req.user, booking)) {
    throw new ApiError(403, 'Unauthorized tracking access');
  }

  return sendSuccess(res, {
    message: 'Latest location fetched',
    data: {
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      bookingStatus: booking.bookingStatus,
      trackingActive: booking.trackingActive,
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
  const booking = await Booking.findById(req.params.bookingId).select('farmerId ownerId operatorId').lean();
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!canAccessTracking(req.user, booking)) {
    throw new ApiError(403, 'Unauthorized tracking access');
  }

  const history = await LocationHistory.find({ bookingId: req.params.bookingId })
    .sort({ recordedAt: -1 })
    .limit(200)
    .lean();

  return sendSuccess(res, { message: 'Location history fetched', data: history });
});
