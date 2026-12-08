import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { TextAreaInput, TextInput } from '../ui/FormFields.jsx';

export default function MaqroResetModal({
  isOpen,
  onClose,
  category,
  openedCount = 0,
  totalSlots = 0,
  onConfirmReset,
}) {
  const [reason, setReason] = useState('');
  const [confirmWord, setConfirmWord] = useState('');
  const [clearSelections, setClearSelections] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setReason('');
    setConfirmWord('');
    setClearSelections(false);
    setError('');
  }, [isOpen]);

  const isConfirmed = confirmWord.trim().toUpperCase() === 'RESET' && reason.trim().length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isConfirmed) {
      setError('Isi alasan reset dan ketik kata RESET untuk melanjutkan.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onConfirmReset({
        reason: reason.trim(),
        clearSelections,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal mereset papan Maqro.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reset Pilihan Kartu Maqro"
      subtitle={category ? `Kategori: ${category.code} — ${category.name}` : undefined}
      size="md"
      preventClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button
            variant="danger"
            icon={RotateCcw}
            loading={submitting}
            disabled={!isConfirmed}
            type="submit"
            form="maqro-reset-form"
          >
            Reset Papan Maqro
          </Button>
        </>
      }
    >
      <form id="maqro-reset-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              {openedCount} dari {totalSlots} kartu Maqro yang terbuka akan ditutup kembali.
            </p>
            <p>
              Daftar <strong>Nama Kitab, Dari Fasal, dan Sampai Fasal tetap tersimpan</strong> dan
              tidak dihapus. Perubahan tercatat pada Laporan & Log Audit.
            </p>
          </div>
        </div>

        <TextAreaInput
          label="Alasan Reset Papan Maqro"
          name="reason"
          required
          rows={2}
          placeholder="Contoh: Gladi bersih selesai, membuka sesi babak final..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />

        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <input
            type="checkbox"
            checked={clearSelections}
            onChange={(e) => setClearSelections(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
          />
          <span>
            Hapus juga tabel Riwayat Pilihan Maqro kategori ini (Log Audit tetap tersimpan).
          </span>
        </label>

        <TextInput
          label='Ketik "RESET" untuk mengonfirmasi'
          name="confirmReset"
          required
          placeholder="RESET"
          value={confirmWord}
          onChange={(e) => setConfirmWord(e.target.value)}
        />
      </form>
    </Modal>
  );
}
