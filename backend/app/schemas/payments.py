from pydantic import BaseModel, Field

from app.models.enums import PaymentMethod, PaymentStatus


class UpiIntentResponse(BaseModel):
    booking_id: str
    amount: float
    upi_vpa: str
    merchant_name: str
    transaction_ref: str
    upi_intent_uri: str
    payment_status: PaymentStatus


class SubmitUtrRequest(BaseModel):
    utr_number: str = Field(..., min_length=8, max_length=32)


class VerifyPaymentRequest(BaseModel):
    approve: bool = True
    notes: str | None = None


class PaymentTransactionOut(BaseModel):
    id: str
    booking_id: str
    passenger_id: str
    method: PaymentMethod
    amount: float
    status: PaymentStatus
    upi_vpa: str | None = None
    upi_intent_uri: str | None = None
    utr_number: str | None = None
    gateway_ref: str | None = None
    verified_by: str | None = None
    verified_at: str | None = None
    notes: str | None = None
    created_at: str


class PaymentWebhookPayload(BaseModel):
    booking_id: str
    gateway_ref: str
    utr_number: str | None = None
    amount: float
    status: str  # "SUCCESS" | "FAILED"
    signature: str | None = None
