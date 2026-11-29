import {
  createOrder,
  getActiveTable,
  getCustomerMenu,
  getOrderByReference,
} from "./orders.service.js";
import { cancelUnpaidOrder } from "../../lib/order-cancel.js";
import { normalizeCancelReason } from "../../lib/order-rules.js";

const TRACKING_TOKEN_PATTERN = /^[0-9a-f-]{36}$/i;

// Read the customer's tracking token. Writes accept it only from the header so
// it never lands in a URL log; reads also accept ?token= for shared links.
function readTrackingToken(req, { allowQuery = true } = {}) {
  const trackingToken = req.get("x-order-tracking-token") || (allowQuery ? req.query.token : undefined);
  if (typeof trackingToken !== "string" || !TRACKING_TOKEN_PATTERN.test(trackingToken)) {
    const error = new Error("A valid order tracking token is required.");
    error.statusCode = 403;
    error.code = "ORDER_TRACKING_FORBIDDEN";
    throw error;
  }
  return trackingToken;
}

// Return a customer-safe table label or a not-found response.
export async function getTable(req, res, next) {
  try {
    const table = await getActiveTable(req.params.tableCode);
    if (!table) {
      const error = new Error("Table not found or inactive.");
      error.statusCode = 404;
      error.code = "TABLE_NOT_FOUND";
      throw error;
    }
    res.json({ tableCode: table.table_code, label: table.label });
  } catch (error) {
    next(error);
  }
}

// Return active categories and their customer-visible menu items.
export async function getMenu(_req, res, next) {
  try {
    res.json({ categories: await getCustomerMenu() });
  } catch (error) {
    next(error);
  }
}

// Validate and create an order, or repeat an idempotent submission.
export async function postOrder(req, res, next) {
  try {
    const result = await createOrder(req.validatedOrder);
    res.status(result.isNew ? 201 : 200).json(result.order);
  } catch (error) {
    next(error);
  }
}

// Return one order by its human-readable order reference.
export async function getOrder(req, res, next) {
  try {
    const trackingToken = readTrackingToken(req);
    const order = await getOrderByReference(req.params.orderRef, trackingToken);
    if (!order) {
      const error = new Error("Order not found.");
      error.statusCode = 404;
      error.code = "ORDER_NOT_FOUND";
      throw error;
    }
    res.json(order);
  } catch (error) {
    next(error);
  }
}

// Let the customer who placed an order cancel it before paying. Only the
// phone holding the tracking token can do this; the token travels in a header.
export async function postCancelOrder(req, res, next) {
  try {
    const trackingToken = readTrackingToken(req, { allowQuery: false });
    const reason = normalizeCancelReason(req.body?.reason);
    res.json(await cancelUnpaidOrder({ orderRef: req.params.orderRef, reason, trackingToken }));
  } catch (error) {
    next(error);
  }
}
