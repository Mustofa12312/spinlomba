import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { SelectInput, TextAreaInput, TextInput } from '../ui/FormFields.jsx';
import { PARTICIPANT_STATUS } from '../../utils/constants.js';
import { validateParticipantInput } from '../../utils/validation.js';

export default function ParticipantFormModal({
  isOpen,
  onClose,
  onSubmit,
  categories = [],
  initialData = null,
  requireInstitution = true,
  defaultCategoryId = '',
}) {
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(initialData);
  const isDrawn = initialData?.status === PARTICIPANT_STATUS.DRAWN;

  useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setInstitution(initialData?.institution || '');
      setCategoryId(
        initialData?.categoryId || defaultCategoryId || categories[0]?.id || ''
      );
      setRegistrationNumber(initialData?.registrationNumber || '');
      setNotes(initialData?.notes || '');
      setErrors({});
    }
  }, [isOpen, initialData, defaultCategoryId, categories]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = validateParticipantInput(
      { name, institution, categoryId, registrationNumber, notes },
      { requireInstitution }
    );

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
        setErrors({ general: err?.message || 'Gagal menyimpan data peserta.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Ubah Data Peserta' : 'Tambah Peserta Baru'}
      subtitle="Lengkapi identitas peserta sesuai data pendaftaran panitia"
      preventClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button type="submit" form="participant-form" loading={submitting}>
            {isEdit ? 'Simpan Perubahan' : 'Tambah Peserta'}
          </Button>
        </>
      }
    >
      <form id="participant-form" onSubmit={handleSubmit} className="space-y-4">
        {errors.general && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {errors.general}
          </div>
        )}

        {isDrawn && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <p>
              Peserta ini sudah mendapatkan <strong>Nomor Urut #{initialData.sequenceNumber}</strong>.
              Kategori tidak dapat diubah langsung kecuali melalui prosedur{' '}
              <strong>Koreksi Hasil</strong> pada halaman Hasil Pengundian.
            </p>
          </div>
        )}

        <TextInput
          label="Nama Peserta"
          name="name"
          required
          placeholder="Contoh: Ahmad Zainuddin"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />

        <TextInput
          label="Asal Lembaga"
          name="institution"
          required={requireInstitution}
          placeholder="Contoh: PP. Miftahul Ulum Panyeppen"
          value={institution}
          onChange={(e) => setInstitution(e.target.value)}
          error={errors.institution}
          hint={requireInstitution ? 'Wajib diisi sesuai konfigurasi panitia.' : 'Opsional.'}
        />

        <SelectInput
          label="Kategori Lomba"
          name="categoryId"
          required
          value={categoryId}
          disabled={isDrawn}
          onChange={(e) => setCategoryId(e.target.value)}
          error={errors.categoryId}
        >
          <option value="">-- Pilih Kategori --</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.code} — {cat.name}
            </option>
          ))}
        </SelectInput>

        <TextInput
          label="Nomor Registrasi (Opsional)"
          name="registrationNumber"
          placeholder="Contoh: MQK-2026-001"
          value={registrationNumber}
          onChange={(e) => setRegistrationNumber(e.target.value)}
          error={errors.registrationNumber}
          hint="Nomor registrasi pendaftaran (bukan nomor urut tampil)."
        />

        <TextAreaInput
          label="Catatan (Opsional)"
          name="notes"
          placeholder="Catatan tambahan panitia jika diperlukan"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          error={errors.notes}
        />
      </form>
    </Modal>
  );
}
