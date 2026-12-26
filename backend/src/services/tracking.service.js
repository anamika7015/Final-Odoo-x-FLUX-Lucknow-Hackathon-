import { BOOKING_STATUS, ROLES } from '../constants/index.js';

export const TRACKABLE_BOOKING_STATUSES = [
  BOOKING_STATUS.CONFIRMED,
  BOOKING_STATUS.READY,
  BOOKING_STATUS.ON_THE_WAY,
  BOOKING_STATUS.IN_PROGRESS,
  BOOKING_STATUS.RETURN_PENDING,
  BOOKING_STATUS.OVERDUE,
];

export function isValidLocationPayload(payload = {}) {
  const { bookingId, lat, lng, accuracy = 0, heading = null, speed = null, positionTimestamp } = payload;
  const timestampIsValid = positionTimestamp === undefined
    || (
      Number.isFinite(positionTimestamp)
      && positionTimestamp <= Date.now() + 60_000
      && Date.now() - positionTimestamp <= 120_000
    );
  return (
    typeof bookingId === 'string'
    && /^[a-f\d]{24}$/i.test(bookingId)
    && typeof lat === 'number'
    && typeof lng === 'number'
    && Number.isFinite(lat)
    && Number.isFinite(lng)
    && lat >= -90
    && lat <= 90
    && lng >= -180
    && lng <= 180
    && Number.isFinite(accuracy)
    && accuracy >= 0
    && accuracy <= 10_000
    && (heading === null || (Number.isFinite(heading) && heading >= 0 && heading <= 360))
    && (speed === null || (Number.isFinite(speed) && speed >= 0))
    && timestampIsValid
  );
}

export function canAccessTrackingBooking(user, booking) {
  const userId = String(user?._id);
  return (
    user?.role === ROLES.SUPER_ADMIN
    || String(booking?.farmerId?._id || booking?.farmerId) === userId
    || String(booking?.ownerId?._id || booking?.ownerId) === userId
    || String(booking?.operatorId?._id || booking?.operatorId) === userId
  );
}

export function canShareTrackingBooking(user, booking) {
  const userId = String(user?._id);
  return (
    (user?.role === ROLES.OPERATOR && String(booking?.operatorId?._id || booking?.operatorId) === userId)
    || (user?.role === ROLES.OWNER && String(booking?.ownerId?._id || booking?.ownerId) === userId)
  );
}

export function isTrackingLocationFresh(recordedAt, now = Date.now()) {
  const time = recordedAt ? new Date(recordedAt).getTime() : NaN;
  return Number.isFinite(time) && time <= now && now - time <= 60_000;
}

export function hasMovedSignificantly(previous, lat, lng, thresholdMeters = 20) {
  if (!Number.isFinite(previous?.lat) || !Number.isFinite(previous?.lng)) return true;
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const lat1 = radians(previous.lat);
  const lat2 = radians(lat);
  const deltaLat = lat2 - lat1;
  const deltaLng = radians(lng - previous.lng);
  const haversine = Math.sin(deltaLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
  const distanceMeters = 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
  return distanceMeters >= thresholdMeters;
}
