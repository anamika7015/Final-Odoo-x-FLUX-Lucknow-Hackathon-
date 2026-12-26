import { z } from 'zod';
import {
  BOOKING_STATUS,
  BUSINESS_TYPES,
  EXPENSE_CATEGORIES,
  PRICING_UNITS,
  PUBLIC_SELECTABLE_ROLES,
} from '../constants/index.js';

export const indianPhoneRegex = /^(\+91[\-\s]?)?[6-9]\d{9}$/;
export const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const optionalLatitude = z.preprocess(
  (value) => value === '' ? undefined : value,
  z.coerce.number().min(-90).max(90).optional()
);
const optionalLongitude = z.preprocess(
  (value) => value === '' ? undefined : value,
  z.coerce.number().min(-180).max(180).optional()
);

export const googleAuthSchema = z.object({
  idToken: z.string().min(10, 'Google ID token is required'),
  selectedRole: z.enum(PUBLIC_SELECTABLE_ROLES).optional(),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(6),
});

const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be no more than 72 bytes');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: passwordSchema,
  role: z.enum(PUBLIC_SELECTABLE_ROLES),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
}).refine((value) => value.currentPassword !== value.newPassword, {
  message: 'New password must be different from current password',
  path: ['newPassword'],
});

export const selectRoleSchema = z.object({
  role: z.enum(PUBLIC_SELECTABLE_ROLES),
});

export const farmerProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.union([z.string().regex(indianPhoneRegex, 'Enter a valid 10-digit Indian mobile number'), z.literal('')]).optional(),
  village: z.string().trim().min(2).max(120).optional(),
  district: z.string().trim().min(2).max(120).optional(),
  state: z.string().trim().min(2).max(120).optional(),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be 6 digits').optional().or(z.literal('')),
  lat: optionalLatitude,
  lng: optionalLongitude,
  totalLandAreaAcres: z.union([z.coerce.number().min(0).max(50000), z.literal('')]).optional(),
  preferredCrops: z.array(z.string().trim()).optional(),
  farmDetails: z.string().max(1000).optional(),
  preferredLanguage: z.enum(['en', 'hi']).optional(),
}).refine(
  ({ lat, lng }) => (lat === undefined) === (lng === undefined),
  { message: 'Latitude and longitude must be provided together', path: ['lat'] }
);

export const farmerFieldSchema = z.object({
  fieldName: z.string().min(2).max(100),
  village: z.string().min(2).max(120),
  district: z.string().min(2).max(120),
  state: z.string().min(2).max(120),
  areaAcres: z.coerce.number().positive('Area must be greater than 0'),
  cropType: z.string().max(80).optional(),
  lat: optionalLatitude,
  lng: optionalLongitude,
  notes: z.string().max(500).optional(),
});

export const ownerOnboardingSchema = z.object({
  name: z.string().trim().min(2).max(120).or(z.literal('')).optional(),
  phone: z.union([z.string().regex(indianPhoneRegex, 'Invalid mobile number'), z.literal('')]).optional(),
  alternatePhone: z.string().regex(indianPhoneRegex, 'Invalid alternate mobile number').optional().or(z.literal('')),
  onboardingStep: z.coerce.number().min(1).max(6).optional(),
  businessDetails: z
    .object({
      businessName: z.string().trim().min(2).max(150).or(z.literal('')).optional(),
      legalBusinessName: z.string().max(150).or(z.literal('')).optional(),
      businessType: z.enum(BUSINESS_TYPES).optional(),
      description: z.string().max(1500).or(z.literal('')).optional(),
      category: z.string().max(100).or(z.literal('')).optional(),
      phone: z.string().max(20).or(z.literal('')).optional(),
      email: z.string().email().optional().or(z.literal('')),
    })
    .optional(),
  address: z
    .object({
      street: z.string().max(250).optional(),
      village: z.string().max(120).optional(),
      district: z.string().max(120).optional(),
      state: z.string().max(120).optional(),
      pincode: z.string().regex(/^\d{6}$/).optional().or(z.literal('')),
      googleMapsLink: z.string().url().optional().or(z.literal('')),
      lat: optionalLatitude,
      lng: optionalLongitude,
      serviceRadiusKm: z.coerce.number().min(1).max(500).optional(),
    })
    .refine(
      ({ lat, lng }) => (lat === undefined) === (lng === undefined),
      { message: 'Latitude and longitude must be provided together', path: ['lat'] }
    )
    .optional(),
  taxDetails: z
    .object({
      gstRegistered: z.boolean().optional(),
      gstin: z.string().regex(gstinRegex, 'Invalid GSTIN format').optional().or(z.literal('')),
      pan: z.string().max(10).optional().or(z.literal('')),
    })
    .optional(),
  payoutDetails: z
    .object({
      accountHolderName: z.string().max(120).optional(),
      bankName: z.string().max(120).optional(),
      accountNumber: z.string().min(6).max(24).optional().or(z.literal('')),
      confirmAccountNumber: z.string().min(6).max(24).optional().or(z.literal('')),
      ifscCode: z.string().regex(ifscRegex, 'Invalid IFSC code').optional().or(z.literal('')),
      upiId: z.string().max(100).optional(),
      preferredMethod: z.enum(['BANK', 'UPI']).optional(),
    })
    .optional(),
  serviceAreas: z.array(z.string().trim()).optional(),
  termsAccepted: z.boolean().optional(),
});

