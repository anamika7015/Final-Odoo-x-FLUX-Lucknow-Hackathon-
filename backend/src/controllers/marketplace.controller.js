import mongoose from 'mongoose';
import {
  ACCOUNT_STATUS,
  ACTIVE_HOLD_STATUSES,
  BOOKING_STATUS,
  EQUIPMENT_STATUS,
  ROLES,
  UNIT_AVAILABILITY,
} from '../constants/index.js';
import { Booking, Coupon, EquipmentCategory, EquipmentListing, EquipmentUnit, MaintenanceRecord, OwnerProfile, User } from '../models/index.js';
import { countAvailableUnits, findNextAvailableDate, getMaintenanceInterval } from '../services/booking.service.js';
import { POPULAR_RENTAL_BOOKING_STATUSES, rankListingsByBookingCount } from '../services/marketplace.service.js';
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
    lat,
    lng,
    radiusKm = 50,
    sort = 'newest',
    page = 1,
    limit = 12,
  } = req.query;

  const activeCategoryIds = await EquipmentCategory.find({ isActive: true }).distinct('_id');
  const filter = {
    status: EQUIPMENT_STATUS.APPROVED,
    categoryId: { $in: activeCategoryIds },
  };
  const inactiveOwnerIds = await getInactiveOwnerIds();
  if (inactiveOwnerIds.length) filter.ownerId = { $nin: inactiveOwnerIds };
  const hasCoordinates = lat !== undefined && lng !== undefined;
  const latitude = Number(lat);
  const longitude = Number(lng);
  const radius = Math.max(1, Math.min(200, Number(radiusKm) || 50));
  if (hasCoordinates) {
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new ApiError(400, 'A valid latitude and longitude are required');
    }
    filter['location.locationCaptured'] = true;
    filter['location.geo'] = { $geoWithin: { $centerSphere: [[longitude, latitude], radius / 6378.1] } };
  }

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { brand: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }
  if (category) {
    if (category.match(/^[0-9a-fA-F]{24}$/)) {
      if (!activeCategoryIds.some((id) => String(id) === category)) {
        return sendSuccess(res, { data: [], pagination: buildPagination({ page, limit, total: 0 }) });
      }
      filter.categoryId = new mongoose.Types.ObjectId(category);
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
      const cats = await EquipmentCategory.find({
        isActive: true,
        slug: { $in: aliases },
      }).select('_id').lean();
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
    const priceAfterOffer = {
      $multiply: [
        '$pricing.amount',
        { $subtract: [1, { $divide: [{ $ifNull: ['$pricing.offerPercent', 0] }, 100] }] },
      ],
    };
    const constraints = [];
    if (minPrice !== undefined && minPrice !== '') {
      const minimum = Number(minPrice);
      if (!Number.isFinite(minimum) || minimum < 0) throw new ApiError(400, 'Minimum price must be a non-negative number');
      constraints.push({ $gte: [priceAfterOffer, minimum] });
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const maximum = Number(maxPrice);
      if (!Number.isFinite(maximum) || maximum < 0) throw new ApiError(400, 'Maximum price must be a non-negative number');
      constraints.push({ $lte: [priceAfterOffer, maximum] });
    }
    if (constraints.length) filter.$expr = { $and: constraints };
  }
  if (unit) filter['pricing.unit'] = unit;
  if (operatorIncluded === 'true') filter.operatorIncluded = true;
  if (deliveryAvailable === 'true') filter.deliveryAvailable = true;

  if (hasCoordinates) {
    const nearbyListings = await EquipmentListing.find(filter).select('_id').lean();
    const nearbyUnits = await EquipmentUnit.find({
      listingId: { $in: nearbyListings.map((item) => item._id) },
      availabilityStatus: {
        $nin: [
          UNIT_AVAILABILITY.MAINTENANCE,
          UNIT_AVAILABILITY.BREAKDOWN,
          UNIT_AVAILABILITY.RETIRED,
          UNIT_AVAILABILITY.IN_USE,
        ],
      },
    }).select('_id listingId').lean();
    const nearbyUnitIds = nearbyUnits.map((unit) => unit._id);
    const occupiedUnits = await Booking.distinct('equipmentUnitId', {
      equipmentUnitId: { $in: nearbyUnitIds },
      bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
      startDate: { $lte: new Date() },
      endDate: { $gt: new Date() },
      $or: [
        { bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } },
        { holdExpiresAt: { $gt: new Date() } },
      ],
    });
    const occupiedIds = new Set(occupiedUnits.map(String));
    const availableListingIds = [
      ...new Set(
        nearbyUnits
          .filter((unit) => !occupiedIds.has(String(unit._id)))
          .map((unit) => String(unit.listingId))
      ),
    ];
    filter._id = { $in: availableListingIds };
  }

  const sortMap = {
    newest: { createdAt: -1 },
    price_asc: { 'pricing.amount': 1 },
    price_desc: { 'pricing.amount': -1 },
    featured: { isFeatured: -1, createdAt: -1 },
  };
  const sortBy = sortMap[sort] || sortMap.newest;
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(48, Math.max(1, Number(limit) || 12));

  let items;
  let total;
  if (sort === 'popular') {
    const candidateListingIds = await EquipmentListing.find(filter).distinct('_id');
    const bookingCounts = candidateListingIds.length
      ? await Booking.aggregate([
          {
            $match: {
              equipmentId: { $in: candidateListingIds },
              bookingStatus: { $in: POPULAR_RENTAL_BOOKING_STATUSES },
            },
          },
          { $group: { _id: '$equipmentId', bookingCount: { $sum: 1 } } },
          { $sort: { bookingCount: -1, _id: 1 } },
        ])
      : [];
    const pageCounts = bookingCounts.slice((safePage - 1) * safeLimit, safePage * safeLimit);
    const pageIds = pageCounts.map((entry) => entry._id);
    const pageItems = pageIds.length
      ? await EquipmentListing.find({ ...filter, _id: { $in: pageIds } })
          .populate('categoryId', 'name slug')
          .lean()
      : [];
    items = rankListingsByBookingCount(pageItems, pageCounts);
    total = bookingCounts.length;
  } else if (hasCoordinates && sort === 'distance') {
    const geoFilter = { ...filter };
    delete geoFilter['location.geo'];
    const skip = (safePage - 1) * safeLimit;
    [items, total] = await Promise.all([
      EquipmentListing.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [longitude, latitude] },
            distanceField: 'distanceMeters',
            maxDistance: radius * 1000,
            spherical: true,
            query: geoFilter,
          },
        },
        { $skip: skip },
        { $limit: safeLimit },
      ]).then((listings) => EquipmentListing.populate(listings, { path: 'categoryId', select: 'name slug' })),
      EquipmentListing.countDocuments(filter),
    ]);
  } else {
    [items, total] = await Promise.all([
      EquipmentListing.find(filter)
        .populate('categoryId', 'name slug')
        .sort(sortBy)
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean(),
      EquipmentListing.countDocuments(filter),
    ]);
  }

  const ownerIds = [...new Set(items.map((i) => String(i.ownerId)))];
  const listingIds = items.map((i) => i._id);
  const [owners, unitCounts] = await Promise.all([
    OwnerProfile.find({ userId: { $in: ownerIds } })
      .select('userId businessDetails.businessName address.district address.state')
      .lean(),
    EquipmentUnit.find({
      listingId: { $in: listingIds },
      availabilityStatus: { $ne: UNIT_AVAILABILITY.RETIRED },
    }).select('_id listingId availabilityStatus').lean(),
  ]);

  const ownerMap = new Map(owners.map((o) => [String(o.userId), o]));
  const now = new Date();
  const unitIds = unitCounts.map((unit) => unit._id);
  const scheduleBookings = await Booking.find({
    equipmentUnitId: { $in: unitIds },
    bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
    endDate: { $gt: now },
    $or: [{ bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } }, { holdExpiresAt: { $gt: now } }],
  }).select('equipmentUnitId startDate endDate').lean();
  const occupiedUnitIds = new Set(scheduleBookings
    .filter((booking) => booking.startDate <= now && booking.endDate > now)
    .map((booking) => String(booking.equipmentUnitId)));
  const maintenanceRecords = await MaintenanceRecord.find({
    equipmentUnitId: { $in: unitIds },
    status: { $ne: 'CANCELLED' },
  }).select('equipmentUnitId serviceDate maintenanceStartAt maintenanceEndAt downtimeHours status').lean();
  const couponCandidates = await Coupon.find({
    ownerId: { $in: [null, ...ownerIds] },
    status: 'ACTIVE',
    validFrom: { $lte: now },
    expiresAt: { $gt: now },
    $or: [{ usageLimit: null }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }],
  }).select('code discountPercent expiresAt ownerId equipmentIds categoryIds').lean();
  const unitMap = new Map();
  for (const unit of unitCounts) {
    const key = String(unit.listingId);
    const stats = unitMap.get(key) || { totalUnits: 0, availableUnits: 0 };
    stats.totalUnits += 1;
    if (
      ![
        UNIT_AVAILABILITY.IN_USE,
        UNIT_AVAILABILITY.MAINTENANCE,
        UNIT_AVAILABILITY.BREAKDOWN,
        UNIT_AVAILABILITY.RETIRED,
      ].includes(unit.availabilityStatus) &&
      !occupiedUnitIds.has(String(unit._id))
    ) {
      stats.availableUnits += 1;
    }
    unitMap.set(key, stats);
  }

  const enriched = items.map((item) => {
    const owner = ownerMap.get(String(item.ownerId));
    const unitStats = unitMap.get(String(item._id)) || { totalUnits: 0, availableUnits: 0 };
    const [itemLng, itemLat] = item.location?.geo?.coordinates || [];
    const distanceKm = hasCoordinates && Number.isFinite(item.distanceMeters)
      ? item.distanceMeters / 1000
      : hasCoordinates && Number.isFinite(itemLat) && Number.isFinite(itemLng)
        ? haversineDistanceKm(latitude, longitude, itemLat, itemLng)
      : undefined;
    const listingUnits = unitCounts.filter((unit) => String(unit.listingId) === String(item._id));
    const nextAvailableAt = findNextAvailableDate({
      units: listingUnits,
      bookings: scheduleBookings,
      maintenanceRecords,
      now,
    });
    const availableCoupons = couponCandidates.filter((coupon) =>
      (!coupon.ownerId || String(coupon.ownerId) === String(item.ownerId)) &&
      (!coupon.equipmentIds.length || coupon.equipmentIds.some((id) => String(id) === String(item._id))) &&
      (!coupon.categoryIds.length || coupon.categoryIds.some((id) => String(id) === String(item.categoryId?._id || item.categoryId)))
    ).slice(0, 3).map(({ code, discountPercent, expiresAt }) => ({ code, discountPercent, expiresAt }));
    const hasCurrentBooking = scheduleBookings.some((booking) =>
      booking.startDate <= now && booking.endDate > now &&
      listingUnits.some((unit) => String(unit._id) === String(booking.equipmentUnitId))
    );
    const hasCurrentMaintenance = maintenanceRecords.some((record) => {
      const interval = getMaintenanceInterval(record);
      return listingUnits.some((unit) => String(unit._id) === String(record.equipmentUnitId)) &&
        interval.start <= now && (!interval.end || interval.end > now);
    });
    return {
      ...Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'distanceMeters')),
      ...(distanceKm !== undefined ? { distanceKm: Number(distanceKm.toFixed(1)) } : {}),
      ownerBusiness: {
        ownerId: item.ownerId,
        businessName: owner?.businessDetails?.businessName || 'Rental Partner',
      },
      availability: {
        totalUnits: unitStats.totalUnits,
        availableUnits: unitStats.availableUnits,
        isAvailable: unitStats.availableUnits > 0,
        nextAvailableAt,
        status: unitStats.availableUnits > 0
          ? 'AVAILABLE'
          : hasCurrentMaintenance
            ? 'MAINTENANCE'
            : hasCurrentBooking
              ? 'BOOKED'
              : nextAvailableAt
                ? 'UPCOMING'
                : 'UNAVAILABLE',
      },
      availableCoupons,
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
  const inactiveOwnerIds = await getInactiveOwnerIds();
  const items = await EquipmentListing.find({
    status: EQUIPMENT_STATUS.APPROVED,
    ...(inactiveOwnerIds.length ? { ownerId: { $nin: inactiveOwnerIds } } : {}),
  })
    .populate('categoryId', 'name slug')
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(8)
    .lean();

  const ownerIds = [...new Set(items.map((i) => String(i.ownerId)))];
  const owners = await OwnerProfile.find({ userId: { $in: ownerIds } })
    .select('userId businessDetails.businessName')
    .lean();
  const ownerMap = new Map(owners.map((o) => [String(o.userId), o]));

  const enriched = items.map((item) => ({
    ...item,
    ownerBusiness: {
      ownerId: item.ownerId,
      businessName: ownerMap.get(String(item.ownerId))?.businessDetails?.businessName || 'Dharti Partner',
    },
  }));

  return sendSuccess(res, { message: 'Featured equipment fetched', data: enriched });
});

