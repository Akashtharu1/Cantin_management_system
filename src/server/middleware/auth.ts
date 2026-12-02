/**
 * @module auth
 * @description JWT Authentication middleware, token generation, and password
 * hashing utilities for the BMSIT Canteen Pre-Order System.
 */

import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import type { UserRole } from '../../types/index.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** JWT secret – sourced from env or falls back to a development default. */
const JWT_SECRET: string =
  process.env.JWT_SECRET ?? 'bmsit_super_secret_jwt_key_2026';

/** Token lifetime. */
const TOKEN_EXPIRY = '24h';

/** bcrypt salt rounds. */
const SALT_ROUNDS = 10;

// ---------------------------------------------------------------------------
// Type Augmentation — extend Express Request with `user`
// ---------------------------------------------------------------------------

/**
 * Payload embedded in every verified JWT and attached to `req.user`.
 */
export interface JwtUserPayload {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
}

declare global {
  namespace Express {
    interface Request {
      /** Populated by `authenticateToken` middleware after successful JWT verification. */
      user?: JwtUserPayload;
    }
  }
}

// ---------------------------------------------------------------------------
// Middleware — authenticateToken
// ---------------------------------------------------------------------------

/**
 * Express middleware that validates a `Bearer` token from the `Authorization`
 * header.  On success the decoded payload is attached to `req.user`; on
 * failure a `401` JSON response is returned.
 *
 * @example
 * ```ts
 * router.get('/profile', authenticateToken, (req, res) => {
 *   res.json({ user: req.user });
 * });
 * ```
 */
export const authenticateToken = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Please provide a valid Bearer token.',
    });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtUserPayload;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      fullName: decoded.fullName,
    };
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        error: 'Token has expired. Please log in again.',
      });
      return;
    }
    if (err instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        error: 'Invalid token. Please log in again.',
      });
      return;
    }
    res.status(401).json({
      success: false,
      error: 'Authentication failed.',
    });
  }
};

// ---------------------------------------------------------------------------
// Helper — generateToken
// ---------------------------------------------------------------------------

/**
 * Creates a signed JWT for the given user, valid for 24 hours.
 *
 * @param user - Object containing at minimum `id`, `email`, `role`, and
 *               `fullName`.
 * @returns Signed JWT string.
 *
 * @example
 * ```ts
 * const token = generateToken({ id: 'u1', email: 'a@b.com', role: 'STUDENT', fullName: 'Aarav' });
 * ```
 */
export const generateToken = (user: {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
}): string => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    },
    JWT_SECRET,
    { expiresIn: TOKEN_EXPIRY },
  );
};

// ---------------------------------------------------------------------------
// Helper — password hashing
// ---------------------------------------------------------------------------

/**
 * Hashes a plain-text password using bcrypt with 10 salt rounds.
 *
 * @param password - The plain-text password to hash.
 * @returns A promise resolving to the bcrypt hash string.
 */
export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, SALT_ROUNDS);
};

/**
 * Compares a plain-text password against a bcrypt hash.
 *
 * @param password - The plain-text password to verify.
 * @param hash     - The stored bcrypt hash.
 * @returns A promise resolving to `true` if they match, `false` otherwise.
 */
export const comparePassword = async (
  password: string,
  hash: string,
): Promise<boolean> => {
  return bcrypt.compare(password, hash);
};
