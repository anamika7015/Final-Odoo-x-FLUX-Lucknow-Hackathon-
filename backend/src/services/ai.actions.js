import { z } from 'zod';
import { ROLES } from '../constants/index.js';
import { ApiError } from '../utils/api.js';
import {
  bookingCreateSchema,
  equipmentCreateSchema,
  equipmentUpdateSchema,
  farmerProfileSchema,
  ownerOnboardingSchema,
} from '../validators/index.js';

const emptyPayload = z.object({}).strict();
const equipmentCode = z.string().trim().min(4).max(40).transform((value) => value.toUpperCase());
const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const ownerProfileAiSchema = ownerOnboardingSchema
  .pick({
    name: true,
    phone: true,
    alternatePhone: true,
    businessDetails: true,
    address: true,
    serviceAreas: true,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);
const farmerProfileAiSchema = farmerProfileSchema.refine((value) => Object.keys(value).length > 0);
const bookingAiSchema = bookingCreateSchema.extend({
  equipmentId: objectId,
  fieldId: objectId.nullable().optional(),
});

export const aiActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('FIND_EQUIPMENT'),
    payload: z.object({
      search: z.string().trim().max(100).optional(),
      categorySlug: z.string().trim().max(80).optional(),
      location: z.string().trim().max(120).optional(),
      limit: z.coerce.number().int().min(1).max(8).optional(),
    }).strict(),
  }).strict(),
  z.object({ type: z.literal('READ_MY_PROFILE'), payload: emptyPayload }).strict(),
  z.object({ type: z.literal('READ_MY_BOOKINGS'), payload: emptyPayload }).strict(),
  z.object({ type: z.literal('READ_MY_EQUIPMENT'), payload: emptyPayload }).strict(),
  z.object({ type: z.literal('READ_ADMIN_REVIEW_QUEUE'), payload: emptyPayload }).strict(),
  z.object({
    type: z.literal('UPDATE_FARMER_PROFILE'),
    payload: farmerProfileAiSchema,
  }).strict(),
  z.object({
    type: z.literal('UPDATE_OWNER_PROFILE'),
    payload: ownerProfileAiSchema,
  }).strict(),
  z.object({
    type: z.literal('CREATE_OWNER_EQUIPMENT'),
    payload: equipmentCreateSchema,
  }).strict(),
  z.object({
    type: z.literal('UPDATE_OWNER_EQUIPMENT'),
    payload: z.object({
      equipmentCode,
      changes: equipmentUpdateSchema,
    }).strict().refine(({ changes }) => Object.keys(changes).length > 0),
  }).strict(),
  z.object({
    type: z.literal('REQUEST_BOOKING'),
    payload: bookingAiSchema,
  }).strict(),
  z.object({
    type: z.literal('ADMIN_SET_LISTING_VISIBILITY'),
    payload: z.object({
      equipmentCode,
      action: z.enum(['PAUSE', 'UNPAUSE']),
    }).strict(),
  }).strict(),
  z.object({
    type: z.literal('ADMIN_REVIEW_LISTING'),
    payload: z.object({
      equipmentCode,
      decision: z.enum(['APPROVED', 'REJECTED']),
      rejectionReason: z.string().trim().min(3).max(500).optional(),
      isFeatured: z.boolean().optional(),
    }).strict().refine((value) => value.decision !== 'REJECTED' || Boolean(value.rejectionReason)),
  }).strict(),
  z.object({
    type: z.literal('ADMIN_SET_OWNER_STATUS'),
    payload: z.object({
      email: z.string().trim().email().transform((value) => value.toLowerCase()),
      accountStatus: z.enum(['ACTIVE', 'SUSPENDED']),
    }).strict(),
  }).strict(),
]);

export const assistantResponseSchema = z.object({
  answer: z.string().trim().min(1).max(4000),
  action: aiActionSchema.nullable(),
}).strict();

const allowedActionsByRole = {
  GUEST: ['FIND_EQUIPMENT'],
  [ROLES.FARMER]: [
    'FIND_EQUIPMENT',
    'READ_MY_PROFILE',
    'READ_MY_BOOKINGS',
    'UPDATE_FARMER_PROFILE',
    'REQUEST_BOOKING',
  ],
  [ROLES.OWNER]: [
    'FIND_EQUIPMENT',
    'READ_MY_PROFILE',
    'READ_MY_BOOKINGS',
    'READ_MY_EQUIPMENT',
    'UPDATE_OWNER_PROFILE',
    'CREATE_OWNER_EQUIPMENT',
    'UPDATE_OWNER_EQUIPMENT',
  ],
  [ROLES.SUPER_ADMIN]: [
    'FIND_EQUIPMENT',
    'READ_MY_PROFILE',
    'READ_ADMIN_REVIEW_QUEUE',
    'ADMIN_SET_LISTING_VISIBILITY',
    'ADMIN_REVIEW_LISTING',
    'ADMIN_SET_OWNER_STATUS',
  ],
};

export function getAllowedAiActions(role) {
  return allowedActionsByRole[role] || allowedActionsByRole.GUEST;
}

export function parseAssistantResponse(value) {
  const parsed = assistantResponseSchema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(502, 'DHARTI AI returned an invalid response. Please try again.');
  }
  return parsed.data;
}

export function validateAiActionForRole(role, action) {
  if (!action) return null;
  const parsed = aiActionSchema.safeParse(action);
  if (!parsed.success) {
    throw new ApiError(502, 'DHARTI AI suggested an invalid action. Please try again.');
  }
  if (!getAllowedAiActions(role).includes(parsed.data.type)) return null;
  return parsed.data;
}

