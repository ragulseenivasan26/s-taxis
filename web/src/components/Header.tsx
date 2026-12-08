import React, { useState } from 'react';
import {
  Car,
  Clock,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useTaxiStore } from '../store/useTaxiStore';
import { ActiveTab } from '../types/taxi';

export const Header: React.FC = () => {
  const {
    session,
    logout,
    activeTab,
    setActiveTab,
    incomingRequests,
    activeDriverProfile,
    payments,
    resetDemoData,
    apiBaseUrl,
    setApiBaseUrl,
    backendOnline,
    checkBackendHealth,
  } = useTaxiStore();

  const [showApiModal, setShowApiModal] = useState(false);

  if (!session) return null;

  const pendingVerificationCount = payments.filter(
    (p) => p.status === 'utr_submitted'
  ).length;

  // Strict Role Isolation: Customer only sees Customer tabs; Driver only sees Driver tabs; Admin sees Ops tabs.
  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] =
    session.role === 'passenger'
      ? [
          { id: 'book', label: 'Book a Ride', icon: <MapPin size={16} /> },
          { id: 'history', label: 'My Trips & Ratings', icon: <Clock size={16} /> },
        ]
      : session.role === 'driver'
      ? [
          {
            id: 'driver',
            label: 'Driver Console',
            icon: <Car size={16} />,
            badge: incomingRequests.length || undefined,
          },
          { id: 'history', label: 'My Completed Trips', icon: <Clock size={16} /> },
          {
            id: 'payments',
            label: 'Payment Verify',
            icon: <ShieldCheck size={16} />,
            badge: pendingVerificationCount || undefined,
          },
        ]
      : [
          {
            id: 'payments',
            label: 'Payment Verification',
            icon: <ShieldCheck size={16} />,
            badge: pendingVerificationCount || undefined,
          },
          { id: 'history', label: 'All Bookings', icon: <Clock size={16} /> },
        ];

  const roleBadgeLabel =
    session.role === 'driver'
      ? 'DRIVER'
      : session.role === 'admin'
      ? 'OPS DESK'
      : 'CUSTOMER';

  return (
    <>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 900,
          background: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--staxi-border)',
        }}
      >
        <div className="taxi-checker-strip" />
        <div
          className="container"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            paddingTop: 10,
            paddingBottom: 10,
            flexWrap: 'wrap',
          }}
        >
          {/* Brand Logo */}
          <div
            onClick={() => setActiveTab(navItems[0].id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
            }}
          >
            <img
              src="/logo_square.png"
              alt="S-TAXI Logo"
              style={{
                height: 40,
                width: 40,
                borderRadius: 10,
                objectFit: 'contain',
                background: '#F8F8F8',
                border: '1px solid var(--staxi-border)',
              }}
            />
            <div>
              <div
                className="font-display"
                style={{
                  fontWeight: 800,
                  fontSize: 18,
                  lineHeight: 1.1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>
                  <span style={{ color: 'var(--staxi-red)' }}>S</span>-TAXI
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    background: 'var(--staxi-black)',
                    color: 'var(--staxi-yellow)',
                    padding: '2px 7px',
                    borderRadius: 999,
                  }}
                >
                  {roleBadgeLabel}
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--staxi-text-muted)' }}>
                Kovilpatti • <span className="mono">{session.user_id}</span>
              </div>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav
            className="desktop-nav"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'var(--staxi-surface-muted)',
              padding: 4,
              borderRadius: 14,
            }}
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '8px 13px',
                    borderRadius: 10,
                    border: 'none',
                    cursor: 'pointer',
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                    fontWeight: 700,
                    fontSize: 13,
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease',
                    background: active ? 'var(--staxi-black)' : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--staxi-text)',
                    boxShadow: active ? '0 3px 10px rgba(17,19,21,0.18)' : 'none',
                  }}
                >
                  <span style={{ color: active ? 'var(--staxi-yellow)' : 'inherit', display: 'flex' }}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span
                      style={{
                        background: 'var(--staxi-red)',
                        color: '#FFFFFF',
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '1px 7px',
                        borderRadius: 999,
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Right User Badge & Sign Out */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {session.role === 'driver' && (
              <span
                className={`badge hide-sm ${
                  activeDriverProfile.availability === 'online'
                    ? 'badge-success'
                    : activeDriverProfile.availability === 'on_trip'
                    ? 'badge-yellow'
                    : 'badge-neutral'
                }`}
              >
                <span
                  className="pulse-dot"
                  style={{
                    width: 7,
                    height: 7,
                    background:
                      activeDriverProfile.availability === 'online'
                        ? '#16A34A'
                        : activeDriverProfile.availability === 'on_trip'
                        ? '#D97706'
                        : '#6B7280',
                  }}
                />
                {activeDriverProfile.availability.replace('_', ' ')}
              </span>
            )}

            <div
              className="hide-sm"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 10px',
                borderRadius: 10,
                background: 'var(--staxi-surface-muted)',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              <User size={13} />
              <span>{session.full_name}</span>
            </div>

            <button
              className="btn btn-outline btn-sm hide-sm"
              title="Backend API / Sync Settings"
              onClick={() => {
                checkBackendHealth();
                setShowApiModal(true);
              }}
            >
              <SlidersHorizontal size={14} />
            </button>

            <button
              className="btn btn-ghost btn-sm hide-sm"
              title="Reset Demo Data"
              onClick={resetDemoData}
            >
              <RotateCcw size={14} />
            </button>

            <button className="btn btn-danger-outline btn-sm" onClick={logout}>
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 3,
                padding: '6px 4px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                background: active ? 'var(--staxi-black)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--staxi-text-muted)',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              <span style={{ color: active ? 'var(--staxi-yellow)' : 'inherit', display: 'flex' }}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {showApiModal && (
        <div className="modal-backdrop" onClick={() => setShowApiModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: 18 }}>FastAPI Backend &amp; Multi-Tab Sync</h3>
              <span className={`badge ${backendOnline ? 'badge-success' : 'badge-warning'}`}>
                {backendOnline ? (
                  <>
                    <Wifi size={12} /> Connected
                  </>
                ) : (
                  <>
                    <WifiOff size={12} /> Interactive Sandbox Mode
                  </>
                )}
              </span>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--staxi-text-muted)', marginTop: 10 }}>
              Tip: Open a second browser tab, sign in as <code>drv_muthu</code> (Driver) in one tab and <code>cust_ragul</code> (Customer) in the other — bookings, OTPs, and UPI verifications sync live!
            </p>
            <div style={{ marginTop: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>
                FastAPI Base URL
              </label>
              <input
                className="input mono"
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 18, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={checkBackendHealth}>
                Ping /health
              </button>
              <button className="btn btn-dark" onClick={() => setShowApiModal(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
