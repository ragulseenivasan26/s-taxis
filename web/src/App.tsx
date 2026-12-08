import React from 'react';
import { AuthPortalScreen } from './components/AuthPortalScreen';
import { BookingHistoryView } from './components/BookingHistoryView';
import { DriverConsoleView } from './components/DriverConsoleView';
import { Header } from './components/Header';
import { PassengerBookingView } from './components/PassengerBookingView';
import { PaymentVerificationView } from './components/PaymentVerificationView';
import { TaxiStoreProvider, useTaxiStore } from './store/useTaxiStore';

const AppShell: React.FC = () => {
  const { session, activeTab, toast } = useTaxiStore();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {!session ? (
        <AuthPortalScreen />
      ) : (
        <>
          <Header />
          <main style={{ flex: 1 }}>
            {session.role === 'passenger' && (
              <>
                {activeTab === 'book' && <PassengerBookingView />}
                {activeTab === 'history' && <BookingHistoryView />}
              </>
            )}
            {session.role === 'driver' && (
              <>
                {activeTab === 'driver' && <DriverConsoleView />}
                {activeTab === 'history' && <BookingHistoryView />}
                {activeTab === 'payments' && <PaymentVerificationView />}
              </>
            )}
            {session.role === 'admin' && (
              <>
                {activeTab === 'payments' && <PaymentVerificationView />}
                {activeTab === 'history' && <BookingHistoryView />}
              </>
            )}
          </main>

          <footer
            style={{
              borderTop: '1px solid var(--staxi-border)',
              background: '#FFFFFF',
              padding: '16px 20px',
              fontSize: 12.5,
              color: 'var(--staxi-text-muted)',
            }}
          >
            <div
              className="container"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span>
                <strong>S-TAXI Kovilpatti</strong> • Signed in as{' '}
                <code className="mono">{session.user_id}</code> ({session.role})
              </span>
              <span>Multi-Tab Live Sync Enabled • Ready for FastAPI &amp; Play Store</span>
            </div>
          </footer>
        </>
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 22,
            right: 22,
            zIndex: 1500,
            background: '#111315',
            color: '#FFFFFF',
            padding: '12px 18px',
            borderRadius: 14,
            fontSize: 13.5,
            fontWeight: 600,
            boxShadow: '0 14px 30px rgba(0,0,0,0.28)',
            borderLeft: '4px solid #F5C518',
            maxWidth: 380,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <TaxiStoreProvider>
      <AppShell />
    </TaxiStoreProvider>
  );
}

export default App;