export const equipmentCreateSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(3).max(140),
  brand: z.string().max(80).optional(),
  model: z.string().max(80).optional(),
  manufacturingYear: z.coerce.number().min(1980).max(2030).optional(),
  description: z.string().min(10).max(3000),
  specifications: z.record(z.string()).optional(),
  horsepowerOrCapacity: z.string().max(80).optional(),
  pricing: z.object({
    amount: z.coerce.number().positive(),
    unit: z.enum(Object.values(PRICING_UNITS)),
    securityDeposit: z.coerce.number().min(0).default(0),
    lateFeePerUnit: z.coerce.number().min(0).default(0),
    deliveryCharge: z.coerce.number().min(0).default(0),
  }),
  location: z.object({
    village: z.string().max(120).optional(),
    district: z.string().min(2).max(120),
    state: z.string().min(2).max(120),
    pincode: z.string().max(10).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
  }),
  serviceAreas: z.array(z.string()).optional(),
  operatorIncluded: z.boolean().optional(),
  dieselIncluded: z.boolean().optional(),
  deliveryAvailable: z.boolean().optional(),
  rentalConditions: z.string().max(1000).optional(),
  initialUnits: z.coerce.number().int().min(1).max(25).optional(),
});

export const equipmentUpdateSchema = z.object({
  name: z.string().min(3).max(140).optional(),
  brand: z.string().max(80).optional(),
  model: z.string().max(80).optional(),
  manufacturingYear: z.coerce.number().min(1980).max(2030).optional(),
  description: z.string().min(10).max(3000).optional(),
  specifications: z.record(z.string()).optional(),
  horsepowerOrCapacity: z.string().max(80).optional(),
  pricing: equipmentCreateSchema.shape.pricing.partial().optional(),
  location: equipmentCreateSchema.shape.location.partial().optional(),
  serviceAreas: z.array(z.string()).optional(),
  operatorIncluded: z.boolean().optional(),
  dieselIncluded: z.boolean().optional(),
  deliveryAvailable: z.boolean().optional(),
  rentalConditions: z.string().max(1000).optional(),
});

export const bookingCreateSchema = z.object({
  equipmentId: z.string().min(1),
  startDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid start date'),
  endDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid end date'),
  quantity: z.coerce.number().min(0.5).max(500),
  fieldId: z.string().optional().nullable(),
  deliveryRequested: z.boolean().optional(),
  notes: z.string().max(1000).optional(),
  groupBooking: z
    .object({
      isGroup: z.boolean(),
      groupName: z.string().max(100).optional(),
      memberCount: z.coerce.number().int().min(1).max(50).optional(),
    })
    .optional(),
});

export const bookingStatusUpdateSchema = z.object({
  status: z.enum(Object.values(BOOKING_STATUS)),
  note: z.string().max(500).optional(),
  operatorId: z.string().optional().nullable(),
});

export const operatorCreateSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  mobileNumber: z.string().regex(indianPhoneRegex, 'Invalid Indian mobile number'),
  password: z.string().min(8).optional(),
  licenseNumber: z.string().max(50).optional(),
  experienceYears: z.coerce.number().min(0).max(60).optional(),
  village: z.string().max(120).optional(),
});

export const maintenanceSchema = z.object({
  equipmentUnitId: z.string().min(1),
  maintenanceType: z.enum(['SCHEDULED', 'ENGINE_HOUR', 'BREAKDOWN', 'REPAIR', 'INSPECTION']),
  description: z.string().min(5).max(1000),
  cost: z.coerce.number().min(0).default(0),
  serviceDate: z.string().optional(),
  nextServiceDueDate: z.string().optional(),
  engineHours: z.coerce.number().min(0).optional(),
  mechanicName: z.string().max(100).optional(),
  mechanicPhone: z.string().max(20).optional(),
  downtimeHours: z.coerce.number().min(0).optional(),
  status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
});

export const fuelLogSchema = z.object({
  bookingId: z.string().optional().nullable(),
  equipmentUnitId: z.string().min(1).optional(),
  litres: z.coerce.number().positive(),
  pricePerLitre: z.coerce.number().positive(),
  date: z.string().optional(),
  notes: z.string().max(400).optional(),
});

export const expenseSchema = z.object({
  equipmentUnitId: z.string().optional().nullable(),
  category: z.enum(Object.values(EXPENSE_CATEGORIES)),
  amount: z.coerce.number().positive(),
  description: z.string().min(3).max(500),
  date: z.string().optional(),
});

export const depositSettleSchema = z.object({
  damageDeduction: z.coerce.number().min(0).default(0),
  damageReason: z.string().max(500).optional(),
  returnNotes: z.string().max(500).optional(),
});
