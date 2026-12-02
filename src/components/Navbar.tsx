import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ShoppingBag, Utensils, LogOut, User, ChevronDown, Moon, Sun, Volume2, VolumeX } from 'lucide-react';

export const Navbar: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    cartCount,
    cartTotal,
    setIsCartOpen,
    activeRole,
    myOrders,
    currentUser,
    logout,
    isDarkMode,
    toggleDarkMode,
    soundEnabled,
    setSoundEnabled,
  } = useApp();

  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const pendingCount = myOrders.filter(
    (o) => o.orderStatus !== 'DELIVERED' && o.orderStatus !== 'CANCELLED'
  ).length;

  const isStaff = activeRole === 'KITCHEN' || activeRole === 'ADMIN';

  const roleBadgeColor: Record<string, string> = {
    STUDENT: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400',
    FACULTY: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-400',
    KITCHEN: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400',
    ADMIN: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400',
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-6 px-4 sm:px-6 py-3.5">

        {/* Brand */}
        <button
          onClick={() => setCurrentView('home')}
          className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-sm shadow-emerald-600/20 group-hover:bg-emerald-700 transition-colors">
            <Utensils className="w-4 h-4" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap block leading-tight">
              BMSIT Canteen
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tracking-tight block -mt-0.5">
              Campus Pre-Order
            </span>
          </div>
        </button>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          {!isStaff && (
            <>
              <button
                onClick={() => setCurrentView('menu')}
                className={`whitespace-nowrap transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer ${
                  currentView === 'menu' || currentView === 'home'
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : ''
                }`}
              >
                Menu & Order
              </button>
              <button
                onClick={() => setCurrentView('track')}
                className={`whitespace-nowrap transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer relative ${
                  currentView === 'track' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                }`}
              >
                Track Order
                {pendingCount > 0 && (
                  <span className="ml-1.5 inline-flex items-center px-1.5 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                    {pendingCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setCurrentView('history')}
                className={`whitespace-nowrap transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer ${
                  currentView === 'history' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                }`}
              >
                My Orders
              </button>
            </>
          )}

          {isStaff && (
            <>
              <button
                onClick={() => setCurrentView('kds')}
                className={`whitespace-nowrap transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer ${
                  currentView === 'kds' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                }`}
              >
                Kitchen KDS
              </button>
              <button
                onClick={() => setCurrentView('admin')}
                className={`whitespace-nowrap transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer ${
                  currentView === 'admin' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                }`}
              >
                Admin & Analytics
              </button>
              <button
                onClick={() => setCurrentView('menu')}
                className={`whitespace-nowrap transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer ${
                  currentView === 'menu' || currentView === 'home'
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : ''
                }`}
              >
                Menu
              </button>
            </>
          )}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Dark mode toggle */}
          <button
            onClick={toggleDarkMode}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Sound toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            title={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
          >
            {soundEnabled
              ? <Volume2 className="w-4 h-4 text-emerald-500" />
              : <VolumeX className="w-4 h-4" />
            }
          </button>

          {/* Cart button — only for non-staff */}
          {!isStaff && (
            <button
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-emerald-600/20 transition-all cursor-pointer active:scale-[0.98]"
            >
              <div className="relative">
                <ShoppingBag className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2.5 bg-rose-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold ring-2 ring-white dark:ring-slate-900 tabular-nums">
                    {cartCount}
                  </span>
                )}
              </div>
              <span>Cart</span>
              {cartCount > 0 && (
                <span className="border-l border-emerald-500 pl-2 font-mono tabular-nums">
                  ₹{cartTotal}
                </span>
              )}
            </button>
          )}

          {/* User menu */}
          {currentUser && (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
              >
                <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                  <User className="w-3.5 h-3.5" />
                </div>
                <div className="hidden sm:block text-left">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block leading-tight">
                    {currentUser.fullName.split(' ')[0]}
                  </span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${roleBadgeColor[activeRole]}`}>
                    {activeRole}
                  </span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {/* Dropdown */}
              {userMenuOpen && (
                <>
                  {/* Backdrop */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 py-1.5 overflow-hidden">
                    {/* User info */}
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{currentUser.fullName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{currentUser.email}</p>
                      {currentUser.department && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">{currentUser.department}</p>
                      )}
                    </div>

                    {/* Menu items */}
                    {!isStaff && (
                      <>
                        <button
                          onClick={() => { setCurrentView('history'); setUserMenuOpen(false); }}
                          className="w-full text-left px-4 py-2.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          My Orders
                        </button>
                        <button
                          onClick={() => { setCurrentView('track'); setUserMenuOpen(false); }}
                          className="w-full text-left px-4 py-2.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          Track Active Order
                        </button>
                      </>
                    )}

                    <div className="border-t border-slate-100 dark:border-slate-800 mt-1">
                      <button
                        onClick={() => { logout(); setUserMenuOpen(false); }}
                        className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
