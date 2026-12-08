from fastapi import APIRouter, Depends, HTTPException, Request

from app.core.config import get_settings
from app.core.firebase_auth import get_current_user, require_role
from app.core.supabase_client import get_supabase
from app.models.enums import BookingStatus, PaymentMethod, PaymentStatus
from app.schemas.payments import (
    PaymentTransactionOut,
    PaymentWebhookPayload,
    SubmitUtrRequest,
    UpiIntentResponse,
    VerifyPaymentRequest,
)
from app.services import payment_service

router = APIRouter(prefix="/payments", tags=["payments"])


def _get_authorized_booking(supabase, booking_id: str, user: dict) -> dict:
    res = supabase.table("bookings").select("*").eq("id", booking_id).single().execute()
    row = res.data
    if not row:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if row["passenger_id"] != user["uid"] and row.get("driver_id") != user["uid"]:
        raise HTTPException(status_code=403, detail="Not authorized for this booking.")
    return row


@router.post("/{booking_id}/upi-intent", response_model=UpiIntentResponse)
async def create_upi_intent(
    booking_id: str,
    user: dict = Depends(require_role("passenger")),
):
    supabase = get_supabase()
    booking = _get_authorized_booking(supabase, booking_id, user)
    if booking["passenger_id"] != user["uid"]:
        raise HTTPException(status_code=403, detail="Only the passenger can initiate UPI payment.")

    amount = float(booking.get("estimated_fare") or 0)
    intent = payment_service.build_upi_intent(booking_id, amount)

    supabase.table("payment_transactions").insert(
        {
            "booking_id": booking_id,
            "passenger_id": user["uid"],
            "method": PaymentMethod.upi.value,
            "amount": amount,
            "status": PaymentStatus.pending.value,
            "upi_vpa": intent["upi_vpa"],
            "upi_intent_uri": intent["upi_intent_uri"],
            "gateway_ref": intent["transaction_ref"],
        }
    ).execute()

    return UpiIntentResponse(
        booking_id=booking_id,
        amount=intent["amount"],
        upi_vpa=intent["upi_vpa"],
        merchant_name=intent["merchant_name"],
        transaction_ref=intent["transaction_ref"],
        upi_intent_uri=intent["upi_intent_uri"],
        payment_status=PaymentStatus(booking.get("payment_status") or "pending"),
    )


@router.post("/{booking_id}/submit-utr", response_model=PaymentTransactionOut)
async def submit_utr(
    booking_id: str,
    payload: SubmitUtrRequest,
    user: dict = Depends(require_role("passenger")),
):
    """Passenger submits the 12-digit UPI UTR reference after paying via GPay/PhonePe."""
    try:
        cleaned_utr = payment_service.validate_utr(payload.utr_number)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    supabase = get_supabase()
    booking = _get_authorized_booking(supabase, booking_id, user)
    if booking["passenger_id"] != user["uid"]:
        raise HTTPException(status_code=403, detail="Only the passenger can submit a UTR.")

    next_booking_status = booking["status"]
    if booking["status"] == BookingStatus.payment_pending.value:
        next_booking_status = BookingStatus.searching_driver.value

    supabase.table("bookings").update(
        {
            "payment_method": PaymentMethod.upi.value,
            "payment_status": PaymentStatus.utr_submitted.value,
            "upi_reference": cleaned_utr,
            "status": next_booking_status,
        }
    ).eq("id", booking_id).execute()

    tx_res = (
        supabase.table("payment_transactions")
        .insert(
            {
                "booking_id": booking_id,
                "passenger_id": user["uid"],
                "method": PaymentMethod.upi.value,
                "amount": float(booking.get("estimated_fare") or 0),
                "status": PaymentStatus.utr_submitted.value,
                "utr_number": cleaned_utr,
                "notes": "UTR submitted by passenger; awaiting driver/bank confirmation.",
            }
        )
        .execute()
    )
    return PaymentTransactionOut(**tx_res.data[0])


