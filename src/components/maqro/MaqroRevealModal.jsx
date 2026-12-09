import React from 'react';
import { ArrowLeft, BookOpenCheck, CheckCircle2, FileText, User } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import Badge from '../ui/Badge.jsx';
import { getArabicTextProps, resolveTextDirection } from '../../utils/arabic.js';
import { formatDateTime } from '../../utils/date.js';

export default function MaqroRevealModal({
  isOpen,
  onClose,
  revealData,
  dateFormat = 'dd/MM/yyyy HH:mm',
}) {
  if (!revealData) return null;

  const { topic, selection, category, participant, drawResult } = revealData;
  const displayParticipantName = participant?.name || selection?.participantName || null;
  const displayInstitution =
    participant?.institution || selection?.participantInstitution || null;
  const displaySeq = drawResult?.sequenceNumber || selection?.drawSequenceNumber || null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Kartu Maqro #${topic.slotNumber} Dibuka`}
      subtitle={
        category ? `${category.name} (${category.code})` : 'Ketentuan Bacaan Kitab Panggung'
      }
      size="lg"
      footer={
        <Button variant="primary" onClick={onClose}>
          Tutup & Kembali ke Papan
        </Button>
      }
    >
      <div className="space-y-5 py-1 text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Pilihan Peserta Tercatat Resmi di Database Lokal
        </div>

        <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white border-2 border-amber-400/70 shadow-elevated space-y-5 text-left">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-emerald-950 font-black text-2xl sm:text-3xl shadow-gold tabular-nums">
                #{topic.slotNumber}
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  Kitab Musabaqoh
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
                  <BookOpenCheck className="w-6 h-6 text-amber-300 shrink-0" />
                  <span
                    dir={resolveTextDirection(topic.kitabName)}
                    className={
                      getArabicTextProps(topic.kitabName, 'text-2xl sm:text-3xl leading-normal').className
                    }
                  >
                    {topic.kitabName || '(Nama Kitab Belum Diisi Admin)'}
                  </span>
                </h3>
              </div>
            </div>

            {category?.code && <Badge tone="gold">{category.code}</Badge>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
            {/* Kiri di desktop (bawah di mobile): Sampai Fasal */}
            <div className="order-3 md:order-1 p-4 rounded-2xl bg-amber-400/15 border border-amber-300/40">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200 mb-1">
                Sampai Fasal
              </p>
              <p
                dir={resolveTextDirection(topic.toFasal)}
                className={`text-base sm:text-lg font-bold text-amber-100 leading-snug whitespace-pre-wrap ${
                  getArabicTextProps(topic.toFasal, 'text-xl sm:text-2xl leading-[1.9]').className
                }`}
              >
                {topic.toFasal || '(Belum diisi admin)'}
              </p>
            </div>

            {/* Panah: menunjuk ke bawah di mobile, ke kiri (Dari -> Sampai) di desktop */}
            <div className="order-2 flex items-center justify-center px-1">
              <div className="w-9 h-9 rounded-full bg-amber-400/20 border border-amber-300/50 flex items-center justify-center text-amber-300">
                <ArrowLeft className="w-5 h-5 -rotate-90 md:rotate-0" />
              </div>
            </div>

            {/* Kanan di desktop (atas di mobile): Dari Fasal */}
            <div className="order-1 md:order-3 p-4 rounded-2xl bg-white/10 border border-emerald-300/25">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 mb-1">
                Dari Fasal
              </p>
              <p
                dir={resolveTextDirection(topic.fromFasal)}
                className={`text-base sm:text-lg font-bold text-white leading-snug whitespace-pre-wrap ${
                  getArabicTextProps(topic.fromFasal, 'text-xl sm:text-2xl leading-[1.9]').className
                }`}
              >
                {topic.fromFasal || '(Belum diisi admin)'}
              </p>
            </div>
          </div>

          {topic.notes && (
            <div className="p-3.5 rounded-xl bg-black/20 border border-white/10 flex items-start gap-2.5 text-sm text-emerald-100">
              <FileText className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span
                dir={resolveTextDirection(topic.notes)}
                className={`flex-1 whitespace-pre-wrap ${
                  getArabicTextProps(topic.notes, 'text-base leading-relaxed').className
                }`}
              >
                {topic.notes}
              </span>
            </div>
          )}

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-amber-300" />
              {displayParticipantName ? (
                <span>
                  {displaySeq ? (
                    <strong className="text-amber-300 mr-1.5">Urut #{displaySeq}</strong>
                  ) : null}
                  <strong className="text-white">{displayParticipantName}</strong>
                  {displayInstitution ? ` • ${displayInstitution}` : ''}
                </span>
              ) : (
                <span>Mode Panggung Umum</span>
              )}
            </div>
            {selection?.selectedAt && (
              <span>Waktu: {formatDateTime(selection.selectedAt, dateFormat)}</span>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
