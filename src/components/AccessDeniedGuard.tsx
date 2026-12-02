import React from 'react';
import { useApp } from '../context/AppContext';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export const AccessDeniedGuard: React.FC = () => {
  const { setCurrentView, activeRole } = useApp();

  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <div className="p-8 sm:p-10 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8 text-rose-600 dark:text-rose-400" />
        </div>

        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            403 — Access Denied
          </span>
          <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 mt-1">
            This page is for staff only
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
            Your account role <span className="font-semibold text-slate-700 dark:text-slate-200">({activeRole})</span> does not have permission to access this area. It is reserved for Kitchen and Admin staff.
          </p>
        </div>

        <button
          onClick={() => setCurrentView('home')}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Menu
        </button>
      </div>
    </div>
  );
};
