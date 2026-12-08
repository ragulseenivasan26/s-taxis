from pydantic import BaseModel, EmailStr, Field

from app.models.enums import UserRole


class EmailOtpRequest(BaseModel):
    email: EmailStr


class EmailOtpVerify(BaseModel):
    email: EmailStr
    code: str


class EmailOtpVerifyResponse(BaseModel):
    firebase_custom_token: str


class CredentialRegisterRequest(BaseModel):
    user_id: str = Field(..., min_length=3, max_length=32)
    password: str = Field(..., min_length=4, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=80)
    phone_number: str = Field(..., min_length=8, max_length=20)
    role: UserRole
    license_number: str | None = None


class CredentialLoginRequest(BaseModel):
    user_id: str = Field(..., min_length=3, max_length=32)
    password: str = Field(..., min_length=4, max_length=128)
    role: UserRole


class CredentialAuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    uid: str
    user_id: str
    full_name: str
    phone_number: str
    role: UserRole
