import * as XLSX from 'xlsx';
import {
  DEFAULT_EXPORT_FILENAME,
  EXCEL_TEMPLATE_HEADERS,
  MAQRO_TEMPLATE_HEADERS,
  PARTICIPANT_STATUS,
  TOPIC_STATUS,
} from '../utils/constants.js';
import { formatDateTime } from '../utils/date.js';
import {
  normalizeCategoryCode,
  normalizeText,
  validateMaqroTopicInput,
} from '../utils/validation.js';
import { buildParticipantIdentityKey } from './participantService.js';

function detectColumnMappingByAliases(headers = [], aliasMap = {}) {
  const mapping = Object.fromEntries(Object.keys(aliasMap).map((key) => [key, '']));
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    clean: normalizeText(h).toLowerCase(),
  }));

  for (const [field, aliases] of Object.entries(aliasMap)) {
    const exactMatch = normalizedHeaders.find((h) => aliases.includes(h.clean));
    if (exactMatch) {
      mapping[field] = exactMatch.raw;
      continue;
    }
    const partialMatch = normalizedHeaders.find((h) =>
      aliases.some((alias) => h.clean.includes(alias))
    );
    if (partialMatch) {
      mapping[field] = partialMatch.raw;
    }
  }

  return mapping;
}

const MAQRO_HEADER_ALIASES = {
  slotNumber: ['nomor', 'no', 'no.', 'slot', 'nomor kartu', 'no kartu', 'angka'],
  kitabName: ['nama kitab', 'kitab', 'materi kitab', 'judul kitab'],
  fromFasal: ['dari fasal', 'fasal awal', 'mulai fasal', 'awal fasal', 'dari', 'fasal'],
  toFasal: ['sampai fasal', 'fasal akhir', 'hingga fasal', 'batas fasal', 'sampai', 'akhir'],
  notes: ['keterangan', 'catatan', 'ket', 'halaman', 'notes', 'note'],
};

export function autoDetectMaqroColumnMapping(headers = []) {
  return detectColumnMappingByAliases(headers, MAQRO_HEADER_ALIASES);
}

const HEADER_ALIASES = {
  name: ['nama peserta', 'nama', 'peserta', 'nama lengkap', 'name', 'participant'],
  institution: [
    'asal lembaga',
    'lembaga',
    'asal',
    'instansi',
    'pesantren',
    'pondok',
    'utusan',
    'institution',
  ],
  category: ['kategori', 'kode kategori', 'cabang', 'lomba', 'category', 'kode'],
  registrationNumber: [
    'nomor registrasi',
    'no registrasi',
    'no. registrasi',
    'no reg',
    'noreg',
    'registrasi',
    'registration number',
    'reg',
  ],
  notes: ['catatan', 'keterangan', 'ket', 'notes', 'note'],
};

export function autoDetectColumnMapping(headers = []) {
  return detectColumnMappingByAliases(headers, HEADER_ALIASES);
}

/**
 * Membaca file Excel (.xlsx/.xls) menjadi daftar worksheet dan fungsi ekstraksi baris.
 */
export async function parseExcelWorkbook(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('File Excel tidak memiliki worksheet.');
  }

  return {
    fileName: file.name,
    sheetNames: workbook.SheetNames,
    extractSheet(sheetName) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) {
        return { headers: [], rows: [] };
      }
      const matrix = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: '',
        blankrows: true,
      });

      if (matrix.length === 0) {
        return { headers: [], rows: [] };
      }

      // Cari baris header pertama yang memiliki setidaknya 1 sel tidak kosong
      let headerRowIdx = 0;
      while (
        headerRowIdx < matrix.length &&
        matrix[headerRowIdx].every((cell) => normalizeText(cell) === '')
      ) {
        headerRowIdx += 1;
      }

      if (headerRowIdx >= matrix.length) {
        return { headers: [], rows: [] };
      }

      const rawHeaderCells = matrix[headerRowIdx];
      const headers = rawHeaderCells.map((cell, idx) => {
        const text = normalizeText(cell);
        return text || `Kolom_${idx + 1}`;
      });

      const rows = [];
      for (let i = headerRowIdx + 1; i < matrix.length; i += 1) {
        const line = matrix[i] || [];
        const obj = {};
        let hasAnyValue = false;
        headers.forEach((header, colIdx) => {
          const val = line[colIdx] !== undefined && line[colIdx] !== null ? String(line[colIdx]) : '';
          if (normalizeText(val) !== '') {
            hasAnyValue = true;
          }
          obj[header] = val;
        });

        rows.push({
          excelRowNumber: i + 1,
          isBlank: !hasAnyValue,
          raw: obj,
        });
      }

      return { headers, rows };
    },
  };
}

