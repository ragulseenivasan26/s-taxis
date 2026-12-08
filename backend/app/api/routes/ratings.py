from fastapi import APIRouter, Depends, HTTPException

from app.core.firebase_auth import get_current_user, require_role
from app.core.supabase_client import get_supabase
from app.models.enums import BookingStatus
from app.schemas.ratings import DriverRatingSummary, RatingCreate, RatingOut

router = APIRouter(prefix="/ratings", tags=["ratings"])


@router.post("/", response_model=RatingOut)
async def submit_rating(
    payload: RatingCreate,
    user: dict = Depends(require_role("passenger")),
):
    supabase = get_supabase()
    booking_res = (
        supabase.table("bookings")
        .select("*")
        .eq("id", payload.booking_id)
        .eq("passenger_id", user["uid"])
        .single()
        .execute()
    )
    booking = booking_res.data
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if booking["status"] != BookingStatus.completed.value:
        raise HTTPException(
            status_code=400, detail="You can only rate completed trips."
        )
    driver_id = booking.get("driver_id") or "mock-driver"

    existing = (
        supabase.table("ratings")
        .select("id")
        .eq("booking_id", payload.booking_id)
        .limit(1)
        .execute()
    )
    if existing.data:
        raise HTTPException(status_code=409, detail="This trip has already been rated.")

    insert_res = (
        supabase.table("ratings")
        .insert(
            {
                "booking_id": payload.booking_id,
                "passenger_id": user["uid"],
                "driver_id": driver_id,
                "rating": payload.rating,
                "tags": payload.tags,
                "comment": payload.comment,
            }
        )
        .execute()
    )
    if not insert_res.data:
        raise HTTPException(status_code=500, detail="Could not save rating.")

    # Recompute driver's average rating if it's a real driver profile
    if booking.get("driver_id"):
        all_ratings = (
            supabase.table("ratings")
            .select("rating")
            .eq("driver_id", booking["driver_id"])
            .execute()
        )
        scores = [r["rating"] for r in (all_ratings.data or [])]
        if scores:
            avg = round(sum(scores) / len(scores), 2)
            supabase.table("driver_profiles").upsert(
                {
                    "driver_id": booking["driver_id"],
                    "avg_rating": avg,
                    "total_ratings": len(scores),
                },
                on_conflict="driver_id",
            ).execute()

    return RatingOut(**insert_res.data[0])


@router.get("/driver/{driver_id}", response_model=DriverRatingSummary)
async def get_driver_ratings(
    driver_id: str,
    user: dict = Depends(get_current_user),
):
    supabase = get_supabase()
    res = (
        supabase.table("ratings")
        .select("*")
        .eq("driver_id", driver_id)
        .order("created_at", desc=True)
        .limit(50)
        .execute()
    )
    rows = res.data or []
    breakdown = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
    for r in rows:
        score = int(r["rating"])
        if score in breakdown:
            breakdown[score] += 1

    total = len(rows)
    avg = round(sum(r["rating"] for r in rows) / total, 2) if total else 5.0
    return DriverRatingSummary(
        driver_id=driver_id,
        avg_rating=avg,
        total_ratings=total,
        breakdown=breakdown,
        recent_reviews=[RatingOut(**r) for r in rows[:10]],
    )
