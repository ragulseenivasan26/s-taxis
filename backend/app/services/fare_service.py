"""
Server-side fare calculation. Confirmed against company examples.

ONE-WAY:
- Sedan: tiered up to 20km (₹131 first 3km + ₹20/km for km 4-20), then FLAT
  ₹13/km for the whole trip beyond 20km.
- SUV: ₹950 flat for first 20km, then ₹16/km (non-A/C) or ₹17/km (A/C)
  beyond that. Never switches to flat-rate.

ROUND TRIP:
- No base fare, no tiers — total round-trip distance × per-km rate.
- SUV: confirmed (Madurai 220km round trip = 220 * 16 = Rs.3,520 exactly).
- Sedan: NOT confirmed with a real example — implemented as "always flat
  Rs.13/km", matching the SUV pattern. Needs correcting if wrong.

RENTAL (Sedan only, per company's hourly package table):
  2hr / 20km -> Rs.540
  3hr / 30km -> Rs.820
  4hr / 40km -> Rs.1060
  5hr / 50km -> Rs.1350
These are fixed package prices (confirmed NOT a clean per-hour/per-km
formula — the jump between tiers isn't constant). No SUV rental packages
given yet, so rental is Sedan-only until SUV numbers are provided.
ASSUMPTION (unconfirmed): no overage charge if the trip runs over the
package's km or hour limit — treated as flat price regardless. If the
company actually charges extra for overages, this needs a real rule and
some way to measure actual elapsed time/distance against the package.

Driver batta: Rs.100 (Sedan) / Rs.200 (SUV) — NOT added on top of rental
packages, since the package prices already look like all-in totals (no
example showed batta added separately for rentals). Added only for
one-way/round-trip.

Toll gate charges are NOT estimated — shown as a UI disclaimer instead.
"""
from app.models.enums import RentalPackage, TripType, VehicleType
from app.schemas.bookings import FareEstimate

SEDAN_FIRST_3KM_FARE = 131.0
SEDAN_PER_KM_4_TO_20 = 20.0
SEDAN_FLAT_PER_KM = 13.0
SEDAN_DRIVER_BATTA = 100.0

SUV_FIRST_20KM_FARE = 950.0
SUV_PER_KM_NON_AC = 16.0
SUV_PER_KM_AC = 17.0
SUV_DRIVER_BATTA = 200.0

RENTAL_PACKAGE_PRICES = {
    RentalPackage.pkg_2hr_20km: 540.0,
    RentalPackage.pkg_3hr_30km: 820.0,
    RentalPackage.pkg_4hr_40km: 1060.0,
    RentalPackage.pkg_5hr_50km: 1350.0,
}


def _sedan_fare(distance_km: float, trip_type: TripType) -> float:
    if trip_type == TripType.round_trip:
        fare = distance_km * SEDAN_FLAT_PER_KM
    elif distance_km <= 20:
        if distance_km <= 3:
            fare = SEDAN_FIRST_3KM_FARE
        else:
            fare = SEDAN_FIRST_3KM_FARE + (distance_km - 3) * SEDAN_PER_KM_4_TO_20
    else:
        fare = distance_km * SEDAN_FLAT_PER_KM
    return fare + SEDAN_DRIVER_BATTA


def _suv_fare(distance_km: float, ac: bool, trip_type: TripType) -> float:
    per_km = SUV_PER_KM_AC if ac else SUV_PER_KM_NON_AC
    if trip_type == TripType.round_trip:
        fare = distance_km * per_km
    elif distance_km <= 20:
        fare = SUV_FIRST_20KM_FARE
    else:
        fare = SUV_FIRST_20KM_FARE + (distance_km - 20) * per_km
    return fare + SUV_DRIVER_BATTA


def estimate_rental_fare(rental_package: RentalPackage) -> FareEstimate:
    """Rental bookings skip route/distance calculation entirely — there's
    no destination, so this doesn't call OSRM at all. distance_km and
    duration_minutes in the response reflect the PACKAGE's nominal
    km/hours, not a real calculated route."""
    km_by_package = {
        RentalPackage.pkg_2hr_20km: (2, 20),
        RentalPackage.pkg_3hr_30km: (3, 30),
        RentalPackage.pkg_4hr_40km: (4, 40),
        RentalPackage.pkg_5hr_50km: (5, 50),
    }
    hours, km = km_by_package[rental_package]
    return FareEstimate(
        distance_km=float(km),
        duration_minutes=float(hours * 60),
        estimated_fare=RENTAL_PACKAGE_PRICES[rental_package],
        is_placeholder_tariff=False,
    )


def estimate_fare(
    distance_km: float,
    duration_minutes: float,
    vehicle_type: VehicleType,
    trip_type: TripType = TripType.one_way,
    ac: bool = False,
) -> FareEstimate:
    # Round trip = there-and-back over the same route. The app only
    # captures one pickup + one destination, so the one-way distance OSRM
    # computes is doubled here.
    effective_distance = distance_km * 2 if trip_type == TripType.round_trip else distance_km

    if vehicle_type == VehicleType.sedan:
        fare = _sedan_fare(effective_distance, trip_type)
    elif vehicle_type == VehicleType.suv:
        fare = _suv_fare(effective_distance, ac, trip_type)
    else:
        raise ValueError(f"Unknown vehicle_type: {vehicle_type}")

    return FareEstimate(
        distance_km=round(effective_distance, 2),
        duration_minutes=round(duration_minutes, 1),
        estimated_fare=round(fare, 2),
        is_placeholder_tariff=False,
    )