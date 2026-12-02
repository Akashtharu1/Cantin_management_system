/**
 * @module invoiceService
 * @description Generates a structured {@link Invoice} for a completed order,
 * including CGST / SGST breakdown (5 % total) and FSSAI license details.
 */

import type { Order, Invoice } from '../../types/index.js';

/**
 * FSSAI license number for the BMSIT campus canteen.
 * Displayed on every invoice as required by food-safety regulations.
 */
const FSSAI_LICENSE = 'FSSAI-KA-11526789012';

/** CGST rate (Central GST) — 2.5 % */
const CGST_RATE = 0.025;

/** SGST rate (State GST — Karnataka) — 2.5 % */
const SGST_RATE = 0.025;

/**
 * Builds a fully-populated {@link Invoice} object for the given order.
 *
 * The GST is calculated on the order's `subtotal`:
 * - **CGST** = subtotal × 2.5 %
 * - **SGST** = subtotal × 2.5 %
 * - **Total tax** = CGST + SGST = 5 %
 *
 * @param order - A complete {@link Order} record (must include items,
 *                totals, payment info, and pickup slot label).
 * @returns A new {@link Invoice} with all computed fields.
 *
 * @example
 * ```ts
 * const invoice = generateInvoice(order);
 * console.log(invoice.gstBreakdown); // { cgst: 2.75, sgst: 2.75 }
 * ```
 */
export const generateInvoice = (order: Order): Invoice => {
  const cgst = Number((order.subtotal * CGST_RATE).toFixed(2));
  const sgst = Number((order.subtotal * SGST_RATE).toFixed(2));

  return {
    orderId: order.id,
    tokenNumber: order.tokenNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    items: order.items,
    subtotal: order.subtotal,
    tax: order.tax,
    gstBreakdown: { cgst, sgst },
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentMethod,
    transactionId: order.transactionId ?? '',
    fssaiLicense: FSSAI_LICENSE,
    issuedAt: new Date().toISOString(),
    pickupSlot: order.pickupSlotLabel,
  };
};
