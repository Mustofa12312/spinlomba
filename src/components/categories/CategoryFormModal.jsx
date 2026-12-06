import React, { useEffect, useState } from 'react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { TextAreaInput, TextInput } from '../ui/FormFields.jsx';
import { validateCategoryInput } from '../../utils/validation.js';

export default function CategoryFormModal({ isOpen, onClose, onSubmit, initialData = null }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(initialData);

  useEffect(() => {
    if (isOpen) {
      setCode(initialData?.code || '');
      setName(initialData?.name || '');
      setDescription(initialData?.description || '');
      setErrors({});
    }
  }, [isOpen, initialData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = validateCategoryInput({ code, name, description });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      await onSubmit(validation.normalized, initialData?.id || null);
      onClose();
    } catch (err) {
      if (err?.validationErrors) {
        setErrors(err.validationErrors);
      } else {
        setErrors({ general: err?.message || 'Gagal menyimpan kategori.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Ubah Kategori Lomba' : 'Tambah Kategori Lomba'}
      subtitle="Setiap kategori memiliki pengundian dan nomor urut tersendiri mulai dari #1"
      preventClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button type="submit" form="category-form" loading={submitting}>
            {isEdit ? 'Simpan Perubahan' : 'Tambah Kategori'}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-4">
        {errors.general && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {errors.general}
          </div>
        )}

        <TextInput
          label="Kode Kategori"
          name="code"
          required
          placeholder="Contoh: ULA, WUSTHO, ULYA, FQ-PA"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          error={errors.code}
          hint="Kode unik maksimal 24 karakter (huruf kapital, angka, - atau _)."
        />

        <TextInput
          label="Nama Kategori"
          name="name"
          required
          placeholder="Contoh: Musabaqoh Qiroatul Kitab Ula Putra"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />

        <TextAreaInput
          label="Deskripsi (Opsional)"
          name="description"
          placeholder="Contoh: Kitab Fathul Qorib — Bab Muamalah & Munakahat"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
        />
      </form>
    </Modal>
  );
}
