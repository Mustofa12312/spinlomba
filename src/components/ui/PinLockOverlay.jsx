import React, { useState } from 'react';
import { KeyRound, Lock, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  verifyAppPin,
  verifyRecoveryAndDisablePin,
} from '../../services/settingsService.js';
import { DEFAULT_LOGO_PATH } from '../../utils/constants.js';
import Button from './Button.jsx';

export default function PinLockOverlay({ settings, onUnlock }) {
  const [mode, setMode] = useState('PIN'); // 'PIN' | 'RECOVERY'
  const [pin, setPin] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    try {
      if (mode === 'PIN') {
        const ok = await verifyAppPin(pin);
        if (ok) {
          setPin('');
          onUnlock();
        } else {
          setError('PIN lokal tidak sesuai. Silakan coba kembali.');
        }
      } else {
        const ok = await verifyRecoveryAndDisablePin(recoveryCode);
        if (ok) {
          setRecoveryCode('');
          toast.success('PIN lokal berhasil direset melalui kode pemulihan.');
          onUnlock();
        } else {
          setError('Kode pemulihan tidak valid.');
        }
      }
    } catch (err) {
      setError(err?.message || 'Gagal memverifikasi akses.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-emerald-950/95 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-emerald-200 p-7">
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src={settings?.eventLogo || DEFAULT_LOGO_PATH}
            alt="Logo Acara"
            className="w-16 h-16 rounded-2xl object-contain mb-3 border border-emerald-100 bg-white p-1.5 shadow-sm"
          />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200 mb-2">
            {mode === 'PIN' ? <Lock className="w-3.5 h-3.5" /> : <KeyRound className="w-3.5 h-3.5" />}
            {mode === 'PIN' ? 'Akses Panitia Terkunci' : 'Pemulihan Lupa PIN'}
          </span>
          <h1 className="text-xl font-bold text-slate-900">Panyeppen</h1>
          <p className="text-xs text-slate-500 mt-1">
            {settings?.eventName} — {settings?.eventSubtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'PIN' ? (
            <div>
              <label htmlFor="unlock-pin" className="block text-sm font-medium text-slate-700 mb-1.5">
                Masukkan PIN Lokal (4–6 digit)
              </label>
              <input
                id="unlock-pin"
                type="password"
                inputMode="numeric"
                autoFocus
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                className="w-full px-4 py-3 text-center text-xl tracking-[0.4em] font-bold border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="unlock-recovery" className="block text-sm font-medium text-slate-700 mb-1.5">
                Masukkan Kode Pemulihan Darurat
              </label>
              <input
                id="unlock-recovery"
                type="text"
                autoFocus
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                placeholder="PS-XXXX-XXXX"
                className="w-full px-4 py-3 text-center text-base tracking-widest font-mono font-bold border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600"
              />
            </div>
          )}

          {error && <p className="text-xs text-red-600 text-center">{error}</p>}

          <Button type="submit" variant="primary" size="lg" className="w-full" loading={checking}>
            {mode === 'PIN' ? 'Buka Dashboard' : 'Nonaktifkan PIN & Masuk'}
          </Button>
        </form>

        {settings?.recoveryHash && (
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode(mode === 'PIN' ? 'RECOVERY' : 'PIN');
              }}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              {mode === 'PIN' ? 'Lupa PIN? Gunakan Kode Pemulihan' : 'Kembali ke input PIN'}
            </button>
          </div>
        )}

        <div className="mt-5 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <p>
            PIN lokal hanya membatasi akses antarmuka pada browser ini, bukan pengamanan tingkat
            server.
          </p>
        </div>
      </div>
    </div>
  );
}
