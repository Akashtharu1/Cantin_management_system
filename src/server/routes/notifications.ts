import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { notificationService } from '../services/notificationService.js';

const notificationsRouter = Router();

/**
 * POST /subscribe — Protected. Store push subscription for user.
 */
notificationsRouter.post('/subscribe', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const subscription = req.body;

    if (!subscription || !subscription.endpoint || !subscription.keys) {
      return res.status(400).json({ success: false, error: 'Invalid push subscription object' });
    }

    await notificationService.subscribe(userId, subscription);

    res.json({ success: true, message: 'Push subscription registered successfully' });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /unsubscribe — Protected. Remove push subscription for user.
 */
notificationsRouter.delete('/unsubscribe', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;

    await notificationService.unsubscribe(userId);

    res.json({ success: true, message: 'Push subscription removed' });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /vapid-key — Public. Return VAPID public key for client-side push subscription.
 */
notificationsRouter.get('/vapid-key', (req: Request, res: Response) => {
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || '';
  res.json({ success: true, data: { publicKey: vapidPublicKey } });
});

export { notificationsRouter };
