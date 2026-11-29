// Shared helpers for the cashier and kitchen staff views of an order.

export const ORDER_REF_PATTERN = /ORD-\d{8}-\d{4}/i;

// Pull an order reference out of a scanned QR payload, a URL, or typed text.
export function extractOrderRef(value) {
  if (typeof value !== "string") return null;
  const match = value.trim().match(ORDER_REF_PATTERN);
  return match ? match[0].toUpperCase() : null;
}

// Accept an ISO timestamp from the cashier terminal; anything else is ignored.
export function parseScannedAt(value) {
  if (typeof value !== "string" || value.length > 40) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toNumber(value) {
  return value === null || value === undefined ? null : Number(value);
}

// Columns staff screens need; costs, idempotency keys and tracking tokens are left out.
export const STAFF_ORDER_COLUMNS =
  "order_ref,order_status,payment_status,subtotal,total,customer_notes,expires_at,created_at,confirmed_at,preparing_at,ready_at,completed_at,cancelled_at,cancel_reason,dining_tables(table_code,label),order_items(item_name,quantity,unit_price,line_total,notes)";

export function formatStaffOrder(row) {
  const table = row.dining_tables || {};
  return {
    orderRef: row.order_ref,
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    subtotal: toNumber(row.subtotal) ?? 0,
    total: toNumber(row.total) ?? 0,
    customerNotes: row.customer_notes ?? null,
    expiresAt: row.expires_at ?? null,
    createdAt: row.created_at ?? null,
    confirmedAt: row.confirmed_at ?? null,
    preparingAt: row.preparing_at ?? null,
    readyAt: row.ready_at ?? null,
    completedAt: row.completed_at ?? null,
    cancelledAt: row.cancelled_at ?? null,
    cancelReason: row.cancel_reason ?? null,
    table: { code: table.table_code ?? null, label: table.label ?? null },
    items: (row.order_items || []).map((item) => ({
      name: item.item_name,
      quantity: item.quantity,
      unitPrice: toNumber(item.unit_price) ?? 0,
      lineTotal: toNumber(item.line_total) ?? 0,
      notes: item.notes ?? null,
    })),
  };
}

// Format the jsonb summary returned by confirm_order_payment.
export function formatPaymentResult(data) {
  if (!data || typeof data !== "object") return { ok: true };
  return {
    ok: true,
    orderRef: data.orderRef,
    method: data.method,
    amount: toNumber(data.amount),
    amountTendered: toNumber(data.amountTendered),
    changeGiven: toNumber(data.changeGiven),
    handlingSeconds: data.handlingSeconds ?? null,
    confirmedAt: data.confirmedAt ?? null,
  };
}
