from fastapi import APIRouter, Depends, HTTPException

from app.core.firebase_auth import get_current_user
from app.core.supabase_client import get_supabase
from app.schemas.users import UserProfileCreate, UserProfileOut

router = APIRouter(prefix="/users", tags=["users"])


@router.post("/me", response_model=UserProfileOut)
async def create_or_update_my_profile(
    profile: UserProfileCreate,
    user: dict = Depends(get_current_user),
):
    """
    Called right after first Firebase sign-in to create the passenger/driver
    profile row. `user["uid"]` is the trusted Firebase UID — never take an
    id from the request body for who the caller is.
    """
    supabase = get_supabase()
    row = {
        "id": user["uid"],
        "full_name": profile.full_name,
        "phone_number": profile.phone_number,
        "email": user.get("email"),
        "role": profile.role.value,
    }
    result = supabase.table("profiles").upsert(row).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Could not save profile.")
    return result.data[0]


@router.get("/me", response_model=UserProfileOut)
async def get_my_profile(user: dict = Depends(get_current_user)):
    supabase = get_supabase()
    result = supabase.table("profiles").select("*").eq("id", user["uid"]).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found.")
    return result.data
