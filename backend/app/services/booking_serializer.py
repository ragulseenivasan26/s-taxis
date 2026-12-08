"""Shared row-to-schema serialization & enrichment for bookings."""
from app.models.enums import PaymentStatus, TripType
from app.schemas.bookings import BookingOut


def row_to_booking_out(
    row: dict,
    *,
    driver_profile: dict | None = None,
    driver_stats: dict | None = None,
    vehicle: dict | None = None,
    passenger_profile: dict | None = None,
    rating: dict | None = None,
) -> BookingOut:
    destination = None
    if row.get("destination_lat") is not None and row.get("destination_lng") is not None:
        destination = {"lat": row["destination_lat"], "lng": row["destination_lng"]}

    driver_name = (
        driver_profile.get("full_name") if driver_profile else None
    ) or row.get("mock_driver_name")
    driver_phone = (
        driver_profile.get("phone_number") if driver_profile else None
    ) or row.get("mock_driver_phone")
    vehicle_number = (
        vehicle.get("registration_number") if vehicle else None
    ) or row.get("mock_vehicle_number")
    vehicle_label = (
        f"{vehicle.get('color', '')} {vehicle.get('make', '')} {vehicle.get('model', '')}".strip()
        if vehicle
        else None
    )

    return BookingOut(
        id=row["id"],
        passenger_id=row["passenger_id"],
        driver_id=row.get("driver_id"),
        vehicle_id=row.get("vehicle_id"),
        status=row["status"],
        pickup={"lat": row["pickup_lat"], "lng": row["pickup_lng"]},
        pickup_address=row["pickup_address"],
        destination=destination,
        destination_address=row.get("destination_address"),
        vehicle_type=row["vehicle_type"],
        trip_type=row.get("trip_type") or TripType.one_way.value,
        ac=bool(row.get("ac", False)),
        rental_package=row.get("rental_package"),
        payment_method=row["payment_method"],
        payment_status=row.get("payment_status") or PaymentStatus.pending.value,
        upi_reference=row.get("upi_reference"),
        estimated_fare=float(row.get("estimated_fare") or 0),
        paid_amount=float(row["paid_amount"]) if row.get("paid_amount") is not None else None,
        ride_otp=row.get("ride_otp"),
        cancellation_reason=row.get("cancellation_reason"),
        driver_name=driver_name,
        driver_phone=driver_phone,
        vehicle_number=vehicle_number,
        vehicle_label=vehicle_label or None,
        driver_avg_rating=(
            float(driver_stats["avg_rating"])
            if driver_stats and driver_stats.get("avg_rating") is not None
            else None
        ),
        passenger_name=passenger_profile.get("full_name") if passenger_profile else None,
        passenger_phone=passenger_profile.get("phone_number") if passenger_profile else None,
        rating_score=rating.get("rating") if rating else None,
        rating_comment=rating.get("comment") if rating else None,
        rating_tags=list(rating.get("tags") or []) if rating else [],
        mock_driver_name=row.get("mock_driver_name"),
        mock_driver_phone=row.get("mock_driver_phone"),
        mock_vehicle_number=row.get("mock_vehicle_number"),
        accepted_at=row.get("accepted_at"),
        arrived_at=row.get("arrived_at"),
        started_at=row.get("started_at"),
        completed_at=row.get("completed_at"),
        created_at=row["created_at"],
    )


def enrich_booking_rows(supabase, rows: list[dict]) -> list[BookingOut]:
    """Batch-fetch related profiles, vehicles, driver stats, and ratings."""
    if not rows:
        return []

    booking_ids = [r["id"] for r in rows]
    profile_ids = list(
        {
            pid
            for r in rows
            for pid in (r.get("passenger_id"), r.get("driver_id"))
            if pid
        }
    )
    driver_ids = list({r["driver_id"] for r in rows if r.get("driver_id")})
    vehicle_ids = list({r["vehicle_id"] for r in rows if r.get("vehicle_id")})

    profiles_by_id: dict[str, dict] = {}
    if profile_ids:
        res = supabase.table("profiles").select("*").in_("id", profile_ids).execute()
        profiles_by_id = {p["id"]: p for p in (res.data or [])}

    driver_stats_by_id: dict[str, dict] = {}
    if driver_ids:
        res = supabase.table("driver_profiles").select("*").in_("driver_id", driver_ids).execute()
        driver_stats_by_id = {d["driver_id"]: d for d in (res.data or [])}

    vehicles_by_id: dict[str, dict] = {}
    if vehicle_ids:
        res = supabase.table("vehicles").select("*").in_("id", vehicle_ids).execute()
        vehicles_by_id = {v["id"]: v for v in (res.data or [])}

    ratings_by_booking: dict[str, dict] = {}
    if booking_ids:
        res = supabase.table("ratings").select("*").in_("booking_id", booking_ids).execute()
        ratings_by_booking = {rt["booking_id"]: rt for rt in (res.data or [])}

    return [
        row_to_booking_out(
            row,
            driver_profile=profiles_by_id.get(row.get("driver_id") or ""),
            driver_stats=driver_stats_by_id.get(row.get("driver_id") or ""),
            vehicle=vehicles_by_id.get(row.get("vehicle_id") or ""),
            passenger_profile=profiles_by_id.get(row.get("passenger_id") or ""),
            rating=ratings_by_booking.get(row["id"]),
        )
        for row in rows
    ]
