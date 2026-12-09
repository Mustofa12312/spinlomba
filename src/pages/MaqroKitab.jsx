import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Download,
  Edit3,
  FileSpreadsheet,
  FolderPlus,
  History,
  Lock,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Plus,
  RotateCcw,
  Settings2,
  Shuffle,
  Sparkles,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useCategories } from '../hooks/useCategories.js';
import { useMaqro } from '../hooks/useMaqro.js';
import { downloadMaqroTemplate, exportMaqroExcel } from '../services/excelService.js';
import { getArabicTextProps, resolveTextDirection } from '../utils/arabic.js';
import { TOPIC_STATUS } from '../utils/constants.js';
import { formatDateTime } from '../utils/date.js';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import MaqroTopicModal from '../components/maqro/MaqroTopicModal.jsx';
import MaqroExcelImportModal from '../components/maqro/MaqroExcelImportModal.jsx';
import MaqroRevealModal from '../components/maqro/MaqroRevealModal.jsx';
import MaqroResetModal from '../components/maqro/MaqroResetModal.jsx';

const TABS = [
  { id: 'stage', label: 'Papan Pilihan (Panggung)', icon: Sparkles },
  { id: 'manage', label: 'Kelola Fasal 1–30', icon: Settings2 },
  { id: 'history', label: 'Riwayat Pilihan', icon: History },
];

