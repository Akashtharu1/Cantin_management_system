/**
 * @module otpService
 * @description Pickup-counter OTP generation and verification for the BMSIT
 * Canteen Pre-Order System.  The 4-digit OTP is shown to the student in-app
 * and verified by kitchen / counter staff at pickup.
 */

import crypto from 'node:crypto';

/**
 * Generates a cryptographically random 4-digit OTP string (0000 – 9999).
 *
 * @returns A zero-padded 4-character numeric string.
 *
 * @example
 * ```ts
 * const otp = generatePickupOTP(); // e.g. "0742"
 * ```
 */
export const generatePickupOTP = (): string => {
  // Generate a random integer in [0, 9999] using crypto for unpredictability
  const randomBytes = crypto.randomBytes(2);
  const num = randomBytes.readUInt16BE(0) % 10000;
  return num.toString().padStart(4, '0');
};

/**
 * Verifies a provided OTP against the stored value using constant-time
 * comparison to prevent timing-based side-channel attacks.
 *
 * @param stored   - The OTP that was generated and persisted with the order.
 * @param provided - The OTP entered by the counter / kitchen staff.
 * @returns `true` when both strings match, `false` otherwise.
 *
 * @example
 * ```ts
 * const isValid = verifyPickupOTP(order.pickupOTP!, inputOTP);
 * ```
 */
export const verifyPickupOTP = (stored: string, provided: string): boolean => {
  if (stored.length !== provided.length) {
    return false;
  }

  const storedBuf = Buffer.from(stored, 'utf-8');
  const providedBuf = Buffer.from(provided, 'utf-8');

  return crypto.timingSafeEqual(storedBuf, providedBuf);
};
