import { AuditLog } from '../models/index.js';

export async function logAudit({ actorId = null, actorRole = '', action, resourceType, resourceId = null, metadata = {}, ipAddress = '' }) {
  try {
    await AuditLog.create({
      actorId,
      actorRole,
      action,
      resourceType,
      resourceId,
      metadata,
      ipAddress,
    });
  } catch (err) {
    console.warn('[Audit] Failed to log:', err.message);
  }
}
