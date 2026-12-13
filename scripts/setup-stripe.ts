import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { pathToFileURL } from "node:url";
import type Stripe from "stripe";

export async function provision(s: Stripe) {
  const event = "playtalk_premium_chapter_completed";
  let meter: Stripe.Billing.Meter | undefined;
  for await (const candidate of s.billing.meters.list({ limit: 100 })) {
    if (candidate.event_name === event) {
      meter = candidate;
      break;
    }
  }
  meter ??= await s.billing.meters.create(
    {
      display_name: "PlayTalk completed premium chapters",
      event_name: event,
      default_aggregation: { formula: "sum" },
      customer_mapping: {
        type: "by_id",
        event_payload_key: "stripe_customer_id",
      },
      value_settings: { event_payload_key: "value" },
    },
    { idempotencyKey: "playtalk-sandbox-meter-v1" },
  );
  if (
    meter.status !== "active" ||
    meter.default_aggregation.formula !== "sum" ||
    meter.customer_mapping.event_payload_key !== "stripe_customer_id" ||
    meter.value_settings.event_payload_key !== "value"
  )
    throw new Error(
      "Existing PlayTalk meter is incompatible; no prices were created.",
    );

  const prices = await s.prices.list({
    lookup_keys: ["playtalk_sandbox_base_v1", "playtalk_sandbox_usage_v1"],
    limit: 100,
  });
  let base = prices.data.find(
    (p) => p.lookup_key === "playtalk_sandbox_base_v1",
  );
  let usage = prices.data.find(
    (p) => p.lookup_key === "playtalk_sandbox_usage_v1",
  );
  base ??= await s.prices.create(
    {
      currency: "usd",
      unit_amount: 799,
      recurring: { interval: "month" },
      product_data: { name: "PlayTalk adventure pass — sandbox" },
      lookup_key: "playtalk_sandbox_base_v1",
    },
    { idempotencyKey: "playtalk-sandbox-base-v1" },
  );
  usage ??= await s.prices.create(
    {
      currency: "usd",
      product: base.product as string,
      recurring: { interval: "month", usage_type: "metered", meter: meter.id },
      billing_scheme: "tiered",
      tiers_mode: "graduated",
      tiers: [
        { up_to: 1, unit_amount: 0 },
        { up_to: "inf", unit_amount: 99 },
      ],
      lookup_key: "playtalk_sandbox_usage_v1",
    },
    { idempotencyKey: "playtalk-sandbox-usage-v1" },
  );
  return {
    STRIPE_BASE_PRICE_ID: base.id,
    STRIPE_METER_PRICE_ID: usage.id,
    STRIPE_METER_EVENT_NAME: event,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { stripe, checkStripe } = await import("../lib/server/billing");
  try {
    const config = await provision(stripe()); // Refuses live keys before any request.
    Object.assign(process.env, config);
    await checkStripe();
    let env = existsSync(".env.local")
      ? readFileSync(".env.local", "utf8")
      : "";
    for (const [key, value] of Object.entries(config)) {
      const pattern = new RegExp(`^${key}=.*$`, "m");
      env = pattern.test(env)
        ? env.replace(pattern, `${key}=${value}`)
        : `${env.trimEnd()}\n${key}=${value}\n`;
    }
    writeFileSync(".env.local.tmp", env, { mode: 0o600 });
    renameSync(".env.local.tmp", ".env.local");
    console.log(
      "PASS: test prices and meter validated; IDs saved to ignored .env.local. Configure the signed webhook listener next.",
    );
  } catch (e) {
    console.error(e instanceof Error ? e.message : "Stripe setup failed");
    process.exitCode = 1;
  }
}
