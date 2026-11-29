/*
check: migration_status.sql
purpose: Read-only check of which migrations after 20261122100600 are applied
         (20261124100000 through 20261201110000).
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
                AND array_to_string(p.proconfig, ',') LIKE '%extensions%')),
    (8, '20261129100000_cashier_kitchen_realtime',
      EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = 'confirm_order_payment'
                AND pg_get_function_identity_arguments(p.oid) LIKE '%p_scanned_at%')),
    (9, '20261129120000_customer_order_tracking_broadcast',
      EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'orders_broadcast_tracking_change')),
    (10, '20261130100000_menu_images_bucket',
      EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'menu-images')),
    (11, '20261130110000_staff_photos',
      EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'staff_profiles' AND column_name = 'photo_url')),
    (12, '20261201100000_revoke_public_execute_on_definer_functions',
      NOT has_function_privilege('anon', 'public.set_staff_pin(uuid, text)', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'public.set_staff_pin(uuid, text)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.verify_staff_pin(text, uuid, inet)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.replace_menu_item_recipe(uuid, jsonb)', 'EXECUTE')),
    (13, '20261201110000_cancel_unpaid_orders',
      to_regprocedure('public.cancel_unpaid_order(text, text, uuid, uuid)') IS NOT NULL)
) AS checks(sort_order, migration, applied)
ORDER BY sort_order;
