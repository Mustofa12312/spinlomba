import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FolderPlus,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useCategories } from '../hooks/useCategories.js';
import { useParticipants } from '../hooks/useParticipants.js';
import {
  bulkDeletePendingParticipants,
  createParticipant,
  deleteParticipant,
  updateParticipant,
} from '../services/participantService.js';
import { exportExcelReport } from '../services/excelService.js';
import { PARTICIPANT_STATUS } from '../utils/constants.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import ParticipantFormModal from '../components/participants/ParticipantFormModal.jsx';
import ParticipantDetailModal from '../components/participants/ParticipantDetailModal.jsx';
import ExcelImportModal from '../components/participants/ExcelImportModal.jsx';

const PAGE_SIZE = 25;

export default function Participants() {
  const navigate = useNavigate();
  const { settings, setActiveCategoryLabel } = useOutletContext();
  const { categories } = useCategories();
  const { participants, loading } = useParticipants();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState(null);
  const [detailParticipant, setDetailParticipant] = useState(null);
  const [deletingParticipant, setDeletingParticipant] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    setActiveCategoryLabel('');
  }, [setActiveCategoryLabel]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.registrationNumber || ''} ${p.institution || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [participants, search, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, statusFilter]);

  // Bersihkan pilihan yang sudah tidak ada atau sudah berubah status ke DRAWN
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.length === 0) return prev;
      const pendingSet = new Set(
        participants
          .filter((p) => p.status === PARTICIPANT_STATUS.PENDING)
          .map((p) => p.id)
      );
      const next = prev.filter((id) => pendingSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [participants]);

  const pagePendingIds = useMemo(
    () =>
      paginated
        .filter((p) => p.status === PARTICIPANT_STATUS.PENDING)
        .map((p) => p.id),
    [paginated]
  );

  const allPagePendingSelected =
    pagePendingIds.length > 0 &&
    pagePendingIds.every((id) => selectedIds.includes(id));

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllOnPage = () => {
    if (allPagePendingSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pagePendingIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pagePendingIds])));
    }
  };

  const handleBulkDeleteConfirm = async () => {
    setBulkDeleting(true);
    try {
      const res = await bulkDeletePendingParticipants(selectedIds);
      toast.success(`${res.deletedCount} peserta PENDING berhasil dihapus.`);
      setSelectedIds([]);
      setBulkDeleteOpen(false);
    } catch (err) {
      toast.error(err?.message || 'Gagal menghapus peserta terpilih.');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleSaveParticipant = async (data, editId) => {
    if (editId) {
      await updateParticipant(editId, data);
      toast.success(`Data peserta "${data.name}" berhasil diperbarui.`);
    } else {
      await createParticipant(data);
      toast.success(`Peserta "${data.name}" berhasil ditambahkan.`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingParticipant) return;
    setDeleteLoading(true);
    try {
      await deleteParticipant(deletingParticipant.id);
      toast.success(`Peserta "${deletingParticipant.name}" berhasil dihapus.`);
      setDeletingParticipant(null);
    } catch (err) {
      toast.error(err?.message || 'Gagal menghapus peserta.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleExportParticipants = () => {
    try {
      const cat = categories.find((c) => c.id === categoryFilter);
      const fileName = cat
        ? `Peserta_${cat.code}_Panyeppen_Spin.xlsx`
        : 'Semua_Peserta_Panyeppen_Spin.xlsx';
      exportExcelReport({
        mode: categoryFilter === 'ALL' ? 'ALL_PARTICIPANTS' : 'PARTICIPANTS_BY_CATEGORY',
        categoryId: categoryFilter,
        categories,
        participants,
        drawResults: [],
        dateFormat: settings.dateFormat,
        fileName,
      });
      toast.success(`File "${fileName}" berhasil diekspor.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal mengekspor data peserta.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Peserta</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tambah, ubah, cari, filter, atau impor peserta dari file Excel (.xlsx) per kategori
            lomba.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            icon={Download}
            onClick={handleExportParticipants}
            disabled={participants.length === 0}
          >
            Export Peserta
          </Button>
          <Button
            variant="outlineEmerald"
            icon={FileSpreadsheet}
            onClick={() => setImportOpen(true)}
            disabled={categories.length === 0}
          >
            Import Excel
          </Button>
          <Button
            icon={Plus}
            disabled={categories.length === 0}
            onClick={() => {
              setEditingParticipant(null);
              setFormOpen(true);
            }}
          >
            Tambah Peserta
          </Button>
        </div>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={FolderPlus}
          title="Belum ada kategori lomba"
          description="Buat minimal satu kategori lomba terlebih dahulu sebelum menambahkan atau mengimpor peserta."
          action={
            <Button icon={FolderPlus} onClick={() => navigate('/categories')}>
              Buka Manajemen Kategori
            </Button>
          }
        />
      ) : (
        <Card noPadding>
          {/* Quick Status Chips */}
          {participants.length > 0 && (
            <div className="px-4 pt-3.5 pb-1 flex flex-wrap items-center gap-2 text-xs">
              {[
                { id: 'ALL', label: `Semua (${participants.length})` },
                {
                  id: PARTICIPANT_STATUS.PENDING,
                  label: `Belum Diundi (${participants.filter((p) => p.status === PARTICIPANT_STATUS.PENDING).length})`,
                },
                {
                  id: PARTICIPANT_STATUS.DRAWN,
                  label: `Sudah Diundi (${participants.filter((p) => p.status === PARTICIPANT_STATUS.DRAWN).length})`,
                },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStatusFilter(chip.id)}
                  className={`px-3 py-1 rounded-full font-semibold border transition-colors ${
                    statusFilter === chip.id
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {/* Filter Bar */}
          <div className="p-4 border-b border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="relative md:col-span-5">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, nomor registrasi, atau lembaga..."
                className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter berdasarkan kategori"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
              >
                <option value="ALL">Semua Kategori ({categories.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name} ({c.totalParticipants})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter berdasarkan status"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
              >
                <option value="ALL">Semua Status</option>
                <option value={PARTICIPANT_STATUS.PENDING}>PENDING (Belum Diundi)</option>
                <option value={PARTICIPANT_STATUS.DRAWN}>DRAWN (Sudah Diundi)</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Memuat daftar peserta...</div>
          ) : participants.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title="Belum ada peserta terdaftar"
                description="Tambahkan peserta secara manual atau impor daftar peserta sekaligus menggunakan file Excel (.xlsx)."
                action={
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <Button
                      variant="outlineEmerald"
                      icon={FileSpreadsheet}
                      onClick={() => setImportOpen(true)}
                    >
                      Import Excel
                    </Button>
                    <Button
                      icon={Plus}
                      onClick={() => {
                        setEditingParticipant(null);
                        setFormOpen(true);
                      }}
                    >
                      Tambah Manual
                    </Button>
                  </div>
                }
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-500">
                Tidak ada peserta yang sesuai dengan filter atau pencarian.
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('ALL');
                  setStatusFilter('ALL');
                }}
              >
                Reset Filter
              </Button>
            </div>
          ) : (
            <>
              {selectedIds.length > 0 && (
                <div className="px-4 py-2.5 bg-red-50/80 border-b border-red-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-semibold text-red-900">
                    {selectedIds.length} peserta berstatus PENDING dipilih
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => setSelectedIds([])}
                    >
                      Batal Pilih
                    </Button>
                    <Button
                      size="xs"
                      variant="danger"
                      icon={Trash2}
                      onClick={() => setBulkDeleteOpen(true)}
                    >
                      Hapus Terpilih ({selectedIds.length})
                    </Button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-3.5 w-10">
                        <input
                          type="checkbox"
                          aria-label="Pilih semua peserta PENDING di halaman ini"
                          checked={allPagePendingSelected}
                          disabled={pagePendingIds.length === 0}
                          onChange={toggleSelectAllOnPage}
                          className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 disabled:opacity-40"
                        />
                      </th>
                      <th className="px-4 py-3.5 w-12">No</th>
                      <th className="px-4 py-3.5">No. Reg</th>
                      <th className="px-4 py-3.5">Nama Peserta</th>
                      <th className="px-4 py-3.5">Asal Lembaga</th>
                      <th className="px-4 py-3.5">Kategori</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginated.map((p, index) => {
                      const rowNum = (safePage - 1) * PAGE_SIZE + index + 1;
                      const isDrawn = p.status === PARTICIPANT_STATUS.DRAWN;
                      const isSelected = selectedIds.includes(p.id);
                      return (
                        <tr
                          key={p.id}
                          className={`hover:bg-slate-50/70 transition-colors ${
                            isSelected ? 'bg-emerald-50/40' : ''
                          }`}
                        >
                          <td className="px-3 py-3.5">
                            <input
                              type="checkbox"
                              aria-label={`Pilih ${p.name}`}
                              checked={isSelected}
                              disabled={isDrawn}
                              title={
                                isDrawn
                                  ? 'Peserta sudah diundi dan tidak bisa dihapus massal'
                                  : `Pilih ${p.name}`
                              }
                              onChange={() => toggleSelectOne(p.id)}
                              className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 disabled:opacity-35 disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-400 tabular-nums">
                            {rowNum}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                            {p.registrationNumber || '-'}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-900">{p.name}</td>
                          <td className="px-4 py-3.5 text-slate-600">{p.institution || '-'}</td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5">
                              <Badge tone="slate">{p.categoryCode}</Badge>
                              <span className="text-xs text-slate-600 truncate max-w-[160px]">
                                {p.categoryName}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            {isDrawn ? (
                              <Badge tone="emerald">DRAWN · #{p.sequenceNumber}</Badge>
                            ) : (
                              <Badge tone="amber">PENDING</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="xs"
                                variant="ghost"
                                icon={Eye}
                                onClick={() => setDetailParticipant(p)}
                                aria-label={`Detail ${p.name}`}
                              >
                                Detail
                              </Button>
                              <Button
                                size="xs"
                                variant="ghost"
                                icon={Edit3}
                                onClick={() => {
                                  setEditingParticipant(p);
                                  setFormOpen(true);
                                }}
                                aria-label={`Ubah ${p.name}`}
                              >
                                Ubah
                              </Button>
                              <Button
                                size="xs"
                                variant="ghost"
                                className={
                                  isDrawn
                                    ? 'text-slate-400 hover:bg-slate-100'
                                    : 'text-red-600 hover:bg-red-50 hover:text-red-700'
                                }
                                icon={Trash2}
                                onClick={() => {
                                  if (isDrawn) {
                                    toast.error(
                                      `Peserta "${p.name}" sudah memperoleh Nomor Urut #${p.sequenceNumber}. Batalkan hasil terlebih dahulu di halaman Hasil Pengundian.`
                                    );
                                    return;
                                  }
                                  setDeletingParticipant(p);
                                }}
                                aria-label={`Hapus ${p.name}`}
                              >
                                Hapus
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                <span>
                  Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} peserta
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="xs"
                      variant="secondary"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Sebelumnya
                    </Button>
                    <span className="px-2 font-semibold text-slate-700">
                      Halaman {safePage} / {totalPages}
                    </span>
                    <Button
                      size="xs"
                      variant="secondary"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Berikutnya
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </Card>
      )}

      <ParticipantFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveParticipant}
        categories={categories}
        initialData={editingParticipant}
        requireInstitution={settings.requireInstitution}
        defaultCategoryId={categoryFilter !== 'ALL' ? categoryFilter : ''}
      />

      <ParticipantDetailModal
        isOpen={Boolean(detailParticipant)}
        participant={detailParticipant}
        onClose={() => setDetailParticipant(null)}
        dateFormat={settings.dateFormat}
      />

      <ExcelImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        categories={categories}
        existingParticipants={participants}
        requireInstitution={settings.requireInstitution}
        uniqueRegistrationGlobal={Boolean(settings.uniqueRegistrationGlobal)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingParticipant)}
        onClose={() => setDeletingParticipant(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Hapus Peserta"
        confirmLabel="Ya, Hapus Peserta"
        message={
          <>
            Apakah Anda yakin ingin menghapus peserta{' '}
            <strong>{deletingParticipant?.name}</strong> dari kategori{' '}
            <strong>{deletingParticipant?.categoryName}</strong>?
          </>
        }
      />

      <ConfirmDialog
        isOpen={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={handleBulkDeleteConfirm}
        loading={bulkDeleting}
        title="Hapus Massal Peserta PENDING"
        confirmLabel={`Ya, Hapus ${selectedIds.length} Peserta`}
        message={
          <>
            Anda akan menghapus <strong>{selectedIds.length} peserta</strong> berstatus{' '}
            <strong>PENDING</strong> yang dipilih. Tindakan ini dicatat ke audit log dan tidak dapat
            dibatalkan.
          </>
        }
      />
    </div>
  );
}
