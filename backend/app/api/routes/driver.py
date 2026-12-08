from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from app.core.firebase_auth import require_role
from app.core.supabase_client import get_supabase
from app.models.enums import BookingStatus, DriverAvailability, PaymentStatus
from app.schemas.bookings import BookingOut
from app.schemas.driver import (
    DriverAvailabilityUpdate,
    DriverDashboardOut,
    DriverStatusUpdate,
)
from app.services.booking_serializer import enrich_booking_rows
from app.services.payment_service import now_iso

router = APIRouter(prefix="/driver", tags=["driver"])


def _ensure_driver_profile(supabase, driver_id: str) -> dict:
    existing = (
        supabase.table("driver_profiles")
        .select("*")
        .eq("driver_id", driver_id)
        .limit(1)
        .execute()
    )
    if existing.data:
        return existing.data[0]
    created = (
        supabase.table("driver_profiles")
        .insert({"driver_id": driver_id, "availability": DriverAvailability.offline.value})
        .execute()
    )
    return created.data[0]


@router.get("/dashboard", response_model=DriverDashboardOut)
async def get_driver_dashboard(user: dict = Depends(require_role("driver"))):
    supabase = get_supabase()
    driver_id = user["uid"]

    profile_res = (
        supabase.table("profiles").select("*").eq("id", driver_id).single().execute()
    )
    if not profile_res.data:
        raise HTTPException(status_code=404, detail="Driver profile not found.")
    profile = profile_res.data
    stats = _ensure_driver_profile(supabase, driver_id)

    completed_res = (
        supabase.table("bookings")
        .select("paid_amount, estimated_fare, completed_at, created_at")
        .eq("driver_id", driver_id)
        .eq("status", BookingStatus.completed.value)
        .execute()
    )
    today_prefix = datetime.now(timezone.utc).date().isoformat()
    total_earnings = 0.0
    today_earnings = 0.0
    for row in completed_res.data or []:
        amt = float(row.get("paid_amount") or row.get("estimated_fare") or 0)
        total_earnings += amt
        ts = row.get("completed_at") or row.get("created_at") or ""
        if ts.startswith(today_prefix):
            today_earnings += amt

    pending_res = (
        supabase.table("bookings")
        .select("id")
        .eq("status", BookingStatus.searching_driver.value)
        .is_("driver_id", "null")
        .execute()
    )

    return DriverDashboardOut(
        driver_id=driver_id,
        full_name=profile["full_name"],
        phone_number=profile["phone_number"],
        availability=stats.get("availability") or DriverAvailability.offline.value,
        active_vehicle_id=stats.get("active_vehicle_id"),
        avg_rating=float(stats.get("avg_rating") or 5.0),
        total_ratings=int(stats.get("total_ratings") or 0),
        total_trips=int(stats.get("total_trips") or 0),
        today_earnings=round(today_earnings, 2),
        total_earnings=round(total_earnings, 2),
        pending_requests_count=len(pending_res.data or []),
    )


@router.post("/availability", response_model=DriverDashboardOut)
async def update_availability(
    payload: DriverAvailabilityUpdate,
    user: dict = Depends(require_role("driver")),
):
    supabase = get_supabase()
    driver_id = user["uid"]
    _ensure_driver_profile(supabase, driver_id)

    update_data: dict = {
        "availability": payload.availability.value,
        "updated_at": now_iso(),
    }
    if payload.active_vehicle_id is not None:
        veh = (
            supabase.table("vehicles")
            .select("id")
            .eq("id", payload.active_vehicle_id)
            .eq("driver_id", driver_id)
            .limit(1)
            .execute()
        )
        if not veh.data:
            raise HTTPException(status_code=404, detail="Selected vehicle not found.")
        update_data["active_vehicle_id"] = payload.active_vehicle_id

    supabase.table("driver_profiles").update(update_data).eq("driver_id", driver_id).execute()

    if payload.lat is not None and payload.lng is not None:
        supabase.table("driver_locations").upsert(
            {
                "driver_id": driver_id,
                "lat": payload.lat,
                "lng": payload.lng,
                "updated_at": now_iso(),
            },
            on_conflict="driver_id",
        ).execute()

    return await get_driver_dashboard(user=user)


@router.get("/requests", response_model=list[BookingOut])
async def list_incoming_requests(user: dict = Depends(require_role("driver"))):
    """Returns open searching_driver bookings filtered by driver's active vehicle type (if set)."""
    supabase = get_supabase()
    stats = _ensure_driver_profile(supabase, user["uid"])

    vehicle_type_filter = None
    if stats.get("active_vehicle_id"):
        v_res = (
            supabase.table("vehicles")
            .select("vehicle_type")
            .eq("id", stats["active_vehicle_id"])
            .limit(1)
            .execute()
        )
        if v_res.data:
            vehicle_type_filter = v_res.data[0]["vehicle_type"]

    query = (
        supabase.table("bookings")
        .select("*")
        .eq("status", BookingStatus.searching_driver.value)
        .is_("driver_id", "null")
        .order("created_at", desc=True)
    )
    if vehicle_type_filter:
        query = query.eq("vehicle_type", vehicle_type_filter)
    res = query.limit(30).execute()
    return enrich_booking_rows(supabase, res.data or [])


