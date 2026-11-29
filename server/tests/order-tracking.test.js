import test from "node:test";
import assert from "node:assert/strict";
import { trackingTopicFor } from "../src/modules/orders/orders.service.js";

// Postgres builds the same topic in orders_broadcast_tracking_change:
// 'order-tracking:' || encode(digest(tracking_token::text, 'sha256'), 'hex')
test("tracking topic is the sha256 of the lowercase tracking token", () => {
  const expected = "order-tracking:666ff6ccaa5b3c07feaa3a95d3a4bd2c46ac9e9abdb09ca9133528d3dc1e8952";
  assert.equal(trackingTopicFor("11111111-2222-3333-4444-555555555555"), expected);
  assert.equal(trackingTopicFor("11111111-2222-3333-4444-555555555555".toUpperCase()), expected);
});

test("tracking topic never contains the raw token", () => {
  const token = "11111111-2222-3333-4444-555555555555";
  assert.ok(!trackingTopicFor(token).includes(token));
});
