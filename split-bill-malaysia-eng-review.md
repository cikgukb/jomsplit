# Engineering Review: Split Bill Malaysia

Date: 2026-05-13
Status: Ready for implementation planning
Input:
- `split-bill-malaysia-design.md`
- `split-bill-malaysia-ceo-review.md`

## Verdict

Recommended implementation track: **Proof-first split flow with payment-ready architecture**.

Build the first app with mock payment states, but design the data model, idempotency keys, payment attempts, and webhook-like state transitions from day one. This gives us the fast validation path from the CEO review without creating a throwaway architecture.

## Step 0: Scope Challenge

### Existing Code Leverage

No app code exists yet. The repo currently contains product/planning documents only.

### Minimum Useful Build

The smallest valuable implementation is:

- Mobile-first web app.
- Organizer creates one bill session.
- Organizer manually enters receipt items.
- Organizer defines participants.
- Organizer marks each item as individual or shared.
- Friend opens shared session link.
- Friend claims/confirms items.
- App calculates item subtotal, tax/service charge allocation, rounding, and final total.
- Friend completes a mock payment.
- Organizer dashboard shows pending, checking, paid, failed, and manual override states.

### Complexity Check

The MVP will naturally need more than two conceptual modules, but this is not overbuilt if the modules are bounded around real domain seams:

- `BillSession`
- `Participant`
- `ReceiptItem`
- `ItemShare`
- `Settlement`
- `PaymentAttempt`

The smell to avoid is not "too many files"; it is mixing all calculation, UI state, and payment state into one giant page component.

## Recommended Architecture

Use a boring, explicit web app architecture:

```text
Browser UI
  |
  +-- Organizer routes
  |     create session -> edit items -> invite -> dashboard
  |
  +-- Friend routes
  |     open link -> identify self -> claim items -> review total -> pay
  |
  v
Application services
  |
  +-- SplitCalculator
  +-- SessionService
  +-- PaymentService
  +-- AuditLogService
  |
  v
Database
  |
  +-- bill_sessions
  +-- participants
  +-- receipt_items
  +-- item_shares
  +-- settlements
  +-- payment_attempts
  +-- audit_events
```

Keep `SplitCalculator` as a pure function/module. It should not know about UI, payment gateways, or database writes. That makes the money math testable and keeps future FPX integration from contaminating the split rules.

## Data Model

### bill_sessions

- `id`
- `share_token`
- `organizer_name`
- `title`
- `currency` default `MYR`
- `subtotal_amount_cents`
- `tax_amount_cents`
- `service_charge_amount_cents`
- `rounding_adjustment_cents`
- `status`: `draft`, `open`, `locked`, `settling`, `closed`, `cancelled`
- `created_at`, `updated_at`, `locked_at`

### participants

- `id`
- `bill_session_id`
- `display_name`
- `phone_hash` nullable for prototype
- `role`: `organizer`, `friend`
- `created_at`

### receipt_items

- `id`
- `bill_session_id`
- `label`
- `amount_cents`
- `quantity`
- `split_mode`: `individual`, `shared`
- `created_by_participant_id`
- `locked_at` nullable

### item_shares

- `id`
- `receipt_item_id`
- `participant_id`
- `share_weight` default `1`
- `confirmed_at` nullable

### settlements

- `id`
- `bill_session_id`
- `participant_id`
- `subtotal_cents`
- `tax_share_cents`
- `service_charge_share_cents`
- `rounding_share_cents`
- `total_cents`
- `status`: `draft`, `ready`, `payment_pending`, `payment_checking`, `paid`, `failed`, `manual_paid`, `cancelled`
- `calculation_version`

### payment_attempts

- `id`
- `settlement_id`
- `provider`: `mock`, later `billplz`, `toyyibpay`, or `senangpay`
- `provider_reference`
- `idempotency_key`
- `amount_cents`
- `status`: `created`, `redirected`, `checking`, `succeeded`, `failed`, `expired`, `cancelled`
- `raw_payload_json`
- `created_at`, `updated_at`

### audit_events

- `id`
- `bill_session_id`
- `actor_participant_id`
- `event_type`
- `payload_json`
- `created_at`

Audit events matter because money calculations need trust. If an organizer changes an item after friends have joined, the system should show what changed.

## State Machines

### Bill Session

```text
draft
  |
  v
open ---------> cancelled
  |
  v
locked
  |
  v
settling
  |
  v
closed
```

Rules:

- Items can be edited freely in `draft`.
- Friends can claim items in `open`.
- Once organizer confirms final split, move to `locked`.
- Paid settlements should not be recalculated silently.
- If a bill changes after lock, create a new calculation version and require visible confirmation.

