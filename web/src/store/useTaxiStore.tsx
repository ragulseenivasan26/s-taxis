import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ACCOUNTS,
  INITIAL_BOOKINGS,
  INITIAL_DRIVER_PROFILE,
  INITIAL_PAYMENTS,
  INITIAL_REVIEWS,
  INITIAL_VEHICLES,
} from '../data/kovilpatti';
import {
  AccountRecord,
  ActiveTab,
  AuthSession,
  Booking,
  BookingStatus,
  DriverAvailability,
  DriverProfile,
  LatLng,
  PaymentMethod,
  PaymentStatus,
  PaymentTransaction,
  PortalRole,
  RatingReview,
  RentalPackage,
  TripType,
  Vehicle,
  VehicleType,
} from '../types/taxi';
import { buildUpiIntent, calculateFare } from '../utils/fare';

interface PersistedState {
  accounts: AccountRecord[];
  bookings: Booking[];
  vehicles: Vehicle[];
  driver: DriverProfile;
  payments: PaymentTransaction[];
  reviews: RatingReview[];
  activePassengerBookingId: string | null;
}

const STORAGE_KEY = 'staxi_kovilpatti_state_v2';
const SESSION_KEY = 'staxi_session_v2';
const CHANNEL_NAME = 'staxi_live_sync_v2';

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed.accounts && parsed.bookings) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    accounts: INITIAL_ACCOUNTS,
    bookings: INITIAL_BOOKINGS,
    vehicles: INITIAL_VEHICLES,
    driver: INITIAL_DRIVER_PROFILE,
    payments: INITIAL_PAYMENTS,
    reviews: INITIAL_REVIEWS,
    activePassengerBookingId: null,
  };
}

function loadInitialSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw) as AuthSession;
  } catch {
    // ignore
  }
  return null;
}

interface CreateBookingInput {
  pickup: LatLng;
  pickupAddress: string;
  destination: LatLng | null;
  destinationAddress: string | null;
  vehicleType: VehicleType;
  tripType: TripType;
  ac: boolean;
  rentalPackage: RentalPackage | null;
  paymentMethod: PaymentMethod;
}

