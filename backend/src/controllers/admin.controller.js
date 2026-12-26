import {
  ACTIVE_HOLD_STATUSES,
  ACCOUNT_STATUS,
  BOOKING_STATUS,
  EQUIPMENT_STATUS,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
  ROLES,
  UNIT_AVAILABILITY,
} from '../constants/index.js';
import {
  AuditLog,
  Booking,
  DepositTransaction,
  EquipmentCategory,
  EquipmentListing,
  EquipmentUnit,
  Expense,
  FuelLog,
  JobLog,
  LocationHistory,
  MaintenanceRecord,
  Notification,
  OperatorAssignment,
  OperatorProfile,
  OwnerProfile,
  Payment,
  RefreshToken,
  SparePart,
  User,
} from '../models/index.js';
import { logAudit } from '../services/audit.service.js';
import { deleteFromCloudinary } from '../services/cloudinary.service.js';
import { createNotification } from '../services/notification.service.js';
import { enrichOperatorAvailability } from '../services/operator.service.js';
import { findNextAvailableDate, getMaintenanceInterval } from '../services/booking.service.js';
import { addEquipmentImages, removeEquipmentImage } from '../services/equipment-image.service.js';
import { broadcastAvailabilityUpdate } from '../services/realtime.service.js';
import { generateCode } from '../utils/crypto.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const [
    totalFarmers,
    totalOwners,
    totalOperators,
    totalEquipment,
    totalBookings,
    pendingEquipment,
    paidPayments,
    recentBookings,
    auditLogs,
  ] = await Promise.all([
    User.countDocuments({ role: ROLES.FARMER }),
    User.countDocuments({ role: ROLES.OWNER }),
    User.countDocuments({ role: ROLES.OPERATOR }),
    EquipmentListing.countDocuments(),
    Booking.countDocuments(),
    EquipmentListing.countDocuments({ status: EQUIPMENT_STATUS.PENDING_APPROVAL }),
    Payment.find({ status: PAYMENT_STATUS.PAID }).select('amount paidAt createdAt').lean(),
    Booking.find()
      .populate('equipmentId', 'name')
      .populate('farmerId', 'name')
      .populate('ownerId', 'name')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    AuditLog.find().populate('actorId', 'name role').sort({ createdAt: -1 }).limit(12).lean(),
  ]);

  const totalRevenue = paidPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

  return sendSuccess(res, {
    message: 'Admin dashboard fetched',
    data: {
      stats: {
        totalFarmers,
        totalOwners,
        totalOperators,
        totalEquipment,
        totalBookings,
        totalPayments: paidPayments.length,
        totalRevenue,
        pendingEquipment,
      },
      recentBookings,
      auditLogs,
    },
  });
});

export const listFarmers = asyncHandler(async (_req, res) => {
  const farmers = await User.find({ role: ROLES.FARMER }).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, { message: 'Farmers fetched', data: farmers });
});

