import {
  confirmPayment,
  createManualOrder,
  getManualOrderOptions,
  getOrderForCashier,
  listPendingPayments,
} from "./payments.service.js";
import { validateManualOrder } from "./payments.validators.js";
import { invalidatePlanningCache } from "../ai/planning.service.js";
import { extractOrderRef, parseScannedAt } from "../../lib/staff-orders.js";
import { cancelUnpaidOrder } from "../../lib/order-cancel.js";
import { normalizeCancelReason } from "../../lib/order-rules.js";

function validationError(message) {
  const error = new Error(message); error.statusCode = 400; error.code = "VALIDATION_ERROR"; return error;
}

export async function getPendingPayments(_req, res, next) {
  try { res.json({ orders: await listPendingPayments() }); } catch (error) { next(error); }
}

export async function getCashierOrder(req, res, next) {
  try {
    const orderRef = extractOrderRef(req.params.orderRef);
    if (!orderRef) throw validationError("That is not a valid order reference.");
    res.json({ order: await getOrderForCashier(orderRef), scannedAt: new Date().toISOString() });
  } catch (error) { next(error); }
}

// Tables and menu for the counter's manual order form.
export async function getManualOptions(_req, res, next) {
  try { res.json(await getManualOrderOptions()); } catch (error) { next(error); }
}

// Enter an order for a customer who did not order from the table QR. The order
// is created unpaid; the cashier then takes payment with POST /api/payments.
export async function postManualOrder(req, res, next) {
  try {
    const { isNew, order } = await createManualOrder(validateManualOrder(req.body));
    res.status(isNew ? 201 : 200).json({ order, scannedAt: new Date().toISOString() });
  } catch (error) { next(error); }
}

export async function postPayment(req, res, next) {
  try {
    const { orderRef: rawRef, method, amountTendered, referenceNumber, scannedAt } = req.body || {};
    const orderRef = extractOrderRef(rawRef);
    if (!orderRef || !["cash", "gcash"].includes(method)) throw validationError("orderRef and a supported payment method are required.");
    const tendered = method === "cash" ? Number(amountTendered) : null;
    if (method === "cash" && (!Number.isFinite(tendered) || tendered < 0 || tendered > 1000000)) throw validationError("Enter the cash amount received.");
    if (method === "gcash" && (typeof referenceNumber !== "string" || !/^[A-Za-z0-9-]{4,40}$/.test(referenceNumber.trim()))) throw validationError("Enter the GCash reference number.");
    const result = await confirmPayment({
      orderRef, method, amountTendered: tendered,
      referenceNumber: method === "gcash" ? referenceNumber.trim() : null,
      staffId: req.auth.staff.id, scannedAt: parseScannedAt(scannedAt),
    });
    invalidatePlanningCache();
    res.status(201).json(result);
  } catch (error) { next(error); }
}

// Cancel an order that is still waiting at the counter (wrong order, customer left).
export async function postCancelOrder(req, res, next) {
  try {
    const orderRef = extractOrderRef(req.params.orderRef);
    if (!orderRef) throw validationError("That is not a valid order reference.");
    const reason = normalizeCancelReason(req.body?.reason);
    res.json(await cancelUnpaidOrder({ orderRef, reason, staffId: req.auth.staff.id }));
  } catch (error) { next(error); }
}