export const getEquipmentDetail = asyncHandler(async (req, res) => {
  const inactiveOwnerIds = await getInactiveOwnerIds();
  const item = await EquipmentListing.findOne({
    _id: req.params.id,
    status: EQUIPMENT_STATUS.APPROVED,
    ...(inactiveOwnerIds.length ? { ownerId: { $nin: inactiveOwnerIds } } : {}),
  }).populate('categoryId', 'name slug description').lean();
  if (!item || item.status !== EQUIPMENT_STATUS.APPROVED) {
    throw new ApiError(404, 'Equipment listing not found');
  }

  const now = new Date();
  const [owner, units, similar] = await Promise.all([
    OwnerProfile.findOne({ userId: item.ownerId })
      .select('userId businessDetails address.village address.district address.state address.serviceRadiusKm serviceAreas')
      .lean(),
    EquipmentUnit.find({
      listingId: item._id,
      availabilityStatus: {
        $nin: [UNIT_AVAILABILITY.MAINTENANCE, UNIT_AVAILABILITY.BREAKDOWN, UNIT_AVAILABILITY.RETIRED],
      },
    }).select('assetCode condition availabilityStatus').lean(),
    EquipmentListing.find({
      _id: { $ne: item._id },
      categoryId: item.categoryId._id,
      status: EQUIPMENT_STATUS.APPROVED,
      ...(inactiveOwnerIds.length ? { ownerId: { $nin: inactiveOwnerIds } } : {}),
    })
      .select('name images pricing location operatorIncluded deliveryAvailable')
      .limit(4)
      .lean(),
  ]);
  const availableUnits = await countAvailableUnits({
    listingId: item._id,
    startDate: now,
    endDate: new Date(now.getTime() + 1000),
  });

  return sendSuccess(res, {
    message: 'Equipment detail fetched',
    data: {
      equipment: item,
      owner,
      unitSummary: {
        totalUnits: units.length,
        availableUnits,
      },
      similar,
    },
  });
});

