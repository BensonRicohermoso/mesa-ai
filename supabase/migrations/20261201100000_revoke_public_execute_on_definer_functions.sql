/*
migration: 20261201100000_revoke_public_execute_on_definer_functions.sql
purpose: Stop anon and authenticated callers from running SECURITY DEFINER
         functions directly through the Supabase REST API.
         Earlier migrations only ran `REVOKE ... FROM PUBLIC`. Supabase also
         grants EXECUTE on new public-schema functions to anon and
         authenticated by name (default privileges), so those grants can
         survive. With them, anyone holding the publishable key could call
         /rest/v1/rpc/set_staff_pin and set any staff member's PIN.
         Only the Express API (service_role) calls these functions.
         Trigger functions are included for hygiene; triggers still fire.
author: Claude (audit thread)
created date: 2026-12-01
depends on: 20261129120000_customer_order_tracking_broadcast.sql
affected objects: functions set_staff_pin, verify_staff_pin,
  replace_menu_item_recipe, snapshot_paid_order_recipe_consumption
check: run Appendix A query 1 of the 2026-11-29 audit before and after;
  anon_can_execute and authenticated_can_execute must be false afterwards.
*/

REVOKE ALL ON FUNCTION public.set_staff_pin(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_staff_pin(uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.verify_staff_pin(text, uuid, inet) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_staff_pin(text, uuid, inet) TO service_role;

REVOKE ALL ON FUNCTION public.replace_menu_item_recipe(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_menu_item_recipe(uuid, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.snapshot_paid_order_recipe_consumption() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- DOWN (manual rollback)
-- Restoring the anon/authenticated grants reopens the hole above; only do it
-- to debug, and revoke again afterwards.
-- GRANT EXECUTE ON FUNCTION public.set_staff_pin(uuid, text) TO anon, authenticated;
-- GRANT EXECUTE ON FUNCTION public.verify_staff_pin(text, uuid, inet) TO anon, authenticated;
-- GRANT EXECUTE ON FUNCTION public.replace_menu_item_recipe(uuid, jsonb) TO anon, authenticated;
-- GRANT EXECUTE ON FUNCTION public.snapshot_paid_order_recipe_consumption() TO anon, authenticated;
