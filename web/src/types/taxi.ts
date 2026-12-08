export type UserRole = 'passenger' | 'driver';
export type PortalRole = 'passenger' | 'driver' | 'admin';

export interface AccountRecord {
  uid: string;
  user_id: string;
  password: string;
  full_name: string;
  phone_number: string;
  role: PortalRole;
  license_number?: string;
}

export interface AuthSession {
  uid: string;
  user_id: string;
  full_name: string;
  phone_number: string;
  role: PortalRole;
}
export type VehicleType = 'sedan' | 'suv';
export type TripType = 'one_way' | 'round_trip' | 'rental';
export type RentalPackage = '2hr_20km' | '3hr_30km' | '4hr_40km' | '5hr_50km';
export type PaymentMethod = 'cash' | 'upi';
export type PaymentStatus =
  | 'pending'
  | 'utr_submitted'
  | 'verified'
  | 'cash_collected'
  | 'failed';

export type BookingStatus =
  | 'requested'
  | 'payment_pending'
  | 'payment_verified'
  | 'searching_driver'
  | 'driver_assigned'
  | 'driver_en_route'
  | 'trip_in_progress'
  | 'completed'
  | 'cancelled';

export type DriverAvailability = 'offline' | 'online' | 'on_trip';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface PlaceOption {
  id: string;
  name: string;
  address: string;
  category: 'landmark' | 'station' | 'outstation' | 'custom';
  point: LatLng;
}

export interface Vehicle {
  id: string;
  driver_id: string;
  registration_number: string;
  vehicle_type: VehicleType;
  make: string;
  model: string;
  color: string;
  is_approved: boolean;
  created_at: string;
}

export interface DriverProfile {
  driver_id: string;
  full_name: string;
  phone_number: string;
  availability: DriverAvailability;
  active_vehicle_id: string | null;
  license_number: string;
  is_verified: boolean;
  avg_rating: number;
  total_ratings: number;
  total_trips: number;
}

export interface Booking {
  id: string;
  passenger_id: string;
  passenger_name: string;
  passenger_phone: string;
  driver_id: string | null;
  vehicle_id: string | null;
  status: BookingStatus;
  pickup: LatLng;
  pickup_address: string;
  destination: LatLng | null;
  destination_address: string | null;
  vehicle_type: VehicleType;
  trip_type: TripType;
  ac: boolean;
  rental_package: RentalPackage | null;
  distance_km: number;
  duration_minutes: number;
  estimated_fare: number;
  paid_amount: number | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  upi_reference: string | null;
  ride_otp: string;
  cancellation_reason: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_number: string | null;
  vehicle_label: string | null;
  driver_avg_rating: number | null;
  rating_score: number | null;
  rating_tags: string[];
  rating_comment: string | null;
  accepted_at: string | null;
  arrived_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface PaymentTransaction {
  id: string;
  booking_id: string;
  passenger_name: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  upi_vpa: string | null;
  upi_intent_uri: string | null;
  utr_number: string | null;
  gateway_ref: string | null;
  verified_by: string | null;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface RatingReview {
  id: string;
  booking_id: string;
  passenger_name: string;
  driver_id: string;
  rating: number;
  tags: string[];
  comment: string | null;
  created_at: string;
}

export interface FareBreakdown {
  distance_km: number;
  duration_minutes: number;
  base_fare: number;
  batta: number;
  estimated_fare: number;
  rate_label: string;
  route_geometry: [number, number][];
}

export type ActiveTab = 'book' | 'history' | 'driver' | 'payments';
