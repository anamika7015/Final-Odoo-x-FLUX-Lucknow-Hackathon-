import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { ROLES } from '../constants/index.js';
import { getCurrentLocation, updateCurrentLocation } from '../controllers/location.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { currentLocationSchema } from '../validators/index.js';

const router = Router();
const locationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 24,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Location updates are temporarily rate limited. Try again later.' },
});

router.use(authenticate, authorize(ROLES.FARMER, ROLES.OWNER));
router.get('/current', getCurrentLocation);
router.patch('/current', locationLimiter, validate(currentLocationSchema), updateCurrentLocation);

export default router;
