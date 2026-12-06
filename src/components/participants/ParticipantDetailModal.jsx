import React, { useEffect, useState } from 'react';
import Modal from '../ui/Modal.jsx';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { getEntityAuditLogs } from '../../services/auditService.js';
import { PARTICIPANT_STATUS } from '../../utils/constants.js';
import { formatDateTime } from '../../utils/date.js';

export default function ParticipantDetailModal({ isOpen, participant, onClose, dateFormat }) {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    if (!isOpen || !participant) return;
    getEntityAuditLogs(participant.id)
      .then(setLogs)
      .catch(() => setLogs([]));
  }, [isOpen, participant]);

  if (!participant) return null;

  const isDrawn = participant.status === PARTICIPANT_STATUS.DRAWN;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Detail Peserta"
      subtitle={`ID: ${participant.id}`}
      size="md"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="text-lg font-bold text-slate-900">{participant.name}</h4>
              <p className="text-sm text-slate-600">{participant.institution || '-'}</p>
            </div>
            <Badge tone={isDrawn ? 'emerald' : 'amber'}>
              {isDrawn ? `DRAWN · #${participant.sequenceNumber}` : 'PENDING'}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/80 text-xs">
            <div>
              <span className="text-slate-400 block">Kategori</span>
              <span className="font-semibold text-slate-800">
                {participant.categoryCode} — {participant.categoryName}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Nomor Registrasi</span>
              <span className="font-semibold text-slate-800">
                {participant.registrationNumber || '-'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Nomor Urut Tampil</span>
              <span className="font-semibold text-emerald-700">
                {participant.sequenceNumber ? `#${participant.sequenceNumber}` : 'Belum Diundi'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Waktu Pengundian</span>
              <span className="font-semibold text-slate-800">
                {participant.drawnAt ? formatDateTime(participant.drawnAt, dateFormat) : '-'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Terdaftar Pada</span>
              <span className="font-medium text-slate-700">
                {formatDateTime(participant.createdAt, dateFormat)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Terakhir Diperbarui</span>
              <span className="font-medium text-slate-700">
                {formatDateTime(participant.updatedAt, dateFormat)}
              </span>
            </div>
          </div>

          {participant.notes && (
            <div className="pt-2 border-t border-slate-200/80 text-xs">
              <span className="text-slate-400 block mb-0.5">Catatan</span>
              <p className="text-slate-700">{participant.notes}</p>
            </div>
          )}
        </div>

        <div>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
            Riwayat Audit Peserta
          </h5>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada riwayat audit khusus untuk entitas ini.</p>
          ) : (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <p className="font-medium text-slate-800">{log.description}</p>
                  <p className="text-slate-400 mt-0.5">
                    {formatDateTime(log.createdAt, dateFormat)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