@router.post("/{booking_id}/verify", response_model=PaymentTransactionOut)
async def verify_booking_payment(
    booking_id: str,
    payload: VerifyPaymentRequest,
    user: dict = Depends(require_role("driver")),
):
    """Driver confirms cash collected or verifies passenger's UPI payment."""
    supabase = get_supabase()
    booking = _get_authorized_booking(supabase, booking_id, user)
    if booking.get("driver_id") != user["uid"]:
        raise HTTPException(status_code=403, detail="Only the assigned driver can verify payment.")

    new_status = payment_service.next_payment_status(payload.approve, booking["payment_method"])
    now = payment_service.now_iso()

    booking_update: dict = {"payment_status": new_status.value}
    if payload.approve:
        booking_update["paid_amount"] = float(booking.get("estimated_fare") or 0)
        if booking["status"] == BookingStatus.payment_pending.value:
            booking_update["status"] = BookingStatus.searching_driver.value

    supabase.table("bookings").update(booking_update).eq("id", booking_id).execute()

    tx_res = (
        supabase.table("payment_transactions")
        .insert(
            {
                "booking_id": booking_id,
                "passenger_id": booking["passenger_id"],
                "method": booking["payment_method"],
                "amount": float(booking.get("estimated_fare") or 0),
                "status": new_status.value,
                "utr_number": booking.get("upi_reference"),
                "verified_by": user["uid"],
                "verified_at": now,
                "notes": payload.notes or ("Verified by driver" if payload.approve else "Rejected by driver"),
            }
        )
        .execute()
    )
    return PaymentTransactionOut(**tx_res.data[0])


@router.post("/webhook")
async def payment_webhook(request: Request, payload: PaymentWebhookPayload):
    """
    Server-to-server webhook endpoint for bank merchant / payment aggregator
    reconciliation (Cashfree, ICICI/HDFC Merchant UPI, etc.).
    """
    settings = get_settings()
    if settings.payment_webhook_secret:
        raw_body = (await request.body()).decode("utf-8")
        if not payment_service.verify_webhook_signature(
            raw_body, payload.signature, settings.payment_webhook_secret
        ):
            raise HTTPException(status_code=401, detail="Invalid webhook signature.")

    supabase = get_supabase()
    booking_res = (
        supabase.table("bookings").select("*").eq("id", payload.booking_id).single().execute()
    )
    booking = booking_res.data
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    approved = payload.status.upper() == "SUCCESS"
    new_status = PaymentStatus.verified if approved else PaymentStatus.failed
    update_fields: dict = {
        "payment_status": new_status.value,
        "upi_reference": payload.utr_number or booking.get("upi_reference"),
    }
    if approved:
        update_fields["paid_amount"] = payload.amount
        if booking["status"] == BookingStatus.payment_pending.value:
            update_fields["status"] = BookingStatus.searching_driver.value

    supabase.table("bookings").update(update_fields).eq("id", payload.booking_id).execute()
    supabase.table("payment_transactions").insert(
        {
            "booking_id": payload.booking_id,
            "passenger_id": booking["passenger_id"],
            "method": PaymentMethod.upi.value,
            "amount": payload.amount,
            "status": new_status.value,
            "utr_number": payload.utr_number,
            "gateway_ref": payload.gateway_ref,
            "verified_at": payment_service.now_iso() if approved else None,
            "notes": f"Webhook status: {payload.status}",
        }
    ).execute()
    return {"received": True, "payment_status": new_status.value}


@router.get("/{booking_id}", response_model=list[PaymentTransactionOut])
async def get_booking_payments(
    booking_id: str,
    user: dict = Depends(get_current_user),
):
    supabase = get_supabase()
    _get_authorized_booking(supabase, booking_id, user)
    res = (
        supabase.table("payment_transactions")
        .select("*")
        .eq("booking_id", booking_id)
        .order("created_at", desc=True)
        .execute()
    )
    return [PaymentTransactionOut(**r) for r in (res.data or [])]
