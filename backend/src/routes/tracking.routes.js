import { Router } from 'express';
import {
  getLatestLocation,
  getLocationHistory,
  startTracking,
  stopTracking,
} from '../controllers/tracking.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.patch('/:bookingId', startTracking);
router.patch('/:bookingId/stop', stopTracking);
router.post('/:bookingId/start', startTracking);
router.post('/:bookingId/stop', stopTracking);
router.get('/:bookingId/location', getLatestLocation);
router.get('/:bookingId/history', getLocationHistory);

export default router;
