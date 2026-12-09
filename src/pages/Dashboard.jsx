import React, { useEffect, useMemo } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpenCheck,
  Disc3,
  FileSpreadsheet,
  FolderPlus,
  HardDriveDownload,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import db from '../database/db.js';
import { useCategories } from '../hooks/useCategories.js';
import { useParticipants } from '../hooks/useParticipants.js';
import { getDrawResultsWithDetails } from '../services/drawService.js';
import { exportExcelReport } from '../services/excelService.js';
import { exportAndDownloadBackup } from '../services/backupService.js';
import {
  DEFAULT_EXPORT_FILENAME,
  DEFAULT_LOGO_PATH,
  PARTICIPANT_STATUS,
} from '../utils/constants.js';
import Button from '../components/ui/Button.jsx';
import StatsCards from '../components/dashboard/StatsCards.jsx';
import CategoryProgressList from '../components/dashboard/CategoryProgressList.jsx';
import RecentActivityPanel from '../components/dashboard/RecentActivityPanel.jsx';

export default function Dashboard() {
  const navigate = useNavigate();
  const { settings, setActiveCategoryLabel } = useOutletContext();
  const { categories } = useCategories();
  const { participants } = useParticipants();

  useEffect(() => {
    setActiveCategoryLabel('');
  }, [setActiveCategoryLabel]);

  const drawResults = useLiveQuery(() => getDrawResultsWithDetails('ALL'), []) || [];
  const rawDrawResults = useLiveQuery(() => db.drawResults.toArray(), []) || [];
  const recentLogs =
    useLiveQuery(() => db.auditLogs.orderBy('createdAt').reverse().limit(7).toArray(), []) || [];

  const stats = useMemo(() => {
    const totalCategories = categories.length;
    const completedCategories = categories.filter((c) => c.isComplete).length;
    const totalParticipants = participants.length;
    const drawnParticipants = participants.filter(
      (p) => p.status === PARTICIPANT_STATUS.DRAWN
    ).length;
    const pendingParticipants = totalParticipants - drawnParticipants;
    const overallProgress =
      totalParticipants > 0 ? Math.round((drawnParticipants / totalParticipants) * 100) : 0;

    return {
      totalCategories,
      completedCategories,
      totalParticipants,
      drawnParticipants,
      pendingParticipants,
      overallProgress,
    };
  }, [categories, participants]);

  const recentDraws = useMemo(() => {
    return [...drawResults]
      .sort((a, b) => new Date(b.drawnAt) - new Date(a.drawnAt))
      .slice(0, 6);
  }, [drawResults]);

  const handleQuickExportExcel = () => {
    try {
      const res = exportExcelReport({
        mode: 'FULL_WORKBOOK',
        categories,
        participants,
        drawResults: rawDrawResults,
        dateFormat: settings.dateFormat,
        fileName: DEFAULT_EXPORT_FILENAME,
      });
      toast.success(`Workbook "${res.fileName}" berhasil diunduh.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal mengekspor Excel.');
    }
  };

  const handleQuickBackup = async () => {
    try {
      const res = await exportAndDownloadBackup();
      toast.success(`Backup "${res.fileName}" berhasil diunduh.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal membuat backup JSON.');
    }
  };

  const isDatabaseEmpty = categories.length === 0 && participants.length === 0;

  return (
    <div className="space-y-6">
      {/* Hero Banner Acara */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 text-white p-6 sm:p-7 shadow-elevated border border-gold-400/30">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <img
              src={settings.eventLogo || DEFAULT_LOGO_PATH}
              alt="Logo Acara"
              className="w-16 h-16 rounded-2xl object-contain bg-white/95 p-1.5 border border-gold-400/60 shrink-0 shadow-sm"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gold-400/20 border border-gold-300/40 text-gold-200 text-[11px] font-semibold mb-1.5">
                <Sparkles className="w-3 h-3" />
                {settings.eventSubtitle}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {settings.eventName}
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-0.5">
                Penentuan nomor urut tampil peserta per kategori secara acak, tercatat, dan
                konsisten · {settings.organizerName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="gold" icon={Disc3} onClick={() => navigate('/spinner')}>
              Buka Spinner
            </Button>
            <Button variant="secondary" icon={BookOpenCheck} onClick={() => navigate('/maqro')}>
              Maqro Kitab (1–30)
            </Button>
            <Button
              variant="secondary"
              icon={FileSpreadsheet}
              onClick={handleQuickExportExcel}
            >
              Export Excel
            </Button>
            <Button
              variant="secondary"
              icon={HardDriveDownload}
              onClick={handleQuickBackup}
            >
              Backup JSON
            </Button>
          </div>
        </div>
      </div>

      {/* Onboarding Panduan jika database masih kosong */}
      {isDatabaseEmpty && (
        <div className="p-5 rounded-2xl bg-amber-50/90 border border-amber-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-amber-950">
              Database Lokal Masih Kosong — Panduan Persiapan Panitia
            </h2>
            <p className="text-xs text-amber-900 mt-1 leading-relaxed">
              Mulai dengan membuat kategori lomba, lalu masukkan atau impor data peserta dari Excel,
              buat backup awal, dan jalankan Spinner untuk pengundian.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button size="sm" icon={FolderPlus} onClick={() => navigate('/categories')}>
              1. Buat Kategori
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={UserPlus}
              onClick={() => navigate('/participants')}
            >
              2. Kelola Peserta
            </Button>
          </div>
        </div>
      )}

      {/* Statistik Utama */}
      <StatsCards stats={stats} />

      {/* Konten Utama: Progres Kategori + Aktivitas */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <CategoryProgressList categories={categories} />
        </div>
        <div>
          <RecentActivityPanel
            recentDraws={recentDraws}
            recentLogs={recentLogs}
            dateFormat={settings.dateFormat}
          />
        </div>
      </div>
    </div>
  );
}
