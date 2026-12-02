/**
 * @module rateLimiter
 * @description Pre-configured `express-rate-limit` instances for the BMSIT
 * Canteen Pre-Order System.  Three tiers are exported to protect general API
 * routes, authentication endpoints, and order-creation respectively.
 */

import rateLimit from 'express-rate-limit';

/**
 * General API rate limiter.
 * - **Window:** 15 minutes
 * - **Max requests per IP:** 100
 *
 * @example
 * ```ts
 * app.use('/api', apiLimiter);
 * ```
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error:
      'Too many requests from this IP. Please try again after 15 minutes.',
  },
});

/**
 * Authentication endpoint rate limiter (login / register).
 * - **Window:** 15 minutes
 * - **Max requests per IP:** 10
 *
 * @example
 * ```ts
 * router.post('/login', authLimiter, validate(loginSchema), loginHandler);
 * ```
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error:
      'Too many authentication attempts from this IP. Please try again after 15 minutes.',
  },
});

/**
 * Order-creation rate limiter.
 * - **Window:** 15 minutes
 * - **Max requests per IP:** 20
 *
 * @example
 * ```ts
 * router.post('/orders', orderLimiter, authenticateToken, validate(createOrderSchema), createOrderHandler);
 * ```
 */
export const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error:
      'Too many order requests from this IP. Please try again after 15 minutes.',
  },
});
