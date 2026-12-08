import { FareBreakdown, LatLng, RentalPackage, TripType, VehicleType } from '../types/taxi';

export const RENTAL_PACKAGES: {
  id: RentalPackage;
  label: string;
  hours: number;
  km: number;
  price: number;
}[] = [
  { id: '2hr_20km', label: '2 hrs • 20 km', hours: 2, km: 20, price: 540 },
  { id: '3hr_30km', label: '3 hrs • 30 km', hours: 3, km: 30, price: 820 },
  { id: '4hr_40km', label: '4 hrs • 40 km', hours: 4, km: 40, price: 1060 },
  { id: '5hr_50km', label: '5 hrs • 50 km', hours: 5, km: 50, price: 1350 },
];

const SEDAN_FIRST_3KM = 131;
const SEDAN_PER_KM_4_20 = 20;
const SEDAN_FLAT_PER_KM = 13;
const SEDAN_BATTA = 100;

const SUV_FIRST_20KM = 950;
const SUV_NON_AC_PER_KM = 16;
const SUV_AC_PER_KM = 17;
const SUV_BATTA = 200;

export function haversineRoadKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const straightKm = 2 * R * Math.atan2(Math.sqrt(s1), Math.sqrt(1 - s1));
  // Road detour factor (~1.24x straight line around Kovilpatti/NH-44)
  return Math.max(1.2, Math.round(straightKm * 1.24 * 10) / 10);
}

export function buildCurvedRoute(a: LatLng, b: LatLng): [number, number][] {
  const steps = 16;
  const pts: [number, number][] = [];
  const dLat = b.lat - a.lat;
  const dLng = b.lng - a.lng;
  const perpLat = -dLng * 0.08;
  const perpLng = dLat * 0.08;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const curve = Math.sin(t * Math.PI);
    pts.push([a.lat + dLat * t + perpLat * curve, a.lng + dLng * t + perpLng * curve]);
  }
  return pts;
}

export function calculateFare(params: {
  pickup: LatLng;
  destination: LatLng | null;
  vehicleType: VehicleType;
  tripType: TripType;
  ac: boolean;
  rentalPackage: RentalPackage | null;
}): FareBreakdown {
  if (params.tripType === 'rental') {
    const pkg = RENTAL_PACKAGES.find((p) => p.id === (params.rentalPackage ?? '2hr_20km'))!;
    return {
      distance_km: pkg.km,
      duration_minutes: pkg.hours * 60,
      base_fare: pkg.price,
      batta: 0,
      estimated_fare: pkg.price,
      rate_label: `Fixed ${pkg.label} Sedan package`,
      route_geometry: [],
    };
  }

  const dest = params.destination ?? params.pickup;
  const oneWayKm = haversineRoadKm(params.pickup, dest);
  const effectiveKm = params.tripType === 'round_trip' ? Math.round(oneWayKm * 2 * 10) / 10 : oneWayKm;
  const durationMinutes = Math.max(8, Math.round((oneWayKm / 42) * 60));
  const route = buildCurvedRoute(params.pickup, dest);

  if (params.vehicleType === 'sedan') {
    let base = 0;
    let rateLabel = '';
    if (params.tripType === 'round_trip') {
      base = effectiveKm * SEDAN_FLAT_PER_KM;
      rateLabel = `Round trip flat ₹${SEDAN_FLAT_PER_KM}/km`;
    } else if (effectiveKm <= 3) {
      base = SEDAN_FIRST_3KM;
      rateLabel = `Min 3 km fare (₹${SEDAN_FIRST_3KM})`;
    } else if (effectiveKm <= 20) {
      base = SEDAN_FIRST_3KM + (effectiveKm - 3) * SEDAN_PER_KM_4_20;
      rateLabel = `₹${SEDAN_FIRST_3KM} first 3km + ₹${SEDAN_PER_KM_4_20}/km`;
    } else {
      base = effectiveKm * SEDAN_FLAT_PER_KM;
      rateLabel = `Flat ₹${SEDAN_FLAT_PER_KM}/km (>20 km)`;
    }
    const roundedBase = Math.round(base);
    return {
      distance_km: effectiveKm,
      duration_minutes: durationMinutes,
      base_fare: roundedBase,
      batta: SEDAN_BATTA,
      estimated_fare: roundedBase + SEDAN_BATTA,
      rate_label: rateLabel,
      route_geometry: route,
    };
  }

  // SUV
  const perKm = params.ac ? SUV_AC_PER_KM : SUV_NON_AC_PER_KM;
  let base = 0;
  let rateLabel = '';
  if (params.tripType === 'round_trip') {
    base = effectiveKm * perKm;
    rateLabel = `Round trip ₹${perKm}/km (${params.ac ? 'A/C' : 'Non-A/C'})`;
  } else if (effectiveKm <= 20) {
    base = SUV_FIRST_20KM;
    rateLabel = `First 20 km flat ₹${SUV_FIRST_20KM}`;
  } else {
    base = SUV_FIRST_20KM + (effectiveKm - 20) * perKm;
    rateLabel = `₹${SUV_FIRST_20KM} + ₹${perKm}/km (${params.ac ? 'A/C' : 'Non-A/C'})`;
  }
  const roundedBase = Math.round(base);
  return {
    distance_km: effectiveKm,
    duration_minutes: durationMinutes,
    base_fare: roundedBase,
    batta: SUV_BATTA,
    estimated_fare: roundedBase + SUV_BATTA,
    rate_label: rateLabel,
    route_geometry: route,
  };
}

export function buildUpiIntent(bookingId: string, amount: number, vpa = 'staxi.kovilpatti@okaxis') {
  const shortId = bookingId.replace(/[^A-Za-z0-9]/g, '').slice(0, 12).toUpperCase();
  const txRef = `STX${shortId}`;
  const upiUri =
    `upi://pay?pa=${encodeURIComponent(vpa)}` +
    `&pn=${encodeURIComponent('S-TAXI Kovilpatti')}` +
    `&tr=${encodeURIComponent(txRef)}` +
    `&tn=${encodeURIComponent(`S-TAXI Ride ${shortId}`)}` +
    `&am=${amount.toFixed(2)}` +
    `&cu=INR`;

  return {
    vpa,
    merchantName: 'S-TAXI Kovilpatti',
    txRef,
    upiUri,
  };
}

export function formatRupees(amount: number | null | undefined): string {
  if (amount == null) return '₹0';
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