export const listOwners = asyncHandler(async (req, res) => {
  const { status, search = '' } = req.query;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const filter = {};

  const userFilter = { role: ROLES.OWNER };
  if (status) {
    if (!Object.values(ACCOUNT_STATUS).includes(status)) throw new ApiError(400, 'Invalid account status');
    userFilter.accountStatus = status;
  }

  const escapedSearch = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (escapedSearch) {
    const matcher = new RegExp(escapedSearch, 'i');
    const matchingUsers = await User.find({
      role: ROLES.OWNER,
      $or: [{ name: matcher }, { email: matcher }, { phone: matcher }],
    }).distinct('_id');
    filter.$or = [
      { 'businessDetails.businessName': matcher },
      { 'businessDetails.legalBusinessName': matcher },
      { 'address.district': matcher },
      { 'address.state': matcher },
      { userId: { $in: matchingUsers } },
    ];
  }

  if (status) {
    const matchingStatusUsers = await User.find(userFilter).distinct('_id');
    filter.userId = { $in: matchingStatusUsers };
  }

  const [owners, total] = await Promise.all([
    OwnerProfile.find(filter)
      .populate('userId', 'name email phone avatar accountStatus role createdAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    OwnerProfile.countDocuments(filter),
  ]);
  return sendSuccess(res, {
    message: 'Rental owners fetched',
    data: { owners, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

export const getOwnerDetails = asyncHandler(async (req, res) => {
  const owner = await OwnerProfile.findById(req.params.id)
    .select('+taxDetails.gstin +taxDetails.pan')
    .populate('userId', 'name email phone avatar accountStatus role createdAt')
    .lean();
  if (!owner || owner.userId?.role !== ROLES.OWNER) throw new ApiError(404, 'Owner profile not found');
  const listings = await EquipmentListing.find({ ownerId: owner.userId._id })
    .select('name brand model status images pricing location createdAt updatedAt')
    .populate('categoryId', 'name')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, {
    message: 'Rental owner details fetched',
    data: { owner, listings },
  });
});

const getOwnerProfileAndUser = async (profileId) => {
  const owner = await OwnerProfile.findById(profileId).lean();
  if (!owner) throw new ApiError(404, 'Owner profile not found');
  const user = await User.findOne({ _id: owner.userId, role: ROLES.OWNER });
  if (!user) throw new ApiError(404, 'Owner account not found');
  return { owner, user };
};

const auditAdminAction = (req, { action, resourceType, resourceId, metadata = {} }) =>
  logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action,
    resourceType,
    resourceId,
    metadata,
    ipAddress: req.ip,
  });

export const createAdminListing = asyncHandler(async (req, res) => {
  const { ownerId, categoryId, location: submittedLocation = {}, pricing, initialUnits, ...fields } = req.body;
  const [owner, ownerProfile, category] = await Promise.all([
    User.findOne({ _id: ownerId, role: ROLES.OWNER, accountStatus: ACCOUNT_STATUS.ACTIVE }).select('_id').lean(),
    OwnerProfile.findOne({ userId: ownerId }).select('address').lean(),
    EquipmentCategory.findOne({ _id: categoryId, isActive: true }).select('_id').lean(),
  ]);
  if (!owner) throw new ApiError(400, 'Select an active rental owner');
  if (!ownerProfile) throw new ApiError(400, 'The selected owner must complete a business profile first');
  if (!category) throw new ApiError(400, 'Select an active equipment category');
  if ((submittedLocation.lat === undefined) !== (submittedLocation.lng === undefined)) {
    throw new ApiError(400, 'Provide both latitude and longitude');
  }

  const profileAddress = ownerProfile.address || {};
  const profileCoordinates = profileAddress.locationCaptured
    ? profileAddress.location?.coordinates
    : undefined;
  const [profileLng, profileLat] = profileCoordinates?.length === 2 ? profileCoordinates : [];
  const location = {
    village: submittedLocation.village || profileAddress.village || '',
    district: submittedLocation.district || profileAddress.district || '',
    state: submittedLocation.state || profileAddress.state || '',
    pincode: submittedLocation.pincode || profileAddress.pincode || '',
  };
  if (!location.district || !location.state) {
    throw new ApiError(400, 'The selected rental owner must have a district and state in their profile');
  }
  const lat = submittedLocation.lat ?? profileLat;
  const lng = submittedLocation.lng ?? profileLng;
  const locationCaptured =
    (submittedLocation.lat !== undefined && submittedLocation.lng !== undefined) ||
    profileCoordinates?.length === 2;
  const geo = { type: 'Point', coordinates: [lng ?? 75.8577, lat ?? 22.7196] };
  const unitCount = Number(initialUnits || 1);
  let listing;
  let units;
  try {
    listing = await EquipmentListing.create({
      ownerId,
      categoryId,
      equipmentCode: generateCode('EQ'),
      ...fields,
      location: { ...location, locationCaptured, geo },
      pricing,
      status: fields.status || EQUIPMENT_STATUS.APPROVED,
    });
    units = await EquipmentUnit.insertMany(Array.from({ length: unitCount }, (_, index) => ({
      listingId: listing._id,
      ownerId,
      assetCode: `${generateCode('UNIT')}-${index + 1}`,
      condition: 'EXCELLENT',
      availabilityStatus: UNIT_AVAILABILITY.AVAILABLE,
      currentLocation: geo,
    })));
  } catch (error) {
    if (listing) await Promise.all([
      EquipmentUnit.deleteMany({ listingId: listing._id }),
      listing.deleteOne(),
    ]);
    throw error;
  }

  await auditAdminAction(req, {
    action: 'EQUIPMENT_CREATED',
    resourceType: 'EquipmentListing',
    resourceId: listing._id,
    metadata: { ownerId, name: listing.name, initialUnits: unitCount },
  });
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Equipment listing created',
    data: { listing, units },
  });
});

export const getAdminEquipmentById = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findById(req.params.id)
    .populate('categoryId', 'name slug')
    .populate('ownerId', 'name email phone')
    .lean();
  if (!listing) throw new ApiError(404, 'Equipment listing not found');
  const units = await EquipmentUnit.find({ listingId: listing._id }).lean();
  return sendSuccess(res, { message: 'Equipment fetched', data: { listing, units } });
});

