import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import Badge from '../ui/Badge.jsx';
import { SelectInput } from '../ui/FormFields.jsx';
import {
  autoDetectColumnMapping,
  downloadExcelTemplate,
  exportInvalidImportRows,
  parseExcelWorkbook,
  validateImportRows,
} from '../../services/excelService.js';
import { bulkImportParticipants } from '../../services/participantService.js';

export default function ExcelImportModal({
  isOpen,
  onClose,
  categories = [],
  existingParticipants = [],
  requireInstitution = true,
  uniqueRegistrationGlobal = false,
}) {
  const [step, setStep] = useState(1); // 1: upload, 2: mapping, 3: preview, 4: done
  const [workbookData, setWorkbookData] = useState(null);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState({
    name: '',
    institution: '',
    category: '',
    registrationNumber: '',
    notes: '',
  });
  const [previewFilter, setPreviewFilter] = useState('ALL');
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importSummary, setImportSummary] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const resetState = () => {
    setStep(1);
    setWorkbookData(null);
    setSelectedSheet('');
    setHeaders([]);
    setRawRows([]);
    setMapping({
      name: '',
      institution: '',
      category: '',
      registrationNumber: '',
      notes: '',
    });
    setPreviewFilter('ALL');
    setImportSummary(null);
    setErrorMsg('');
  };

  const handleClose = () => {
    if (saving) return;
    resetState();
    onClose();
  };

  const loadSheetData = (wb, sheetName) => {
    const extracted = wb.extractSheet(sheetName);
    setSelectedSheet(sheetName);
    setHeaders(extracted.headers);
    setRawRows(extracted.rows);
    setMapping(autoDetectColumnMapping(extracted.headers));
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg('');
    setLoadingFile(true);
    try {
      const wb = await parseExcelWorkbook(file);
      setWorkbookData(wb);
      loadSheetData(wb, wb.sheetNames[0]);
      setStep(2);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal membaca file Excel. Pastikan file berformat .xlsx.');
    } finally {
      setLoadingFile(false);
    }
  };

  const validationResult = useMemo(() => {
    if (step < 3) return null;
    return validateImportRows({
      rows: rawRows,
      mapping,
      categories,
      existingParticipants,
      requireInstitution,
      uniqueRegistrationGlobal,
    });
  }, [
    step,
    rawRows,
    mapping,
    categories,
    existingParticipants,
    requireInstitution,
    uniqueRegistrationGlobal,
  ]);

  const filteredPreviewRows = useMemo(() => {
    if (!validationResult) return [];
    if (previewFilter === 'VALID') return validationResult.validRows;
    if (previewFilter === 'INVALID') return validationResult.invalidRows;
    return validationResult.evaluatedRows;
  }, [validationResult, previewFilter]);

  const handleProceedToPreview = () => {
    if (!mapping.name || !mapping.category) {
      setErrorMsg('Kolom "Nama Peserta" dan "Kategori" wajib dipetakan terlebih dahulu.');
      return;
    }
    if (requireInstitution && !mapping.institution) {
      setErrorMsg('Kolom "Asal Lembaga" wajib dipetakan sesuai pengaturan panitia.');
      return;
    }
    setErrorMsg('');
    setStep(3);
  };

  const handleConfirmImport = async () => {
    if (!validationResult || validationResult.validRows.length === 0) return;

    setSaving(true);
    setErrorMsg('');
    try {
      const res = await bulkImportParticipants(validationResult.validRows, {
        fileName: workbookData?.fileName,
        sheetName: selectedSheet,
        invalidCount: validationResult.invalidCount,
      });
      setImportSummary({
        ...res,
        invalidCount: validationResult.invalidCount,
        invalidRows: validationResult.invalidRows,
        blankRowsCount: validationResult.blankRowsCount,
      });
      setStep(4);
      toast.success(`${res.insertedCount} peserta berhasil diimpor.`);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menyimpan data impor peserta.');
    } finally {
      setSaving(false);
    }
  };

  const renderFooter = () => {
    if (step === 1) {
      return (
        <Button variant="secondary" onClick={handleClose}>
          Tutup
        </Button>
      );
    }
    if (step === 2) {
      return (
        <>
          <Button variant="secondary" onClick={() => resetState()}>
            Ganti File
          </Button>
          <Button onClick={handleProceedToPreview} disabled={headers.length === 0}>
            Validasi & Preview Data
          </Button>
        </>
      );
    }
    if (step === 3) {
      return (
        <>
          <Button variant="secondary" onClick={() => setStep(2)} disabled={saving}>
            Kembali ke Pemetaan
          </Button>
          <Button variant="ghost" onClick={handleClose} disabled={saving}>
            Batalkan Impor
          </Button>
          <Button
            onClick={handleConfirmImport}
            loading={saving}
            disabled={!validationResult || validationResult.validCount === 0}
          >
            Simpan {validationResult?.validCount || 0} Peserta Valid
          </Button>
        </>
      );
    }
    return (
      <Button onClick={handleClose} variant="primary">
        Selesai
      </Button>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import Peserta dari Excel (.xlsx)"
      subtitle="Data divalidasi per baris terlebih dahulu dan hanya disimpan setelah konfirmasi final"
      size="xl"
      preventClose={saving}
      footer={renderFooter()}
    >
      {/* Progress Steps */}
      <div className="flex flex-wrap items-center gap-2 mb-5 pb-4 border-b border-slate-100 text-xs">
        {[
          { n: 1, label: '1. Pilih File' },
          { n: 2, label: '2. Pemetaan Kolom' },
          { n: 3, label: '3. Validasi & Preview' },
          { n: 4, label: '4. Hasil Impor' },
        ].map((item) => (
          <span
            key={item.n}
            className={`px-3 py-1 rounded-full font-semibold ${
              step === item.n
                ? 'bg-emerald-700 text-white'
                : step > item.n
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-100 text-slate-400'
            }`}
          >
            {item.label}
          </span>
        ))}
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-emerald-950">
                  Unduh Template Excel Terlebih Dahulu
                </h4>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Template sudah berisi kolom standar dan daftar kode kategori yang tersedia.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outlineEmerald"
              icon={Download}
              onClick={() => downloadExcelTemplate(categories)}
            >
              Unduh Template (.xlsx)
            </Button>
          </div>

          <label className="flex flex-col items-center justify-center p-10 border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl bg-slate-50/60 hover:bg-emerald-50/30 cursor-pointer transition-colors">
            <Upload className="w-10 h-10 text-emerald-700 mb-3" />
            <span className="text-sm font-semibold text-slate-800">
              {loadingFile ? 'Membaca file Excel...' : 'Pilih file .xlsx atau .xls dari komputer'}
            </span>
            <span className="text-xs text-slate-500 mt-1">
              Kolom minimal: Nama Peserta, Asal Lembaga, Kategori (kode atau nama), Nomor Registrasi (opsional)
            </span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
              disabled={loadingFile}
            />
          </label>
        </div>
      )}

      {step === 2 && workbookData && (
        <div className="space-y-5">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="text-slate-500">File terpilih:</span>{' '}
              <strong className="text-slate-900">{workbookData.fileName}</strong>
            </div>
            <div className="text-slate-600">
              Ditemukan <strong>{rawRows.length}</strong> baris data pada worksheet
            </div>
          </div>

          {workbookData.sheetNames.length > 1 && (
            <SelectInput
              label="Pilih Worksheet"
              name="worksheet"
              value={selectedSheet}
              onChange={(e) => loadSheetData(workbookData, e.target.value)}
            >
              {workbookData.sheetNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </SelectInput>
          )}

          {headers.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Worksheet "{selectedSheet}" kosong atau tidak memiliki header kolom.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SelectInput
                label="Kolom Nama Peserta"
                name="map-name"
                required
                value={mapping.name}
                onChange={(e) => setMapping((m) => ({ ...m, name: e.target.value }))}
              >
                <option value="">-- Pilih Kolom --</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </SelectInput>

              <SelectInput
                label="Kolom Asal Lembaga"
                name="map-institution"
                required={requireInstitution}
                value={mapping.institution}
                onChange={(e) => setMapping((m) => ({ ...m, institution: e.target.value }))}
              >
                <option value="">-- Pilih Kolom --</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </SelectInput>

              <SelectInput
                label="Kolom Kategori (Kode / Nama)"
                name="map-category"
                required
                value={mapping.category}
                onChange={(e) => setMapping((m) => ({ ...m, category: e.target.value }))}
              >
                <option value="">-- Pilih Kolom --</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </SelectInput>

              <SelectInput
                label="Kolom Nomor Registrasi (Opsional)"
                name="map-reg"
                value={mapping.registrationNumber}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, registrationNumber: e.target.value }))
                }
              >
                <option value="">-- Tidak Ada / Abaikan --</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </SelectInput>

              <SelectInput
                label="Kolom Catatan (Opsional)"
                name="map-notes"
                value={mapping.notes}
                onChange={(e) => setMapping((m) => ({ ...m, notes: e.target.value }))}
              >
                <option value="">-- Tidak Ada / Abaikan --</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </SelectInput>
            </div>
          )}
        </div>
      )}

      {step === 3 && validationResult && (
        <div className="space-y-4">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-500 block">Total Baris Data</span>
              <span className="text-xl font-bold text-slate-900">
                {validationResult.totalNonBlankRows}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <span className="text-xs text-emerald-700 block">Valid (Siap Impor)</span>
              <span className="text-xl font-bold text-emerald-800">
                {validationResult.validCount}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-red-50 border border-red-200">
              <span className="text-xs text-red-700 block">Tidak Valid / Duplikat</span>
              <span className="text-xl font-bold text-red-800">
                {validationResult.invalidCount}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-500 block">Baris Kosong Dilewati</span>
              <span className="text-xl font-bold text-slate-700">
                {validationResult.blankRowsCount}
              </span>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'ALL', label: `Semua (${validationResult.totalNonBlankRows})` },
                { id: 'VALID', label: `Valid (${validationResult.validCount})` },
                { id: 'INVALID', label: `Bermasalah (${validationResult.invalidCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    previewFilter === tab.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {validationResult.invalidCount > 0 && (
              <Button
                size="xs"
                variant="secondary"
                icon={Download}
                onClick={() => {
                  const res = exportInvalidImportRows(
                    validationResult.invalidRows,
                    workbookData?.fileName
                  );
                  toast.success(`Laporan ${res.count} baris gagal diunduh (${res.fileName}).`);
                }}
              >
                Unduh Baris Gagal (.xlsx)
              </Button>
            )}
          </div>

          {/* Preview Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Baris</th>
                  <th className="px-3 py-2.5">Nama Peserta</th>
                  <th className="px-3 py-2.5">Asal Lembaga</th>
                  <th className="px-3 py-2.5">Kategori</th>
                  <th className="px-3 py-2.5">No. Reg</th>
                  <th className="px-3 py-2.5">Status Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPreviewRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                      Tidak ada baris pada filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredPreviewRows.map((row) => (
                    <tr
                      key={row.excelRowNumber}
                      className={row.isValid ? 'bg-white' : 'bg-red-50/40'}
                    >
                      <td className="px-3 py-2 font-mono text-slate-500">#{row.excelRowNumber}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {row.name || <span className="italic text-red-500">(kosong)</span>}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{row.institution || '-'}</td>
                      <td className="px-3 py-2 text-slate-700">{row.categoryName}</td>
                      <td className="px-3 py-2 text-slate-500">{row.registrationNumber || '-'}</td>
                      <td className="px-3 py-2">
                        {row.isValid ? (
                          <Badge tone="emerald">Valid</Badge>
                        ) : (
                          <div className="space-y-0.5">
                            <Badge tone="red">Gagal</Badge>
                            <p className="text-[11px] text-red-700 font-medium">
                              {row.errors.join('; ')}
                            </p>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {step === 4 && importSummary && (
        <div className="py-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h4 className="text-lg font-bold text-slate-900">Import Peserta Selesai</h4>
            <p className="text-sm text-slate-600 mt-1">
              Data peserta valid telah disimpan ke database lokal dengan status{' '}
              <strong>PENDING</strong>.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto text-left">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <span className="text-xs text-emerald-700 block">Berhasil Disimpan</span>
              <span className="text-2xl font-extrabold text-emerald-800">
                {importSummary.insertedCount}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-red-50 border border-red-200">
              <span className="text-xs text-red-700 block">Ditolak Validasi</span>
              <span className="text-2xl font-extrabold text-red-800">
                {importSummary.invalidCount}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-500 block">Dilewati Duplikat</span>
              <span className="text-2xl font-extrabold text-slate-700">
                {importSummary.skippedDuplicatesCount}
              </span>
            </div>
          </div>

          {importSummary.invalidCount > 0 && importSummary.invalidRows?.length > 0 && (
            <div className="pt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={Download}
                onClick={() => {
                  const res = exportInvalidImportRows(
                    importSummary.invalidRows,
                    workbookData?.fileName
                  );
                  toast.success(`Laporan ${res.count} baris gagal diunduh (${res.fileName}).`);
                }}
              >
                Unduh {importSummary.invalidCount} Baris Gagal untuk Diperbaiki (.xlsx)
              </Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
