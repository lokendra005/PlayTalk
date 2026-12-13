> Historical first-pilot record, superseded by [Stripe-first hackathon fixes](hackathon-fixes.md). Current access is permanent, rewards are Stripe promotions and AI uses daily fair-use limits.

# Mission decisions — 13 December 2026

- Latest scope: functional 30-minute hackathon MVP, rather than completing all four phases in this run. Reuse current SQLite/auth/worker/UI.
- Guest-first entry is explicitly requested by the owner. Checkout collects payer email; persistent cookies retain the learner identity. Password/email-account endpoints remain compatible, but there is no signup screen.
- A purchasable Mission wraps existing goal lessons. Do not duplicate lessons or maintain parallel learning completion. Existing goal_progress is authoritative.
- Active demo wrappers: France Arrival Sprint and DELF A1 Starter Sprint, each 21 days, EUR 19 (the specification's lower sprint default). These are sandbox hypotheses, not approved live prices. The A1 starter has no outcome guarantee and makes no eligibility claim.
- France sprint finish-line credit: EUR 5, restricted to this merchant, non-transferable, non-cashable, expires in 12 months. No reward for failure or late completion. No direct sale of wallet credit or token metering in the Mission model.
- Preserve historical AI-reply credits and paid records separately. Mission access includes AI practice during its active period and does not debit legacy AI credits.
- Existing complete checkpoints may carry into the wrapper; completion still requires an active enrollment and all referenced server-recorded lessons. A completed scout stays free.
- Existing legacy subscribers retain access. No automated subscription cancellation or monetary conversion.
- Stripe Tax currently reports pending/missing head_office. There is no business address in the sandbox account. Do not invent one. Explicit MISSION_DEMO_MODE permits only test-key/local draft demonstration without tax calculation or merchant ToS collection; it must never enable live payments. Full-spec automatic-tax and reviewed merchant terms remain required before production.
- No email provider is configured. Demo confirmations are durably stored and available as owned receipts; do not call them delivered emails.
- Unmatched seed curricula are not offered or seeded in this timeboxed pilot. They must be added as inactive records when their catalog is introduced. Sponsor, gift, organization, prior-score evidence and guarantee workflows are deferred and must not be presented as functional.
