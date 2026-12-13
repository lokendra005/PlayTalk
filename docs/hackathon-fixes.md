# Stripe-first hackathon payment fixes

## Decisions

- Reuse the existing Next.js, SQLite, guest sessions, content checkpoints, shared Stripe client, signed webhook inbox and worker. Use additive schema changes; preserve all historical payments, subscriptions, wallet and AI-credit records.
- Purchased Mission access is permanent. The old21day deadline is retained as historical data but no longer gates purchased access or the completion reward. Previously expired paid enrollments are reactivated by the additive migration, and already completed paid Missions are eligible for a finisher promotion. Historical wallet rows are retained frozen rather than rewritten. The immediate-access waiver remains unchecked by default; an unwaived purchase starts after14days and permits eligible withdrawal during that period.
- Replace newly issued internal wallet money with a Stripe-issued25% promotion reward. Use coupon `PLAYTALK_FINISHER_25`, once, with one customer-restricted promotion per completed enrollment, one redemption and180day expiry. Pending reward work is durable and safe to retry. No cash transfer or consumer charge-on-failure.
- Hosted Checkout uses dynamic Dashboard payment methods and automatic capture. EUR is the integration/base currency; Adaptive Pricing is enabled in Dashboard rather than forcing a manual FX rate. Receipt panels use Stripe's `presentment_details` for buyer currency/amount while Session and PaymentIntent are validated in the integration currency. EUR must be available as a merchant settlement currency. The pricing-preview helper explicitly is not an FX quote.
- Stripe requires customer creation only for a checkout without an existing Customer. New customers use `customer_creation: always`; repeat checkouts use their existing `customer` so customer-restricted promotion codes remain valid. Supplying both options is not a supported substitute for stable customer identity. This is a necessary API compatibility choice against the literal instruction to always send customer creation.
- `STRIPE_TAX_ENABLED=true` turns on automatic tax. The sandbox currently has incomplete merchant tax settings, so enable this only after configuring Stripe Tax in Dashboard; no merchant address is invented. Billing address collection remains automatic. Receipt details show returned tax values, never a fabricated amount.
- Daily AI fair use replaces new per-reply credits: free10 and Mission40 by default, UTC reset, only successful saved replies count. Mission entitlement applies to the relevant language/scenarios. Retry identity, one in-flight reply per learner and lease fencing remain in place.
- Gift purchases grant no access to the purchaser. Verified payment produces a bearer gift code, redeemable once for the specified Mission. Recipient email/message are stored with the order; no email delivery is claimed in the sandbox. Codes and receipt links should be shared privately.
- Restore uses email plus the final8characters of a known Checkout Session. It verifies Stripe payment/email/ownership metadata before adding access in the current browser. Restore does not transfer or duplicate the financial order. Refunds revoke every access grant referencing that order. Email/reference is deliberately a demo recovery secret; production recovery should add proof of email control.
- Keep the existing eligible withdrawal path, Stripe refund identity and durable refund state. Verify charge refunds through the same reconciliation path and keep event processing idempotent. Expired/abandoned checkouts settle as cancelled instead of appearing pending indefinitely. Returning from Checkout alone does not grant access.
- The optional team purchase stretch is deferred until the required self-purchase, gift, restore, rewards, refunds and daily limits pass.

## Dashboard and local run

See README **Demo setup** for Adaptive Pricing, dynamic payment methods, Stripe Tax and the signed webhook listener. The app remains test-mode-only. Local persistent hosting and model services are still required; ngrok demo availability depends on this Mac staying online.

## Stripe references

- [Checkout creation and customer behavior](https://docs.stripe.com/api/checkout/sessions/create)
- [Adaptive Pricing](https://docs.stripe.com/payments/currencies/localize-prices/adaptive-pricing)
- [Customer-restricted promotion codes](https://docs.stripe.com/api/promotion_codes/create)

## Verification

Actual hosted Stripe sandbox checks completed on an isolated database:

- EUR19 self-purchase unlocked France permanently and displayed Stripe receipt/payment details.
- All six France checkpoints completed. Random speech transcripts were rejected; beginner near matches and retries passed. Completion created one customer-restricted25% promotion with one redemption and180day expiry. Historical wallet records were unchanged.
- A subsequent DELF gift checkout automatically applied the promotion: EUR19 base, EUR4.75 discount, EUR14.25 paid. A fresh browser redeemed its gift once; another guest received409 when attempting the same code.
- Email plus order reference restored France in a fresh browser. Wrong email failed; repeating the successful restore created no duplicate access grant.
- A further unwaived DELF self-purchase paid EUR19 with no reused promotion. The UI withdrawal produced one successful EUR19 Stripe refund. Buyer DELF access was revoked; the independently paid gift recipient retained DELF access, and original/restored France access remained active.
- The signed refund event was processed, and replay returned duplicate without issuing another refund. The retained original sandbox subscription stayed active and was not scheduled for cancellation.
- Targeted Mission, webhook and legacy billing tests passed, including customerless expiry, async failure, authoritative paid state winning over a late failure event, metadata mismatch rejection, refund revocation and promotion retries.

These are sandbox payments and supplied speech-transcript checks. No real money or new human-microphone accuracy validation is implied. Dashboard-dependent local payment methods and actual localized presentment require separate account-eligible testing.

Final integrated validation: build, typecheck and lint passed;307 unit tests passed across21files.126 distinct browser checks passed across the full run and targeted reruns;17 hardware/recognizer checks were skipped. All nine final payment UI cases passed, including cancelled returns, restored6/6 progress and separate tax/presentment currencies. Online backups of22 local databases preceded additive schema8 deployment; historical users, AI-credit and wallet rows were retained. Stripe Tax remains disabled until merchant setup is complete; email sending and optional team checkout are not enabled.
