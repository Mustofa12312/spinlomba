import React from 'react';
import Modal from '../ui/Modal.jsx';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { formatDateTime } from '../../utils/date.js';

export default function ResultDetailModal({ isOpen, result, onClose, dateFormat }) {
  if (!result) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Detail Hasil Undian #${result.sequenceNumber}`}
      subtitle={`${result.categoryCode} — ${result.categoryName}`}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-800 text-gold-300 font-black text-2xl flex items-center justify-center shrink-0 shadow-sm">
            #{result.sequenceNumber}
          </div>
          <div className="min-w-0">
            <Badge tone="emerald">AKTIF</Badge>
            <h4 className="text-lg font-bold text-slate-900 mt-1">{result.participantName}</h4>
            <p className="text-sm text-slate-600">{result.institution}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <span className="text-slate-400 block">Kategori</span>
            <span className="font-semibold text-slate-800">
              {result.categoryName} ({result.categoryCode})
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Nomor Registrasi</span>
            <span className="font-semibold text-slate-800">
              {result.registrationNumber || '-'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Waktu Pengundian</span>
            <span className="font-semibold text-slate-800">
              {formatDateTime(result.drawnAt, dateFormat)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Operator Lokal</span>
            <span className="font-semibold text-slate-800">{result.drawnBy || '-'}</span>
          </div>
        </div>

        <div>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Riwayat Koreksi Terkait
          </h5>
          {!result.correctionHistory || result.correctionHistory.length === 0 ? (
            <p className="text-xs text-slate-400">Belum pernah mengalami koreksi.</p>
          ) : (
            <div className="space-y-2">
              {result.correctionHistory.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="amber">{h.status}</Badge>
                    <span className="text-slate-500">{formatDateTime(h.correctedAt, dateFormat)}</span>
                  </div>
                  <p className="font-medium text-slate-800">{h.reason}</p>
                  <p className="text-slate-500">Oleh: {h.correctedBy}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
