"""
Payment verification & UPI intent service (unblocks PAYMENT_NOTES.md).

Supports three verification modes seamlessly:
1. Direct UPI QR / Deep-Link + 12-digit UTR submission by passenger ->
   verified by driver/admin or automated bank reconciliation.
2. Payment aggregator / bank webhook verification (signature-checked hook).
3. Cash collection confirmed explicitly by the assigned driver at trip end.
"""
from datetime import datetime, timezone
import hashlib
import hmac
import re
from urllib.parse import quote

from app.core.config import get_settings
from app.models.enums import PaymentStatus

UTR_PATTERN = re.compile(r"^[A-Za-z0-9]{8,32}$")


def build_upi_intent(booking_id: str, amount: float) -> dict:
    settings = get_settings()
    vpa = settings.business_upi_vpa or "staxi.kovilpatti@okaxis"
    merchant = "S-TAXI Kovilpatti"
    short_id = booking_id.replace("-", "")[:12].upper()
    tx_ref = f"STX{short_id}"
    formatted_amount = f"{amount:.2f}"
    note = f"S-TAXI Ride {short_id}"

    upi_uri = (
        f"upi://pay?pa={quote(vpa)}"
        f"&pn={quote(merchant)}"
        f"&tr={quote(tx_ref)}"
        f"&tn={quote(note)}"
        f"&am={formatted_amount}"
        f"&cu=INR"
    )
    return {
        "upi_vpa": vpa,
        "merchant_name": merchant,
        "transaction_ref": tx_ref,
        "upi_intent_uri": upi_uri,
        "amount": round(amount, 2),
    }


def validate_utr(utr_number: str) -> str:
    cleaned = utr_number.strip().upper()
    if not UTR_PATTERN.match(cleaned):
        raise ValueError("UTR / UPI reference must be 8–32 alphanumeric characters.")
    return cleaned


def verify_webhook_signature(payload_str: str, signature: str | None, secret: str) -> bool:
    """Constant-time HMAC-SHA256 verification for bank/aggregator webhooks."""
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode(), payload_str.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def next_payment_status(approve: bool, method: str) -> PaymentStatus:
    if not approve:
        return PaymentStatus.failed
    return PaymentStatus.cash_collected if method == "cash" else PaymentStatus.verified
