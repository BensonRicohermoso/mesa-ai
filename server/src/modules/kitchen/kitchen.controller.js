import { listKitchenOrders, transitionOrder } from "./kitchen.service.js";
import { extractOrderRef } from "../../lib/staff-orders.js";

export async function getKitchenOrders(_req, res, next) {
  try { res.json({ orders: await listKitchenOrders() }); } catch (error) { next(error); }
}

export async function patchKitchenStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    const orderRef = extractOrderRef(req.params.orderRef);
    if (!orderRef || !["preparing", "ready", "completed"].includes(status)) { const error = new Error("Invalid kitchen status."); error.statusCode = 400; error.code = "VALIDATION_ERROR"; throw error; }
    res.json(await transitionOrder(orderRef, status, req.auth.staff.id));
  } catch (error) { next(error); }
}
