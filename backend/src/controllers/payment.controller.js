import { env } from '../config/env.js';
import {
  BOOKING_STATUS,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
  ROLES,
  UNIT_AVAILABILITY,
} from '../constants/index.js';
import { Booking, EquipmentUnit, Payment } from '../models/index.js';
import { createNotification, HINDI_TEMPLATES } from '../services/notification.service.js';
import {
  getRazorpayClient,
  isRazorpayConfigured,
  rupeesToPaise,
  verifyRazorpaySignature,
  verifyWebhookSignature,
} from '../services/razorpay.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';
import { generateCode } from '../utils/crypto.js';
import { broadcastAvailabilityUpdate } from '../services/realtime.service.js';

async function markBookingPaid({ booking, paymentDoc, razorpayPaymentId = '', razorpaySignature = '' }) {
  if (paymentDoc.status === PAYMENT_STATUS.PAID && booking.bookingStatus === BOOKING_STATUS.CONFIRMED) {
    return { payment: paymentDoc, booking, alreadyProcessed: true };
  }

  // Claim the transition atomically. An expired or cancelled reservation must
  // never become confirmed from a delayed browser callback or webhook.
  const confirmed = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      bookingStatus: BOOKING_STATUS.PENDING_PAYMENT,
      holdExpiresAt: { $gt: new Date() },
    },
    {
      $set: { bookingStatus: BOOKING_STATUS.CONFIRMED, paymentStatus: PAYMENT_STATUS.PAID, holdExpiresAt: null },
      $push: { statusHistory: { status: BOOKING_STATUS.CONFIRMED, note: 'Payment verified and booking confirmed' } },
    },
    { new: true }
  );
  if (!confirmed) {
    const current = await Booking.findById(booking._id);
    if (current?.bookingStatus === BOOKING_STATUS.CONFIRMED && current.paymentStatus === PAYMENT_STATUS.PAID) {
      return { payment: paymentDoc, booking: current, alreadyProcessed: true };
    }
    throw new ApiError(409, 'This reservation expired or was cancelled before payment confirmation. Contact support if payment was captured.');
  }

  paymentDoc.status = PAYMENT_STATUS.PAID;
  paymentDoc.paidAt = new Date();
  if (razorpayPaymentId) paymentDoc.razorpayPaymentId = razorpayPaymentId;
  if (razorpaySignature) paymentDoc.razorpaySignature = razorpaySignature;
  if (!paymentDoc.receiptNumber) paymentDoc.receiptNumber = generateCode('RCPT');
  await paymentDoc.save();

  booking = confirmed;
  if (booking.couponUsageStatus === 'RESERVED') {
    booking.couponUsageStatus = 'REDEEMED';
    await booking.save();
  }
  broadcastAvailabilityUpdate({ equipmentId: booking.equipmentId, ownerId: booking.ownerId, bookingStatus: booking.bookingStatus });

  await EquipmentUnit.updateOne(
    { _id: booking.equipmentUnitId },
    { $set: { availabilityStatus: UNIT_AVAILABILITY.RESERVED, activeBookingId: booking._id } }
  );

  await Promise.all([
    createNotification({
      userId: booking.farmerId,
      title: `Payment Successful: ${booking.bookingNumber}`,
      message: `₹${paymentDoc.amount} received. Your booking is now confirmed.`,
      messageHi: HINDI_TEMPLATES.BOOKING_CONFIRMED,
      type: NOTIFICATION_TYPES.PAYMENT_SUCCESS,
      alsoSms: true,
      relatedBookingId: booking._id,
      idempotencyKey: `pay-farmer-${paymentDoc._id}`,
      alsoEmail: true,
    }),
    createNotification({
      userId: booking.ownerId,
      title: `New Confirmed Booking: ${booking.bookingNumber}`,
      message: `A farmer has completed payment of ₹${paymentDoc.amount}. Please prepare the equipment.`,
      type: NOTIFICATION_TYPES.PAYMENT_SUCCESS,
      relatedBookingId: booking._id,
      idempotencyKey: `pay-owner-${paymentDoc._id}`,
      alsoEmail: true,
    }),
  ]);

  return { payment: paymentDoc, booking, alreadyProcessed: false };
}

