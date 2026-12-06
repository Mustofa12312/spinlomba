import React, { useEffect, useState } from 'react';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { initializeDatabase } from './database/migrations.js';
import { useSettings } from './hooks/useSettings.js';
import AppRoutes from './routes/AppRoutes.jsx';
import PinLockOverlay from './components/ui/PinLockOverlay.jsx';

// Gunakan HashRouter jika dibuka langsung via file://, dan BrowserRouter saat via localhost/http
const Router =
  typeof window !== 'undefined' && window.location?.protocol === 'file:'
    ? HashRouter
    : BrowserRouter;

export default function App() {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const { settings, loading: settingsLoading } = useSettings();

  useEffect(() => {
    initializeDatabase()
      .then(() => setDbReady(true))
      .catch((err) => {
        setDbError(err?.message || 'Gagal membuka database IndexedDB.');
      });
  }, []);

  // Sinkronkan favicon browser agar selalu menunjuk ke logo aktif pada semua rute
  useEffect(() => {
    const iconEl = document.querySelector('link[rel="icon"]');
    if (iconEl && settings?.eventLogo) {
      iconEl.setAttribute('href', settings.eventLogo);
    }
  }, [settings?.eventLogo]);

  if (dbError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 shadow-soft text-center space-y-3">
          <h1 className="text-lg font-bold text-red-700">Penyimpanan Lokal Tidak Tersedia</h1>
          <p className="text-sm text-slate-600">{dbError}</p>
          <p className="text-xs text-slate-500">
            Pastikan browser mengizinkan IndexedDB dan tidak berada pada mode pembatasan
            penyimpanan ketat.
          </p>
        </div>
      </div>
    );
  }

  if (!dbReady || settingsLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F6F8F7] text-emerald-900 gap-3">
        <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-700 rounded-full animate-spin" />
        <p className="text-sm font-semibold">Mempersiapkan database lokal Panyeppen...</p>
      </div>
    );
  }

  const showPinOverlay = Boolean(settings.pinEnabled && settings.pinHash && !isUnlocked);

  return (
    <Router>
      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 2800,
          style: {
            borderRadius: '12px',
            fontSize: '13px',
            fontWeight: 500,
            maxWidth: 'min(420px, calc(100vw - 32px))',
            wordBreak: 'break-word',
          },
        }}
      />
      {showPinOverlay && (
        <PinLockOverlay settings={settings} onUnlock={() => setIsUnlocked(true)} />
      )}
      <AppRoutes settings={settings} onLockApp={() => setIsUnlocked(false)} />
    </Router>
  );
}
