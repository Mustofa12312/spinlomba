import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDriveDownload,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import db from '../database/db.js';
import { getLocalStorageInfo } from '../database/migrations.js';
import {
  exportAndDownloadBackup,
  parseAndValidateBackupFile,
  restoreFromBackupData,
} from '../services/backupService.js';
import { AUDIT_ACTIONS } from '../utils/constants.js';
import { formatDateTime, formatRelativeTime } from '../utils/date.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';

export default function Backup() {
  const { settings, setActiveCategoryLabel } = useOutletContext();

  useEffect(() => {
    setActiveCategoryLabel('');
  }, [setActiveCategoryLabel]);

  const currentStats = useLiveQuery(async () => {
    const [categories, participants, drawResults, drawHistory, kitabTopics, auditLogs] =
      await Promise.all([
        db.categories.count(),
        db.participants.count(),
        db.drawResults.count(),
        db.drawHistory.count(),
        db.kitabTopics.count(),
        db.auditLogs.count(),
      ]);
    return { categories, participants, drawResults, drawHistory, kitabTopics, auditLogs };
  }, []) || {
    categories: 0,
    participants: 0,
    drawResults: 0,
    drawHistory: 0,
    kitabTopics: 0,
    auditLogs: 0,
  };

  const [storageInfo, setStorageInfo] = useState({
    supported: false,
    usageBytes: 0,
    quotaBytes: 0,
  });

  useEffect(() => {
    getLocalStorageInfo().then(setStorageInfo);
  }, [currentStats.participants, currentStats.drawResults]);

  const lastBackupLog = useLiveQuery(async () => {
    const exports = await db.auditLogs
      .where('action')
      .equals(AUDIT_ACTIONS.BACKUP_EXPORT)
      .toArray();
    if (exports.length === 0) return null;
    return exports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  }, []);

  const formatBytes = (bytes) => {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const storagePercent =
    storageInfo.supported && storageInfo.quotaBytes > 0
      ? Math.min(100, Math.round((storageInfo.usageBytes / storageInfo.quotaBytes) * 1000) / 10)
      : 0;

  const [exporting, setExporting] = useState(false);
  const [parsingFile, setParsingFile] = useState(false);
  const [parsedState, setParsedState] = useState(null); // { valid, errors, data, summary, fileName }
  const [backupBeforeRestore, setBackupBeforeRestore] = useState(true);
  const [confirmKeyword, setConfirmKeyword] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreSuccessInfo, setRestoreSuccessInfo] = useState(null);

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      const res = await exportAndDownloadBackup();
      toast.success(`File backup "${res.fileName}" berhasil diunduh.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal membuat file backup JSON.');
    } finally {
      setExporting(false);
    }
  };

  const handleSelectRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRestoreSuccessInfo(null);
    setConfirmKeyword('');
    setParsingFile(true);
    try {
      const result = await parseAndValidateBackupFile(file);
      setParsedState({
        ...result,
        fileName: file.name,
      });
      if (!result.valid) {
        toast.error('File backup tidak valid dan ditolak tanpa mengubah data.');
      }
    } finally {
      setParsingFile(false);
      e.target.value = '';
    }
  };

  const handleRunRestore = async () => {
    if (!parsedState?.valid || !parsedState?.data) return;
    if (confirmKeyword.trim().toUpperCase() !== 'RESTORE') {
      toast.error('Ketik "RESTORE" untuk mengonfirmasi pemulihan data.');
      return;
    }

    setRestoring(true);
    try {
      if (backupBeforeRestore) {
        await exportAndDownloadBackup('Panyeppen_Spin_PreRestore_Backup', {
          recordAudit: false,
        });
      }

      const result = await restoreFromBackupData(parsedState.data, {
        sourceFileName: parsedState.fileName,
      });
      setRestoreSuccessInfo(result);
      setParsedState(null);
      setConfirmKeyword('');
      toast.success('Database lokal berhasil dipulihkan dari file backup.');
    } catch (err) {
      toast.error(
        err?.message || 'Restore gagal. Data database sebelumnya tetap utuh tanpa perubahan.'
      );
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Backup & Restore Data</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Cadangkan seluruh database IndexedDB ke file JSON dan pulihkan kapan saja dengan validasi
          skema serta transaksi aman.
        </p>
      </div>

      {/* Ringkasan Data Saat Ini */}
      <Card
        title="Status Database Lokal Saat Ini"
        subtitle="Seluruh tabel dicakup otomatis dalam setiap file backup JSON"
        action={
          lastBackupLog ? (
            <Badge tone="emerald">
              Backup Terakhir: {formatRelativeTime(lastBackupLog.createdAt)} (
              {formatDateTime(lastBackupLog.createdAt, settings.dateFormat)})
            </Badge>
          ) : (
            <Badge tone="amber">Belum Pernah Backup</Badge>
          )
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Kategori', value: currentStats.categories },
              { label: 'Peserta', value: currentStats.participants },
              { label: 'Hasil Aktif', value: currentStats.drawResults },
              { label: 'Slot Maqro', value: currentStats.kitabTopics },
              { label: 'Riwayat Koreksi', value: currentStats.drawHistory },
              { label: 'Audit Log', value: currentStats.auditLogs },
            ].map((stat) => (
              <div
                key={stat.label}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-center"
              >
                <span className="text-xs text-slate-500 block">{stat.label}</span>
                <span className="text-2xl font-extrabold text-emerald-900 tabular-nums">
                  {stat.value}
                </span>
              </div>
            ))}
          </div>

          {storageInfo.supported && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-700">
                  Pemakaian Penyimpanan Browser (IndexedDB + Cache Offline)
                </span>
                <span className="font-mono font-semibold text-slate-800">
                  {formatBytes(storageInfo.usageBytes)} / {formatBytes(storageInfo.quotaBytes)} (
                  {storagePercent}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    storagePercent > 80 ? 'bg-red-500' : 'bg-emerald-600'
                  }`}
                  style={{ width: `${Math.max(1, storagePercent)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Export Backup */}
        <Card
          title="1. Buat & Unduh Backup JSON"
          subtitle="Simpan salinan cadangan di flashdisk atau media eksternal panitia"
        >
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 space-y-2">
              <p className="font-bold">Jadwal Backup yang Disarankan (SOP Panitia):</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Setelah seluruh data peserta selesai dimasukkan / diimpor.</li>
                <li>Tepat sebelum sesi pengundian dimulai.</li>
                <li>Setiap kali satu kategori selesai diundi.</li>
                <li>Setelah seluruh kategori selesai dan simpan minimal 2 salinan berbeda.</li>
              </ul>
            </div>

            <Button
              variant="primary"
              size="lg"
              icon={Download}
              loading={exporting}
              onClick={handleExportBackup}
              className="w-full"
            >
              Unduh Backup JSON Lengkap Sekarang
            </Button>
          </div>
        </Card>

        {/* Restore Backup */}
        <Card
          title="2. Pulihkan Data dari Backup (Restore)"
          subtitle="File divalidasi terlebih dahulu sebelum perubahan diterapkan secara transaksional"
        >
          <div className="space-y-4">
            {restoreSuccessInfo && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Restore Berhasil Diverifikasi</p>
                  <p className="mt-1">
                    Data pulih: {restoreSuccessInfo.categoriesCount} kategori,{' '}
                    {restoreSuccessInfo.participantsCount} peserta,{' '}
                    {restoreSuccessInfo.drawResultsCount} hasil aktif,{' '}
                    {restoreSuccessInfo.kitabTopicsCount ?? 0} slot Maqro.
                  </p>
                </div>
              </div>
            )}

            <label className="flex flex-col items-center justify-center p-7 border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl bg-slate-50/70 cursor-pointer transition-colors">
              <Upload className="w-8 h-8 text-emerald-700 mb-2" />
              <span className="text-sm font-semibold text-slate-800">
                {parsingFile ? 'Memvalidasi file JSON...' : 'Pilih File Backup (.json)'}
              </span>
              <span className="text-xs text-slate-500 mt-1">
                File rusak atau skema tidak sesuai akan ditolak otomatis
              </span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleSelectRestoreFile}
                className="hidden"
                disabled={parsingFile || restoring}
              />
            </label>

            {parsedState && !parsedState.valid && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-2">
                <div className="flex items-center gap-2 font-bold text-red-700">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  File Backup Ditolak ({parsedState.fileName})
                </div>
                <ul className="list-disc list-inside space-y-1">
                  {parsedState.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
                <p className="font-semibold pt-1">
                  Database aktif tidak diubah dan tetap utuh.
                </p>
              </div>
            )}

            {parsedState && parsedState.valid && (
              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Badge tone="emerald">Format Backup Valid</Badge>
                    <p className="text-sm font-bold text-slate-900 mt-1">
                      {parsedState.fileName}
                    </p>
                    <p className="text-xs text-slate-600">
                      Diekspor: {formatDateTime(parsedState.summary.exportedAt, settings.dateFormat)}{' '}
                      · Skema v{parsedState.summary.schemaVersion}
                    </p>
                  </div>
                </div>

                {/* Preview Ringkasan */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs bg-white p-3 rounded-xl border border-amber-200">
                  <div>
                    <span className="text-slate-400 block">Kategori</span>
                    <span className="font-bold text-slate-900">
                      {parsedState.summary.categoriesCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Peserta</span>
                    <span className="font-bold text-slate-900">
                      {parsedState.summary.participantsCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Hasil Aktif</span>
                    <span className="font-bold text-slate-900">
                      {parsedState.summary.drawResultsCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Slot Maqro</span>
                    <span className="font-bold text-slate-900">
                      {parsedState.summary.kitabTopicsCount ?? 0}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Pilihan Maqro</span>
                    <span className="font-bold text-slate-900">
                      {parsedState.summary.topicSelectionsCount ?? 0}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Audit Log</span>
                    <span className="font-bold text-slate-900">
                      {parsedState.summary.auditLogsCount}
                    </span>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={backupBeforeRestore}
                    onChange={(e) => setBackupBeforeRestore(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-700"
                  />
                  <span>
                    <strong>Buat & unduh backup kondisi saat ini secara otomatis</strong> sebelum
                    menimpa database (sangat disarankan).
                  </span>
                </label>

                <div>
                  <label
                    htmlFor="confirm-restore-word"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Ketik <code>RESTORE</code> untuk konfirmasi penggantian database:
                  </label>
                  <input
                    id="confirm-restore-word"
                    type="text"
                    placeholder="RESTORE"
                    value={confirmKeyword}
                    onChange={(e) => setConfirmKeyword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setParsedState(null)}
                    disabled={restoring}
                  >
                    Batal
                  </Button>
                  <Button
                    variant="danger"
                    icon={RefreshCw}
                    loading={restoring}
                    disabled={confirmKeyword.trim().toUpperCase() !== 'RESTORE'}
                    onClick={handleRunRestore}
                  >
                    Jalankan Restore Transaksional
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Info Transaksi Aman */}
      <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 flex items-start gap-3 text-xs text-slate-600">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Proses restore dijalankan dalam satu transaksi IndexedDB atomik. Apabila terjadi kesalahan
          selama pemulihan, seluruh data sebelum restore akan dikembalikan utuh tanpa kerusakan
          parsial.
        </p>
      </div>
    </div>
  );
}
