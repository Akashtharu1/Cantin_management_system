/**
 * @module errorHandler
 * @description Global Express error-handling middleware for the BMSIT Canteen
 * Pre-Order System.  Catches errors thrown or passed via `next(err)` from any
 * route handler, normalises them into a consistent JSON envelope, and handles
 * known error classes (Prisma, Zod, JWT) with user-friendly messages.
 */

import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import jwt from 'jsonwebtoken';

/**
 * Structured error response returned by every error path.
 */
interface ErrorResponseBody {
  success: false;
  error: string;
  details?: unknown;
  timestamp: string;
}

/**
 * Express error middleware — must be registered **after** all route handlers.
 *
 * @example
 * ```ts
 * import { errorHandler } from './middleware/errorHandler.js';
 * app.use(errorHandler);
 * ```
 */
export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const timestamp = new Date().toISOString();

  // ── Log ──────────────────────────────────────────────────────────────
  console.error(`[${timestamp}] Unhandled error:`, err);
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        const target = (err.meta?.target as string[])?.join(', ') ?? 'field';
        res.status(409).json({
          success: false,
          error: `A record with that ${target} already exists.`,
          timestamp,
        } satisfies ErrorResponseBody);
        return;
      }

      case 'P2025': {
        res.status(404).json({
          success: false,
          error: 'The requested record was not found.',
          timestamp,
        } satisfies ErrorResponseBody);
        return;
      }

      case 'P2003': {
        res.status(400).json({
          success: false,
          error: 'Invalid reference — the related record does not exist.',
          timestamp,
        } satisfies ErrorResponseBody);
        return;
      }

      default: {
        res.status(400).json({
          success: false,
          error: `Database error (${err.code}): ${err.message}`,
          timestamp,
        } satisfies ErrorResponseBody);
        return;
      }
    }
  }

  // ── Prisma validation errors ─────────────────────────────────────────
  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({
      success: false,
      error: 'Invalid data supplied to the database query.',
      timestamp,
    } satisfies ErrorResponseBody);
    return;
  }

  // ── Zod validation errors ────────────────────────────────────────────
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));

    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details,
      timestamp,
    } satisfies ErrorResponseBody);
    return;
  }

  // ── JWT errors ───────────────────────────────────────────────────────
  if (err instanceof jwt.TokenExpiredError) {
    res.status(401).json({
      success: false,
      error: 'Token has expired. Please log in again.',
      timestamp,
    } satisfies ErrorResponseBody);
    return;
  }

  if (err instanceof jwt.JsonWebTokenError) {
    res.status(401).json({
      success: false,
      error: 'Invalid token. Please log in again.',
      timestamp,
    } satisfies ErrorResponseBody);
    return;
  }

  // ── Generic Error instances ──────────────────────────────────────────
  if (err instanceof Error) {
    const statusCode =
      'statusCode' in err && typeof (err as any).statusCode === 'number'
        ? (err as any).statusCode
        : 500;

    res.status(statusCode).json({
      success: false,
      error: err.message || 'Internal server error',
      timestamp,
    } satisfies ErrorResponseBody);
    return;
  }

  // ── Fallback ─────────────────────────────────────────────────────────
  res.status(500).json({
    success: false,
    error: 'An unexpected error occurred.',
    timestamp,
  } satisfies ErrorResponseBody);
};