/**
 * Memvalidasi baris data impor Excel sebelum konfirmasi penyimpanan.
 */
export function validateImportRows({
  rows = [],
  mapping = {},
  categories = [],
  existingParticipants = [],
  requireInstitution = true,
  uniqueRegistrationGlobal = false,
}) {
  const categoryByCode = new Map();
  const categoryByName = new Map();

  for (const cat of categories) {
    categoryByCode.set(normalizeCategoryCode(cat.code), cat);
    categoryByName.set(normalizeText(cat.name).toLowerCase(), cat);
  }

  const existingByReg = new Map();
  const existingByIdentity = new Map();

  for (const p of existingParticipants) {
    if (p.registrationNumber) {
      const regMapKey = uniqueRegistrationGlobal
        ? normalizeText(p.registrationNumber).toLowerCase()
        : `${p.categoryId}::${normalizeText(p.registrationNumber).toLowerCase()}`;
      existingByReg.set(regMapKey, p);
    }
    existingByIdentity.set(
      buildParticipantIdentityKey(p.name, p.institution, p.categoryId),
      p
    );
  }

  const fileSeenRegs = new Map();
  const fileSeenIdentities = new Map();

  const evaluatedRows = [];
  const validRows = [];
  const invalidRows = [];
  let blankRowsCount = 0;

  for (const row of rows) {
    if (row.isBlank) {
      blankRowsCount += 1;
      continue;
    }

    const rawName = mapping.name ? row.raw[mapping.name] : '';
    const rawInstitution = mapping.institution ? row.raw[mapping.institution] : '';
    const rawCategory = mapping.category ? row.raw[mapping.category] : '';
    const rawRegNo = mapping.registrationNumber ? row.raw[mapping.registrationNumber] : '';
    const rawNotes = mapping.notes ? row.raw[mapping.notes] : '';

    const name = normalizeText(rawName);
    const institution = normalizeText(rawInstitution);
    const categoryInput = normalizeText(rawCategory);
    const registrationNumber = normalizeText(rawRegNo) || null;
    const notes = normalizeText(rawNotes) || null;

    const rowErrors = [];

    if (!name) {
      rowErrors.push('Nama peserta kosong');
    }

    if (requireInstitution && !institution) {
      rowErrors.push('Asal lembaga wajib diisi');
    }

    let matchedCategory = null;
    if (!categoryInput) {
      rowErrors.push('Kategori wajib diisi');
    } else {
      matchedCategory =
        categoryByCode.get(normalizeCategoryCode(categoryInput)) ||
        categoryByName.get(categoryInput.toLowerCase()) ||
        null;
      if (!matchedCategory) {
        rowErrors.push(`Kategori "${categoryInput}" tidak ditemukan`);
      }
    }

    // Deteksi duplikasi nomor registrasi di dalam file & DB
    if (registrationNumber) {
      const regScopeKey = uniqueRegistrationGlobal
        ? registrationNumber.toLowerCase()
        : `${matchedCategory ? matchedCategory.id : categoryInput.toLowerCase()}::${registrationNumber.toLowerCase()}`;

      if (fileSeenRegs.has(regScopeKey)) {
        rowErrors.push(
          `Nomor registrasi "${registrationNumber}" duplikat dengan baris ${fileSeenRegs.get(regScopeKey)}`
        );
      } else {
        fileSeenRegs.set(regScopeKey, row.excelRowNumber);
      }

      const dbMatch = existingByReg.get(regScopeKey);
      if (dbMatch) {
        rowErrors.push(
          dbMatch.status === PARTICIPANT_STATUS.DRAWN
            ? `No. registrasi sudah terdaftar & SUDAH DIUNDI (${dbMatch.name}) — tidak dapat ditimpa`
            : `No. registrasi "${registrationNumber}" sudah terdaftar di database (${dbMatch.name})`
        );
      }
    }

    // Deteksi duplikasi nama + lembaga + kategori di dalam file & DB
    if (name && matchedCategory) {
      const identityKey = buildParticipantIdentityKey(name, institution, matchedCategory.id);
      if (fileSeenIdentities.has(identityKey)) {
        rowErrors.push(`Duplikat peserta dalam file (sama dengan baris ${fileSeenIdentities.get(identityKey)})`);
      } else {
        fileSeenIdentities.set(identityKey, row.excelRowNumber);
      }

      const dbIdentityMatch = existingByIdentity.get(identityKey);
      if (dbIdentityMatch) {
        rowErrors.push(
          dbIdentityMatch.status === PARTICIPANT_STATUS.DRAWN
            ? `Peserta sudah terdaftar & SUDAH DIUNDI — tidak boleh ditimpa`
            : `Peserta sudah terdaftar pada kategori ${matchedCategory.name}`
        );
      }
    }

    const evaluated = {
      excelRowNumber: row.excelRowNumber,
      name,
      institution,
      categoryInput,
      categoryId: matchedCategory?.id || null,
      categoryName: matchedCategory?.name || categoryInput || '-',
      categoryCode: matchedCategory?.code || '-',
      registrationNumber,
      notes,
      isValid: rowErrors.length === 0,
      errors: rowErrors,
    };

    evaluatedRows.push(evaluated);
    if (evaluated.isValid) {
      validRows.push(evaluated);
    } else {
      invalidRows.push(evaluated);
    }
  }

  return {
    totalNonBlankRows: evaluatedRows.length,
    blankRowsCount,
    validCount: validRows.length,
    invalidCount: invalidRows.length,
    validRows,
    invalidRows,
    evaluatedRows,
  };
}

