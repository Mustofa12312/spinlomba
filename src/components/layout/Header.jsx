import React from 'react';
import { Database, Lock, Menu, UserCheck } from 'lucide-react';
import { APP_NAME } from '../../utils/constants.js';

export default function Header({ settings, onOpenMenu, onLockApp, activeCategoryLabel }) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 no-print">
      <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMenu}
            className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {APP_NAME}
              </span>
              <span className="hidden sm:inline-block text-slate-300">·</span>
              <span className="hidden sm:inline-block text-xs font-medium text-emerald-700 truncate">
                {settings?.eventName} ({settings?.eventSubtitle})
              </span>
            </div>
            {activeCategoryLabel && (
              <div className="text-xs text-slate-500 truncate mt-0.5">
                Kategori aktif: <span className="font-semibold text-emerald-700">{activeCategoryLabel}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-medium"
            title="Operator lokal yang tercatat pada hasil undian dan audit log"
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>{settings?.operatorName || 'Admin Panitia'}</span>
          </div>

          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
            title="Penyimpanan lokal IndexedDB siap digunakan tanpa koneksi internet"
          >
            <Database className="w-3.5 h-3.5 text-emerald-700" />
            <span className="hidden sm:inline">IndexedDB Lokal</span>
            <span className="sm:hidden">Lokal</span>
          </div>

          {settings?.pinEnabled && (
            <button
              type="button"
              onClick={onLockApp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-semibold transition-colors"
              title="Kunci antarmuka menggunakan PIN lokal"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kunci</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
