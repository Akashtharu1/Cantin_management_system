import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { validate } from '../middleware/validation.js';
import { createMenuItemSchema, updateMenuItemSchema } from '../middleware/validation.js';
import { isItemAvailableNow } from '../services/menuScheduler.js';
import { broadcast } from './events.js';

// Extend Express Request to include multer's file property
interface MulterRequest extends Request {
  file?: {
    fieldname: string;
    originalname: string;
    encoding: string;
    mimetype: string;
    size: number;
    destination: string;
    filename: string;
    path: string;
    buffer: Buffer;
  };
}

const menuRouter = Router();

// --- Multer configuration for menu image uploads ---
const storage = multer.diskStorage({
  destination: (_req: Request, _file: { originalname: string; mimetype: string }, cb: (error: Error | null, destination: string) => void) => {
    cb(null, path.join(process.cwd(), 'public/uploads/menu'));
  },
  filename: (_req: Request, file: { originalname: string }, cb: (error: Error | null, filename: string) => void) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `menu-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (_req: Request, file: { originalname: string; mimetype: string }, cb: (error: Error | null, acceptFile?: boolean) => void) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const extValid = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimeValid = allowed.test(file.mimetype);
    if (extValid && mimeValid) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (jpeg, jpg, png, gif, webp) are allowed'));
    }
  },
});

/**
 * GET / — Public. Return all menu items with optional filters.
 * Query params: category, foodType, mealWindow, search
 */
menuRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { category, foodType, mealWindow, search } = req.query;

    const where: any = {};

    if (category && typeof category === 'string') {
      where.category = category;
    }
    if (foodType && typeof foodType === 'string') {
      where.foodType = foodType;
    }
    if (search && typeof search === 'string') {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    let menuItems = await prisma.menuItem.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    // Filter by meal window availability if requested
    if (mealWindow && typeof mealWindow === 'string') {
      menuItems = menuItems.filter((item: typeof menuItems[number]) => isItemAvailableNow(item));
    }

    res.json({ success: true, data: menuItems });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /:id — Public. Return single menu item by ID.
 */
menuRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const menuItem = await prisma.menuItem.findUnique({ where: { id } });
    if (!menuItem) {
      return res.status(404).json({ success: false, error: 'Menu item not found' });
    }

    res.json({ success: true, data: menuItem });
  } catch (error) {
    next(error);
  }
});

/**
 * POST / — Protected + ADMIN only. Create a new menu item.
 */
menuRouter.post(
  '/',
  authenticateToken,
  requireRole('ADMIN'),
  validate(createMenuItemSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const menuItem = await prisma.menuItem.create({ data: req.body });

      broadcast('menu:updated', menuItem);

      res.status(201).json({ success: true, data: menuItem });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /:id — Protected + ADMIN only. Update a menu item.
 */
menuRouter.put(
  '/:id',
  authenticateToken,
  requireRole('ADMIN'),
  validate(updateMenuItemSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const existing = await prisma.menuItem.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Menu item not found' });
      }

      const menuItem = await prisma.menuItem.update({
        where: { id },
        data: req.body,
      });

      broadcast('menu:updated', menuItem);

      res.json({ success: true, data: menuItem });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /:id — Protected + ADMIN only. Delete a menu item.
 */
menuRouter.delete(
  '/:id',
  authenticateToken,
  requireRole('ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const existing = await prisma.menuItem.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Menu item not found' });
      }

      await prisma.menuItem.delete({ where: { id } });

      broadcast('menu:updated', { id, deleted: true });

      res.json({ success: true, message: 'Menu item deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /:id/availability — Protected + ADMIN/KITCHEN. Toggle isAvailable.
 */
menuRouter.patch(
  '/:id/availability',
  authenticateToken,
  requireRole('ADMIN', 'KITCHEN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const existing = await prisma.menuItem.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Menu item not found' });
      }

      const menuItem = await prisma.menuItem.update({
        where: { id },
        data: { isAvailable: !existing.isAvailable },
      });

      broadcast('menu:updated', menuItem);

      res.json({ success: true, data: menuItem });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /:id/upload-image — Protected + ADMIN. Upload menu item image via multer.
 */
menuRouter.post(
  '/:id/upload-image',
  authenticateToken,
  requireRole('ADMIN'),
  upload.single('image'),
  async (req: MulterRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const existing = await prisma.menuItem.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Menu item not found' });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, error: 'No image file provided' });
      }

      const imageUrl = `/uploads/menu/${req.file.filename}`;

      const menuItem = await prisma.menuItem.update({
        where: { id },
        data: { imageUrl },
      });

      broadcast('menu:updated', menuItem);

      res.json({ success: true, data: menuItem });
    } catch (error) {
      next(error);
    }
  }
);

export { menuRouter };