function autoFitColumns(rows) {
  if (!rows || rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const maxLen = rows.reduce((max, row) => {
      const val = row[key] !== undefined && row[key] !== null ? String(row[key]) : '';
      return Math.max(max, val.length);
    }, key.length);
    return { wch: Math.min(Math.max(maxLen + 3, 10), 48) };
  });
}

function createSheetFromObjects(rows, emptyColumns = []) {
  const source =
    rows.length > 0
      ? rows
      : [Object.fromEntries(emptyColumns.map((col) => [col, '']))];
  const sheet = XLSX.utils.json_to_sheet(source);
  sheet['!cols'] = autoFitColumns(source);
  return sheet;
}

/**
 * Mengunduh template Excel (.xlsx) untuk impor peserta.
 */
export function downloadExcelTemplate(categories = []) {
  const sampleCode1 = categories[0]?.code || 'ULA';
  const sampleCode2 = categories[1]?.code || sampleCode1;

  const templateRows = [
    {
      'Nama Peserta': 'Ahmad Fauzi',
      'Asal Lembaga': 'PP. Miftahul Ulum Panyeppen',
      Kategori: sampleCode1,
      'Nomor Registrasi': 'MQK-001',
      Catatan: 'Contoh baris valid (ganti dengan data peserta)',
    },
    {
      'Nama Peserta': 'Muhammad Zainuddin',
      'Asal Lembaga': 'PP. Darul Hikmah',
      Kategori: sampleCode2,
      'Nomor Registrasi': 'MQK-002',
      Catatan: '',
    },
  ];

  const wb = XLSX.utils.book_new();
  const sheetTemplate = createSheetFromObjects(templateRows, EXCEL_TEMPLATE_HEADERS);
  XLSX.utils.book_append_sheet(wb, sheetTemplate, 'Template Peserta');

  const categoryRefRows = categories.map((c, idx) => ({
    No: idx + 1,
    'Kode Kategori': c.code,
    'Nama Kategori': c.name,
    Keterangan: c.description || '-',
  }));
  const sheetCats = createSheetFromObjects(categoryRefRows, [
    'No',
    'Kode Kategori',
    'Nama Kategori',
    'Keterangan',
  ]);
  XLSX.utils.book_append_sheet(wb, sheetCats, 'Referensi Kategori');

  XLSX.writeFile(wb, 'Template_Import_Peserta_Panyeppen_Spin.xlsx');
}

