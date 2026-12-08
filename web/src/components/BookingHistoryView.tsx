import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Car,
  CheckCircle2,
  MapPin,
  Receipt,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useTaxiStore } from '../store/useTaxiStore';
import { Booking } from '../types/taxi';
import { formatDateTime, formatRupees } from '../utils/fare';
import { PaymentStatusPill, StatusPill } from './PassengerBookingView';
import { RatingModal } from './RatingModal';

export const BookingHistoryView: React.FC = () => {
  const {
    session,
    passengerBookings: bookings,
    setActivePassengerBookingId,
    setActiveTab,
  } = useTaxiStore();
  const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [query, setQuery] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState<Booking | null>(null);
  const [ratingBooking, setRatingBooking] = useState<Booking | null>(null);

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (filter === 'completed' && b.status !== 'completed') return false;
      if (filter === 'cancelled' && b.status !== 'cancelled') return false;
      if (
        filter === 'active' &&
        (b.status === 'completed' || b.status === 'cancelled')
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${b.id} ${b.pickup_address} ${b.destination_address ?? ''} ${
          b.driver_name ?? ''
        } ${b.vehicle_number ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, filter, query]);

  const completedBookings = bookings.filter((b) => b.status === 'completed');
  const totalSpent = completedBookings.reduce(
    (sum, b) => sum + (b.paid_amount ?? b.estimated_fare),
    0
  );
  const unratedCount = completedBookings.filter((b) => !b.rating_score).length;

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      {/* Header + Stats */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 16,
          flexWrap: 'wrap',
          marginBottom: 20,
        }}
      >
        <div>
          <span className="badge badge-neutral">BOOKING HISTORY &amp; CUSTOMER RATINGS</span>
          <h1 style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>My Trips &amp; Receipts</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--staxi-text-muted)' }}>
            Track active bookings, inspect fare &amp; payment verification receipts, and rate your S-TAXI drivers.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div className="card" style={{ padding: '10px 16px', minWidth: 130 }}>
            <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', fontWeight: 600 }}>
              Total Trips
            </div>
            <div className="tabular font-display" style={{ fontSize: 20, fontWeight: 800 }}>
              {bookings.length}
            </div>
          </div>
          <div className="card" style={{ padding: '10px 16px', minWidth: 145 }}>
            <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', fontWeight: 600 }}>
              Total Settled
            </div>
            <div className="tabular font-display" style={{ fontSize: 20, fontWeight: 800 }}>
              {formatRupees(totalSpent)}
            </div>
          </div>
          {unratedCount > 0 && (
            <div
              className="card"
              style={{
                padding: '10px 16px',
                background: 'var(--staxi-yellow-soft)',
                borderColor: '#F59E0B',
              }}
            >
              <div style={{ fontSize: 11.5, color: '#854D0E', fontWeight: 700 }}>
                Pending Reviews
              </div>
              <div className="tabular font-display" style={{ fontSize: 20, fontWeight: 800 }}>
                {unratedCount} trip{unratedCount > 1 ? 's' : ''}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filters & Search */}
      <div
        className="card"
        style={{
          padding: 14,
          marginBottom: 18,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'all', label: 'All Trips' },
              { id: 'active', label: 'Active' },
              { id: 'completed', label: 'Completed' },
              { id: 'cancelled', label: 'Cancelled' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`btn btn-sm ${filter === tab.id ? 'btn-dark' : 'btn-outline'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 250, flex: '0 1 320px' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--staxi-text-muted)',
            }}
          />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search ID, address, driver, plate..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Trips List */}
      {filtered.length === 0 ? (
        <div className="card" style={{ padding: 42, textAlign: 'center' }}>
          <Car size={36} color="var(--staxi-text-muted)" style={{ marginBottom: 8 }} />
          <h3>No matching bookings</h3>
          <p style={{ fontSize: 13.5, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
            Try changing the status filter or book a new ride from Kovilpatti.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((b) => (
            <div key={b.id} className="card" style={{ padding: 18 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="mono" style={{ fontWeight: 800, fontSize: 14.5 }}>
                      {b.id}
                    </span>
                    <StatusPill status={b.status} />
                    <PaymentStatusPill status={b.payment_status} />
                    <span className="badge badge-neutral">
                      {b.trip_type.replace('_', ' ')} • {b.vehicle_type.toUpperCase()}
                    </span>
                  </div>

                  <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 99,
                          background: 'var(--staxi-success)',
                        }}
                      />
                      <strong>{b.pickup_address}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 99,
                          background: 'var(--staxi-red)',
                        }}
                      />
                      <span>
                        {b.destination_address ||
                          `Hourly Rental (${b.rental_package?.replace('_', ' / ') ?? 'Package'})`}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      marginTop: 12,
                      fontSize: 12.5,
                      color: 'var(--staxi-text-muted)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={13} /> {formatDateTime(b.created_at)}
                    </span>
                    {b.driver_name && (
                      <span>
                        Driver: <strong style={{ color: 'var(--staxi-text)' }}>{b.driver_name}</strong>{' '}
                        ({b.vehicle_number})
                      </span>
                    )}
                    {b.upi_reference && (
                      <span className="mono">UTR: {b.upi_reference}</span>
                    )}
                    {b.cancellation_reason && (
                      <span style={{ color: 'var(--staxi-danger)' }}>
                        Reason: {b.cancellation_reason}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Fare & Actions */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: 10,
                  }}
                >
                  <div style={{ textAlign: 'right' }}>
                    <div className="tabular font-display" style={{ fontSize: 22, fontWeight: 800 }}>
                      {formatRupees(b.paid_amount ?? b.estimated_fare)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)' }}>
                      {b.distance_km} km • {b.payment_method.toUpperCase()}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {session?.role === 'passenger' &&
                      b.status !== 'completed' &&
                      b.status !== 'cancelled' && (
                        <button
                          className="btn btn-dark btn-sm"
                          onClick={() => {
                            setActivePassengerBookingId(b.id);
                            setActiveTab('book');
                          }}
                        >
                          <MapPin size={13} /> Track Live
                        </button>
                      )}

                    {session?.role === 'passenger' &&
                      b.status === 'completed' &&
                      !b.rating_score && (
                        <button
                          className="btn btn-yellow btn-sm"
                          onClick={() => setRatingBooking(b)}
                        >
                          <Star size={13} /> Rate Driver
                        </button>
                      )}

                    {b.rating_score && (
                      <span className="badge badge-yellow" style={{ padding: '6px 10px' }}>
                        <Star size={12} fill="#854D0E" /> Rated {b.rating_score}/5
                      </span>
                    )}

                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => setSelectedReceipt(b)}
                    >
                      <Receipt size={13} /> Receipt
                    </button>
                  </div>
                </div>
              </div>

              {b.rating_comment && (
                <div
                  style={{
                    marginTop: 12,
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'var(--staxi-surface-muted)',
                    fontSize: 12.5,
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <span>“{b.rating_comment}”</span>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {b.rating_tags.map((t) => (
                      <span key={t} className="badge badge-neutral">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Receipt Modal */}
      {selectedReceipt && (
        <div className="modal-backdrop" onClick={() => setSelectedReceipt(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img
                  src="/logo_square.png"
                  alt="S-TAXI"
                  style={{ width: 34, height: 34, borderRadius: 8 }}
                />
                <div>
                  <h3 style={{ fontSize: 18 }}>Trip Receipt</h3>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--staxi-text-muted)' }}>
                    {selectedReceipt.id}
                  </div>
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedReceipt(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="taxi-checker-strip" style={{ margin: '14px 0', borderRadius: 4 }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--staxi-text-muted)' }}>Pickup</span>
                <strong style={{ textAlign: 'right', maxWidth: '65%' }}>
                  {selectedReceipt.pickup_address}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--staxi-text-muted)' }}>Drop</span>
                <strong style={{ textAlign: 'right', maxWidth: '65%' }}>
                  {selectedReceipt.destination_address || 'Hourly Rental Package'}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--staxi-text-muted)' }}>Driver &amp; Vehicle</span>
                <strong>
                  {selectedReceipt.driver_name || 'Unassigned'} •{' '}
                  {selectedReceipt.vehicle_number || '-'}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--staxi-text-muted)' }}>Payment Method</span>
                <strong>{selectedReceipt.payment_method.toUpperCase()}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--staxi-text-muted)' }}>Verification Status</span>
                <PaymentStatusPill status={selectedReceipt.payment_status} />
              </div>
              {selectedReceipt.upi_reference && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--staxi-text-muted)' }}>UPI UTR Ref</span>
                  <span className="mono">{selectedReceipt.upi_reference}</span>
                </div>
              )}
              <div
                style={{
                  borderTop: '1px dashed var(--staxi-border)',
                  paddingTop: 12,
                  marginTop: 4,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 15 }}>Total Fare</span>
                <span className="tabular font-display" style={{ fontWeight: 800, fontSize: 22 }}>
                  {formatRupees(selectedReceipt.paid_amount ?? selectedReceipt.estimated_fare)}
                </span>
              </div>
            </div>

            <div
              style={{
                marginTop: 16,
                padding: 12,
                borderRadius: 12,
                background: 'var(--staxi-success-soft)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12.5,
                color: '#166534',
              }}
            >
              <CheckCircle2 size={16} />
              <span>Official S-TAXI Kovilpatti digital trip summary.</span>
            </div>
          </div>
        </div>
      )}

      {ratingBooking && (
        <RatingModal booking={ratingBooking} onClose={() => setRatingBooking(null)} />
      )}
    </div>
  );
};
