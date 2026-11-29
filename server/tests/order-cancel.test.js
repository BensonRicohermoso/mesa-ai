import assert from "node:assert/strict";
import test from "node:test";
import { canCancelUnpaid, normalizeCancelReason } from "../src/lib/order-rules.js";
import { cancelUnpaidOrder, mapCancelError } from "../src/lib/order-cancel.js";

test("cancel: only a pending, unpaid order can be cancelled", () => {
  assert.equal(canCancelUnpaid({ orderStatus: "pending", paymentStatus: "unpaid" }), true);
  assert.equal(canCancelUnpaid({ orderStatus: "confirmed", paymentStatus: "paid" }), false);
  assert.equal(canCancelUnpaid({ orderStatus: "expired", paymentStatus: "unpaid" }), false);
  assert.equal(canCancelUnpaid({ orderStatus: "cancelled", paymentStatus: "unpaid" }), false);
});

test("cancel: reason is optional, trimmed and length-limited", () => {
  assert.equal(normalizeCancelReason(undefined), null);
  assert.equal(normalizeCancelReason("   "), null);
  assert.equal(normalizeCancelReason("  Customer left "), "Customer left");
  assert.throws(() => normalizeCancelReason("x".repeat(201)), (error) => error.statusCode === 400);
  assert.throws(() => normalizeCancelReason(42), (error) => error.code === "VALIDATION_ERROR");
});

test("cancel: staff calls pass the staff id and no tracking token", async () => {
  const calls = [];
  const client = { rpc: async (name, args) => { calls.push({ name, args }); return { data: { orderRef: "ORD-20261201-0001", cancelReason: "Wrong table", cancelledAt: "2026-12-01T01:00:00Z", paymentStatus: "unpaid" }, error: null }; } };
  const result = await cancelUnpaidOrder({ orderRef: "ORD-20261201-0001", reason: "Wrong table", staffId: "staff-1" }, client);
  assert.deepEqual(calls, [{ name: "cancel_unpaid_order", args: { p_order_ref: "ORD-20261201-0001", p_reason: "Wrong table", p_cancelled_by: "staff-1", p_tracking_token: null } }]);
  assert.equal(result.orderStatus, "cancelled");
  assert.equal(result.cancelReason, "Wrong table");
});

test("cancel: RPC errors become 404 and 409 API errors", async () => {
  const client = { rpc: async () => ({ data: null, error: { message: "CANCEL_NOT_ALLOWED" } }) };
  await assert.rejects(cancelUnpaidOrder({ orderRef: "ORD-20261201-0001", trackingToken: "t" }, client), (error) => error.statusCode === 409 && error.code === "CANCEL_NOT_ALLOWED");
  assert.equal(mapCancelError({ message: "ORDER_NOT_FOUND" }).statusCode, 404);
  const unknown = { message: "connection reset" };
  assert.equal(mapCancelError(unknown), unknown);
});
