import { Router } from 'express';
import authRoutes from './auth.routes.js';
import farmerRoutes from './farmer.routes.js';
import marketplaceRoutes from './marketplace.routes.js';
import ownerRoutes from './owner.routes.js';
import bookingRoutes from './booking.routes.js';
import paymentRoutes from './payment.routes.js';
import operatorRoutes from './operator.routes.js';
import trackingRoutes from './tracking.routes.js';
import notificationRoutes from './notification.routes.js';
import adminRoutes from './admin.routes.js';
import aiRoutes from './ai.routes.js';
import couponRoutes from './coupon.routes.js';
import supportRoutes from './support.routes.js';
import locationRoutes from './location.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    message: 'Dharti Agri Rental API is healthy',
    data: { service: 'dharti-agri-rental-api', timestamp: new Date().toISOString() },
  });
});

router.use('/auth', authRoutes);
router.use('/farmers', farmerRoutes);
router.use('/', marketplaceRoutes);
router.use('/owners', ownerRoutes);
router.use('/bookings', bookingRoutes);
router.use('/payments', paymentRoutes);
router.use('/operators', operatorRoutes);
router.use('/tracking', trackingRoutes);
router.use('/notifications', notificationRoutes);
router.use('/admin', adminRoutes);
router.use('/ai', aiRoutes);
router.use('/coupons', couponRoutes);
router.use('/support', supportRoutes);
router.use('/location', locationRoutes);

export default router;