export const uploadAdminEquipmentImages = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Equipment listing not found');
  const images = await addEquipmentImages(listing, req.files || []);
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });
  return sendSuccess(res, { message: 'Images uploaded successfully', data: images });
});

export const deleteAdminEquipmentImage = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Equipment listing not found');
  const images = await removeEquipmentImage(listing, req.params.imageId);
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });
  return sendSuccess(res, { message: 'Image removed', data: images });
});

export const updateOwnerAccountStatus = asyncHandler(async (req, res) => {
  const { accountStatus } = req.body;
  if (![ACCOUNT_STATUS.ACTIVE, ACCOUNT_STATUS.SUSPENDED].includes(accountStatus)) {
    throw new ApiError(400, 'Owner account status must be ACTIVE or SUSPENDED');
  }
  const { owner, user } = await getOwnerProfileAndUser(req.params.id);
  user.accountStatus = accountStatus;
  await user.save();
  await auditAdminAction(req, {
    action: accountStatus === ACCOUNT_STATUS.SUSPENDED ? 'OWNER_ACCOUNT_SUSPENDED' : 'OWNER_ACCOUNT_UNBANNED',
    resourceType: 'User',
    resourceId: user._id,
    metadata: { ownerProfileId: owner._id, accountStatus },
  });
  return sendSuccess(res, { message: `Owner account ${accountStatus.toLowerCase()}`, data: user.toObject() });
});

const listingHasActiveBookings = (listingId) =>
  Booking.exists({ equipmentId: listingId, bookingStatus: { $in: ACTIVE_HOLD_STATUSES } });

const deleteListingAssets = async (listing) => {
  await Promise.all((listing.images || []).map((image) => deleteFromCloudinary(image.publicId)));
};

const deleteListing = async (listing) => {
  const units = await EquipmentUnit.find({ listingId: listing._id }).select('_id').lean();
  const unitIds = units.map(({ _id }) => _id);
  await Promise.all([
    EquipmentUnit.deleteMany({ listingId: listing._id }),
    ...(unitIds.length
      ? [
          MaintenanceRecord.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          FuelLog.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          JobLog.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          LocationHistory.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          OperatorAssignment.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          Expense.updateMany({ equipmentUnitId: { $in: unitIds } }, { $set: { equipmentUnitId: null } }),
        ]
      : []),
    Booking.updateMany(
      { equipmentId: listing._id, bookingStatus: { $nin: ACTIVE_HOLD_STATUSES } },
      { $unset: { equipmentId: 1, equipmentUnitId: 1 } }
    ),
    EquipmentListing.deleteOne({ _id: listing._id }),
  ]);
};

export const updateListingVisibility = asyncHandler(async (req, res) => {
  const { action } = req.body;
  if (!['PAUSE', 'UNPAUSE'].includes(action)) throw new ApiError(400, 'Action must be PAUSE or UNPAUSE');
  const listing = await EquipmentListing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Equipment listing not found');
  if (action === 'PAUSE' && listing.status !== EQUIPMENT_STATUS.APPROVED) {
    throw new ApiError(409, 'Only approved listings can be paused');
  }
  if (action === 'UNPAUSE' && listing.status !== EQUIPMENT_STATUS.PAUSED) {
    throw new ApiError(409, 'Only paused listings can be unpaused');
  }
  listing.status = action === 'PAUSE' ? EQUIPMENT_STATUS.PAUSED : EQUIPMENT_STATUS.APPROVED;
  await listing.save();
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });
  await auditAdminAction(req, {
    action: action === 'PAUSE' ? 'LISTING_PAUSED' : 'LISTING_UNPAUSED',
    resourceType: 'EquipmentListing',
    resourceId: listing._id,
    metadata: { ownerId: listing.ownerId },
  });
  return sendSuccess(res, { message: `Listing ${action.toLowerCase()}d`, data: listing });
});

