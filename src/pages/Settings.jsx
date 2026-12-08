import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  Copy,
  KeyRound,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import db from '../database/db.js';
import { useCategories } from '../hooks/useCategories.js';
import { getDrawResultsWithDetails } from '../services/drawService.js';
import { resetMaqroBoard } from '../services/maqroService.js';
import {
  disableAppPin,
  setAppPin,
  updateSettings,
} from '../services/settingsService.js';
import { playWinFanfare } from '../services/soundService.js';
import {
  DATE_FORMAT_OPTIONS,
  DEFAULT_SETTINGS,
  THEME_OPTIONS,
  TOPIC_STATUS,
} from '../utils/constants.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { SelectInput, TextInput } from '../components/ui/FormFields.jsx';
import ResetResultsModal from '../components/results/ResetResultsModal.jsx';
import MaqroResetModal from '../components/maqro/MaqroResetModal.jsx';

export default function Settings() {
  const { settings, setActiveCategoryLabel } = useOutletContext();

  const [eventName, setEventName] = useState(settings.eventName);
  const [eventSubtitle, setEventSubtitle] = useState(settings.eventSubtitle);
  const [organizerName, setOrganizerName] = useState(settings.organizerName);
  const [operatorName, setOperatorName] = useState(settings.operatorName);
  const [eventLogo, setEventLogo] = useState(settings.eventLogo);
  const [spinDurationMs, setSpinDurationMs] = useState(settings.spinDurationMs);
  const [soundEnabled, setSoundEnabled] = useState(settings.soundEnabled);
  const [requireInstitution, setRequireInstitution] = useState(settings.requireInstitution);
  const [uniqueRegistrationGlobal, setUniqueRegistrationGlobal] = useState(
    Boolean(settings.uniqueRegistrationGlobal)
  );
  const [dateFormat, setDateFormat] = useState(settings.dateFormat);
  const [themePreference, setThemePreference] = useState(settings.themePreference);
  const [saving, setSaving] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinSaving, setPinSaving] = useState(false);
  const [generatedRecoveryCode, setGeneratedRecoveryCode] = useState('');

  const { categories } = useCategories();
  const allDrawResults = useLiveQuery(() => getDrawResultsWithDetails('ALL'), []) || [];
  const allMaqroTopics = useLiveQuery(() => db.kitabTopics.toArray(), []) || [];
  const [resetSettingsDialogOpen, setResetSettingsDialogOpen] = useState(false);
  const [resettingDefaults, setResettingDefaults] = useState(false);
  const [resetDrawModalOpen, setResetDrawModalOpen] = useState(false);
  const [resetMaqroCategoryId, setResetMaqroCategoryId] = useState('');
  const [resetMaqroModalOpen, setResetMaqroModalOpen] = useState(false);

  useEffect(() => {
    if (!resetMaqroCategoryId && categories.length > 0) {
      setResetMaqroCategoryId(categories[0].id);
    }
  }, [categories, resetMaqroCategoryId]);

  const maqroCategoryStats = useMemo(() => {
    const targetTopics = allMaqroTopics.filter((t) => t.categoryId === resetMaqroCategoryId);
    return {
      total: targetTopics.length,
      opened: targetTopics.filter((t) => t.status === TOPIC_STATUS.OPENED).length,
      category: categories.find((c) => c.id === resetMaqroCategoryId) || null,
    };
  }, [allMaqroTopics, categories, resetMaqroCategoryId]);

  useEffect(() => {
    setActiveCategoryLabel('');
  }, [setActiveCategoryLabel]);

  const syncFormFromSettings = () => {
    setEventName(settings.eventName);
    setEventSubtitle(settings.eventSubtitle);
    setOrganizerName(settings.organizerName);
    setOperatorName(settings.operatorName);
    setEventLogo(settings.eventLogo);
    setSpinDurationMs(settings.spinDurationMs);
    setSoundEnabled(settings.soundEnabled);
    setRequireInstitution(settings.requireInstitution);
    setUniqueRegistrationGlobal(Boolean(settings.uniqueRegistrationGlobal));
    setDateFormat(settings.dateFormat);
    setThemePreference(settings.themePreference);
  };

  useEffect(() => {
    syncFormFromSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const isDirty = useMemo(() => {
    return (
      eventName !== settings.eventName ||
      eventSubtitle !== settings.eventSubtitle ||
      organizerName !== settings.organizerName ||
      operatorName !== settings.operatorName ||
      eventLogo !== settings.eventLogo ||
      Number(spinDurationMs) !== Number(settings.spinDurationMs) ||
      Boolean(soundEnabled) !== Boolean(settings.soundEnabled) ||
      Boolean(requireInstitution) !== Boolean(settings.requireInstitution) ||
      Boolean(uniqueRegistrationGlobal) !== Boolean(settings.uniqueRegistrationGlobal) ||
      dateFormat !== settings.dateFormat ||
      themePreference !== settings.themePreference
    );
  }, [
    dateFormat,
    eventLogo,
    eventName,
    eventSubtitle,
    operatorName,
    organizerName,
    requireInstitution,
    settings,
    soundEnabled,
    spinDurationMs,
    themePreference,
    uniqueRegistrationGlobal,
  ]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      toast.error('Ukuran file logo maksimal 500 KB agar penyimpanan lokal tetap ringan.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEventLogo(reader.result);
        toast.success('Pratinjau logo diperbarui. Klik Simpan Pengaturan untuk menerapkan.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    if (!eventName.trim()) {
      toast.error('Nama acara wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      await updateSettings({
        eventName: eventName.trim(),
        eventSubtitle: eventSubtitle.trim() || DEFAULT_SETTINGS.eventSubtitle,
        organizerName: organizerName.trim() || DEFAULT_SETTINGS.organizerName,
        operatorName: operatorName.trim() || DEFAULT_SETTINGS.operatorName,
        eventLogo: eventLogo || DEFAULT_SETTINGS.eventLogo,
        spinDurationMs: Number(spinDurationMs) || DEFAULT_SETTINGS.spinDurationMs,
        soundEnabled: Boolean(soundEnabled),
        requireInstitution: Boolean(requireInstitution),
        uniqueRegistrationGlobal: Boolean(uniqueRegistrationGlobal),
        dateFormat,
        themePreference,
      });
      toast.success('Pengaturan aplikasi berhasil disimpan secara lokal.');
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    if (newPin !== confirmPin) {
      toast.error('Konfirmasi PIN tidak cocok.');
      return;
    }
    setPinSaving(true);
    try {
      const res = await setAppPin(newPin);
      setNewPin('');
      setConfirmPin('');
      setGeneratedRecoveryCode(res.recoveryCode);
      toast.success('PIN lokal berhasil diaktifkan. Simpan kode pemulihan darurat.');
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan PIN lokal.');
    } finally {
      setPinSaving(false);
    }
  };

  const handleDisablePin = async () => {
    setPinSaving(true);
    try {
      await disableAppPin();
      setGeneratedRecoveryCode('');
      toast.success('PIN lokal berhasil dinonaktifkan.');
    } finally {
      setPinSaving(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!generatedRecoveryCode) return;
    try {
      await navigator.clipboard.writeText(generatedRecoveryCode);
      toast.success('Kode pemulihan disalin ke clipboard.');
    } catch {
      toast.error('Gagal menyalin otomatis. Catat kode secara manual.');
    }
  };

  const handleResetSettingsToDefault = async () => {
    setResettingDefaults(true);
    try {
      await updateSettings({
        eventName: DEFAULT_SETTINGS.eventName,
        eventSubtitle: DEFAULT_SETTINGS.eventSubtitle,
        organizerName: DEFAULT_SETTINGS.organizerName,
        operatorName: DEFAULT_SETTINGS.operatorName,
        eventLogo: DEFAULT_SETTINGS.eventLogo,
        spinDurationMs: DEFAULT_SETTINGS.spinDurationMs,
        soundEnabled: DEFAULT_SETTINGS.soundEnabled,
        requireInstitution: DEFAULT_SETTINGS.requireInstitution,
        uniqueRegistrationGlobal: DEFAULT_SETTINGS.uniqueRegistrationGlobal,
        dateFormat: DEFAULT_SETTINGS.dateFormat,
        themePreference: DEFAULT_SETTINGS.themePreference,
      });
      setResetSettingsDialogOpen(false);
      toast.success('Pengaturan umum dikembalikan ke bawaan awal (PIN & data peserta tetap aman).');
    } catch (err) {
      toast.error(err?.message || 'Gagal mereset pengaturan ke default.');
    } finally {
      setResettingDefaults(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Pengaturan Aplikasi</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Konfigurasi identitas acara, animasi Spinner, format tanggal, preferensi tampilan, serta
          PIN pengunci antarmuka lokal.
        </p>
      </div>

      {isDirty && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            Ada perubahan pengaturan yang belum disimpan.
          </div>
          <div className="flex items-center gap-2">
            <Button size="xs" variant="secondary" onClick={syncFormFromSettings}>
              Batalkan Perubahan
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={handleSaveGeneral} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Identitas Acara */}
          <Card title="Identitas Acara & Panitia" subtitle="Ditampilkan di header, Spinner, dan laporan cetak">
            <div className="space-y-4">
              <TextInput
                label="Nama Acara"
                name="eventName"
                required
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
              />
              <TextInput
                label="Subjudul / Tema Acara"
                name="eventSubtitle"
                value={eventSubtitle}
                onChange={(e) => setEventSubtitle(e.target.value)}
              />
              <TextInput
                label="Nama Penyelenggara"
                name="organizerName"
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
              />
              <TextInput
                label="Nama Operator Lokal"
                name="operatorName"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                hint="Tercatat pada kolom operator saat pengundian & koreksi hasil."
              />

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Logo Acara
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <img
                    src={eventLogo || DEFAULT_SETTINGS.eventLogo}
                    alt="Preview Logo"
                    className="w-16 h-16 rounded-2xl object-contain bg-white p-1.5 border border-emerald-200 shadow-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <label className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                      Unggah Logo (PNG/SVG/JPG)
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    <Button
                      size="xs"
                      variant="ghost"
                      icon={RotateCcw}
                      onClick={() => setEventLogo(DEFAULT_SETTINGS.eventLogo)}
                    >
                      Logo Default
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Spinner & Tampilan */}
          <Card title="Spinner, Validasi & Tampilan" subtitle="Pengaturan perilaku roda pengundian dan antarmuka">
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="spin-duration" className="text-sm font-medium text-slate-700">
                    Durasi Animasi Spinner
                  </label>
                  <span className="text-sm font-bold text-emerald-700 tabular-nums">
                    {(spinDurationMs / 1000).toFixed(1)} detik
                  </span>
                </div>
                <input
                  id="spin-duration"
                  type="range"
                  min={2000}
                  max={8000}
                  step={500}
                  value={spinDurationMs}
                  onChange={(e) => setSpinDurationMs(Number(e.target.value))}
                  className="w-full accent-emerald-700"
                />
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Cepat (2.0 dtk)</span>
                  <span>Standar (4.5 dtk)</span>
                  <span>Dramatis (8.0 dtk)</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-sm font-semibold text-slate-800 block">
                    Efek Suara Spinner (Offline)
                  </span>
                  <span className="text-xs text-slate-500">
                    Suara putaran roda dan notifikasi pemenang melalui Web Audio API
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="xs"
                    variant="secondary"
                    icon={Volume2}
                    onClick={() => playWinFanfare()}
                  >
                    Uji Suara
                  </Button>
                  <input
                    type="checkbox"
                    aria-label="Aktifkan efek suara Spinner"
                    checked={soundEnabled}
                    onChange={(e) => setSoundEnabled(e.target.checked)}
                    className="w-5 h-5 rounded accent-emerald-700"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-sm font-semibold text-slate-800 block">
                    Wajibkan Kolom Asal Lembaga
                  </span>
                  <span className="text-xs text-slate-500">
                    Rekomendasi default: wajib diisi saat input maupun import Excel
                  </span>
                </div>
                <input
                  type="checkbox"
                  aria-label="Wajibkan asal lembaga"
                  checked={requireInstitution}
                  onChange={(e) => setRequireInstitution(e.target.checked)}
                  className="w-5 h-5 rounded accent-emerald-700"
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-sm font-semibold text-slate-800 block">
                    No. Registrasi Unik Lintas Semua Kategori
                  </span>
                  <span className="text-xs text-slate-500">
                    Nonaktif (default): nomor registrasi boleh sama antar-kategori berbeda, tetapi
                    tetap unik di kategori yang sama
                  </span>
                </div>
                <input
                  type="checkbox"
                  aria-label="Wajibkan nomor registrasi unik lintas kategori"
                  checked={uniqueRegistrationGlobal}
                  onChange={(e) => setUniqueRegistrationGlobal(e.target.checked)}
                  className="w-5 h-5 rounded accent-emerald-700"
                />
              </div>

              <SelectInput
                label="Format Tanggal & Waktu"
                name="dateFormat"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value)}
              >
                {DATE_FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </SelectInput>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Preferensi Tampilan
                </label>
                <div className="space-y-2">
                  {THEME_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer text-xs ${
                        themePreference === opt.value
                          ? 'border-emerald-600 bg-emerald-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="themePreference"
                        value={opt.value}
                        checked={themePreference === opt.value}
                        onChange={(e) => setThemePreference(e.target.value)}
                        className="mt-0.5 accent-emerald-700"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">{opt.label}</span>
                        <span className="text-slate-500">{opt.description}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="secondary"
            size="md"
            icon={RotateCcw}
            disabled={saving}
            onClick={() => setResetSettingsDialogOpen(true)}
          >
            Reset ke Default
          </Button>
          <Button type="submit" size="lg" icon={Save} loading={saving}>
            Simpan Pengaturan Umum
          </Button>
        </div>
      </form>

      {/* PIN Lokal Opsional */}
      <Card
        title="Keamanan Antarmuka Lokal (PIN Opsional)"
        subtitle={
          settings.pinEnabled
            ? 'Status: PIN Lokal Aktif'
            : 'Status: Tidak menggunakan PIN (akses langsung)'
        }
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <p>
              <strong>Batasan Arsitektur Lokal:</strong> PIN lokal hanya berfungsi sebagai
              penghalang akses antarmuka pada komputer panitia, bukan autentikasi server maupun
              enkripsi tingkat sistem operasi.
            </p>
          </div>

          {generatedRecoveryCode && (
            <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 space-y-2 text-xs text-emerald-950">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 font-bold text-emerald-900">
                  <KeyRound className="w-4 h-4 text-emerald-700" />
                  Kode Pemulihan Darurat (Simpan Sekarang — Hanya Ditampilkan Sekali)
                </div>
                <Button size="xs" variant="secondary" icon={Copy} onClick={handleCopyRecovery}>
                  Salin Kode
                </Button>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-emerald-200 font-mono text-base font-extrabold tracking-widest text-center text-emerald-900">
                {generatedRecoveryCode}
              </div>
              <p className="text-[11px] text-emerald-800">
                Gunakan kode ini pada layar kunci apabila Anda lupa PIN lokal tanpa harus menghapus
                data database browser.
              </p>
            </div>
          )}

          <form onSubmit={handleSavePin} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <TextInput
              label={settings.pinEnabled ? 'PIN Baru (4–6 digit)' : 'Buat PIN (4–6 digit)'}
              name="newPin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="Contoh: 123456"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
            />
            <TextInput
              label="Konfirmasi PIN"
              name="confirmPin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="Ulangi PIN"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="outlineEmerald"
                icon={Lock}
                loading={pinSaving}
                disabled={!newPin || !confirmPin}
              >
                {settings.pinEnabled ? 'Perbarui PIN' : 'Aktifkan PIN'}
              </Button>
              {settings.pinEnabled && (
                <Button
                  variant="danger"
                  onClick={handleDisablePin}
                  disabled={pinSaving}
                >
                  Nonaktifkan PIN
                </Button>
              )}
            </div>
          </form>
        </div>
      </Card>

      {/* Zona Reset Simulasi & Data Panggung */}
      <Card
        title="Zona Reset Simulasi & Panggung"
        subtitle="Gunakan apabila panitia selesai melakukan uji coba/gladi dan ingin mereset hasil undian atau kartu Maqro"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Reset Hasil Pengundian Spinner</h3>
              <p className="text-xs text-slate-500 mt-1">
                Mengembalikan peserta kategori terpilih ke status PENDING dan menghapus nomor urut
                aktif ({allDrawResults.length} hasil aktif saat ini).
              </p>
            </div>
            <div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                icon={RotateCcw}
                disabled={allDrawResults.length === 0}
                onClick={() => setResetDrawModalOpen(true)}
              >
                Reset Hasil Undian ({allDrawResults.length})
              </Button>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">Reset Pilihan Maqro Kitab (1–30)</h3>
              <p className="text-xs text-slate-500">
                Menutup kembali kartu Maqro yang sudah dibuka peserta agar dapat dipilih ulang pada
                sesi baru (daftar Kitab & Fasal tetap utuh).
              </p>
              {categories.length > 0 && (
                <SelectInput
                  label="Pilih Kategori Maqro"
                  name="resetMaqroCategory"
                  value={resetMaqroCategoryId}
                  onChange={(e) => setResetMaqroCategoryId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </SelectInput>
              )}
            </div>
            <div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                icon={RotateCcw}
                disabled={!maqroCategoryStats.category || maqroCategoryStats.opened === 0}
                onClick={() => setResetMaqroModalOpen(true)}
              >
                Reset Papan Maqro ({maqroCategoryStats.opened} terbuka)
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <ConfirmDialog
        isOpen={resetSettingsDialogOpen}
        onClose={() => setResetSettingsDialogOpen(false)}
        onConfirm={handleResetSettingsToDefault}
        variant="warning"
        title="Reset Pengaturan ke Default?"
        message="Identitas acara, durasi animasi Spinner, suara, format tanggal, dan tema akan dikembalikan ke setelan awal Panyeppen. Data kategori, peserta, hasil undian, Maqro, serta PIN tidak berubah."
        confirmLabel="Ya, Reset Pengaturan"
        loading={resettingDefaults}
      />

      <ResetResultsModal
        isOpen={resetDrawModalOpen}
        onClose={() => setResetDrawModalOpen(false)}
        categories={categories}
        results={allDrawResults}
        defaultCategoryId="ALL"
      />

      <MaqroResetModal
        isOpen={resetMaqroModalOpen}
        onClose={() => setResetMaqroModalOpen(false)}
        category={maqroCategoryStats.category}
        openedCount={maqroCategoryStats.opened}
        totalSlots={maqroCategoryStats.total}
        onConfirmReset={async ({ reason, clearSelections }) => {
          await resetMaqroBoard({
            categoryId: resetMaqroCategoryId,
            reason,
            clearSelections,
          });
          toast.success('Papan Maqro berhasil direset dari menu Pengaturan.');
        }}
      />
    </div>
  );
}
