import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Car,
  CheckCircle2,
  Clock,
  IndianRupee,
  KeyRound,
  Navigation,
  Phone,
  Plus,
  Power,
  QrCode,
  ShieldCheck,
  Star,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useTaxiStore } from '../store/useTaxiStore';
import { VehicleType } from '../types/taxi';
import { formatDateTime, formatRupees } from '../utils/fare';
import { LeafletMap } from './LeafletMap';
import { PaymentStatusPill, StatusPill } from './PassengerBookingView';

export const DriverConsoleView: React.FC = () => {
  const {
    activeDriverProfile: driver,
    driverVehicles: vehicles,
    bookings,
    reviews,
    incomingRequests,
    driverActiveBooking,
    setDriverAvailability,
    acceptBooking,
    declineBooking,
    advanceTripStatus,
    verifyPayment,
    registerVehicle,
    deleteVehicle,
    showToast,
  } = useTaxiStore();

  const [subTab, setSubTab] = useState<'dispatch' | 'vehicles' | 'reviews'>('dispatch');
  const [otpInput, setOtpInput] = useState('');
  const [showVehicleModal, setShowVehicleModal] = useState(false);

  // New Vehicle form
  const [regNumber, setRegNumber] = useState('TN 69 EF 9012');
  const [vType, setVType] = useState<VehicleType>('sedan');
  const [make, setMake] = useState('Hyundai');
  const [model, setModel] = useState('Aura SX');
  const [color, setColor] = useState('White');

  const driverCompleted = useMemo(
    () =>
      bookings.filter(
        (b) => b.driver_id === driver.driver_id && b.status === 'completed'
      ),
    [bookings, driver.driver_id]
  );

  const totalEarnings = useMemo(
    () =>
      driverCompleted.reduce(
        (sum, b) => sum + (b.paid_amount ?? b.estimated_fare),
        0
      ),
    [driverCompleted]
  );

  const todayEarnings = useMemo(() => {
    const today = new Date().toDateString();
    return driverCompleted
      .filter((b) => new Date(b.completed_at ?? b.created_at).toDateString() === today)
      .reduce((sum, b) => sum + (b.paid_amount ?? b.estimated_fare), 0);
  }, [driverCompleted]);

  const activeVehicle = vehicles.find((v) => v.id === driver.active_vehicle_id) ?? vehicles[0];

  const driverReviews = useMemo(
    () => reviews.filter((r) => r.driver_id === driver.driver_id),
    [reviews, driver.driver_id]
  );

  const starCounts = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    driverReviews.forEach((r) => {
      if (counts[r.rating] !== undefined) counts[r.rating] += 1;
    });
    return counts;
  }, [driverReviews]);

  const handleRegisterVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regNumber.trim() || !make.trim() || !model.trim()) {
      showToast('Fill registration number, make, and model.');
      return;
    }
    registerVehicle({
      registration_number: regNumber.trim().toUpperCase(),
      vehicle_type: vType,
      make: make.trim(),
      model: model.trim(),
      color: color.trim() || 'White',
    });
    setShowVehicleModal(false);
  };

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      {/* Driver Cockpit Top Banner */}
      <div
        className="card-dark"
        style={{
          padding: '22px 24px',
          marginBottom: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 18,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="badge badge-yellow">DRIVER APP PORTAL</span>
            <span className="license-plate">
              {activeVehicle?.registration_number ?? 'NO VEHICLE'}
            </span>
            <span style={{ fontSize: 12.5, color: '#9CA3AF' }}>
              DL: <span className="mono">{driver.license_number}</span>
            </span>
          </div>
          <h1 style={{ fontSize: 25, fontWeight: 800, marginTop: 8 }}>
            Vanakkam, {driver.full_name}
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 4, fontSize: 13, color: '#D1D5DB' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Star size={14} fill="#F5C518" color="#F5C518" />{' '}
              <strong>{driver.avg_rating.toFixed(1)}</strong> ({driver.total_ratings} reviews)
            </span>
            <span>•</span>
            <span>{driver.total_trips} total trips</span>
            {activeVehicle && (
              <>
                <span>•</span>
                <span>
                  {activeVehicle.color} {activeVehicle.make} {activeVehicle.model}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Online / Offline Switch & Vehicle Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <select
            className="input input-dark"
            style={{ width: 'auto', minWidth: 210 }}
            value={driver.active_vehicle_id ?? ''}
            onChange={(e) => setDriverAvailability(driver.availability, e.target.value)}
            disabled={driver.availability === 'on_trip'}
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id} style={{ color: '#111827' }}>
                {v.registration_number} ({v.vehicle_type.toUpperCase()} • {v.model})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={driver.availability === 'on_trip'}
            onClick={() =>
              setDriverAvailability(
                driver.availability === 'offline' ? 'online' : 'offline'
              )
            }
            className={`btn btn-lg ${
              driver.availability === 'online'
                ? 'btn-success'
                : driver.availability === 'on_trip'
                ? 'btn-yellow'
                : 'btn-outline'
            }`}
          >
            <Power size={18} />
            {driver.availability === 'online'
              ? 'ONLINE (Receiving Rides)'
              : driver.availability === 'on_trip'
              ? 'ON ACTIVE TRIP'
              : 'GO ONLINE'}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid" style={{ marginBottom: 20 }}>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--staxi-text-muted)', fontSize: 12.5, fontWeight: 600 }}>
            <span>Today&apos;s Earnings</span>
            <IndianRupee size={15} />
          </div>
          <div className="tabular font-display" style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
            {formatRupees(todayEarnings)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--staxi-success)', marginTop: 2 }}>
            +100% settled direct to driver/merchant
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--staxi-text-muted)', fontSize: 12.5, fontWeight: 600 }}>
            <span>Total Earnings</span>
            <TrendingUp size={15} />
          </div>
          <div className="tabular font-display" style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
            {formatRupees(totalEarnings)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', marginTop: 2 }}>
            Across {driverCompleted.length} completed trips
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--staxi-text-muted)', fontSize: 12.5, fontWeight: 600 }}>
            <span>Open Ride Queue</span>
            <Navigation size={15} />
          </div>
          <div className="tabular font-display" style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
            {incomingRequests.length}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', marginTop: 2 }}>
            Live Kovilpatti requests
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--staxi-text-muted)', fontSize: 12.5, fontWeight: 600 }}>
            <span>Driver Rating</span>
            <Star size={15} color="#F59E0B" />
          </div>
          <div className="tabular font-display" style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
            {driver.avg_rating.toFixed(1)} ★
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', marginTop: 2 }}>
            From {driver.total_ratings} customer reviews
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        {[
          { id: 'dispatch' as const, label: `Live Dispatch & Active Trip (${incomingRequests.length})` },
          { id: 'vehicles' as const, label: `My Vehicles (${vehicles.length})` },
          { id: 'reviews' as const, label: `Customer Ratings & History (${driverReviews.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`btn btn-sm ${subTab === t.id ? 'btn-dark' : 'btn-outline'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DISPATCH & ACTIVE TRIP */}
      {subTab === 'dispatch' && (
        <div className="driver-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* ACTIVE TRIP COMMAND CENTER */}
            {driverActiveBooking && (
              <div
                className="card-elevated"
                style={{
                  padding: 22,
                  border: '2px solid var(--staxi-black)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <span className="badge badge-dark">ACTIVE TRIP • {driverActiveBooking.id}</span>
                    <h2 style={{ fontSize: 20, marginTop: 8 }}>
                      {driverActiveBooking.passenger_name}
                    </h2>
                    <div style={{ fontSize: 13, color: 'var(--staxi-text-muted)' }}>
                      {driverActiveBooking.passenger_phone} • {driverActiveBooking.distance_km} km
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="tabular font-display" style={{ fontSize: 24, fontWeight: 800 }}>
                      {formatRupees(driverActiveBooking.estimated_fare)}
                    </div>
                    <PaymentStatusPill status={driverActiveBooking.payment_status} />
                  </div>
                </div>

                {/* Pickup / Drop */}
                <div
                  style={{
                    marginTop: 14,
                    padding: 14,
                    borderRadius: 14,
                    background: 'var(--staxi-surface-muted)',
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                    Pickup: {driverActiveBooking.pickup_address}
                  </div>
                  <div style={{ fontSize: 13.5, marginTop: 6 }}>
                    Drop:{' '}
                    {driverActiveBooking.destination_address ||
                      `Hourly Rental (${driverActiveBooking.rental_package?.replace('_', ' ')})`}
                  </div>
                </div>

                {/* Payment Verification Check inside Active Trip */}
                <div
                  style={{
                    marginTop: 14,
                    padding: 14,
                    borderRadius: 14,
                    border: '1px solid var(--staxi-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5 }}>
                      {driverActiveBooking.payment_method === 'upi' ? (
                        <QrCode size={16} color="var(--staxi-red)" />
                      ) : (
                        <Banknote size={16} color="var(--staxi-success)" />
                      )}
                      <span>
                        Payment: {driverActiveBooking.payment_method.toUpperCase()}
                        {driverActiveBooking.upi_reference
                          ? ` • UTR ${driverActiveBooking.upi_reference}`
                          : ''}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--staxi-text-muted)', marginTop: 2 }}>
                      {driverActiveBooking.payment_status === 'verified' ||
                      driverActiveBooking.payment_status === 'cash_collected'
                        ? 'Payment verified & cleared.'
                        : driverActiveBooking.payment_method === 'upi'
                        ? 'Confirm UPI credit in your merchant SMS/app before ending trip.'
                        : 'Collect cash at trip end and tap Confirm Cash.'}
                    </div>
                  </div>

                  {driverActiveBooking.payment_status !== 'verified' &&
                    driverActiveBooking.payment_status !== 'cash_collected' && (
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() =>
                          verifyPayment(
                            driverActiveBooking.id,
                            true,
                            `${driver.full_name} (Driver)`
                          )
                        }
                      >
                        <ShieldCheck size={14} />
                        {driverActiveBooking.payment_method === 'upi'
                          ? 'Verify UPI UTR'
                          : 'Confirm Cash Collected'}
                      </button>
                    )}
                </div>

                {/* Step Action Controls */}
                <div style={{ marginTop: 16 }}>
                  {driverActiveBooking.status === 'driver_assigned' && (
                    <div style={{ display: 'flex', gap: 10 }}>
                      <a
                        href={`tel:${driverActiveBooking.passenger_phone}`}
                        className="btn btn-outline"
                      >
                        <Phone size={15} /> Call
                      </a>
                      <button
                        className="btn btn-primary btn-lg"
                        style={{ flex: 1 }}
                        onClick={() =>
                          advanceTripStatus(driverActiveBooking.id, 'driver_en_route')
                        }
                      >
                        Mark Arrived at Pickup
                      </button>
                    </div>
                  )}

                  {driverActiveBooking.status === 'driver_en_route' && (
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background: 'var(--staxi-yellow-soft)',
                        border: '1px solid #F59E0B',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 13 }}>
                          <KeyRound size={14} style={{ verticalAlign: 'middle' }} /> Enter Passenger 4-Digit Ride OTP
                        </span>
                        <span className="mono" style={{ fontSize: 11.5, color: '#854D0E' }}>
                          (Demo OTP: {driverActiveBooking.ride_otp})
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="input mono"
                          maxLength={4}
                          placeholder="4-digit OTP"
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value)}
                        />
                        <button
                          className="btn btn-dark"
                          onClick={() => {
                            const ok = advanceTripStatus(
                              driverActiveBooking.id,
                              'trip_in_progress',
                              otpInput
                            );
                            if (ok) setOtpInput('');
                          }}
                        >
                          Verify &amp; Start Trip
                        </button>
                      </div>
                    </div>
                  )}

                  {driverActiveBooking.status === 'trip_in_progress' && (
                    <button
                      className="btn btn-success btn-lg"
                      style={{ width: '100%' }}
                      onClick={() =>
                        advanceTripStatus(driverActiveBooking.id, 'completed')
                      }
                    >
                      <CheckCircle2 size={18} /> Complete Trip &amp; Settle{' '}
                      {formatRupees(driverActiveBooking.estimated_fare)}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* INCOMING REQUESTS QUEUE */}
            <div className="card-elevated" style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <h3 style={{ fontSize: 18 }}>Incoming Ride Requests</h3>
                  <p style={{ fontSize: 12.5, color: 'var(--staxi-text-muted)', margin: '2px 0 0' }}>
                    New bookings from passengers appear here automatically.
                  </p>
                </div>
                <StatusPill status={driver.availability === 'online' ? 'searching_driver' : 'cancelled'} />
              </div>

              {driver.availability === 'offline' ? (
                <div
                  style={{
                    padding: 28,
                    borderRadius: 14,
                    background: 'var(--staxi-surface-muted)',
                    textAlign: 'center',
                  }}
                >
                  <Power size={28} color="var(--staxi-text-muted)" />
                  <h4 style={{ marginTop: 8 }}>You are currently Offline</h4>
                  <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
                    Go Online above to accept incoming Kovilpatti ride requests.
                  </p>
                  <button
                    className="btn btn-success btn-sm"
                    style={{ marginTop: 10 }}
                    onClick={() => setDriverAvailability('online')}
                  >
                    Go Online Now
                  </button>
                </div>
              ) : incomingRequests.length === 0 ? (
                <div
                  style={{
                    padding: 28,
                    borderRadius: 14,
                    background: 'var(--staxi-surface-muted)',
                    textAlign: 'center',
                  }}
                >
                  <Clock size={28} color="var(--staxi-text-muted)" />
                  <h4 style={{ marginTop: 8 }}>No waiting ride requests</h4>
                  <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
                    Book a ride on the <strong>Book a Ride</strong> tab and it will appear right here!
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {incomingRequests.map((req) => (
                    <div
                      key={req.id}
                      style={{
                        padding: 16,
                        borderRadius: 16,
                        border: '1.5px solid var(--staxi-yellow)',
                        background: '#FFFDF5',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span className="mono" style={{ fontWeight: 800 }}>
                              {req.id}
                            </span>
                            <span className="badge badge-dark">
                              {req.vehicle_type.toUpperCase()}
                            </span>
                            <span className="badge badge-neutral">
                              {req.trip_type.replace('_', ' ')}
                            </span>
                            <PaymentStatusPill status={req.payment_status} />
                          </div>
                          <div style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
                            Passenger: <strong>{req.passenger_name}</strong> • {req.distance_km} km
                          </div>
                        </div>
                        <div className="tabular font-display" style={{ fontSize: 22, fontWeight: 800 }}>
                          {formatRupees(req.estimated_fare)}
                        </div>
                      </div>

                      <div style={{ marginTop: 12, fontSize: 13.5 }}>
                        <div>
                          <strong style={{ color: '#16A34A' }}>Pickup:</strong> {req.pickup_address}
                        </div>
                        <div style={{ marginTop: 4 }}>
                          <strong style={{ color: 'var(--staxi-red)' }}>Drop:</strong>{' '}
                          {req.destination_address || `Rental (${req.rental_package})`}
                        </div>
                        {req.upi_reference && (
                          <div className="mono" style={{ fontSize: 12, marginTop: 6, color: '#92400E' }}>
                            UPI UTR submitted: {req.upi_reference}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                        <button
                          className="btn btn-outline"
                          onClick={() => declineBooking(req.id)}
                        >
                          Decline
                        </button>
                        <button
                          className="btn btn-primary"
                          style={{ flex: 1 }}
                          disabled={Boolean(driverActiveBooking)}
                          onClick={() => acceptBooking(req.id)}
                        >
                          {driverActiveBooking
                            ? 'Finish Active Trip First'
                            : 'Accept Ride & Head to Pickup'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Live Map of Active Trip or First Incoming Request */}
          <div className="card-elevated" style={{ padding: 12 }}>
            {(() => {
              const focusBooking = driverActiveBooking ?? incomingRequests[0] ?? null;
              return (
                <>
                  <LeafletMap
                    pickup={focusBooking?.pickup ?? null}
                    destination={focusBooking?.destination ?? null}
                    height={440}
                    driverSpot={
                      focusBooking
                        ? {
                            lat: focusBooking.pickup.lat + 0.009,
                            lng: focusBooking.pickup.lng - 0.008,
                          }
                        : null
                    }
                  />
                  <div style={{ padding: '10px 8px 4px', fontSize: 12.5, color: 'var(--staxi-text-muted)' }}>
                    {focusBooking
                      ? `Showing route for ${focusBooking.id} (${focusBooking.pickup_address})`
                      : 'Kovilpatti dispatch radar active — waiting for ride pins.'}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* TAB 2: VEHICLE MANAGEMENT */}
      {subTab === 'vehicles' && (
        <div className="card-elevated" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ fontSize: 19 }}>Registered Fleet Vehicles</h3>
              <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', margin: '2px 0 0' }}>
                Add Sedan or SUV vehicles and pick which car you are driving today.
              </p>
            </div>
            <button className="btn btn-primary" onClick={() => setShowVehicleModal(true)}>
              <Plus size={16} /> Register Vehicle
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: 14,
            }}
          >
            {vehicles.map((v) => {
              const isActive = driver.active_vehicle_id === v.id;
              return (
                <div
                  key={v.id}
                  style={{
                    padding: 16,
                    borderRadius: 16,
                    border: isActive
                      ? '2px solid var(--staxi-black)'
                      : '1px solid var(--staxi-border)',
                    background: isActive ? 'var(--staxi-yellow-soft)' : '#FFFFFF',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="license-plate">{v.registration_number}</span>
                    <span className={`badge ${v.is_approved ? 'badge-success' : 'badge-warning'}`}>
                      {v.is_approved ? 'Approved' : 'Pending Approval'}
                    </span>
                  </div>
                  <div style={{ marginTop: 12, fontWeight: 800, fontSize: 16 }}>
                    {v.make} {v.model}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 2 }}>
                    {v.color} • {v.vehicle_type.toUpperCase()}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button
                      className={`btn btn-sm ${isActive ? 'btn-dark' : 'btn-outline'}`}
                      style={{ flex: 1 }}
                      onClick={() => setDriverAvailability(driver.availability, v.id)}
                    >
                      {isActive ? 'Active Vehicle' : 'Set Active'}
                    </button>
                    {vehicles.length > 1 && (
                      <button
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => deleteVehicle(v.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: RATINGS & DRIVER HISTORY */}
      {subTab === 'reviews' && (
        <div className="driver-grid">
          <div className="card-elevated" style={{ padding: 22 }}>
            <h3 style={{ fontSize: 19, marginBottom: 14 }}>Customer Feedback &amp; Reviews</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {driverReviews.length === 0 ? (
                <p style={{ fontSize: 13.5, color: 'var(--staxi-text-muted)' }}>
                  No customer reviews yet for this driver account. Complete a trip to receive ratings!
                </p>
              ) : (
                driverReviews.map((rev) => (
                <div
                  key={rev.id}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    border: '1px solid var(--staxi-border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <strong>{rev.passenger_name}</strong>{' '}
                      <span className="mono" style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)' }}>
                        • {rev.booking_id}
                      </span>
                    </div>
                    <span className="badge badge-yellow">
                      <Star size={12} fill="#854D0E" /> {rev.rating}.0
                    </span>
                  </div>
                  {rev.comment && (
                    <p style={{ margin: '8px 0', fontSize: 13.5 }}>“{rev.comment}”</p>
                  )}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {rev.tags.map((t) => (
                      <span key={t} className="badge badge-neutral">
                        {t}
                      </span>
                    ))}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', marginTop: 8 }}>
                    {formatDateTime(rev.created_at)}
                  </div>
                </div>
              ))
              )}
            </div>
          </div>

          <div className="card-elevated" style={{ padding: 22 }}>
            <h3 style={{ fontSize: 19 }}>Rating Breakdown</h3>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 10 }}>
              <span className="tabular font-display" style={{ fontSize: 42, fontWeight: 800 }}>
                {driver.avg_rating.toFixed(1)}
              </span>
              <span style={{ color: 'var(--staxi-text-muted)', fontSize: 13.5 }}>
                out of 5 ({driverReviews.length} reviews)
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
              {[5, 4, 3, 2, 1].map((score) => {
                const count = starCounts[score] ?? 0;
                const pct = driverReviews.length ? Math.round((count / driverReviews.length) * 100) : 0;
                return (
                  <div key={score} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                    <span style={{ width: 28, fontWeight: 700 }}>{score}★</span>
                    <div
                      style={{
                        flex: 1,
                        height: 8,
                        borderRadius: 99,
                        background: 'var(--staxi-surface-muted)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: 'var(--staxi-yellow)',
                        }}
                      />
                    </div>
                    <span className="tabular" style={{ width: 32, textAlign: 'right', color: 'var(--staxi-text-muted)' }}>
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>

            <h4 style={{ fontSize: 15, marginTop: 24, marginBottom: 10 }}>
              Recent Completed Driver Trips
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {driverCompleted.map((b) => (
                <div
                  key={b.id}
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    background: 'var(--staxi-surface-muted)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 12.5,
                  }}
                >
                  <div>
                    <strong className="mono">{b.id}</strong> • {b.pickup_address}
                  </div>
                  <strong className="tabular">{formatRupees(b.paid_amount ?? b.estimated_fare)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Register Vehicle Modal */}
      {showVehicleModal && (
        <div className="modal-backdrop" onClick={() => setShowVehicleModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 19 }}>Register New Vehicle</h3>
            <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
              Syncs with <code>POST /vehicles/</code> in the FastAPI backend.
            </p>
            <form onSubmit={handleRegisterVehicle} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Registration Number</label>
                <input
                  className="input mono"
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  placeholder="TN 69 AB 1234"
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Vehicle Category</label>
                <select
                  className="input"
                  value={vType}
                  onChange={(e) => setVType(e.target.value as VehicleType)}
                >
                  <option value="sedan">Sedan (4-Seater)</option>
                  <option value="suv">SUV (6/7-Seater)</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700 }}>Make</label>
                  <input className="input" value={make} onChange={(e) => setMake(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700 }}>Model</label>
                  <input className="input" value={model} onChange={(e) => setModel(e.target.value)} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Color</label>
                <input className="input" value={color} onChange={(e) => setColor(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ flex: 1 }}
                  onClick={() => setShowVehicleModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  <Car size={15} /> Save Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