export const deleteAdminListing = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Equipment listing not found');
  if (await listingHasActiveBookings(listing._id)) {
    throw new ApiError(409, 'Cannot delete a listing with active bookings');
  }
  await deleteListingAssets(listing);
  await deleteListing(listing);
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });
  await auditAdminAction(req, {
    action: 'LISTING_DELETED',
    resourceType: 'EquipmentListing',
    resourceId: listing._id,
    metadata: { ownerId: listing.ownerId, name: listing.name },
  });
  return sendSuccess(res, { message: 'Equipment listing permanently deleted', data: { id: listing._id } });
});

export const deleteOwner = asyncHandler(async (req, res) => {
  const { owner, user } = await getOwnerProfileAndUser(req.params.id);
  const listings = await EquipmentListing.find({ ownerId: user._id }).select('images').lean();
  const listingIds = listings.map(({ _id }) => _id);
  const activeBooking = await Booking.exists({
    $or: [{ ownerId: user._id }, { equipmentId: { $in: listingIds } }],
    bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
  });
  if (activeBooking) throw new ApiError(409, 'Cannot delete an owner with active bookings');

  const ownerAssets = await OwnerProfile.findById(owner._id)
    .select('+documents.gstCertificate +documents.businessRegistration +documents.optionalDoc')
    .lean();
  const userAssets = await User.findById(user._id).select('+avatarPublicId').lean();
  await Promise.all(listings.map(deleteListingAssets));
  const documentAssets = [
    ownerAssets?.documents?.gstCertificate,
    ownerAssets?.documents?.businessRegistration,
    ownerAssets?.documents?.optionalDoc,
  ];
  await Promise.all([
    deleteFromCloudinary(userAssets?.avatarPublicId),
    deleteFromCloudinary(ownerAssets?.businessDetails?.shopPhoto?.publicId),
    deleteFromCloudinary(ownerAssets?.businessDetails?.logo?.publicId),
    ...documentAssets.map((document) =>
      deleteFromCloudinary(document?.publicId, {
        isPrivate: true,
        resourceType: document?.secureUrl?.endsWith('.pdf') ? 'raw' : 'image',
      })
    ),
  ]);

  const operators = await OperatorProfile.find({ ownerId: user._id }).select('userId').lean();
  const operatorIds = operators.map(({ userId }) => userId);
  const units = await EquipmentUnit.find({ ownerId: user._id }).select('_id').lean();
  const unitIds = units.map(({ _id }) => _id);
  const deletions = [
    OwnerProfile.deleteOne({ _id: owner._id }),
    OperatorProfile.deleteMany({ ownerId: user._id }),
    EquipmentListing.deleteMany({ ownerId: user._id }),
    EquipmentUnit.deleteMany({ ownerId: user._id }),
    Expense.deleteMany({ ownerId: user._id }),
    SparePart.deleteMany({ ownerId: user._id }),
    Notification.deleteMany({ userId: user._id }),
    RefreshToken.deleteMany({ userId: user._id }),
    User.deleteOne({ _id: user._id }),
    ...(operatorIds.length
      ? [
          Notification.deleteMany({ userId: { $in: operatorIds } }),
          RefreshToken.deleteMany({ userId: { $in: operatorIds } }),
          User.updateMany({ _id: { $in: operatorIds } }, { $set: { accountStatus: ACCOUNT_STATUS.SUSPENDED } }),
        ]
      : []),
    ...(unitIds.length
      ? [
          MaintenanceRecord.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          FuelLog.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          JobLog.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          LocationHistory.deleteMany({ equipmentUnitId: { $in: unitIds } }),
          OperatorAssignment.deleteMany({ equipmentUnitId: { $in: unitIds } }),
        ]
      : []),
    ...(listingIds.length
      ? [Booking.updateMany(
          { equipmentId: { $in: listingIds }, bookingStatus: { $nin: ACTIVE_HOLD_STATUSES } },
          { $unset: { equipmentId: 1, equipmentUnitId: 1 } }
        )]
      : []),
    Booking.updateMany({ ownerId: user._id }, { $unset: { ownerId: 1 } }),
    Payment.updateMany({ ownerId: user._id }, { $unset: { ownerId: 1 } }),
    DepositTransaction.updateMany({ ownerId: user._id }, { $unset: { ownerId: 1 } }),
  ];
  await Promise.all(deletions);
  await auditAdminAction(req, {
    action: 'OWNER_DELETED',
    resourceType: 'OwnerProfile',
    resourceId: owner._id,
    metadata: { userId: user._id, listingsDeleted: listings.length },
  });
  return sendSuccess(res, {
    message: 'Rental owner permanently deleted',
    data: { ownerProfileId: owner._id, userId: user._id, listingsDeleted: listings.length },
  });
});