/**
 * Membuat dan mengekspor workbook Excel sesuai kebutuhan FR-08.
 * Tidak mengubah data sumber di IndexedDB.
 */
export function buildExportWorkbook({
  mode = 'FULL_WORKBOOK',
  categoryId = 'ALL',
  categories = [],
  participants = [],
  drawResults = [],
  dateFormat = 'dd/MM/yyyy HH:mm',
}) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const drawByParticipantId = new Map(drawResults.map((d) => [d.participantId, d]));

  const filterCat = categoryId && categoryId !== 'ALL' ? categoryId : null;
  const targetCategories = filterCat
    ? categories.filter((c) => c.id === filterCat)
    : categories;
  const targetParticipants = filterCat
    ? participants.filter((p) => p.categoryId === filterCat)
    : participants;
  const targetDraws = filterCat
    ? drawResults.filter((d) => d.categoryId === filterCat)
    : drawResults;

  const sortedParticipants = [...targetParticipants].sort((a, b) => {
    const catA = categoryMap.get(a.categoryId)?.name || '';
    const catB = categoryMap.get(b.categoryId)?.name || '';
    const catCmp = catA.localeCompare(catB, 'id');
    if (catCmp !== 0) return catCmp;
    return a.name.localeCompare(b.name, 'id');
  });

  const participantSheetRows = sortedParticipants.map((p, index) => {
    const cat = categoryMap.get(p.categoryId);
    const draw = drawByParticipantId.get(p.id);
    return {
      'No.': index + 1,
      'Nomor Registrasi': p.registrationNumber || '-',
      'Nama Peserta': p.name,
      'Asal Lembaga': p.institution || '-',
      Kategori: cat ? `${cat.name} (${cat.code})` : '-',
      Status: p.status,
      'Nomor Urut': draw ? draw.sequenceNumber : '-',
      'Waktu Pengundian': draw ? formatDateTime(draw.drawnAt, dateFormat) : '-',
      Catatan: p.notes || '-',
    };
  });

  const sortedDraws = [...targetDraws].sort((a, b) => {
    const catA = categoryMap.get(a.categoryId)?.name || '';
    const catB = categoryMap.get(b.categoryId)?.name || '';
    const catCmp = catA.localeCompare(catB, 'id');
    if (catCmp !== 0) return catCmp;
    return a.sequenceNumber - b.sequenceNumber;
  });

  const resultsSheetRows = sortedDraws.map((dr, index) => {
    const p = participantMap.get(dr.participantId);
    const cat = categoryMap.get(dr.categoryId);
    return {
      'No.': index + 1,
      'Nomor Urut': dr.sequenceNumber,
      'Nama Peserta': p?.name || '-',
      'Asal Lembaga': p?.institution || '-',
      'Nomor Registrasi': p?.registrationNumber || '-',
      Kategori: cat ? cat.name : '-',
      'Waktu Pengundian': formatDateTime(dr.drawnAt, dateFormat),
      Operator: dr.drawnBy || '-',
    };
  });

  const recapSheetRows = targetCategories.map((cat, index) => {
    const catParts = participants.filter((p) => p.categoryId === cat.id);
    const drawnCount = catParts.filter((p) => p.status === PARTICIPANT_STATUS.DRAWN).length;
    const pendingCount = catParts.filter((p) => p.status === PARTICIPANT_STATUS.PENDING).length;
    const total = catParts.length;
    const pct = total > 0 ? Math.round((drawnCount / total) * 100) : 0;
    let statusLabel = 'Belum Ada Peserta';
    if (total > 0 && pendingCount === 0) statusLabel = 'Selesai';
    else if (drawnCount > 0) statusLabel = 'Sedang Berjalan';
    else if (total > 0) statusLabel = 'Belum Diundi';

    return {
      'No.': index + 1,
      'Kode Kategori': cat.code,
      'Nama Kategori': cat.name,
      'Total Peserta': total,
      'Sudah Diundi': drawnCount,
      'Belum Diundi': pendingCount,
      'Progres (%)': `${pct}%`,
      Status: statusLabel,
    };
  });

  const wb = XLSX.utils.book_new();

  if (mode === 'FULL_WORKBOOK') {
    XLSX.utils.book_append_sheet(
      wb,
      createSheetFromObjects(participantSheetRows, [
        'No.',
        'Nomor Registrasi',
        'Nama Peserta',
        'Asal Lembaga',
        'Kategori',
        'Status',
        'Nomor Urut',
        'Waktu Pengundian',
        'Catatan',
      ]),
      'Semua Peserta'
    );
    XLSX.utils.book_append_sheet(
      wb,
      createSheetFromObjects(resultsSheetRows, [
        'No.',
        'Nomor Urut',
        'Nama Peserta',
        'Asal Lembaga',
        'Nomor Registrasi',
        'Kategori',
        'Waktu Pengundian',
        'Operator',
      ]),
      'Hasil Pengundian'
    );
    XLSX.utils.book_append_sheet(
      wb,
      createSheetFromObjects(recapSheetRows, [
        'No.',
        'Kode Kategori',
        'Nama Kategori',
        'Total Peserta',
        'Sudah Diundi',
        'Belum Diundi',
        'Progres (%)',
        'Status',
      ]),
      'Rekap Kategori'
    );
  } else if (mode === 'ALL_PARTICIPANTS' || mode === 'PARTICIPANTS_BY_CATEGORY') {
    XLSX.utils.book_append_sheet(
      wb,
      createSheetFromObjects(participantSheetRows, [
        'No.',
        'Nomor Registrasi',
        'Nama Peserta',
        'Asal Lembaga',
        'Kategori',
        'Status',
        'Nomor Urut',
        'Waktu Pengundian',
        'Catatan',
      ]),
      'Peserta'
    );
  } else if (mode === 'RESULTS_BY_CATEGORY' || mode === 'ALL_RESULTS') {
    XLSX.utils.book_append_sheet(
      wb,
      createSheetFromObjects(resultsSheetRows, [
        'No.',
        'Nomor Urut',
        'Nama Peserta',
        'Asal Lembaga',
        'Nomor Registrasi',
        'Kategori',
        'Waktu Pengundian',
        'Operator',
      ]),
      'Hasil Pengundian'
    );
  } else if (mode === 'CATEGORY_RECAP') {
    XLSX.utils.book_append_sheet(
      wb,
      createSheetFromObjects(recapSheetRows, [
        'No.',
        'Kode Kategori',
        'Nama Kategori',
        'Total Peserta',
        'Sudah Diundi',
        'Belum Diundi',
        'Progres (%)',
        'Status',
      ]),
      'Rekap Kategori'
    );
  }

  return wb;
}

