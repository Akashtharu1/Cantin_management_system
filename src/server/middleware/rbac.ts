/**
 * @module rbac
 * @description Role-Based Access Control (RBAC) middleware for the BMSIT
 * Canteen Pre-Order System.  Guards routes so that only users whose JWT-decoded
 * `role` appears in the allowed list may proceed.
 */

import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../../types/index.js';

/**
 * Middleware factory that restricts access to users whose role is included
 * in the supplied allow-list.
 *
 * Must be placed **after** `authenticateToken` in the middleware chain so
 * that `req.user` is populated.
 *
 * @param roles - One or more `UserRole` values that are permitted.
 * @returns Express middleware that either calls `next()` or responds with 403.
 *
 * @example
 * ```ts
 * // Only ADMIN and KITCHEN staff may update order status
 * router.patch(
 *   '/orders/:id/status',
 *   authenticateToken,
 *   requireRole('ADMIN', 'KITCHEN'),
 *   updateOrderStatusHandler,
 * );
 * ```
 */
export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    // If authenticateToken didn't run or the token was invalid, req.user will
    // be undefined — treat that as an authentication failure, not authorisation.
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required. Please log in first.',
      });
      return;
    }

    if (!roles.includes(req.user.role as UserRole)) {
      res.status(403).json({
        success: false,
        error: `Access denied. This action requires one of the following roles: ${roles.join(', ')}.`,
      });
      return;
    }

    next();
  };
};
