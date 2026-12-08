import React, { useEffect, useState } from 'react';
import { BookOpen, Save } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { TextAreaInput, TextInput } from '../ui/FormFields.jsx';
import { getArabicTextProps, hasArabicScript, resolveTextDirection } from '../../utils/arabic.js';
import { validateMaqroTopicInput } from '../../utils/validation.js';

export default function MaqroTopicModal({
  isOpen,
  onClose,
  topic = null,
  nextSuggestedSlot = 1,
  suggestedKitabName = '',
  hasEmptyKitabSlots = false,
  categoryName = '',
  onSave,
}) {
  const isEdit = Boolean(topic?.id);
  const [slotNumber, setSlotNumber] = useState(String(nextSuggestedSlot));
  const [kitabName, setKitabName] = useState('');
  const [fromFasal, setFromFasal] = useState('');
  const [toFasal, setToFasal] = useState('');
  const [notes, setNotes] = useState('');
  const [textDirMode, setTextDirMode] = useState('auto'); // 'auto' | 'rtl' | 'ltr'
  const [applyKitabToEmptySlots, setApplyKitabToEmptySlots] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSlotNumber(String(topic?.slotNumber ?? nextSuggestedSlot));
    const initialKitab = topic?.kitabName || suggestedKitabName || '';
    setKitabName(initialKitab);
    setFromFasal(topic?.fromFasal || '');
    setToFasal(topic?.toFasal || '');
    setNotes(topic?.notes || '');
    setTextDirMode('auto');
    setApplyKitabToEmptySlots(Boolean(!topic?.kitabName && hasEmptyKitabSlots));
    setErrors({});
  }, [isOpen, topic, nextSuggestedSlot, suggestedKitabName, hasEmptyKitabSlots]);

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
        applyKitabToEmptySlots,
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

  const kitabDirProps = getArabicTextProps(kitabName, 'text-base font-semibold', textDirMode);
  const fromDirProps = getArabicTextProps(fromFasal, 'text-lg leading-loose', textDirMode);
  const toDirProps = getArabicTextProps(toFasal, 'text-lg leading-loose', textDirMode);
  const notesDirProps = getArabicTextProps(notes, 'text-base leading-relaxed', textDirMode);
  const showsArabicPreview =
    hasArabicScript(kitabName) || hasArabicScript(fromFasal) || hasArabicScript(toFasal);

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
      size="lg"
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

        {/* Kontrol Arah Teks Arab / Latin */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <span className="font-semibold text-slate-700">
            Arah Teks Arab & Tanda Baca:
          </span>
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 gap-0.5">
            {[
              { id: 'auto', label: 'Otomatis (Deteksi Arab)' },
              { id: 'rtl', label: 'Arab (Kanan → Kiri)' },
              { id: 'ltr', label: 'Latin (Kiri → Kanan)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTextDirMode(opt.id)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  textDirMode === opt.id
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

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
            placeholder="Contoh: Fathul Qorib atau فتح القريب"
            className="sm:col-span-2"
            disabled={saving}
            dir={resolveTextDirection(kitabName, textDirMode)}
            inputClassName={kitabDirProps.className}
            value={kitabName}
            onChange={(e) => setKitabName(e.target.value)}
            error={errors.kitabName}
          />
        </div>

        {hasEmptyKitabSlots && (
          <label className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={applyKitabToEmptySlots}
              onChange={(e) => setApplyKitabToEmptySlots(e.target.checked)}
              className="mt-0.5 rounded border-amber-400 text-emerald-700 focus:ring-emerald-600"
            />
            <span>
              Terapkan <strong>Nama Kitab</strong> ini ke semua nomor lain (1–30) yang masih kosong
              agar tidak perlu mengetik ulang.
            </span>
          </label>
        )}

        <TextAreaInput
          label="Dari Fasal (Awal Bacaan)"
          name="fromFasal"
          rows={2}
          required
          placeholder="Contoh: Fasal Syarat Wajib Sholat atau فصل في فروض الوضوء"
          disabled={saving}
          dir={resolveTextDirection(fromFasal, textDirMode)}
          inputClassName={fromDirProps.className}
          value={fromFasal}
          onChange={(e) => setFromFasal(e.target.value)}
          error={errors.fromFasal}
        />

        <TextAreaInput
          label="Sampai Fasal (Batas Akhir yang Ditentukan Admin)"
          name="toFasal"
          rows={2}
          required
          placeholder="Contoh: Fasal Rukun Sholat atau رابعها : (مسح بعض رأسه)"
          disabled={saving}
          dir={resolveTextDirection(toFasal, textDirMode)}
          inputClassName={toDirProps.className}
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
          dir={resolveTextDirection(notes, textDirMode)}
          inputClassName={notesDirProps.className}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          error={errors.notes}
        />

        {showsArabicPreview && (
          <div className="p-3.5 rounded-xl bg-emerald-950 text-white border border-amber-400/50 space-y-2 text-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Pratinjau Tampilan Teks Arab di Panggung & Proyektor
            </p>
            {fromFasal && (
              <div>
                <span className="text-emerald-300 block text-[11px]">Dari Fasal:</span>
                <p
                  dir={resolveTextDirection(fromFasal, textDirMode)}
                  className="font-arabic text-right text-lg text-white whitespace-pre-wrap"
                >
                  {fromFasal}
                </p>
              </div>
            )}
            {toFasal && (
              <div>
                <span className="text-amber-300 block text-[11px]">Sampai Fasal:</span>
                <p
                  dir={resolveTextDirection(toFasal, textDirMode)}
                  className="font-arabic text-right text-lg text-amber-100 whitespace-pre-wrap"
                >
                  {toFasal}
                </p>
              </div>
            )}
          </div>
        )}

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
