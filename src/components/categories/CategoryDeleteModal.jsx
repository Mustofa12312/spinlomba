import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { TextInput } from '../ui/FormFields.jsx';
import { getCategoryDependencies } from '../../services/categoryService.js';

export default function CategoryDeleteModal({ isOpen, category, onClose, onConfirmDelete }) {
  const [deps, setDeps] = useState(null);
  const [loadingDeps, setLoadingDeps] = useState(false);
  const [confirmCode, setConfirmCode] = useState('');
  const [ackCascade, setAckCascade] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !category) return;
    setConfirmCode('');
    setAckCascade(false);
    setReason('');
    setError('');
    setLoadingDeps(true);

    getCategoryDependencies(category.id)
      .then((info) => setDeps(info))
      .catch(() => setDeps({ hasDependencies: false, participantCount: 0, drawResultCount: 0 }))
      .finally(() => setLoadingDeps(false));
  }, [isOpen, category]);

  if (!category) return null;

  const hasRelations = Boolean(deps?.hasDependencies);
  const canSubmitCascade =
    !hasRelations || (ackCascade && confirmCode.trim().toUpperCase() === category.code);

  const handleConfirm = async () => {
    setError('');
    setSubmitting(true);
    try {
      await onConfirmDelete(category.id, {
        cascade: hasRelations,
        confirmCode: confirmCode.trim(),
        reason: reason.trim(),
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menghapus kategori.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Hapus Kategori: ${category.name}`}
      subtitle={`Kode: ${category.code}`}
      preventClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button
            variant="danger"
            onClick={handleConfirm}
            loading={submitting}
            disabled={loadingDeps || !canSubmitCascade}
          >
            {hasRelations ? 'Jalankan Penghapusan Berjenjang' : 'Ya, Hapus Kategori'}
          </Button>
        </>
      }
    >
      {loadingDeps ? (
        <p className="text-sm text-slate-500 py-4">Memeriksa relasi data kategori...</p>
      ) : !hasRelations ? (
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-sm text-slate-600 leading-relaxed">
            Kategori <strong>{category.name}</strong> ({category.code}) belum memiliki peserta
            maupun hasil pengundian dan aman untuk dihapus.
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
              Kategori Sedang Digunakan — Tidak Dapat Dihapus Langsung
            </div>
            <p className="text-xs leading-relaxed">
              Kategori ini terhubung dengan data berikut:
            </p>
            <ul className="text-xs list-disc list-inside space-y-0.5 font-medium">
              <li>{deps.participantCount} total peserta ({deps.pendingCount} PENDING, {deps.drawnCount} DRAWN)</li>
              <li>{deps.drawResultCount} hasil pengundian aktif</li>
            </ul>
            <p className="text-xs text-red-800 pt-1">
              Saran: Pindahkan atau hapus peserta terlebih dahulu pada menu Peserta, atau lanjutkan
              prosedur penghapusan berjenjang di bawah ini (seluruh pembatalan akan dicatat ke
              Riwayat & Audit Log).
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={ackCascade}
              onChange={(e) => setAckCascade(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-red-600 focus:ring-red-500"
            />
            <span className="text-xs text-slate-700 leading-relaxed">
              Saya memahami bahwa penghapusan berjenjang akan menghapus{' '}
              <strong>{deps.participantCount} peserta</strong> dan membatalkan{' '}
              <strong>{deps.drawResultCount} hasil undian</strong> pada kategori{' '}
              <strong>{category.code}</strong>.
            </span>
          </label>

          <TextInput
            label={`Ketik kode kategori "${category.code}" untuk konfirmasi`}
            name="confirmCode"
            placeholder={category.code}
            value={confirmCode}
            onChange={(e) => setConfirmCode(e.target.value.toUpperCase())}
          />

          <TextInput
            label="Alasan Penghapusan (Opsional)"
            name="reason"
            placeholder="Contoh: Kategori dibatalkan oleh panitia"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      )}
    </Modal>
  );
}
