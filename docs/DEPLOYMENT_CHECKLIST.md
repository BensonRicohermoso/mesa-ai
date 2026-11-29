# Deployment checklist

Hosting is Render (API and client). See [DEPLOYMENT_RENDER.md](DEPLOYMENT_RENDER.md) for the setup steps and `render.yaml`.

## Before release

- [ ] Apply Supabase migrations in numeric order, including `20261124100000_staff_pin.sql`, `20261125100000_fix_drinks_category_and_order_check.sql`, and `20261126120000_security_and_order_workflow.sql`.
- [ ] Apply `20261127100000_inventory_advisor_foundation.sql` and `20261127110000_inventory_recipe_replacement.sql` before enabling Owner Planning.
- [ ] Follow the configuration and release gate in `docs/INVENTORY_ADVISOR_RELEASE.md`; keep Planning owner/admin-only until recipes and counts are complete.
- [ ] Confirm every public URL uses HTTPS. Camera/QR features require it outside localhost.
- [ ] Set `NODE_ENV=production` and an exact HTTPS `CLIENT_URL`; verify the browser Origin is accepted by CORS.
- [ ] Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or legacy service-role key) only in the server host’s secret store. Never expose either to Vite.
- [ ] Set `ORDER_EXPIRY_MINUTES`; set `ERROR_MONITOR_WEBHOOK_URL` if a central alerting service is used.
- [ ] Apply `20261129100000_cashier_kitchen_realtime.sql` before using the cashier POS and kitchen display. It replaces `confirm_order_payment`, so deploy the matching server at the same time.
- [ ] Apply `20261129120000_customer_order_tracking_broadcast.sql` and keep Realtime "Allow public access" on, so customer phones get live status (they fall back to polling otherwise).
- [ ] Apply `20261130100000_menu_images_bucket.sql` and `20261130110000_staff_photos.sql` before uploading menu or staff photos (uploads return 503 until then).
- [ ] Apply `20261201100000_revoke_public_execute_on_definer_functions.sql`, then run `supabase/checks/migration_status.sql`; every row must be `true`.
- [ ] Create staff accounts per environment and give each a PIN. Never commit passwords or PINs; the repository is public.
- [ ] Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`) for the client so the cashier and kitchen screens get live updates. Only the public key goes to Vite. Without them the screens fall back to refreshing every 10 seconds.
- [ ] Start the API once with the production environment: startup must reject missing secrets and a non-HTTPS production client origin.

## Data protection and recovery

- [ ] Enable automated Supabase backups/PITR for the production project and record the retention window and restore owner.
- [ ] Run and document one restore rehearsal into a non-production project before demo day.
- [ ] Confirm the server log shows no `expiry_job_failed` events. The API expires unpaid orders every minute itself; the free Render API sleeps, so also apply `20261202100000_schedule_expire_unpaid_orders.sql`, which runs the function every minute with Supabase Cron.

## Verify and monitor

- [ ] Check `GET /api/health` through the deployed HTTPS URL from an external monitor.
- [ ] Alert on failed health checks, 5xx log events, database availability, and elevated rate-limit responses.
- [ ] Confirm structured request logs and error events arrive in the chosen log/monitoring sink; never log Authorization, PINs, or request bodies.
- [ ] Smoke-test customer ordering, tracking token enforcement, payment confirmation, and kitchen transitions with a non-production order.
