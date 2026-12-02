import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { validate } from '../middleware/validation.js';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  cancelOrderSchema,
  verifyPickupOTPSchema,
} from '../middleware/validation.js';
import { generatePickupOTP, verifyPickupOTP } from '../services/otpService.js';
import { generateInvoice } from '../services/invoiceService.js';
import { redisService } from '../services/redisService.js';
import { notificationService } from '../services/notificationService.js';
import { broadcast } from './events.js';

const ordersRouter = Router();

// In-memory token counter fallback when Redis is unavailable
let inMemoryTokenCounter = 101;

/**
 * GET / — Protected. Return orders based on user role.
 * STUDENT/FACULTY: only their orders. KITCHEN/ADMIN: all orders.
 * Query params: status, userId, date, limit, offset
 */
ordersRouter.get('/', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    const { status, userId, date, limit, offset } = req.query;

    const where: any = {};

    // Role-based filtering
    if (user.role === 'STUDENT' || user.role === 'FACULTY') {
      where.userId = user.id;
    } else if (userId && typeof userId === 'string') {
      where.userId = userId;
    }

    if (status && typeof status === 'string') {
      where.orderStatus = status;
    }

    if (date && typeof date === 'string') {
      const targetDate = new Date(date);
      const nextDate = new Date(targetDate);
      nextDate.setDate(nextDate.getDate() + 1);
      where.createdAt = { gte: targetDate, lt: nextDate };
    }

    const take = limit ? parseInt(limit as string, 10) : 50;
    const skip = offset ? parseInt(offset as string, 10) : 0;

    const orders = await prisma.order.findMany({
      where,
      include: {
        items: { include: { menuItem: true } },
        pickupSlot: true,
        user: {
          select: { id: true, fullName: true, email: true, phoneNumber: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    });

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /my-orders — Protected. Return orders for the authenticated user.
 */
ordersRouter.get('/my-orders', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;

    const orders = await prisma.order.findMany({
      where: { userId },
      include: {
        items: { include: { menuItem: true } },
        pickupSlot: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /:id — Protected. Return single order. Students can only see their own.
 */
ordersRouter.get('/:id', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { menuItem: true } },
        pickupSlot: true,
        payments: true,
        user: {
          select: { id: true, fullName: true, email: true, phoneNumber: true, role: true },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    // Students/Faculty can only see their own orders
    if ((user.role === 'STUDENT' || user.role === 'FACULTY') && order.userId !== user.id) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
});

/**
 * POST / — Protected. Create a new order.
 */
ordersRouter.post(
  '/',
  authenticateToken,
  validate(createOrderSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      const { pickupSlotId, items, customerNotes, paymentMethod } = req.body;

      // 1. Check slot capacity
      const slot = await prisma.pickupSlot.findUnique({ where: { id: pickupSlotId } });
      if (!slot) {
        return res.status(404).json({ success: false, error: 'Pickup slot not found' });
      }
      if (slot.reservedCount >= slot.capacity) {
        return res.status(400).json({
          success: false,
          error: `Pickup slot "${slot.displayLabel}" is fully booked. Please select another time.`,
        });
      }

      // 2. Check each menu item exists and is available
      const menuItemIds: string[] = items.map((i: any) => i.menuItemId);
      const menuItems = await prisma.menuItem.findMany({
        where: { id: { in: menuItemIds } },
      });

      if (menuItems.length !== menuItemIds.length) {
        return res.status(400).json({ success: false, error: 'One or more menu items not found' });
      }

      for (const mi of menuItems) {
        if (!mi.isAvailable) {
          return res.status(400).json({
            success: false,
            error: `"${mi.name}" is currently unavailable`,
          });
        }
        const orderItem = items.find((i: any) => i.menuItemId === mi.id);
        if (orderItem && mi.stockQuantity < orderItem.quantity) {
          return res.status(400).json({
            success: false,
            error: `Insufficient stock for "${mi.name}". Available: ${mi.stockQuantity}`,
          });
        }
      }

      // 3. Calculate subtotal, tax (5% GST), total
      let subtotal = 0;
      const orderItemsData = items.map((item: any) => {
        const menuItem = menuItems.find((m: typeof menuItems[number]) => m.id === item.menuItemId)!;
        const itemSubtotal = menuItem.price * item.quantity;
        subtotal += itemSubtotal;
        return {
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          unitPrice: menuItem.price,
          subtotal: itemSubtotal,
        };
      });

      const tax = parseFloat((subtotal * 0.05).toFixed(2));
      const totalAmount = parseFloat((subtotal + tax).toFixed(2));

      // 4. Generate token number via Redis (fallback to in-memory)
      let tokenNumber: string;
      try {
        tokenNumber = await redisService.getNextToken();
      } catch {
        tokenNumber = `C${inMemoryTokenCounter++}`;
      }

      // 5. Generate pickup OTP
      const pickupOTP = generatePickupOTP();

      // 6. Fetch user details
      const orderUser = await prisma.user.findUnique({ where: { id: user.id } });

      // 7. Create order + orderItems via Prisma transaction
      const order = await prisma.$transaction(async (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => {
        const created = await tx.order.create({
          data: {
            userId: user.id,
            tokenNumber,
            pickupSlotId,
            pickupSlotLabel: slot.displayLabel,
            subtotal,
            tax,
            totalAmount,
            paymentStatus: 'PENDING',
            orderStatus: 'RECEIVED',
            paymentMethod: paymentMethod || 'UPI_QR',
            customerNotes: customerNotes || null,
            pickupOTP,
            items: {
              create: orderItemsData,
            },
          },
          include: {
            items: { include: { menuItem: true } },
            pickupSlot: true,
          },
        });

        // 8. Increment slot reservedCount
        await tx.pickupSlot.update({
          where: { id: pickupSlotId },
          data: { reservedCount: { increment: 1 } },
        });

        // 9. Deduct stock from menu items + create inventory logs
        for (const item of orderItemsData) {
          await tx.menuItem.update({
            where: { id: item.menuItemId },
            data: { stockQuantity: { decrement: item.quantity } },
          });

          const mi = menuItems.find((m: typeof menuItems[number]) => m.id === item.menuItemId)!;
          await tx.inventoryLog.create({
            data: {
              menuItemId: item.menuItemId,
              changeType: 'DEDUCTION',
              quantityChanged: -item.quantity,
              reason: `Order ${tokenNumber} placed`,
            },
          });
        }

        return created;
      });

      // 10. Broadcast SSE events
      broadcast('order:created', order);
      broadcast('token:generated', {
        tokenNumber,
        orderId: order.id,
        pickupSlot: slot.displayLabel,
      });

      // 11. Send push notification to user
      try {
        await notificationService.sendToUser(user.id, {
          title: 'Order Placed!',
          body: `Your order ${tokenNumber} has been received. Pickup at ${slot.displayLabel}.`,
          data: { orderId: order.id, tokenNumber },
        });
      } catch {
        // Non-critical — don't fail the order if notification fails
      }

      // 12. Return created order with pickupOTP
      res.status(201).json({
        success: true,
        data: {
          ...order,
          pickupOTP,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /:id/status — Protected + KITCHEN/ADMIN. Update order status.
 */
ordersRouter.patch(
  '/:id/status',
  authenticateToken,
  requireRole('KITCHEN', 'ADMIN'),
  validate(updateOrderStatusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const existing = await prisma.order.findUnique({
        where: { id },
        include: { user: { select: { id: true, fullName: true } } },
      });
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      const order = await prisma.order.update({
        where: { id },
        data: { orderStatus: status },
        include: {
          items: { include: { menuItem: true } },
          pickupSlot: true,
        },
      });

      // When status changes to READY, send push notification to customer
      if (status === 'READY') {
        try {
          await notificationService.sendToUser(existing.userId, {
            title: 'Order Ready! 🎉',
            body: `Your order ${existing.tokenNumber} is ready for pickup!`,
            data: { orderId: order.id, tokenNumber: existing.tokenNumber },
          });
        } catch {
          // Non-critical
        }
      }

      broadcast('order:status_updated', {
        orderId: order.id,
        tokenNumber: order.tokenNumber,
        orderStatus: status,
        updatedAt: order.updatedAt,
      });

      res.json({ success: true, data: order });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /:id/cancel — Protected. Cancel an order.
 */
ordersRouter.post(
  '/:id/cancel',
  authenticateToken,
  validate(cancelOrderSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      const { reason } = req.body;

      const existing = await prisma.order.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      // Only owner or ADMIN/KITCHEN can cancel
      if (existing.userId !== user.id && user.role !== 'ADMIN' && user.role !== 'KITCHEN') {
        return res.status(403).json({ success: false, error: 'Access denied' });
      }

      // Only allow cancel if status is RECEIVED or PREPARING
      if (existing.orderStatus !== 'RECEIVED' && existing.orderStatus !== 'PREPARING') {
        return res.status(400).json({
          success: false,
          error: `Cannot cancel order with status "${existing.orderStatus}". Only RECEIVED or PREPARING orders can be cancelled.`,
        });
      }

      const now = new Date();

      const order = await prisma.$transaction(async (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => {
        // Update order status
        const updated = await tx.order.update({
          where: { id },
          data: {
            orderStatus: 'CANCELLED',
            paymentStatus: 'REFUNDED',
            cancelledAt: now,
            cancelReason: reason || null,
          },
          include: {
            items: { include: { menuItem: true } },
            pickupSlot: true,
          },
        });

        // Restore stock quantities
        for (const item of existing.items) {
          await tx.menuItem.update({
            where: { id: item.menuItemId },
            data: { stockQuantity: { increment: item.quantity } },
          });

          await tx.inventoryLog.create({
            data: {
              menuItemId: item.menuItemId,
              changeType: 'CANCELLATION_RESTORE',
              quantityChanged: item.quantity,
              reason: `Order ${existing.tokenNumber} cancelled — stock restored`,
            },
          });
        }

        // Decrement slot reservedCount
        await tx.pickupSlot.update({
          where: { id: existing.pickupSlotId },
          data: { reservedCount: { decrement: 1 } },
        });

        return updated;
      });

      broadcast('order:cancelled', {
        orderId: order.id,
        tokenNumber: order.tokenNumber,
        cancelReason: reason,
      });

      res.json({ success: true, data: order });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /:id/verify-pickup — Protected + KITCHEN/ADMIN. Verify pickup OTP.
 */
ordersRouter.post(
  '/:id/verify-pickup',
  authenticateToken,
  requireRole('KITCHEN', 'ADMIN'),
  validate(verifyPickupOTPSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { otp } = req.body;

      const existing = await prisma.order.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      // Verify OTP
      const storedOTP = existing.pickupOTP || '';
      const isValid = verifyPickupOTP(storedOTP, otp);
      if (!isValid) {
        return res.status(400).json({ success: false, error: 'Invalid pickup OTP' });
      }

      const order = await prisma.order.update({
        where: { id },
        data: { orderStatus: 'DELIVERED' },
        include: {
          items: { include: { menuItem: true } },
          pickupSlot: true,
        },
      });

      broadcast('order:status_updated', {
        orderId: order.id,
        tokenNumber: order.tokenNumber,
        orderStatus: 'DELIVERED',
        updatedAt: order.updatedAt,
      });

      res.json({ success: true, data: order, message: 'Pickup verified successfully' });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /:id/invoice — Protected. Generate and return invoice.
 */
ordersRouter.get('/:id/invoice', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { menuItem: true } },
        pickupSlot: true,
        user: { select: { id: true, fullName: true, email: true, phoneNumber: true } },
        payments: true,
      },
    });

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    // Students/Faculty can only see their own invoices
    if ((user.role === 'STUDENT' || user.role === 'FACULTY') && order.userId !== user.id) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    const invoice = generateInvoice(order);

    res.json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
});

export { ordersRouter };
