import { Router } from 'express';
import {
  cancelBooking,
  confirmJobLog,
  confirmBookingReturn,
  createBooking,
  getBookingJobLog,
  getBookingById,
  listMyBookings,
  requestExtension,
} from '../controllers/booking.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { bookingCreateSchema } from '../validators/index.js';
import { ROLES } from '../constants/index.js';

const router = Router();

router.use(authenticate);

router.post('/', authorize(ROLES.FARMER), validate(bookingCreateSchema), createBooking);
router.get('/my', listMyBookings);
router.get('/:id', getBookingById);
router.get('/:id/job-log', getBookingJobLog);
router.patch('/:id/cancel', cancelBooking);
router.patch('/:id/return', confirmBookingReturn);
router.patch('/:id/job-confirmation', authorize(ROLES.FARMER), confirmJobLog);
router.post('/:id/extension-request', requestExtension);

export default router;
