import { supabase } from "../config/supabase.js";
import { createAuthError } from "./errors.js";

// Cancel a pending, unpaid order through the cancel_unpaid_order RPC.
// Staff pass staffId; customers pass the order's trackingToken instead.
export async function cancelUnpaidOrder({ orderRef, reason = null, staffId = null, trackingToken = null }, client = supabase) {
  const { data, error } = await client.rpc("cancel_unpaid_order", {
    p_order_ref: orderRef,
    p_reason: reason,
    p_cancelled_by: staffId,
    p_tracking_token: trackingToken,
  });
  if (error) throw mapCancelError(error);
  return {
    ok: true,
    orderRef: data?.orderRef ?? orderRef,
    orderStatus: "cancelled",
    paymentStatus: data?.paymentStatus ?? "unpaid",
    cancelledAt: data?.cancelledAt ?? null,
    cancelReason: data?.cancelReason ?? reason,
  };
}

export function mapCancelError(error) {
  const code = String(error?.message || "").match(/(ORDER_NOT_FOUND|CANCEL_NOT_ALLOWED)/)?.[1];
  if (code === "ORDER_NOT_FOUND") return createAuthError(404, code, "No order matches that reference.");
  if (code === "CANCEL_NOT_ALLOWED") return createAuthError(409, code, "Only an unpaid order that is still waiting for payment can be cancelled.");
  return error;
}
