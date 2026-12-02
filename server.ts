import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import 'dotenv/config';

// Route modules (Prisma-backed)
import { authRouter } from './src/server/routes/auth.js';
import { menuRouter } from './src/server/routes/menu.js';
import { ordersRouter } from './src/server/routes/orders.js';
import { slotsRouter } from './src/server/routes/slots.js';
import { paymentsRouter } from './src/server/routes/payments.js';
import { adminRouter } from './src/server/routes/admin.js';
import { eventsRouter } from './src/server/routes/events.js';
import { notificationsRouter } from './src/server/routes/notifications.js';

// Middleware
import { apiLimiter, authLimiter, orderLimiter } from './src/server/middleware/rateLimiter.js';
import { errorHandler } from './src/server/middleware/errorHandler.js';

// Prisma DB (ensure connection on startup)
import { prisma } from './src/server/db.js';

// Token reset cron
import { redisService } from './src/server/services/redisService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || '3000', 10);
  const isDev = process.env.NODE_ENV !== 'production';

  // ── Security & parsing middleware ──────────────────────────────────────
  app.use(
    helmet({
      // Allow inline scripts/styles for Vite HMR in dev; tighten in prod
      contentSecurityPolicy: isDev ? false : undefined,
    }),
  );

  app.use(
    cors({
      origin: process.env.APP_URL || '*',
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded images
  app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

  // ── Health check (no rate limit, no auth) ─────────────────────────────
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'BMSIT Canteen Engine',
      uptime: process.uptime(),
      database: 'prisma',
    });
  });

  // ── API Rate limiting ──────────────────────────────────────────────────
  app.use('/api', apiLimiter);

  // ── API Routes ─────────────────────────────────────────────────────────
  // Auth — stricter rate limit on login/register
  app.use('/api/auth', authLimiter, authRouter);

  // SSE events stream (no auth required — clients subscribe anonymously)
  app.use('/api/events', eventsRouter);

  // Menu — public reads, admin writes
  app.use('/api/menu', menuRouter);

  // Pickup slots — public reads, admin writes
  app.use('/api/slots', slotsRouter);

  // Orders — authenticated; order creation gets its own rate limit
  app.use('/api/orders', orderLimiter, ordersRouter);

  // Payments
  app.use('/api/payments', paymentsRouter);

  // Admin dashboard & inventory
  app.use('/api/admin', adminRouter);

  // Push notifications
  app.use('/api/notifications', notificationsRouter);

  // ── Global error handler ───────────────────────────────────────────────
  app.use(errorHandler);

  // ── Frontend (Vite dev or production static) ───────────────────────────
  if (isDev) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  // ── Daily token counter reset at midnight ─────────────────────────────
  scheduleMidnightReset();

  // ── Start listening ────────────────────────────────────────────────────
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🍽️  BMSIT Canteen Pre-Order System`);
    console.log(`   Server  → http://0.0.0.0:${PORT}`);
    console.log(`   Mode    → ${isDev ? 'development' : 'production'}`);
    console.log(`   DB      → Prisma / PostgreSQL\n`);
  });
}

/**
 * Schedules a midnight reset of the daily token counter.
 * Calculates ms until next midnight and sets a recurring 24-hour interval.
 */
function scheduleMidnightReset() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0); // next midnight
  const msUntilMidnight = midnight.getTime() - now.getTime();

  setTimeout(async () => {
    await redisService.resetDailyTokens();
    console.log('[cron] Daily token counter reset at midnight.');

    // Reset every 24 hours from now on
    setInterval(async () => {
      await redisService.resetDailyTokens();
      console.log('[cron] Daily token counter reset.');
    }, 24 * 60 * 60 * 1000);
  }, msUntilMidnight);

  console.log(
    `[cron] Token counter reset scheduled — ${Math.round(msUntilMidnight / 60000)} minutes until midnight.`,
  );
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
