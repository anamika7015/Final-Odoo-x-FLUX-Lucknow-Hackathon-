import { BOOKING_STATUS, ROLES } from '../constants/index.js';
import { Booking, LocationHistory } from '../models/index.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

function canAccessTracking(user, booking) {
  const uid = String(user._id);
  return (
    user.role === ROLES.SUPER_ADMIN ||
    String(booking.farmerId) === uid ||
    String(booking.ownerId) === uid ||
    String(booking.operatorId) === uid
  );
}

export const startTracking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  const uid = String(req.user._id);
  if (String(booking.operatorId) !== uid && String(booking.ownerId) !== uid) {
    throw new ApiError(403, 'Only the assigned operator or owner can start tracking');
  }
  if (![BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.READY, BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS].includes(booking.bookingStatus)) {
    throw new ApiError(400, 'Tracking is only available for an active equipment booking');
  }
  booking.trackingActive = true;
  await booking.save();
  return sendSuccess(res, { message: 'Tracking started', data: { bookingId: booking._id, trackingActive: true } });
});

export const stopTracking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  const uid = String(req.user._id);
  if (String(booking.operatorId) !== uid && String(booking.ownerId) !== uid) {
    throw new ApiError(403, 'Only the assigned operator or owner can stop tracking');
  }
  booking.trackingActive = false;
  await booking.save();
  return sendSuccess(res, { message: 'Tracking stopped', data: { bookingId: booking._id, trackingActive: false } });
});

export const getLatestLocation = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId)
    .populate('equipmentId', 'name images location')
    .populate('operatorId', 'name phone')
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
      equipment: booking.equipmentId,
      operator: booking.operatorId,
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
