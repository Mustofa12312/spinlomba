import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  FileBarChart2,
  FileSpreadsheet,
  History,
  Info,
  Printer,
  Search,
} from 'lucide-react';
import toast from 'react-hot-toast';
import db from '../database/db.js';
import { useCategories } from '../hooks/useCategories.js';
import { useParticipants } from '../hooks/useParticipants.js';
import { exportExcelReport } from '../services/excelService.js';
import {
  AUDIT_ACTION_LABELS,
  DEFAULT_EXPORT_FILENAME,
} from '../utils/constants.js';
import { formatDateTime } from '../utils/date.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';

export default function Reports() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings, setActiveCategoryLabel } = useOutletContext();
  const { categories } = useCategories();
  const { participants } = useParticipants();

  const rawDrawResults = useLiveQuery(() => db.drawResults.toArray(), []) || [];
  const auditLogs =
    useLiveQuery(() => db.auditLogs.orderBy('createdAt').reverse().toArray(), []) || [];

  const [tab, setTab] = useState(() =>
    searchParams.get('tab') === 'audit' ? 'AUDIT' : 'EXPORTS'
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState('ALL');
  const [auditActionFilter, setAuditActionFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [expandedAuditId, setExpandedAuditId] = useState(null);

  useEffect(() => {
    setActiveCategoryLabel('');
  }, [setActiveCategoryLabel]);

  useEffect(() => {
    if (searchParams.get('tab') === 'audit') {
      setTab('AUDIT');
    }
  }, [searchParams]);

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (auditActionFilter !== 'ALL' && log.action !== auditActionFilter) return false;
      if (q) {
        const hay = `${log.description} ${log.action} ${log.entityType} ${log.entityId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, auditActionFilter, auditSearch]);

  const runExport = (mode, fileName, categoryId = 'ALL') => {
    try {
      const res = exportExcelReport({
        mode,
        categoryId,
        categories,
        participants,
        drawResults: rawDrawResults,
        dateFormat: settings.dateFormat,
        fileName,
      });
      toast.success(`File "${res.fileName}" berhasil diunduh.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal mengekspor Excel.');
    }
  };

  const selectedCatObj = categories.find((c) => c.id === selectedCategoryId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Laporan & Audit Log</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ekspor dokumen Excel resmi panitia, cetak rekapitulasi, dan telusuri jejak audit
            sistem lokal.
          </p>
        </div>

        <Button
          variant="secondary"
          icon={Printer}
          onClick={() => window.print()}
          disabled={categories.length === 0}
        >
          Cetak Rekapitulasi
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        <button
          type="button"
          onClick={() => {
            setTab('EXPORTS');
            setSearchParams({}, { replace: true });
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            tab === 'EXPORTS'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FileBarChart2 className="w-4 h-4" />
          Ekspor & Rekapitulasi
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('AUDIT');
            setSearchParams({ tab: 'audit' }, { replace: true });
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            tab === 'AUDIT'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <History className="w-4 h-4" />
          Log Audit Aktivitas ({auditLogs.length})
        </button>
      </div>

      {tab === 'EXPORTS' ? (
        <div className="space-y-6">
          {/* Export Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 no-print">
            <Card
              title="Workbook Lengkap Resmi Panitia"
              subtitle={`File default: ${DEFAULT_EXPORT_FILENAME}`}
            >
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Mengekspor satu file <code>.xlsx</code> berisi 3 sheet lengkap:{' '}
                <strong>Semua Peserta</strong>, <strong>Hasil Pengundian</strong> (terurut per
                kategori & nomor urut), dan <strong>Rekap Kategori</strong>.
              </p>
              <Button
                variant="primary"
                icon={FileSpreadsheet}
                onClick={() => runExport('FULL_WORKBOOK', DEFAULT_EXPORT_FILENAME)}
                disabled={categories.length === 0}
              >
                Unduh {DEFAULT_EXPORT_FILENAME}
              </Button>
            </Card>

            <Card
              title="Ekspor Terfilter & Parsial"
              subtitle="Unduh peserta, hasil per kategori, atau rekapitulasi terpisah"
            >
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="report-cat-select"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Filter Kategori (untuk ekspor per kategori)
                  </label>
                  <select
                    id="report-cat-select"
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="ALL">Semua Kategori</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outlineEmerald"
                    icon={FileSpreadsheet}
                    onClick={() =>
                      runExport(
                        selectedCategoryId === 'ALL' ? 'ALL_RESULTS' : 'RESULTS_BY_CATEGORY',
                        selectedCatObj
                          ? `Hasil_${selectedCatObj.code}_Panyeppen_Spin.xlsx`
                          : 'Hasil_Semua_Kategori_Panyeppen_Spin.xlsx',
                        selectedCategoryId
                      )
                    }
                    disabled={rawDrawResults.length === 0}
                  >
                    Export Hasil {selectedCatObj ? `(${selectedCatObj.code})` : 'Semua'}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={FileSpreadsheet}
                    onClick={() =>
                      runExport(
                        selectedCategoryId === 'ALL'
                          ? 'ALL_PARTICIPANTS'
                          : 'PARTICIPANTS_BY_CATEGORY',
                        selectedCatObj
                          ? `Peserta_${selectedCatObj.code}_Panyeppen_Spin.xlsx`
                          : 'Semua_Peserta_Panyeppen_Spin.xlsx',
                        selectedCategoryId
                      )
                    }
                    disabled={participants.length === 0}
                  >
                    Export Peserta {selectedCatObj ? `(${selectedCatObj.code})` : 'Semua'}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={FileSpreadsheet}
                    onClick={() =>
                      runExport('CATEGORY_RECAP', 'Rekap_Kategori_Panyeppen_Spin.xlsx')
                    }
                    disabled={categories.length === 0}
                  >
                    Export Rekap Kategori
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          {/* Printable Header */}
          <div className="print-only mb-4 border-b-2 border-slate-900 pb-3">
            <h2 className="text-lg font-bold uppercase">{settings.eventName}</h2>
            <p className="text-sm">
              {settings.eventSubtitle} — {settings.organizerName}
            </p>
            <p className="text-xs mt-1">
              Rekapitulasi Pengundian Per Kategori · Dicetak:{' '}
              {formatDateTime(new Date().toISOString(), settings.dateFormat)}
            </p>
          </div>

          {/* Category Recapitulation Table */}
          <Card
            title="Rekapitulasi Per Kategori"
            subtitle="Ringkasan status pengundian di setiap kelompok perlombaan"
            noPadding
          >
            {categories.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Belum ada data kategori untuk ditampilkan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">No</th>
                      <th className="px-4 py-3">Kode</th>
                      <th className="px-4 py-3">Nama Kategori</th>
                      <th className="px-4 py-3 text-center">Total Peserta</th>
                      <th className="px-4 py-3 text-center">Sudah Diundi</th>
                      <th className="px-4 py-3 text-center">Belum Diundi</th>
                      <th className="px-4 py-3 text-center">Progres</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categories.map((c, idx) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 text-xs text-slate-500">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <Badge tone="emerald">{c.code}</Badge>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                        <td className="px-4 py-3 text-center tabular-nums">
                          {c.totalParticipants}
                        </td>
                        <td className="px-4 py-3 text-center tabular-nums font-semibold text-emerald-700">
                          {c.drawnCount}
                        </td>
                        <td className="px-4 py-3 text-center tabular-nums text-amber-700">
                          {c.pendingCount}
                        </td>
                        <td className="px-4 py-3 text-center tabular-nums font-semibold">
                          {c.progressPercent}%
                        </td>
                        <td className="px-4 py-3">
                          {c.totalParticipants === 0 ? (
                            <Badge tone="slate">Kosong</Badge>
                          ) : c.isComplete ? (
                            <Badge tone="gold">Selesai</Badge>
                          ) : c.drawnCount > 0 ? (
                            <Badge tone="emerald">Berjalan</Badge>
                          ) : (
                            <Badge tone="amber">Belum Dimulai</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : (
        <div className="space-y-4 no-print">
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-start gap-2.5 text-xs text-sky-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-700" />
            <p>
              Audit log lokal membantu penelusuran operasional panitia (pembuatan kategori, impor
              peserta, pengundian, koreksi hasil, backup & restore) langsung pada perangkat ini.
            </p>
          </div>

          <Card noPadding>
            <div className="p-4 border-b border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="relative md:col-span-7">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Cari deskripsi atau ID aktivitas..."
                  className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div className="md:col-span-5">
                <select
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="ALL">Semua Jenis Tindakan</option>
                  {Object.entries(AUDIT_ACTION_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Belum ada log aktivitas yang sesuai.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                {filteredLogs.map((log) => {
                  const isExpanded = expandedAuditId === log.id;
                  return (
                    <div key={log.id} className="px-5 py-3.5 hover:bg-slate-50/70">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              tone={
                                log.action === 'DRAW_CORRECTION' ||
                                log.action === 'DRAW_RESET' ||
                                log.action === 'MAQRO_RESET' ||
                                log.action === 'CATEGORY_CASCADE_DELETE'
                                  ? 'red'
                                  : log.action === 'DRAW_SUCCESS' || log.action === 'MAQRO_OPEN'
                                    ? 'emerald'
                                    : 'slate'
                              }
                            >
                              {AUDIT_ACTION_LABELS[log.action] || log.action}
                            </Badge>
                            <span className="text-xs font-mono text-slate-400">
                              {log.entityType}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-800">{log.description}</p>
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          <div className="text-xs text-slate-500 tabular-nums">
                            {formatDateTime(log.createdAt, settings.dateFormat)}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAuditId(isExpanded ? null : log.id)
                            }
                            className="text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            {isExpanded ? 'Sembunyikan Detail' : 'Lihat Metadata'}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <pre className="mt-2.5 p-3 rounded-xl bg-slate-900 text-emerald-200 text-[11px] overflow-x-auto">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
