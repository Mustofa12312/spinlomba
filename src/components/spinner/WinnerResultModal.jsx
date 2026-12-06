import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, CheckCircle2, Disc3 } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import Badge from '../ui/Badge.jsx';
import { formatDateTime } from '../../utils/date.js';

export default function WinnerResultModal({
  isOpen,
  result,
  dateFormat,
  onClose,
  onContinueSpin,
}) {
  const navigate = useNavigate();
  if (!result) return null;

  const hasRemaining = (result.remainingPendingCount ?? 0) > 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Hasil Pengundian Tersimpan"
      subtitle="Data telah tercatat secara transaksional di database lokal"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
          {hasRemaining ? (
            <Button variant="primary" icon={Disc3} onClick={onContinueSpin}>
              Lanjut Spin Berikutnya ({result.remainingPendingCount} tersisa)
            </Button>
          ) : (
            <Button
              variant="gold"
              icon={Award}
              onClick={() => {
                onClose();
                navigate('/results');
              }}
            >
              Lihat Semua Hasil
            </Button>
          )}
        </>
      }
    >
      <div className="text-center space-y-5 py-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Sah & Tersimpan di IndexedDB
        </div>

        <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-950 text-white border-2 border-gold-400/70 shadow-elevated space-y-3">
          <div className="text-xs font-semibold uppercase tracking-widest text-gold-300">
            {result.categoryName} ({result.categoryCode})
          </div>

          <div className="inline-flex items-center justify-center px-6 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-emerald-950 font-black text-4xl shadow-gold tabular-nums">
            #{result.sequenceNumber}
          </div>

          <div>
            <h3 className="text-2xl font-extrabold tracking-tight text-white">
              {result.participantName}
            </h3>
            <p className="text-sm text-emerald-100 mt-1">{result.institution || '-'}</p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs text-emerald-200">
            {result.registrationNumber && (
              <Badge tone="gold">No. Reg: {result.registrationNumber}</Badge>
            )}
            <span>Waktu: {formatDateTime(result.drawnAt, dateFormat)}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
