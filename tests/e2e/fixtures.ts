import { test as base, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
export { expect };
export type { Page, Route } from "@playwright/test";
export const test = base.extend<{
  authenticated: boolean;
  profileLocale: "fr-FR" | "es-ES" | "de-DE" | "ja-JP";
  accountSession: void;
}>({
  authenticated: [true, { option: true }],
  profileLocale: ["es-ES", { option: true }],
  accountSession: [
    async ({ context, authenticated, profileLocale }, use) => {
      if (authenticated) {
        const response = await context.request.post("/api/auth/signup", {
          headers: { Origin: "http://127.0.0.1:41793" },
          data: {
            name: "Test learner",
            email: `learner-${randomUUID()}@example.com`,
            password: randomUUID() + "Aa1!",
          },
        });
        expect(response.ok(), await response.text()).toBe(true);
        const goal = await context.request.post("/api/goals", {
          headers: { Origin: "http://127.0.0.1:41793" },
          data: { goal: "travel", locale: profileLocale, level: "new" },
        });
        expect(goal.ok(), await goal.text()).toBe(true);
      }
      await use();
    },
    { auto: true },
  ],
});
