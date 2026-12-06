import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Search } from 'lucide-react';
import Card from '../ui/Card.jsx';
import Badge from '../ui/Badge.jsx';

export default function CandidateListPanel({
  categoryId = '',
  pendingParticipants = [],
  drawnParticipants = [],
}) {
  const [tab, setTab] = useState('PENDING'); // 'PENDING' | 'DRAWN'
  const [search, setSearch] = useState('');
  const prevCatRef = useRef(categoryId);
  const prevPendingCountRef = useRef(pendingParticipants.length);

  // Otomatis tampilkan tab "Sudah Diundi" ketika kategori selesai diundi (0 pending),
  // dan kembalikan ke "Belum Diundi" saat berganti kategori yang masih memiliki kandidat.
  useEffect(() => {
    const categoryChanged = prevCatRef.current !== categoryId;
    const becameCompleted =
      prevPendingCountRef.current > 0 && pendingParticipants.length === 0;

    if (categoryChanged) {
      setTab(
        pendingParticipants.length === 0 && drawnParticipants.length > 0
          ? 'DRAWN'
          : 'PENDING'
      );
      setSearch('');
    } else if (becameCompleted && drawnParticipants.length > 0) {
      setTab('DRAWN');
    } else if (
      pendingParticipants.length === 0 &&
      drawnParticipants.length > 0 &&
      prevPendingCountRef.current === 0 &&
      tab === 'PENDING' &&
      !search
    ) {
      setTab('DRAWN');
    }

    prevCatRef.current = categoryId;
    prevPendingCountRef.current = pendingParticipants.length;
  }, [categoryId, pendingParticipants.length, drawnParticipants.length, tab, search]);

  const filteredPending = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pendingParticipants;
    return pendingParticipants.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.institution || '').toLowerCase().includes(q) ||
        (p.registrationNumber || '').toLowerCase().includes(q)
    );
  }, [pendingParticipants, search]);

  const filteredDrawn = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return drawnParticipants;
    return drawnParticipants.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.institution || '').toLowerCase().includes(q) ||
        String(p.sequenceNumber).includes(q)
    );
  }, [drawnParticipants, search]);

  return (
    <Card
      title="Daftar Peserta Kategori"
      subtitle="Hanya peserta berstatus PENDING yang masuk ke roda pengundian"
      noPadding
      className="flex flex-col h-full"
    >
      <div className="px-4 pt-3 pb-3 border-b border-slate-100 space-y-3">
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('PENDING')}
            className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              tab === 'PENDING'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Belum Diundi ({pendingParticipants.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('DRAWN')}
            className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              tab === 'DRAWN'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Sudah Diundi ({drawnParticipants.length})
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama / lembaga..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="flex-1 max-h-[460px] overflow-y-auto divide-y divide-slate-100">
        {tab === 'PENDING' ? (
          filteredPending.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              {pendingParticipants.length === 0
                ? 'Semua peserta pada kategori ini sudah memperoleh nomor urut.'
                : 'Tidak ada kandidat yang cocok dengan pencarian.'}
            </div>
          ) : (
            filteredPending.map((p, idx) => (
              <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {idx + 1}. {p.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {p.institution || '-'}
                    {p.registrationNumber ? ` · ${p.registrationNumber}` : ''}
                  </p>
                </div>
                <Badge tone="amber">PENDING</Badge>
              </div>
            ))
          )
        ) : filteredDrawn.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            {drawnParticipants.length === 0
              ? 'Belum ada peserta yang diundi pada kategori ini.'
              : 'Tidak ada hasil yang cocok dengan pencarian.'}
          </div>
        ) : (
          filteredDrawn.map((p) => (
            <div key={p.id} className="px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-800 text-gold-300 font-extrabold text-xs flex items-center justify-center shrink-0">
                #{p.sequenceNumber}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                <p className="text-xs text-slate-500 truncate">{p.institution || '-'}</p>
              </div>
              <Badge tone="emerald">DRAWN</Badge>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
