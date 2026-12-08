from pydantic import BaseModel

from app.models.enums import VehicleType


class VehicleCreate(BaseModel):
    registration_number: str
    vehicle_type: VehicleType
    make: str
    model: str
    color: str


class VehicleOut(VehicleCreate):
    id: str
    driver_id: str
    is_approved: bool = False  # admin approval step — scope to be confirmed
