import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  Disc3,
  Eye,
  FileSpreadsheet,
  History,
  Printer,
  RotateCcw,
  Search,
  Wrench,
} from 'lucide-react';
import toast from 'react-hot-toast';
import db from '../database/db.js';
import { useCategories } from '../hooks/useCategories.js';
import { useParticipants } from '../hooks/useParticipants.js';
import {
  getDrawHistory,
  getDrawResultsWithDetails,
} from '../services/drawService.js';
import { exportExcelReport } from '../services/excelService.js';
import { DEFAULT_EXPORT_FILENAME } from '../utils/constants.js';
import { formatDateTime } from '../utils/date.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ResultDetailModal from '../components/results/ResultDetailModal.jsx';
import CorrectionModal from '../components/results/CorrectionModal.jsx';
import ResetResultsModal from '../components/results/ResetResultsModal.jsx';

export default function DrawResults() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { settings, setActiveCategoryLabel } = useOutletContext();
  const { categories } = useCategories();
  const { participants } = useParticipants();

  const [activeTab, setActiveTab] = useState('ACTIVE'); // 'ACTIVE' | 'HISTORY'
  const [categoryFilter, setCategoryFilter] = useState(() => searchParams.get('category') || 'ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('SEQ_ASC'); // 'SEQ_ASC' | 'SEQ_DESC' | 'TIME_DESC'

  const [detailResult, setDetailResult] = useState(null);
  const [correctingResult, setCorrectingResult] = useState(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const resultsQuery = useLiveQuery(() => getDrawResultsWithDetails('ALL'), []);
  const loadingResults = resultsQuery === undefined;
  const results = resultsQuery || [];
  const rawResults = useLiveQuery(() => db.drawResults.toArray(), []) || [];
  const historyRows = useLiveQuery(() => getDrawHistory('ALL'), []) || [];

  useEffect(() => {
    const qCat = searchParams.get('category');
    if (qCat && categories.some((c) => c.id === qCat)) {
      setCategoryFilter(qCat);
    }
  }, [searchParams, categories]);

  useEffect(() => {
    const selectedCat = categories.find((c) => c.id === categoryFilter);
    setActiveCategoryLabel(
      selectedCat ? `${selectedCat.code} — ${selectedCat.name}` : ''
    );
    return () => setActiveCategoryLabel('');
  }, [categoryFilter, categories, setActiveCategoryLabel]);

  const filteredResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = results.filter((r) => {
      if (categoryFilter !== 'ALL' && r.categoryId !== categoryFilter) return false;
      if (q) {
        const hay =
          `${r.participantName} ${r.institution} ${r.registrationNumber || ''} ${r.sequenceNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'TIME_DESC') {
        return new Date(b.drawnAt) - new Date(a.drawnAt);
      }
      if (categoryFilter === 'ALL') {
        const catCmp = a.categoryName.localeCompare(b.categoryName, 'id');
        if (catCmp !== 0) return catCmp;
      }
      return sortBy === 'SEQ_DESC'
        ? b.sequenceNumber - a.sequenceNumber
        : a.sequenceNumber - b.sequenceNumber;
    });
  }, [results, search, categoryFilter, sortBy]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return historyRows.filter((h) => {
      if (categoryFilter !== 'ALL' && h.categoryId !== categoryFilter) return false;
      if (q) {
        const hay = `${h.participantName} ${h.reason} ${h.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [historyRows, categoryFilter, search]);

  const handleExportExcel = () => {
    try {
      const cat = categories.find((c) => c.id === categoryFilter);
      const fileName = cat
        ? `Hasil_Pengundian_${cat.code}_Panyeppen_Spin.xlsx`
        : DEFAULT_EXPORT_FILENAME;
      const mode = cat ? 'RESULTS_BY_CATEGORY' : 'FULL_WORKBOOK';

      const res = exportExcelReport({
        mode,
        categoryId: categoryFilter,
        categories,
        participants,
        drawResults: rawResults,
        dateFormat: settings.dateFormat,
        fileName,
      });
      toast.success(`File "${res.fileName}" berhasil diekspor.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal mengekspor hasil ke Excel.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Hasil Pengundian</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daftar nomor urut peserta aktif per kategori beserta prosedur koreksi dan riwayat
            audit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            icon={Printer}
            onClick={() => window.print()}
            disabled={filteredResults.length === 0}
          >
            Cetak Hasil
          </Button>
          <Button
            variant="outlineEmerald"
            icon={FileSpreadsheet}
            onClick={handleExportExcel}
            disabled={results.length === 0}
          >
            Export Excel
          </Button>
          <Button
            variant="danger"
            icon={RotateCcw}
            onClick={() => setResetModalOpen(true)}
            disabled={results.length === 0}
          >
            Reset Hasil
          </Button>
          <Button icon={Disc3} onClick={() => navigate('/spinner')}>
            Halaman Spinner
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        <button
          type="button"
          onClick={() => setActiveTab('ACTIVE')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'ACTIVE'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Award className="w-4 h-4" />
          Hasil Aktif ({results.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('HISTORY')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'HISTORY'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <History className="w-4 h-4" />
          Riwayat Koreksi & Pembatalan ({historyRows.length})
        </button>
      </div>

      {/* Print Header */}
      <div className="print-only mb-4 border-b-2 border-slate-900 pb-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold uppercase">{settings.eventName}</h2>
            <p className="text-sm">{settings.eventSubtitle} — {settings.organizerName}</p>
            <p className="text-xs mt-1">
              Daftar Resmi Nomor Urut Tampil Peserta{' '}
              {categoryFilter !== 'ALL'
                ? `(${categories.find((c) => c.id === categoryFilter)?.name || ''})`
                : '(Semua Kategori)'}
            </p>
          </div>
          <div className="text-right text-xs">
            <p>Dicetak: {formatDateTime(new Date().toISOString(), settings.dateFormat)}</p>
            <p>Total Hasil: {filteredResults.length} peserta</p>
          </div>
        </div>
      </div>

      <Card noPadding>
        {/* Filter Toolbar */}
        <div className="p-4 border-b border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3 no-print">
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama peserta, lembaga, atau nomor urut..."
              className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter kategori hasil"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          {activeTab === 'ACTIVE' && (
            <div className="md:col-span-3">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Urutkan hasil"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
              >
                <option value="SEQ_ASC">Nomor Urut (1 → N)</option>
                <option value="SEQ_DESC">Nomor Urut (N → 1)</option>
                <option value="TIME_DESC">Waktu Pengundian Terbaru</option>
              </select>
            </div>
          )}
        </div>

        {activeTab === 'ACTIVE' ? (
          loadingResults ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Memuat hasil pengundian...
            </div>
          ) : results.length === 0 ? (
            <div className="p-6 no-print">
              <EmptyState
                icon={Award}
                title="Belum Ada Hasil Pengundian"
                description="Jalankan pengundian pada halaman Spinner untuk menetapkan nomor urut tampil peserta."
                action={
                  <Button icon={Disc3} onClick={() => navigate('/spinner')}>
                    Mulai Pengundian di Spinner
                  </Button>
                }
              />
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="p-10 text-center space-y-3 no-print">
              <p className="text-sm text-slate-500">
                Tidak ada hasil pengundian yang sesuai dengan filter.
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('ALL');
                }}
              >
                Reset Filter
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Nomor Urut</th>
                    <th className="px-4 py-3.5">Nama Peserta</th>
                    <th className="px-4 py-3.5">Asal Lembaga</th>
                    <th className="px-4 py-3.5">Kategori</th>
                    <th className="px-4 py-3.5">Waktu Pengundian</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right no-print">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredResults.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center justify-center min-w-[44px] px-2.5 py-1 rounded-xl bg-emerald-800 text-gold-300 font-extrabold text-sm tabular-nums">
                          #{r.sequenceNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{r.participantName}</div>
                        {r.registrationNumber && (
                          <div className="text-xs font-mono text-slate-400">
                            {r.registrationNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{r.institution}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <Badge tone="slate">{r.categoryCode}</Badge>
                          <span className="text-xs text-slate-600 truncate max-w-[180px]">
                            {r.categoryName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {formatDateTime(r.drawnAt, settings.dateFormat)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge tone="emerald">AKTIF</Badge>
                          {r.correctionHistory?.length > 0 && (
                            <Badge tone="amber">Terkoreksi</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 no-print">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="xs"
                            variant="ghost"
                            icon={Eye}
                            onClick={() => setDetailResult(r)}
                          >
                            Detail
                          </Button>
                          <Button
                            size="xs"
                            variant="secondary"
                            icon={Wrench}
                            onClick={() => setCorrectingResult(r)}
                          >
                            Koreksi
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredHistory.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={History}
              title="Belum Ada Riwayat Koreksi"
              description="Setiap pembatalan, penggantian peserta, atau pergeseran nomor urut yang dilakukan melalui fitur Koreksi akan tercatat permanen di sini."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Waktu Koreksi</th>
                  <th className="px-4 py-3.5">Jenis</th>
                  <th className="px-4 py-3.5">Nomor & Peserta</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Alasan Koreksi</th>
                  <th className="px-4 py-3.5">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                      {formatDateTime(h.correctedAt, settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={
                          h.status === 'CANCELLED'
                            ? 'red'
                            : h.status === 'RENUMBERED'
                              ? 'amber'
                              : 'blue'
                        }
                      >
                        {h.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-bold text-slate-800">#{h.sequenceNumber}</span> —{' '}
                      <span className="font-medium text-slate-900">{h.participantName}</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{h.categoryName}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 max-w-md">{h.reason}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{h.correctedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Print Signature Footer */}
      <div className="print-only mt-10 pt-6 grid grid-cols-2 gap-8 text-xs">
        <div />
        <div className="text-center">
          <p>{settings.organizerName}</p>
          <p className="mt-16 font-semibold underline">{settings.operatorName}</p>
          <p className="text-slate-500">Panitia / Operator Pengundian</p>
        </div>
      </div>

      <ResultDetailModal
        isOpen={Boolean(detailResult)}
        result={detailResult}
        onClose={() => setDetailResult(null)}
        dateFormat={settings.dateFormat}
      />

      <CorrectionModal
        isOpen={Boolean(correctingResult)}
        result={correctingResult}
        categories={categories}
        participants={participants}
        onClose={() => setCorrectingResult(null)}
      />

      <ResetResultsModal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        categories={categories}
        results={results}
        defaultCategoryId={categoryFilter}
      />
    </div>
  );
}
