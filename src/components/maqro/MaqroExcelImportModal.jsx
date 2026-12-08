import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import Badge from '../ui/Badge.jsx';
import { SelectInput } from '../ui/FormFields.jsx';
import {
  autoDetectMaqroColumnMapping,
  downloadMaqroTemplate,
  parseExcelWorkbook,
  validateMaqroImportRows,
} from '../../services/excelService.js';

export default function MaqroExcelImportModal({
  isOpen,
  onClose,
  category = null,
  existingTopics = [],
  onImport,
}) {
  const [step, setStep] = useState(1);
  const [workbookData, setWorkbookData] = useState(null);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState({
    slotNumber: '',
    kitabName: '',
    fromFasal: '',
    toFasal: '',
    notes: '',
  });
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resetState = () => {
    setStep(1);
    setWorkbookData(null);
    setSelectedSheet('');
    setHeaders([]);
    setRawRows([]);
    setMapping({
      slotNumber: '',
      kitabName: '',
      fromFasal: '',
      toFasal: '',
      notes: '',
    });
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
    setMapping(autoDetectMaqroColumnMapping(extracted.headers));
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
      setErrorMsg(err?.message || 'Gagal membaca file Excel Maqro.');
    } finally {
      setLoadingFile(false);
    }
  };

  const validationResult = useMemo(() => {
    if (step < 2) return null;
    return validateMaqroImportRows({
      rows: rawRows,
      mapping,
      existingTopics,
    });
  }, [existingTopics, mapping, rawRows, step]);

  const handleConfirmImport = async () => {
    if (!validationResult || validationResult.validCount === 0) return;
    setSaving(true);
    try {
      await onImport(validationResult.validRows);
      resetState();
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengimpor data Maqro.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import Materi Maqro 1–30 dari Excel"
      subtitle={
        category
          ? `Tujuan Kategori: ${category.code} — ${category.name}`
          : 'Pilih kategori terlebih dahulu'
      }
      size="xl"
      preventClose={saving}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Tutup
          </Button>
          {step === 2 && (
            <>
              <Button variant="outline" onClick={resetState} disabled={saving}>
                Ganti File
              </Button>
              <Button
                variant="primary"
                onClick={() => setStep(3)}
                disabled={
                  !mapping.slotNumber ||
                  !mapping.kitabName ||
                  !mapping.fromFasal ||
                  !mapping.toFasal
                }
              >
                Pratinjau & Validasi Data
              </Button>
            </>
          )}
          {step === 3 && (
            <>
              <Button variant="outline" onClick={() => setStep(2)} disabled={saving}>
                Kembali ke Pemetaan
              </Button>
              <Button
                variant="primary"
                loading={saving}
                disabled={!validationResult || validationResult.validCount === 0}
                onClick={handleConfirmImport}
              >
                Simpan {validationResult?.validCount || 0} Materi Valid
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-emerald-900">
                  Belum punya format Excel Maqro?
                </p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Unduh template resmi berisi kolom Nomor, Nama Kitab, Dari Fasal, Sampai Fasal,
                  dan Keterangan.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={Download}
                onClick={() => downloadMaqroTemplate(category)}
              >
                Download Template Maqro
              </Button>
            </div>

            <label className="block border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-50/70 transition-colors">
              <FileSpreadsheet className="w-10 h-10 text-emerald-600 mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-slate-800">
                {loadingFile ? 'Membaca workbook Excel...' : 'Pilih file Excel (.xlsx / .xls)'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Berisi daftar nomor 1–30 beserta kitab dan batas fasal soal musabaqoh
              </p>
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFileChange}
                disabled={loadingFile}
              />
            </label>
          </div>
        )}

        {step === 2 && workbookData && (
          <div className="space-y-4">
            {workbookData.sheetNames.length > 1 && (
              <SelectInput
                label="Pilih Worksheet"
                name="sheetName"
                value={selectedSheet}
                onChange={(e) => loadSheetData(workbookData, e.target.value)}
              >
                {workbookData.sheetNames.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectInput>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {[
                { key: 'slotNumber', label: 'Kolom Nomor (1–30)', required: true },
                { key: 'kitabName', label: 'Kolom Nama Kitab', required: true },
                { key: 'fromFasal', label: 'Kolom Dari Fasal', required: true },
                { key: 'toFasal', label: 'Kolom Sampai Fasal', required: true },
                { key: 'notes', label: 'Kolom Keterangan (Opsional)', required: false },
              ].map((field) => (
                <SelectInput
                  key={field.key}
                  label={field.label}
                  required={field.required}
                  value={mapping[field.key]}
                  onChange={(e) =>
                    setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                >
                  <option value="">-- Pilih Kolom --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </SelectInput>
              ))}
            </div>
          </div>
        )}

        {step === 3 && validationResult && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="emerald">
                <CheckCircle2 className="w-3.5 h-3.5" /> Valid: {validationResult.validCount}
              </Badge>
              {validationResult.invalidCount > 0 && (
                <Badge tone="red">
                  <AlertCircle className="w-3.5 h-3.5" /> Gagal: {validationResult.invalidCount}
                </Badge>
              )}
              <span className="text-xs text-slate-500">
                Total {validationResult.totalNonBlankRows} baris diperiksa
              </span>
            </div>

            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Nomor</th>
                    <th className="px-3 py-2 font-semibold">Kitab</th>
                    <th className="px-3 py-2 font-semibold">Dari Fasal</th>
                    <th className="px-3 py-2 font-semibold">Sampai Fasal</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {validationResult.evaluatedRows.map((row) => (
                    <tr key={row.excelRowNumber} className={row.isValid ? '' : 'bg-red-50/50'}>
                      <td className="px-3 py-2 font-bold text-slate-800">
                        {row.slotNumber ? `#${row.slotNumber}` : '-'}
                      </td>
                      <td className="px-3 py-2">{row.kitabName || '-'}</td>
                      <td className="px-3 py-2">{row.fromFasal || '-'}</td>
                      <td className="px-3 py-2">{row.toFasal || '-'}</td>
                      <td className="px-3 py-2">
                        {row.isValid ? (
                          <Badge tone="emerald">Valid</Badge>
                        ) : (
                          <span className="text-red-600 font-medium">{row.errors[0]}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
