/*
check: migration_status.sql
purpose: Read-only check of which migrations after 20261122100600 are applied.
         Paste into the Supabase SQL Editor and run. It changes nothing.
         Each row looks for an object that only exists once that migration ran.
*/

SELECT migration, applied
FROM (
  VALUES
    (1, '20261124100000_staff_pin',
      EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'tracking_token')),
    (2, '20261125100000_fix_drinks_category_and_order_check',
      EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = 'create_order'
                AND pg_get_functiondef(p.oid) LIKE '%inactive category%')),
    (3, '20261126120000_security_and_order_workflow',
      to_regclass('public.staff_pin_audit_events') IS NOT NULL
      AND EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'confirm_order_payment')),
    (4, '20261127100000_inventory_advisor_foundation',
      to_regclass('public.suppliers') IS NOT NULL
      AND to_regclass('public.planning_events') IS NOT NULL),
    (5, '20261127110000_inventory_recipe_replacement',
      EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'replace_menu_item_recipe')),
    (6, '20261127120000_inventory_consumption_snapshots',
      to_regclass('public.order_item_ingredient_consumptions') IS NOT NULL),
    (7, '20261128100000_fix_staff_pin_regex',
      EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = 'verify_staff_pin'
                AND array_to_string(p.proconfig, ',') LIKE '%extensions%'))
) AS checks(sort_order, migration, applied)
ORDER BY sort_order;