### Settlement / Payment

```text
ready
  |
  v
payment_pending
  |
  +-- user starts payment --> payment_checking
  |                              |
  |                              +-- success webhook/mock callback --> paid
  |                              +-- failure/timeout -------------> failed
  |
  +-- organizer override -----------------------------> manual_paid
```

Rules:

- `paid` must only come from provider success or mock success in prototype mode.
- `manual_paid` is separate from `paid` so trust provenance is visible.
- Duplicate callbacks must be idempotent.
- Amount mismatch must never mark the settlement as paid.

## Split Calculation Rules

Inputs:

- Receipt items.
- Participants.
- Item shares.
- Tax/service charge.
- Rounding adjustment.

Output:

- One settlement per participant.
- Sum of all settlement totals must equal the session grand total.

Algorithm:

```text
for each item:
  selected participants = item_shares for item
  if no selected participants:
    mark item incomplete
  else:
    split amount by share_weight

participant_subtotal = sum item allocations
participant_tax = proportional allocation by subtotal
participant_service = proportional allocation by subtotal
rounding = assign cents deterministically until grand total balances
```

Use integer cents only. Never use floating point for money.

## API / Route Plan

Suggested routes:

- `GET /` dashboard or create-session entry.
- `POST /sessions` create bill session.
- `GET /sessions/:token/organizer` organizer edit/dashboard.
- `PATCH /sessions/:id/items` edit receipt items.
- `PATCH /sessions/:id/participants` add/update participants.
- `POST /sessions/:id/lock` finalize split and create settlements.
- `GET /s/:token` friend entry.
- `POST /s/:token/identify` friend selects/creates identity.
- `PATCH /s/:token/claims` friend claims items.
- `GET /s/:token/settlement` friend review total.
- `POST /settlements/:id/payment-attempts` create mock payment attempt.
- `POST /payments/mock/callback` simulate provider callback.

When real FPX is added:

- `POST /payments/:provider/webhook`
- `GET /payments/:provider/return`

## Architecture Findings

### [P1] Payment State Must Be Built Now, Even If Payment Is Mocked

Confidence: 8/10

If the prototype stores only a boolean `paid`, the future FPX integration will be painful and risky. Use `settlements` and `payment_attempts` from the first implementation.

Decision: accepted by engineering recommendation.

### [P1] Locking Rules Must Prevent Silent Recalculation After Payment

Confidence: 8/10

The dangerous case is organizer edits the bill after one friend paid. The plan must lock the bill before payment and version calculations if changes are needed.

Decision: accepted by engineering recommendation.

### [P2] Manual Paid And Provider Paid Must Be Separate States

Confidence: 8/10

Mixing manual proof and gateway-confirmed success will weaken trust. Keep `paid` and `manual_paid` separate.

Decision: accepted by engineering recommendation.

## Code Quality Review

No code exists yet, so there are no direct code findings.

Implementation quality requirements:

- Keep money math in `SplitCalculator`.
- Keep gateway/mock behavior in `PaymentService`.
- Keep UI components dumb where possible.
- Use explicit enums for bill, settlement, and payment states.
- Add concise ASCII state diagrams in the settlement/payment service file.
- Avoid putting calculation rules inside click handlers or React components.

## Test Review

No test framework exists yet. If the app is built with a Node/React stack, use:

- Unit tests: Vitest for calculator and state transitions.
- Integration tests: API route tests for session, claims, lock, payment attempts.
- E2E tests: Playwright for organizer and friend flows.

Coverage target: 100% of money calculation branches and payment state branches.

```text
CODE PATHS                                      USER FLOWS
[GAP] SplitCalculator                           [GAP] Organizer creates bill
  +-- empty item list                              +-- enters title/participants
  +-- one participant                              +-- adds individual/shared items
  +-- shared item split equally                    +-- opens invite/dashboard
  +-- weighted split
  +-- tax/service proportional                  [GAP] Friend claims items
  +-- rounding balances grand total                +-- opens shared link
  +-- incomplete item blocks lock                  +-- identifies self
                                                   +-- claims own item
[GAP] SessionService                              +-- joins shared item
  +-- draft -> open
  +-- open -> locked                            [GAP] Organizer locks bill
  +-- locked prevents silent item edit             +-- app computes settlements
  +-- new calculation version on adjustment         +-- totals are explainable

[GAP] PaymentService                           [GAP] Mock payment
  +-- create attempt                               +-- friend starts payment
  +-- duplicate callback idempotent                +-- checking state appears
  +-- amount mismatch rejected                     +-- success marks paid
  +-- failed/expired attempt                       +-- failed can retry

[GAP] AuditLogService                          [GAP] Trust/audit UX
  +-- item edited                                  +-- friend sees changed amount
  +-- bill locked                                  +-- organizer sees paid provenance
  +-- manual override
```

