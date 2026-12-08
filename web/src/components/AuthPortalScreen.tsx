import React, { useState } from 'react';
import {
  ArrowRight,
  Car,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { useTaxiStore } from '../store/useTaxiStore';
import { PortalRole } from '../types/taxi';

export const AuthPortalScreen: React.FC = () => {
  const { loginWithCredentials, registerWithCredentials } = useTaxiStore();

  const [portal, setPortal] = useState<PortalRole>('passenger');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [userId, setUserId] = useState('cust_ragul');
  const [password, setPassword] = useState('user1234');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('+91 ');
  const [licenseNumber, setLicenseNumber] = useState('TN69 2024000');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchPortal = (next: PortalRole) => {
    setPortal(next);
    setError(null);
    if (next === 'admin' && mode === 'register') {
      setMode('login');
    }
    if (mode === 'login') {
      if (next === 'passenger') {
        setUserId('cust_ragul');
        setPassword('user1234');
      } else if (next === 'driver') {
        setUserId('drv_muthu');
        setPassword('driver1234');
      } else {
        setUserId('admin_staxi');
        setPassword('admin1234');
      }
    } else {
      setUserId(next === 'driver' ? 'drv_' : 'cust_');
      setPassword('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      const res = loginWithCredentials(userId, password, portal);
      if (!res.ok) setError(res.error || 'Login failed.');
      return;
    }

    if (portal === 'admin') return;
    if (!fullName.trim() || phoneNumber.trim().length < 8) {
      setError('Enter your full name and valid phone number.');
      return;
    }

    const res = registerWithCredentials({
      userId,
      password,
      fullName,
      phoneNumber,
      role: portal,
      licenseNumber: portal === 'driver' ? licenseNumber : undefined,
    });
    if (!res.ok) setError(res.error || 'Registration failed.');
  };

  const portalMeta: Record<
    PortalRole,
    { title: string; subtitle: string; badge: string; accent: string }
  > = {
    passenger: {
      title: 'Customer Portal',
      subtitle: 'Book Kovilpatti & outstation cabs, pay via UPI/Cash, track OTP & rate drivers.',
      badge: 'PASSENGER USER ID',
      accent: 'var(--staxi-red)',
    },
    driver: {
      title: 'Driver Partner Portal',
      subtitle: 'Go online, accept rides, verify 4-digit OTP, manage vehicles & settle payments.',
      badge: 'DRIVER PARTNER ID',
      accent: 'var(--staxi-black)',
    },
    admin: {
      title: 'Payment & Ops Desk',
      subtitle: 'Reconcile UPI UTRs, test bank webhooks, and inspect fleet settlement logs.',
      badge: 'OPS VERIFICATION ID',
      accent: '#15803D',
    },
  };

  const meta = portalMeta[portal];

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--staxi-bg)',
      }}
    >
      <div className="taxi-checker-strip" />

      <div
        className="container"
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 28,
          alignItems: 'center',
          paddingTop: 32,
          paddingBottom: 40,
        }}
      >
        {/* LEFT: S-TAXI Kovilpatti Showcase */}
        <div
          className="card-dark"
          style={{
            padding: '32px 28px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 }}>
            <img
              src="/logo_square.png"
              alt="S-TAXI Kovilpatti"
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                background: '#FFFFFF',
                padding: 4,
              }}
            />
            <div>
              <div className="font-display" style={{ fontSize: 26, fontWeight: 800 }}>
                <span style={{ color: 'var(--staxi-red)' }}>S</span>-TAXI
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--staxi-yellow)', fontWeight: 700 }}>
                KOVILPATTI • OFFICIAL TAXI PLATFORM
              </div>
            </div>
          </div>

          <span className="badge badge-yellow" style={{ marginBottom: 12 }}>
            <Sparkles size={12} /> SEPARATE CUSTOMER &amp; DRIVER ACCOUNTS
          </span>

          <h1 style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.2 }}>
            One trusted platform. Dedicated portals for Customers &amp; Drivers.
          </h1>
          <p style={{ fontSize: 14, color: '#D1D5DB', marginTop: 12 }}>
            Sign in with separate credentials for your Customer account or Driver account. Open two browser tabs to test a live ride from Customer booking to Driver OTP &amp; UPI verification!
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 12,
              marginTop: 24,
            }}
          >
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.09)',
              }}
            >
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>Sedan Local / Outstation</div>
              <div className="tabular font-display" style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>
                ₹131 <span style={{ fontSize: 12, fontWeight: 500, color: '#D1D5DB' }}>first 3km</span>
              </div>
            </div>
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.09)',
              }}
            >
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>SUV (Innova / Ertiga)</div>
              <div className="tabular font-display" style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>
                ₹950 <span style={{ fontSize: 12, fontWeight: 500, color: '#D1D5DB' }}>first 20km</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 22, fontSize: 13, color: '#E5E7EB' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#F5C518" />
              <span>Strict Role Isolation — Customers &amp; Drivers have separate IDs &amp; dashboards</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#F5C518" />
              <span>Verified UPI QR + 12-digit UTR &amp; 4-digit Ride Start OTP</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#F5C518" />
              <span>Live multi-tab sync (Customer Tab + Driver Tab work together)</span>
            </div>
          </div>
        </div>

        {/* RIGHT: Interactive Role-Separated Login / Register Card */}
        <div className="card-elevated" style={{ padding: 26 }}>
          {/* Portal Role Switcher */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 6,
              padding: 5,
              borderRadius: 14,
              background: 'var(--staxi-surface-muted)',
              marginBottom: 20,
            }}
          >
            {[
              { id: 'passenger' as PortalRole, label: 'Customer', icon: <User size={15} /> },
              { id: 'driver' as PortalRole, label: 'Driver', icon: <Car size={15} /> },
              { id: 'admin' as PortalRole, label: 'Pay Desk', icon: <ShieldCheck size={15} /> },
            ].map((item) => {
              const active = portal === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchPortal(item.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '10px 8px',
                    borderRadius: 10,
                    border: 'none',
                    cursor: 'pointer',
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                    fontWeight: 700,
                    fontSize: 13,
                    background: active ? 'var(--staxi-black)' : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--staxi-text-muted)',
                    boxShadow: active ? '0 3px 10px rgba(0,0,0,0.16)' : 'none',
                  }}
                >
                  <span style={{ color: active ? 'var(--staxi-yellow)' : 'inherit', display: 'flex' }}>
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Portal Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <span
                className="badge"
                style={{
                  background: meta.accent,
                  color: portal === 'driver' ? 'var(--staxi-yellow)' : '#FFFFFF',
                }}
              >
                {meta.badge}
              </span>
              <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>{meta.title}</h2>
              <p style={{ fontSize: 13, color: 'var(--staxi-text-muted)', marginTop: 4 }}>
                {meta.subtitle}
              </p>
            </div>
          </div>

          {/* Sign In vs Register Toggle (for Customer & Driver) */}
          {portal !== 'admin' && (
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'login' ? 'btn-dark' : 'btn-outline'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setMode('login');
                  setError(null);
                  switchPortal(portal);
                }}
              >
                <KeyRound size={14} /> Sign In
              </button>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'register' ? 'btn-dark' : 'btn-outline'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setUserId(portal === 'driver' ? 'drv_new01' : 'cust_new01');
                  setPassword('');
                }}
              >
                <UserPlus size={14} /> New {portal === 'driver' ? 'Driver' : 'Customer'} ID
              </button>
            </div>
          )}

          {/* Form */}
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 13, marginTop: 18 }}
          >
            {mode === 'register' && portal !== 'admin' && (
              <>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 5 }}>
                    Full Name
                  </label>
                  <input
                    className="input"
                    placeholder={portal === 'driver' ? 'e.g. Karthik Raja' : 'e.g. Priya Sundar'}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 5 }}>
                    Mobile Number
                  </label>
                  <input
                    className="input"
                    placeholder="+91 98765 43210"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                  />
                </div>
                {portal === 'driver' && (
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 5 }}>
                      Driving License Number
                    </label>
                    <input
                      className="input mono"
                      placeholder="TN69 20240001234"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 5 }}>
                {portal === 'driver'
                  ? 'Driver User ID'
                  : portal === 'admin'
                  ? 'Admin User ID'
                  : 'Customer User ID'}
              </label>
              <div style={{ position: 'relative' }}>
                <User
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--staxi-text-muted)',
                  }}
                />
                <input
                  className="input mono"
                  style={{ paddingLeft: 38 }}
                  placeholder={portal === 'driver' ? 'drv_muthu' : 'cust_ragul'}
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 5 }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--staxi-text-muted)',
                  }}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  style={{ paddingLeft: 38, paddingRight: 42 }}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--staxi-text-muted)',
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--staxi-danger-soft)',
                  color: '#B91C1C',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              className={`btn btn-lg ${portal === 'driver' ? 'btn-dark' : 'btn-primary'}`}
              style={{ width: '100%', marginTop: 4 }}
            >
              <span>
                {mode === 'login'
                  ? `Sign In to ${meta.title}`
                  : `Create ${portal === 'driver' ? 'Driver' : 'Customer'} Account`}
              </span>
              <ArrowRight size={17} />
            </button>
          </form>

          {/* Ready-to-use Credentials Box */}
          <div
            style={{
              marginTop: 18,
              padding: 14,
              borderRadius: 14,
              background: 'var(--staxi-surface-muted)',
              fontSize: 12,
            }}
          >
            <div style={{ fontWeight: 800, marginBottom: 8, color: 'var(--staxi-text)' }}>
              Demo Credentials (1-Click Fill)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span>
                  Customer: <code className="mono">cust_ragul</code> / <code className="mono">user1234</code>
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setPortal('passenger');
                    setMode('login');
                    setUserId('cust_ragul');
                    setPassword('user1234');
                    setError(null);
                  }}
                >
                  Use
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span>
                  Driver: <code className="mono">drv_muthu</code> / <code className="mono">driver1234</code>
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setPortal('driver');
                    setMode('login');
                    setUserId('drv_muthu');
                    setPassword('driver1234');
                    setError(null);
                  }}
                >
                  Use
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span>
                  Pay Desk: <code className="mono">admin_staxi</code> / <code className="mono">admin1234</code>
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setPortal('admin');
                    setMode('login');
                    setUserId('admin_staxi');
                    setPassword('admin1234');
                    setError(null);
                  }}
                >
                  Use
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
