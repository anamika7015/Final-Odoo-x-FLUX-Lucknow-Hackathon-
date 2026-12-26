import { ACTIVE_HOLD_STATUSES, EQUIPMENT_STATUS, UNIT_AVAILABILITY, VERIFICATION_STATUS } from '../constants/index.js';
import { Booking, EquipmentCategory, EquipmentListing, EquipmentUnit, OwnerProfile } from '../models/index.js';
import { ApiError, asyncHandler, buildPagination, sendSuccess } from '../utils/api.js';

export const listCategories = asyncHandler(async (_req, res) => {
  const categories = await EquipmentCategory.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  return sendSuccess(res, { message: 'Categories fetched', data: categories });
});

export const listPublicEquipment = asyncHandler(async (req, res) => {
  const {
    search,
    category,
    location,
    minPrice,
    maxPrice,
    unit,
    operatorIncluded,
    deliveryAvailable,
    sort = 'newest',
    page = 1,
    limit = 12,
  } = req.query;

  const filter = { status: EQUIPMENT_STATUS.APPROVED };

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { brand: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }
  if (category) {
    if (category.match(/^[0-9a-fA-F]{24}$/)) {
      filter.categoryId = category;
    } else {
      const categoryAliases = {
        tractor: ['tractor-rotavator'],
        rotavator: ['tractor-rotavator'],
        harvester: ['combine-harvester', 'straw-reaper'],
        'combine-harvester': ['combine-harvester'],
        'seed-drill': ['seed-drill'],
        sprayer: ['battery-sprayer'],
        'battery-sprayer': ['battery-sprayer'],
        'water-pump': ['water-pump'],
        thresher: ['straw-reaper'],
        'straw-reaper': ['straw-reaper'],
        cultivator: ['tractor-rotavator', 'small-agricultural-tools'],
        'power-tiller': ['small-agricultural-tools'],
        'tractor-trolley': ['tractor-rotavator'],
        'disc-harrow': ['tractor-rotavator'],
        'small-agricultural-tools': ['small-agricultural-tools'],
      };
      const aliases = categoryAliases[category.toLowerCase()] || [category.toLowerCase()];
      const cats = await EquipmentCategory.find({ slug: { $in: aliases } }).select('_id').lean();
      if (cats.length) {
        filter.categoryId = cats.length === 1 ? cats[0]._id : { $in: cats.map((cat) => cat._id) };
      } else {
        return sendSuccess(res, { data: [], pagination: buildPagination({ page, limit, total: 0 }) });
      }
    }
  }
  if (location) {
    filter.$and = [
      ...(filter.$and || []),
      {
        $or: [
          { 'location.district': { $regex: location, $options: 'i' } },
          { 'location.village': { $regex: location, $options: 'i' } },
          { 'location.state': { $regex: location, $options: 'i' } },
          { serviceAreas: { $regex: location, $options: 'i' } },
        ],
      },
    ];
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter['pricing.amount'] = {};
    if (minPrice !== undefined && minPrice !== '') filter['pricing.amount'].$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') filter['pricing.amount'].$lte = Number(maxPrice);
  }
  if (unit) filter['pricing.unit'] = unit;
  if (operatorIncluded === 'true') filter.operatorIncluded = true;
  if (deliveryAvailable === 'true') filter.deliveryAvailable = true;

  const sortMap = {
    newest: { createdAt: -1 },
    price_asc: { 'pricing.amount': 1 },
    price_desc: { 'pricing.amount': -1 },
    featured: { isFeatured: -1, createdAt: -1 },
  };
  const sortBy = sortMap[sort] || sortMap.newest;
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(48, Math.max(1, Number(limit) || 12));

  const [items, total] = await Promise.all([
    EquipmentListing.find(filter)
      .populate('categoryId', 'name slug')
      .sort(sortBy)
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    EquipmentListing.countDocuments(filter),
  ]);

  const ownerIds = [...new Set(items.map((i) => String(i.ownerId)))];
  const listingIds = items.map((i) => i._id);
  const [owners, unitCounts] = await Promise.all([
    OwnerProfile.find({ userId: { $in: ownerIds } })
      .select('userId businessDetails.businessName address.district address.state verificationStatus')
      .lean(),
    EquipmentUnit.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      {
        $group: {
          _id: '$listingId',
          totalUnits: { $sum: 1 },
          availableUnits: {
            $sum: { $cond: [{ $eq: ['$availabilityStatus', UNIT_AVAILABILITY.AVAILABLE] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const ownerMap = new Map(owners.map((o) => [String(o.userId), o]));
  const unitMap = new Map(unitCounts.map((u) => [String(u._id), u]));

  const enriched = items.map((item) => {
    const owner = ownerMap.get(String(item.ownerId));
    const unitStats = unitMap.get(String(item._id)) || { totalUnits: 0, availableUnits: 0 };
    return {
      ...item,
      ownerBusiness: {
        ownerId: item.ownerId,
        businessName: owner?.businessDetails?.businessName || 'Verified Rental Partner',
        verified: owner?.verificationStatus === VERIFICATION_STATUS.APPROVED,
      },
      availability: {
        totalUnits: unitStats.totalUnits,
        availableUnits: unitStats.availableUnits,
        isAvailable: unitStats.availableUnits > 0,
      },
    };
  });

  return sendSuccess(res, {
    message: 'Equipment listings fetched',
    data: enriched,
    pagination: buildPagination({ page: safePage, limit: safeLimit, total }),
  });
});

export const getPopularEquipment = asyncHandler(async (_req, res) => {
  const bookingCounts = await Booking.aggregate([
    { $match: { equipmentId: { $ne: null } } },
    { $group: { _id: '$equipmentId', bookingCount: { $sum: 1 } } },
  ]);

  const bookingCountMap = new Map(bookingCounts.map((row) => [String(row._id), row.bookingCount]));
  const bookedIds = bookingCounts.map((row) => row._id);

  const items = await EquipmentListing.find({
    status: EQUIPMENT_STATUS.APPROVED,
    ...(bookedIds.length ? { _id: { $in: bookedIds } } : {}),
  })
    .populate('categoryId', 'name slug')
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(12)
    .lean();

  if (!items.length) {
    const featuredFallback = await EquipmentListing.find({ status: EQUIPMENT_STATUS.APPROVED })
      .populate('categoryId', 'name slug')
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(12)
      .lean();
    items.push(...featuredFallback);
  }

  const ownerIds = [...new Set(items.map((item) => String(item.ownerId)))];
  const listingIds = items.map((item) => item._id);
  const [owners, unitCounts] = await Promise.all([
    OwnerProfile.find({ userId: { $in: ownerIds } })
      .select('userId businessDetails.businessName verificationStatus')
      .lean(),
    EquipmentUnit.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      {
        $group: {
          _id: '$listingId',
          totalUnits: { $sum: 1 },
          availableUnits: {
            $sum: { $cond: [{ $eq: ['$availabilityStatus', UNIT_AVAILABILITY.AVAILABLE] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const ownerMap = new Map(owners.map((owner) => [String(owner.userId), owner]));
  const unitMap = new Map(unitCounts.map((unit) => [String(unit._id), unit]));
  const enriched = items
    .map((item) => {
      const unitStats = unitMap.get(String(item._id)) || { totalUnits: 0, availableUnits: 0 };
      return {
        ...item,
        bookingCount: bookingCountMap.get(String(item._id)) || 0,
        ownerBusiness: {
          ownerId: item.ownerId,
          businessName: ownerMap.get(String(item.ownerId))?.businessDetails?.businessName || 'Verified Rental Partner',
          verified: ownerMap.get(String(item.ownerId))?.verificationStatus === VERIFICATION_STATUS.APPROVED,
        },
        availability: {
          totalUnits: unitStats.totalUnits,
          availableUnits: unitStats.availableUnits,
          isAvailable: unitStats.availableUnits > 0,
        },
      };
    })
    .sort((a, b) => b.bookingCount - a.bookingCount || Number(b.isFeatured) - Number(a.isFeatured));

  return sendSuccess(res, { message: 'Popular equipment fetched', data: enriched });
});

export const getFeaturedEquipment = asyncHandler(async (_req, res) => {
  const items = await EquipmentListing.find({ status: EQUIPMENT_STATUS.APPROVED })
    .populate('categoryId', 'name slug')
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(8)
    .lean();

  const ownerIds = [...new Set(items.map((i) => String(i.ownerId)))];
  const owners = await OwnerProfile.find({ userId: { $in: ownerIds } })
    .select('userId businessDetails.businessName verificationStatus')
    .lean();
  const ownerMap = new Map(owners.map((o) => [String(o.userId), o]));

  const enriched = items.map((item) => ({
    ...item,
    ownerBusiness: {
      ownerId: item.ownerId,
      businessName: ownerMap.get(String(item.ownerId))?.businessDetails?.businessName || 'Dharti Partner',
      verified: ownerMap.get(String(item.ownerId))?.verificationStatus === VERIFICATION_STATUS.APPROVED,
    },
  }));

  return sendSuccess(res, { message: 'Featured equipment fetched', data: enriched });
});

export const getEquipmentDetail = asyncHandler(async (req, res) => {
  const item = await EquipmentListing.findById(req.params.id).populate('categoryId', 'name slug description').lean();
  if (!item || item.status !== EQUIPMENT_STATUS.APPROVED) {
    throw new ApiError(404, 'Equipment listing not found');
  }

  const [owner, units, similar] = await Promise.all([
    OwnerProfile.findOne({ userId: item.ownerId })
      .select('userId businessDetails address.village address.district address.state address.serviceRadiusKm serviceAreas verificationStatus')
      .lean(),
    EquipmentUnit.find({ listingId: item._id }).select('assetCode condition availabilityStatus').lean(),
    EquipmentListing.find({
      _id: { $ne: item._id },
      categoryId: item.categoryId._id,
      status: EQUIPMENT_STATUS.APPROVED,
    })
      .select('name images pricing location operatorIncluded deliveryAvailable')
      .limit(4)
      .lean(),
  ]);

  return sendSuccess(res, {
    message: 'Equipment detail fetched',
    data: {
      equipment: item,
      owner,
      unitSummary: {
        totalUnits: units.length,
        availableUnits: units.filter((u) => u.availabilityStatus === UNIT_AVAILABILITY.AVAILABLE).length,
      },
      similar,
    },
  });
});

export const getEquipmentAvailability = asyncHandler(async (req, res) => {
  const listingId = req.params.id;
  const units = await EquipmentUnit.find({
    listingId,
    availabilityStatus: { $nin: [UNIT_AVAILABILITY.MAINTENANCE, UNIT_AVAILABILITY.BREAKDOWN, UNIT_AVAILABILITY.RETIRED] },
  })
    .select('_id assetCode availabilityStatus')
    .lean();

  const unitIds = units.map((u) => u._id);
  const bookings = await Booking.find({
    equipmentUnitId: { $in: unitIds },
    bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
    endDate: { $gte: new Date() },
  })
    .select('equipmentUnitId startDate endDate bookingStatus')
    .lean();

  return sendSuccess(res, {
    message: 'Availability fetched',
    data: {
      totalActiveUnits: units.length,
      bookedSlots: bookings.map((b) => ({
        startDate: b.startDate,
        endDate: b.endDate,
        status: b.bookingStatus,
      })),
    },
  });
});

export const getPublicOwnerProfile = asyncHandler(async (req, res) => {
  const owner = await OwnerProfile.findOne({
    userId: req.params.id,
    verificationStatus: VERIFICATION_STATUS.APPROVED,
  })
    .select('userId businessDetails address.village address.district address.state address.serviceRadiusKm serviceAreas verificationStatus')
    .lean();

  if (!owner) throw new ApiError(404, 'Rental partner not found');

  const listings = await EquipmentListing.find({
    ownerId: req.params.id,
    status: EQUIPMENT_STATUS.APPROVED,
  })
    .populate('categoryId', 'name slug')
    .lean();

  return sendSuccess(res, { message: 'Owner public profile fetched', data: { owner, listings } });
});
