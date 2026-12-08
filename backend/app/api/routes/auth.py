"""
Authentication endpoints:
1. Email-OTP login (Firebase custom token)
2. Separate Customer & Driver User ID + Password login/registration
"""
from fastapi import APIRouter, HTTPException
from firebase_admin import auth as firebase_auth

from app.core.supabase_client import get_supabase
from app.models.enums import UserRole
from app.schemas.auth import (
    CredentialAuthResponse,
    CredentialLoginRequest,
    CredentialRegisterRequest,
    EmailOtpRequest,
    EmailOtpVerify,
    EmailOtpVerifyResponse,
)
from app.services import credential_service, email_service, otp_service

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/email-otp/request")
async def request_email_otp(payload: EmailOtpRequest):
    code = otp_service.generate_and_store_otp(payload.email)
    try:
        email_service.send_otp_email(payload.email, code)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"Could not send OTP email: {exc}") from exc
    return {"message": "OTP sent."}


@router.post("/email-otp/verify", response_model=EmailOtpVerifyResponse)
async def verify_email_otp(payload: EmailOtpVerify):
    if not otp_service.verify_otp(payload.email, payload.code):
        raise HTTPException(status_code=401, detail="Invalid or expired code.")

    try:
        user = firebase_auth.get_user_by_email(payload.email)
    except firebase_auth.UserNotFoundError:
        user = firebase_auth.create_user(email=payload.email, email_verified=True)

    custom_token = firebase_auth.create_custom_token(user.uid)
    return EmailOtpVerifyResponse(firebase_custom_token=custom_token.decode("utf-8"))


@router.post("/credentials/register", response_model=CredentialAuthResponse)
async def register_with_credentials(payload: CredentialRegisterRequest):
    """
    Create a separate Customer (`passenger`) or Driver (`driver`) account
    with a dedicated User ID and Password.
    """
    try:
        clean_user_id = credential_service.normalize_user_id(payload.user_id)
        pw_hash = credential_service.hash_password(payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    supabase = get_supabase()
    existing = (
        supabase.table("user_credentials")
        .select("user_id")
        .eq("user_id", clean_user_id)
        .limit(1)
        .execute()
    )
    if existing.data:
        raise HTTPException(status_code=409, detail="User ID is already taken.")

    profile_id = f"{payload.role.value}:{clean_user_id}"
    supabase.table("profiles").upsert(
        {
            "id": profile_id,
            "full_name": payload.full_name.strip(),
            "phone_number": payload.phone_number.strip(),
            "role": payload.role.value,
        },
        on_conflict="id",
    ).execute()

    supabase.table("user_credentials").insert(
        {
            "user_id": clean_user_id,
            "profile_id": profile_id,
            "role": payload.role.value,
            "password_hash": pw_hash,
        }
    ).execute()

    if payload.role == UserRole.driver:
        supabase.table("driver_profiles").upsert(
            {
                "driver_id": profile_id,
                "license_number": payload.license_number,
                "availability": "offline",
            },
            on_conflict="driver_id",
        ).execute()

    token = credential_service.issue_session_token(
        profile_id, clean_user_id, payload.role.value
    )
    return CredentialAuthResponse(
        access_token=token,
        uid=profile_id,
        user_id=clean_user_id,
        full_name=payload.full_name.strip(),
        phone_number=payload.phone_number.strip(),
        role=payload.role,
    )


@router.post("/credentials/login", response_model=CredentialAuthResponse)
async def login_with_credentials(payload: CredentialLoginRequest):
    """
    Sign in with User ID + Password. Enforces portal role separation so a
    Customer cannot sign into the Driver portal and vice versa.
    """
    try:
        clean_user_id = credential_service.normalize_user_id(payload.user_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    supabase = get_supabase()
    cred_res = (
        supabase.table("user_credentials")
        .select("*")
        .eq("user_id", clean_user_id)
        .limit(1)
        .execute()
    )
    if not cred_res.data:
        raise HTTPException(status_code=401, detail="Invalid User ID or password.")

    cred = cred_res.data[0]
    if not credential_service.verify_password(payload.password, cred["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid User ID or password.")

    if cred["role"] != payload.role.value:
        expected_label = "Driver" if payload.role == UserRole.driver else "Customer"
        actual_label = "Driver" if cred["role"] == "driver" else "Customer"
        raise HTTPException(
            status_code=403,
            detail=f"Account '{clean_user_id}' is registered as {actual_label}, not {expected_label}.",
        )

    prof_res = (
        supabase.table("profiles")
        .select("*")
        .eq("id", cred["profile_id"])
        .single()
        .execute()
    )
    profile = prof_res.data or {}
    token = credential_service.issue_session_token(
        cred["profile_id"], clean_user_id, cred["role"]
    )
    return CredentialAuthResponse(
        access_token=token,
        uid=cred["profile_id"],
        user_id=clean_user_id,
        full_name=profile.get("full_name", clean_user_id),
        phone_number=profile.get("phone_number", ""),
        role=UserRole(cred["role"]),
    )
