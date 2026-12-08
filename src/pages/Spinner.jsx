import React, { useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Disc3,
  FolderPlus,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Play,
  RotateCcw,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCategories } from '../hooks/useCategories.js';
import { useSpinner } from '../hooks/useSpinner.js';
import { getDrawResultsWithDetails } from '../services/drawService.js';
import { formatDateTime } from '../utils/date.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import SpinWheel from '../components/spinner/SpinWheel.jsx';
import WinnerResultModal from '../components/spinner/WinnerResultModal.jsx';
import CandidateListPanel from '../components/spinner/CandidateListPanel.jsx';
import ResetResultsModal from '../components/results/ResetResultsModal.jsx';

export default function Spinner() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings, setActiveCategoryLabel, focusMode, setFocusMode } = useOutletContext();
  const { categories, loading: loadingCategories } = useCategories();
  const allActiveDrawResults = useLiveQuery(() => getDrawResultsWithDetails('ALL'), []) || [];
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [showPanelInFocus, setShowPanelInFocus] = useState(false);

  const spinner = useSpinner(categories, settings);
  const {
    selectedCategoryId,
    isSpinning,
    setSelectedCategoryId,
    showWinnerModal,
    startSpin,
  } = spinner;

  useEffect(() => {
    return () => {
      setFocusMode?.(false);
    };
  }, [setFocusMode]);

  // Sinkronkan query param ?category=... jika ada
  useEffect(() => {
    const queryCat = searchParams.get('category');
    if (queryCat && categories.some((c) => c.id === queryCat)) {
      if (queryCat !== selectedCategoryId && !isSpinning) {
        setSelectedCategoryId(queryCat);
      }
    }
  }, [searchParams, categories, selectedCategoryId, isSpinning, setSelectedCategoryId]);

  useEffect(() => {
    if (spinner.activeCategory) {
      setActiveCategoryLabel(
        `${spinner.activeCategory.code} — ${spinner.activeCategory.name}`
      );
    } else {
      setActiveCategoryLabel('');
    }
    return () => setActiveCategoryLabel('');
  }, [spinner.activeCategory, setActiveCategoryLabel]);

  const handleCategoryChange = (e) => {
    const nextId = e.target.value;
    spinner.setSelectedCategoryId(nextId);
    if (nextId) {
      setSearchParams({ category: nextId }, { replace: true });
    }
  };

  const activeCat = spinner.activeCategory;
  const canSpin =
    !loadingCategories &&
    categories.length > 0 &&
    Boolean(activeCat) &&
    spinner.pendingParticipants.length > 0 &&
    !spinner.isSpinning;

  // Pintasan keyboard Spasi untuk memicu Spin dan Esc untuk keluar dari Mode Fokus
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && focusMode && !showWinnerModal && !resetModalOpen) {
        setFocusMode?.(false);
        setShowPanelInFocus(false);
        return;
      }
      if (e.code !== 'Space' || e.repeat) return;
      if (!canSpin || showWinnerModal) return;
      const tag = document.activeElement?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag)) return;
      e.preventDefault();
      startSpin();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canSpin, focusMode, resetModalOpen, setFocusMode, showWinnerModal, startSpin]);

  if (loadingCategories) {
    return <div className="p-10 text-center text-sm text-slate-500">Memuat Spinner...</div>;
  }

  if (categories.length === 0) {
    return (
      <EmptyState
        icon={FolderPlus}
        title="Belum Ada Kategori untuk Diundi"
        description="Buat kategori lomba dan masukkan peserta terlebih dahulu sebelum menjalankan pengundian Spinner."
        action={
          <Button icon={FolderPlus} onClick={() => navigate('/categories')}>
            Buat Kategori Lomba
          </Button>
        }
      />
    );
  }

  return (
    <div className={focusMode ? 'space-y-3' : 'space-y-6'}>
      {/* Top Bar: Event Title + Category Selector */}
      <div
        className={`card-surface bg-white border border-slate-200/80 rounded-2xl shadow-soft flex flex-col xl:flex-row xl:items-center justify-between gap-4 ${
          focusMode ? 'px-5 py-3.5' : 'p-5'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="gold">{settings.eventSubtitle}</Badge>
            {activeCat && (
              <Badge tone={spinner.isComplete ? 'emerald' : 'slate'}>
                {spinner.isComplete
                  ? 'Pengundian Selesai'
                  : `Nomor Urut Berikutnya: #${spinner.visibleNextSequence}`}
              </Badge>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1.5 leading-snug">
            {settings.eventName} · Pengundian Nomor Urut
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 shrink-0">
          <div className="min-w-[240px]">
            <label
              htmlFor="spinner-category-select"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
            >
              Kategori Aktif
            </label>
            <select
              id="spinner-category-select"
              value={spinner.selectedCategoryId}
              disabled={spinner.isSpinning}
              onChange={handleCategoryChange}
              className="w-full px-3.5 py-2.5 text-sm font-semibold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600 disabled:bg-slate-100 disabled:cursor-not-allowed"
            >
              {categories.map((c) => {
                const countToShow =
                  spinner.isSpinning && c.id === spinner.selectedCategoryId
                    ? spinner.pendingParticipants.length
                    : c.pendingCount;
                return (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name} ({countToShow} tersisa)
                  </option>
                );
              })}
            </select>
          </div>

          <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center shrink-0">
            <span className="block text-[11px] font-semibold text-emerald-700">
              Peserta Tersisa
            </span>
            <span className="text-xl font-extrabold text-emerald-900 tabular-nums">
              {spinner.pendingParticipants.length}
              <span className="text-xs font-medium text-emerald-700">
                {' '}
                / {activeCat?.totalParticipants || 0}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {spinner.drawnParticipants.length > 0 && !spinner.isSpinning && (
              <Button
                variant="outline"
                size="md"
                icon={RotateCcw}
                onClick={() => setResetModalOpen(true)}
                className="py-2.5"
                title="Reset hasil pengundian pada kategori ini"
              >
                Reset Hasil
              </Button>
            )}
            <Button
              variant="outlineEmerald"
              size="md"
              icon={MonitorPlay}
              onClick={() => {
                const targetUrl =
                  window.location.protocol === 'file:'
                    ? `${window.location.href.split('#')[0]}#/projector`
                    : '/projector';
                window.open(targetUrl, 'panyeppen_projector', 'width=1280,height=800');
              }}
              className="py-2.5"
              title="Buka tampilan panggung/proyektor di jendela terpisah"
            >
              Layar Proyektor
            </Button>
            {focusMode && (
              <Button
                variant={showPanelInFocus ? 'primary' : 'secondary'}
                size="md"
                icon={Users}
                onClick={() => setShowPanelInFocus((v) => !v)}
                className="py-2.5"
              >
                {showPanelInFocus ? 'Sembunyikan Daftar' : 'Daftar Peserta'}
              </Button>
            )}
            {setFocusMode && (
              <Button
                variant={focusMode ? 'primary' : 'secondary'}
                size="md"
                icon={focusMode ? Minimize2 : Maximize2}
                onClick={() => {
                  setFocusMode((v) => {
                    if (v) setShowPanelInFocus(false);
                    return !v;
                  });
                }}
                className="py-2.5"
                title="Perbesar tampilan roda Spinner dan sembunyikan navigasi"
              >
                {focusMode ? 'Keluar Fokus' : 'Mode Fokus'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Stage */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Wheel Stage */}
        <div className={focusMode && !showPanelInFocus ? 'xl:col-span-12' : 'xl:col-span-7'}>
          <Card bodyClassName={focusMode ? 'p-4 sm:p-5' : 'p-5 sm:p-7'}>
            {/* Error Transaction Alert */}
            {spinner.phase === 'error' && spinner.errorMessage && (
              <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-800">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Pengundian Tidak Diproses</p>
                  <p className="text-xs mt-0.5">{spinner.errorMessage}</p>
                </div>
              </div>
            )}

            {/* Empty Category State (TC-11) */}
            {activeCat && activeCat.totalParticipants === 0 ? (
              <EmptyState
                icon={Users}
                title={`Kategori "${activeCat.name}" Belum Memiliki Peserta`}
                description="Kategori kosong tidak dapat diundi. Tambahkan atau impor peserta untuk kategori ini terlebih dahulu."
                action={
                  <Button icon={UserPlus} onClick={() => navigate('/participants')}>
                    Tambah Peserta
                  </Button>
                }
              />
            ) : spinner.isComplete ? (
              /* Completed Category Banner (TC-12) */
              <div className="text-center py-8 px-4 space-y-5">
                <div className="w-16 h-16 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-700 flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div className="space-y-1.5">
                  <Badge tone="gold">Pengundian Kategori Selesai</Badge>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    Seluruh Peserta Kategori {activeCat?.name} Telah Diundi
                  </h2>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Sebanyak <strong>{activeCat?.totalParticipants}</strong> peserta telah
                    mendapatkan nomor urut #1 hingga #{activeCat?.highestSequence}.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Button
                    variant="primary"
                    icon={Award}
                    onClick={() => navigate(`/results?category=${activeCat.id}`)}
                  >
                    Lihat Hasil Kategori Ini
                  </Button>
                  <Button variant="secondary" onClick={() => navigate('/reports')}>
                    Buka Laporan & Export Excel
                  </Button>
                  <Button
                    variant="danger"
                    icon={RotateCcw}
                    onClick={() => setResetModalOpen(true)}
                  >
                    Reset Hasil Kategori
                  </Button>
                </div>
              </div>
            ) : (
              /* Active Wheel & Spin CTA */
              <div className={focusMode ? 'space-y-4' : 'space-y-6'}>
                <SpinWheel
                  candidates={spinner.displayedCandidates}
                  rotationDeg={spinner.rotationDeg}
                  spinDurationMs={spinner.spinDurationMs}
                  isSpinning={spinner.isSpinning}
                  logoSrc={settings.eventLogo}
                  sizeClass={
                    focusMode
                      ? showPanelInFocus
                        ? 'max-w-[min(560px,calc(100vh-260px))]'
                        : 'max-w-[min(660px,calc(100vh-260px))]'
                      : 'max-w-[480px]'
                  }
                  onAnimationComplete={spinner.handleWheelAnimationComplete}
                  onAnimationFailure={spinner.handleAnimationFailure}
                />

                <div className="flex flex-col items-center gap-3">
                  <Button
                    size="lg"
                    variant="gold"
                    icon={spinner.isSpinning ? Disc3 : Play}
                    disabled={!canSpin}
                    loading={spinner.isSpinning}
                    onClick={spinner.startSpin}
                    className={
                      focusMode
                        ? 'min-w-[290px] py-4 text-lg tracking-wide shadow-gold'
                        : 'min-w-[240px] py-3.5 text-base tracking-wide shadow-gold'
                    }
                  >
                    {spinner.isSpinning ? 'SEDANG MENGUNDI...' : 'MULAI SPIN'}
                  </Button>
                  <p className="text-xs text-slate-500 text-center">
                    {spinner.isSpinning
                      ? 'Roda sedang berputar... Hasil akan ditampilkan setelah roda berhenti.'
                      : `Klik MULAI SPIN (atau tekan Spasi) untuk mengundi Nomor Urut #${spinner.visibleNextSequence}.`}
                  </p>
                </div>
              </div>
            )}

            {/* Hasil Terakhir Tersimpan (Hanya muncul setelah spin berhenti / saat dimuat ulang) */}
            {!spinner.isSpinning && spinner.lastResultToShow && (
              <div className="mt-6 pt-5 border-t border-slate-100">
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-900 to-emerald-800 text-white flex flex-wrap items-center justify-between gap-4 border border-gold-400/40">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gold-400 text-emerald-950 font-black text-lg flex items-center justify-center shrink-0">
                      #{spinner.lastResultToShow.sequenceNumber}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-300 block">
                        Hasil Terakhir Tersimpan
                      </span>
                      <p className="text-base font-bold truncate">
                        {spinner.lastResultToShow.participantName}
                      </p>
                      <p className="text-xs text-emerald-100 truncate">
                        {spinner.lastResultToShow.institution || '-'} ·{' '}
                        {formatDateTime(spinner.lastResultToShow.drawnAt, settings.dateFormat)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone="gold">{spinner.lastResultToShow.categoryCode}</Badge>
                    {!spinner.isComplete && !spinner.isSpinning && (
                      <Button
                        size="xs"
                        variant="secondary"
                        icon={RotateCcw}
                        onClick={() => setResetModalOpen(true)}
                        title="Reset hasil pengundian pada kategori ini"
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Candidate Queue & Drawn List */}
        {(!focusMode || showPanelInFocus) && (
          <div className="xl:col-span-5">
            <CandidateListPanel
              categoryId={spinner.selectedCategoryId}
              pendingParticipants={spinner.pendingParticipants}
              drawnParticipants={spinner.drawnParticipants}
            />
          </div>
        )}
      </div>

      <WinnerResultModal
        isOpen={spinner.showWinnerModal}
        result={spinner.lastResultToShow}
        dateFormat={settings.dateFormat}
        onClose={() => spinner.setShowWinnerModal(false)}
        onContinueSpin={() => {
          spinner.setShowWinnerModal(false);
          if (!spinner.isSpinning && spinner.pendingParticipants.length > 0) {
            spinner.startSpin();
          }
        }}
      />

      <ResetResultsModal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        categories={categories}
        results={allActiveDrawResults}
        defaultCategoryId={spinner.selectedCategoryId || 'ALL'}
      />
    </div>
  );
}
