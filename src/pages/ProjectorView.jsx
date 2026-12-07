import React, { useEffect, useState } from 'react';
import { CheckCircle2, Maximize2, Minimize2, MonitorPlay } from 'lucide-react';
import {
  PROJECTOR_CHANNEL_NAME,
  PROJECTOR_STATE_STORAGE_KEY,
} from '../hooks/useSpinner.js';
import { DEFAULT_LOGO_PATH } from '../utils/constants.js';
import { formatDateTime } from '../utils/date.js';
import SpinWheel from '../components/spinner/SpinWheel.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';

function readInitialStageState() {
  try {
    const raw = localStorage.getItem(PROJECTOR_STATE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function ProjectorView({ settings }) {
  const [stage, setStage] = useState(() => readInitialStageState());
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(PROJECTOR_CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type === 'STAGE_STATE') {
          setStage(event.data);
        }
      };
      channel.postMessage({ type: 'REQUEST_SYNC' });
    }

    const onStorage = (e) => {
      if (e.key === PROJECTOR_STATE_STORAGE_KEY && e.newValue) {
        try {
          setStage(JSON.parse(e.newValue));
        } catch {
          // Abaikan payload tidak valid
        }
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('storage', onStorage);
      if (channel) channel.close();
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Abaikan jika browser memblokir fullscreen
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white flex flex-col">
      {/* Header Panggung */}
      <header className="px-6 py-4 border-b border-emerald-800/70 flex flex-wrap items-center justify-between gap-4 bg-emerald-950/50 backdrop-blur">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={settings?.eventLogo || DEFAULT_LOGO_PATH}
            alt="Logo Acara"
            className="w-14 h-14 rounded-2xl object-contain bg-white/95 p-1.5 border border-gold-400/60 shrink-0 shadow-md"
          />
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-widest text-gold-300">
              {settings?.eventSubtitle} · {settings?.organizerName}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white truncate">
              {settings?.eventName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {stage?.activeCategory && (
            <div className="px-4 py-2 rounded-2xl bg-emerald-900/90 border border-gold-400/40 text-right">
              <div className="text-[11px] uppercase tracking-wider text-gold-300 font-semibold">
                {stage.activeCategory.code} — {stage.activeCategory.name}
              </div>
              <div className="text-sm font-bold text-white tabular-nums">
                {stage.isComplete
                  ? 'Pengundian Selesai'
                  : `Tersisa ${stage.pendingCount} / ${stage.activeCategory.totalParticipants} · Berikutnya #${stage.nextSequence}`}
              </div>
            </div>
          )}

          <Button
            size="sm"
            variant="secondary"
            icon={isFullscreen ? Minimize2 : Maximize2}
            onClick={toggleFullscreen}
          >
            {isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
          </Button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
        {!stage || !stage.activeCategory ? (
          <div className="text-center space-y-3 max-w-md bg-emerald-900/50 border border-emerald-700/70 rounded-3xl p-8">
            <MonitorPlay className="w-12 h-12 text-gold-300 mx-auto" />
            <h2 className="text-xl font-bold">Layar Proyektor Siap</h2>
            <p className="text-sm text-emerald-100/80">
              Menunggu sinkronisasi dari halaman <strong>Spinner</strong> pada dashboard admin di
              browser ini.
            </p>
          </div>
        ) : (
          <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Wheel Area */}
            <div className="lg:col-span-7 flex flex-col items-center">
              {stage.isComplete ? (
                <div className="text-center p-10 rounded-3xl bg-emerald-900/60 border border-gold-400/40 space-y-4 w-full max-w-lg">
                  <div className="w-16 h-16 rounded-full bg-gold-400 text-emerald-950 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>
                  <Badge tone="gold">Selesai</Badge>
                  <h2 className="text-2xl sm:text-3xl font-extrabold">
                    Seluruh Peserta {stage.activeCategory.name} Telah Diundi
                  </h2>
                  <p className="text-sm text-emerald-100">
                    Total {stage.activeCategory.totalParticipants} peserta telah memperoleh nomor
                    urut tampil.
                  </p>
                </div>
              ) : (
                <div className="w-full max-w-[min(680px,74vh)]">
                  <SpinWheel
                    candidates={stage.displayedCandidates || []}
                    rotationDeg={stage.rotationDeg || 0}
                    spinDurationMs={stage.spinDurationMs || 4500}
                    isSpinning={Boolean(stage.isSpinning)}
                    logoSrc={settings?.eventLogo || DEFAULT_LOGO_PATH}
                    sizeClass="max-w-[min(680px,74vh)]"
                  />
                </div>
              )}
            </div>

            {/* Result Spotlight */}
            <div className="lg:col-span-5">
              {stage.isSpinning ? (
                <div className="p-8 rounded-3xl bg-emerald-900/70 border-2 border-gold-400/50 text-center space-y-3 shadow-elevated">
                  <div className="inline-flex px-4 py-1.5 rounded-full bg-gold-400/20 text-gold-200 text-xs font-bold uppercase tracking-widest animate-pulse">
                    Sedang Mengundi...
                  </div>
                  <div className="text-5xl font-black text-gold-300 tabular-nums">
                    #{stage.nextSequence}
                  </div>
                  <p className="text-sm text-emerald-100">
                    Menunggu roda berhenti untuk menentukan peraih nomor urut berikutnya.
                  </p>
                </div>
              ) : stage.lastResultToShow ? (
                <div className="p-8 rounded-3xl bg-white text-slate-900 border-4 border-gold-400 shadow-2xl text-center space-y-4">
                  <div className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                    {stage.lastResultToShow.categoryName} ({stage.lastResultToShow.categoryCode})
                  </div>
                  <div className="inline-flex items-center justify-center px-8 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-emerald-950 font-black text-5xl shadow-gold tabular-nums">
                    #{stage.lastResultToShow.sequenceNumber}
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                      {stage.lastResultToShow.participantName}
                    </h2>
                    <p className="text-base text-slate-600 mt-1">
                      {stage.lastResultToShow.institution || '-'}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
                    {stage.lastResultToShow.registrationNumber && (
                      <Badge tone="emerald">
                        No. Reg: {stage.lastResultToShow.registrationNumber}
                      </Badge>
                    )}
                    <span>
                      {formatDateTime(stage.lastResultToShow.drawnAt, settings?.dateFormat)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-8 rounded-3xl bg-emerald-900/50 border border-emerald-700/70 text-center space-y-2">
                  <p className="text-xs uppercase tracking-widest text-gold-300 font-bold">
                    Siap Mengundi
                  </p>
                  <p className="text-lg font-semibold text-white">
                    {stage.pendingCount} Kandidat Tersedia
                  </p>
                  <p className="text-xs text-emerald-200/80">
                    Menunggu panitia menekan tombol Mulai Spin.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
