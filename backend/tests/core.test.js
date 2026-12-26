import request from 'supertest';
import { createApp } from '../src/app.js';
import { hasValidMagicBytes } from '../src/middleware/upload.js';
import { sanitizeNoSQL } from '../src/middleware/validate.js';
import {
  calculateBillableQuantity,
  calculateBookingPricing,
  calculateDepositSettlement,
  findNextAvailableDate,
  isBookingOverlap,
} from '../src/services/booking.service.js';
import {
  POPULAR_RENTAL_BOOKING_STATUSES,
  rankListingsByBookingCount,
} from '../src/services/marketplace.service.js';
import { assertCouponApplies } from '../src/services/coupon.service.js';
import { returnReminderIdempotencyKey } from '../src/jobs/scheduler.js';
import {
  canAccessTrackingBooking,
  canShareTrackingBooking,
  hasMovedSignificantly,
  isTrackingLocationFresh,
  isValidLocationPayload,
  TRACKABLE_BOOKING_STATUSES,
} from '../src/services/tracking.service.js';
import { getPaymentFinancials, dedupeCapturedPayments } from '../src/services/financial.service.js';
import { getOwnerProfileCompletion } from '../src/services/owner-profile.service.js';
import { decryptText, encryptText, maskAccountNumber } from '../src/utils/crypto.js';
import {
  adminEquipmentCreateSchema,
  currentLocationSchema,
  equipmentCreateSchema,
  farmerProfileSchema,
  operatorCreateSchema,
  ownerOnboardingSchema,
  supportMessageSchema,
  supportTicketCreateSchema,
} from '../src/validators/index.js';

