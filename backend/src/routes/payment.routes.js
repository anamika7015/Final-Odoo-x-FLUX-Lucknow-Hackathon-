import { Router } from 'express';
import {
  createRazorpayOrder,
  getPaymentById,
  handleRazorpayWebhook,
  listMyPayments,
  verifyRazorpayPayment,
} from '../controllers/payment.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Webhook uses raw body verified by HMAC signature
router.post('/razorpay/webhook', handleRazorpayWebhook);

router.use(authenticate);
router.post('/razorpay/order', createRazorpayOrder);
router.post('/razorpay/verify', verifyRazorpayPayment);
router.get('/my', listMyPayments);
router.get('/:id', getPaymentById);

export default router;
