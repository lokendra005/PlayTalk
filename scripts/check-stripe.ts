import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { checkStripe } = await import("../lib/server/billing");
try {
  await checkStripe();
  console.log("PASS: sandbox prices and sum meter match the demo plan.");
} catch (e) {
  console.error(e instanceof Error ? e.message : "Stripe check failed");
  process.exitCode = 1;
}
