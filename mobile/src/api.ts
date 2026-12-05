// Everything the app says to the server goes through this file.
import Constants from "expo-constants";

// The server runs on the same laptop as Expo, so reuse the laptop's address.
// To use another server, set EXPO_PUBLIC_API_URL.
const laptopAddress = Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost";
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? `http://${laptopAddress}:3000`;

export type CallState = {
  call: {
    id: string;
    listener: { id: string; name: string };
    status: "active" | "ended";
    end_reason: "caller_hung_up" | "balance_exhausted" | "connection_lost" | null;
    elapsed_seconds: number;
    charged: number;
  };
  balance: number;
  heartbeat_interval_seconds: number;
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
  }
}

const MESSAGES: Record<string, string> = {
  invalid_phone: "Enter the phone number with country code, like +910000000001.",
  wrong_code: "That code is not correct.",
  otp_expired_or_missing: "The code expired. Request a new one.",
  insufficient_balance: "Not enough balance. Top up first.",
  already_in_a_call: "You are already in a call.",
  not_logged_in: "Please log in again.",
  network: "Cannot reach the server. Check that it is running and you are on the same Wi-Fi.",
};

export function errorMessage(error: unknown) {
  const code = error instanceof Error ? error.message : "";
  return MESSAGES[code] ?? "Something went wrong. Please try again.";
}

async function request<T>(method: string, path: string, token?: string, body?: object): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(API_URL + path, {
      method,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    if (!response.ok) throw new ApiError(response.status, data.error);
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, "network");
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  requestOtp: (phone: string) =>
    request<{ dev_code?: string }>("POST", "/auth/otp/request", undefined, { phone }),
  verifyOtp: (phone: string, code: string) =>
    request<{ token: string }>("POST", "/auth/otp/verify", undefined, { phone, code }),
  wallet: (token: string) => request<{ balance: number }>("GET", "/wallet", token),
  topUp: (token: string, amount: number) =>
    request<{ balance: number }>("POST", "/wallet/topups", token, { amount }),
  startCall: (token: string, listenerId: string) =>
    request<CallState>("POST", "/calls", token, { listener_id: listenerId }),
  getCall: (token: string, id: string) => request<CallState>("GET", `/calls/${id}`, token),
  heartbeat: (token: string, id: string) =>
    request<CallState>("POST", `/calls/${id}/heartbeat`, token),
  endCall: (token: string, id: string) => request<CallState>("POST", `/calls/${id}/end`, token),
};
