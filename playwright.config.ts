import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:41793",
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run start -- --port 41793",
    url: "http://127.0.0.1:41793",
    reuseExistingServer: false,
    env: {
      APP_URL: "http://127.0.0.1:41793",
      DATABASE_PATH: "./test-results/e2e.sqlite",
      DEMO_CONTENT: "true",
      LOCAL_WHISPER:
        process.env.PLAYTALK_REAL_SPEECH === "true" ? "true" : "false",
      LOCAL_PARAKEET:
        process.env.PLAYTALK_REAL_SPEECH === "true" ? "true" : "false",
      MISSIONS_PRICING_ENABLED: "false",
      LOCAL_AI_URL: "http://127.0.0.1:1",
      STRIPE_SECRET_KEY: "",
      STRIPE_WEBHOOK_SECRET: "",
      STRIPE_BASE_PRICE_ID: "",
      STRIPE_METER_PRICE_ID: "",
    },
  },
});
