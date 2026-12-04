import { validateCreateOrder } from "../orders/orders.validators.js";

// Prefix that keeps counter-entered orders in their own idempotency namespace,
// so a cashier key can never match (and return) an order placed from a phone.
export const MANUAL_ORDER_KEY_PREFIX = "pos:";
const MAX_IDEMPOTENCY_KEY_LENGTH = 100;

// Validate an order the cashier types in for a walk-in customer who did not
// use the table QR. It follows the same rules as a customer order (table code,
// 1-30 lines, 1-20 per item, notes limits); prices still come from the server.
export function validateManualOrder(body) {
  const validated = validateCreateOrder(body);
  if (validated.idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    const error = new Error(`idempotencyKey cannot be longer than ${MAX_IDEMPOTENCY_KEY_LENGTH} characters.`);
    error.statusCode = 400;
    error.code = "VALIDATION_ERROR";
    error.details = { field: "idempotencyKey" };
    throw error;
  }
  return { ...validated, idempotencyKey: `${MANUAL_ORDER_KEY_PREFIX}${validated.idempotencyKey}` };
}
