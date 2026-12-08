"""
Password hashing and signed HMAC session tokens for separate Customer & Driver
User ID + Password authentication.
"""
import base64
import hashlib
import hmac
import json
import re
import secrets
import time

from app.core.config import get_settings

USER_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_.-]{3,32}$")


def normalize_user_id(user_id: str) -> str:
    cleaned = user_id.strip().lower()
    if not USER_ID_PATTERN.match(cleaned):
        raise ValueError(
            "User ID must be 3-32 characters (letters, numbers, _, ., -)."
        )
    return cleaned


def hash_password(password: str) -> str:
    if len(password) < 4:
        raise ValueError("Password must be at least 4 characters.")
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000
    ).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000
    ).hex()
    return hmac.compare_digest(digest, expected_hex)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def issue_session_token(uid: str, user_id: str, role: str) -> str:
    settings = get_settings()
    exp = int(time.time()) + settings.auth_token_expiry_hours * 3600
    payload = {"uid": uid, "user_id": user_id, "role": role, "exp": exp}
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(
        settings.auth_token_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    return f"stx.{payload_b64}.{sig}"


def verify_session_token(token: str) -> dict | None:
    if not token.startswith("stx."):
        return None
    parts = token.split(".")
    if len(parts) != 3:
        return None
    _, payload_b64, sig = parts
    settings = get_settings()
    expected_sig = hmac.new(
        settings.auth_token_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(sig, expected_sig):
        return None
    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:  # noqa: BLE001
        return None
    if int(payload.get("exp", 0)) < int(time.time()):
        return None
    return payload
