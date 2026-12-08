# Payment module — on hold

The UPI payment + verification module is **intentionally not implemented**
in this initial scaffold, by agreement, so the rest of the app could get
built and tested without blocking on it.

## Why it's blocked

The PRD calls for direct UPI payment (no Razorpay) with the backend
verifying payment through "the company's UPI/bank verification mechanism."
A plain UPI deep-link (`upi://pay?...`) only returns a status string to the
*client app* — it is not a trustworthy signal for the backend, since it can
be spoofed, lost if the app crashes, or report a status before settlement
actually completes. Automatic booking confirmation needs a server-side
signal the backend gets independently of the client.

## Decision needed (pick one)

1. **Bank merchant-collection API/webhook** — if the business already has a
   current account with a bank that offers this (e.g. some ICICI/HDFC
   merchant products), the backend verifies against that.
2. **Non-Razorpay payment aggregator** (Cashfree, Instamojo, PayU, etc.) used
   purely for its payment-status webhook, while keeping the UPI-app
   checkout UX identical to what's in the PRD.
3. **Manual verification (MVP-only)** — booking sits in
   `payment_status = "pending"` until a driver/admin confirms the money
   landed. Simplest to build, but breaks "automatic" confirmation.

## What's already in place for whichever option is picked

- `bookings.payment_status` column exists (`supabase_schema.sql`)
- `BookingStatus` enum already has `payment_pending` / `payment_verified`
  states (`backend/app/models/enums.py`)
- `POST /bookings/` is stubbed with a 501 and a clear message, so wiring in
  the real payment step is the only thing needed to unblock it
- Fare calculation (`/bookings/estimate-fare`) is fully functional and
  independent of payment, so passenger-side UI work isn't blocked either

Once a mechanism is chosen, the work is: add a `payment_service.py` next to
`fare_service.py`, call it from `create_booking`, and move the booking to
`driver_assigned` once a payment webhook/confirmation comes in.
