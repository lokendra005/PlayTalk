> Historical first-pilot record, superseded by [Stripe-first hackathon fixes](hackathon-fixes.md). Current access is permanent, rewards are Stripe promotions and AI uses daily fair-use limits.

# Mission integration plan — 13 December 2026

The owner has requested a functional hackathon flow within 30 minutes. The deliverable for this timebox is guest entry, an existing France curriculum wrapped as a one-time Mission, hosted sandbox Checkout, authoritative enrollment, existing lesson checkpoints, a completion reward wallet and a receipt. The full four-phase specification remains the follow-up scope; sponsors, gifts, organizations, cash guarantees and production activation are not part of this demo.

## Existing stack and mapping

Next.js 16.5.1 App Router, React 19.3.1, TypeScript, Node 24.7+, built-in SQLite, no ORM. Existing opaque cookie sessions and optional local password accounts remain; the owner now wants no signup page. No native mobile client or public deployment exists. Vitest and Playwright/Chrome are installed. A local worker already claims durable signed Stripe inbox jobs with fencing and retries; reuse it and the existing Stripe client/webhook. Transactional email is not configured.

| Specification entity | Existing source / integration |
| --- | --- |
| User | users, sessions, optional accounts; reuse stable IDs and customer |
| Mission | New purchasable wrapper; existing lib/goals.ts atomic exercises are lessons, not new duplicated courses |
| Content / checkpoints | France arrival uses the six existing travel lessons; DELF A1 starter uses the existing eight workshops/checkpoint tasks. goal_progress remains the learning source of truth. |
| Story/world progress | plays/completions, france_runs; preserve every save and ledger |
| Completion badge | Existing goal practice record/France ending pattern; enrollment completion adds a visible completion badge |
| Price / Order / Enrollment | New additive mission_* tables; immutable order snapshot, no change to legacy subscription records |
| WalletEntry | New currency-minor-unit ledger; legacy credit_entries are AI-reply counts and cannot be converted into money |
| StripeEvent | Existing inbox + inbox_jobs, not a second webhook handler |
| Email | Durable confirmation outbox and on-screen receipt in demo; actual delivery remains a production gate |
| Sponsors / gifts / orgs / evidence / guarantees | Deferred under the owner's latest 30-minute timebox; no inactive buttons or unsupported claims |

The seed curricula for VTC Madrid, IELTS 7, DELE B2, Pflege B2, hotel-front-desk English and a complete Japan-in-21-days course do not exist. Keep these inactive; do not claim the existing fiction stories certify these outcomes. The French A1 starter is not a full official mock, accredited course or qualification.

## Access and safety

Add hasMissionAccess at the existing goal lesson gate, with scout lessons free. Call markCheckpointComplete from successful existing missionAction completion, never from a public completion endpoint. Existing active legacy subscriptions retain access. Keep original protected sandbox subscription unchanged. Every new Stripe write uses an own-record idempotency key. Consumer payments are upfront only, with no failure/expiry charge and no consumer off-session calls. Production Mission activation remains disabled until tax, email, reviewed terms and content are ready.