export function exportExcelReport(options = {}) {
  const wb = buildExportWorkbook(options);
  const fileName = options.fileName || DEFAULT_EXPORT_FILENAME;
  XLSX.writeFile(wb, fileName);
  return { fileName, sheetNames: wb.SheetNames };
}

/**
 * Mengekspor daftar baris Excel yang gagal validasi agar panitia mudah memperbaikinya.
 */
export function exportInvalidImportRows(invalidRows = [], sourceFileName = 'Import') {
  if (!Array.isArray(invalidRows) || invalidRows.length === 0) {
    throw new Error('Tidak ada baris gagal untuk diekspor.');
  }

  const rows = invalidRows.map((row) => ({
    'Baris Excel': row.excelRowNumber,
    'Nama Peserta': row.name || '',
    'Asal Lembaga': row.institution || '',
    Kategori: row.categoryInput || row.categoryName || '',
    'Nomor Registrasi': row.registrationNumber || '',
    Catatan: row.notes || '',
    'Alasan Gagal': Array.isArray(row.errors) ? row.errors.join('; ') : '',
  }));

  const wb = XLSX.utils.book_new();
  const ws = createSheetFromObjects(rows, [
    'Baris Excel',
    'Nama Peserta',
    'Asal Lembaga',
    'Kategori',
    'Nomor Registrasi',
    'Catatan',
    'Alasan Gagal',
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Baris Gagal Impor');

  const cleanBase = String(sourceFileName || 'Import').replace(/\.[^.]+$/, '');
  const fileName = `Baris_Gagal_${cleanBase}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return { fileName, count: rows.length };
}

/**
 * Mengunduh template Excel (.xlsx) untuk impor materi Maqro 1–30.
 */
export function downloadMaqroTemplate(category = null) {
  const templateRows = [
    {
      Nomor: 1,
      'Nama Kitab': 'Fathul Qorib',
      'Dari Fasal': 'Fasal Syarat Wajib Sholat',
      'Sampai Fasal': 'Fasal Syarat Sah Sholat',
      Keterangan: 'Hal. 12 s.d. Hal. 14',
    },
    {
      Nomor: 2,
      'Nama Kitab': 'Fathul Qorib',
      'Dari Fasal': 'Fasal Rukun Sholat',
      'Sampai Fasal': 'Fasal Sunnah-Sunnah Sebelum Sholat',
      Keterangan: 'Hal. 14 s.d. Hal. 17',
    },
    {
      Nomor: 3,
      'Nama Kitab': 'Fathul Qorib',
      'Dari Fasal': 'Fasal Hal-Hal yang Membatalkan Sholat',
      'Sampai Fasal': 'Fasal Sujud Sahwi',
      Keterangan: 'Hal. 18 s.d. Hal. 20',
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = createSheetFromObjects(templateRows, MAQRO_TEMPLATE_HEADERS);
  XLSX.utils.book_append_sheet(wb, ws, 'Template Maqro');

  const safeCode = category?.code ? `_${normalizeCategoryCode(category.code)}` : '';
  const fileName = `Template_Maqro_Kitab${safeCode}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return { fileName };
}

/**
 * Memvalidasi baris impor Excel Maqro sebelum disimpan ke kategori aktif.
 */
export function validateMaqroImportRows({ rows = [], mapping = {}, existingTopics = [] }) {
  const existingBySlot = new Map(existingTopics.map((t) => [t.slotNumber, t]));
  const seenSlots = new Map();
  const evaluatedRows = [];
  const validRows = [];
  const invalidRows = [];
  let blankRowsCount = 0;

  for (const row of rows) {
    if (row.isBlank) {
      blankRowsCount += 1;
      continue;
    }

    const rawSlot = mapping.slotNumber ? row.raw[mapping.slotNumber] : '';
    const rawKitab = mapping.kitabName ? row.raw[mapping.kitabName] : '';
    const rawFrom = mapping.fromFasal ? row.raw[mapping.fromFasal] : '';
    const rawTo = mapping.toFasal ? row.raw[mapping.toFasal] : '';
    const rawNotes = mapping.notes ? row.raw[mapping.notes] : '';

    const parsedSlot = Number(normalizeText(rawSlot));
    const validation = validateMaqroTopicInput({
      slotNumber: parsedSlot,
      kitabName: rawKitab,
      fromFasal: rawFrom,
      toFasal: rawTo,
      notes: rawNotes,
    });

    const rowErrors = Object.values(validation.errors);

    if (Number.isInteger(parsedSlot) && parsedSlot >= 1) {
      if (seenSlots.has(parsedSlot)) {
        rowErrors.push(
          `Duplikat nomor kartu #${parsedSlot} dalam file (sama dengan baris ${seenSlots.get(parsedSlot)})`
        );
      } else {
        seenSlots.set(parsedSlot, row.excelRowNumber);
      }

      const dbExisting = existingBySlot.get(parsedSlot);
      if (dbExisting && dbExisting.status === TOPIC_STATUS.OPENED) {
        rowErrors.push(
          `Nomor #${parsedSlot} sudah berstatus DIBUKA di panggung — reset papan terlebih dahulu sebelum menimpa`
        );
      }
    }

    const evaluated = {
      excelRowNumber: row.excelRowNumber,
      slotNumber: Number.isInteger(parsedSlot) ? parsedSlot : null,
      kitabName: validation.normalized.kitabName,
      fromFasal: validation.normalized.fromFasal,
      toFasal: validation.normalized.toFasal,
      notes: validation.normalized.notes,
      isValid: rowErrors.length === 0,
      errors: rowErrors,
    };

    evaluatedRows.push(evaluated);
    if (evaluated.isValid) {
      validRows.push(evaluated);
    } else {
      invalidRows.push(evaluated);
    }
  }

  return {
    totalNonBlankRows: evaluatedRows.length,
    blankRowsCount,
    validCount: validRows.length,
    invalidCount: invalidRows.length,
    validRows,
    invalidRows,
    evaluatedRows,
  };
}

/**
 * Mengekspor daftar Maqro 1..N beserta riwayat pilihan panggung ke Excel (.xlsx).
 */
export function exportMaqroExcel({
  category,
  topics = [],
  selections = [],
  participants = [],
  dateFormat = 'dd/MM/yyyy HH:mm',
  fileName,
}) {
  const participantMap = new Map(participants.map((p) => [p.id, p]));

  const topicRows = [...topics]
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((topic) => {
      const opener = topic.openedByParticipantId
        ? participantMap.get(topic.openedByParticipantId)
        : null;
      return {
        Nomor: topic.slotNumber,
        'Nama Kitab': topic.kitabName || '-',
        'Dari Fasal': topic.fromFasal || '-',
        'Sampai Fasal': topic.toFasal || '-',
        Status: topic.status === TOPIC_STATUS.OPENED ? 'Sudah Dibuka' : 'Tersedia (Tertutup)',
        'Peserta Pembuka': opener ? opener.name : '-',
        'Waktu Dibuka': topic.openedAt ? formatDateTime(topic.openedAt, dateFormat) : '-',
        Keterangan: topic.notes || '-',
      };
    });

  const selectionRows = [...selections].map((sel, index) => ({
    'No.': index + 1,
    'Nomor Maqro': sel.slotNumber,
    'Nama Kitab': sel.kitabName || '-',
    'Dari Fasal': sel.fromFasal || '-',
    'Sampai Fasal': sel.toFasal || '-',
    'No. Urut Undian': sel.drawSequenceNumber ? `#${sel.drawSequenceNumber}` : '-',
    'Nama Peserta': sel.participantName || 'Peserta Panggung',
    'Asal Lembaga': sel.participantInstitution || '-',
    'Waktu Dipilih': sel.selectedAt ? formatDateTime(sel.selectedAt, dateFormat) : '-',
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    createSheetFromObjects(topicRows, [
      'Nomor',
      'Nama Kitab',
      'Dari Fasal',
      'Sampai Fasal',
      'Status',
      'Peserta Pembuka',
      'Waktu Dibuka',
      'Keterangan',
    ]),
    'Daftar Soal Maqro'
  );

  XLSX.utils.book_append_sheet(
    wb,
    createSheetFromObjects(selectionRows, [
      'No.',
      'Nomor Maqro',
      'Nama Kitab',
      'Dari Fasal',
      'Sampai Fasal',
      'No. Urut Undian',
      'Nama Peserta',
      'Asal Lembaga',
      'Waktu Dipilih',
    ]),
    'Riwayat Pilihan'
  );

  const safeCode = category?.code ? `_${normalizeCategoryCode(category.code)}` : '';
  const finalFileName = fileName || `Maqro_Kitab${safeCode}_2_Abad_Panyeppen.xlsx`;
  XLSX.writeFile(wb, finalFileName);
  return { fileName: finalFileName, sheetNames: wb.SheetNames };
}
