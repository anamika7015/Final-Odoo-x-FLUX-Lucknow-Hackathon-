import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import {
  createCoupon,
  deleteCoupon,
  listCoupons,
  listEquipmentCoupons,
  listPublicCouponOffers,
  updateCoupon,
  validateBookingCoupon,
} from '../controllers/coupon.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  couponCreateSchema,
  couponUpdateSchema,
  couponValidationSchema,
} from '../validators/index.js';

const router = Router();

router.get('/offers', listPublicCouponOffers);
router.get('/available/:equipmentId', listEquipmentCoupons);
router.post('/validate', authenticate, authorize(ROLES.FARMER), validate(couponValidationSchema), validateBookingCoupon);

router.use(authenticate, authorize(ROLES.OWNER, ROLES.SUPER_ADMIN));
router.get('/', listCoupons);
router.post('/', validate(couponCreateSchema), createCoupon);
router.patch('/:id', validate(couponUpdateSchema), updateCoupon);
router.delete('/:id', deleteCoupon);

export default router;
