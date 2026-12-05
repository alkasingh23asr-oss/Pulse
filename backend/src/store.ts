// In-memory "database". Everything resets when the server restarts.

export type User = {
  id: string;
  phone: string;
  balance: number; // whole rupees, never fractions
};

export type Listener = {
  id: string;
  name: string;
};

export type Otp = {
  code: string;
  expiresAt: number; // time in milliseconds
  attemptsLeft: number;
};

export type EndReason = "caller_hung_up" | "balance_exhausted" | "connection_lost";

export type Call = {
  id: string;
  userId: string;
  listenerId: string;
  status: "active" | "ended";
  startedAt: number;
  lastSeenAt: number; // last time the app sent a heartbeat
  minutesCharged: number;
  endedAt?: number;
  endReason?: EndReason;
};

export function createStore() {
  const caller: User = { id: "user-1", phone: "+910000000001", balance: 0 };
  const asha: Listener = { id: "asha", name: "Asha" };

  return {
    users: new Map<string, User>([[caller.id, caller]]),
    listeners: new Map<string, Listener>([[asha.id, asha]]),
    calls: new Map<string, Call>(),
    otps: new Map<string, Otp>(), // phone -> OTP
    sessions: new Map<string, string>(), // token -> user id
  };
}

export type Store = ReturnType<typeof createStore>;
