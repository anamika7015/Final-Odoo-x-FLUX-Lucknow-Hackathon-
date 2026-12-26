import { Router } from 'express';
import {
  listActiveTrackingSessions,
  getLatestLocation,
  getLocationHistory,
  startTracking,
  stopTracking,
} from '../controllers/tracking.controller.js';
import { ROLES } from '../constants/index.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/active', authorize(ROLES.SUPER_ADMIN), listActiveTrackingSessions);
router.patch('/:bookingId', startTracking);
router.patch('/:bookingId/stop', stopTracking);
router.post('/:bookingId/start', startTracking);
router.post('/:bookingId/stop', stopTracking);
router.get('/:bookingId/location', getLatestLocation);
router.get('/:bookingId/history', getLocationHistory);

export default router;
