import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Disc3, Edit3, FolderKanban, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCategories } from '../hooks/useCategories.js';
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from '../services/categoryService.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import CategoryFormModal from '../components/categories/CategoryFormModal.jsx';
import CategoryDeleteModal from '../components/categories/CategoryDeleteModal.jsx';

export default function Categories() {
  const navigate = useNavigate();
  const { setActiveCategoryLabel } = useOutletContext();
  const { categories, loading } = useCategories();

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(null);

  useEffect(() => {
    setActiveCategoryLabel('');
  }, [setActiveCategoryLabel]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q)
    );
  }, [categories, search]);

  const handleSaveCategory = async (data, editId) => {
    if (editId) {
      await updateCategory(editId, data);
      toast.success(`Kategori "${data.name}" berhasil diperbarui.`);
    } else {
      await createCategory(data);
      toast.success(`Kategori "${data.name}" (${data.code}) berhasil ditambahkan.`);
    }
  };

  const handleDeleteCategory = async (id, options) => {
    const res = await deleteCategory(id, options);
    if (res.cascade) {
      toast.success(
        `Kategori dihapus berjenjang (${res.deletedParticipantsCount} peserta, ${res.cancelledDrawResultsCount} hasil dibatalkan).`
      );
    } else {
      toast.success('Kategori berhasil dihapus.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Kategori</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola kelompok lomba Musabaqoh Qiroatul Kitab. Setiap kategori memiliki urutan
            pengundian mandiri mulai dari #1.
          </p>
        </div>

        <Button
          icon={Plus}
          onClick={() => {
            setEditingCategory(null);
            setFormOpen(true);
          }}
        >
          Tambah Kategori
        </Button>
      </div>

      <Card noPadding>
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau nama kategori..."
              className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-600"
            />
          </div>
          <span className="text-xs font-medium text-slate-500">
            Menampilkan {filtered.length} dari {categories.length} kategori
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat data kategori...</div>
        ) : categories.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FolderKanban}
              title="Belum ada kategori lomba"
              description="Tambahkan kategori lomba terlebih dahulu agar panitia dapat memasukkan peserta dan menjalankan pengundian Spinner."
              action={
                <Button
                  icon={Plus}
                  onClick={() => {
                    setEditingCategory(null);
                    setFormOpen(true);
                  }}
                >
                  Tambah Kategori Pertama
                </Button>
              }
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada kategori yang cocok dengan kata kunci "{search}".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Kode</th>
                  <th className="px-5 py-3.5">Nama & Deskripsi</th>
                  <th className="px-5 py-3.5 text-center">Total Peserta</th>
                  <th className="px-5 py-3.5 text-center">Pending</th>
                  <th className="px-5 py-3.5 text-center">Sudah Diundi</th>
                  <th className="px-5 py-3.5 w-44">Progres</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 align-top">
                      <Badge tone="emerald">{cat.code}</Badge>
                    </td>
                    <td className="px-5 py-4 align-top">
                      <div className="font-semibold text-slate-900">{cat.name}</div>
                      {cat.description && (
                        <p className="text-xs text-slate-500 mt-0.5 max-w-md">{cat.description}</p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-center font-semibold text-slate-800 tabular-nums">
                      {cat.totalParticipants}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <Badge tone={cat.pendingCount > 0 ? 'amber' : 'slate'}>
                        {cat.pendingCount}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <Badge tone="emerald">{cat.drawnCount}</Badge>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              cat.isComplete ? 'bg-gold-500' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${cat.progressPercent}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-600 w-9 text-right tabular-nums">
                          {cat.progressPercent}%
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="xs"
                          variant="outlineEmerald"
                          icon={Disc3}
                          onClick={() => navigate(`/spinner?category=${cat.id}`)}
                          title="Buka Spinner untuk kategori ini"
                        >
                          Spin
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          icon={Edit3}
                          onClick={() => {
                            setEditingCategory(cat);
                            setFormOpen(true);
                          }}
                          aria-label={`Ubah ${cat.name}`}
                        >
                          Ubah
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          icon={Trash2}
                          onClick={() => setDeletingCategory(cat)}
                          aria-label={`Hapus ${cat.name}`}
                        >
                          Hapus
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <CategoryFormModal
        isOpen={formOpen}
        initialData={editingCategory}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveCategory}
      />

      <CategoryDeleteModal
        isOpen={Boolean(deletingCategory)}
        category={deletingCategory}
        onClose={() => setDeletingCategory(null)}
        onConfirmDelete={handleDeleteCategory}
      />
    </div>
  );
}
