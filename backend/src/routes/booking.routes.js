import { Router } from 'express';
import {
  cancelBooking,
  confirmBookingReturn,
  createBooking,
  getBookingById,
  listMyBookings,
  requestExtension,
} from '../controllers/booking.controller.js';
import {
  getLatestLocation,
  startTracking,
  stopTracking,
} from '../controllers/tracking.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { bookingCreateSchema } from '../validators/index.js';
import { ROLES } from '../constants/index.js';

const router = Router();

router.use(authenticate);

router.post('/', authorize(ROLES.FARMER), validate(bookingCreateSchema), createBooking);
router.get('/my', listMyBookings);
router.patch('/:bookingId/tracking', startTracking);
router.patch('/:bookingId/tracking/stop', stopTracking);
router.get('/:id', getBookingById);
router.patch('/:id/cancel', cancelBooking);
router.patch('/:id/return', confirmBookingReturn);
router.post('/:id/extension-request', requestExtension);
router.get('/:bookingId/tracking', getLatestLocation);

export default router;
