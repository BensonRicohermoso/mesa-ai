/*
migration: 20261202100000_schedule_expire_unpaid_orders.sql
purpose: Run expire_unpaid_orders() every minute from Supabase Cron (pg_cron).
         The Express API runs the same function on a 60-second timer, but the
         API is hosted on Render's free plan, which sleeps after 15 idle
         minutes. While it sleeps, unpaid orders would stay pending past their
         deadline. Running the function from both places is safe: its UPDATE
         only matches orders that are still pending and unpaid, so an order
         another run has already expired is skipped, and no duplicate history
         rows are written.
author: Claude (deployment setup)
created date: 2026-12-02
depends on: 20261126120000_security_and_order_workflow.sql (defines the function)
affected objects: extension pg_cron, cron job 'expire-unpaid-orders'
check: select jobname, schedule, active from cron.job
         where jobname = 'expire-unpaid-orders';   -- one active row
       select status, start_time from cron.job_run_details
         where jobid = (select jobid from cron.job where jobname = 'expire-unpaid-orders')
         order by start_time desc limit 5;          -- status 'succeeded'
*/

-- On Supabase this matches Dashboard > Integrations > Cron > Enable.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

-- Safe to re-run: a job with this name is removed before it is scheduled again.
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'expire-unpaid-orders';

SELECT cron.schedule(
  'expire-unpaid-orders',
  '* * * * *',
  $$SELECT public.expire_unpaid_orders();$$
);

-- DOWN (manual rollback)
-- SELECT cron.unschedule('expire-unpaid-orders');
-- Leave the pg_cron extension in place; other jobs may use it.
