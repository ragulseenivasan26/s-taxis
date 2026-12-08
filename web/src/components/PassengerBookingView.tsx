import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Banknote,
  Car,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { KOVILPATTI_PLACES } from '../data/kovilpatti';
import { useTaxiStore } from '../store/useTaxiStore';
import {
  LatLng,
  PaymentMethod,
  RentalPackage,
  TripType,
  VehicleType,
} from '../types/taxi';
import {
  RENTAL_PACKAGES,
  buildUpiIntent,
  calculateFare,
  formatRupees,
} from '../utils/fare';
import { LeafletMap } from './LeafletMap';
import { RatingModal } from './RatingModal';

export const PassengerBookingView: React.FC = () => {
  const {
    session,
    activePassengerBooking,
    setActivePassengerBookingId,
    createBooking,
    cancelBooking,
    submitUpiUtr,
    simulateAutoAssignDriver,
    simulateWebhookSuccess,
    setActiveTab,
    showToast,
  } = useTaxiStore();

  const [tripType, setTripType] = useState<TripType>('one_way');
  const [pickupAddress, setPickupAddress] = useState(KOVILPATTI_PLACES[0].name);
  const [pickupPoint, setPickupPoint] = useState<LatLng>(KOVILPATTI_PLACES[0].point);
  const [destAddress, setDestAddress] = useState(KOVILPATTI_PLACES[9].name);
  const [destPoint, setDestPoint] = useState<LatLng>(KOVILPATTI_PLACES[9].point);
  const [vehicleType, setVehicleType] = useState<VehicleType>('sedan');
  const [ac, setAc] = useState<boolean>(true);
  const [rentalPackage, setRentalPackage] = useState<RentalPackage>('3hr_30km');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [pickMode, setPickMode] = useState<'pickup' | 'destination' | null>(null);
  const [focusedField, setFocusedField] = useState<'pickup' | 'destination' | null>(null);

  // Active booking helpers
  const [utrInput, setUtrInput] = useState('');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('Driver taking too long');
  const [ratingTarget, setRatingTarget] = useState<typeof activePassengerBooking>(null);

  const sedanFare = useMemo(
    () =>
      calculateFare({
        pickup: pickupPoint,
        destination: tripType === 'rental' ? null : destPoint,
        vehicleType: 'sedan',
        tripType,
        ac: false,
        rentalPackage,
      }),
    [pickupPoint, destPoint, tripType, rentalPackage]
  );

  const suvFare = useMemo(
    () =>
      calculateFare({
        pickup: pickupPoint,
        destination: tripType === 'rental' ? null : destPoint,
        vehicleType: 'suv',
        tripType,
        ac,
        rentalPackage,
      }),
    [pickupPoint, destPoint, tripType, ac, rentalPackage]
  );

  const selectedFare = vehicleType === 'sedan' ? sedanFare : suvFare;

  const filteredSuggestions = useMemo(() => {
    const q = (focusedField === 'pickup' ? pickupAddress : destAddress).toLowerCase().trim();
    if (!q) return KOVILPATTI_PLACES.slice(0, 6);
    const matches = KOVILPATTI_PLACES.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)
    );
    return matches.length > 0 ? matches : KOVILPATTI_PLACES.slice(0, 5);
  }, [focusedField, pickupAddress, destAddress]);

  const handleSelectPlace = (place: (typeof KOVILPATTI_PLACES)[number]) => {
    if (focusedField === 'pickup') {
      setPickupAddress(place.name);
      setPickupPoint(place.point);
    } else {
      setDestAddress(place.name);
      setDestPoint(place.point);
    }
    setFocusedField(null);
  };

  const handleSwap = () => {
    setPickupAddress(destAddress);
    setPickupPoint(destPoint);
    setDestAddress(pickupAddress);
    setDestPoint(pickupPoint);
  };

  const handleMapPick = (pt: LatLng) => {
    const label = `Pinned (${pt.lat.toFixed(4)}, ${pt.lng.toFixed(4)})`;
    if (pickMode === 'pickup') {
      setPickupPoint(pt);
      setPickupAddress(label);
    } else if (pickMode === 'destination') {
      setDestPoint(pt);
      setDestAddress(label);
    }
    setPickMode(null);
  };

  const handleBookNow = () => {
    if (tripType !== 'rental' && !destAddress.trim()) {
      showToast('Please choose a destination.');
      return;
    }
    createBooking({
      pickup: pickupPoint,
      pickupAddress,
      destination: tripType === 'rental' ? null : destPoint,
      destinationAddress: tripType === 'rental' ? null : destAddress,
      vehicleType: tripType === 'rental' ? 'sedan' : vehicleType,
      tripType,
      ac: vehicleType === 'suv' ? ac : false,
      rentalPackage: tripType === 'rental' ? rentalPackage : null,
      paymentMethod,
    });
  };

  const activeIntent = activePassengerBooking
    ? buildUpiIntent(activePassengerBooking.id, activePassengerBooking.estimated_fare)
    : null;

  const mapPickup = activePassengerBooking ? activePassengerBooking.pickup : pickupPoint;
  const mapDest = activePassengerBooking
    ? activePassengerBooking.destination
    : tripType === 'rental'
    ? null
    : destPoint;

  const mapRoute = useMemo(() => {
    if (!mapPickup || !mapDest) return [];
    return calculateFare({
      pickup: mapPickup,
      destination: mapDest,
      vehicleType: 'sedan',
      tripType: 'one_way',
      ac: false,
      rentalPackage: null,
    }).route_geometry;
  }, [mapPickup, mapDest]);

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      {/* Hero Banner */}
      <div
        className="card-dark"
        style={{
          padding: '20px 24px',
          marginBottom: 22,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <span className="badge badge-yellow">
              <Sparkles size={12} /> KOVILPATTI &amp; TAMIL NADU OUTSTATION
            </span>
            <span style={{ fontSize: 12, color: '#9CA3AF' }}>
              Official S-TAXI Tariff • Zero Surge
            </span>
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: '#FFFFFF' }}>
            Hello {session?.full_name.split(' ')[0] || 'there'}, where are you going?
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#D1D5DB' }}>
            Book verified Sedans, Innova SUVs, or Hourly Rentals in seconds — pay via Cash or Verified UPI.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            className="btn btn-yellow btn-sm"
            onClick={() => setActiveTab('history')}
          >
            <Clock size={15} /> My Trips &amp; Ratings
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="passenger-grid">
        {/* LEFT COLUMN: Either Active Booking Tracker OR Booking Form */}
        <div>
          {activePassengerBooking ? (
            <div className="card-elevated" style={{ padding: 22 }}>
              {/* Booking Status Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="mono" style={{ fontWeight: 800, fontSize: 15 }}>
                      {activePassengerBooking.id}
                    </span>
                    <StatusPill status={activePassengerBooking.status} />
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
                    {activePassengerBooking.trip_type.replace('_', ' ').toUpperCase()} •{' '}
                    {activePassengerBooking.vehicle_type.toUpperCase()}
                    {activePassengerBooking.ac ? ' (A/C)' : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="tabular font-display" style={{ fontSize: 22, fontWeight: 800 }}>
                    {formatRupees(activePassengerBooking.estimated_fare)}
                  </div>
                  <PaymentStatusPill status={activePassengerBooking.payment_status} />
                </div>
              </div>

              {/* Route Card */}
              <div
                style={{
                  marginTop: 16,
                  padding: 14,
                  borderRadius: 14,
                  background: 'var(--staxi-surface-muted)',
                }}
              >
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      marginTop: 5,
                      borderRadius: 99,
                      background: 'var(--staxi-success)',
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                    {activePassengerBooking.pickup_address}
                  </div>
                </div>
                {activePassengerBooking.destination_address && (
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      marginTop: 10,
                      paddingTop: 10,
                      borderTop: '1px dashed var(--staxi-border)',
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        marginTop: 5,
                        borderRadius: 99,
                        background: 'var(--staxi-red)',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                      {activePassengerBooking.destination_address}
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 1: UPI Payment Verification Checkout (if payment_pending) */}
              {activePassengerBooking.status === 'payment_pending' && activeIntent && (
                <div
                  style={{
                    marginTop: 18,
                    padding: 16,
                    borderRadius: 16,
                    border: '1.5px solid #F59E0B',
                    background: '#FFFBEB',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
                    <QrCode size={18} color="#B45309" />
                    <span>Complete UPI Payment &amp; Verify</span>
                  </div>
                  <p style={{ fontSize: 12.5, color: '#78350F', margin: '6px 0 14px' }}>
                    Scan with Google Pay, PhonePe, or Paytm, then enter your 12-digit UTR number to dispatch nearby drivers immediately.
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      gap: 16,
                      alignItems: 'center',
                      background: '#FFFFFF',
                      padding: 14,
                      borderRadius: 14,
                      border: '1px solid #FDE68A',
                      flexWrap: 'wrap',
                    }}
                  >
                    <QRCodeSVG value={activeIntent.upiUri} size={112} level="M" />
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)' }}>
                        S-TAXI Merchant VPA
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 2,
                        }}
                      >
                        <code className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                          {activeIntent.vpa}
                        </code>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '4px 6px' }}
                          onClick={() => {
                            navigator.clipboard?.writeText(activeIntent.vpa);
                            showToast('Merchant VPA copied!');
                          }}
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                      <div style={{ fontSize: 12, marginTop: 6, color: 'var(--staxi-text-muted)' }}>
                        Ref: <span className="mono">{activeIntent.txRef}</span>
                      </div>
                      <a
                        href={activeIntent.upiUri}
                        className="btn btn-dark btn-sm"
                        style={{ marginTop: 10 }}
                      >
                        Open UPI App
                      </a>
                    </div>
                  </div>

                  <div style={{ marginTop: 14 }}>
                    <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>
                      Enter 12-Digit UPI UTR / Reference No.
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="input mono"
                        placeholder="e.g. 434198201122"
                        value={utrInput}
                        onChange={(e) => setUtrInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          if (utrInput.trim().length < 8) {
                            showToast('Enter at least 8 characters for UTR.');
                            return;
                          }
                          submitUpiUtr(activePassengerBooking.id, utrInput);
                          setUtrInput('');
                        }}
                      >
                        Submit UTR
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ marginTop: 10, width: '100%' }}
                      onClick={() => simulateWebhookSuccess(activePassengerBooking.id)}
                    >
                      <ShieldCheck size={14} /> Demo: Simulate Instant Bank Webhook Verification
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Searching for Driver */}
              {activePassengerBooking.status === 'searching_driver' && (
                <div
                  style={{
                    marginTop: 18,
                    padding: 18,
                    borderRadius: 16,
                    background: 'var(--staxi-yellow-soft)',
                    border: '1px solid rgba(245,197,24,0.5)',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 99,
                      background: 'var(--staxi-black)',
                      color: 'var(--staxi-yellow)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 10,
                    }}
                  >
                    <Navigation size={24} />
                  </div>
                  <h4 style={{ fontSize: 16 }}>Broadcasting to nearby S-TAXI drivers…</h4>
                  <p style={{ fontSize: 13, color: '#4B5563', margin: '4px 0 14px' }}>
                    Your booking is live in the <strong>Driver Console</strong> queue right now!
                  </p>

                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      background: '#FFFFFF',
                      padding: '8px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--staxi-border)',
                      marginBottom: 14,
                    }}
                  >
                    <KeyRound size={15} color="var(--staxi-red)" />
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>Ride Start OTP:</span>
                    <span className="mono" style={{ fontSize: 16, fontWeight: 800, letterSpacing: 2 }}>
                      {activePassengerBooking.ride_otp}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                      onClick={() => simulateAutoAssignDriver(activePassengerBooking.id)}
                    >
                      Demo: Simulate Driver Accept
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Driver Assigned / En Route / In Progress */}
              {(activePassengerBooking.status === 'driver_assigned' ||
                activePassengerBooking.status === 'driver_en_route' ||
                activePassengerBooking.status === 'trip_in_progress') && (
                <div style={{ marginTop: 18 }}>
                  {/* OTP Banner */}
                  {activePassengerBooking.status !== 'trip_in_progress' && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '12px 16px',
                        borderRadius: 14,
                        background: 'var(--staxi-black)',
                        color: '#FFFFFF',
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>
                          Share this OTP when driver arrives
                        </div>
                        <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                          {activePassengerBooking.status === 'driver_en_route'
                            ? 'Driver has arrived at pickup!'
                            : 'Driver is heading to pickup'}
                        </div>
                      </div>
                      <div
                        className="mono"
                        style={{
                          background: 'var(--staxi-yellow)',
                          color: 'var(--staxi-black)',
                          padding: '6px 14px',
                          borderRadius: 10,
                          fontSize: 20,
                          fontWeight: 800,
                          letterSpacing: 3,
                        }}
                      >
                        {activePassengerBooking.ride_otp}
                      </div>
                    </div>
                  )}

                  {/* Driver Profile Card */}
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      border: '1px solid var(--staxi-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 800, fontSize: 16 }}>
                          {activePassengerBooking.driver_name}
                        </span>
                        <span className="badge badge-yellow">
                          <Star size={11} fill="#854D0E" />{' '}
                          {activePassengerBooking.driver_avg_rating?.toFixed(1) ?? '4.9'}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
                        {activePassengerBooking.vehicle_label}
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <span className="license-plate">
                          {activePassengerBooking.vehicle_number}
                        </span>
                      </div>
                    </div>
                    <a
                      href={`tel:${activePassengerBooking.driver_phone}`}
                      className="btn btn-outline btn-sm"
                    >
                      <Phone size={14} /> Call Driver
                    </a>
                  </div>

                  {/* Live Stepper */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 8,
                      marginTop: 14,
                    }}
                  >
                    {[
                      { label: 'Assigned', done: true },
                      {
                        label: 'At Pickup',
                        done:
                          activePassengerBooking.status === 'driver_en_route' ||
                          activePassengerBooking.status === 'trip_in_progress',
                      },
                      {
                        label: 'On Trip',
                        done: activePassengerBooking.status === 'trip_in_progress',
                      },
                    ].map((s) => (
                      <div
                        key={s.label}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          textAlign: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                          background: s.done
                            ? 'var(--staxi-success-soft)'
                            : 'var(--staxi-surface-muted)',
                          color: s.done ? '#15803D' : 'var(--staxi-text-muted)',
                        }}
                      >
                        {s.label}
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      marginTop: 14,
                      padding: '10px 14px',
                      borderRadius: 12,
                      background: 'var(--staxi-surface-muted)',
                      fontSize: 12.5,
                      color: 'var(--staxi-text-muted)',
                      textAlign: 'center',
                    }}
                  >
                    Live status updates automatically when your driver advances the trip in the Driver Portal.
                  </div>
                </div>
              )}

              {/* STEP 4: Completed Receipt + Rate Driver */}
              {activePassengerBooking.status === 'completed' && (
                <div
                  style={{
                    marginTop: 18,
                    padding: 18,
                    borderRadius: 16,
                    background: 'var(--staxi-success-soft)',
                    border: '1px solid rgba(22,163,74,0.25)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <CheckCircle2 size={24} color="#16A34A" />
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 16 }}>
                        Trip Complete — Paid {formatRupees(activePassengerBooking.paid_amount ?? activePassengerBooking.estimated_fare)}
                      </div>
                      <div style={{ fontSize: 12.5, color: '#166534' }}>
                        {activePassengerBooking.driver_name} •{' '}
                        {activePassengerBooking.vehicle_number}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                    {!activePassengerBooking.rating_score ? (
                      <button
                        className="btn btn-primary"
                        style={{ flex: 1 }}
                        onClick={() => setRatingTarget(activePassengerBooking)}
                      >
                        <Star size={15} /> Rate Your Driver
                      </button>
                    ) : (
                      <span className="badge badge-yellow" style={{ padding: '8px 14px' }}>
                        <Star size={13} fill="#854D0E" /> Rated {activePassengerBooking.rating_score}/5
                      </span>
                    )}
                    <button
                      className="btn btn-dark"
                      style={{ flex: 1 }}
                      onClick={() => setActivePassengerBookingId(null)}
                    >
                      Book Another Ride
                    </button>
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              {activePassengerBooking.status !== 'completed' &&
                activePassengerBooking.status !== 'cancelled' && (
                  <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                    <button
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => setShowCancelModal(true)}
                    >
                      <XCircle size={14} /> Cancel Ride
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ marginLeft: 'auto' }}
                      onClick={() => setActivePassengerBookingId(null)}
                    >
                      + New Booking
                    </button>
                  </div>
                )}
            </div>
          ) : (
            /* BOOKING FORM */
            <div className="card-elevated" style={{ padding: 22 }}>
              {/* Trip Type Segmented Tabs */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 6,
                  padding: 4,
                  borderRadius: 14,
                  background: 'var(--staxi-surface-muted)',
                  marginBottom: 18,
                }}
              >
                {[
                  { id: 'one_way' as TripType, label: 'One-Way' },
                  { id: 'round_trip' as TripType, label: 'Round Trip' },
                  { id: 'rental' as TripType, label: 'Rental' },
                ].map((t) => {
                  const active = tripType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTripType(t.id)}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 10,
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: 13,
                        background: active ? '#FFFFFF' : 'transparent',
                        color: active ? 'var(--staxi-black)' : 'var(--staxi-text-muted)',
                        boxShadow: active ? 'var(--shadow-sm)' : 'none',
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Location Pickers */}
              <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 99,
                      background: 'var(--staxi-success)',
                      flexShrink: 0,
                    }}
                  />
                  <input
                    className="input"
                    placeholder="Pickup location in Kovilpatti..."
                    value={pickupAddress}
                    onFocus={() => setFocusedField('pickup')}
                    onChange={(e) => setPickupAddress(e.target.value)}
                  />
                  <button
                    type="button"
                    className={`btn btn-sm ${
                      pickMode === 'pickup' ? 'btn-yellow' : 'btn-outline'
                    }`}
                    title="Pick pickup on map"
                    onClick={() =>
                      setPickMode((m) => (m === 'pickup' ? null : 'pickup'))
                    }
                  >
                    <MapPin size={15} />
                  </button>
                </div>

                {tripType !== 'rental' && (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        margin: '6px 0',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={handleSwap}
                      >
                        <ArrowLeftRight size={13} /> Swap
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: 99,
                          background: 'var(--staxi-red)',
                          flexShrink: 0,
                        }}
                      />
                      <input
                        className="input"
                        placeholder="Where to? (Sathur, Madurai, Airport...)"
                        value={destAddress}
                        onFocus={() => setFocusedField('destination')}
                        onChange={(e) => setDestAddress(e.target.value)}
                      />
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          pickMode === 'destination' ? 'btn-yellow' : 'btn-outline'
                        }`}
                        title="Pick destination on map"
                        onClick={() =>
                          setPickMode((m) =>
                            m === 'destination' ? null : 'destination'
                          )
                        }
                      >
                        <MapPin size={15} />
                      </button>
                    </div>
                  </>
                )}

                {/* Landmark Suggestions Dropdown */}
                {focusedField && (
                  <div
                    className="card-elevated"
                    style={{
                      marginTop: 8,
                      padding: 6,
                      maxHeight: 210,
                      overflowY: 'auto',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '4px 10px',
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'var(--staxi-text-muted)',
                      }}
                    >
                      <span>POPULAR KOVILPATTI &amp; OUTSTATION STOPS</span>
                      <button
                        type="button"
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                        onClick={() => setFocusedField(null)}
                      >
                        Close
                      </button>
                    </div>
                    {filteredSuggestions.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => handleSelectPlace(place)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          background: 'transparent',
                          border: 'none',
                          padding: '8px 10px',
                          borderRadius: 10,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{place.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)' }}>
                            {place.address}
                          </div>
                        </div>
                        <span className="badge badge-neutral">{place.category}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Rental Packages OR Sedan / SUV Selection */}
              <div style={{ marginTop: 20 }}>
                {tripType === 'rental' ? (
                  <>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        marginBottom: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>Select Hourly Rental Package</span>
                      <span className="badge badge-neutral">Sedan Only</span>
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, 1fr)',
                        gap: 10,
                      }}
                    >
                      {RENTAL_PACKAGES.map((pkg) => {
                        const active = rentalPackage === pkg.id;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => {
                              setRentalPackage(pkg.id);
                              setVehicleType('sedan');
                            }}
                            style={{
                              padding: 12,
                              borderRadius: 14,
                              textAlign: 'left',
                              cursor: 'pointer',
                              border: active
                                ? '2px solid var(--staxi-black)'
                                : '1.5px solid var(--staxi-border)',
                              background: active ? 'var(--staxi-yellow-soft)' : '#FFFFFF',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                              <Timer size={14} /> {pkg.label}
                            </div>
                            <div className="tabular font-display" style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>
                              {formatRupees(pkg.price)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 10,
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 700 }}>Choose Vehicle</span>
                      <span className="tabular" style={{ fontSize: 12.5, color: 'var(--staxi-text-muted)' }}>
                        {selectedFare.distance_km} km • ~{selectedFare.duration_minutes} min
                        {tripType === 'round_trip' ? ' (round trip)' : ''}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {[
                        {
                          type: 'sedan' as VehicleType,
                          title: 'S-TAXI Sedan',
                          sub: 'Dzire / Etios • 4 seats • ₹100 batta incl.',
                          fare: sedanFare,
                        },
                        {
                          type: 'suv' as VehicleType,
                          title: 'S-TAXI SUV',
                          sub: 'Innova / Ertiga • 6-7 seats • ₹200 batta incl.',
                          fare: suvFare,
                        },
                      ].map((opt) => {
                        const active = vehicleType === opt.type;
                        return (
                          <div
                            key={opt.type}
                            onClick={() => setVehicleType(opt.type)}
                            style={{
                              padding: 14,
                              borderRadius: 14,
                              cursor: 'pointer',
                              border: active
                                ? '2px solid var(--staxi-black)'
                                : '1.5px solid var(--staxi-border)',
                              background: active ? 'var(--staxi-yellow-soft)' : '#FFFFFF',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 12,
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Car size={18} />
                                <span className="font-display" style={{ fontWeight: 800, fontSize: 15 }}>
                                  {opt.title}
                                </span>
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--staxi-text-muted)', marginTop: 3 }}>
                                {opt.sub}
                              </div>
                              <div style={{ fontSize: 11.5, color: '#4B5563', marginTop: 2 }}>
                                {opt.fare.rate_label}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <div className="tabular font-display" style={{ fontSize: 20, fontWeight: 800 }}>
                                {formatRupees(opt.fare.estimated_fare)}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--staxi-text-muted)' }}>
                                Base {formatRupees(opt.fare.base_fare)} + {formatRupees(opt.fare.batta)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {vehicleType === 'suv' && (
                      <label
                        style={{
                          marginTop: 10,
                          padding: '10px 14px',
                          borderRadius: 12,
                          background: 'var(--staxi-surface-muted)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          cursor: 'pointer',
                          fontSize: 13.5,
                          fontWeight: 600,
                        }}
                      >
                        <span>Air Conditioning (A/C — ₹17/km vs ₹16/km)</span>
                        <input
                          type="checkbox"
                          checked={ac}
                          onChange={(e) => setAc(e.target.checked)}
                          style={{ width: 18, height: 18, accentColor: '#111315' }}
                        />
                      </label>
                    )}
                  </>
                )}
              </div>

              {/* Payment Method */}
              <div style={{ marginTop: 18 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                  Payment Method
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    style={{
                      padding: '11px 12px',
                      borderRadius: 12,
                      cursor: 'pointer',
                      border:
                        paymentMethod === 'upi'
                          ? '2px solid var(--staxi-black)'
                          : '1.5px solid var(--staxi-border)',
                      background: paymentMethod === 'upi' ? '#FFFFFF' : 'var(--staxi-surface-muted)',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13.5 }}>
                      <QrCode size={16} color="var(--staxi-red)" /> UPI / GPay
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', marginTop: 2 }}>
                      QR + UTR Verification
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    style={{
                      padding: '11px 12px',
                      borderRadius: 12,
                      cursor: 'pointer',
                      border:
                        paymentMethod === 'cash'
                          ? '2px solid var(--staxi-black)'
                          : '1.5px solid var(--staxi-border)',
                      background: paymentMethod === 'cash' ? '#FFFFFF' : 'var(--staxi-surface-muted)',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13.5 }}>
                      <Banknote size={16} color="var(--staxi-success)" /> Pay Cash
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', marginTop: 2 }}>
                      Driver confirms at drop
                    </div>
                  </button>
                </div>
              </div>

              {/* Toll Disclaimer */}
              <div
                style={{
                  marginTop: 14,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'var(--staxi-surface-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                  color: 'var(--staxi-text-muted)',
                }}
              >
                <Info size={14} style={{ flexShrink: 0 }} />
                <span>Highway toll gate &amp; parking charges (if any) are extra at actuals.</span>
              </div>

              {/* Confirm CTA */}
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ width: '100%', marginTop: 16 }}
                onClick={handleBookNow}
              >
                <span>
                  Confirm {tripType === 'rental' ? 'Rental' : vehicleType.toUpperCase()} •{' '}
                  {formatRupees(selectedFare.estimated_fare)}
                </span>
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Kovilpatti Interactive Map + Quick Landmarks */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card-elevated" style={{ padding: 12 }}>
            <LeafletMap
              pickup={mapPickup}
              destination={mapDest}
              routeGeometry={mapRoute}
              pickMode={pickMode}
              onMapPick={handleMapPick}
              height={460}
              driverSpot={
                activePassengerBooking &&
                (activePassengerBooking.status === 'driver_assigned' ||
                  activePassengerBooking.status === 'driver_en_route')
                  ? {
                      lat: mapPickup.lat + 0.008,
                      lng: mapPickup.lng - 0.007,
                    }
                  : null
              }
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 8px 4px',
                fontSize: 12.5,
                color: 'var(--staxi-text-muted)',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <span>
                <strong style={{ color: '#16A34A' }}>P</strong> Pickup •{' '}
                <strong style={{ color: 'var(--staxi-red)' }}>D</strong> Destination • OpenStreetMap
              </span>
              {!activePassengerBooking && tripType !== 'rental' && (
                <span>
                  Tip: Click the <MapPin size={12} style={{ verticalAlign: 'middle' }} /> pin button to click any spot on the map!
                </span>
              )}
            </div>
          </div>

          {/* Quick Kovilpatti Route Presets */}
          {!activePassengerBooking && tripType !== 'rental' && (
            <div className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
                Popular Routes from Kovilpatti
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  { label: 'Railway Stn → Ettayapuram', from: 0, to: 4 },
                  { label: 'New Bus Stand → Tuticorin Airport', from: 1, to: 7 },
                  { label: 'Kovilpatti → Sivakasi', from: 0, to: 6 },
                  { label: 'Kovilpatti → Tirunelveli', from: 1, to: 8 },
                  { label: 'Kovilpatti → Madurai', from: 0, to: 9 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setPickupAddress(KOVILPATTI_PLACES[preset.from].name);
                      setPickupPoint(KOVILPATTI_PLACES[preset.from].point);
                      setDestAddress(KOVILPATTI_PLACES[preset.to].name);
                      setDestPoint(KOVILPATTI_PLACES[preset.to].point);
                    }}
                  >
                    <Clock size={12} /> {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cancel Reason Modal */}
      {showCancelModal && activePassengerBooking && (
        <div className="modal-backdrop" onClick={() => setShowCancelModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 18 }}>Cancel Ride {activePassengerBooking.id}?</h3>
            <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 6 }}>
              Let us know why so we can improve Kovilpatti dispatch times.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
              {[
                'Driver taking too long',
                'Changed travel plans',
                'Entered wrong pickup or drop address',
                'Booked another cab',
              ].map((reason) => (
                <label
                  key={reason}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '1px solid var(--staxi-border)',
                    cursor: 'pointer',
                    fontSize: 13.5,
                  }}
                >
                  <input
                    type="radio"
                    name="cancelReason"
                    checked={cancelReason === reason}
                    onChange={() => setCancelReason(reason)}
                  />
                  {reason}
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button
                className="btn btn-outline"
                style={{ flex: 1 }}
                onClick={() => setShowCancelModal(false)}
              >
                Keep Ride
              </button>
              <button
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => {
                  cancelBooking(activePassengerBooking.id, cancelReason);
                  setShowCancelModal(false);
                  setActivePassengerBookingId(null);
                }}
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {ratingTarget && (
        <RatingModal booking={ratingTarget} onClose={() => setRatingTarget(null)} />
      )}
    </div>
  );
};

export const StatusPill: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, { label: string; cls: string }> = {
    payment_pending: { label: 'Payment Pending', cls: 'badge-warning' },
    searching_driver: { label: 'Searching Driver', cls: 'badge-yellow' },
    driver_assigned: { label: 'Driver Assigned', cls: 'badge-info' },
    driver_en_route: { label: 'Arrived / En Route', cls: 'badge-info' },
    trip_in_progress: { label: 'Trip In Progress', cls: 'badge-dark' },
    completed: { label: 'Completed', cls: 'badge-success' },
    cancelled: { label: 'Cancelled', cls: 'badge-danger' },
  };
  const item = map[status] ?? { label: status, cls: 'badge-neutral' };
  return <span className={`badge ${item.cls}`}>{item.label}</span>;
};

export const PaymentStatusPill: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: 'Pay Pending', cls: 'badge-neutral' },
    utr_submitted: { label: 'UTR Submitted', cls: 'badge-warning' },
    verified: { label: 'UPI Verified', cls: 'badge-success' },
    cash_collected: { label: 'Cash Collected', cls: 'badge-success' },
    failed: { label: 'Pay Failed', cls: 'badge-danger' },
  };
  const item = map[status] ?? { label: status, cls: 'badge-neutral' };
  return <span className={`badge ${item.cls}`}>{item.label}</span>;
};
