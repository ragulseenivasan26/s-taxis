"""
Generates, stores, and verifies email-OTP codes.

Codes are hashed (never stored or logged in plain text) in a dedicated
Supabase table (`email_otps` — see supabase_schema.sql). A code is single-use
and expires after `settings.email_otp_expiry_minutes`.
"""
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from app.core.config import get_settings
from app.core.supabase_client import get_supabase


def _hash_code(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def generate_and_store_otp(email: str) -> str:
    """Creates a fresh 6-digit code, stores its hash, returns the plain code
    (caller is responsible for emailing it — never persisted in plain text)."""
    settings = get_settings()
    code = f"{secrets.randbelow(1_000_000):06d}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.email_otp_expiry_minutes)

    supabase = get_supabase()
    # One active code per email: delete any previous unused ones first.
    supabase.table("email_otps").delete().eq("email", email).execute()
    supabase.table("email_otps").insert(
        {
            "email": email,
            "code_hash": _hash_code(code),
            "expires_at": expires_at.isoformat(),
            "attempts": 0,
        }
    ).execute()
    return code


def verify_otp(email: str, code: str) -> bool:
    supabase = get_supabase()
    result = (
        supabase.table("email_otps")
        .select("*")
        .eq("email", email)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not result.data:
        return False

    row = result.data[0]
    expires_at = datetime.fromisoformat(row["expires_at"])
    if expires_at < datetime.now(timezone.utc):
        return False
    if row.get("attempts", 0) >= 5:
        return False  # too many wrong tries — force a fresh code

    supabase.table("email_otps").update({"attempts": row.get("attempts", 0) + 1}).eq(
        "email", email
    ).execute()

    if row["code_hash"] != _hash_code(code):
        return False

    # Correct code — consume it so it can't be replayed.
    supabase.table("email_otps").delete().eq("email", email).execute()
    return True
