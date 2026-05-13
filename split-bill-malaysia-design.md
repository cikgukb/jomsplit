# Design: Split Bill Malaysia

Date: 2026-05-13
Status: Draft
Mode: Startup

## Problem Statement

Kawan-kawan lepas makan atau travel susah kira siapa patut bayar apa, terutama bila ada item individu bercampur dengan item kongsi. Selepas jumlah dikira, bayaran pula bersepah antara bank dan e-wallet, jadi organizer susah tahu siapa sudah settle.

## Target User

Target awal ialah kumpulan kecil di Malaysia: kawan-kawan selepas makan, trip pendek, staycation, atau aktiviti berkumpulan. Pengguna utama dalam app ialah organizer, iaitu orang yang upload resit dan mula sesi split bill.

## Narrowest Wedge

MVP pertama fokus pada satu situasi:

Organizer upload resit makan/travel, app bantu pecahkan item, kawan-kawan masuk melalui link, claim atau confirm item masing-masing, app kira jumlah akhir, kemudian setiap orang bayar terus melalui satu payment method Malaysia.

## Key Decisions

- Target awal: Malaysia sahaja.
- Workflow: hybrid. Organizer buat setup, kawan-kawan hanya claim, confirm, dan bayar.
- Payment: payment terus dalam app, bukan tracking manual sahaja.
- Payment model awal: duit dibayar kepada organizer, bukan dipegang oleh platform.
- Payment method pertama: FPX melalui payment gateway tempatan seperti Billplz, ToyyibPay, atau SenangPay.
- DuitNow QR, kad, dan e-wallet boleh datang kemudian selepas split logic dan settlement flow terbukti.

## MVP Scope

### Organizer

- Create bill session.
- Upload gambar resit.
- Edit item resit jika OCR tersilap.
- Mark item as individual or shared.
- Invite friends through link.
- Review final split.
- Receive payment status.

### Friend

- Open shared link without heavy signup.
- Choose name or verify phone number.
- Claim own items.
- Join shared items.
- See total payable.
- Pay through FPX.
- See paid status after payment succeeds.

### Split Logic

- Individual item: charged only to selected people.
- Shared item: split equally among selected people.
- Tax/service charge: allocated proportionally by subtotal.
- Rounding: app handles sen rounding and shows transparent final total.
- Organizer can override if the group agrees.

## Payment Approach

Use a Malaysian payment gateway that supports FPX and webhook callbacks. The app creates one payment request per friend after the split is confirmed. When the gateway webhook confirms payment, the app marks that friend as paid.

Important early constraint: platform should avoid holding pooled funds in version one. The safer MVP is to let organizer be the merchant/recipient where possible, or start with a gateway setup that clearly defines merchant settlement.

## What Not To Build Yet

- Full restaurant POS integration.
- Escrow or platform wallet.
- Multi-currency travel settlement.
- Native mobile app.
- Social feed or group chat.
- Complex debt netting across multiple trips.

## Biggest Risks

- Payment complexity may slow MVP if gateway onboarding requires business verification.
- OCR receipt parsing can be unreliable with messy receipts, so manual correction must be smooth.
- Friends may not want to create accounts just to pay RM20 to RM50.
- If organizer must be a registered merchant, casual consumer use may need a different payment model.

## Validation Questions

- Will one organizer in a group actually take the time to upload and correct a receipt?
- Do friends trust a payment link for casual split bills?
- Is FPX acceptable for small social payments, or do users expect DuitNow/e-wallet first?
- Can the app reduce argument and confusion enough that people use it again?

## First Prototype

Build a mobile-first web app with:

- Create session.
- Manual receipt item entry first, OCR later.
- Claim item flow through shared link.
- Shared item selection.
- Automatic total calculation with service charge/tax.
- Mock FPX payment state.
- Organizer dashboard showing paid and pending friends.

After the flow feels right, replace mock payment with one real FPX gateway integration.

## The Assignment

Before building payment, interview or test with 5 real groups who recently split a meal or trip cost. Show them a clickable prototype and ask them to perform one task: claim items, split shared items, and pay the organizer. Watch where they hesitate. The make-or-break signal is whether the organizer says, "This is easier than doing it in WhatsApp plus calculator."