export const createRazorpayOrder = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;
  const booking = await Booking.findOne({ _id: bookingId, farmerId: req.user._id });
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (booking.paymentStatus === PAYMENT_STATUS.PAID) {
    throw new ApiError(400, 'This booking has already been paid');
  }
  if (booking.bookingStatus === BOOKING_STATUS.EXPIRED || booking.bookingStatus === BOOKING_STATUS.CANCELLED) {
    throw new ApiError(400, 'Cannot pay for an expired or cancelled booking');
  }
  if (booking.bookingStatus === BOOKING_STATUS.PENDING_PAYMENT && booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) {
    throw new ApiError(409, 'This temporary reservation has expired. Create a new booking to continue.');
  }

  const amountRupees = Number(booking.pricingSnapshot.totalAmount);
  const amountPaise = rupeesToPaise(amountRupees);
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    throw new ApiError(400, 'Minimum payable amount is ₹1.00 (100 paise)');
  }

  if (!isRazorpayConfigured) {
    throw new ApiError(
      503,
      'Razorpay test keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend .env.'
    );
  }

  // Older versions stored an empty string for unpaid orders. Sparse unique
  // indexes still index empty strings, so remove that legacy placeholder before
  // creating or reusing the booking's payment row.
  await Payment.updateMany(
    { razorpayPaymentId: '' },
    { $unset: { razorpayPaymentId: 1 } }
  );

  const existingPayment = await Payment.findOne({ bookingId: booking._id, farmerId: req.user._id })
    .sort({ updatedAt: -1 });
  if (existingPayment?.status === PAYMENT_STATUS.PENDING && existingPayment.razorpayOrderId) {
    return sendSuccess(res, {
      message: 'Existing Razorpay order reused',
      data: {
        keyId: env.razorpay.keyId,
        orderId: existingPayment.razorpayOrderId,
        amountPaise: rupeesToPaise(existingPayment.amount),
        amountRupees: existingPayment.amount,
        currency: existingPayment.currency,
        bookingNumber: booking.bookingNumber,
        paymentId: existingPayment._id,
      },
    });
  }

  const client = getRazorpayClient();
  let order;
  try {
    order = await client.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: booking.bookingNumber,
      notes: {
        bookingId: String(booking._id),
        bookingNumber: booking.bookingNumber,
        farmerId: String(req.user._id),
      },
    });
  } catch (err) {
    const statusCode = err?.statusCode === 401 ? 401 : 500;
    const detail =
      statusCode === 401
        ? 'Razorpay authentication failed. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
        : err?.error?.description || err?.message || 'Failed to create Razorpay order';
    throw new ApiError(statusCode, detail);
  }

  const paymentUpdate = {
    bookingId: booking._id,
    farmerId: req.user._id,
    ownerId: booking.ownerId,
    provider: 'RAZORPAY',
    razorpayOrderId: order.id,
    amount: amountRupees,
    currency: 'INR',
    status: PAYMENT_STATUS.PENDING,
    paidAt: null,
    idempotencyKey: `booking-order-${booking._id}`,
  };
  let payment;
  if (existingPayment) {
    payment = await Payment.findOneAndUpdate(
      { _id: existingPayment._id, status: existingPayment.status },
      { $set: paymentUpdate, $unset: { receiptNumber: 1, razorpayPaymentId: 1, razorpaySignature: 1, paidAt: 1 } },
      { new: true, runValidators: true }
    );
    if (!payment) {
      payment = await Payment.findOne({ bookingId: booking._id, farmerId: req.user._id, status: PAYMENT_STATUS.PENDING, razorpayOrderId: { $exists: true, $ne: '' } })
        .sort({ updatedAt: -1 });
    }
    if (!payment) throw new ApiError(409, 'Payment order changed concurrently. Please retry.');
  } else {
    try {
      payment = await Payment.create(paymentUpdate);
    } catch (error) {
      if (error?.code !== 11000) throw error;
      payment = await Payment.findOne({ bookingId: booking._id, farmerId: req.user._id, status: PAYMENT_STATUS.PENDING, razorpayOrderId: { $exists: true, $ne: '' } })
        .sort({ updatedAt: -1 });
      if (!payment) throw error;
    }
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Razorpay order created',
    data: {
      keyId: env.razorpay.keyId,
      orderId: payment.razorpayOrderId,
      amountPaise: rupeesToPaise(payment.amount),
      amountRupees,
      currency: payment.currency,
      bookingNumber: booking.bookingNumber,
      paymentId: payment._id,
    },
  });
});

