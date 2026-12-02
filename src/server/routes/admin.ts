import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const adminRouter = Router();

/**
 * Helper: build a date filter for the given range.
 */
function getDateRangeFilter(range?: string): { gte: Date } | undefined {
  const now = new Date();
  switch (range) {
    case 'TODAY': {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return { gte: start };
    }
    case '7DAYS': {
      const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { gte: start };
    }
    case '30DAYS': {
      const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { gte: start };
    }
    default:
      return undefined;
  }
}

/**
 * GET /dashboard — Protected + ADMIN/KITCHEN. Real analytics from Prisma.
 * Query param: range (TODAY, 7DAYS, 30DAYS)
 */
adminRouter.get(
  '/dashboard',
  authenticateToken,
  requireRole('ADMIN', 'KITCHEN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const range = req.query.range as string | undefined;
      const dateFilter = getDateRangeFilter(range);

      const dateWhere = dateFilter ? { createdAt: dateFilter } : {};

      // Total orders, revenue, status counts
      const [
        totalOrders,
        revenueAgg,
        pendingCount,
        completedCount,
        cancelledCount,
        orders,
      ] = await Promise.all([
        prisma.order.count({ where: dateWhere }),
        prisma.order.aggregate({
          where: dateWhere,
          _sum: { totalAmount: true },
        }),
        prisma.order.count({ where: { ...dateWhere, orderStatus: 'RECEIVED' } }),
        prisma.order.count({ where: { ...dateWhere, orderStatus: 'DELIVERED' } }),
        prisma.order.count({ where: { ...dateWhere, orderStatus: 'CANCELLED' } }),
        prisma.order.findMany({
          where: dateWhere,
          include: {
            items: { include: { menuItem: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      const revenue = revenueAgg._sum.totalAmount || 0;

      // Average prep time (average of menu item preparation times weighted by order items)
      let totalPrepTime = 0;
      let totalItemCount = 0;
      for (const order of orders) {
        for (const item of order.items) {
          totalPrepTime += (item.menuItem?.preparationTime || 10) * item.quantity;
          totalItemCount += item.quantity;
        }
      }
      const avgPrepTime = totalItemCount > 0 ? Math.round(totalPrepTime / totalItemCount) : 0;

      // Hourly trends (group by hour of createdAt)
      const hourlyMap = new Map<number, { count: number; revenue: number }>();
      for (const order of orders) {
        const hour = new Date(order.createdAt).getHours();
        const existing = hourlyMap.get(hour) || { count: 0, revenue: 0 };
        existing.count += 1;
        existing.revenue += order.totalAmount;
        hourlyMap.set(hour, existing);
      }
      const hourlyTrends = Array.from(hourlyMap.entries())
        .sort(([a], [b]) => a - b)
        .map(([hour, data]) => ({
          hour: `${hour.toString().padStart(2, '0')}:00`,
          count: data.count,
          revenue: Math.round(data.revenue * 100) / 100,
        }));

      // Category breakdown (join with menuItems)
      const categoryMap = new Map<string, { value: number; count: number }>();
      for (const order of orders) {
        for (const item of order.items) {
          const cat = item.menuItem?.category || 'Other';
          const existing = categoryMap.get(cat) || { value: 0, count: 0 };
          existing.value += item.subtotal;
          existing.count += item.quantity;
          categoryMap.set(cat, existing);
        }
      }
      const categoryBreakdown = Array.from(categoryMap.entries()).map(([category, data]) => ({
        category,
        value: Math.round(data.value * 100) / 100,
        count: data.count,
      }));

      // Top 5 dishes
      const dishMap = new Map<string, { orders: number; revenue: number; category: string }>();
      for (const order of orders) {
        for (const item of order.items) {
          const name = item.menuItem?.name || 'Unknown';
          const cat = item.menuItem?.category || 'Other';
          const existing = dishMap.get(name) || { orders: 0, revenue: 0, category: cat };
          existing.orders += item.quantity;
          existing.revenue += item.subtotal;
          dishMap.set(name, existing);
        }
      }
      const topDishes = Array.from(dishMap.entries())
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.orders - a.orders)
        .slice(0, 5);

      // Daily revenue trend
      const dailyMap = new Map<string, { revenue: number; orders: number }>();
      for (const order of orders) {
        const dateKey = new Date(order.createdAt).toISOString().split('T')[0];
        const existing = dailyMap.get(dateKey) || { revenue: 0, orders: 0 };
        existing.revenue += order.totalAmount;
        existing.orders += 1;
        dailyMap.set(dateKey, existing);
      }
      const dailyRevenue = Array.from(dailyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, data]) => ({
          date,
          revenue: Math.round(data.revenue * 100) / 100,
          orders: data.orders,
        }));

      res.json({
        success: true,
        data: {
          totalOrders,
          revenue: Math.round(revenue * 100) / 100,
          todayRevenue: Math.round(revenue * 100) / 100,
          monthlyRevenue: Math.round(revenue * 100) / 100,
          pendingOrders: pendingCount,
          completedOrders: completedCount,
          cancelledOrders: cancelledCount,
          avgPrepTime,
          hourlyTrends,
          categoryBreakdown,
          topDishes,
          dailyRevenue,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /inventory — Protected + ADMIN/KITCHEN. Menu items with stock + recent inventory logs.
 */
adminRouter.get(
  '/inventory',
  authenticateToken,
  requireRole('ADMIN', 'KITCHEN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const menuItems = await prisma.menuItem.findMany({
        include: {
          inventoryLogs: {
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
        orderBy: { name: 'asc' },
      });

      res.json({ success: true, data: menuItems });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /users — Protected + ADMIN. Return all users (without passwordHash) with order counts.
 */
adminRouter.get(
  '/users',
  authenticateToken,
  requireRole('ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const users = await prisma.user.findMany({
        select: {
          id: true,
          fullName: true,
          email: true,
          phoneNumber: true,
          role: true,
          department: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: { orders: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const usersWithCounts = users.map((u: (typeof users)[number]) => ({
        ...u,
        orderCount: u._count.orders,
        _count: undefined,
      }));

      res.json({ success: true, data: usersWithCounts });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /users/:id/role — Protected + ADMIN. Update a user's role.
 */
adminRouter.patch(
  '/users/:id/role',
  authenticateToken,
  requireRole('ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (!role || !['STUDENT', 'FACULTY', 'KITCHEN', 'ADMIN'].includes(role)) {
        return res.status(400).json({ success: false, error: 'Invalid role. Must be STUDENT, FACULTY, KITCHEN, or ADMIN' });
      }

      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }

      const user = await prisma.user.update({
        where: { id },
        data: { role },
        select: {
          id: true,
          fullName: true,
          email: true,
          phoneNumber: true,
          role: true,
          department: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /inventory/restock — Protected + ADMIN. Increase stock for a menu item.
 */
adminRouter.post(
  '/inventory/restock',
  authenticateToken,
  requireRole('ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { menuItemId, quantity } = req.body;

      if (!menuItemId || !quantity || typeof quantity !== 'number' || quantity <= 0) {
        return res.status(400).json({ success: false, error: 'Valid menuItemId and positive quantity are required' });
      }

      const menuItem = await prisma.menuItem.findUnique({ where: { id: menuItemId } });
      if (!menuItem) {
        return res.status(404).json({ success: false, error: 'Menu item not found' });
      }

      const [updatedItem, log] = await prisma.$transaction([
        prisma.menuItem.update({
          where: { id: menuItemId },
          data: { stockQuantity: { increment: quantity } },
        }),
        prisma.inventoryLog.create({
          data: {
            menuItemId,
            changeType: 'RESTOCK',
            quantityChanged: quantity,
            reason: `Manual restock of ${quantity} units`,
          },
        }),
      ]);

      res.json({ success: true, data: { menuItem: updatedItem, inventoryLog: log } });
    } catch (error) {
      next(error);
    }
  }
);

export { adminRouter };
