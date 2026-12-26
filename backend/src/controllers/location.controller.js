import { ROLES } from '../constants/index.js';
import { FarmerProfile, OwnerProfile } from '../models/index.js';
import { reverseGeocode } from '../services/geocoding.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

const toRadians = (degrees) => (degrees * Math.PI) / 180;

function distanceMeters(first, second) {
  const [lng1, lat1] = first;
  const [lng2, lat2] = second;
  const latDelta = toRadians(lat2 - lat1);
  const lngDelta = toRadians(lng2 - lng1);
  const haversine =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(lngDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function getProfileModel(role) {
  if (role === ROLES.FARMER) return FarmerProfile;
  if (role === ROLES.OWNER) return OwnerProfile;
  throw new ApiError(403, 'Current location is only available to farmers and rental owners');
}

export const getCurrentLocation = asyncHandler(async (req, res) => {
  const Profile = getProfileModel(req.user.role);
  const profile = await Profile.findOne({ userId: req.user._id }).select('currentLocation').lean();
  return sendSuccess(res, { message: 'Current location fetched', data: profile?.currentLocation || null });
});

export const updateCurrentLocation = asyncHandler(async (req, res) => {
  const Profile = getProfileModel(req.user.role);
  const { lat, lng, accuracy } = req.body;
  const existing = await Profile.findOne({ userId: req.user._id }).select('currentLocation').lean();
  const previous = existing?.currentLocation;
  const previousCoordinates = previous?.geo?.coordinates;
  const capturedAt = previous?.capturedAt ? new Date(previous.capturedAt) : null;
  if (
    previousCoordinates?.length === 2 &&
    capturedAt &&
    Date.now() - capturedAt.getTime() < 60 * 1000
  ) {
    return sendSuccess(res, {
      message: 'Location update was received too recently; the saved location is unchanged',
      data: { ...previous, unchanged: true },
    });
  }
  if (
    previousCoordinates?.length === 2 &&
    capturedAt &&
    Date.now() - capturedAt.getTime() < 5 * 60 * 1000 &&
    distanceMeters(previousCoordinates, [lng, lat]) < 200
  ) {
    return sendSuccess(res, {
      message: 'Current location is already up to date',
      data: { ...previous, unchanged: true },
    });
  }

  const address = await reverseGeocode(lat, lng);
  const currentLocation = {
    geo: { type: 'Point', coordinates: [lng, lat] },
    accuracy,
    capturedAt: new Date(),
    address,
  };
  await Profile.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { currentLocation }, $setOnInsert: { userId: req.user._id } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  return sendSuccess(res, { message: 'Current location and address synchronized', data: currentLocation });
});
