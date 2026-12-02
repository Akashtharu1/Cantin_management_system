/**
 * @module validation
 * @description Zod-based request-body validation middleware and schemas for
 * every API endpoint in the BMSIT Canteen Pre-Order System.
 */

import type { Request, Response, NextFunction } from 'express';
import { z, type ZodSchema } from 'zod';

// ═══════════════════════════════════════════════════════════════════════════
// Generic validation middleware factory
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Returns Express middleware that validates `req.body` against the supplied
 * Zod schema.  On success the parsed (and potentially transformed) body
 * replaces `req.body`; on failure a `400` response with detailed field-level
 * errors is returned.
 *
 * @param schema - Any Zod schema (object, union, etc.).
 *
 * @example
 * ```ts
 * router.post('/auth/login', validate(loginSchema), loginHandler);
 * ```
 */
export const validate = <T>(schema: ZodSchema<T>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const fieldErrors = result.error.errors.map((err: { path: (string | number)[]; message: string }) => ({
        field: err.path.join('.'),
        message: err.message,
      }));

      res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: fieldErrors,
      });
      return;
    }

    // Replace body with the validated & coerced version
    req.body = result.data;
    next();
  };
};

// ═══════════════════════════════════════════════════════════════════════════
// Enum values (mirroring types/index.ts)
// ═══════════════════════════════════════════════════════════════════════════

const userRoleEnum = z.enum(['STUDENT', 'FACULTY', 'KITCHEN', 'ADMIN']);

const foodCategoryEnum = z.enum([
  'Breakfast',
  'Lunch',
  'Snacks',
  'Beverages',
  'Specials',
]);

const foodTypeEnum = z.enum(['VEG', 'NON_VEG']);

const mealWindowEnum = z.enum(['BREAKFAST', 'LUNCH', 'EVENING', 'ALL_DAY']);

const allergenTagEnum = z.enum([
  'NUTS',
  'DAIRY',
  'GLUTEN',
  'EGGS',
  'SOY',
  'VEGAN',
  'JAIN',
]);

const orderStatusEnum = z.enum([
  'RECEIVED',
  'PREPARING',
  'READY',
  'DELIVERED',
  'CANCELLED',
]);

// ═══════════════════════════════════════════════════════════════════════════
// Auth schemas
// ═══════════════════════════════════════════════════════════════════════════

/** Schema for `POST /auth/login` */
export const loginSchema = z.object({
  email: z.string().email('A valid email address is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

/** Schema for `POST /auth/register` */
export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('A valid email address is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: userRoleEnum.optional(),
  department: z.string().optional(),
  phoneNumber: z.string().optional(),
});

// ═══════════════════════════════════════════════════════════════════════════
// Menu schemas
// ═══════════════════════════════════════════════════════════════════════════

/** Customization sub-object used inside menu item schemas. */
const menuCustomizationSchema = z.object({
  label: z.string().min(1, 'Customization label is required'),
  priceAddon: z.number().min(0, 'Price add-on must be non-negative'),
});

/** Schema for `POST /menu` */
export const createMenuItemSchema = z.object({
  name: z.string().min(1, 'Item name is required'),
  description: z.string().min(1, 'Description is required'),
  price: z.number().positive('Price must be a positive number'),
  imageUrl: z.string().url('A valid image URL is required'),
  category: foodCategoryEnum,
  foodType: foodTypeEnum,
  preparationTime: z
    .number()
    .int()
    .positive('Preparation time must be a positive integer (minutes)'),
  stockQuantity: z
    .number()
    .int()
    .nonnegative('Stock quantity must be a non-negative integer'),
  isAvailable: z.boolean(),
  mealWindow: mealWindowEnum.optional(),
  allergens: z.array(allergenTagEnum).optional(),
  customizations: z.array(menuCustomizationSchema).optional(),
});

/** Schema for `PATCH /menu/:id` — every field is optional. */
export const updateMenuItemSchema = createMenuItemSchema.partial();

// ═══════════════════════════════════════════════════════════════════════════
// Order schemas
// ═══════════════════════════════════════════════════════════════════════════

/** Schema for `POST /orders` */
export const createOrderSchema = z.object({
  pickupSlotId: z.string().min(1, 'Pickup slot ID is required'),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1, 'Menu item ID is required'),
        quantity: z
          .number()
          .int()
          .positive('Quantity must be a positive integer'),
        customizations: z
          .array(
            z.object({
              label: z.string(),
              priceAddon: z.number(),
            }),
          )
          .optional(),
      }),
    )
    .min(1, 'Order must contain at least one item'),
  customerNotes: z.string().optional(),
  paymentMethod: z.string().optional(),
});

/** Schema for `PATCH /orders/:id/status` */
export const updateOrderStatusSchema = z.object({
  status: orderStatusEnum,
});

/** Schema for `POST /orders/:id/cancel` */
export const cancelOrderSchema = z.object({
  reason: z.string().min(3, 'Cancellation reason must be at least 3 characters'),
});

// ═══════════════════════════════════════════════════════════════════════════
// Payment schemas
// ═══════════════════════════════════════════════════════════════════════════

/** Schema for `POST /payments` */
export const createPaymentSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  amount: z.number().positive('Payment amount must be a positive number'),
  paymentGateway: z.enum(['UPI_QR', 'RAZORPAY_SANDBOX', 'CAMPUS_WALLET']).optional(),
});

/** Schema for `POST /payments/verify` */
export const verifyPaymentSchema = z.object({
  transactionId: z.string().min(1, 'Transaction ID is required'),
  paymentReference: z.string().optional(),
});

// ═══════════════════════════════════════════════════════════════════════════
// Pickup OTP verification schema
// ═══════════════════════════════════════════════════════════════════════════

/** Schema for `POST /orders/verify-pickup` */
export const verifyPickupOTPSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  otp: z.string().length(4, 'OTP must be exactly 4 digits'),
});
