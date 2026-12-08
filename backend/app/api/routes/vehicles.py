from fastapi import APIRouter, Depends, HTTPException

from app.core.firebase_auth import require_role
from app.core.supabase_client import get_supabase
from app.schemas.vehicles import VehicleCreate, VehicleOut

router = APIRouter(prefix="/vehicles", tags=["vehicles"])


@router.post("/", response_model=VehicleOut)
async def register_vehicle(
    vehicle: VehicleCreate,
    user: dict = Depends(require_role("driver")),
):
    """
    Driver self-registers a vehicle.
    """
    supabase = get_supabase()
    row = {**vehicle.model_dump(), "driver_id": user["uid"], "is_approved": True}
    result = supabase.table("vehicles").insert(row).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Could not register vehicle.")

    # Auto-set active_vehicle_id if driver doesn't have one yet
    supabase.table("driver_profiles").upsert(
        {"driver_id": user["uid"], "active_vehicle_id": result.data[0]["id"]},
        on_conflict="driver_id",
    ).execute()
    return result.data[0]


@router.get("/mine", response_model=list[VehicleOut])
async def my_vehicles(user: dict = Depends(require_role("driver"))):
    supabase = get_supabase()
    result = (
        supabase.table("vehicles")
        .select("*")
        .eq("driver_id", user["uid"])
        .order("created_at", desc=True)
        .execute()
    )
    return result.data or []


@router.delete("/{vehicle_id}")
async def delete_vehicle(vehicle_id: str, user: dict = Depends(require_role("driver"))):
    supabase = get_supabase()
    res = (
        supabase.table("vehicles")
        .delete()
        .eq("id", vehicle_id)
        .eq("driver_id", user["uid"])
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Vehicle not found.")
    return {"deleted": True, "id": vehicle_id}
