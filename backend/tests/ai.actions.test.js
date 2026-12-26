import { ROLES } from '../src/constants/index.js';
import {
  parseAssistantResponse,
  validateAiActionForRole,
} from '../src/services/ai.actions.js';

describe('DHARTI AI action validation', () => {
  test('only permits actions available to the authenticated role', () => {
    expect(validateAiActionForRole(ROLES.FARMER, {
      type: 'UPDATE_FARMER_PROFILE',
      payload: { district: 'Indore' },
    })).toEqual({
      type: 'UPDATE_FARMER_PROFILE',
      payload: { district: 'Indore' },
    });

    expect(validateAiActionForRole(ROLES.FARMER, {
      type: 'ADMIN_SET_OWNER_STATUS',
      payload: { email: 'owner@example.com', accountStatus: 'SUSPENDED' },
    })).toBeNull();
  });

  test('strips unsupported profile fields before an action can be confirmed', () => {
    const action = validateAiActionForRole(ROLES.FARMER, {
      type: 'UPDATE_FARMER_PROFILE',
      payload: { district: 'Indore', payoutDetails: { accountNumber: 'private' } },
    });

    expect(action.payload).toEqual({ district: 'Indore' });
  });

  test('rejects invalid booking identifiers and malformed assistant JSON', () => {
    expect(() => validateAiActionForRole(ROLES.FARMER, {
      type: 'REQUEST_BOOKING',
      payload: {
        equipmentId: 'not-an-object-id',
        startDate: '2026-12-27T08:00:00Z',
        endDate: '2026-12-27T10:00:00Z',
        quantity: 1,
      },
    })).toThrow();

    expect(() => parseAssistantResponse({ answer: 'Hello', action: { type: 'UNKNOWN', payload: {} } })).toThrow();
  });

  test('requires a rejection reason for Super Admin listing review actions', () => {
    expect(() => validateAiActionForRole(ROLES.SUPER_ADMIN, {
      type: 'ADMIN_REVIEW_LISTING',
      payload: { equipmentCode: 'EQ-1234', decision: 'REJECTED' },
    })).toThrow();
    expect(validateAiActionForRole(ROLES.SUPER_ADMIN, {
      type: 'ADMIN_REVIEW_LISTING',
      payload: { equipmentCode: 'EQ-1234', decision: 'REJECTED', rejectionReason: 'Missing required documents' },
    }).payload.rejectionReason).toBe('Missing required documents');
  });
});
