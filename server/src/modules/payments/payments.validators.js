import { validateCreateOrder } from "../orders/orders.validators.js";

// Prefix that keeps counter-entered orders in their own idempotency namespace,
// so a cashier key can never match (and return) an order placed from a phone.
export const MANUAL_ORDER_KEY_PREFIX = "pos:";

// Validate an order the cashier types in for a walk-in customer who did not
// use the table QR. It follows the same rules as a customer order (table code,
// 1-30 lines, 1-20 per item, notes limits); prices still come from the server.
export function validateManualOrder(body) {
  const validated = validateCreateOrder(body);
  return { ...validated, idempotencyKey: `${MANUAL_ORDER_KEY_PREFIX}${validated.idempotencyKey}` };
}
