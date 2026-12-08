from pydantic import BaseModel, Field

from app.models.enums import BookingStatus, DriverAvailability


class DriverAvailabilityUpdate(BaseModel):
    availability: DriverAvailability
    lat: float | None = None
    lng: float | None = None
    active_vehicle_id: str | None = None


class DriverStatusUpdate(BaseModel):
    status: BookingStatus
    ride_otp: str | None = None


class DriverDashboardOut(BaseModel):
    driver_id: str
    full_name: str
    phone_number: str
    availability: DriverAvailability = DriverAvailability.offline
    active_vehicle_id: str | None = None
    avg_rating: float = 5.0
    total_ratings: int = 0
    total_trips: int = 0
    today_earnings: float = 0.0
    total_earnings: float = 0.0
    pending_requests_count: int = 0


class DriverLocationOut(BaseModel):
    driver_id: str
    lat: float
    lng: float
    updated_at: str | None = None


class DriverProfileStats(BaseModel):
    driver_id: str
    avg_rating: float = Field(default=5.0, ge=0, le=5)
    total_ratings: int = 0
    total_trips: int = 0
