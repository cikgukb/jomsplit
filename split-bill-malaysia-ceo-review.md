# CEO Review: Split Bill Malaysia

Date: 2026-05-13
Status: Draft review
Input: split-bill-malaysia-design.md

## Audit Snapshot

- Repo state: new git repo on `master`, no commits, no remote.
- Current scope file: `split-bill-malaysia-design.md`.
- Existing code leverage: none yet. This is still product/design phase.
- UI scope: yes. Mobile-first web app with organizer and friend flows.
- Payment scope: yes. Malaysian FPX/payment gateway integration is the highest-risk area.

## Premise Challenge

The stated problem is real: groups struggle to split mixed individual/shared items and then confirm who has paid. The risky premise is not the split-bill problem; the risky premise is **payment inside the app from day one**.

For casual friend groups, the app must beat WhatsApp + calculator + DuitNow transfer. That means the first magic moment is not "we integrated FPX"; it is:

> Everyone can see exactly what they owe, why they owe it, and who is still pending.

Payment should support that moment, but payment integration should not be allowed to bury the split logic and social workflow.

## Landscape Check

Billplz positions itself as a Malaysian payment gateway with REST API, webhooks, FPX, next-business-day or real-time payout options, and split payments. This makes it plausible for a later real-payment integration, but it is clearly merchant/payment infrastructure rather than pure peer-to-peer casual payment.

ToyyibPay supports merchant payment gateway collection through FPX, QRPay, debit card, and credit card. Again, useful infrastructure, but still merchant-oriented.

DuitNow QR is deeply natural for Malaysian users because it is interoperable across banks and e-wallets. However, official business registration flows and notifications depend on acquirers, which means fully automated status tracking may not be simple for casual consumer organizers.

Strategic read: for this product, **DuitNow-style behavior is probably more user-natural, but FPX/webhook behavior is more developer-trackable**. That tension should be explicit in the MVP.

Sources:
- https://main.billplz.com/
- https://www.toyyibpay.com/solutions/
- https://www.duitnow.my/QR/index.html
- https://www.paynet.my

## Dream State

```text
CURRENT STATE
Group uses receipt photo, calculator, WhatsApp, bank/e-wallet screenshots.

        |
        v

THIS PLAN
Organizer creates a bill, friends claim items, app calculates totals, payment status is tracked.

        |
        v

12-MONTH IDEAL
The app becomes the trusted group settlement layer for meals, trips, rentals, events, and recurring shared costs in Malaysia.
It understands receipts, group memory, payment preferences, pending nudges, and dispute-safe settlement history.
```

## Implementation Alternatives

### Approach A: Proof-First Split Flow

Summary: Build the full split and settlement experience with mock payment first. Use manual receipt entry, item claiming, shared items, tax/service charge allocation, and paid/pending states.

Effort: S
Risk: Low
Completeness: 7/10

Pros:
- Fastest way to test whether organizer and friends will actually use the workflow.
- Avoids payment onboarding before the product proves it is easier than WhatsApp.
- Lets the UI and calculation engine become excellent before money movement adds risk.

Cons:
- Does not satisfy the user's preference for real payment in the first version.
- Some payment-related trust issues will only appear once real money is involved.
- Users may still need to leave the app to pay during testing.

### Approach B: FPX-First Real Payment MVP

Summary: Build the split flow plus one real payment gateway integration for FPX. Each friend gets a payment link, and webhook success marks them as paid.

Effort: M/L
Risk: Medium/High
Completeness: 8/10

Pros:
- Matches the stated desire: payment happens directly in the app.
- Webhook status can solve the "who has paid?" problem cleanly.
- Creates a strong foundation for real transaction history and reconciliation.

Cons:
- Merchant onboarding and payout rules may not fit casual friend-group organizers.
- Payment work can delay validation of the more important split/claiming behavior.
- Failed webhooks, abandoned payments, duplicate payment attempts, and refunds become first-version scope.

### Approach C: DuitNow-First Trust MVP

Summary: Build the split flow and generate exact payment instructions or QR-based payment handoff, then combine screenshot upload/manual confirmation with later automation.

Effort: M
Risk: Medium
Completeness: 7.5/10

Pros:
- Better matches Malaysian social payment habits than FPX checkout.
- May feel more natural for small RM20 to RM100 friend payments.
- Avoids requiring every casual organizer to behave like a merchant.

Cons:
- Automatic confirmation is weaker unless a proper acquirer/API path is available.
- Manual screenshot verification can become messy if many friends pay.
- More risk of false paid status if the group relies on self-confirmation.

## CEO Recommendation

Recommended: **Approach A now, with Approach B as the next milestone**.

This is not because payment is unimportant. It is because the company-killing risk is building a payment product before proving the group behavior. The sharp MVP should make split calculation and confirmation so easy that users say, "I want the payment inside this." Then integrate FPX with confidence.

If the product must include payment in the first public release, use Approach B but keep the first internal prototype on Approach A.

## Critical Failure Modes

```text
Receipt/session created
  |
  +-- nil/empty receipt items -> show empty editable item list, not an error dead-end
  +-- OCR wrong -> organizer edits before sharing
  +-- friend opens stale link -> show current session state and lock paid sessions
  +-- two friends claim same item -> item supports multi-person split or requires organizer decision
  +-- service charge/tax mismatch -> show rounding adjustment line
  +-- payment abandoned -> pending state with retry link
  +-- webhook delayed -> "payment checking" state, not false failure
  +-- webhook duplicate -> idempotency key prevents double paid updates
  +-- organizer changes bill after payment -> lock paid bill or require new adjustment flow
```

## Trust Requirements

- Every total must explain itself: item subtotal, shared items, tax/service charge, rounding, final payable.
- Every paid status needs provenance: gateway webhook, manual organizer mark, or uploaded proof.
- Friends should not need a heavy account before seeing their amount.
- Organizer should not be able to silently change a confirmed amount after friends have paid.
- Payment references must map one-to-one to friend/session/payment attempt.

## Scope To Keep

- Mobile-first web app.
- Organizer creates session.
- Manual item entry first.
- Shared link invite.
- Friend item claim flow.
- Shared item splitting.
- Tax/service charge allocation.
- Organizer paid/pending dashboard.
- Payment state model designed for future real gateway integration.

## Scope To Defer

- OCR receipt parsing.
- Multiple payment methods.
- Native app.
- Wallet/escrow/platform-held funds.
- Multi-trip netting.
- Restaurant POS integration.
- Automatic WhatsApp reminders.

## Metrics That Matter

- Time for organizer to create and share a bill.
- Percentage of friends who complete claim flow without help.
- Number of disputes/edits after friends see their totals.
- Time until all friends are marked paid.
- Percentage of groups who use it again within 30 days.

## Next Decision

Choose the first implementation track:

- **A: Proof-first split flow**. Build mock payment first, validate behavior, then add FPX.
- **B: FPX-first real payment MVP**. Build with real gateway earlier and accept payment complexity.
- **C: DuitNow-first trust MVP**. Build around user-natural Malaysian payment behavior, with weaker automation at first.

My vote is **A**, then quickly graduate to **B** once 5 real groups complete a prototype test.

