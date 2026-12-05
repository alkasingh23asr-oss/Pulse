// Call routes: start, heartbeat, end and read a call.
import { randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import { HEARTBEAT_INTERVAL_MS, RATE_PER_MINUTE, hangUp, settle } from "./billing.ts";
import type { Call, Store, User } from "./store.ts";

export function callRoutes(store: Store, now: () => number) {
  const router = Router();

  // What the app receives about a call. The app only displays these numbers.
  function view(call: Call, user: User) {
    return {
      call: {
        id: call.id,
        listener: store.listeners.get(call.listenerId),
        status: call.status,
        end_reason: call.endReason ?? null,
        elapsed_seconds: Math.floor(((call.endedAt ?? now()) - call.startedAt) / 1000),
        charged: call.minutesCharged * RATE_PER_MINUTE,
      },
      balance: user.balance,
      heartbeat_interval_seconds: HEARTBEAT_INTERVAL_MS / 1000,
    };
  }

  // Finds a call, but only if it belongs to the logged-in user.
  function findOwnCall(id: string, res: Response) {
    const user: User = res.locals.user;
    const call = store.calls.get(id);
    if (!call || call.userId !== user.id) {
      res.status(404).json({ error: "call_not_found" });
      return undefined;
    }
    return { call, user };
  }

  router.post("/", (req, res) => {
    const user: User = res.locals.user;
    const listenerId = req.body?.listener_id;

    if (typeof listenerId !== "string" || !store.listeners.has(listenerId)) {
      res.status(404).json({ error: "listener_not_found" });
      return;
    }

    // Double-tap safety: a user can have only one active call.
    for (const existing of store.calls.values()) {
      if (existing.userId !== user.id) continue;
      settle(existing, user, now());
      if (existing.status !== "active") continue;

      if (existing.listenerId === listenerId) {
        res.status(200).json(view(existing, user)); // same call again, no new charge
      } else {
        res.status(409).json({ error: "already_in_a_call" });
      }
      return;
    }

    if (user.balance < RATE_PER_MINUTE) {
      res.status(402).json({ error: "insufficient_balance" });
      return;
    }

    const startedAt = now();
    const call: Call = {
      id: randomUUID(),
      userId: user.id,
      listenerId,
      status: "active", // the mock listener accepts immediately
      startedAt,
      lastSeenAt: startedAt,
      minutesCharged: 0,
    };
    store.calls.set(call.id, call);
    settle(call, user, startedAt); // charges the first minute

    res.status(201).json(view(call, user));
  });

  router.get("/:id", (req, res) => {
    const found = findOwnCall(String(req.params.id), res);
    if (!found) return;
    settle(found.call, found.user, now());
    res.json(view(found.call, found.user));
  });

  router.post("/:id/heartbeat", (req, res) => {
    const found = findOwnCall(String(req.params.id), res);
    if (!found) return;
    const time = now();
    settle(found.call, found.user, time);
    if (found.call.status === "active") found.call.lastSeenAt = time;
    res.json(view(found.call, found.user));
  });

  router.post("/:id/end", (req, res) => {
    const found = findOwnCall(String(req.params.id), res);
    if (!found) return;
    hangUp(found.call, found.user, now()); // ending twice is harmless
    res.json(view(found.call, found.user));
  });

  return router;
}
