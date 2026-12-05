// Starting point: run with "npm run dev".
import { createApp } from "./app.ts";
import { createStore } from "./store.ts";

const PORT = Number(process.env.PORT ?? 3000);

createApp(createStore()).listen(PORT, () => {
  console.log(`Pulse backend running on http://localhost:${PORT}`);
});
