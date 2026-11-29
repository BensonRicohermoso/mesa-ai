/*
migration: 20261129100000_cashier_kitchen_realtime.sql
purpose: Support the cashier POS and kitchen display:
  - record cashier handling time (scan to confirmation) on payments,
  - return payment details (change given) from confirm_order_payment,
  - stop anon/authenticated callers from running the payment and status RPCs directly,
  - let active staff receive Supabase Realtime change events for orders.
depends on: 20261128100000_fix_staff_pin_regex.sql
affected tables: orders (RLS policy, realtime publication), payments (via RPC)
*/

-- Replace the boolean-returning payment RPC with one that also records the scan
-- time and returns the payment summary. The old signature is dropped so
-- PostgREST never has two overloads to choose between.
DROP FUNCTION IF EXISTS public.confirm_order_payment(text, public.payment_method, numeric, text, uuid);

CREATE OR REPLACE FUNCTION public.confirm_order_payment(
  p_order_ref text,
  p_method public.payment_method,
  p_amount_tendered numeric,
  p_reference_number text,
  p_confirmed_by uuid,
  p_scanned_at timestamptz DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_now timestamptz := CURRENT_TIMESTAMP;
  v_scanned_at timestamptz;
  v_change numeric(10,2);
  v_handling integer;
BEGIN
  PERFORM public.expire_unpaid_orders();
  SELECT * INTO v_order FROM public.orders WHERE order_ref = p_order_ref FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
  IF v_order.payment_status <> 'unpaid' OR v_order.order_status <> 'pending' THEN RAISE EXCEPTION 'PAYMENT_NOT_ALLOWED'; END IF;
  IF p_method = 'cash' AND (p_amount_tendered IS NULL OR p_amount_tendered < v_order.total) THEN RAISE EXCEPTION 'INSUFFICIENT_TENDERED'; END IF;

  -- The scan time comes from the cashier terminal, so clamp it between order
  -- creation and now; a missing value records no handling time.
  IF p_scanned_at IS NOT NULL THEN
    v_scanned_at := LEAST(GREATEST(p_scanned_at, v_order.created_at), v_now);
    v_handling := GREATEST(0, floor(extract(epoch FROM (v_now - v_scanned_at))))::integer;
  END IF;
  v_change := CASE WHEN p_method = 'cash' THEN p_amount_tendered - v_order.total ELSE NULL END;

  INSERT INTO public.payments(order_id, method, amount, amount_tendered, change_given, reference_number,
    confirmed_by, scanned_at, confirmed_at, handling_seconds)
  VALUES (v_order.id, p_method, v_order.total,
    CASE WHEN p_method = 'cash' THEN p_amount_tendered ELSE NULL END,
    v_change, NULLIF(trim(p_reference_number), ''), p_confirmed_by, v_scanned_at, v_now, v_handling);

  UPDATE public.orders SET payment_status = 'paid', order_status = 'confirmed', confirmed_at = v_now WHERE id = v_order.id;
  INSERT INTO public.order_status_history(order_id, from_status, to_status, changed_by, note)
  VALUES (v_order.id, 'pending', 'confirmed', p_confirmed_by, 'Payment confirmed');

  RETURN jsonb_build_object(
    'orderRef', v_order.order_ref,
    'method', p_method,
    'amount', v_order.total,
    'amountTendered', CASE WHEN p_method = 'cash' THEN p_amount_tendered ELSE NULL END,
    'changeGiven', v_change,
    'handlingSeconds', v_handling,
    'confirmedAt', v_now
  );
END;
$$;

-- SECURITY DEFINER functions are executable by PUBLIC by default. Only the
-- Express service role may confirm payments or move orders through the kitchen.
REVOKE ALL ON FUNCTION public.confirm_order_payment(text, public.payment_method, numeric, text, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_order_payment(text, public.payment_method, numeric, text, uuid, timestamptz) TO service_role;
REVOKE ALL ON FUNCTION public.transition_order_status(text, public.order_status, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_order_status(text, public.order_status, uuid) TO service_role;
REVOKE ALL ON FUNCTION public.expire_unpaid_orders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_unpaid_orders() TO service_role;

-- Realtime: postgres_changes events respect RLS, so active floor staff need a
-- SELECT policy on orders. The client only uses events as a signal to refetch
-- from the Express API; all writes still go through the service role.
CREATE OR REPLACE FUNCTION public.is_current_user_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE id = auth.uid() AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_active_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_active_staff() TO authenticated;

GRANT SELECT ON public.orders TO authenticated;
DROP POLICY IF EXISTS orders_active_staff_select ON public.orders;
CREATE POLICY orders_active_staff_select ON public.orders
  FOR SELECT TO authenticated
  USING (public.is_current_user_active_staff());

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';

-- DOWN (manual rollback)
-- ALTER PUBLICATION supabase_realtime DROP TABLE public.orders;
-- DROP POLICY IF EXISTS orders_active_staff_select ON public.orders;
-- REVOKE SELECT ON public.orders FROM authenticated;
-- DROP FUNCTION IF EXISTS public.is_current_user_active_staff();
-- Restore confirm_order_payment from 20261126120000_security_and_order_workflow.sql.
