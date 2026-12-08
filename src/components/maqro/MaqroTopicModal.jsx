import React, { useEffect, useState } from 'react';
import { BookOpen, Save } from 'lucide-react';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';
import { TextAreaInput, TextInput } from '../components/ui/FormFields.jsx';
import { validateMaqroTopicInput } from '../../utils/validation.js';

export default function MaqroTopicModal({
  isOpen,
  onClose,
  topic = null,
  nextSuggestedSlot = 1,
  categoryName = '',
  onSave,
}) {
  const isEdit = Boolean(topic?.id);
  const [slotNumber, setSlotNumber] = useState(String(nextSuggestedSlot));
  const [kitabName, setKitabName] = useState('');
  const [fromFasal, setFromFasal] = useState('');
  const [toFasal, setToFasal] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSlotNumber(String(topic?.slotNumber ?? nextSuggestedSlot));
    setKitabName(topic?.kitabName || '');
    setFromFasal(topic?.fromFasal || '');
    setToFasal(topic?.toFasal || '');
    setNotes(topic?.notes || '');
    setErrors({});
  }, [isOpen, topic, nextSuggestedSlot]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = validateMaqroTopicInput({
      slotNumber,
      kitabName,
      fromFasal,
      toFasal,
      notes,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await onSave({
        id: topic?.id || null,
        slotNumber: validation.normalized.slotNumber,
        kitabName: validation.normalized.kitabName,
        fromFasal: validation.normalized.fromFasal,
        toFasal: validation.normalized.toFasal,
        notes: validation.normalized.notes,
      });
      onClose();
    } catch (err) {
      if (err?.fieldErrors) {
        setErrors(err.fieldErrors);
      } else {
        setErrors({ general: err?.message || 'Gagal menyimpan data Maqro.' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Materi Maqro #${topic.slotNumber}` : 'Tambah Nomor Maqro Baru'}
      subtitle={
        categoryName
          ? `Kategori ${categoryName} — Tentukan Kitab dan batas Fasal untuk nomor ini`
          : 'Tentukan Kitab dan batas Fasal untuk nomor ini'
      }
      size="md"
      preventClose={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button variant="primary" icon={Save} loading={saving} type="submit" form="maqro-topic-form">
            Simpan Materi Fasal
          </Button>
        </>
      }
    >
      <form id="maqro-topic-form" onSubmit={handleSubmit} className="space-y-4">
        {errors.general && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {errors.general}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <TextInput
            label="Nomor Kartu"
            name="slotNumber"
            type="number"
            min={1}
            max={500}
            required
            disabled={isEdit || saving}
            value={slotNumber}
            onChange={(e) => setSlotNumber(e.target.value)}
            error={errors.slotNumber}
            hint={isEdit ? 'Nomor slot tetap' : 'Angka 1–500'}
          />

          <TextInput
            label="Nama Kitab"
            name="kitabName"
            required
            placeholder="Contoh: Fathul Qorib"
            className="sm:col-span-2"
            disabled={saving}
            value={kitabName}
            onChange={(e) => setKitabName(e.target.value)}
            error={errors.kitabName}
          />
        </div>

        <TextInput
          label="Dari Fasal (Awal Bacaan)"
          name="fromFasal"
          required
          placeholder="Contoh: Fasal Syarat Wajib Sholat"
          disabled={saving}
          value={fromFasal}
          onChange={(e) => setFromFasal(e.target.value)}
          error={errors.fromFasal}
        />

        <TextInput
          label="Sampai Fasal (Batas Akhir yang Ditentukan Admin)"
          name="toFasal"
          required
          placeholder="Contoh: Fasal Rukun Sholat"
          disabled={saving}
          value={toFasal}
          onChange={(e) => setToFasal(e.target.value)}
          error={errors.toFasal}
        />

        <TextAreaInput
          label="Keterangan Tambahan (Opsional)"
          name="notes"
          rows={2}
          placeholder="Contoh: Kitab Fathul Qorib cetakan Beirut hal. 12–15"
          disabled={saving}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          error={errors.notes}
        />

        <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
          <BookOpen className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <p>
            Materi di atas akan tetap <strong>tersembunyi</strong> di layar panggung sampai peserta
            memilih dan membuka kartu nomor <strong>#{slotNumber || '?'}</strong>.
          </p>
        </div>
      </form>
    </Modal>
  );
}