@router.get("/active-booking", response_model=BookingOut | None)
async def get_active_booking(user: dict = Depends(require_role("driver"))):
    supabase = get_supabase()
    res = (
        supabase.table("bookings")
        .select("*")
        .eq("driver_id", user["uid"])
        .in_(
            "status",
            [
                BookingStatus.driver_assigned.value,
                BookingStatus.driver_en_route.value,
                BookingStatus.trip_in_progress.value,
            ],
        )
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not res.data:
        return None
    return enrich_booking_rows(supabase, [res.data[0]])[0]


@router.post("/bookings/{booking_id}/accept", response_model=BookingOut)
async def accept_booking(booking_id: str, user: dict = Depends(require_role("driver"))):
    supabase = get_supabase()
    driver_id = user["uid"]
    stats = _ensure_driver_profile(supabase, driver_id)

    vehicle_id = stats.get("active_vehicle_id")
    if not vehicle_id:
        vehicles = (
            supabase.table("vehicles")
            .select("id")
            .eq("driver_id", driver_id)
            .limit(1)
            .execute()
        )
        if not vehicles.data:
            raise HTTPException(
                status_code=400, detail="Register a vehicle before accepting rides."
            )
        vehicle_id = vehicles.data[0]["id"]

    existing = supabase.table("bookings").select("*").eq("id", booking_id).single().execute()
    row = existing.data
    if not row:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if row["status"] != BookingStatus.searching_driver.value or row.get("driver_id"):
        raise HTTPException(status_code=409, detail="Booking is no longer available.")

    updated = (
        supabase.table("bookings")
        .update(
            {
                "driver_id": driver_id,
                "vehicle_id": vehicle_id,
                "status": BookingStatus.driver_assigned.value,
                "accepted_at": now_iso(),
            }
        )
        .eq("id", booking_id)
        .eq("status", BookingStatus.searching_driver.value)
        .execute()
    )
    if not updated.data:
        raise HTTPException(status_code=409, detail="Booking was claimed by another driver.")

    supabase.table("driver_profiles").update(
        {
            "availability": DriverAvailability.on_trip.value,
            "active_vehicle_id": vehicle_id,
            "updated_at": now_iso(),
        }
    ).eq("driver_id", driver_id).execute()

    return enrich_booking_rows(supabase, [updated.data[0]])[0]


@router.post("/bookings/{booking_id}/status", response_model=BookingOut)
async def update_booking_status(
    booking_id: str,
    payload: DriverStatusUpdate,
    user: dict = Depends(require_role("driver")),
):
    supabase = get_supabase()
    driver_id = user["uid"]

    existing = (
        supabase.table("bookings")
        .select("*")
        .eq("id", booking_id)
        .eq("driver_id", driver_id)
        .single()
        .execute()
    )
    row = existing.data
    if not row:
        raise HTTPException(status_code=404, detail="Assigned booking not found.")

    current = BookingStatus(row["status"])
    target = payload.status
    allowed_next = {
        BookingStatus.driver_assigned: {BookingStatus.driver_en_route},
        BookingStatus.driver_en_route: {BookingStatus.trip_in_progress},
        BookingStatus.trip_in_progress: {BookingStatus.completed},
    }
    if target not in allowed_next.get(current, set()):
        raise HTTPException(
            status_code=400,
            detail=f"Cannot transition booking from '{current.value}' to '{target.value}'.",
        )

    update_fields: dict = {"status": target.value}
    if target == BookingStatus.driver_en_route:
        update_fields["arrived_at"] = now_iso()
    elif target == BookingStatus.trip_in_progress:
        expected_otp = row.get("ride_otp")
        if expected_otp and payload.ride_otp != expected_otp:
            raise HTTPException(status_code=400, detail="Invalid 4-digit ride OTP.")
        update_fields["started_at"] = now_iso()
    elif target == BookingStatus.completed:
        update_fields["completed_at"] = now_iso()
        update_fields["paid_amount"] = row.get("estimated_fare")
        if row.get("payment_method") == "cash" and row.get("payment_status") == "pending":
            update_fields["payment_status"] = PaymentStatus.cash_collected.value

    updated = (
        supabase.table("bookings").update(update_fields).eq("id", booking_id).execute()
    )
    if not updated.data:
        raise HTTPException(status_code=500, detail="Could not update booking status.")

    if target == BookingStatus.completed:
        stats = _ensure_driver_profile(supabase, driver_id)
        supabase.table("driver_profiles").update(
            {
                "availability": DriverAvailability.online.value,
                "total_trips": int(stats.get("total_trips") or 0) + 1,
                "updated_at": now_iso(),
            }
        ).eq("driver_id", driver_id).execute()

    return enrich_booking_rows(supabase, [updated.data[0]])[0]
