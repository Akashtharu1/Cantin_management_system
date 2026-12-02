import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate } from '../middleware/validation.js';
import { createPaymentSchema, verifyPaymentSchema } from '../middleware/validation.js';

const paymentsRouter = Router();

const MERCHANT_NAME = 'BMSIT Canteen';
const MERCHANT_UPI_ID = process.env.MERCHANT_UPI_ID || 'bmsitcanteen@upi';
const RAZORPAY_SECRET = process.env.RAZORPAY_SECRET || '';

/**
 * POST /create — Protected. Create a new payment.
 */
paymentsRouter.post(
  '/create',
  authenticateToken,
  validate(createPaymentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { orderId, amount, paymentGateway } = req.body;

      // Verify the order exists
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      // Generate transaction ID
      const transactionId = `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      // Generate UPI URI
      const upiUri = `upi://pay?pa=${MERCHANT_UPI_ID}&pn=${encodeURIComponent(MERCHANT_NAME)}&am=${amount}&tr=${transactionId}&tn=Order%20${order.tokenNumber}`;

      // Create Payment record
      const payment = await prisma.payment.create({
        data: {
          orderId,
          paymentGateway: paymentGateway || 'UPI_QR',
          transactionId,
          amount,
          paymentStatus: 'PENDING',
        },
      });

      const response = {
        transactionId,
        upiUri,
        razorpayOrderId: paymentGateway === 'RAZORPAY_SANDBOX' ? `rzp_${transactionId}` : undefined,
        amount,
        merchantName: MERCHANT_NAME,
        expiresInSeconds: 600, // 10 minutes
      };

      res.status(201).json({ success: true, data: response });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /verify — Protected. Verify a payment.
 * In production this would verify a Razorpay signature.
 */
paymentsRouter.post(
  '/verify',
  authenticateToken,
  validate(verifyPaymentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { transactionId, paymentReference } = req.body;

      const payment = await prisma.payment.findUnique({
        where: { transactionId },
        include: { order: true },
      });

      if (!payment) {
        return res.status(404).json({ success: false, error: 'Payment not found' });
      }

      // Mark payment as COMPLETED
      const updatedPayment = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          paymentStatus: 'COMPLETED',
          paymentReference: paymentReference || null,
        },
      });

      // Update associated order paymentStatus
      await prisma.order.update({
        where: { id: payment.orderId },
        data: { paymentStatus: 'COMPLETED' },
      });

      res.json({
        success: true,
        data: updatedPayment,
        message: 'Payment verified successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /webhook/razorpay — Public (webhook). Verify Razorpay signature and update payment/order.
 * Placeholder for real webhook integration.
 */
paymentsRouter.post('/webhook/razorpay', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = req.headers['x-razorpay-signature'] as string;
    const body = JSON.stringify(req.body);

    // Verify Razorpay webhook signature (placeholder)
    if (RAZORPAY_SECRET && signature) {
      const expectedSignature = crypto
        .createHmac('sha256', RAZORPAY_SECRET)
        .update(body)
        .digest('hex');

      if (signature !== expectedSignature) {
        return res.status(400).json({ success: false, error: 'Invalid webhook signature' });
      }
    }

    const { payload } = req.body;
    if (!payload?.payment?.entity) {
      return res.status(400).json({ success: false, error: 'Invalid webhook payload' });
    }

    const paymentEntity = payload.payment.entity;
    const transactionId = paymentEntity.notes?.transactionId;

    if (transactionId) {
      const payment = await prisma.payment.findUnique({
        where: { transactionId },
      });

      if (payment) {
        const newStatus = paymentEntity.status === 'captured' ? 'COMPLETED' : 'FAILED';

        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            paymentStatus: newStatus,
            paymentReference: paymentEntity.id,
          },
        });

        await prisma.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: newStatus },
        });
      }
    }

    // Acknowledge webhook
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /history — Protected. Return user's payment history.
 */
paymentsRouter.get('/history', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;

    const payments = await prisma.payment.findMany({
      where: {
        order: { userId },
      },
      include: {
        order: {
          select: {
            id: true,
            tokenNumber: true,
            totalAmount: true,
            orderStatus: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: payments });
  } catch (error) {
    next(error);
  }
});

export { paymentsRouter };