export const listAdminOperators = asyncHandler(async (_req, res) => {
  const operators = await OperatorProfile.find()
    .populate('userId', 'name email phone accountStatus')
    .populate('ownerId', 'name email')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, { message: 'Operators fetched', data: await enrichOperatorAvailability(operators) });
});

export const listAdminEquipment = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = status ? { status } : {};
  const equipment = await EquipmentListing.find(filter)
    .populate('categoryId', 'name')
    .populate('ownerId', 'name email')
    .sort({ createdAt: -1 })
    .lean();
  const listingIds = equipment.map((item) => item._id);
  const units = await EquipmentUnit.find({
    listingId: { $in: listingIds },
    availabilityStatus: { $ne: UNIT_AVAILABILITY.RETIRED },
  }).select('_id listingId availabilityStatus').lean();
  const unitIds = units.map((unit) => unit._id);
  const now = new Date();
  const [bookings, maintenanceRecords] = await Promise.all([
    Booking.find({
      equipmentUnitId: { $in: unitIds },
      bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
      endDate: { $gt: now },
      $or: [{ bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } }, { holdExpiresAt: { $gt: now } }],
    }).select('equipmentId equipmentUnitId startDate endDate bookingStatus').lean(),
    MaintenanceRecord.find({
      equipmentUnitId: { $in: unitIds },
      status: { $ne: 'CANCELLED' },
    }).select('equipmentUnitId serviceDate maintenanceStartAt maintenanceEndAt downtimeHours status').lean(),
  ]);
  const occupiedNow = new Set(bookings
    .filter((booking) => booking.startDate <= now && booking.endDate > now)
    .map((booking) => String(booking.equipmentUnitId)));
  const unitMap = new Map();
  for (const unit of units) {
    const key = String(unit.listingId);
    if (!unitMap.has(key)) unitMap.set(key, []);
    unitMap.get(key).push(unit);
  }
  const enriched = equipment.map((item) => {
    const listingUnits = unitMap.get(String(item._id)) || [];
    const availableUnits = listingUnits.filter((unit) =>
      ![UNIT_AVAILABILITY.MAINTENANCE, UNIT_AVAILABILITY.BREAKDOWN, UNIT_AVAILABILITY.RETIRED, UNIT_AVAILABILITY.IN_USE].includes(unit.availabilityStatus) &&
      !occupiedNow.has(String(unit._id))
    ).length;
    const nextAvailableAt = findNextAvailableDate({ units: listingUnits, bookings, maintenanceRecords, now });
    const hasCurrentBooking = bookings.some((booking) =>
      booking.startDate <= now && booking.endDate > now &&
      listingUnits.some((unit) => String(unit._id) === String(booking.equipmentUnitId))
    );
    const hasCurrentMaintenance = maintenanceRecords.some((record) => {
      const { start, end } = getMaintenanceInterval(record);
      return listingUnits.some((unit) => String(unit._id) === String(record.equipmentUnitId)) &&
        start <= now && (!end || end > now);
    });
    return {
      ...item,
      availability: {
        availableUnits,
        totalUnits: listingUnits.length,
        nextAvailableAt,
        status: availableUnits > 0
          ? 'AVAILABLE'
          : hasCurrentMaintenance
            ? 'MAINTENANCE'
            : hasCurrentBooking
              ? 'BOOKED'
              : nextAvailableAt
                ? 'UPCOMING'
                : 'UNAVAILABLE',
      },
    };
  });
  return sendSuccess(res, { message: 'Equipment fetched', data: enriched });
});

