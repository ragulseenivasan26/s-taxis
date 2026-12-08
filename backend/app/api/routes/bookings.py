import random

from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.firebase_auth import get_current_user, require_role
from app.core.supabase_client import get_supabase
from app.models.enums import BookingStatus, PaymentMethod, PaymentStatus, TripType, VehicleType
from app.schemas.bookings import BookingCreate, BookingOut, CancelRequest, FareEstimate
from app.services import fare_service, maps_service
from app.services.booking_serializer import enrich_booking_rows, row_to_booking_out

router = APIRouter(prefix="/bookings", tags=["bookings"])


async def _compute_fare(booking: BookingCreate) -> tuple[FareEstimate, list[list[float]]]:
    """Shared by /estimate-fare and create_booking: branches on trip_type
    since rental skips routing entirely (no destination to route to)."""
    if booking.trip_type == TripType.rental:
        if booking.rental_package is None:
            raise HTTPException(
                status_code=400, detail="rental_package is required for rental trips."
            )
        if booking.vehicle_type != VehicleType.sedan:
            raise HTTPException(
                status_code=400, detail="Rental packages are currently Sedan-only."
            )
        fare = fare_service.estimate_rental_fare(booking.rental_package)
        return fare, []

    if booking.destination is None or booking.destination_address is None:
        raise HTTPException(
            status_code=400, detail="destination is required for one-way and round-trip bookings."
        )
    try:
        route = await maps_service.get_route(booking.pickup, booking.destination)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    fare = fare_service.estimate_fare(
        route["distance_km"],
        route["duration_minutes"],
        booking.vehicle_type,
        trip_type=booking.trip_type,
        ac=booking.ac,
    )
    return fare, route["geometry"]


@router.post("/estimate-fare", response_model=FareEstimate)
async def estimate_fare(
    booking: BookingCreate,
    user: dict = Depends(require_role("passenger")),
):
    fare, geometry = await _compute_fare(booking)
    fare.route_geometry = geometry
    return fare


@router.get("/", response_model=list[BookingOut])
async def list_my_bookings(
    status: BookingStatus | None = None,
    trip_type: TripType | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: dict = Depends(get_current_user),
):
    """
    Booking history for the signed-in passenger or driver, sorted newest first.
    Enriched with driver/vehicle/passenger info and customer rating.
    """
    supabase = get_supabase()
    role_col = "driver_id" if user.get("role") == "driver" else "passenger_id"
    query = (
        supabase.table("bookings")
        .select("*")
        .eq(role_col, user["uid"])
        .order("created_at", desc=True)
    )
    if status is not None:
        query = query.eq("status", status.value)
    if trip_type is not None:
        query = query.eq("trip_type", trip_type.value)
    result = query.range(offset, offset + limit - 1).execute()
    return enrich_booking_rows(supabase, result.data or [])


@router.post("/", response_model=BookingOut)
async def create_booking(
    booking: BookingCreate,
    user: dict = Depends(require_role("passenger")),
):
    """
    Creates the booking row with server-computed fare and 4-digit ride OTP.
    Cash bookings enter `searching_driver` immediately; UPI bookings start at
    `payment_pending` (or can transition once UTR / webhook is submitted).
    """
    fare, _geometry = await _compute_fare(booking)
    ride_otp = f"{random.randint(1000, 9999)}"
    initial_status = (
        BookingStatus.payment_pending.value
        if booking.payment_method == PaymentMethod.upi
        else BookingStatus.searching_driver.value
    )

    supabase = get_supabase()
    row = {
        "passenger_id": user["uid"],
        "status": initial_status,
        "pickup_lat": booking.pickup.lat,
        "pickup_lng": booking.pickup.lng,
        "pickup_address": booking.pickup_address,
        "destination_lat": booking.destination.lat if booking.destination else None,
        "destination_lng": booking.destination.lng if booking.destination else None,
        "destination_address": booking.destination_address,
        "vehicle_type": booking.vehicle_type.value,
        "payment_method": booking.payment_method.value,
        "payment_status": PaymentStatus.pending.value,
        "trip_type": booking.trip_type.value,
        "ac": booking.ac,
        "rental_package": booking.rental_package.value if booking.rental_package else None,
        "estimated_fare": fare.estimated_fare,
        "ride_otp": ride_otp,
    }
    result = supabase.table("bookings").insert(row).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Could not create booking.")
    return row_to_booking_out(result.data[0])


@router.get("/{booking_id}", response_model=BookingOut)
async def get_booking(booking_id: str, user: dict = Depends(get_current_user)):
    supabase = get_supabase()
    result = supabase.table("bookings").select("*").eq("id", booking_id).single().execute()
    row = result.data
    if not row:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if row["passenger_id"] != user["uid"] and row.get("driver_id") != user["uid"]:
        raise HTTPException(status_code=403, detail="Not authorized to view this booking.")
    return enrich_booking_rows(supabase, [row])[0]


@router.post("/{booking_id}/mock-complete", response_model=BookingOut)
async def mock_complete_booking(booking_id: str, user: dict = Depends(require_role("passenger"))):
    """DEV/MOCK endpoint kept for backwards compatibility with older Flutter builds."""
    supabase = get_supabase()
    existing = (
        supabase.table("bookings")
        .select("*")
        .eq("id", booking_id)
        .eq("passenger_id", user["uid"])
        .single()
        .execute()
    )
    if not existing.data:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if existing.data["status"] in (BookingStatus.completed.value, BookingStatus.cancelled.value):
        raise HTTPException(status_code=409, detail="Booking is already finished.")

    update = {
        "status": BookingStatus.completed.value,
        "paid_amount": existing.data["estimated_fare"],
        "payment_status": PaymentStatus.cash_collected.value,
        "mock_driver_name": "Muthu Kumar",
        "mock_driver_phone": "+91 90000 00000",
        "mock_vehicle_number": "TN 69 AB 1234",
    }
    result = supabase.table("bookings").update(update).eq("id", booking_id).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Could not complete booking.")
    return row_to_booking_out(result.data[0])


@router.post("/{booking_id}/cancel", response_model=BookingOut)
async def cancel_booking(
    booking_id: str,
    payload: CancelRequest,
    user: dict = Depends(get_current_user),
):
    supabase = get_supabase()
    existing = supabase.table("bookings").select("*").eq("id", booking_id).single().execute()
    row = existing.data
    if not row:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if row["passenger_id"] != user["uid"] and row.get("driver_id") != user["uid"]:
        raise HTTPException(status_code=403, detail="Not authorized to cancel this booking.")
    if row["status"] in (BookingStatus.completed.value, BookingStatus.cancelled.value):
        raise HTTPException(status_code=409, detail="Booking is already finished.")

    result = (
        supabase.table("bookings")
        .update(
            {
                "status": BookingStatus.cancelled.value,
                "cancellation_reason": payload.reason,
            }
        )
        .eq("id", booking_id)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=500, detail="Could not cancel booking.")

    if row.get("driver_id"):
        supabase.table("driver_profiles").update({"availability": "online"}).eq(
            "driver_id", row["driver_id"]
        ).execute()

    return enrich_booking_rows(supabase, [result.data[0]])[0]
