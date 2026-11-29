import test from "node:test";
import assert from "node:assert/strict";
import { runExpiryOnce, startExpiryJob } from "../src/jobs/expire-unpaid-orders.job.js";

const quietLog = { info() {}, error() {} };

test("expiry job calls expire_unpaid_orders and returns the count", async () => {
  const calls = [];
  const client = { rpc: async (name) => { calls.push(name); return { data: 3, error: null }; } };
  assert.equal(await runExpiryOnce(client), 3);
  assert.deepEqual(calls, ["expire_unpaid_orders"]);
});

test("expiry job surfaces RPC errors from a single run", async () => {
  const client = { rpc: async () => ({ data: null, error: new Error("boom") }) };
  await assert.rejects(() => runExpiryOnce(client), /boom/);
});

test("expiry job keeps running after a failure and never overlaps", async () => {
  let calls = 0;
  let release;
  const client = { rpc: () => { calls += 1; return new Promise((resolve) => { release = resolve; }); } };
  const job = startExpiryJob({ client, intervalMs: 60_000, log: quietLog });
  await job.tick(); // first run still in flight, so this is skipped
  assert.equal(calls, 1);
  release({ data: null, error: new Error("temporary") });
  await new Promise((resolve) => setImmediate(resolve));
  const next = job.tick();
  release({ data: 0, error: null });
  await next;
  assert.equal(calls, 2);
  job.stop();
});