export const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new ApiError(400, 'Missing Razorpay verification parameters');
  }

  const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id, farmerId: req.user._id });
  if (!payment) throw new ApiError(404, 'Payment record not found');

  const isValid = verifyRazorpaySignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (!isValid) {
    payment.status = PAYMENT_STATUS.FAILED;
    await payment.save();
    throw new ApiError(400, 'Invalid Razorpay payment signature');
  }

  const client = getRazorpayClient();
  const gatewayPayment = await client.payments.fetch(razorpay_payment_id);
  if (
    gatewayPayment.order_id !== payment.razorpayOrderId ||
    Number(gatewayPayment.amount) !== rupeesToPaise(payment.amount) ||
    gatewayPayment.currency !== payment.currency ||
    gatewayPayment.status !== 'captured'
  ) {
    throw new ApiError(400, 'Razorpay payment is not captured for the expected order and amount');
  }

  const booking = await Booking.findById(payment.bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');

  const result = await markBookingPaid({
    booking,
    paymentDoc: payment,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  });

  return sendSuccess(res, {
    message: result.alreadyProcessed ? 'Payment already verified' : 'Payment verified and booking confirmed',
    data: result,
  });
});

export const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody || JSON.stringify(req.body);
  if (!signature || !verifyWebhookSignature(rawBody, signature)) {
    throw new ApiError(400, 'Invalid webhook signature');
  }

  const event = req.body?.event;
  if (event === 'payment.captured' || event === 'order.paid') {
    const entity = req.body?.payload?.payment?.entity;
    const orderId = entity?.order_id;
    const paymentId = entity?.id;
    if (orderId) {
      const payment = await Payment.findOne({ razorpayOrderId: orderId });
      if (payment && payment.status !== PAYMENT_STATUS.PAID) {
        const booking = await Booking.findById(payment.bookingId);
        if (booking) {
        if (entity?.status === 'captured' && Number(entity.amount) === rupeesToPaise(payment.amount) && entity.currency === payment.currency) {
          await markBookingPaid({ booking, paymentDoc: payment, razorpayPaymentId: paymentId });
        }
        }
      }
    }
  }

  return res.status(200).json({ status: 'ok' });
});

export const listMyPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ farmerId: req.user._id })
    .populate('bookingId', 'bookingNumber startDate endDate bookingStatus equipmentId')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, { message: 'Payments fetched', data: payments });
});

export const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id)
    .populate('bookingId', 'bookingNumber startDate endDate quantity rentalUnit pricingSnapshot')
    .populate('farmerId', 'name email phone')
    .populate('ownerId', 'name email phone')
    .lean();
  if (!payment) throw new ApiError(404, 'Payment not found');

  const uid = String(req.user._id);
  if (req.user.role !== ROLES.SUPER_ADMIN && String(payment.farmerId._id) !== uid && String(payment.ownerId._id) !== uid) {
    throw new ApiError(403, 'Unauthorized');
  }
  return sendSuccess(res, { message: 'Payment receipt fetched', data: payment });
});
