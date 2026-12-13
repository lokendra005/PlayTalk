import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { drain, drainInbox, checkStripe } =
  await import("../lib/server/billing");
await checkStripe();
let running = true;
process.on("SIGINT", () => {
  running = false;
});
process.on("SIGTERM", () => {
  running = false;
});
while (running) {
  try {
    await drainInbox();
    await drain();
  } catch (e) {
    console.error(
      "Billing worker retrying after",
      e instanceof Error ? e.name : "UnknownError",
    );
  }
  await new Promise((r) => setTimeout(r, 1000));
}
