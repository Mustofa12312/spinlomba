import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Award,
  BookOpenCheck,
  Disc3,
  FileBarChart2,
  FolderKanban,
  HardDriveDownload,
  LayoutDashboard,
  Settings,
  Users,
  X,
} from 'lucide-react';

import { DEFAULT_LOGO_PATH } from '../../utils/constants.js';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/categories', label: 'Kategori', icon: FolderKanban },
  { to: '/participants', label: 'Peserta', icon: Users },
  { to: '/spinner', label: 'Spinner', icon: Disc3 },
  { to: '/maqro', label: 'Maqro Kitab', icon: BookOpenCheck },
  { to: '/results', label: 'Hasil Pengundian', icon: Award },
  { to: '/reports', label: 'Laporan', icon: FileBarChart2 },
  { to: '/backup', label: 'Backup & Restore', icon: HardDriveDownload },
  { to: '/settings', label: 'Pengaturan', icon: Settings },
];

export default function Sidebar({ settings, isOpen, onClose }) {
  const navContent = (
    <div className="flex flex-col h-full bg-emerald-950 text-emerald-50 select-none">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-emerald-900/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={settings?.eventLogo || DEFAULT_LOGO_PATH}
            alt="Logo Panyeppen"
            className="w-10 h-10 rounded-xl object-contain bg-white/95 p-1 border border-gold-400/50 shrink-0 shadow-sm"
          />
          <div className="min-w-0">
            <div className="font-bold text-base tracking-tight text-white truncate">
              Panyeppen
            </div>
            <div className="text-[11px] font-medium text-gold-300 truncate">
              2 Abad Panyeppen
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-emerald-300 hover:text-white hover:bg-emerald-900"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${isActive
                ? 'bg-gradient-to-r from-emerald-800 to-emerald-700/90 text-white shadow-sm border border-gold-400/30'
                : 'text-emerald-200/85 hover:text-white hover:bg-emerald-900/70'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-gold-300' : 'text-emerald-400'
                    }`}
                />
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-emerald-900/80">
        <div className="rounded-xl bg-emerald-900/60 border border-emerald-800/80 px-3.5 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Mode Lokal Offline
          </div>
          <p className="text-[11px] text-emerald-300/80 mt-1 leading-relaxed">
            Database IndexedDB tersimpan aman di browser perangkat ini.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-emerald-900 no-print">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={onClose}
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10">{navContent}</div>
        </div>
      )}
    </>
  );
}
