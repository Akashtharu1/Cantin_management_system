import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { MenuSection } from './components/MenuSection';
import { CartDrawer } from './components/CartDrawer';
import { OrderTracker } from './components/OrderTracker';
import { KitchenDisplay } from './components/KitchenDisplay';
import { PublicTokenDisplay } from './components/PublicTokenDisplay';
import { AdminDashboard } from './components/AdminDashboard';
import { OrderHistoryView } from './components/OrderHistoryView';
import { AccessDeniedGuard } from './components/AccessDeniedGuard';
import { LoginPage } from './components/LoginPage';
import { RegisterPage } from './components/RegisterPage';
import { Utensils, MapPin, Clock } from 'lucide-react';

// ── Auth gate wrapper ──────────────────────────────────────────────────────
const AuthGate: React.FC = () => {
  const { isAuthenticated, login } = useApp();
  const [authView, setAuthView] = useState<'login' | 'register'>('login');

  if (!isAuthenticated) {
    if (authView === 'register') {
      return (
        <RegisterPage
          onRegister={login}
          onGoToLogin={() => setAuthView('login')}
        />
      );
    }
    return (
      <LoginPage
        onLogin={login}
        onGoToRegister={() => setAuthView('register')}
      />
    );
  }

  return <MainLayout />;
};

// ── Main app layout (only shown when logged in) ────────────────────────────
const MainLayout: React.FC = () => {
  const { currentView, toastMessage, activeRole } = useApp();

  const isStaff = activeRole === 'KITCHEN' || activeRole === 'ADMIN';

  if (currentView === 'public') {
    return <PublicTokenDisplay />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      <Navbar />

      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-5">
          <div className="flex items-center gap-2.5 px-4 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl shadow-2xl text-xs font-semibold border border-slate-700/60 dark:border-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Views */}
      <main className="flex-1">
        {currentView === 'home' && (
          <>
            <HeroBanner />
            <MenuSection />
          </>
        )}

        {currentView === 'menu' && <MenuSection />}

        {currentView === 'track' && <OrderTracker />}

        {currentView === 'kds' && (
          isStaff
            ? <KitchenDisplay />
            : <AccessDeniedGuard />
        )}

        {currentView === 'admin' && (
          isStaff
            ? <AdminDashboard />
            : <AccessDeniedGuard />
        )}

        {currentView === 'history' && <OrderHistoryView />}
      </main>

      <CartDrawer />

      {/* Footer */}
      <footer className="mt-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8 text-xs text-slate-500 dark:text-slate-400">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
                <Utensils className="w-4 h-4 text-emerald-600" />
                BMSIT Campus Canteen
              </div>
              <p className="leading-relaxed">
                B.M.S. Institute of Technology & Management, Doddaballapur Main Road, Avalahalli, Yelahanka, Bengaluru – 560064.
              </p>
            </div>
            <div className="space-y-2">
              <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Operating Hours
              </span>
              <p>Breakfast: 07:45 AM – 10:30 AM</p>
              <p>Lunch: 12:00 PM – 02:00 PM</p>
              <p>Evening Snacks: 03:30 PM – 06:00 PM</p>
            </div>
            <div className="space-y-2">
              <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Pickup Counters
              </span>
              <p>Counter 1: On-Spot Dining & Juices</p>
              <p className="text-emerald-600 dark:text-emerald-400 font-semibold">Counter 2: Digital Pre-Order Pickup</p>
              <p>Counter 3: Beverages & Filter Coffee</p>
            </div>
          </div>
          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400">
            <span>© 2026 BMSIT & M Campus Dining. All rights reserved.</span>
            <span>FSSAI Certified · 100% Cashless UPI</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

// ── Root ───────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <AppProvider>
      <AuthGate />
    </AppProvider>
  );
}
