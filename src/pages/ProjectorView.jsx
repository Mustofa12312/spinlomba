import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Lock,
  Maximize2,
  Minimize2,
  MonitorPlay,
  User,
} from 'lucide-react';
import {
  PROJECTOR_CHANNEL_NAME,
  PROJECTOR_STATE_STORAGE_KEY,
} from '../hooks/useSpinner.js';
import { DEFAULT_LOGO_PATH, TOPIC_STATUS } from '../utils/constants.js';
import { getArabicTextProps, resolveTextDirection } from '../utils/arabic.js';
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
                {stage.stageType === 'MAQRO'
                  ? `Maqro 1–30 · ${stage.maqroStats?.closed ?? 0} / ${stage.maqroStats?.total ?? 0} Nomor Tersedia`
                  : stage.isComplete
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
              Menunggu sinkronisasi dari halaman <strong>Spinner</strong> atau{' '}
              <strong>Maqro Kitab</strong> pada dashboard admin di browser ini.
            </p>
          </div>
        ) : stage.stageType === 'MAQRO' ? (
          <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Papan Nomor 1-30 */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-xs font-bold uppercase tracking-widest text-gold-300">
                  Papan Pilihan Nomor Maqro
                </span>
                {stage.selectedParticipant && (
                  <Badge tone="gold">
                    Peserta Tampil:{' '}
                    {stage.selectedParticipant.sequenceNumber
                      ? `#${stage.selectedParticipant.sequenceNumber} `
                      : ''}
                    {stage.selectedParticipant.name}
                  </Badge>
                )}
              </div>

              {(stage.maqroTopics || []).length === 0 ? (
                <div className="p-8 rounded-3xl bg-emerald-900/50 border border-emerald-700/70 text-center text-sm text-emerald-100">
                  Admin belum menyiapkan slot nomor Maqro untuk kategori ini.
                </div>
              ) : (
                <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5 sm:gap-3">
                  {(stage.maqroTopics || []).map((topic) => {
                    const isOpened = topic.status === TOPIC_STATUS.OPENED;
                    const isJustRevealed = stage.lastRevealed?.slotNumber === topic.slotNumber;
                    return (
                      <div
                        key={topic.id}
                        className={`rounded-2xl border-2 p-3 flex flex-col items-center justify-center min-h-[76px] transition-all ${
                          isJustRevealed
                            ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-emerald-950 border-white shadow-gold scale-[1.03]'
                            : isOpened
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/70 opacity-75'
                              : 'bg-emerald-800/70 text-white border-emerald-500/60 shadow-sm'
                        }`}
                      >
                        <span
                          className={`text-xl sm:text-2xl font-black tabular-nums ${
                            isOpened && !isJustRevealed ? 'line-through opacity-80' : ''
                          }`}
                        >
                          {topic.slotNumber}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider mt-0.5 flex items-center gap-1">
                          {isOpened ? (
                            isJustRevealed ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                Terbuka
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" />
                                Terkunci
                              </>
                            )
                          ) : (
                            <>
                              <BookOpen className="w-3 h-3 text-gold-300" />
                              Tertutup
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Spotlight Fasal Maqro */}
            <div className="lg:col-span-5">
              {stage.lastRevealed ? (
                <div className="p-7 sm:p-8 rounded-3xl bg-white text-slate-900 border-4 border-gold-400 shadow-2xl space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center justify-center px-5 py-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-emerald-950 font-black text-3xl shadow-gold tabular-nums">
                      #{stage.lastRevealed.slotNumber}
                    </span>
                    <Badge tone="emerald">{stage.activeCategory.code}</Badge>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 flex items-center gap-1.5">
                      <BookOpenCheck className="w-4 h-4" />
                      Kitab Musabaqoh
                    </p>
                    <h2
                      dir={resolveTextDirection(stage.lastRevealed.kitabName)}
                      className={`text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 ${
                        getArabicTextProps(stage.lastRevealed.kitabName, 'text-3xl sm:text-4xl leading-normal').className
                      }`}
                    >
                      {stage.lastRevealed.kitabName || '(Kitab belum diisi)'}
                    </h2>
                  </div>

                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Dari Fasal
                      </p>
                      <p
                        dir={resolveTextDirection(stage.lastRevealed.fromFasal)}
                        className={`text-lg font-extrabold text-emerald-950 mt-0.5 whitespace-pre-wrap ${
                          getArabicTextProps(stage.lastRevealed.fromFasal, 'text-2xl sm:text-3xl leading-[1.9]').className
                        }`}
                      >
                        {stage.lastRevealed.fromFasal || '-'}
                      </p>
                    </div>

                    <div className="flex justify-center">
                      <ArrowRight className="w-5 h-5 text-amber-500 rotate-90" />
                    </div>

                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        Sampai Fasal
                      </p>
                      <p
                        dir={resolveTextDirection(stage.lastRevealed.toFasal)}
                        className={`text-lg font-extrabold text-amber-950 mt-0.5 whitespace-pre-wrap ${
                          getArabicTextProps(stage.lastRevealed.toFasal, 'text-2xl sm:text-3xl leading-[1.9]').className
                        }`}
                      >
                        {stage.lastRevealed.toFasal || '-'}
                      </p>
                    </div>
                  </div>

                  {stage.lastRevealed.notes && (
                    <p
                      dir={resolveTextDirection(stage.lastRevealed.notes)}
                      className={`text-xs text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 whitespace-pre-wrap ${
                        getArabicTextProps(stage.lastRevealed.notes, 'text-base leading-relaxed').className
                      }`}
                    >
                      {stage.lastRevealed.notes}
                    </p>
                  )}

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <User className="w-4 h-4 text-emerald-700" />
                      {stage.lastRevealed.participantName
                        ? `${stage.lastRevealed.sequenceNumber ? `#${stage.lastRevealed.sequenceNumber} ` : ''}${stage.lastRevealed.participantName}`
                        : 'Peserta Panggung'}
                    </span>
                    {stage.lastRevealed.selectedAt && (
                      <span>{formatDateTime(stage.lastRevealed.selectedAt, settings?.dateFormat)}</span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-8 rounded-3xl bg-emerald-900/50 border border-emerald-700/70 text-center space-y-2">
                  <p className="text-xs uppercase tracking-widest text-gold-300 font-bold">
                    Menunggu Pilihan Peserta
                  </p>
                  <p className="text-lg font-semibold text-white">
                    Silakan pilih nomor antara 1 sampai {stage.maqroStats?.total || 30}
                  </p>
                  <p className="text-xs text-emerald-200/80">
                    Kitab beserta batas fasal awal & akhir akan tampil otomatis setelah nomor
                    dibuka.
                  </p>
                </div>
              )}
            </div>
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
