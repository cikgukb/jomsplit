# TODOs

## Deferred Product / Engineering Work

### Research real FPX gateway fit for casual split bills

Context: The MVP should start with mock payment, but the data model is payment-ready. Before enabling real money, compare Billplz, ToyyibPay, SenangPay, and any DuitNow-capable provider for merchant onboarding, callback support, fees, payout timing, and whether casual organizer payments are allowed.

Depends on: prototype validation with at least 5 real groups.

### Explore DuitNow QR confirmation path

Context: DuitNow QR feels natural for Malaysian friend payments, but automated confirmation depends on acquirer support. Validate whether a small app can generate dynamic QR/payment references and receive reliable transaction notifications.

Depends on: provider/acquirer research.

### Add OCR receipt parsing after manual flow validation

Context: OCR is useful but unreliable receipts can damage trust. Add it only after manual item entry proves the split/claim workflow is worth using.

Depends on: stable manual item-entry UX and real user feedback.

### Design post-payment adjustment flow

Context: Once any participant has paid, organizer edits must not silently change totals. Define whether adjustments create a new calculation version, a delta settlement, or a cancelled/reissued bill.

Depends on: settlement state model implementation.

