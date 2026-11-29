import assert from "node:assert/strict";
import test from "node:test";
import { extractOrderRef, formatPaymentResult, formatStaffOrder, parseScannedAt } from "../src/lib/staff-orders.js";

test("order references are pulled from raw QR text, URLs and typed input", () => {
  assert.equal(extractOrderRef("ORD-20261129-0007"), "ORD-20261129-0007");
  assert.equal(extractOrderRef("  ord-20261129-0007\n"), "ORD-20261129-0007");
  assert.equal(extractOrderRef("https://mesa.example/order/ORD-20261129-0012?token=abc"), "ORD-20261129-0012");
  assert.equal(extractOrderRef("T01"), null);
  assert.equal(extractOrderRef(42), null);
});

test("scan timestamps must be valid ISO strings", () => {
  assert.equal(parseScannedAt("2026-11-29T10:00:00.000Z"), "2026-11-29T10:00:00.000Z");
  assert.equal(parseScannedAt("yesterday"), null);
  assert.equal(parseScannedAt(undefined), null);
});

test("staff order shape keeps items and table but drops costs", () => {
  const order = formatStaffOrder({
    order_ref: "ORD-20261129-0001", order_status: "confirmed", payment_status: "paid", subtotal: "300.00", total: "300.00",
    customer_notes: "No onions", dining_tables: { table_code: "T01", label: "Table 1" },
    order_items: [{ item_name: "Adobo", quantity: 2, unit_price: "150.00", line_total: "300.00", notes: null, unit_cost: "60.00" }],
  });
  assert.equal(order.total, 300);
  assert.deepEqual(order.table, { code: "T01", label: "Table 1" });
  assert.equal(order.items[0].unitPrice, 150);
  assert.equal("unitCost" in order.items[0], false);
});

test("payment summary converts numeric fields", () => {
  const result = formatPaymentResult({ orderRef: "ORD-20261129-0001", method: "cash", amount: "300.00", amountTendered: "500", changeGiven: "200.00", handlingSeconds: 41 });
  assert.equal(result.changeGiven, 200);
  assert.equal(result.handlingSeconds, 41);
  assert.equal(formatPaymentResult({ method: "gcash", amount: 300, amountTendered: null, changeGiven: null }).changeGiven, null);
});
