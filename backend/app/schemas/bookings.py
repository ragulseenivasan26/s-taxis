from pydantic import BaseModel
from app.models.enums import (
    BookingStatus,
    PaymentMethod,
    PaymentStatus,
    RentalPackage,
    TripType,
    VehicleType,
)


class LatLng(BaseModel):
    lat: float
    lng: float


class BookingCreate(BaseModel):
    pickup: LatLng
    pickup_address: str
    # destination is optional — a rental booking has no fixed drop point
    destination: LatLng | None = None
    destination_address: str | None = None
    vehicle_type: VehicleType
    payment_method: PaymentMethod = PaymentMethod.cash
    trip_type: TripType = TripType.one_way
    ac: bool = False
    rental_package: RentalPackage | None = None  # required when trip_type == rental


class FareEstimate(BaseModel):
    """
    Returned by POST /bookings/estimate-fare.
    """
    distance_km: float
    duration_minutes: float
    estimated_fare: float
    is_placeholder_tariff: bool
    route_geometry: list[list[float]] = []


class CancelRequest(BaseModel):
    reason: str


class BookingOut(BaseModel):
    id: str
    passenger_id: str
    driver_id: str | None = None
    vehicle_id: str | None = None
    status: BookingStatus
    pickup: LatLng
    pickup_address: str
    destination: LatLng | None = None
    destination_address: str | None = None
    vehicle_type: VehicleType
    trip_type: TripType = TripType.one_way
    ac: bool = False
    rental_package: RentalPackage | None = None
    payment_method: PaymentMethod
    payment_status: PaymentStatus = PaymentStatus.pending
    upi_reference: str | None = None
    estimated_fare: float
    paid_amount: float | None = None
    ride_otp: str | None = None
    cancellation_reason: str | None = None
    driver_name: str | None = None
    driver_phone: str | None = None
    vehicle_number: str | None = None
    vehicle_label: str | None = None
    driver_avg_rating: float | None = None
    passenger_name: str | None = None
    passenger_phone: str | None = None
    rating_score: int | None = None
    rating_comment: str | None = None
    rating_tags: list[str] = []
    # Legacy mock driver fields kept for backwards compatibility
    mock_driver_name: str | None = None
    mock_driver_phone: str | None = None
    mock_vehicle_number: str | None = None
    accepted_at: str | None = None
    arrived_at: str | None = None
    started_at: str | None = None
    completed_at: str | None = None
    created_at: str