export const getEquipmentAvailability = asyncHandler(async (req, res) => {
  const listingId = req.params.id;
  const units = await EquipmentUnit.find({
    listingId,
    availabilityStatus: { $ne: UNIT_AVAILABILITY.RETIRED },
  })
    .select('_id assetCode availabilityStatus')
    .lean();

  const unitIds = units.map((u) => u._id);
  const now = new Date();
  const bookings = await Booking.find({
    equipmentUnitId: { $in: unitIds },
    bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
    endDate: { $gte: new Date() },
    $or: [{ bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } }, { holdExpiresAt: { $gt: now } }],
  })
    .select('equipmentUnitId startDate endDate bookingStatus holdExpiresAt')
    .lean();
  const startDate = new Date(req.query.startDate);
  const endDate = new Date(req.query.endDate);
  const hasPeriod = Number.isFinite(startDate.getTime()) && Number.isFinite(endDate.getTime()) && endDate > startDate;
  if ((req.query.startDate || req.query.endDate) && !hasPeriod) {
    throw new ApiError(400, 'A valid start and end date are required');
  }
  const availableUnitsForPeriod = hasPeriod
    ? await countAvailableUnits({ listingId, startDate, endDate })
    : undefined;
  const maintenanceRecords = await MaintenanceRecord.find({
    equipmentUnitId: { $in: unitIds },
    status: { $ne: 'CANCELLED' },
  }).select('equipmentUnitId serviceDate maintenanceStartAt maintenanceEndAt downtimeHours status').lean();
  const nextAvailableAt = findNextAvailableDate({
    units,
    bookings,
    maintenanceRecords,
    now,
    durationMs: hasPeriod ? endDate.getTime() - startDate.getTime() : undefined,
  });
  const calendarStart = new Date(now);
  calendarStart.setUTCHours(0, 0, 0, 0);
  const availabilityCalendar = Array.from({ length: 60 }, (_, dayIndex) => {
    const dayStart = new Date(calendarStart.getTime() + dayIndex * 24 * 60 * 60 * 1000);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const availableUnits = units.filter((unit) => {
      if ([UNIT_AVAILABILITY.BREAKDOWN, UNIT_AVAILABILITY.RETIRED].includes(unit.availabilityStatus)) return false;
      const unitMaintenance = maintenanceRecords.filter((record) => String(record.equipmentUnitId) === String(unit._id));
      if (
        [UNIT_AVAILABILITY.MAINTENANCE, UNIT_AVAILABILITY.BREAKDOWN].includes(unit.availabilityStatus) &&
        unitMaintenance.length === 0
      ) return false;
      const hasBooking = bookings.some((booking) =>
        String(booking.equipmentUnitId) === String(unit._id) &&
        booking.startDate < dayEnd &&
        booking.endDate > dayStart
      );
      const hasMaintenance = unitMaintenance.some((record) => {
        const interval = getMaintenanceInterval(record);
        return interval.start < dayEnd && (!interval.end || interval.end > dayStart);
      });
      return !hasBooking && !hasMaintenance;
    }).length;
    return { date: dayStart.toISOString().slice(0, 10), availableUnits };
  });

  return sendSuccess(res, {
    message: 'Availability fetched',
    data: {
      totalActiveUnits: units.length,
      nextAvailableAt,
      availabilityCalendar,
      ...(hasPeriod ? { availableUnitsForPeriod, periodStart: startDate, periodEnd: endDate } : {}),
      bookedSlots: bookings.map((b) => ({
        equipmentUnitId: b.equipmentUnitId,
        startDate: b.startDate,
        endDate: b.endDate,
        status: b.bookingStatus,
        holdExpiresAt: b.holdExpiresAt,
      })),
      maintenanceSlots: maintenanceRecords.map((record) => ({
        equipmentUnitId: record.equipmentUnitId,
        startDate: record.maintenanceStartAt || record.serviceDate,
        endDate: record.maintenanceEndAt || null,
        status: record.status,
      })),
    },
  });

});

function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latDelta = toRadians(lat2 - lat1);
  const lngDelta = toRadians(lng2 - lng1);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(lngDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const getPublicOwnerProfile = asyncHandler(async (req, res) => {
  const account = await User.findOne({
    _id: req.params.id,
    role: ROLES.OWNER,
    accountStatus: ACCOUNT_STATUS.ACTIVE,
  }).select('_id').lean();
  if (!account) throw new ApiError(404, 'Rental partner not found');

  const owner = await OwnerProfile.findOne({
    userId: req.params.id,
  })
    .select('userId businessDetails address.village address.district address.state address.serviceRadiusKm serviceAreas')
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

async function getInactiveOwnerIds() {
  return User.find({
    role: ROLES.OWNER,
    accountStatus: { $ne: ACCOUNT_STATUS.ACTIVE },
  }).distinct('_id');
}
