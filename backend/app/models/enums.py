from enum import Enum


class UserRole(str, Enum):
    passenger = "passenger"
    driver = "driver"


class VehicleType(str, Enum):
    sedan = "sedan"
    suv = "suv"


class BookingStatus(str, Enum):
    # Payment step is a placeholder until the UPI verification mechanism is
    # decided (see /PAYMENT_NOTES.md). For now bookings can move straight
    # from "requested" to "driver_assigned" with payment marked "pending".
    requested = "requested"
    payment_pending = "payment_pending"
    payment_verified = "payment_verified"
    searching_driver = "searching_driver"
    driver_assigned = "driver_assigned"
    driver_en_route = "driver_en_route"
    trip_in_progress = "trip_in_progress"
    completed = "completed"
    cancelled = "cancelled"


class DriverAvailability(str, Enum):
    offline = "offline"
    online = "online"
    on_trip = "on_trip"


class PaymentMethod(str, Enum):
    cash = "cash"
    upi = "upi"


class PaymentStatus(str, Enum):
    pending = "pending"
    utr_submitted = "utr_submitted"
    verified = "verified"
    cash_collected = "cash_collected"
    failed = "failed"

class TripType(str, Enum):
    one_way = "one_way"
    round_trip = "round_trip"
    rental = "rental"


class RentalPackage(str, Enum):
    pkg_2hr_20km = "2hr_20km"
    pkg_3hr_30km = "3hr_30km"
    pkg_4hr_40km = "4hr_40km"
    pkg_5hr_50km = "5hr_50km"
