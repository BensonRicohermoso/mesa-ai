import assert from "node:assert/strict";
import test from "node:test";
import { MANUAL_ORDER_KEY_PREFIX, validateManualOrder } from "../src/modules/payments/payments.validators.js";

const ADOBO = "3f1c2b9a-1d2e-4c3b-8a9f-0e1d2c3b4a59";
const RICE = "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d";

function body(overrides = {}) {
  return {
    tableCode: " T01 ",
    idempotencyKey: "a1b2c3",
    items: [{ menuItemId: ADOBO, quantity: 2 }],
    ...overrides,
  };
}

function assertValidation(fn, field) {
  assert.throws(fn, (error) => {
    assert.equal(error.statusCode, 400);
    assert.equal(error.code, "VALIDATION_ERROR");
    if (field) assert.equal(error.details?.field, field);
    return true;
  });
}

test("manual orders get a cashier-only idempotency key and a trimmed table code", () => {
  const result = validateManualOrder(body());
  assert.equal(result.tableCode, "T01");
  assert.equal(result.idempotencyKey, `${MANUAL_ORDER_KEY_PREFIX}a1b2c3`);
  assert.deepEqual(result.items, [{ menuItemId: ADOBO, quantity: 2, notes: null }]);
});

test("manual orders merge repeated items and keep notes, like QR orders", () => {
  const result = validateManualOrder(body({
    customerNotes: "  Takeout  ",
    items: [
      { menuItemId: ADOBO, quantity: 1, notes: "No onions" },
      { menuItemId: RICE, quantity: 3 },
      { menuItemId: ADOBO, quantity: 2 },
    ],
  }));
  assert.equal(result.customerNotes, "Takeout");
  assert.deepEqual(result.items, [
    { menuItemId: ADOBO, quantity: 3, notes: "No onions" },
    { menuItemId: RICE, quantity: 3, notes: null },
  ]);
});

test("manual orders reject a missing table, empty cart, bad quantities and long keys", () => {
  assertValidation(() => validateManualOrder(body({ tableCode: "" })), "tableCode");
  assertValidation(() => validateManualOrder(body({ items: [] })), "items");
  assertValidation(() => validateManualOrder(body({ items: [{ menuItemId: ADOBO, quantity: 0 }] })), "quantity");
  assertValidation(() => validateManualOrder(body({ items: [{ menuItemId: "adobo", quantity: 1 }] })), "menuItemId");
  assertValidation(() => validateManualOrder(body({ idempotencyKey: "x".repeat(101) })), "idempotencyKey");
  assertValidation(() => validateManualOrder(null));
});

test("manual orders never accept a client price", () => {
  const result = validateManualOrder(body({ items: [{ menuItemId: ADOBO, quantity: 1, unitPrice: 1 }], total: 1 }));
  assert.equal("total" in result, false);
  assert.equal("unitPrice" in result.items[0], false);
});