export default function MaqroKitab() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings, setActiveCategoryLabel, focusMode, setFocusMode } = useOutletContext();
  const { categories, loading: loadingCategories } = useCategories();

  const maqro = useMaqro(categories, settings);
  const {
    selectedCategoryId,
    setSelectedCategoryId,
    activeCategory,
    topics,
    selections,
    participants,
    stageParticipants,
    selectedParticipantId,
    setSelectedParticipantId,
    stats,
    defaultCategoryKitab,
    revealingResult,
    showRevealModal,
    setShowRevealModal,
    lastRevealedDisplay,
    isOpeningSlot,
    generateSlots,
    saveTopic,
    applyKitabToCategory,
    importTopics,
    shuffleTopics,
    openSlot,
    resetBoard,
    resetSingleSlot,
  } = maqro;

  const [activeTab, setActiveTab] = useState('stage');
  const [slotCountInput, setSlotCountInput] = useState('30');
  const [defaultKitabInput, setDefaultKitabInput] = useState('');
  const [applyingKitab, setApplyingKitab] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    setDefaultKitabInput('');
  }, [selectedCategoryId]);
  const [shuffling, setShuffling] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetTargetTopic, setResetTargetTopic] = useState(null);

  const participantsMap = useMemo(
    () => new Map(participants.map((p) => [p.id, p])),
    [participants]
  );

  useEffect(() => {
    return () => {
      setFocusMode?.(false);
    };
  }, [setFocusMode]);

  useEffect(() => {
    if (focusMode) {
      setActiveTab('stage');
    }
  }, [focusMode]);

  useEffect(() => {
    const queryCat = searchParams.get('category');
    if (queryCat && categories.some((c) => c.id === queryCat) && queryCat !== selectedCategoryId) {
      setSelectedCategoryId(queryCat);
    }
  }, [categories, searchParams, selectedCategoryId, setSelectedCategoryId]);

  useEffect(() => {
    if (activeCategory) {
      setActiveCategoryLabel(`Maqro · ${activeCategory.code} — ${activeCategory.name}`);
    } else {
      setActiveCategoryLabel('');
    }
    return () => setActiveCategoryLabel('');
  }, [activeCategory, setActiveCategoryLabel]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (
        e.key === 'Escape' &&
        focusMode &&
        !showRevealModal &&
        !resetModalOpen &&
        !topicModalOpen &&
        !importModalOpen
      ) {
        setFocusMode?.(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusMode, importModalOpen, resetModalOpen, setFocusMode, showRevealModal, topicModalOpen]);

  const handleCategoryChange = (e) => {
    const nextId = e.target.value;
    setSelectedCategoryId(nextId);
    if (nextId) {
      setSearchParams({ category: nextId }, { replace: true });
    }
  };

  const handleGenerateSlots = async (countOverride = null, overwriteExisting = false) => {
    const targetCount = countOverride ?? (Number(slotCountInput) || 30);
    setGenerating(true);
    try {
      await generateSlots({
        count: targetCount,
        defaultKitabName: defaultKitabInput,
        overwriteExisting,
      });
    } catch (err) {
      toast.error(err?.message || 'Gagal membuat slot nomor Maqro.');
    } finally {
      setGenerating(false);
    }
  };

  const handleShuffle = async () => {
    setShuffling(true);
    try {
      await shuffleTopics();
    } catch (err) {
      toast.error(err?.message || 'Gagal mengacak isi nomor Maqro.');
    } finally {
      setShuffling(false);
    }
  };

  const handleApplyUniformKitab = async () => {
    const targetKitab = defaultKitabInput.trim() || defaultCategoryKitab;
    if (!targetKitab) {
      toast.error('Ketik Nama Kitab terlebih dahulu (misal: Fathul Qorib atau فتح القريب).');
      return;
    }
    setApplyingKitab(true);
    try {
      await applyKitabToCategory({ kitabName: targetKitab, onlyEmpty: false });
    } catch (err) {
      toast.error(err?.message || 'Gagal menerapkan nama kitab.');
    } finally {
      setApplyingKitab(false);
    }
  };

  const handleCardClick = async (topic) => {
    if (isOpeningSlot || topic.status === TOPIC_STATUS.OPENED) return;
    await openSlot(topic);
  };

  const openProjectorWindow = () => {
    const targetUrl =
      window.location.protocol === 'file:'
        ? `${window.location.href.split('#')[0]}#/projector`
        : '/projector';
    window.open(targetUrl, 'panyeppen_projector', 'width=1280,height=800');
  };

  const nextSuggestedSlot = useMemo(() => {
    if (topics.length === 0) return 1;
    const maxSlot = topics.reduce((max, t) => Math.max(max, t.slotNumber), 0);
    return maxSlot + 1;
  }, [topics]);

  if (loadingCategories) {
    return <div className="p-10 text-center text-sm text-slate-500">Memuat Papan Maqro...</div>;
  }

  if (categories.length === 0) {
    return (
      <EmptyState
        icon={FolderPlus}
        title="Belum Ada Kategori Musabaqoh"
        description="Buat kategori lomba terlebih dahulu untuk mengatur pilihan nomor kitab dan fasal (1–30)."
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
      {/* Top Bar */}
      <div
        className={`card-surface bg-white border border-slate-200/80 rounded-2xl shadow-soft flex flex-col xl:flex-row xl:items-center justify-between gap-4 ${
          focusMode ? 'px-5 py-3.5' : 'p-5'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="gold">{settings.eventSubtitle}</Badge>
            {activeCategory && (
              <Badge tone="emerald">
                {stats.total > 0
                  ? `${stats.closed} / ${stats.total} Nomor Tersedia`
                  : 'Belum Ada Slot Maqro'}
              </Badge>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1.5 leading-snug">
            Pemilihan Nomor Maqro & Fasal Kitab (1–30)
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 shrink-0">
          <div className="min-w-[230px]">
            <label
              htmlFor="maqro-category-select"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
            >
              Kategori Aktif
            </label>
            <select
              id="maqro-category-select"
              value={selectedCategoryId}
              onChange={handleCategoryChange}
              className="w-full px-3.5 py-2.5 text-sm font-semibold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center shrink-0">
            <span className="block text-[11px] font-semibold text-emerald-700">
              Terisi Fasal
            </span>
            <span className="text-xl font-extrabold text-emerald-900 tabular-nums">
              {stats.configured}
              <span className="text-xs font-medium text-emerald-700"> / {stats.total}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outlineEmerald"
              size="md"
              icon={MonitorPlay}
              onClick={openProjectorWindow}
              className="py-2.5"
              title="Tampilkan papan pilihan 1–30 di Layar Proyektor"
            >
              Layar Proyektor
            </Button>
            <Button
              variant={focusMode ? 'primary' : 'secondary'}
              size="md"
              icon={focusMode ? Minimize2 : Maximize2}
              onClick={() => setFocusMode?.(!focusMode)}
              className="py-2.5"
            >
              {focusMode ? 'Keluar Fokus' : 'Mode Fokus'}
            </Button>
          </div>
        </div>
      </div>

      {/* Mode Tabs */}
      {!focusMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap p-1 rounded-2xl bg-white border border-slate-200 shadow-soft gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                    active
                      ? 'bg-emerald-800 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.id === 'history' && selections.length > 0 && (
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-full font-bold ${
                        active ? 'bg-amber-400 text-emerald-950' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {selections.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {topics.length > 0 && activeTab === 'stage' && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={Settings2}
                onClick={() => setActiveTab('manage')}
              >
                Atur Isi Fasal (Admin)
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: PAPAN PILIHAN PANGGUNG */}
      {activeTab === 'stage' && (
        <div className="space-y-4">
          {topics.length === 0 ? (
            <Card>
              <EmptyState
                icon={BookOpen}
                title={`Belum Ada Kartu Maqro di Kategori ${activeCategory?.name || ''}`}
                description="Buat slot nomor 1–30 otomatis terlebih dahulu atau impor daftar kitab & fasal dari file Excel agar peserta dapat memilih nomor di panggung."
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <Button
                      variant="primary"
                      icon={Plus}
                      loading={generating}
                      onClick={() => handleGenerateSlots(30)}
                    >
                      Buat Slot 1–30 Otomatis
                    </Button>
                    <Button
                      variant="outlineEmerald"
                      icon={Upload}
                      onClick={() => setImportModalOpen(true)}
                    >
                      Import Excel Maqro
                    </Button>
                  </div>
                }
              />
            </Card>
          ) : (
            <>
              {/* Stage Control Strip */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                  <div className="min-w-[260px] flex-1 max-w-md">
                    <label
                      htmlFor="maqro-stage-participant"
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
                    >
                      Peserta Tampil Saat Ini (Opsional)
                    </label>
                    <select
                      id="maqro-stage-participant"
                      value={selectedParticipantId}
                      onChange={(e) => setSelectedParticipantId(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm font-medium border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
                    >
                      <option value="">Mode Panggung Umum (Tanpa Pilih Peserta)</option>
                      {stageParticipants.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sequenceNumber ? `#${p.sequenceNumber} · ` : ''}
                          {p.name}
                          {p.institution ? ` (${p.institution})` : ''}
                          {p.hasPickedMaqro ? ' [Sudah Pilih]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 sm:mt-4">
                    <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Nomor yang sudah dibuka otomatis terkunci (tidak bisa dibuka lagi)</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 sm:mt-4 lg:mt-0">
                  <Button
                    variant={stats.opened > 0 ? 'outline' : 'secondary'}
                    size="sm"
                    icon={RotateCcw}
                    disabled={stats.opened === 0}
                    title={
                      stats.opened > 0
                        ? `Reset ${stats.opened} kartu yang sudah dibuka kembali tertutup`
                        : 'Belum ada kartu yang dibuka untuk direset'
                    }
                    onClick={() => {
                      setResetTargetTopic(null);
                      setResetModalOpen(true);
                    }}
                  >
                    {stats.opened > 0 ? `Reset Pilihan (${stats.opened})` : 'Reset Pilihan'}
                  </Button>
                </div>
              </div>

              {/* Board Grid 1..30 */}
              <div
                className={`grid gap-3.5 ${
                  focusMode
                    ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'
                    : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6'
                }`}
              >
                {topics.map((topic) => {
                  const isOpened = topic.status === TOPIC_STATUS.OPENED;
                  const isConfigured = Boolean(
                    topic.kitabName && topic.fromFasal && topic.toFasal
                  );
                  const opener = topic.openedByParticipantId
                    ? participantsMap.get(topic.openedByParticipantId)
                    : null;

                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => handleCardClick(topic)}
                      disabled={isOpeningSlot || isOpened}
                      aria-disabled={isOpened ? 'true' : undefined}
                      aria-label={
                        isOpened
                          ? `Maqro nomor ${topic.slotNumber} sudah dibuka dan terkunci`
                          : `Buka Maqro nomor ${topic.slotNumber}`
                      }
                      title={
                        isOpened
                          ? `Nomor #${topic.slotNumber} sudah dibuka dan tidak bisa dibuka lagi`
                          : `Klik untuk membuka Maqro nomor ${topic.slotNumber}`
                      }
                      className={`group relative rounded-2xl border-2 text-left transition-all duration-200 overflow-hidden flex flex-col justify-between ${
                        focusMode ? 'min-h-[144px] p-4' : 'min-h-[132px] p-3.5'
                      } ${
                        isOpened
                          ? 'cursor-not-allowed bg-gradient-to-br from-emerald-950/90 via-slate-900 to-emerald-950/90 border-emerald-700/70 text-emerald-100 opacity-80'
                          : 'cursor-pointer bg-gradient-to-br from-white via-emerald-50/40 to-amber-50/40 border-emerald-200 hover:border-amber-400 hover:-translate-y-0.5 hover:shadow-elevated text-slate-900'
                      }`}
                    >
                      {isOpened ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg bg-slate-700 text-amber-300 font-black text-sm tabular-nums line-through">
                              #{topic.slotNumber}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                              <Lock className="w-3 h-3 text-amber-300" />
                              Terkunci
                            </span>
                          </div>

                          <div className="my-1.5 space-y-1">
                            <p
                              {...getArabicTextProps(topic.kitabName, 'text-sm leading-snug')}
                              className={`text-xs font-bold text-amber-200/90 truncate ${
                                getArabicTextProps(topic.kitabName, 'text-sm leading-snug').className
                              }`}
                            >
                              {topic.kitabName || 'Kitab belum diisi'}
                            </p>
                            <div className="text-[11px] text-emerald-100/85 space-y-0.5 leading-tight">
                              <p
                                dir={resolveTextDirection(topic.fromFasal)}
                                className={`line-clamp-1 ${getArabicTextProps(topic.fromFasal, 'text-xs leading-normal').className}`}
                              >
                                {topic.fromFasal || '-'}
                              </p>
                              <p
                                dir={resolveTextDirection(topic.toFasal)}
                                className={`line-clamp-1 text-amber-200/90 ${getArabicTextProps(topic.toFasal, 'text-xs leading-normal').className}`}
                              >
                                {topic.toFasal || '-'}
                              </p>
                            </div>
                          </div>

                          <p className="text-[10px] font-semibold text-slate-300 truncate flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5 shrink-0 text-amber-300" />
                            <span>
                              {opener ? `${opener.name} · ` : ''}Sudah dibuka
                            </span>
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                isConfigured
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {isConfigured ? 'Siap' : 'Kosong'}
                            </span>
                            <BookOpen className="w-3.5 h-3.5 text-emerald-600/70 group-hover:text-amber-600 transition-colors" />
                          </div>

                          <div className="my-auto text-center py-1">
                            <div className="text-3xl sm:text-4xl font-black tracking-tight text-emerald-900 group-hover:text-emerald-700 tabular-nums transition-colors">
                              {topic.slotNumber}
                            </div>
                          </div>

                          <div className="text-center">
                            <span className="text-[11px] font-semibold text-slate-500 group-hover:text-emerald-700 transition-colors">
                              Klik untuk Buka
                            </span>
                          </div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Last Revealed Banner */}
              {lastRevealedDisplay && (
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-950 border border-amber-400/60 text-white shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <span className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-amber-400 text-emerald-950 font-black text-xl tabular-nums shrink-0">
                      #{lastRevealedDisplay.slotNumber}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        <span>Pilihan Terakhir Dibuka</span>
                        {lastRevealedDisplay.participantName && (
                          <span className="text-emerald-200 normal-case font-semibold">
                            · {lastRevealedDisplay.sequenceNumber ? `#${lastRevealedDisplay.sequenceNumber} ` : ''}
                            {lastRevealedDisplay.participantName}
                          </span>
                        )}
                      </div>
                      <p
                        dir={resolveTextDirection(lastRevealedDisplay.kitabName)}
                        className={`text-base sm:text-lg font-extrabold text-white truncate ${
                          getArabicTextProps(lastRevealedDisplay.kitabName, 'text-xl leading-normal').className
                        }`}
                      >
                        {lastRevealedDisplay.kitabName || '(Kitab belum diisi)'}
                      </p>
                      <div className="text-xs sm:text-sm text-emerald-100 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                            Sampai:
                          </span>
                          <span
                            dir={resolveTextDirection(lastRevealedDisplay.toFasal)}
                            className={`font-semibold text-amber-200 whitespace-pre-wrap ${
                              getArabicTextProps(lastRevealedDisplay.toFasal, 'text-base leading-relaxed').className
                            }`}
                          >
                            {lastRevealedDisplay.toFasal || '-'}
                          </span>
                        </span>
                        <ArrowLeft className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/90">
                            Dari:
                          </span>
                          <span
                            dir={resolveTextDirection(lastRevealedDisplay.fromFasal)}
                            className={`font-semibold text-white whitespace-pre-wrap ${
                              getArabicTextProps(lastRevealedDisplay.fromFasal, 'text-base leading-relaxed').className
                            }`}
                          >
                            {lastRevealedDisplay.fromFasal || '-'}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {stats.opened > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={RotateCcw}
                      onClick={() => setResetModalOpen(true)}
                      className="shrink-0"
                    >
                      Reset
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: KELOLA FASAL 1..30 (ADMIN) */}
      {activeTab === 'manage' && (
        <div className="space-y-4">
          <Card
            title="Buat & Kelola Slot Materi Fasal (1–30)"
            subtitle="Tentukan nama kitab, fasal awal, dan batas fasal akhir untuk setiap nomor yang nantinya dapat dipilih peserta."
          >
            <div className="space-y-4">
              {/* Quick Slot Generator */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                  <div>
                    <label
                      htmlFor="maqro-slot-count"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Jumlah Nomor Kartu
                    </label>
                    <input
                      id="maqro-slot-count"
                      type="number"
                      min={1}
                      max={500}
                      value={slotCountInput}
                      onChange={(e) => setSlotCountInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="maqro-default-kitab"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nama Kitab Seragam (untuk seluruh 1–30 slot kategori ini)
                    </label>
                    <input
                      id="maqro-default-kitab"
                      type="text"
                      dir={resolveTextDirection(defaultKitabInput)}
                      placeholder={
                        defaultCategoryKitab
                          ? `Kitab aktif: ${defaultCategoryKitab}`
                          : 'Contoh: Fathul Qorib atau فتح القريب'
                      }
                      value={defaultKitabInput}
                      onChange={(e) => setDefaultKitabInput(e.target.value)}
                      className={`w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600 ${
                        getArabicTextProps(defaultKitabInput, 'text-base leading-normal').className
                      }`}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    variant="primary"
                    icon={Plus}
                    loading={generating}
                    onClick={() => handleGenerateSlots()}
                  >
                    Buat Slot 1–{Number(slotCountInput) || 30}
                  </Button>
                  {topics.length > 0 && (
                    <Button
                      variant="outlineEmerald"
                      loading={applyingKitab}
                      disabled={!defaultKitabInput.trim() && !defaultCategoryKitab}
                      onClick={handleApplyUniformKitab}
                      title="Terapkan Nama Kitab ini ke seluruh nomor (1–30) yang belum dibuka"
                    >
                      Terapkan ke Semua Slot
                    </Button>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outlineEmerald"
                    size="sm"
                    icon={Plus}
                    onClick={() => {
                      setEditingTopic(null);
                      setTopicModalOpen(true);
                    }}
                  >
                    Tambah Nomor Manual
                  </Button>
                  <Button
                    variant="gold"
                    size="sm"
                    icon={Shuffle}
                    loading={shuffling}
                    disabled={topics.length < 2}
                    onClick={handleShuffle}
                  >
                    Acak Isi Nomor
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Upload}
                    onClick={() => setImportModalOpen(true)}
                  >
                    Import Excel
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Download}
                    onClick={() => downloadMaqroTemplate(activeCategory)}
                  >
                    Template Excel
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={FileSpreadsheet}
                    disabled={topics.length === 0}
                    onClick={() => {
                      const res = exportMaqroExcel({
                        category: activeCategory,
                        topics,
                        selections,
                        participants,
                        dateFormat: settings.dateFormat,
                      });
                      toast.success(`File ${res.fileName} berhasil diekspor.`);
                    }}
                  >
                    Export Excel
                  </Button>
                </div>

                {topics.length > 0 && (
                  <Button
                    variant="danger"
                    size="sm"
                    icon={RotateCcw}
                    onClick={() => {
                      setResetTargetTopic(null);
                      setResetModalOpen(true);
                    }}
                  >
                    Reset Pilihan
                  </Button>
                )}
              </div>

              {/* Table of Topics */}
              {topics.length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500">
                  Belum ada slot Maqro untuk kategori ini. Klik{' '}
                  <strong>Buat Slot 1–30</strong> di atas atau <strong>Import Excel</strong> untuk
                  memulai.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                      <tr>
                        <th className="px-4 py-3 font-bold w-20">Nomor</th>
                        <th className="px-4 py-3 font-bold">Nama Kitab</th>
                        <th className="px-4 py-3 font-bold">Dari Fasal</th>
                        <th className="px-4 py-3 font-bold">Sampai Fasal</th>
                        <th className="px-4 py-3 font-bold">Keterangan</th>
                        <th className="px-4 py-3 font-bold">Status</th>
                        <th className="px-4 py-3 font-bold text-right w-28">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {topics.map((topic) => {
                        const isOpened = topic.status === TOPIC_STATUS.OPENED;
                        const isReady = Boolean(
                          topic.kitabName && topic.fromFasal && topic.toFasal
                        );
                        return (
                          <tr key={topic.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-extrabold text-xs tabular-nums">
                                #{topic.slotNumber}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              <span
                                dir={resolveTextDirection(topic.kitabName)}
                                className={`block ${
                                  getArabicTextProps(topic.kitabName, 'text-base leading-normal').className
                                }`}
                              >
                                {topic.kitabName || (
                                  <span className="text-slate-400 italic font-normal">
                                    Belum diisi
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              <span
                                dir={resolveTextDirection(topic.fromFasal)}
                                className={`block whitespace-pre-wrap ${
                                  getArabicTextProps(topic.fromFasal, 'text-base leading-loose').className
                                }`}
                              >
                                {topic.fromFasal || (
                                  <span className="text-slate-400 italic">-</span>
                                )}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              <span
                                dir={resolveTextDirection(topic.toFasal)}
                                className={`block whitespace-pre-wrap ${
                                  getArabicTextProps(topic.toFasal, 'text-base leading-loose').className
                                }`}
                              >
                                {topic.toFasal || <span className="text-slate-400 italic">-</span>}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              <span
                                dir={resolveTextDirection(topic.notes)}
                                className={`block whitespace-pre-wrap ${
                                  getArabicTextProps(topic.notes, 'text-sm leading-relaxed').className
                                }`}
                              >
                                {topic.notes || <span className="text-slate-400 italic">-</span>}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {isOpened ? (
                                <Badge tone="gold">Sudah Dibuka</Badge>
                              ) : isReady ? (
                                <Badge tone="emerald">Siap (Tertutup)</Badge>
                              ) : (
                                <Badge tone="slate">Belum Lengkap</Badge>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {isOpened && (
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    icon={RotateCcw}
                                    title={`Reset kartu #${topic.slotNumber} agar terbuka kuncinya`}
                                    onClick={() => {
                                      setResetTargetTopic(topic);
                                      setResetModalOpen(true);
                                    }}
                                  >
                                    Reset
                                  </Button>
                                )}
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  icon={isOpened ? Lock : Edit3}
                                  disabled={isOpened}
                                  title={
                                    isOpened
                                      ? 'Reset nomor ini terlebih dahulu untuk mengubah materinya'
                                      : 'Ubah materi kitab dan batas fasal'
                                  }
                                  onClick={() => {
                                    if (isOpened) return;
                                    setEditingTopic(topic);
                                    setTopicModalOpen(true);
                                  }}
                                >
                                  {isOpened ? 'Terkunci' : 'Ubah'}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: RIWAYAT PILIHAN */}
      {activeTab === 'history' && (
        <Card
          title="Riwayat Pemilihan Kartu Maqro"
          subtitle="Catatan lengkap setiap nomor yang dibuka peserta di panggung beserta batas fasal kitabnya."
          action={
            <Button
              variant="outlineEmerald"
              size="sm"
              icon={FileSpreadsheet}
              disabled={topics.length === 0 && selections.length === 0}
              onClick={() => {
                const res = exportMaqroExcel({
                  category: activeCategory,
                  topics,
                  selections,
                  participants,
                  dateFormat: settings.dateFormat,
                });
                toast.success(`File ${res.fileName} berhasil diekspor.`);
              }}
            >
              Export Excel
            </Button>
          }
        >
          {selections.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada peserta yang membuka nomor Maqro pada kategori ini.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-bold">Waktu</th>
                    <th className="px-4 py-3 font-bold">Nomor</th>
                    <th className="px-4 py-3 font-bold">Nama Kitab</th>
                    <th className="px-4 py-3 font-bold">Batas Fasal</th>
                    <th className="px-4 py-3 font-bold">Keterangan</th>
                    <th className="px-4 py-3 font-bold">Peserta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selections.map((sel) => (
                    <tr key={sel.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(sel.selectedAt, settings.dateFormat)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="gold">#{sel.slotNumber}</Badge>
                          {sel.cancelledAt && <Badge tone="slate">Direset</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        <span
                          dir={resolveTextDirection(sel.kitabName)}
                          className={`block ${
                            getArabicTextProps(sel.kitabName, 'text-base leading-normal').className
                          }`}
                        >
                          {sel.kitabName || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            dir={resolveTextDirection(sel.fromFasal)}
                            className={`font-medium whitespace-pre-wrap ${
                              getArabicTextProps(sel.fromFasal, 'text-base leading-loose').className
                            }`}
                          >
                            {sel.fromFasal || '-'}
                          </span>
                          <span className="text-slate-400 text-xs">s.d.</span>
                          <span
                            dir={resolveTextDirection(sel.toFasal)}
                            className={`font-medium text-emerald-800 whitespace-pre-wrap ${
                              getArabicTextProps(sel.toFasal, 'text-base leading-loose').className
                            }`}
                          >
                            {sel.toFasal || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <span
                          dir={resolveTextDirection(sel.notes)}
                          className={`block whitespace-pre-wrap ${
                            getArabicTextProps(sel.notes, 'text-sm leading-relaxed').className
                          }`}
                        >
                          {sel.notes || <span className="text-slate-400 italic">-</span>}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {sel.participantName ? (
                          <div>
                            <span className="font-semibold text-slate-900">
                              {sel.drawSequenceNumber ? `#${sel.drawSequenceNumber} ` : ''}
                              {sel.participantName}
                            </span>
                            {sel.participantInstitution && (
                              <span className="block text-xs text-slate-500">
                                {sel.participantInstitution}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">Mode Panggung Umum</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Modals */}
      <MaqroTopicModal
        isOpen={topicModalOpen}
        onClose={() => setTopicModalOpen(false)}
        topic={editingTopic}
        nextSuggestedSlot={nextSuggestedSlot}
        suggestedKitabName={defaultKitabInput.trim() || defaultCategoryKitab}
        hasEmptyKitabSlots={topics.some((t) => !String(t.kitabName || '').trim())}
        categoryName={activeCategory?.name || ''}
        onSave={saveTopic}
      />

      <MaqroExcelImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        category={activeCategory}
        existingTopics={topics}
        onImport={importTopics}
      />

      <MaqroRevealModal
        isOpen={showRevealModal}
        onClose={() => setShowRevealModal(false)}
        revealData={revealingResult}
        dateFormat={settings.dateFormat}
      />

      <MaqroResetModal
        isOpen={resetModalOpen}
        onClose={() => {
          setResetModalOpen(false);
          setResetTargetTopic(null);
        }}
        category={activeCategory}
        topic={resetTargetTopic}
        openedCount={stats.opened}
        totalSlots={stats.total}
        onConfirmReset={async ({ topicId, reason, clearSelections }) => {
          if (topicId) {
            await resetSingleSlot({ topicId, reason });
          } else {
            await resetBoard({ reason, clearSelections });
          }
        }}
      />
    </div>
  );
}
