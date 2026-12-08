from pydantic import BaseModel, EmailStr

from app.models.enums import UserRole


class UserProfileCreate(BaseModel):
    full_name: str
    phone_number: str
    role: UserRole


class UserProfileOut(BaseModel):
    id: str
    full_name: str
    phone_number: str
    email: EmailStr | None = None
    role: UserRole


class DriverProfileCreate(BaseModel):
    license_number: str
    license_expiry: str


class DriverProfileOut(DriverProfileCreate):
    user_id: str
    is_verified: bool = False