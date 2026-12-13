import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  meters: [] as object[],
  prices: [] as object[],
  createMeter: vi.fn(),
  createPrice: vi.fn(),
}));
vi.mock("stripe", () => ({
  default: class {
    billing = {
      meters: {
        list: () =>
          (async function* () {
            yield* mocks.meters;
          })(),
        create: mocks.createMeter,
      },
    };
    prices = {
      list: async () => ({ data: mocks.prices }),
      create: mocks.createPrice,
    };
  },
}));
import Stripe from "stripe";
import { provision } from "../scripts/setup-stripe";
const meter = {
  id: "mtr_test",
  event_name: "playtalk_premium_chapter_completed",
  status: "active",
  default_aggregation: { formula: "sum" },
  customer_mapping: { event_payload_key: "stripe_customer_id" },
  value_settings: { event_payload_key: "value" },
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.meters = [];
  mocks.prices = [];
});
it("creates the demo contract and reuses its resources on a later run", async () => {
  mocks.createMeter.mockResolvedValue(meter);
  const base = {
    id: "price_base",
    product: "prod_test",
    lookup_key: "playtalk_sandbox_base_v1",
  };
  const usage = { id: "price_usage", lookup_key: "playtalk_sandbox_usage_v1" };
  mocks.createPrice.mockResolvedValueOnce(base).mockResolvedValueOnce(usage);
  const s = new Stripe("sk_test_fixture");
  expect(await provision(s)).toEqual({
    STRIPE_BASE_PRICE_ID: "price_base",
    STRIPE_METER_PRICE_ID: "price_usage",
    STRIPE_METER_EVENT_NAME: meter.event_name,
  });
  expect(mocks.createPrice.mock.calls[0][0]).toMatchObject({
    unit_amount: 799,
    recurring: { interval: "month" },
  });
  expect(mocks.createPrice.mock.calls[1][0]).toMatchObject({
    recurring: { meter: meter.id, usage_type: "metered" },
    tiers: [
      { up_to: 1, unit_amount: 0 },
      { up_to: "inf", unit_amount: 99 },
    ],
  });
  mocks.meters = [meter];
  mocks.prices = [base, usage];
  await provision(s);
  expect(mocks.createMeter).toHaveBeenCalledTimes(1);
  expect(mocks.createPrice).toHaveBeenCalledTimes(2);
});
it("refuses an incompatible existing meter without creating prices", async () => {
  mocks.meters = [{ ...meter, status: "inactive" }];
  await expect(provision(new Stripe("sk_test_fixture"))).rejects.toThrow(
    "incompatible",
  );
  expect(mocks.createMeter).not.toHaveBeenCalled();
  expect(mocks.createPrice).not.toHaveBeenCalled();
});
