import React from 'react';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  QrCode,
  ShieldCheck,
  Webhook,
  XCircle,
} from 'lucide-react';
import { useTaxiStore } from '../store/useTaxiStore';
import { formatDateTime, formatRupees } from '../utils/fare';
import { PaymentStatusPill } from './PassengerBookingView';

export const PaymentVerificationView: React.FC = () => {
  const { payments, verifyPayment, simulateWebhookSuccess } = useTaxiStore();

  const verifiedTotal = payments
    .filter((p) => p.status === 'verified' || p.status === 'cash_collected')
    .reduce((sum, p) => sum + p.amount, 0);

  const pendingUtrCount = payments.filter((p) => p.status === 'utr_submitted').length;

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      {/* Header */}
      <div
        className="card-dark"
        style={{
          padding: '22px 24px',
          marginBottom: 22,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <span className="badge badge-yellow">PAYMENT VERIFICATION ARCHITECTURE</span>
          <h1 style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>
            UPI &amp; Cash Verification Design
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#D1D5DB', maxWidth: 720 }}>
            Solves the spoofing problem documented in <code>PAYMENT_NOTES.md</code>: client UPI deep-links are never trusted alone — every transaction passes through server-side UTR verification, HMAC bank webhook reconciliation, or explicit driver settlement.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ padding: '10px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.08)' }}>
            <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>Verified Volume</div>
            <div className="tabular font-display" style={{ fontSize: 22, fontWeight: 800, color: '#F5C518' }}>
              {formatRupees(verifiedTotal)}
            </div>
          </div>
          <div style={{ padding: '10px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.08)' }}>
            <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>Awaiting UTR Check</div>
            <div className="tabular font-display" style={{ fontSize: 22, fontWeight: 800 }}>
              {pendingUtrCount}
            </div>
          </div>
        </div>
      </div>

      {/* 3-Layer Verification Architecture Cards */}
      <div className="payment-grid" style={{ marginBottom: 24 }}>
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'var(--staxi-red-soft)',
                color: 'var(--staxi-red)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <QrCode size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--staxi-red)' }}>
                OPTION 1 • DIRECT UPI + UTR
              </div>
              <h3 style={{ fontSize: 16 }}>Dynamic QR + 12-Digit UTR</h3>
            </div>
          </div>
          <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 12 }}>
            Backend generates an RFC-compliant <code>upi://pay?pa=...&amp;tr=STX...&amp;am=...</code> QR. Passenger submits their 12-digit UTR reference (<code>POST /payments/&#123;id&#125;/submit-utr</code>), moving status to <code>utr_submitted</code> until driver or admin confirms credit.
          </p>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'var(--staxi-info-soft)',
                color: 'var(--staxi-info)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Webhook size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--staxi-info)' }}>
                OPTION 2 • ZERO-TOUCH WEBHOOK
              </div>
              <h3 style={{ fontSize: 16 }}>Bank / Aggregator Webhook</h3>
            </div>
          </div>
          <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 12 }}>
            Server-to-server callback at <code>POST /payments/webhook</code> verifies HMAC-SHA256 signatures from ICICI/HDFC Merchant UPI or Cashfree, automatically flipping <code>payment_pending</code> → <code>verified</code> and dispatching drivers.
          </p>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'var(--staxi-success-soft)',
                color: 'var(--staxi-success)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Banknote size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--staxi-success)' }}>
                OPTION 3 • DRIVER SETTLEMENT
              </div>
              <h3 style={{ fontSize: 16 }}>Cash &amp; In-Car Confirmation</h3>
            </div>
          </div>
          <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 12 }}>
            For cash rides or pay-at-drop UPI, the assigned driver confirms collection via <code>POST /payments/&#123;id&#125;/verify</code> before completing the trip, creating an immutable row in <code>payment_transactions</code>.
          </p>
        </div>
      </div>

      {/* State Machine Flow Strip */}
      <div className="card" style={{ padding: 18, marginBottom: 22 }}>
        <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 10 }}>
          TRUSTED SERVER-SIDE PAYMENT STATE MACHINE
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="badge badge-neutral">1. pending (QR/Cash created)</span>
          <ArrowRight size={14} color="var(--staxi-text-muted)" />
          <span className="badge badge-warning">2. utr_submitted (Passenger enters 12-digit UTR)</span>
          <ArrowRight size={14} color="var(--staxi-text-muted)" />
          <span className="badge badge-success">3. verified / cash_collected (Webhook or Driver Sign-off)</span>
          <span style={{ fontSize: 12, color: 'var(--staxi-text-muted)', marginLeft: 'auto' }}>
            Mismatch → <span className="badge badge-danger">failed</span>
          </span>
        </div>
      </div>

      {/* Live Payment Ledger */}
      <div className="card-elevated" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ fontSize: 19 }}>Live Payment Verification Ledger</h3>
            <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', margin: '2px 0 0' }}>
              Test approving UTR submissions, simulating bank webhooks, or rejecting mismatched payments.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {payments.map((tx) => (
            <div
              key={tx.id}
              style={{
                padding: 16,
                borderRadius: 16,
                border: '1px solid var(--staxi-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 16,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: 260 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="mono" style={{ fontWeight: 800 }}>
                    {tx.id}
                  </span>
                  <span className="badge badge-dark">{tx.booking_id}</span>
                  <span className="badge badge-neutral">{tx.method.toUpperCase()}</span>
                  <PaymentStatusPill status={tx.status} />
                </div>
                <div style={{ fontSize: 13.5, marginTop: 6 }}>
                  <strong>{tx.passenger_name}</strong>
                  {tx.utr_number && (
                    <span className="mono" style={{ marginLeft: 10, color: '#92400E' }}>
                      UTR: {tx.utr_number}
                    </span>
                  )}
                  {tx.gateway_ref && (
                    <span className="mono" style={{ marginLeft: 10, fontSize: 12, color: 'var(--staxi-text-muted)' }}>
                      Ref: {tx.gateway_ref}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
                  {tx.notes}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
                  {formatDateTime(tx.created_at)}
                  {tx.verified_by ? ` • Verified by ${tx.verified_by}` : ''}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div className="tabular font-display" style={{ fontSize: 20, fontWeight: 800 }}>
                  {formatRupees(tx.amount)}
                </div>

                {(tx.status === 'pending' || tx.status === 'utr_submitted') && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {tx.method === 'upi' && (
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => simulateWebhookSuccess(tx.booking_id)}
                      >
                        <Webhook size={13} /> Simulate Webhook
                      </button>
                    )}
                    <button
                      className="btn btn-success btn-sm"
                      onClick={() =>
                        verifyPayment(tx.booking_id, true, 'Admin / Ops Desk')
                      }
                    >
                      <CheckCircle2 size={13} /> Approve
                    </button>
                    <button
                      className="btn btn-danger-outline btn-sm"
                      onClick={() =>
                        verifyPayment(
                          tx.booking_id,
                          false,
                          'Admin / Ops Desk',
                          'UTR not found in bank statement.'
                        )
                      }
                    >
                      <XCircle size={13} /> Reject
                    </button>
                  </div>
                )}

                {(tx.status === 'verified' || tx.status === 'cash_collected') && (
                  <span className="badge badge-success" style={{ padding: '6px 12px' }}>
                    <ShieldCheck size={14} /> Settled
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
