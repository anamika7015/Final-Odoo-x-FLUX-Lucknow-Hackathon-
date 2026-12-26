export function isValidLocationPayload(payload = {}) {
  const { bookingId, lat, lng, accuracy = 0, heading = null, speed = null } = payload;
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
  );
}