export const approveEquipment = asyncHandler(async (req, res) => {
  const { decision, rejectionReason = '', isFeatured } = req.body;
  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    throw new ApiError(400, 'Decision must be APPROVED or REJECTED');
  }

  const listing = await EquipmentListing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Equipment listing not found');

  listing.status = decision;
  listing.rejectionReason = decision === 'REJECTED' ? rejectionReason : '';
  listing.approvedAt = new Date();
  listing.approvedBy = req.user._id;
  if (typeof isFeatured === 'boolean') listing.isFeatured = isFeatured;
  await listing.save();
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });

  await auditAdminAction(req, {
    action: `LISTING_${decision}`,
    resourceType: 'EquipmentListing',
    resourceId: listing._id,
    metadata: { ownerId: listing.ownerId, isFeatured: listing.isFeatured },
  });
  await createNotification({
    userId: listing.ownerId,
    title: `Equipment ${decision}: ${listing.name}`,
    message:
      decision === 'APPROVED'
        ? `${listing.name} is now live on the Dharti Agri Rental marketplace.`
        : `${listing.name} was rejected. Reason: ${rejectionReason}`,
    type: NOTIFICATION_TYPES.EQUIPMENT_APPROVAL,
    alsoEmail: true,
    idempotencyKey: `equipment-decision-${listing._id}-${decision}`,
  });

  return sendSuccess(res, { message: `Equipment ${decision.toLowerCase()}`, data: listing });
});

export const updateAdminListing = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Equipment listing not found');
  const { categoryId, pricing, location, status, ...fields } = req.body;

  if (categoryId) {
    const category = await EquipmentCategory.findOne({ _id: categoryId, isActive: true });
    if (!category) throw new ApiError(400, 'Select an active equipment category');
    listing.categoryId = category._id;
  }
  Object.assign(listing, fields);
  if (pricing) listing.pricing = { ...listing.pricing.toObject(), ...pricing };
  if (location) {
    const addressChanged = ['village', 'district', 'state', 'pincode'].some(
      (key) => location[key] !== undefined && location[key] !== listing.location?.[key]
    );
    listing.location = {
      ...listing.location.toObject(),
      ...location,
      ...(addressChanged ? { locationCaptured: false } : {}),
    };
  }
  if (status) listing.status = status;
  await listing.save();
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });

  await auditAdminAction(req, {
    action: 'LISTING_UPDATED',
    resourceType: 'EquipmentListing',
    resourceId: listing._id,
    metadata: { updatedFields: Object.keys(req.body) },
  });
  return sendSuccess(res, { message: 'Equipment listing updated', data: listing });
});

export const listAdminBookings = asyncHandler(async (_req, res) => {
  const bookings = await Booking.find()
    .populate('equipmentId', 'name location')
    .populate('farmerId', 'name phone')
    .populate('ownerId', 'name phone')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return sendSuccess(res, { message: 'Bookings fetched', data: bookings });
});

export const listAdminPayments = asyncHandler(async (_req, res) => {
  const payments = await Payment.find()
    .populate('bookingId', 'bookingNumber')
    .populate('farmerId', 'name email')
    .populate('ownerId', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return sendSuccess(res, { message: 'Payments fetched', data: payments });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { accountStatus } = req.body;
  if (!Object.values(ACCOUNT_STATUS).includes(accountStatus)) {
    throw new ApiError(400, 'Invalid account status');
  }
  const user = await User.findByIdAndUpdate(req.params.id, { $set: { accountStatus } }, { new: true }).lean();
  if (!user) throw new ApiError(404, 'User not found');

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: `USER_STATUS_${accountStatus}`,
    resourceType: 'User',
    resourceId: user._id,
  });

  return sendSuccess(res, { message: 'User status updated', data: user });
});

export const getAdminReports = asyncHandler(async (_req, res) => {
  const [revenueByStatus, bookingsByStatus] = await Promise.all([
    Payment.aggregate([
      { $group: { _id: '$status', totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Booking.aggregate([
      { $group: { _id: '$bookingStatus', count: { $sum: 1 } } },
    ]),
  ]);

  return sendSuccess(res, {
    message: 'Reports generated',
    data: { revenueByStatus, bookingsByStatus },
  });
});
