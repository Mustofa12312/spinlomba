import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { TextAreaInput, TextInput } from '../ui/FormFields.jsx';

const RESET_REASON_PRESETS = [
  'Gladi bersih selesai, membuka sesi resmi',
  'Salah klik nomor kartu di panggung',
  'Peserta mengulang pemilihan sesuai keputusan juri',
];

export default function MaqroResetModal({
  isOpen,
  onClose,
  category,
  topic = null,
  openedCount = 0,
  totalSlots = 0,
  onConfirmReset,
}) {
  const isSingleSlot = Boolean(topic);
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
  }, [isOpen, topic]);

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
        topicId: topic?.id || null,
        reason: reason.trim(),
        clearSelections: isSingleSlot ? false : clearSelections,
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
      title={
        isSingleSlot
          ? `Reset Kartu Maqro #${topic.slotNumber}`
          : 'Reset Pilihan Kartu Maqro'
      }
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
            {isSingleSlot ? `Reset Kartu #${topic.slotNumber}` : 'Reset Papan Maqro'}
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
              {isSingleSlot
                ? `Hanya kartu nomor #${topic.slotNumber} yang akan dibuka kuncinya agar dapat dipilih ulang.`
                : `${openedCount} dari ${totalSlots} kartu Maqro yang terbuka akan ditutup kembali.`}
            </p>
            <p>
              Daftar <strong>Nama Kitab, Dari Fasal, dan Sampai Fasal tetap tersimpan</strong> dan
              tidak dihapus. Perubahan tercatat pada Laporan & Log Audit.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {RESET_REASON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200 transition-colors text-left"
              >
                {preset}
              </button>
            ))}
          </div>

          <TextAreaInput
            label="Alasan Reset Maqro"
            name="reason"
            required
            rows={2}
            placeholder="Contoh: Gladi bersih selesai, membuka sesi babak final..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        {!isSingleSlot && (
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
        )}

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
