import { supabase } from "../../config/supabase.js";
import { createAuthError } from "../../lib/errors.js";
import { STAFF_ORDER_COLUMNS, formatStaffOrder } from "../../lib/staff-orders.js";

// Paid orders the kitchen is still working on, oldest confirmation first.
export async function listKitchenOrders() {
  const { data, error } = await supabase
    .from("orders")
    .select(STAFF_ORDER_COLUMNS)
    .eq("payment_status", "paid")
    .in("order_status", ["confirmed", "preparing", "ready"])
    .order("confirmed_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  return (data || []).map(formatStaffOrder);
}

export async function transitionOrder(orderRef, status, staffId) {
  const { error } = await supabase.rpc("transition_order_status", { p_order_ref: orderRef, p_to_status: status, p_changed_by: staffId });
  if (!error) return { ok: true, orderRef, orderStatus: status };
  const code = String(error.message || "").match(/(ORDER_NOT_FOUND|INVALID_STATUS_TRANSITION|UNPAID_ORDER)/)?.[1];
  if (code) throw createAuthError(code === "ORDER_NOT_FOUND" ? 404 : 409, code, "The requested order status transition is not allowed.");
  throw error;
}