interface RegisterInput {
  userId: string;
  password: string;
  fullName: string;
  phoneNumber: string;
  role: 'passenger' | 'driver';
  licenseNumber?: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface TaxiStoreContextValue extends PersistedState {
  session: AuthSession | null;
  loginWithCredentials: (
    userId: string,
    password: string,
    expectedRole: PortalRole
  ) => AuthResult;
  registerWithCredentials: (input: RegisterInput) => AuthResult;
  logout: () => void;

  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  apiBaseUrl: string;
  setApiBaseUrl: (url: string) => void;
  backendOnline: boolean | null;
  checkBackendHealth: () => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;

  // Passenger actions
  createBooking: (input: CreateBookingInput) => Booking;
  setActivePassengerBookingId: (id: string | null) => void;
  cancelBooking: (bookingId: string, reason: string) => void;
  submitUpiUtr: (bookingId: string, utrNumber: string) => void;
  simulateAutoAssignDriver: (bookingId: string) => void;

  // Driver actions
  setDriverAvailability: (availability: DriverAvailability, vehicleId?: string) => void;
  acceptBooking: (bookingId: string) => void;
  declineBooking: (bookingId: string) => void;
  advanceTripStatus: (bookingId: string, nextStatus: BookingStatus, otpInput?: string) => boolean;
  registerVehicle: (v: Omit<Vehicle, 'id' | 'driver_id' | 'is_approved' | 'created_at'>) => void;
  deleteVehicle: (vehicleId: string) => void;

  // Payment verification actions
  verifyPayment: (bookingId: string, approve: boolean, verifierLabel?: string, notes?: string) => void;
  simulateWebhookSuccess: (bookingId: string) => void;

  // Ratings
  submitRating: (bookingId: string, rating: number, tags: string[], comment: string) => void;

  // Demo utilities
  resetDemoData: () => void;
  incomingRequests: Booking[];
  driverActiveBooking: Booking | null;
  activePassengerBooking: Booking | null;
  passengerBookings: Booking[];
  activeDriverProfile: DriverProfile;
  driverVehicles: Vehicle[];
}

const TaxiStoreContext = createContext<TaxiStoreContextValue | null>(null);

export const TaxiStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [session, setSession] = useState<AuthSession | null>(loadInitialSession);
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const s = loadInitialSession();
    if (s?.role === 'driver') return 'driver';
    if (s?.role === 'admin') return 'payments';
    return 'book';
  });
  const [apiBaseUrl, setApiBaseUrl] = useState<string>('http://127.0.0.1:8000');
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [declinedIds, setDeclinedIds] = useState<string[]>([]);

  const showToast = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const commit = (updater: (prev: PersistedState) => PersistedState) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        const bc = new BroadcastChannel(CHANNEL_NAME);
        bc.postMessage(next);
        bc.close();
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (ev) => {
        if (ev.data) {
          setState(ev.data as PersistedState);
        }
      };
    } catch {
      // ignore if BroadcastChannel unavailable
    }
    return () => bc?.close();
  }, []);

  const persistSession = (nextSession: AuthSession | null) => {
    setSession(nextSession);
    try {
      if (nextSession) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  };

  const loginWithCredentials = (
    userId: string,
    password: string,
    expectedRole: PortalRole
  ): AuthResult => {
    const cleanId = userId.trim().toLowerCase();
    const account = state.accounts.find((a) => a.user_id.toLowerCase() === cleanId);
    if (!account || account.password !== password) {
      return { ok: false, error: 'Invalid User ID or password.' };
    }
    if (account.role !== expectedRole) {
      const roleNames: Record<PortalRole, string> = {
        passenger: 'Customer',
        driver: 'Driver',
        admin: 'Ops / Admin',
      };
      return {
        ok: false,
        error: `Account '${account.user_id}' belongs to ${roleNames[account.role]} Portal — please sign in under the ${roleNames[account.role]} tab.`,
      };
    }

    const nextSession: AuthSession = {
      uid: account.uid,
      user_id: account.user_id,
      full_name: account.full_name,
      phone_number: account.phone_number,
      role: account.role,
    };
    persistSession(nextSession);
    setActiveTab(
      account.role === 'driver' ? 'driver' : account.role === 'admin' ? 'payments' : 'book'
    );
    showToast(`Signed in as ${account.full_name} (${account.user_id})`);
    return { ok: true };
  };

  const registerWithCredentials = (input: RegisterInput): AuthResult => {
    const cleanId = input.userId.trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,32}$/.test(cleanId)) {
      return {
        ok: false,
        error: 'User ID must be 3–32 characters (letters, numbers, _, ., -).',
      };
    }
    if (input.password.length < 4) {
      return { ok: false, error: 'Password must be at least 4 characters.' };
    }
    if (state.accounts.some((a) => a.user_id.toLowerCase() === cleanId)) {
      return { ok: false, error: `User ID '${cleanId}' is already registered.` };
    }

    const uid = `${input.role === 'driver' ? 'drv' : 'pas'}-${cleanId}`;
    const newAccount: AccountRecord = {
      uid,
      user_id: cleanId,
      password: input.password,
      full_name: input.fullName.trim(),
      phone_number: input.phoneNumber.trim(),
      role: input.role,
      license_number: input.licenseNumber?.trim(),
    };

    const starterVehicle: Vehicle | null =
      input.role === 'driver'
        ? {
            id: `veh-${Date.now()}`,
            driver_id: uid,
            registration_number: `TN 69 ST ${Math.floor(1000 + Math.random() * 8999)}`,
            vehicle_type: 'sedan',
            make: 'Maruti Suzuki',
            model: 'Swift Dzire',
            color: 'White',
            is_approved: true,
            created_at: new Date().toISOString(),
          }
        : null;

    commit((prev) => ({
      ...prev,
      accounts: [newAccount, ...prev.accounts],
      vehicles: starterVehicle ? [starterVehicle, ...prev.vehicles] : prev.vehicles,
    }));

    const nextSession: AuthSession = {
      uid,
      user_id: cleanId,
      full_name: newAccount.full_name,
      phone_number: newAccount.phone_number,
      role: input.role,
    };
    persistSession(nextSession);
    setActiveTab(input.role === 'driver' ? 'driver' : 'book');
    showToast(`Account '${cleanId}' created!`);
    return { ok: true };
  };

  const logout = () => {
    persistSession(null);
    setDeclinedIds([]);
    showToast('Signed out.');
  };

  const checkBackendHealth = async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/health`, { method: 'GET' });
      setBackendOnline(res.ok);
    } catch {
      setBackendOnline(false);
    }
  };

  const currentPassengerId = session?.role === 'passenger' ? session.uid : 'pas-ragul';
  const currentDriverId = session?.role === 'driver' ? session.uid : state.driver.driver_id;

  const activeDriverProfile: DriverProfile = useMemo(() => {
    if (session?.role !== 'driver' || session.uid === state.driver.driver_id) {
      return state.driver;
    }
    const acct = state.accounts.find((a) => a.uid === session.uid);
    const firstVeh = state.vehicles.find((v) => v.driver_id === session.uid);
    const drvReviews = state.reviews.filter((r) => r.driver_id === session.uid);
    const avg = drvReviews.length
      ? Math.round(
          (drvReviews.reduce((s, r) => s + r.rating, 0) / drvReviews.length) * 10
        ) / 10
      : 5.0;
    return {
      driver_id: session.uid,
      full_name: acct?.full_name ?? session.full_name,
      phone_number: acct?.phone_number ?? session.phone_number,
      availability: 'online',
      active_vehicle_id: firstVeh?.id ?? null,
      license_number: acct?.license_number || 'TN69 20240001122',
      is_verified: true,
      avg_rating: avg,
      total_ratings: drvReviews.length,
      total_trips: state.bookings.filter(
        (b) => b.driver_id === session.uid && b.status === 'completed'
      ).length,
    };
  }, [session, state.driver, state.accounts, state.vehicles, state.reviews, state.bookings]);

  const driverVehicles = useMemo(
    () => state.vehicles.filter((v) => v.driver_id === currentDriverId),
    [state.vehicles, currentDriverId]
  );

  const createBooking = (input: CreateBookingInput): Booking => {
    const fare = calculateFare({
      pickup: input.pickup,
      destination: input.destination,
      vehicleType: input.vehicleType,
      tripType: input.tripType,
      ac: input.ac,
      rentalPackage: input.rentalPackage,
    });
    const id = `STX-${Math.floor(1000 + Math.random() * 9000)}`;
    const otp = `${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();
    const isUpi = input.paymentMethod === 'upi';

    const newBooking: Booking = {
      id,
      passenger_id: currentPassengerId,
      passenger_name: session?.full_name || 'Ragul Vignesh',
      passenger_phone: session?.phone_number || '+91 97890 11234',
      driver_id: null,
      vehicle_id: null,
      status: isUpi ? 'payment_pending' : 'searching_driver',
      pickup: input.pickup,
      pickup_address: input.pickupAddress,
      destination: input.destination,
      destination_address: input.destinationAddress,
      vehicle_type: input.vehicleType,
      trip_type: input.tripType,
      ac: input.ac,
      rental_package: input.rentalPackage,
      distance_km: fare.distance_km,
      duration_minutes: fare.duration_minutes,
      estimated_fare: fare.estimated_fare,
      paid_amount: null,
      payment_method: input.paymentMethod,
      payment_status: 'pending',
      upi_reference: null,
      ride_otp: otp,
      cancellation_reason: null,
      driver_name: null,
      driver_phone: null,
      vehicle_number: null,
      vehicle_label: null,
      driver_avg_rating: null,
      rating_score: null,
      rating_tags: [],
      rating_comment: null,
      accepted_at: null,
      arrived_at: null,
      started_at: null,
      completed_at: null,
      created_at: now,
    };

    const intent = isUpi ? buildUpiIntent(id, fare.estimated_fare) : null;
    const newTx: PaymentTransaction = {
      id: `PAY-${Math.floor(100 + Math.random() * 900)}`,
      booking_id: id,
      passenger_name: newBooking.passenger_name,
      method: input.paymentMethod,
      amount: fare.estimated_fare,
      status: 'pending',
      upi_vpa: intent?.vpa ?? null,
      upi_intent_uri: intent?.upiUri ?? null,
      utr_number: null,
      gateway_ref: intent?.txRef ?? null,
      verified_by: null,
      verified_at: null,
      notes: isUpi
        ? 'UPI QR / intent generated. Waiting for UTR or bank webhook.'
        : 'Cash payment selected — driver will confirm collection at trip end.',
      created_at: now,
    };

    commit((prev) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
      payments: [newTx, ...prev.payments],
      activePassengerBookingId: id,
    }));

    showToast(
      isUpi
        ? `Booking ${id} created — scan QR & enter UTR.`
        : `Booking ${id} sent to nearby Kovilpatti drivers!`
    );
    return newBooking;
  };

  const setActivePassengerBookingId = (id: string | null) => {
    commit((prev) => ({ ...prev, activePassengerBookingId: id }));
  };

  const cancelBooking = (bookingId: string, reason: string) => {
    commit((prev) => {
      const target = prev.bookings.find((b) => b.id === bookingId);
      const shouldFreeDriver = target?.driver_id === prev.driver.driver_id;
      return {
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? { ...b, status: 'cancelled', cancellation_reason: reason }
            : b
        ),
        driver: shouldFreeDriver
          ? { ...prev.driver, availability: 'online' }
          : prev.driver,
      };
    });
    showToast(`Booking ${bookingId} cancelled.`);
  };

  const submitUpiUtr = (bookingId: string, utrNumber: string) => {
    const cleaned = utrNumber.trim().toUpperCase();
    const now = new Date().toISOString();
    commit((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              payment_method: 'upi',
              payment_status: 'utr_submitted',
              upi_reference: cleaned,
              status: b.status === 'payment_pending' ? 'searching_driver' : b.status,
            }
          : b
      ),
      payments: [
        {
          id: `PAY-${Math.floor(100 + Math.random() * 900)}`,
          booking_id: bookingId,
          passenger_name:
            prev.bookings.find((b) => b.id === bookingId)?.passenger_name ?? 'Passenger',
          method: 'upi',
          amount: prev.bookings.find((b) => b.id === bookingId)?.estimated_fare ?? 0,
          status: 'utr_submitted',
          upi_vpa: 'staxi.kovilpatti@okaxis',
          upi_intent_uri: null,
          utr_number: cleaned,
          gateway_ref: `STX${bookingId.replace('-', '')}`,
          verified_by: null,
          verified_at: null,
          notes: `Passenger submitted UTR ${cleaned}. Searching driver while awaiting verification.`,
          created_at: now,
        },
        ...prev.payments,
      ],
    }));
    showToast(`UTR ${cleaned} submitted! Broadcasting ride to drivers.`);
  };

  const acceptBooking = (bookingId: string) => {
    const now = new Date().toISOString();
    const actingDriver = activeDriverProfile;
    commit((prev) => {
      const target = prev.bookings.find((b) => b.id === bookingId);
      if (!target) return prev;
      const ownVehicles = prev.vehicles.filter(
        (v) => v.driver_id === actingDriver.driver_id
      );
      const activeVeh =
        ownVehicles.find((v) => v.id === actingDriver.active_vehicle_id) ??
        ownVehicles.find((v) => v.vehicle_type === target.vehicle_type) ??
        ownVehicles[0] ??
        prev.vehicles[0];
      if (!activeVeh) return prev;

      return {
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                driver_id: actingDriver.driver_id,
                vehicle_id: activeVeh.id,
                status: 'driver_assigned',
                driver_name: actingDriver.full_name,
                driver_phone: actingDriver.phone_number,
                vehicle_number: activeVeh.registration_number,
                vehicle_label: `${activeVeh.color} ${activeVeh.make} ${activeVeh.model}`,
                driver_avg_rating: actingDriver.avg_rating,
                accepted_at: now,
              }
            : b
        ),
        driver:
          actingDriver.driver_id === prev.driver.driver_id
            ? {
                ...prev.driver,
                availability: 'on_trip',
                active_vehicle_id: activeVeh.id,
              }
            : prev.driver,
      };
    });
    showToast(`Accepted ride ${bookingId}! Head to pickup location.`);
  };

  const simulateAutoAssignDriver = (bookingId: string) => {
    acceptBooking(bookingId);
  };

  const declineBooking = (bookingId: string) => {
    setDeclinedIds((prev) => [...prev, bookingId]);
    showToast(`Declined request ${bookingId}.`);
  };

  const advanceTripStatus = (
    bookingId: string,
    nextStatus: BookingStatus,
    otpInput?: string
  ): boolean => {
    const target = state.bookings.find((b) => b.id === bookingId);
    if (!target) return false;

    if (nextStatus === 'trip_in_progress') {
      if ((otpInput ?? '').trim() !== target.ride_otp) {
        showToast('Invalid 4-digit Ride OTP! Ask passenger for the OTP on their screen.');
        return false;
      }
    }

    const now = new Date().toISOString();
    const actingDriver = activeDriverProfile;
    commit((prev) => {
      const updatedBookings = prev.bookings.map((b) => {
        if (b.id !== bookingId) return b;
        const patch: Partial<Booking> = { status: nextStatus };
        if (nextStatus === 'driver_en_route') patch.arrived_at = now;
        if (nextStatus === 'trip_in_progress') patch.started_at = now;
        if (nextStatus === 'completed') {
          patch.completed_at = now;
          patch.paid_amount = b.estimated_fare;
          if (b.payment_method === 'cash' && b.payment_status === 'pending') {
            patch.payment_status = 'cash_collected';
          }
        }
        return { ...b, ...patch };
      });

      const isComplete = nextStatus === 'completed';
      const shouldRecordCash =
        isComplete && target.payment_method === 'cash' && target.payment_status === 'pending';

      const newPayments = shouldRecordCash
        ? [
            {
              id: `PAY-${Math.floor(100 + Math.random() * 900)}`,
              booking_id: bookingId,
              passenger_name: target.passenger_name,
              method: 'cash' as PaymentMethod,
              amount: target.estimated_fare,
              status: 'cash_collected' as PaymentStatus,
              upi_vpa: null,
              upi_intent_uri: null,
              utr_number: null,
              gateway_ref: null,
              verified_by: `${actingDriver.full_name} (Driver)`,
              verified_at: now,
              notes: 'Cash collected & verified by driver at trip completion.',
              created_at: now,
            },
            ...prev.payments,
          ]
        : prev.payments;

      return {
        ...prev,
        bookings: updatedBookings,
        payments: newPayments,
        driver:
          isComplete && actingDriver.driver_id === prev.driver.driver_id
            ? {
                ...prev.driver,
                availability: 'online',
                total_trips: prev.driver.total_trips + 1,
              }
            : prev.driver,
      };
    });

    const labels: Record<string, string> = {
      driver_en_route: 'Marked arrived at pickup! Enter passenger 4-digit OTP.',
      trip_in_progress: 'OTP verified — Trip started!',
      completed: 'Trip completed! Earnings settled.',
    };
    showToast(labels[nextStatus] ?? 'Trip updated.');
    return true;
  };

  const setDriverAvailability = (availability: DriverAvailability, vehicleId?: string) => {
    commit((prev) => ({
      ...prev,
      driver: {
        ...prev.driver,
        availability,
        active_vehicle_id: vehicleId ?? prev.driver.active_vehicle_id,
      },
    }));
    showToast(
      availability === 'online'
        ? 'You are now ONLINE — ready for Kovilpatti ride requests.'
        : availability === 'offline'
        ? 'You are now OFFLINE.'
        : 'Driver status updated.'
    );
  };

  const registerVehicle = (
    v: Omit<Vehicle, 'id' | 'driver_id' | 'is_approved' | 'created_at'>
  ) => {
    const newVeh: Vehicle = {
      ...v,
      id: `veh-${Date.now()}`,
      driver_id: currentDriverId,
      is_approved: true,
      created_at: new Date().toISOString(),
    };
    commit((prev) => ({
      ...prev,
      vehicles: [newVeh, ...prev.vehicles],
      driver:
        currentDriverId === prev.driver.driver_id
          ? {
              ...prev.driver,
              active_vehicle_id: prev.driver.active_vehicle_id ?? newVeh.id,
            }
          : prev.driver,
    }));
    showToast(`Vehicle ${v.registration_number} registered & approved!`);
  };

  const deleteVehicle = (vehicleId: string) => {
    commit((prev) => {
      const remaining = prev.vehicles.filter((v) => v.id !== vehicleId);
      return {
        ...prev,
        vehicles: remaining,
        driver: {
          ...prev.driver,
          active_vehicle_id:
            prev.driver.active_vehicle_id === vehicleId
              ? remaining[0]?.id ?? null
              : prev.driver.active_vehicle_id,
        },
      };
    });
    showToast('Vehicle removed.');
  };

  const verifyPayment = (
    bookingId: string,
    approve: boolean,
    verifierLabel = 'Driver / Admin',
    notes?: string
  ) => {
    const now = new Date().toISOString();
    commit((prev) => {
      const target = prev.bookings.find((b) => b.id === bookingId);
      if (!target) return prev;
      const newStatus: PaymentStatus = !approve
        ? 'failed'
        : target.payment_method === 'cash'
        ? 'cash_collected'
        : 'verified';

      return {
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                payment_status: newStatus,
                paid_amount: approve ? b.estimated_fare : b.paid_amount,
                status:
                  approve && b.status === 'payment_pending'
                    ? 'searching_driver'
                    : b.status,
              }
            : b
        ),
        payments: [
          {
            id: `PAY-${Math.floor(100 + Math.random() * 900)}`,
            booking_id: bookingId,
            passenger_name: target.passenger_name,
            method: target.payment_method,
            amount: target.estimated_fare,
            status: newStatus,
            upi_vpa: target.payment_method === 'upi' ? 'staxi.kovilpatti@okaxis' : null,
            upi_intent_uri: null,
            utr_number: target.upi_reference,
            gateway_ref: `VER-${Math.floor(10000 + Math.random() * 90000)}`,
            verified_by: verifierLabel,
            verified_at: now,
            notes:
              notes ||
              (approve
                ? `Payment ${newStatus.replace('_', ' ')} by ${verifierLabel}.`
                : `Payment flagged / rejected by ${verifierLabel}.`),
            created_at: now,
          },
          ...prev.payments,
        ],
      };
    });
    showToast(approve ? `Payment for ${bookingId} verified!` : `Payment for ${bookingId} rejected.`);
  };

  const simulateWebhookSuccess = (bookingId: string) => {
    const fakeUtr = `${Math.floor(400000000000 + Math.random() * 99999999999)}`;
    commit((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              upi_reference: b.upi_reference || fakeUtr,
            }
          : b
      ),
    }));
    verifyPayment(
      bookingId,
      true,
      'ICICI / Cashfree Webhook (HMAC)',
      'Server-to-server bank webhook confirmed settlement.'
    );
  };

  const submitRating = (bookingId: string, rating: number, tags: string[], comment: string) => {
    const now = new Date().toISOString();
    commit((prev) => {
      const target = prev.bookings.find((b) => b.id === bookingId);
      if (!target) return prev;
      const targetDriverId = target.driver_id || prev.driver.driver_id;
      const newReview: RatingReview = {
        id: `REV-${Date.now()}`,
        booking_id: bookingId,
        passenger_name: target.passenger_name,
        driver_id: targetDriverId,
        rating,
        tags,
        comment: comment.trim() || null,
        created_at: now,
      };
      const updatedReviews = [newReview, ...prev.reviews];
      const driverReviews = updatedReviews.filter(
        (r) => r.driver_id === prev.driver.driver_id
      );
      const avg =
        driverReviews.length > 0
          ? Math.round(
              (driverReviews.reduce((acc, r) => acc + r.rating, 0) / driverReviews.length) * 100
            ) / 100
          : prev.driver.avg_rating;

      return {
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                rating_score: rating,
                rating_tags: tags,
                rating_comment: comment.trim() || null,
              }
            : b
        ),
        reviews: updatedReviews,
        driver: {
          ...prev.driver,
          avg_rating: avg,
          total_ratings: driverReviews.length,
        },
      };
    });
    showToast(`Thank you! Rated ${rating}★ for trip ${bookingId}.`);
  };

  const resetDemoData = () => {
    const fresh: PersistedState = {
      accounts: INITIAL_ACCOUNTS,
      bookings: INITIAL_BOOKINGS,
      vehicles: INITIAL_VEHICLES,
      driver: INITIAL_DRIVER_PROFILE,
      payments: INITIAL_PAYMENTS,
      reviews: INITIAL_REVIEWS,
      activePassengerBookingId: null,
    };
    setDeclinedIds([]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    setState(fresh);
    showToast('Demo data reset to Kovilpatti defaults.');
  };

  const incomingRequests = useMemo(
    () =>
      state.bookings.filter(
        (b) =>
          b.status === 'searching_driver' &&
          !b.driver_id &&
          !declinedIds.includes(b.id)
      ),
    [state.bookings, declinedIds]
  );

  const driverActiveBooking = useMemo(
    () =>
      state.bookings.find(
        (b) =>
          b.driver_id === activeDriverProfile.driver_id &&
          (b.status === 'driver_assigned' ||
            b.status === 'driver_en_route' ||
            b.status === 'trip_in_progress')
      ) ?? null,
    [state.bookings, activeDriverProfile.driver_id]
  );

  const passengerBookings = useMemo(() => {
    if (session?.role === 'passenger') {
      return state.bookings.filter((b) => b.passenger_id === session.uid);
    }
    if (session?.role === 'driver') {
      return state.bookings.filter((b) => b.driver_id === activeDriverProfile.driver_id);
    }
    return state.bookings;
  }, [state.bookings, session, activeDriverProfile.driver_id]);

  const activePassengerBooking = useMemo(() => {
    if (state.activePassengerBookingId) {
      const found = state.bookings.find(
        (b) =>
          b.id === state.activePassengerBookingId &&
          b.passenger_id === currentPassengerId
      );
      if (found) return found;
    }
    return (
      state.bookings.find(
        (b) =>
          b.passenger_id === currentPassengerId &&
          b.status !== 'completed' &&
          b.status !== 'cancelled'
      ) ?? null
    );
  }, [state.bookings, state.activePassengerBookingId, currentPassengerId]);

  return (
    <TaxiStoreContext.Provider
      value={{
        ...state,
        session,
        loginWithCredentials,
        registerWithCredentials,
        logout,
        activeTab,
        setActiveTab,
        apiBaseUrl,
        setApiBaseUrl,
        backendOnline,
        checkBackendHealth,
        toast,
        showToast,
        createBooking,
        setActivePassengerBookingId,
        cancelBooking,
        submitUpiUtr,
        simulateAutoAssignDriver,
        setDriverAvailability,
        acceptBooking,
        declineBooking,
        advanceTripStatus,
        registerVehicle,
        deleteVehicle,
        verifyPayment,
        simulateWebhookSuccess,
        submitRating,
        resetDemoData,
        incomingRequests,
        driverActiveBooking,
        activePassengerBooking,
        passengerBookings,
        activeDriverProfile,
        driverVehicles,
      }}
    >
      {children}
    </TaxiStoreContext.Provider>
  );
};

export function useTaxiStore(): TaxiStoreContextValue {
  const ctx = useContext(TaxiStoreContext);
  if (!ctx) throw new Error('useTaxiStore must be used inside TaxiStoreProvider');
  return ctx;
}