describe('Dharti Agri Rental — Core Business Logic & Security', () => {
  test('calculates booking pricing accurately with 0% default agri GST', () => {
    const listing = {
      pricing: { amount: 1000, unit: 'HOUR', deliveryCharge: 300, securityDeposit: 0 },
      deliveryAvailable: true,
    };
    const pricing = calculateBookingPricing({ listing, quantity: 4, deliveryRequested: true });
    expect(pricing.baseAmount).toBe(4000);
    expect(pricing.deliveryCharge).toBe(300);
    expect(pricing.taxAmount).toBe(0);
    expect(pricing.totalAmount).toBe(4300);
  });

  test('applies group booking discount for 3+ farmers', () => {
    const listing = {
      pricing: { amount: 2000, unit: 'ACRE', deliveryCharge: 0, securityDeposit: 0 },
      deliveryAvailable: false,
    };
    const pricing = calculateBookingPricing({ listing, quantity: 10, groupDiscountPercent: 5 });
    expect(pricing.baseAmount).toBe(19000);
    expect(pricing.totalAmount).toBe(19000);
  });

  test('applies equipment offers before coupon caps and preserves the price breakdown', () => {
    const listing = {
      pricing: { amount: 1000, unit: 'HOUR', offerPercent: 25, deliveryCharge: 0, securityDeposit: 0 },
      deliveryAvailable: false,
    };
    const pricing = calculateBookingPricing({
      listing,
      quantity: 4,
      groupDiscountPercent: 5,
      coupon: { code: 'DHARTI10', discountPercent: 10, maxDiscount: 100 },
    });
    expect(pricing.originalBaseAmount).toBe(4000);
    expect(pricing.offerDiscount).toBe(1000);
    expect(pricing.groupDiscount).toBe(150);
    expect(pricing.couponDiscount).toBe(100);
    expect(pricing.totalDiscount).toBe(1250);
    expect(pricing.baseAmount).toBe(2750);
  });

  test('validates minimal equipment creation and offer percentage bounds for owners and admins', () => {
    const equipment = {
      categoryId: 'category-id',
      name: 'Kirloskar Pump',
      description: 'Water pump suitable for field irrigation.',
      pricing: { amount: '300', unit: 'HOUR', offerPercent: '20' },
    };
    expect(equipmentCreateSchema.parse(equipment).pricing.offerPercent).toBe(20);
    expect(adminEquipmentCreateSchema.parse({ ...equipment, ownerId: '0123456789abcdef01234567' }).ownerId)
      .toBe('0123456789abcdef01234567');
    expect(equipmentCreateSchema.safeParse({
      ...equipment,
      pricing: { ...equipment.pricing, offerPercent: 100.1 },
    }).success).toBe(false);
    expect(adminEquipmentCreateSchema.safeParse({ ...equipment, ownerId: 'invalid' }).success).toBe(false);
  });

  test('normalizes common Indian operator phone formats and validates operator form inputs', () => {
    const operator = {
      name: '  Test Operator  ',
      email: ' OPERATOR@EXAMPLE.COM ',
      mobileNumber: '+91 98765-43210',
      experienceYears: '',
    };
    const parsed = operatorCreateSchema.parse(operator);
    expect(parsed.name).toBe('Test Operator');
    expect(parsed.email).toBe('operator@example.com');
    expect(parsed.mobileNumber).toBe('9876543210');
    expect(parsed.experienceYears).toBe(0);
    expect(operatorCreateSchema.parse({ ...operator, mobileNumber: '09876543210' }).mobileNumber)
      .toBe('9876543210');
    expect(operatorCreateSchema.safeParse({ ...operator, mobileNumber: '12345' }).success).toBe(false);
    expect(operatorCreateSchema.safeParse({ ...operator, experienceYears: 61 }).success).toBe(false);
  });

  test('restricts coupons by date, usage limit, owner, equipment, and category', () => {
    const now = new Date('2026-12-27T08:00:00Z');
    const listing = { _id: 'equipment-1', ownerId: 'owner-1', categoryId: 'category-1' };
    const coupon = {
      status: 'ACTIVE',
      validFrom: '2026-12-26T00:00:00Z',
      expiresAt: '2027-01-31T23:59:59Z',
      ownerId: 'owner-1',
      equipmentIds: ['equipment-1'],
      categoryIds: ['category-1'],
      usageLimit: 5,
      usageCount: 4,
    };

    expect(() => assertCouponApplies(coupon, listing, now)).not.toThrow();
    expect(() => assertCouponApplies({ ...coupon, expiresAt: now }, listing, now)).toThrow('Coupon has expired');
    expect(() => assertCouponApplies({ ...coupon, usageCount: 5 }, listing, now)).toThrow('Coupon usage limit has been reached');
    expect(() => assertCouponApplies({ ...coupon, ownerId: 'owner-2' }, listing, now)).toThrow('Coupon is not valid for this equipment');
    expect(() => assertCouponApplies({ ...coupon, equipmentIds: ['equipment-2'] }, listing, now)).toThrow('Coupon is not valid for this equipment');
    expect(() => assertCouponApplies({ ...coupon, categoryIds: ['category-2'] }, listing, now)).toThrow('Coupon is not valid for this equipment category');
  });

  test('calculates next availability after overlapping scheduled reservations', () => {
    const now = new Date('2026-12-27T08:00:00Z');
    const unit = { _id: 'unit-1', availabilityStatus: 'AVAILABLE' };
    const nextAvailableAt = findNextAvailableDate({
      units: [unit],
      bookings: [
        { equipmentUnitId: 'unit-1', startDate: '2026-12-27T07:00:00Z', endDate: '2026-12-27T10:00:00Z' },
        { equipmentUnitId: 'unit-1', startDate: '2026-12-27T09:30:00Z', endDate: '2026-12-27T11:00:00Z' },
      ],
      now,
    });
    expect(nextAvailableAt.toISOString()).toBe('2026-12-27T11:00:00.000Z');
  });

  test('detects overlapping bookings accurately', () => {
    expect(
      isBookingOverlap('2026-12-27T08:00:00Z', '2026-12-27T12:00:00Z', '2026-12-27T10:00:00Z', '2026-12-27T14:00:00Z')
    ).toBe(true);
    expect(
      isBookingOverlap('2026-12-27T08:00:00Z', '2026-12-27T10:00:00Z', '2026-12-27T10:00:00Z', '2026-12-27T12:00:00Z')
    ).toBe(false);
  });

  test('ranks marketplace listings by real rental bookings and excludes incomplete bookings', () => {
    const ranked = rankListingsByBookingCount(
      [{ _id: 'listing-a' }, { _id: 'listing-b' }, { _id: 'listing-c' }],
      [
        { _id: 'listing-a', bookingCount: 2 },
        { _id: 'listing-b', bookingCount: 5 },
      ]
    );

    expect(ranked.map(({ _id, bookingCount }) => [_id, bookingCount])).toEqual([
      ['listing-b', 5],
      ['listing-a', 2],
      ['listing-c', 0],
    ]);
    expect(POPULAR_RENTAL_BOOKING_STATUSES).toContain('COMPLETED');
    expect(POPULAR_RENTAL_BOOKING_STATUSES).not.toContain('PENDING_PAYMENT');
    expect(POPULAR_RENTAL_BOOKING_STATUSES).not.toContain('CANCELLED');
  });

  test('derives hourly and daily rental quantity from the requested dates', () => {
    expect(calculateBillableQuantity({
      rentalUnit: 'HOUR',
      startDate: '2026-12-27T08:00:00Z',
      endDate: '2026-12-27T10:01:00Z',
      requestedQuantity: 1,
    })).toBe(3);
    expect(calculateBillableQuantity({
      rentalUnit: 'DAY',
      startDate: '2026-12-27T08:00:00Z',
      endDate: '2026-12-28T07:00:00Z',
      requestedQuantity: 1,
    })).toBe(1);
    expect(calculateBillableQuantity({
      rentalUnit: 'ACRE',
      startDate: '2026-12-27T08:00:00Z',
      endDate: '2026-12-27T10:00:00Z',
      requestedQuantity: 2.5,
    })).toBe(2.5);
  });

  test('rounds weekly rentals and deduplicates reminders by India calendar day', () => {
    expect(calculateBillableQuantity({
      rentalUnit: 'WEEK',
      startDate: '2026-12-27T08:00:00Z',
      endDate: '2027-01-03T07:59:00Z',
      requestedQuantity: 1,
    })).toBe(1);
    expect(returnReminderIdempotencyKey('booking-1', new Date('2026-12-27T18:27:00Z')))
      .toBe(returnReminderIdempotencyKey('booking-1', new Date('2026-12-27T18:29:00Z')));
    expect(returnReminderIdempotencyKey('booking-1', new Date('2026-12-27T18:29:00Z')))
      .not.toBe(returnReminderIdempotencyKey('booking-1', new Date('2026-12-27T18:30:00Z')));
    expect(returnReminderIdempotencyKey('booking-1', new Date('2026-12-27T18:29:00Z'), 'farmer-1'))
      .not.toBe(returnReminderIdempotencyKey('booking-1', new Date('2026-12-27T18:29:00Z'), 'owner-1'));
  });

  test('validates GPS payload coordinates and sensor values', () => {
    const valid = {
      bookingId: '507f1f77bcf86cd799439011',
      lat: 90,
      lng: -180,
      accuracy: 12.5,
      heading: 360,
      speed: 0,
    };
    expect(isValidLocationPayload(valid)).toBe(true);
    expect(isValidLocationPayload({ ...valid, lat: 90.1 })).toBe(false);
    expect(isValidLocationPayload({ ...valid, lng: Number.NaN })).toBe(false);
    expect(isValidLocationPayload({ ...valid, accuracy: -1 })).toBe(false);
    expect(isValidLocationPayload({ ...valid, heading: 361 })).toBe(false);
    expect(isValidLocationPayload({ ...valid, bookingId: 'not-an-id' })).toBe(false);
    expect(isValidLocationPayload({ ...valid, positionTimestamp: Date.now() })).toBe(true);
    expect(isValidLocationPayload({ ...valid, positionTimestamp: Date.now() - 121_000 })).toBe(false);
  });

  test('restricts tracking room access and location publishing to booking participants', () => {
    const operator = { _id: 'operator-1', role: 'OPERATOR' };
    const unrelatedOperator = { _id: 'operator-2', role: 'OPERATOR' };
    const farmer = { _id: 'farmer-1', role: 'FARMER' };
    const admin = { _id: 'admin-1', role: 'SUPER_ADMIN' };
    const booking = {
      farmerId: 'farmer-1',
      ownerId: 'owner-1',
      operatorId: 'operator-1',
      bookingStatus: 'IN_PROGRESS',
    };

    expect(canAccessTrackingBooking(operator, booking)).toBe(true);
    expect(canAccessTrackingBooking(farmer, booking)).toBe(true);
    expect(canAccessTrackingBooking(admin, booking)).toBe(true);
    expect(canAccessTrackingBooking(unrelatedOperator, booking)).toBe(false);
    expect(canShareTrackingBooking(operator, booking)).toBe(true);
    expect(canShareTrackingBooking(unrelatedOperator, booking)).toBe(false);
    expect(canShareTrackingBooking(farmer, booking)).toBe(false);
    expect(canShareTrackingBooking(admin, booking)).toBe(false);
    expect(TRACKABLE_BOOKING_STATUSES).toContain(booking.bookingStatus);
  });

  test('classifies latest tracking fixes as fresh only for the active freshness window', () => {
    const now = Date.parse('2026-12-27T00:00:00Z');
    expect(isTrackingLocationFresh(new Date(now - 60_000), now)).toBe(true);
    expect(isTrackingLocationFresh(new Date(now - 60_001), now)).toBe(false);
    expect(isTrackingLocationFresh(new Date(now + 1_000), now)).toBe(false);
    expect(isTrackingLocationFresh(null, now)).toBe(false);
  });

  test('persists meaningful movement before the five-second heartbeat interval', () => {
    expect(hasMovedSignificantly({ lat: 22.7, lng: 75.8 }, 22.7003, 75.8)).toBe(true);
    expect(hasMovedSignificantly({ lat: 22.7, lng: 75.8 }, 22.70001, 75.8)).toBe(false);
    expect(hasMovedSignificantly(null, 22.7, 75.8)).toBe(true);
  });

  test('calculates return deposit settlement with late fee and verified damage', () => {
    const result = calculateDepositSettlement({
      depositAmount: 1000,
      returnDueAt: '2026-12-27T10:00:00Z',
      actualReturnAt: '2026-12-28T10:00:00Z',
      rentalUnit: 'DAY',
      lateFeePerUnit: 100,
      damageDeduction: 200,
    });
    expect(result.lateDurationHours).toBe(24);
    expect(result.lateFee).toBe(100);
    expect(result.damageDeduction).toBe(200);
    expect(result.refundableAmount).toBe(700);
  });

  test('encrypts and decrypts payout account numbers securely and masks output', () => {
    const secret = '12345678901234';
    const encrypted = encryptText(secret);
    expect(encrypted).not.toBe(secret);
    expect(decryptText(encrypted)).toBe(secret);
    expect(maskAccountNumber(secret)).toBe('**********1234');
  });

  test('validates file magic bytes and rejects spoofed files', () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const fakeBuf = Buffer.from('not-really-an-image-file');

    expect(hasValidMagicBytes(jpegBuf, 'image/jpeg')).toBe(true);
    expect(hasValidMagicBytes(pngBuf, 'image/png')).toBe(true);
    expect(hasValidMagicBytes(fakeBuf, 'image/jpeg')).toBe(false);
  });

  test('strips NoSQL operator keys from request payloads', () => {
    const cleaned = sanitizeNoSQL({ email: 'a@b.com', $gt: '', nested: { 'a.b': 1, ok: true } });
    expect(cleaned).toEqual({ email: 'a@b.com', nested: { ok: true } });
  });

  test('accepts partial farmer profile updates and optional blank phone', () => {
    expect(farmerProfileSchema.safeParse({ district: 'Indore' }).success).toBe(true);
    expect(farmerProfileSchema.safeParse({ phone: '' }).success).toBe(true);
    expect(farmerProfileSchema.safeParse({ phone: '12345' }).success).toBe(false);
  });

  test('accepts owner draft fields while still rejecting malformed phone numbers', () => {
    expect(
      ownerOnboardingSchema.safeParse({
        name: '',
        phone: '',
        businessDetails: { businessName: '', description: '' },
        address: { pincode: '' },
      }).success
    ).toBe(true);
    expect(ownerOnboardingSchema.safeParse({ phone: '12345' }).success).toBe(false);
  });

  test('requires a complete rental owner contact and address before equipment listings', () => {
    const profile = {
      businessDetails: { businessName: 'Dharti Rentals' },
      address: {
        street: '12 Farm Road',
        village: 'Sehore',
        district: 'Sehore',
        state: 'Madhya Pradesh',
        pincode: '466001',
      },
    };
    expect(getOwnerProfileCompletion(profile, { phone: '9876543210' }).isComplete).toBe(true);
    expect(getOwnerProfileCompletion(profile, {}).missing).toContain('contact number');
    expect(getOwnerProfileCompletion({ ...profile, address: { ...profile.address, pincode: '' } }, { phone: '9876543210' }).missing)
      .toContain('6-digit pincode');
  });

  test('calculates owner earnings after refunds and configured commission without counting duplicate booking payments', () => {
    const paid = {
      _id: 'payment-1',
      bookingId: { _id: 'booking-1', bookingStatus: 'COMPLETED' },
      amount: 1000,
      platformCommission: 100,
      status: 'PARTIALLY_REFUNDED',
      refundDetails: { amount: 150 },
      paidAt: new Date('2027-01-02T10:00:00Z'),
    };
    expect(getPaymentFinancials(paid)).toMatchObject({
      gross: 1000,
      refunded: 150,
      collected: 850,
      commission: 100,
      ownerNet: 750,
    });
    expect(getPaymentFinancials({ ...paid, status: 'REFUND_PENDING' })).toMatchObject({
      pendingRefund: 150,
      collected: 1000,
      ownerNet: 0,
    });
    expect(getPaymentFinancials({ ...paid, bookingId: { bookingStatus: 'CANCELLED' } }).ownerNet).toBe(0);
    const duplicates = [
      { ...paid, _id: 'payment-old', status: 'PAID', paidAt: new Date('2027-01-01T10:00:00Z') },
      paid,
      { ...paid, _id: 'pending', status: 'PENDING', paidAt: null },
    ];
    expect(dedupeCapturedPayments(duplicates).map(({ _id }) => _id)).toEqual(['payment-1']);
  });

  test('validates location sync and keeps the support internal-note flag boolean-safe', () => {
    expect(currentLocationSchema.safeParse({ lat: '22.7', lng: '75.8', accuracy: '15' }).success).toBe(true);
    expect(currentLocationSchema.safeParse({ lat: 91, lng: 75.8, accuracy: 10 }).success).toBe(false);
    expect(supportMessageSchema.parse({ message: 'Please help', isInternalNote: 'false' }).isInternalNote).toBe(false);
    expect(supportMessageSchema.parse({ message: 'Staff note', isInternalNote: 'true' }).isInternalNote).toBe(true);
    expect(supportTicketCreateSchema.safeParse({
      subject: 'Payment issue',
      category: 'PAYMENT',
      description: 'I need help with the payment for my booking.',
    }).success).toBe(true);
  });

  test('does not coerce empty profile coordinates to zero and rejects incomplete coordinate pairs', () => {
    const farmer = farmerProfileSchema.safeParse({ lat: '', lng: '' });
    const owner = ownerOnboardingSchema.safeParse({ address: { lat: '', lng: '' } });

    expect(farmer.success).toBe(true);
    expect(farmer.data.lat).toBeUndefined();
    expect(farmer.data.lng).toBeUndefined();
    expect(owner.success).toBe(true);
    expect(owner.data.address.lat).toBeUndefined();
    expect(owner.data.address.lng).toBeUndefined();
    expect(farmerProfileSchema.safeParse({ lat: 22.7 }).success).toBe(false);
    expect(ownerOnboardingSchema.safeParse({ address: { lat: 22.7 } }).success).toBe(false);
  });
});

describe('Dharti Agri Rental — API Smoke & Auth Guards', () => {
  const app = createApp();

  test('GET /api/v1/health returns healthy status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('GET /api/v1/auth/me rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/v1/admin/dashboard rejects unauthenticated access', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard');
    expect(res.status).toBe(401);
  });

  test('tracking and return endpoints reject unauthenticated access', async () => {
    const tracking = await request(app).patch('/api/v1/bookings/507f1f77bcf86cd799439011/tracking');
    const returnConfirmation = await request(app).patch('/api/v1/bookings/507f1f77bcf86cd799439011/return');
    const activeTracking = await request(app).get('/api/v1/tracking/active');
    expect(tracking.status).toBe(401);
    expect(returnConfirmation.status).toBe(401);
    expect(activeTracking.status).toBe(401);
  });

  test('support tickets and current location reject unauthenticated access', async () => {
    const tickets = await request(app).get('/api/v1/support/tickets');
    const location = await request(app).patch('/api/v1/location/current').send({ lat: 22.7, lng: 75.8, accuracy: 10 });
    expect(tickets.status).toBe(401);
    expect(location.status).toBe(401);
  });

  test('GET /api/v1/unknown-route returns 404 JSON', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