Required tests:

- `SplitCalculator` unit tests for all split/tax/rounding cases.
- State transition tests for bill sessions, settlements, and payment attempts.
- Integration test: organizer creates bill, friend claims items, organizer locks bill, settlement totals are generated.
- Integration test: payment callback succeeds exactly once even if callback is delivered twice.
- Integration test: payment callback with wrong amount does not mark paid.
- E2E test: full mobile-width happy path.
- E2E test: friend reloads or returns to session after payment checking.
- E2E test: organizer tries to edit locked bill after a friend is paid and sees a safe adjustment path.

## Performance Review

No performance blockers for MVP.

Expected scale per bill is small: 2-20 participants and 5-80 receipt items. Avoid premature caching.

Do optimize for:

- Single query/load per bill session view.
- Deterministic recalculation in memory using integer cents.
- Avoid re-running calculation on every keystroke for large receipts; calculate on save/lock or debounce.
- Index `share_token`, `bill_session_id`, `settlement_id`, and `idempotency_key`.

## Failure Modes

| Codepath | Failure | Test Required | Handling Required | User Experience |
|---|---|---|---|---|
| Create session | Empty title/participants | Yes | Validation | Inline error |
| Item entry | Amount is zero/negative | Yes | Validation | Inline error |
| Item claim | Two people claim same item | Yes | Multi-share or conflict rule | Clear item status |
| Lock bill | Incomplete item shares | Yes | Block lock | Organizer sees missing item |
| Calculation | Rounding does not match total | Yes | Deterministic adjustment | Show rounding line |
| Payment attempt | Double-click pay | Yes | Idempotency key | One attempt created |
| Mock callback | Duplicate callback | Yes | Idempotent update | Still one paid event |
| Provider callback later | Wrong amount | Yes | Reject and log | Payment issue shown |
| Locked edit | Organizer edits after payment | Yes | Versioned adjustment | No silent total change |
| Manual override | Organizer marks paid wrongly | Yes | Separate `manual_paid` provenance | Visible manual status |

Critical gaps if not implemented:

- No idempotency for payment attempts.
- No locked bill state before payment.
- No integer-cents money model.
- No tests proving settlement totals equal grand total.

## NOT In Scope

- OCR receipt parsing: defer until manual split flow proves demand.
- Real FPX gateway: defer until mock flow is validated by real users, unless public launch requires it.
- DuitNow QR automation: defer; acquirer/API path needs separate research.
- Multi-currency travel: defer; Malaysia-only MYR is the current constraint.
- Wallet/escrow/platform-held funds: defer; high compliance and trust burden.
- Native mobile app: defer; mobile web is enough for validation.
- WhatsApp bot/reminders: defer; useful later, not core calculation/payment trust.

## What Already Exists

- Product design doc exists.
- CEO review exists.
- No app code, no framework, no database, no tests, no TODO file.

## Implementation Lanes

```text
Lane 1: Domain + tests
  SplitCalculator, state machines, model types

Lane 2: UI flow
  Organizer screens, friend screens, mobile responsive flow

Lane 3: Persistence/API
  Sessions, items, participants, settlements, payment attempts

Lane 4: Mock payment + audit
  Payment attempt lifecycle, callback simulator, audit events
```

Dependencies:

- Lane 1 should start first because UI and API need the money model.
- Lane 2 and Lane 3 can run in parallel after the domain types are stable.
- Lane 4 depends on settlement model from Lane 1/3.

## Recommended Build Order

1. Scaffold app and test framework.
2. Implement domain types and `SplitCalculator` with full unit tests.
3. Implement session/item/participant persistence.
4. Implement organizer create/edit/lock flow.
5. Implement friend claim/review flow.
6. Implement settlement generation.
7. Implement mock payment attempts and callback simulator.
8. Implement organizer paid/pending dashboard.
9. Add Playwright E2E coverage for the complete mobile flow.

## Review Completion Summary

- Step 0 Scope Challenge: scope accepted with payment-ready architecture.
- Architecture Review: 3 issues found, all accepted as engineering recommendations.
- Code Quality Review: no existing code issues; implementation guardrails written.
- Test Review: coverage diagram produced, 8 required test groups identified.
- Performance Review: no blockers; 4 guardrails identified.
- NOT in scope: written.
- What already exists: written.
- Failure modes: 4 critical gaps flagged if omitted.
- Parallelization: 4 lanes, 2 parallel after domain model.
- Lake Score: complete model recommended over shortcut boolean payment state.

