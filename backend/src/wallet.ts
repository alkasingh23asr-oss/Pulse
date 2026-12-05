// Wallet: see the balance and add (mock) money.
import { Router } from "express";
import type { User } from "./store.ts";

const MAX_TOPUP = 10_000;

export function walletRoutes() {
  const router = Router();

  router.get("/", (_req, res) => {
    const user: User = res.locals.user;
    res.json({ balance: user.balance, currency: "INR" });
  });

  // Mock top-up: no real payment, the money is simply added.
  router.post("/topups", (req, res) => {
    const user: User = res.locals.user;
    const amount = req.body?.amount;

    if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_TOPUP) {
      res.status(400).json({ error: "invalid_amount" });
      return;
    }

    user.balance += amount;
    res.status(201).json({ balance: user.balance, currency: "INR" });
  });

  return router;
}
