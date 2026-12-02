import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const slotsRouter = Router();

/**
 * GET / — Public. Return pickup slots. Accept optional `date` query param (default: today).
 */
slotsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { date } = req.query;

    const where: any = {};
    if (date && typeof date === 'string') {
      // Filter slots created on the given date
      const targetDate = new Date(date);
      const nextDate = new Date(targetDate);
      nextDate.setDate(nextDate.getDate() + 1);
      where.createdAt = {
        gte: targetDate,
        lt: nextDate,
      };
    }

    const slots = await prisma.pickupSlot.findMany({
      where,
      orderBy: { startTime: 'asc' },
    });

    res.json({ success: true, data: slots });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /availability — Public. Return slots with available capacity calculated.
 */
slotsRouter.get('/availability', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slots = await prisma.pickupSlot.findMany({
      where: { isActive: true },
      orderBy: { startTime: 'asc' },
    });

    const slotsWithAvailability = slots.map((slot: typeof slots[number]) => ({
      ...slot,
      availableCapacity: slot.capacity - slot.reservedCount,
      isFull: slot.reservedCount >= slot.capacity,
    }));

    res.json({ success: true, data: slotsWithAvailability });
  } catch (error) {
    next(error);
  }
});

/**
 * POST / — Protected + ADMIN only. Create a new pickup slot.
 */
slotsRouter.post('/', authenticateToken, requireRole('ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { startTime, endTime, displayLabel, capacity, isActive } = req.body;

    if (!startTime || !endTime || !displayLabel) {
      return res.status(400).json({ success: false, error: 'startTime, endTime, and displayLabel are required' });
    }

    const slot = await prisma.pickupSlot.create({
      data: {
        startTime,
        endTime,
        displayLabel,
        capacity: capacity || 30,
        isActive: isActive !== undefined ? isActive : true,
      },
    });

    res.status(201).json({ success: true, data: slot });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /:id — Protected + ADMIN only. Update slot capacity or toggle isActive.
 */
slotsRouter.patch('/:id', authenticateToken, requireRole('ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { capacity, isActive } = req.body;

    const existing = await prisma.pickupSlot.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Slot not found' });
    }

    const data: any = {};
    if (capacity !== undefined) data.capacity = capacity;
    if (isActive !== undefined) data.isActive = isActive;

    const slot = await prisma.pickupSlot.update({
      where: { id },
      data,
    });

    res.json({ success: true, data: slot });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /:id — Protected + ADMIN only. Delete a pickup slot.
 */
slotsRouter.delete('/:id', authenticateToken, requireRole('ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const existing = await prisma.pickupSlot.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Slot not found' });
    }

    await prisma.pickupSlot.delete({ where: { id } });

    res.json({ success: true, message: 'Slot deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export { slotsRouter };
