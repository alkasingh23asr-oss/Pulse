// Tests use a fake clock, so a 5 minute call runs instantly.
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { createApp } from "../src/app.ts";
import { settleAllCalls } from "../src/billing.ts";
import { createStore } from "../src/store.ts";

const PHONE = "+910000000001";

// Starts a fresh server, logs in the seeded caller and tops up the wallet.
async function setup(t: TestContext, topup: number) {
  let time = 1_000_000;
  const store = createStore();
  const server = createApp(store, () => time).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;

  let token = "";
  async function api(method: string, path: string, body?: unknown) {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: (await res.json()) as any };
  }

  const otp = await api("POST", "/auth/otp/request", { phone: PHONE });
  const login = await api("POST", "/auth/otp/verify", { phone: PHONE, code: otp.body.dev_code });
  token = login.body.token;
  await api("POST", "/wallet/topups", { amount: topup });

  return {
    api,
    start: () => api("POST", "/calls", { listener_id: "asha" }),
    heartbeat: (id: string) => api("POST", `/calls/${id}/heartbeat`),
    end: (id: string) => api("POST", `/calls/${id}/end`),
    balance: async () => (await api("GET", "/wallet")).body.balance,
    // Moves the fake clock forward.
    wait: (seconds: number) => {
      time += seconds * 1000;
      settleAllCalls(store, time);
    },
  };
}

test("two heartbeats in the same minute charge only once", async (t) => {
  const s = await setup(t, 5);
  const id = (await s.start()).body.call.id;

  s.wait(15);
  await s.heartbeat(id);
  const second = await s.heartbeat(id); // double heartbeat

  assert.equal(second.body.call.charged, 1);
  assert.equal(second.body.balance, 4);
});

test("call auto-ends at zero balance with no extra debit", async (t) => {
  const s = await setup(t, 2);
  const id = (await s.start()).body.call.id;

  let last;
  for (let i = 0; i < 8; i++) {
    s.wait(15); // 8 x 15 = 120 seconds
    last = await s.heartbeat(id);
  }

  assert.equal(last!.body.call.status, "ended");
  assert.equal(last!.body.call.end_reason, "balance_exhausted");
  assert.equal(last!.body.call.elapsed_seconds, 120);

  s.wait(300);
  await s.heartbeat(id);
  const ended = await s.end(id);
  assert.equal(ended.body.call.charged, 2);
  assert.equal(ended.body.balance, 0);
});

test("a 60 second call costs 1 and a 61 second call costs 2", async (t) => {
  for (const [seconds, cost] of [[60, 1], [61, 2]]) {
    const s = await setup(t, 5);
    const id = (await s.start()).body.call.id;
    s.wait(30);
    await s.heartbeat(id);
    s.wait(seconds - 30);
    const ended = await s.end(id);
    assert.equal(ended.body.call.charged, cost, `${seconds} seconds`);
    assert.equal(ended.body.balance, 5 - cost);
  }
});

test("double tap on start creates one call and one charge", async (t) => {
  const s = await setup(t, 5);
  const [a, b] = await Promise.all([s.start(), s.start()]);

  assert.equal(a.body.call.id, b.body.call.id);
  assert.equal(await s.balance(), 4);
});

test("a call cannot start with zero balance", async (t) => {
  const s = await setup(t, 1);
  const id = (await s.start()).body.call.id;
  await s.end(id);

  const again = await s.start();
  assert.equal(again.status, 402);
});

test("a call ends if heartbeats stop, and silent time is not charged", async (t) => {
  const s = await setup(t, 5);
  const id = (await s.start()).body.call.id;

  s.wait(600); // the app disappears
  const result = await s.api("GET", `/calls/${id}`);

  assert.equal(result.body.call.end_reason, "connection_lost");
  assert.equal(result.body.balance, 4);
});
test("no charge for a minute that starts after the last heartbeat", async (t) => {
  const s = await setup(t, 5);
  const id = (await s.start()).body.call.id;
  for (const seconds of [15, 15, 15, 10]) {
    s.wait(seconds);
    await s.heartbeat(id); // last heartbeat at 55s
  }
  for (let i = 0; i < 60; i++) s.wait(1); // app is gone, server keeps checking

  const result = await s.api("GET", `/calls/${id}`);
  assert.equal(result.body.call.end_reason, "connection_lost");
  assert.equal(result.body.call.charged, 1);
  assert.equal(result.body.balance, 4);
});