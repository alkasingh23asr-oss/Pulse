// Starting point: run with "npm run dev".
import { createApp } from "./app.ts";
import { settleAllCalls } from "./billing.ts";
import { createStore } from "./store.ts";

const PORT = Number(process.env.PORT ?? 3000);
const store = createStore();

// Every second, update all calls so they end on time.
setInterval(() => settleAllCalls(store, Date.now()), 1000);

createApp(store).listen(PORT, () => {
  console.log(`Pulse backend running on http://localhost:${PORT}`);
});
