// Expire unpaid orders on a timer, so an order is released at its deadline
// even when no cashier screen is open. The rule itself lives in the
// expire_unpaid_orders() Postgres function; this only calls it.
import { supabase } from "../config/supabase.js";

export const EXPIRY_JOB_INTERVAL_MS = 60 * 1000;

export async function runExpiryOnce(client = supabase) {
  const { data, error } = await client.rpc("expire_unpaid_orders");
  if (error) throw error;
  return Number(data) || 0;
}

export function startExpiryJob({ client = supabase, intervalMs = EXPIRY_JOB_INTERVAL_MS, log = console } = {}) {
  let running = false;
  async function tick() {
    if (running) return; // never overlap a slow run
    running = true;
    try {
      const expired = await runExpiryOnce(client);
      if (expired > 0) log.info(JSON.stringify({ level: "info", event: "orders_expired", count: expired }));
    } catch (error) {
      log.error(JSON.stringify({ level: "error", event: "expiry_job_failed", message: error?.message }));
    } finally {
      running = false;
    }
  }
  tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return { stop: () => clearInterval(timer), tick };
}
