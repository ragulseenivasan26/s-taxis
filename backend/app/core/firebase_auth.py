"""
Firebase ID token verification.

Every protected FastAPI route depends on `get_current_user`, which:
1. Reads the `Authorization: Bearer <firebase_id_token>` header.
2. Verifies it against Firebase (signature, expiry, project match).
3. Returns the decoded token (contains uid, email, and any custom claims
   such as `role` = "passenger" | "driver").

The client (Flutter) is responsible for obtaining this ID token from
Firebase Auth after sign-in and attaching it to every API request.
"""
import os
from typing import Optional

import firebase_admin
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth as firebase_auth, credentials

from app.core.config import get_settings

_bearer_scheme = HTTPBearer(auto_error=False)
_firebase_app: Optional[firebase_admin.App] = None


def is_initialized() -> bool:
    return _firebase_app is not None


def init_firebase() -> None:
    """Call once on app startup."""
    global _firebase_app
    if _firebase_app is not None:
        return
    settings = get_settings()
    cred_path = settings.firebase_service_account_path
    if not os.path.exists(cred_path):
        # Don't crash app startup in dev if the credential file isn't
        # present yet — auth-protected routes will fail clearly instead of
        # the whole server refusing to boot. But make it LOUD in the logs,
        # since a silent skip here is exactly what caused confusion before:
        # every Firebase-dependent call fails with a cryptic
        # "default Firebase app does not exist" error instead of pointing
        # at the actual cause.
        print(
            f"\n*** WARNING: Firebase service account not found at "
            f"'{os.path.abspath(cred_path)}' (resolved from "
            f"FIREBASE_SERVICE_ACCOUNT_PATH='{cred_path}', cwd="
            f"'{os.getcwd()}'). Firebase Auth will NOT work until this is "
            f"fixed — every sign-in and every /users, /bookings call will "
            f"fail. ***\n"
        )
        return
    cred = credentials.Certificate(cred_path)
    _firebase_app = firebase_admin.initialize_app(cred)


async def get_current_user(
    credentials_: HTTPAuthorizationCredentials = Depends(_bearer_scheme),
) -> dict:
    if credentials_ is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token.",
        )

    raw_token = credentials_.credentials
    if raw_token.startswith("stx."):
        from app.services.credential_service import verify_session_token

        session_payload = verify_session_token(raw_token)
        if session_payload is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired S-TAXI session token.",
            )
        decoded = {
            "uid": session_payload["uid"],
            "user_id": session_payload.get("user_id"),
            "role": session_payload.get("role"),
        }
    else:
        if _firebase_app is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=(
                    "Firebase is not configured on the server. Set "
                    "FIREBASE_SERVICE_ACCOUNT_PATH in .env."
                ),
            )
        try:
            decoded = firebase_auth.verify_id_token(raw_token)
        except Exception as exc:  # noqa: BLE001 - surfaced to client as 401
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Invalid or expired token: {exc}",
            ) from exc

    # The ID token's "role" custom claim only reflects reality once the
    # client has force-refreshed its token after POST /users/me sets the
    # claim — a round trip that has repeatedly proven unreliable in testing
    # (role has shown up as missing even right after a successful refresh
    # call). The `profiles` row in Supabase is written in that SAME
    # request, synchronously, with no propagation step at all, so treat it
    # as the authoritative source and overlay it here. This makes the
    # user's role correct on the very next request after sign-up
    # regardless of client-side token refresh timing.
    try:
        from app.core.supabase_client import get_supabase

        result = (
            get_supabase()
            .table("profiles")
            .select("role")
            .eq("id", decoded.get("uid"))
            .limit(1)
            .execute()
        )
        if result is not None and result.data:
            role = result.data[0].get("role")
            if role:
                decoded["role"] = role
    except Exception as exc:
        print(f"SUPABASE PROFILE LOOKUP FAILED: {exc}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not retrieve your user profile from the database."
    ) from exc
    return decoded


def require_role(role: str):
    """Dependency factory: require_role("driver") / require_role("passenger")."""

    async def _checker(user: dict = Depends(get_current_user)) -> dict:
        if user.get("role") != role:
            # Diagnostic detail (temporary): show exactly what role (if any)
            # was found on the presented ID token, so a 403 here tells us
            # whether the custom claim is missing entirely (None - token was
            # never refreshed after the claim was set, or the claim was
            # never set) or set to something unexpected (a typo'd role
            # value, wrong casing, etc).
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"This endpoint requires the '{role}' role. "
                    f"Found role={user.get('role')!r} on this token "
                    f"(uid={user.get('uid')!r})."
                ),
            )
        return user

    return _checker