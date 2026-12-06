import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, RotateCcw, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { SelectInput, TextAreaInput } from '../ui/FormFields.jsx';
import { resetDrawResults } from '../../services/drawService.js';
import { exportAndDownloadBackup } from '../../services/backupService.js';

const RESET_REASON_PRESETS = [
  'Pengundian simulasi / uji coba sebelum acara',
  'Pengundian ulang sesuai keputusan panitia',
  'Perbaikan data peserta sebelum pengundian resmi',
];

export default function ResetResultsModal({
  isOpen,
  onClose,
  categories = [],
  results = [],
  defaultCategoryId = 'ALL',
  onSuccess,
}) {
  const [scopeCategoryId, setScopeCategoryId] = useState(defaultCategoryId || 'ALL');
  const [reason, setReason] = useState('');
  const [confirmKeyword, setConfirmKeyword] = useState('');
  const [confirmedAck, setConfirmedAck] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setScopeCategoryId(defaultCategoryId || 'ALL');
    setReason('');
    setConfirmKeyword('');
    setConfirmedAck(false);
    setErrorMsg('');
  }, [isOpen, defaultCategoryId]);

  const affectedResultsCount = useMemo(() => {
    if (scopeCategoryId === 'ALL') return results.length;
    return results.filter((r) => r.categoryId === scopeCategoryId).length;
  }, [results, scopeCategoryId]);

  const selectedCategoryObj = useMemo(
    () => categories.find((c) => c.id === scopeCategoryId) || null,
    [categories, scopeCategoryId]
  );

  const canSubmit =
    affectedResultsCount > 0 &&
    reason.trim().length >= 5 &&
    confirmedAck &&
    confirmKeyword.trim().toUpperCase() === 'RESET';

  const handleQuickBackup = async () => {
    setBackingUp(true);
    try {
      const res = await exportAndDownloadBackup('Panyeppen_PreReset_Backup');
      toast.success(`Backup "${res.fileName}" berhasil diunduh.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal membuat backup.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!canSubmit) {
      setErrorMsg('Lengkapi alasan reset, centang persetujuan, dan ketik RESET untuk melanjutkan.');
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await resetDrawResults({
        categoryId: scopeCategoryId,
        reason,
      });
      toast.success(
        `Reset selesai: ${outcome.resetCount} hasil (${outcome.scopeLabel}) dikembalikan ke status PENDING.`
      );
      onSuccess?.(outcome);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mereset hasil pengundian.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reset Hasil Pengundian"
      subtitle="Mengembalikan peserta terpilih ke status PENDING dan menyimpan jejak pembatalan ke audit log"
      size="lg"
      preventClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button
            type="submit"
            form="reset-results-form"
            variant="danger"
            icon={RotateCcw}
            loading={submitting}
            disabled={!canSubmit}
          >
            Reset {affectedResultsCount} Hasil Pengundian
          </Button>
        </>
      }
    >
      <form id="reset-results-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <SelectInput
          label="Cakupan Reset Hasil"
          name="reset-scope"
          required
          value={scopeCategoryId}
          onChange={(e) => setScopeCategoryId(e.target.value)}
        >
          <option value="ALL">Semua Kategori ({results.length} hasil aktif)</option>
          {categories.map((c) => {
            const count = results.filter((r) => r.categoryId === c.id).length;
            return (
              <option key={c.id} value={c.id} disabled={count === 0}>
                {c.code} — {c.name} ({count} hasil aktif)
              </option>
            );
          })}
        </SelectInput>

        <div className="p-4 rounded-2xl bg-red-50/90 border border-red-200 text-xs text-red-950 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 font-bold text-red-800">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              Dampak Tindakan Reset
            </div>
            <Button
              size="xs"
              variant="secondary"
              icon={Download}
              loading={backingUp}
              onClick={handleQuickBackup}
            >
              Unduh Backup JSON Dulu
            </Button>
          </div>
          <ul className="list-disc list-inside space-y-1">
            <li>
              Sebanyak <strong>{affectedResultsCount} hasil pengundian aktif</strong> pada{' '}
              <strong>
                {scopeCategoryId === 'ALL'
                  ? 'Semua Kategori'
                  : `${selectedCategoryObj?.name || ''} (${selectedCategoryObj?.code || ''})`}
              </strong>{' '}
              akan dibatalkan.
            </li>
            <li>
              Seluruh peserta terkait dikembalikan ke status <strong>PENDING</strong> dan pengundian
              berikutnya akan dimulai kembali dari <strong>Nomor Urut #1</strong>.
            </li>
            <li>
              Rekaman sebelumnya tetap tersimpan di <strong>Riwayat Koreksi</strong> &{' '}
              <strong>Audit Log</strong> (data master peserta tidak dihapus).
            </li>
          </ul>
        </div>

        <div>
          <TextAreaInput
            label="Alasan Reset (Wajib untuk Audit Log)"
            name="reset-reason"
            required
            rows={2}
            placeholder="Jelaskan alasan reset hasil pengundian (minimal 5 karakter)..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {RESET_REASON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmedAck}
            onChange={(e) => setConfirmedAck(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-red-600 focus:ring-red-500"
          />
          <span className="text-xs text-slate-700 leading-relaxed flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            Saya memahami tindakan ini membatalkan {affectedResultsCount} nomor urut aktif dan
            mencatat proses reset ke audit log.
          </span>
        </label>

        <div>
          <label
            htmlFor="confirm-reset-keyword"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Ketik <code>RESET</code> untuk mengonfirmasi:
          </label>
          <input
            id="confirm-reset-keyword"
            type="text"
            placeholder="RESET"
            value={confirmKeyword}
            onChange={(e) => setConfirmKeyword(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-red-100 focus:border-red-500"
          />
        </div>
      </form>
    </Modal>
  );
}
