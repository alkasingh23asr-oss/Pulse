// Login with phone number + OTP. No real SMS is sent.
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import type { Store, User } from "./store.ts";

const OTP_LIFETIME_MS = 2 * 60 * 1000; // 2 minutes
const OTP_MAX_ATTEMPTS = 5;
const PHONE_PATTERN = /^\+\d{10,15}$/;

export function authRoutes(store: Store, now: () => number) {
  const router = Router();

  // Step 1: the app asks for a code.
  router.post("/otp/request", (req, res) => {
    const phone = req.body?.phone;
    if (typeof phone !== "string" || !PHONE_PATTERN.test(phone)) {
      res.status(400).json({ error: "invalid_phone" });
      return;
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    store.otps.set(phone, {
      code,
      expiresAt: now() + OTP_LIFETIME_MS,
      attemptsLeft: OTP_MAX_ATTEMPTS,
    });

    console.log(`[mock SMS] OTP for ${phone} is ${code}`);

    // dev_code exists only so we can test without SMS. Hidden in production.
    const isProduction = process.env.NODE_ENV === "production";
    res.json({ sent: true, ...(isProduction ? {} : { dev_code: code }) });
  });

  // Step 2: the app sends the code back and receives a login token.
  router.post("/otp/verify", (req, res) => {
    const { phone, code } = req.body ?? {};
    const otp = typeof phone === "string" ? store.otps.get(phone) : undefined;

    if (!otp || now() > otp.expiresAt || otp.attemptsLeft <= 0) {
      res.status(401).json({ error: "otp_expired_or_missing" });
      return;
    }
    if (otp.code !== code) {
      otp.attemptsLeft -= 1;
      res.status(401).json({ error: "wrong_code" });
      return;
    }

    store.otps.delete(phone); // a code works only once

    let user = [...store.users.values()].find((u) => u.phone === phone);
    if (!user) {
      user = { id: randomUUID(), phone, balance: 0 };
      store.users.set(user.id, user);
    }

    const token = randomBytes(32).toString("hex");
    store.sessions.set(token, user.id);
    res.json({ token, user: { id: user.id, phone: user.phone } });
  });

  return router;
}

// Guard for private routes: checks the "Authorization: Bearer <token>" header.
export function requireAuth(store: Store) {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    const userId = token ? store.sessions.get(token) : undefined;
    const user = userId ? store.users.get(userId) : undefined;

    if (!user) {
      res.status(401).json({ error: "not_logged_in" });
      return;
    }
    res.locals.user = user satisfies User;
    next();
  };
}
