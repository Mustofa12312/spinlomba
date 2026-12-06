import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { SelectInput, TextAreaInput } from '../ui/FormFields.jsx';
import {
  applyDrawCorrection,
  previewCorrectionImpact,
} from '../../services/drawService.js';
import {
  CORRECTION_MODES,
  CORRECTION_TYPES,
  PARTICIPANT_STATUS,
} from '../../utils/constants.js';

const REASON_PRESETS = [
  'Salah memasukkan peserta pada kategori',
  'Data peserta tidak sesuai verifikasi panitia',
  'Kesalahan administrasi yang disetujui panitia',
];

export default function CorrectionModal({
  isOpen,
  result,
  categories = [],
  participants = [],
  onClose,
  onSuccess,
}) {
  const [type, setType] = useState(CORRECTION_TYPES.CANCEL_TO_PENDING);
  const [sequenceMode, setSequenceMode] = useState(CORRECTION_MODES.REORDER_CONTIGUOUS);
  const [replacementParticipantId, setReplacementParticipantId] = useState('');
  const [targetCategoryId, setTargetCategoryId] = useState('');
  const [reason, setReason] = useState('');
  const [confirmedImpact, setConfirmedImpact] = useState(false);
  const [impactPreview, setImpactPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !result) return;
    setType(CORRECTION_TYPES.CANCEL_TO_PENDING);
    setSequenceMode(CORRECTION_MODES.REORDER_CONTIGUOUS);
    setReplacementParticipantId('');
    const otherCat = categories.find((c) => c.id !== result.categoryId)?.id || '';
    setTargetCategoryId(otherCat);
    setReason('');
    setConfirmedImpact(false);
    setErrorMsg('');
  }, [isOpen, result, categories]);

  const pendingSameCategory = useMemo(() => {
    if (!result) return [];
    return participants.filter(
      (p) =>
        p.categoryId === result.categoryId &&
        p.status === PARTICIPANT_STATUS.PENDING &&
        p.id !== result.participantId
    );
  }, [participants, result]);

  const otherCategories = useMemo(() => {
    if (!result) return [];
    return categories.filter((c) => c.id !== result.categoryId);
  }, [categories, result]);

  useEffect(() => {
    if (!isOpen || !result) return;
    previewCorrectionImpact(result.id, {
      type,
      sequenceMode,
      replacementParticipantId,
      targetCategoryId,
    })
      .then(setImpactPreview)
      .catch(() => setImpactPreview(null));
  }, [isOpen, result, type, sequenceMode, replacementParticipantId, targetCategoryId]);

  if (!result) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!confirmedImpact) {
      setErrorMsg('Centang kotak konfirmasi dampak koreksi terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await applyDrawCorrection(result.id, {
        type,
        reason,
        sequenceMode,
        replacementParticipantId,
        targetCategoryId,
      });
      toast.success('Koreksi hasil berhasil disimpan dan dicatat ke audit log.');
      onSuccess?.(outcome);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memproses koreksi hasil.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Koreksi Hasil Pengundian Terkontrol"
      subtitle={`Target: #${result.sequenceNumber} — ${result.participantName} (${result.categoryCode})`}
      size="lg"
      preventClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button
            type="submit"
            form="correction-form"
            variant="danger"
            loading={submitting}
            disabled={!confirmedImpact}
          >
            Terapkan Koreksi & Catat Audit Log
          </Button>
        </>
      }
    >
      <form id="correction-form" onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <SelectInput
          label="Jenis Tindakan Koreksi"
          name="correction-type"
          required
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setConfirmedImpact(false);
          }}
        >
          <option value={CORRECTION_TYPES.CANCEL_TO_PENDING}>
            1. Batalkan Hasil Undian (Kembalikan peserta ke status PENDING)
          </option>
          <option value={CORRECTION_TYPES.REPLACE_PARTICIPANT}>
            2. Ganti Peserta pada Nomor Urut #{result.sequenceNumber} (Substitusi PENDING)
          </option>
          <option value={CORRECTION_TYPES.MOVE_CATEGORY}>
            3. Batalkan Hasil & Pindahkan Peserta ke Kategori Lain
          </option>
        </SelectInput>

        {type === CORRECTION_TYPES.REPLACE_PARTICIPANT && (
          <SelectInput
            label="Pilih Peserta Pengganti (PENDING di Kategori Sama)"
            name="replacement-participant"
            required
            value={replacementParticipantId}
            onChange={(e) => setReplacementParticipantId(e.target.value)}
            error={
              pendingSameCategory.length === 0
                ? 'Tidak ada peserta berstatus PENDING lain pada kategori ini.'
                : ''
            }
          >
            <option value="">-- Pilih Peserta Pengganti --</option>
            {pendingSameCategory.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.institution || '-'}
              </option>
            ))}
          </SelectInput>
        )}

        {type === CORRECTION_TYPES.MOVE_CATEGORY && (
          <SelectInput
            label="Kategori Tujuan Pemindahan"
            name="target-category"
            required
            value={targetCategoryId}
            onChange={(e) => setTargetCategoryId(e.target.value)}
            error={
              otherCategories.length === 0 ? 'Belum ada kategori lain yang tersedia.' : ''
            }
          >
            <option value="">-- Pilih Kategori Tujuan --</option>
            {otherCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </SelectInput>
        )}

        {type !== CORRECTION_TYPES.REPLACE_PARTICIPANT && (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Penanganan Nomor Urut Peserta Berikutnya <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label
                className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                  sequenceMode === CORRECTION_MODES.REORDER_CONTIGUOUS
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <input
                    type="radio"
                    name="sequenceMode"
                    value={CORRECTION_MODES.REORDER_CONTIGUOUS}
                    checked={sequenceMode === CORRECTION_MODES.REORDER_CONTIGUOUS}
                    onChange={(e) => setSequenceMode(e.target.value)}
                  />
                  Rapatkan Nomor Urut
                </div>
                <p className="text-slate-500 mt-1 pl-5">
                  Nomor di atas #{result.sequenceNumber} digeser turun 1 agar tetap berurutan 1..N.
                </p>
              </label>

              <label
                className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                  sequenceMode === CORRECTION_MODES.KEEP_GAPS
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <input
                    type="radio"
                    name="sequenceMode"
                    value={CORRECTION_MODES.KEEP_GAPS}
                    checked={sequenceMode === CORRECTION_MODES.KEEP_GAPS}
                    onChange={(e) => setSequenceMode(e.target.value)}
                  />
                  Biarkan Nomor Lain Tetap
                </div>
                <p className="text-slate-500 mt-1 pl-5">
                  Nomor peserta lain yang sudah diumumkan tidak diubah (tersisa celah #{result.sequenceNumber}).
                </p>
              </label>
            </div>
          </div>
        )}

        <div>
          <TextAreaInput
            label="Alasan Koreksi (Wajib untuk Audit Log)"
            name="correction-reason"
            required
            rows={2}
            placeholder="Jelaskan alasan resmi koreksi hasil pengundian ini..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {REASON_PRESETS.map((preset) => (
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

        {/* Preview Dampak Nomor Urut */}
        <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            Pratinjau Dampak Koreksi (Perubahan Tidak Dilakukan Diam-Diam)
          </div>

          <ul className="text-xs text-amber-950 space-y-1 list-disc list-inside">
            {type === CORRECTION_TYPES.CANCEL_TO_PENDING && (
              <li>
                Hasil <strong>#{result.sequenceNumber}</strong> milik{' '}
                <strong>{result.participantName}</strong> akan dibatalkan & statusnya kembali ke{' '}
                <strong>PENDING</strong>.
              </li>
            )}
            {type === CORRECTION_TYPES.MOVE_CATEGORY && (
              <li>
                Hasil <strong>#{result.sequenceNumber}</strong> milik{' '}
                <strong>{result.participantName}</strong> dibatalkan & peserta dipindah ke kategori{' '}
                <strong>{impactPreview?.targetCategory?.name || '(belum dipilih)'}</strong> (PENDING).
              </li>
            )}
            {type === CORRECTION_TYPES.REPLACE_PARTICIPANT && (
              <li>
                Nomor Urut <strong>#{result.sequenceNumber}</strong> akan dialihkan dari{' '}
                <strong>{result.participantName}</strong> (kembali PENDING) kepada{' '}
                <strong>{impactPreview?.replacementParticipant?.name || '(belum dipilih)'}</strong>.
              </li>
            )}
            <li>
              Rekaman sebelumnya disimpan permanen di <strong>Riwayat Koreksi</strong> dan{' '}
              <strong>Audit Log</strong>.
            </li>
          </ul>

          {impactPreview && impactPreview.affectedReorders.length > 0 && (
            <div className="mt-2 pt-2 border-t border-amber-200/80">
              <p className="text-xs font-semibold text-amber-900 mb-1.5">
                Peserta berikut akan mengalami pergeseran nomor urut:
              </p>
              <div className="max-h-32 overflow-y-auto space-y-1 bg-white/80 rounded-xl p-2.5 border border-amber-200">
                {impactPreview.affectedReorders.map((item) => (
                  <div
                    key={item.drawResultId}
                    className="flex items-center justify-between text-xs text-slate-700"
                  >
                    <span className="truncate font-medium">{item.participantName}</span>
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-800 shrink-0">
                      #{item.oldSequence} <ArrowRight className="w-3 h-3" /> #{item.newSequence}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmedImpact}
            onChange={(e) => setConfirmedImpact(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
          />
          <span className="text-xs text-slate-700 leading-relaxed flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            Saya telah memeriksa dampak urutan nomor di atas dan menyetujui pencatatan koreksi ini ke
            audit log.
          </span>
        </label>
      </form>
    </Modal>
  );
}
