/*
migration: 20261201110000_cancel_unpaid_orders.sql
purpose: Let a cashier, or the customer who placed it, cancel an order that has
  not been paid yet.
  - cancel_unpaid_order() moves a pending, unpaid order to cancelled, records
    who cancelled it and why, and writes the status history row.
  - Staff calls pass p_cancelled_by (the staff profile id). Customer calls pass
    p_tracking_token instead, and only the phone that holds that token can
    cancel; a wrong token looks exactly like a missing order.
  - Paid orders cannot be cancelled here. Refunds are out of scope for v1.
  - Overdue orders are expired first, so an order past its deadline reports
    CANCEL_NOT_ALLOWED (it is already expired) instead of being cancelled.
depends on: 20261201100000_revoke_public_execute_on_definer_functions.sql
affected tables: orders (cancelled_at, cancel_reason, new cancelled_by column), order_status_history
notes: The orders_broadcast_tracking_change trigger already pushes the new
  status to the customer's phone and the staff screens.
*/

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS cancelled_by uuid REFERENCES public.staff_profiles(id);

COMMENT ON COLUMN public.orders.cancelled_by IS 'Staff profile that cancelled the order; null when the customer cancelled it.';
COMMENT ON COLUMN public.orders.cancel_reason IS 'Short reason recorded when the order was cancelled.';

CREATE OR REPLACE FUNCTION public.cancel_unpaid_order(
  p_order_ref text,
  p_reason text DEFAULT NULL,
  p_cancelled_by uuid DEFAULT NULL,
  p_tracking_token uuid DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_now timestamptz := CURRENT_TIMESTAMP;
  v_reason text := NULLIF(left(trim(coalesce(p_reason, '')), 200), '');
BEGIN
  IF p_cancelled_by IS NULL AND p_tracking_token IS NULL THEN
    RAISE EXCEPTION 'CANCEL_ACTOR_REQUIRED';
  END IF;

  PERFORM public.expire_unpaid_orders();

  SELECT * INTO v_order FROM public.orders WHERE order_ref = p_order_ref FOR UPDATE;
  IF NOT FOUND OR (p_cancelled_by IS NULL AND v_order.tracking_token <> p_tracking_token) THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;
  IF v_order.order_status <> 'pending' OR v_order.payment_status <> 'unpaid' THEN
    RAISE EXCEPTION 'CANCEL_NOT_ALLOWED';
  END IF;

  IF v_reason IS NULL THEN
    v_reason := CASE WHEN p_cancelled_by IS NULL THEN 'Cancelled by customer' ELSE 'Cancelled by cashier' END;
  END IF;

  UPDATE public.orders
  SET order_status = 'cancelled', cancelled_at = v_now, cancel_reason = v_reason, cancelled_by = p_cancelled_by
  WHERE id = v_order.id;

  INSERT INTO public.order_status_history(order_id, from_status, to_status, changed_by, note)
  VALUES (v_order.id, 'pending', 'cancelled', p_cancelled_by, v_reason);

  RETURN jsonb_build_object(
    'orderRef', v_order.order_ref,
    'orderStatus', 'cancelled',
    'paymentStatus', v_order.payment_status,
    'cancelledAt', v_now,
    'cancelReason', v_reason,
    'cancelledBy', CASE WHEN p_cancelled_by IS NULL THEN 'customer' ELSE 'staff' END
  );
END;
$$;

-- Only the Express service role may cancel orders.
REVOKE ALL ON FUNCTION public.cancel_unpaid_order(text, text, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_unpaid_order(text, text, uuid, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';

-- DOWN (manual rollback)
-- DROP FUNCTION IF EXISTS public.cancel_unpaid_order(text, text, uuid, uuid);
-- ALTER TABLE public.orders DROP COLUMN IF EXISTS cancelled_by;
