# Adaptive Pricing and local payment methods

## Application behavior

Every new Mission Checkout explicitly sends `adaptive_pricing: { enabled: true }`. This enables the feature for that Session; it does not change or prove the Stripe Dashboard's account-wide setting. Hosted Checkout keeps dynamic payment methods and automatic capture. The app continues to create its EUR19 base price; it never fabricates an exchange rate.

The existing account-wide Adaptive Pricing checkbox was verified enabled in Stripe Dashboard during this run; no global setting change was needed. To configure it on another account, open Stripe Dashboard in test mode → Settings → Payments → Adaptive Pricing and enable it. The merchant must support the integration currency as a settlement currency. A supported buyer country alone does not guarantee localized presentment. Existing open Sessions should be replaced after configuration changes.

## Official location tests

Stripe documents the `+location_XX` email suffix for sandbox location simulation. Examples:

- US: `test+location_US@example.com`
- UK: `test+location_GB@example.com`

The suffix works through `customer_email` or an existing Customer's email. These are test probes, not hardcoded exchange-rate rules. Check the hosted page for the currency offered to the buyer. Before payment, Session API `currency` and `amount_total` remain integration-currency values and `presentment_details` can be absent. On a localized completed payment, use Stripe's `presentment_details` for the buyer's amount/currency.

## Executed sandbox setup

The current test account already had Klarna and iDEAL enabled and available. SEPA Debit was off; its display preference was changed to on through Stripe's payment-method configuration API and Stripe returned it as available. This changes the permitted test configuration, not a guarantee that every method appears for every buyer. Stripe filters methods by eligibility, amount and currency.

Two fresh, unpaid Mission Checkouts were created using US and UK location-format Customer emails in a separate local test database. Both returned `adaptive_pricing.enabled=true` and EUR1900 integration amounts. Their initial API method lists contained cards and eligible local options. These prepayment API responses alone do not prove USD/GBP presentment or a global Dashboard change. The initial US hosted-page probe still displayed EUR, so USD presentment has not been demonstrated. Additional probes use the exact documented `customer_email` route rather than an existing Customer to rule out prefill differences. Merchant settlement eligibility is a likely prerequisite to investigate; the USD account default alone does not establish whether EUR settlement is enabled. Do not claim USD/GBP localization until it is visible. Hosted-page verification and subsequent cleanup are recorded separately in private test evidence.

## References

- [Adaptive Pricing, eligibility and testing](https://docs.stripe.com/payments/currencies/localize-prices/adaptive-pricing?payment-ui=stripe-hosted)
- [Checkout Session creation](https://docs.stripe.com/api/checkout/sessions/create)
- [Payment method configuration](https://docs.stripe.com/api/payment_method_configurations/update)
