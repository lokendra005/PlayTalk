export const MONETIZATION = {
  withdrawalDays: 14,
  waiverTextVersion: "2026-12-demo-v1",
  waiverText:
    "I want access to this Mission to start now. I understand that by starting now I lose my 14-day right of withdrawal.",
  rebateCreditExpiryMonths: 12,
  expiredReadOnlyDays: 30,
} as const;
export const missionsEnabled = () =>
  process.env.MISSIONS_PRICING_ENABLED === "true" ||
  (process.env.NODE_ENV !== "production" &&
    process.env.MISSIONS_PRICING_ENABLED !== "false");
export const missionDemo = () =>
  process.env.MISSION_DEMO_MODE === "true" &&
  process.env.DEMO_CONTENT === "true" &&
  !!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_");
