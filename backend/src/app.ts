// Puts the pieces together. "now" is passed in so tests can control time.
import express from "express";
import { authRoutes, requireAuth } from "./auth.ts";
import { callRoutes } from "./calls.ts";
import type { Store } from "./store.ts";
import { walletRoutes } from "./wallet.ts";

export function createApp(store: Store, now: () => number = Date.now) {
  const app = express();
  app.use(express.json());

  app.use("/auth", authRoutes(store, now));
  app.use("/wallet", requireAuth(store), walletRoutes());
  app.use("/calls", requireAuth(store), callRoutes(store, now));

  return app;
}
