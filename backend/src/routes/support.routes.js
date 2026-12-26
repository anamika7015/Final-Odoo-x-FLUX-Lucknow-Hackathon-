import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import {
  addSupportMessage,
  createSupportTicket,
  getSupportTicket,
  listSupportTickets,
  reopenSupportTicket,
  updateSupportTicket,
} from '../controllers/support.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadDocuments, verifyUploadedFileContents } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  supportMessageSchema,
  supportStatusSchema,
  supportTicketCreateSchema,
} from '../validators/index.js';

const router = Router();
router.use(authenticate, authorize(ROLES.FARMER, ROLES.OWNER, ROLES.SUPER_ADMIN));

router.get('/tickets', listSupportTickets);
router.post('/tickets', uploadDocuments.array('attachments', 3), verifyUploadedFileContents, validate(supportTicketCreateSchema), createSupportTicket);
router.get('/tickets/:id', getSupportTicket);
router.post('/tickets/:id/messages', uploadDocuments.array('attachments', 3), verifyUploadedFileContents, validate(supportMessageSchema), addSupportMessage);
router.patch('/tickets/:id', authorize(ROLES.SUPER_ADMIN), validate(supportStatusSchema), updateSupportTicket);
router.post('/tickets/:id/reopen', authorize(ROLES.FARMER, ROLES.OWNER), reopenSupportTicket);

export default router;
