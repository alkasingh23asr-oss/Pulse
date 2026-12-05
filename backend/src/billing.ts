// All money rules live in this file.
//
// Rules:
//  - Rs 1 per STARTED minute. The first minute is charged when the call connects.
//  - 60 seconds = 1 minute, 61 seconds = 2 minutes.
//  - Charges depend only on the server clock, never on how many heartbeats arrive.
//  - The call ends when the paid time is used up and the balance is 0.
//  - If the app stops sending heartbeats, the call ends and the silent time is free.
import type { Call, EndReason, Store, User } from "./store.ts";

export const RATE_PER_MINUTE = 1;
export const MINUTE_MS = 60_000;
export const HEARTBEAT_INTERVAL_MS = 15_000;
export const HEARTBEAT_TIMEOUT_MS = 45_000; // 3 missed heartbeats

function endCall(call: Call, reason: EndReason, endedAt: number) {
  call.status = "ended";
  call.endReason = reason;
  call.endedAt = endedAt;
}

// Brings a call up to date: charges any newly started minutes and ends it if needed.
// Safe to run many times: a minute that is already charged is never charged again.
export function settle(call: Call, user: User, now: number) {
  if (call.status === "ended") return;

  const connectionLost = now - call.lastSeenAt > HEARTBEAT_TIMEOUT_MS;
  const billableUntil = connectionLost ? call.lastSeenAt : now;

  const minutesStarted = Math.max(1, Math.ceil((billableUntil - call.startedAt) / MINUTE_MS));
  const paidUntil = () => call.startedAt + call.minutesCharged * MINUTE_MS;

  while (call.minutesCharged < minutesStarted) {
    if (user.balance < RATE_PER_MINUTE) {
      endCall(call, "balance_exhausted", paidUntil());
      return;
    }
    user.balance -= RATE_PER_MINUTE;
    call.minutesCharged += 1;
  }

  if (user.balance < RATE_PER_MINUTE && billableUntil >= paidUntil()) {
    endCall(call, "balance_exhausted", paidUntil());
    return;
  }

  if (connectionLost) {
    // Refund minutes that started after the last heartbeat.
    const extra = call.minutesCharged - minutesStarted;
    if (extra > 0) {
      user.balance += extra * RATE_PER_MINUTE;
      call.minutesCharged -= extra;
    }
    endCall(call, "connection_lost", call.lastSeenAt);
  }
}

export function hangUp(call: Call, user: User, now: number) {
  settle(call, user, now);
  if (call.status === "active") endCall(call, "caller_hung_up", now);
}

// Run regularly so calls end even if the app sends nothing at all.
export function settleAllCalls(store: Store, now: number) {
  for (const call of store.calls.values()) {
    const user = store.users.get(call.userId);
    if (user) settle(call, user, now);
  }
}
