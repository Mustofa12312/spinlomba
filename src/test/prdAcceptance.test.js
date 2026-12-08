import * as XLSX from 'xlsx';
import { describe, expect, it, vi } from 'vitest';
import db from '../database/db.js';
import {
  createCategory,
  deleteCategory,
  getAllCategoriesWithStats,
  updateCategory,
} from '../services/categoryService.js';
import {
  bulkDeletePendingParticipants,
  bulkImportParticipants,
  createParticipant,
  deleteParticipant,
  updateParticipant,
} from '../services/participantService.js';
import {
  applyDrawCorrection,
  drawParticipant,
  getDrawHistory,
  getDrawResultsWithDetails,
  previewCorrectionImpact,
  resetDrawResults,
} from '../services/drawService.js';
import {
  autoDetectColumnMapping,
  autoDetectMaqroColumnMapping,
  buildExportWorkbook,
  parseExcelWorkbook,
  validateImportRows,
  validateMaqroImportRows,
} from '../services/excelService.js';
import {
  applyKitabNameToCategory,
  bulkImportMaqroTopics,
  generateMaqroSlots,
  getMaqroTopicsByCategory,
  getTopicSelectionsByCategory,
  openMaqroSlot,
  resetMaqroBoard,
  resetSingleMaqroSlot,
  shuffleMaqroContents,
  upsertMaqroTopic,
} from '../services/maqroService.js';
import { hasArabicScript, resolveTextDirection } from '../utils/arabic.js';
import {
  createBackupPayload,
  parseAndValidateBackupFile,
  restoreFromBackupData,
} from '../services/backupService.js';
import {
  disableAppPin,
  setAppPin,
  updateSettings,
  verifyAppPin,
  verifyRecoveryAndDisablePin,
} from '../services/settingsService.js';
import { secureRandomInt } from '../utils/random.js';
import {
  APP_NAME,
  CORRECTION_MODES,
  CORRECTION_TYPES,
  PARTICIPANT_STATUS,
  SCHEMA_VERSION,
  TOPIC_STATUS,
} from '../utils/constants.js';

function createExcelFileFromRows(sheetName, aoaRows) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoaRows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new File([buffer], 'peserta_test.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

describe('Panyeppen — Skenario Penerimaan PRD (TC-01 s.d. TC-20 & Aturan Bisnis)', () => {
  it('TC-01 & TC-02: Membuat kategori berhasil dan kode kategori duplikat ditolak', async () => {
    const cat = await createCategory({
      code: 'ula',
      name: 'Musabaqoh Ula',
      description: 'Kitab Fathul Qorib',
    });

    expect(cat.code).toBe('ULA');
    expect(cat.name).toBe('Musabaqoh Ula');

    const stored = await db.categories.toArray();
    expect(stored).toHaveLength(1);

    // TC-02: duplikat kode (termasuk huruf kecil) harus ditolak
    await expect(
      createCategory({
        code: 'ULA',
        name: 'Kategori Duplikat',
      })
    ).rejects.toThrow(/sudah digunakan/i);

    await expect(
      createCategory({
        code: 'ula',
        name: 'Kategori Duplikat Case',
      })
    ).rejects.toThrow(/sudah digunakan/i);
  });

  it('TC-03 & TC-04: Menambahkan peserta berhasil dan peserta tanpa nama ditolak', async () => {
    const cat = await createCategory({ code: 'WUSTHO', name: 'Wustho' });

    const p = await createParticipant({
      name: 'Ahmad Fauzi',
      institution: 'PP. Miftahul Ulum Panyeppen',
      categoryId: cat.id,
      registrationNumber: 'REG-001',
    });

    expect(p.status).toBe(PARTICIPANT_STATUS.PENDING);
    expect(p.categoryId).toBe(cat.id);

    // TC-04: Nama kosong ditolak
    await expect(
      createParticipant({
        name: '   ',
        institution: 'PP. Al-Hidayah',
        categoryId: cat.id,
      })
    ).rejects.toThrow(/nama peserta wajib/i);

    // Default requireInstitution = true menolak lembaga kosong
    await expect(
      createParticipant({
        name: 'Zainal Abidin',
        institution: '',
        categoryId: cat.id,
      })
    ).rejects.toThrow(/asal lembaga wajib/i);
  });

  it('TC-05 & TC-06: Import Excel valid berhasil; kategori tidak dikenal, kosong, dan duplikat ditandai gagal tanpa menimpa peserta DRAWN', async () => {
    const catUla = await createCategory({ code: 'ULA', name: 'Fathul Qorib' });
    const existingDrawn = await createParticipant({
      name: 'Peserta Sudah Diundi',
      institution: 'PP. Panyeppen',
      categoryId: catUla.id,
      registrationNumber: 'MQK-999',
    });
    await drawParticipant(catUla.id);

    const file = createExcelFileFromRows('Data Peserta', [
      ['Nama Peserta', 'Asal Lembaga', 'Kategori', 'Nomor Registrasi', 'Catatan'],
      ['Muhammad Ali', 'PP. Darussalam', 'ULA', 'MQK-101', ''],
      ['Abdullah', 'PP. Nurul Jadid', 'Fathul Qorib', 'MQK-102', ''], // match by category name
      ['', 'PP. Kosong Nama', 'ULA', 'MQK-103', ''], // TC-06: nama kosong
      ['Budi Santoso', 'PP. Mawar', 'KATEGORI_GAIB', 'MQK-104', ''], // TC-06: kategori tidak dikenal
      ['Muhammad Ali', 'PP. Darussalam', 'ULA', 'MQK-101', ''], // duplikat dalam file
      ['Peserta Sudah Diundi', 'PP. Panyeppen', 'ULA', 'MQK-999', ''], // BR-14: tidak boleh menimpa DRAWN
      ['', '', '', '', ''], // baris kosong
    ]);

    const workbook = await parseExcelWorkbook(file);
    expect(workbook.sheetNames).toContain('Data Peserta');

    const { headers, rows } = workbook.extractSheet('Data Peserta');
    const mapping = autoDetectColumnMapping(headers);
    expect(mapping.name).toBe('Nama Peserta');
    expect(mapping.institution).toBe('Asal Lembaga');
    expect(mapping.category).toBe('Kategori');
    expect(mapping.registrationNumber).toBe('Nomor Registrasi');

    const existingParticipants = await db.participants.toArray();
    const report = validateImportRows({
      rows,
      mapping,
      categories: [catUla],
      existingParticipants,
      requireInstitution: true,
    });

    expect(report.blankRowsCount).toBe(1);
    expect(report.validCount).toBe(2);
    expect(report.invalidCount).toBe(4);

    // Pastikan konfirmasi eksplisit baru menyimpan data valid
    const importResult = await bulkImportParticipants(report.validRows, {
      fileName: file.name,
      sheetName: 'Data Peserta',
      invalidCount: report.invalidCount,
    });
    expect(importResult.insertedCount).toBe(2);

    // Pastikan peserta yang sudah DRAWN tidak berubah statusnya
    const reloadedDrawn = await db.participants.get(existingDrawn.id);
    expect(reloadedDrawn.status).toBe(PARTICIPANT_STATUS.DRAWN);
  });

  it('TC-07 s.d. TC-12: Spin satu peserta, nomor urut 1..N per kategori terpisah, tidak terpilih dua kali, kategori kosong & selesai', async () => {
    const catA = await createCategory({ code: 'CAT-A', name: 'Kategori A' });
    const catB = await createCategory({ code: 'CAT-B', name: 'Kategori B' });
    const catEmpty = await createCategory({ code: 'EMPTY', name: 'Kategori Kosong' });

    // TC-11: Kategori tanpa peserta -> NO_CANDIDATES, tidak menulis hasil
    const emptyRes = await drawParticipant(catEmpty.id);
    expect(emptyRes.status).toBe('NO_CANDIDATES');
    expect(await db.drawResults.count()).toBe(0);

    // TC-08: Kategori dengan tepat 1 peserta -> mendapat nomor 1
    const single = await createParticipant({
      name: 'Peserta Tunggal',
      institution: 'PP. Panyeppen',
      categoryId: catA.id,
    });
    const resA1 = await drawParticipant(catA.id);
    expect(resA1.status).toBe('SUCCESS');
    expect(resA1.drawResult.sequenceNumber).toBe(1);
    expect(resA1.participant.id).toBe(single.id);
    expect(resA1.remainingPendingCount).toBe(0);

    // TC-12: Semua peserta selesai
    const afterComplete = await drawParticipant(catA.id);
    expect(afterComplete.status).toBe('NO_CANDIDATES');

    // TC-09 & TC-10: Kategori B berisi 5 peserta -> nomor dimulai dari 1 lagi, tidak pernah ganda
    const namesB = ['Peserta 1', 'Peserta 2', 'Peserta 3', 'Peserta 4', 'Peserta 5'];
    for (const name of namesB) {
      await createParticipant({
        name,
        institution: 'PP. Sumber Batu',
        categoryId: catB.id,
      });
    }

    const drawnIdsB = new Set();
    const sequencesB = [];
    for (let i = 0; i < namesB.length; i += 1) {
      const spin = await drawParticipant(catB.id);
      expect(spin.status).toBe('SUCCESS');
      expect(drawnIdsB.has(spin.participant.id)).toBe(false);
      drawnIdsB.add(spin.participant.id);
      sequencesB.push(spin.drawResult.sequenceNumber);
    }

    expect(sequencesB).toEqual([1, 2, 3, 4, 5]);
    expect(drawnIdsB.size).toBe(5);

    const catStats = await getAllCategoriesWithStats();
    const statA = catStats.find((c) => c.id === catA.id);
    const statB = catStats.find((c) => c.id === catB.id);
    expect(statA.isComplete).toBe(true);
    expect(statB.isComplete).toBe(true);
    expect(statB.pendingCount).toBe(0);
  });

  it('TC-14: Klik Spin berulang secara paralel tidak menghasilkan hasil ganda', async () => {
    const cat = await createCategory({ code: 'LOCK', name: 'Uji Lock' });
    await createParticipant({
      name: 'Kandidat Satu',
      institution: 'PP. Panyeppen',
      categoryId: cat.id,
    });
    await createParticipant({
      name: 'Kandidat Dua',
      institution: 'PP. Panyeppen',
      categoryId: cat.id,
    });

    const [r1, r2, r3] = await Promise.allSettled([
      drawParticipant(cat.id),
      drawParticipant(cat.id),
      drawParticipant(cat.id),
    ]);

    const fulfilled = [r1, r2, r3].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2, r3].filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
    expect(await db.drawResults.where('categoryId').equals(cat.id).count()).toBe(1);
  });

  it('TC-13, TC-15, TC-16, TC-17, TC-18, TC-20: Persistensi, Export Excel, Backup JSON, dan Restore Aman', async () => {
    const cat = await createCategory({ code: 'ULYA', name: 'Ulya' });
    const p1 = await createParticipant({
      name: 'Syahid',
      institution: 'PP. Panyeppen',
      categoryId: cat.id,
      registrationNumber: 'U-01',
    });
    const p2 = await createParticipant({
      name: 'Fathur',
      institution: 'PP. Al-Mubarok',
      categoryId: cat.id,
      registrationNumber: 'U-02',
    });

    await drawParticipant(cat.id);

    // TC-15: Export Excel workbook (3 sheets) tidak mengubah data sumber
    const [cats, parts, draws] = await Promise.all([
      db.categories.toArray(),
      db.participants.toArray(),
      db.drawResults.toArray(),
    ]);
    const wb = buildExportWorkbook({
      mode: 'FULL_WORKBOOK',
      categories: cats,
      participants: parts,
      drawResults: draws,
    });
    expect(wb.SheetNames).toEqual(['Semua Peserta', 'Hasil Pengundian', 'Rekap Kategori']);
    const hasilRows = XLSX.utils.sheet_to_json(wb.Sheets['Hasil Pengundian']);
    expect(hasilRows).toHaveLength(1);
    expect(hasilRows[0]['Nomor Urut']).toBe(1);

    // TC-16: Backup JSON mencakup seluruh data
    const backup = await createBackupPayload();
    expect(backup.appName).toBe(APP_NAME);
    expect(backup.schemaVersion).toBe(SCHEMA_VERSION);
    expect(backup.categories).toHaveLength(1);
    expect(backup.participants).toHaveLength(2);
    expect(backup.drawResults).toHaveLength(1);
    expect(backup.auditLogs.length).toBeGreaterThanOrEqual(4);

    // TC-18: File rusak / invalid ditolak tanpa merusak data aktif
    const corruptFile = new File(['{ json tidak lengkap '], 'rusak.json', {
      type: 'application/json',
    });
    const corruptValidation = await parseAndValidateBackupFile(corruptFile);
    expect(corruptValidation.valid).toBe(false);
    expect(corruptValidation.errors.length).toBeGreaterThan(0);

    const invalidRelationBackup = {
      ...backup,
      participants: [
        {
          id: 'p-bad',
          name: 'Orphan',
          institution: 'X',
          categoryId: 'kategori-tidak-ada',
          status: 'PENDING',
        },
      ],
    };
    await expect(restoreFromBackupData(invalidRelationBackup)).rejects.toThrow();
    // Pastikan data sebelum restore yang gagal tetap utuh
    expect(await db.participants.count()).toBe(2);
    expect(await db.drawResults.count()).toBe(1);

    // TC-17: Ubah/hapus DB lalu Restore backup valid memulihkan data
    await drawParticipant(cat.id); // sekarang ada 2 hasil
    expect(await db.drawResults.count()).toBe(2);

    const restoreSummary = await restoreFromBackupData(backup, {
      sourceFileName: 'backup_valid.json',
    });
    expect(restoreSummary.categoriesCount).toBe(1);
    expect(restoreSummary.participantsCount).toBe(2);
    expect(restoreSummary.drawResultsCount).toBe(1);

    // TC-13 & TC-20: Re-open DB instance / query ulang memastikan data tetap persis sama
    const restoredResults = await getDrawResultsWithDetails(cat.id);
    expect(restoredResults).toHaveLength(1);
    expect([p1.id, p2.id]).toContain(restoredResults[0].participantId);
  });

  it('TC-19: Koreksi hasil (batal & rapatkan urutan, substitusi peserta, pindah kategori) menjaga konsistensi dan audit log', async () => {
    const cat1 = await createCategory({ code: 'C1', name: 'Cabang 1' });
    const cat2 = await createCategory({ code: 'C2', name: 'Cabang 2' });

    const created = [];
    for (let i = 1; i <= 4; i += 1) {
      created.push(
        await createParticipant({
          name: `Peserta ${i}`,
          institution: 'PP. Panyeppen',
          categoryId: cat1.id,
        })
      );
    }

    // Undi 3 peserta sehingga #1, #2, #3 terisi dan 1 peserta masih PENDING
    await drawParticipant(cat1.id);
    await drawParticipant(cat1.id);
    await drawParticipant(cat1.id);

    const resultsBefore = await getDrawResultsWithDetails(cat1.id);
    expect(resultsBefore.map((r) => r.sequenceNumber)).toEqual([1, 2, 3]);

    const secondResult = resultsBefore.find((r) => r.sequenceNumber === 2);
    const thirdResult = resultsBefore.find((r) => r.sequenceNumber === 3);

    // Koreksi tanpa alasan harus ditolak
    await expect(
      applyDrawCorrection(secondResult.id, {
        type: CORRECTION_TYPES.CANCEL_TO_PENDING,
        reason: '',
        sequenceMode: CORRECTION_MODES.REORDER_CONTIGUOUS,
      })
    ).rejects.toThrow(/alasan koreksi wajib/i);

    // Preview dampak koreksi harus mendeteksi #3 -> #2
    const preview = await previewCorrectionImpact(secondResult.id, {
      type: CORRECTION_TYPES.CANCEL_TO_PENDING,
      sequenceMode: CORRECTION_MODES.REORDER_CONTIGUOUS,
    });
    expect(preview.affectedReorders).toHaveLength(1);
    expect(preview.affectedReorders[0].oldSequence).toBe(3);
    expect(preview.affectedReorders[0].newSequence).toBe(2);

    // Terapkan pembatalan #2 & rapatkan urutan
    await applyDrawCorrection(secondResult.id, {
      type: CORRECTION_TYPES.CANCEL_TO_PENDING,
      reason: 'Salah input peserta menurut berita acara panitia',
      sequenceMode: CORRECTION_MODES.REORDER_CONTIGUOUS,
    });

    const resultsAfterCancel = await getDrawResultsWithDetails(cat1.id);
    expect(resultsAfterCancel).toHaveLength(2);
    expect(resultsAfterCancel.map((r) => r.sequenceNumber)).toEqual([1, 2]);
    const shiftedThird = resultsAfterCancel.find(
      (r) => r.participantId === thirdResult.participantId
    );
    expect(shiftedThird.sequenceNumber).toBe(2);

    // Cek history dan audit log mencatat pembatalan DAN pergeseran nomor
    const history = await getDrawHistory(cat1.id);
    expect(history.some((h) => h.status === 'CANCELLED')).toBe(true);
    expect(history.some((h) => h.status === 'RENUMBERED')).toBe(true);

    // Uji substitusi peserta pada nomor urut #1
    const pendingPool = (await db.participants.where('categoryId').equals(cat1.id).toArray()).filter(
      (p) => p.status === PARTICIPANT_STATUS.PENDING
    );
    expect(pendingPool.length).toBeGreaterThanOrEqual(1);

    const firstResult = resultsAfterCancel.find((r) => r.sequenceNumber === 1);
    await applyDrawCorrection(firstResult.id, {
      type: CORRECTION_TYPES.REPLACE_PARTICIPANT,
      replacementParticipantId: pendingPool[0].id,
      reason: 'Pertukaran peserta yang sah disetujui panitia',
    });

    const resultsAfterReplace = await getDrawResultsWithDetails(cat1.id);
    const updatedFirst = resultsAfterReplace.find((r) => r.sequenceNumber === 1);
    expect(updatedFirst.participantId).toBe(pendingPool[0].id);

    // Uji pindah kategori melalui koreksi
    await applyDrawCorrection(updatedFirst.id, {
      type: CORRECTION_TYPES.MOVE_CATEGORY,
      targetCategoryId: cat2.id,
      sequenceMode: CORRECTION_MODES.REORDER_CONTIGUOUS,
      reason: 'Peserta seharusnya masuk Cabang 2',
    });

    const movedParticipant = await db.participants.get(pendingPool[0].id);
    expect(movedParticipant.categoryId).toBe(cat2.id);
    expect(movedParticipant.status).toBe(PARTICIPANT_STATUS.PENDING);
  });

  it('Proteksi relasi kategori & peserta yang sudah diundi (FR-02, FR-03) + Simulasi kegagalan transaksi', async () => {
    const cat1 = await createCategory({ code: 'P1', name: 'Proteksi 1' });
    const cat2 = await createCategory({ code: 'P2', name: 'Proteksi 2' });
    const part = await createParticipant({
      name: 'Santri Uji',
      institution: 'PP. Panyeppen',
      categoryId: cat1.id,
    });

    await drawParticipant(cat1.id);

    // Peserta DRAWN tidak boleh dihapus langsung atau dipindah kategori langsung
    await expect(deleteParticipant(part.id)).rejects.toThrow(/tidak boleh dihapus langsung/i);
    await expect(
      updateParticipant(part.id, {
        name: part.name,
        institution: part.institution,
        categoryId: cat2.id,
      })
    ).rejects.toThrow(/tidak boleh diubah kategorinya/i);

    // Kategori terpakai tidak boleh dihapus langsung tanpa prosedur cascade
    await expect(deleteCategory(cat1.id)).rejects.toThrow(/tidak dapat dihapus langsung/i);

    // Cascade dengan kode konfirmasi salah ditolak
    await expect(
      deleteCategory(cat1.id, { cascade: true, confirmCode: 'SALAH' })
    ).rejects.toThrow(/konfirmasi kode/i);

    // Cascade dengan kode konfirmasi benar berhasil & mencatat drawHistory
    const cascadeRes = await deleteCategory(cat1.id, {
      cascade: true,
      confirmCode: 'P1',
      reason: 'Pembersihan uji coba',
    });
    expect(cascadeRes.deleted).toBe(true);
    expect(cascadeRes.cascade).toBe(true);

    // Simulasi kegagalan transaksi saat Spin (Section 18.1)
    const pFail = await createParticipant({
      name: 'Peserta Rollback',
      institution: 'PP. Panyeppen',
      categoryId: cat2.id,
    });
    const addSpy = vi.spyOn(db.drawResults, 'add').mockRejectedValueOnce(new Error('Disk penuh'));
    await expect(drawParticipant(cat2.id)).rejects.toThrow('Disk penuh');
    addSpy.mockRestore();

    // Pastikan status peserta tetap PENDING dan tidak ada hasil tersimpan
    const pAfterFail = await db.participants.get(pFail.id);
    expect(pAfterFail.status).toBe(PARTICIPANT_STATUS.PENDING);
    expect(await db.drawResults.where('categoryId').equals(cat2.id).count()).toBe(0);
  });

  it('Simulasi Acara Skala Penuh (Section 18.1): 90 peserta di 3 kategori, random crypto, & verifikasi PIN', async () => {
    const categories = [
      await createCategory({ code: 'ULA', name: 'MQK Ula' }),
      await createCategory({ code: 'WUSTHO', name: 'MQK Wustho' }),
      await createCategory({ code: 'ULYA', name: 'MQK Ulya' }),
    ];

    for (const cat of categories) {
      for (let i = 1; i <= 30; i += 1) {
        await createParticipant({
          name: `Peserta ${cat.code} ${i}`,
          institution: `PP. Cabang ${i}`,
          categoryId: cat.id,
          registrationNumber: `${cat.code}-${String(i).padStart(3, '0')}`,
        });
      }
    }

    for (const cat of categories) {
      for (let i = 1; i <= 30; i += 1) {
        const res = await drawParticipant(cat.id);
        expect(res.status).toBe('SUCCESS');
        expect(res.drawResult.sequenceNumber).toBe(i);
      }
      const extra = await drawParticipant(cat.id);
      expect(extra.status).toBe('NO_CANDIDATES');
    }

    expect(await db.drawResults.count()).toBe(90);

    // Verifikasi distribusi randomizer & batas indeks
    for (let i = 0; i < 50; i += 1) {
      const idx = secureRandomInt(7);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(7);
    }

    // Verifikasi PIN lokal opsional
    await setAppPin('2468');
    expect(await verifyAppPin('2468')).toBe(true);
    expect(await verifyAppPin('0000')).toBe(false);
    await disableAppPin();
    expect(await verifyAppPin('anything')).toBe(true);
  });

  it('Reset Hasil Pengundian per kategori maupun seluruh kategori mengembalikan status PENDING dan mencatat histori serta audit log', async () => {
    const catA = await createCategory({ code: 'RA', name: 'Reset A' });
    const catB = await createCategory({ code: 'RB', name: 'Reset B' });

    await createParticipant({ name: 'A1', institution: 'PP. A', categoryId: catA.id });
    await createParticipant({ name: 'A2', institution: 'PP. A', categoryId: catA.id });
    await createParticipant({ name: 'B1', institution: 'PP. B', categoryId: catB.id });

    await drawParticipant(catA.id);
    await drawParticipant(catA.id);
    await drawParticipant(catB.id);

    // Reset tanpa alasan harus ditolak
    await expect(
      resetDrawResults({ categoryId: catA.id, reason: '' })
    ).rejects.toThrow(/alasan reset wajib/i);

    // Reset khusus kategori A saja tidak boleh menyentuh kategori B
    const resetARes = await resetDrawResults({
      categoryId: catA.id,
      reason: 'Ulangi pengundian simulasi kategori A',
    });
    expect(resetARes.resetCount).toBe(2);
    expect(await db.drawResults.where('categoryId').equals(catA.id).count()).toBe(0);
    expect(await db.drawResults.where('categoryId').equals(catB.id).count()).toBe(1);

    const catAParticipants = await db.participants.where('categoryId').equals(catA.id).toArray();
    expect(catAParticipants.every((p) => p.status === PARTICIPANT_STATUS.PENDING)).toBe(true);

    // Spin ulang kategori A harus dimulai kembali dari nomor 1
    const respinA = await drawParticipant(catA.id);
    expect(respinA.drawResult.sequenceNumber).toBe(1);

    // Reset seluruh kategori
    const resetAllRes = await resetDrawResults({
      categoryId: 'ALL',
      reason: 'Reset penuh sebelum acara resmi dimulai',
    });
    expect(resetAllRes.resetCount).toBe(2);
    expect(await db.drawResults.count()).toBe(0);

    const history = await getDrawHistory('ALL');
    expect(history.filter((h) => h.correctionType === 'RESET_RESULTS')).toHaveLength(4);
  });

  it('Hapus massal PENDING melindungi peserta DRAWN, nomor registrasi per kategori vs global, dan pemulihan PIN', async () => {
    const cat1 = await createCategory({ code: 'K1', name: 'Kategori 1' });
    const cat2 = await createCategory({ code: 'K2', name: 'Kategori 2' });

    const p1 = await createParticipant({
      name: 'Santri Satu',
      institution: 'PP. A',
      categoryId: cat1.id,
      registrationNumber: '001',
    });
    const p2 = await createParticipant({
      name: 'Santri Dua',
      institution: 'PP. B',
      categoryId: cat1.id,
      registrationNumber: '002',
    });
    // Default uniqueRegistrationGlobal = false mengizinkan 001 dipakai pada kategori berbeda
    const p3 = await createParticipant({
      name: 'Santri Cabang Lain',
      institution: 'PP. C',
      categoryId: cat2.id,
      registrationNumber: '001',
    });

    // Duplikat 001 dalam kategori yang sama tetap ditolak
    await expect(
      createParticipant({
        name: 'Santri Duplikat',
        institution: 'PP. D',
        categoryId: cat1.id,
        registrationNumber: '001',
      })
    ).rejects.toThrow(/sudah digunakan/i);

    // Jika mode global diaktifkan, nomor registrasi lintas kategori ditolak
    await updateSettings({ uniqueRegistrationGlobal: true });
    await expect(
      createParticipant({
        name: 'Santri Global Dup',
        institution: 'PP. E',
        categoryId: cat2.id,
        registrationNumber: '002',
      })
    ).rejects.toThrow(/sudah terdaftar/i);

    // Undi cat2 agar p3 berstatus DRAWN, lalu uji bulk delete tidak menghapus p3
    await drawParticipant(cat2.id);
    const bulkRes = await bulkDeletePendingParticipants([p1.id, p2.id, p3.id]);
    expect(bulkRes.deletedCount).toBe(2);
    expect(bulkRes.blockedDrawnCount).toBe(1);
    expect(await db.participants.get(p3.id)).toBeDefined();

    // Uji Kode Pemulihan Lupa PIN
    const pinResult = await setAppPin('4321');
    expect(pinResult.recoveryCode).toMatch(/^PS-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(await verifyRecoveryAndDisablePin('PS-SALAH-0000')).toBe(false);
    expect(await verifyRecoveryAndDisablePin(pinResult.recoveryCode)).toBe(true);
    const currentSettings = await db.settings.get('app_settings');
    expect(currentSettings.pinEnabled).toBe(false);
  });

  it('Maqro Kitab (1–30): buat 30 slot, atur fasal Dari–Sampai, acak CSPRNG, buka kartu, dan reset papan', async () => {
    const cat = await createCategory({ code: 'MQK', name: 'Musabaqoh Qiroatul Kitab' });
    const p1 = await createParticipant({
      name: 'Santri Pembuka 1',
      institution: 'PP. Miftahul Ulum',
      categoryId: cat.id,
      registrationNumber: 'MQK-01',
    });
    const draw = await drawParticipant(cat.id);

    // 1. Buat 30 slot otomatis
    const genRes = await generateMaqroSlots(cat.id, {
      count: 30,
      defaultKitabName: 'Fathul Qorib',
    });
    expect(genRes.createdCount).toBe(30);
    expect(genRes.totalCount).toBe(30);

    // 2. Edit slot #7 dan #14 dengan batas Dari Fasal -> Sampai Fasal
    await upsertMaqroTopic({
      categoryId: cat.id,
      slotNumber: 7,
      kitabName: 'Fathul Qorib',
      fromFasal: 'Fasal Syarat Wajib Sholat',
      toFasal: 'Fasal Syarat Sah Sholat',
      notes: 'Hal. 12–14',
    });
    await upsertMaqroTopic({
      categoryId: cat.id,
      slotNumber: 14,
      kitabName: 'Fathul Qorib',
      fromFasal: 'Fasal Rukun Sholat',
      toFasal: 'Fasal Sujud Sahwi',
    });

    // 3. Acak posisi isi nomor dengan Web Crypto CSPRNG
    const shuffled = await shuffleMaqroContents(cat.id);
    expect(shuffled).toHaveLength(30);
    const targetSholat = shuffled.find((t) => t.fromFasal === 'Fasal Syarat Wajib Sholat');
    expect(targetSholat).toBeDefined();
    expect(targetSholat.toFasal).toBe('Fasal Syarat Sah Sholat');

    // 4. Peserta membuka nomor pilihannya — otomatis terkunci permanen sampai di-Reset
    const openRes = await openMaqroSlot({
      topicId: targetSholat.id,
      participantId: p1.id,
    });
    expect(openRes.topic.status).toBe(TOPIC_STATUS.OPENED);
    expect(openRes.selection.participantName).toBe('Santri Pembuka 1');
    expect(openRes.selection.drawSequenceNumber).toBe(draw.drawResult.sequenceNumber);

    // Nomor yang sudah dibuka tidak boleh dibuka lagi (termasuk jika lockAfterOpen: false dikirim)
    await expect(
      openMaqroSlot({
        topicId: targetSholat.id,
        lockAfterOpen: false,
      })
    ).rejects.toThrow(/tidak bisa dibuka lagi/i);

    // Kartu yang sudah dibuka juga tidak boleh diubah sebelum Reset Pilihan
    await expect(
      upsertMaqroTopic({
        id: targetSholat.id,
        categoryId: cat.id,
        slotNumber: targetSholat.slotNumber,
        kitabName: 'Kitab Lain',
        fromFasal: 'Fasal X',
        toFasal: 'Fasal Y',
      })
    ).rejects.toThrow(/terkunci/i);

    // Tidak boleh mengacak ulang ketika ada kartu yang sudah terbuka
    await expect(shuffleMaqroContents(cat.id)).rejects.toThrow(/sudah dibuka/i);

    const selections = await getTopicSelectionsByCategory(cat.id);
    expect(selections).toHaveLength(1);

    // 5. Buka kartu kedua lalu uji reset 1 kartu saja agar hanya kartu itu yang terbuka kuncinya
    const targetRukun = shuffled.find((t) => t.fromFasal === 'Fasal Rukun Sholat');
    await openMaqroSlot({ topicId: targetRukun.id });
    const resetOneRes = await resetSingleMaqroSlot({
      topicId: targetSholat.id,
      reason: 'Salah klik nomor pada panggung',
    });
    expect(resetOneRes.status).toBe(TOPIC_STATUS.CLOSED);
    const afterSingleReset = await getMaqroTopicsByCategory(cat.id);
    expect(afterSingleReset.find((t) => t.id === targetSholat.id).status).toBe(TOPIC_STATUS.CLOSED);
    expect(afterSingleReset.find((t) => t.id === targetRukun.id).status).toBe(TOPIC_STATUS.OPENED);

    // 6. Reset papan menutup seluruh kartu kembali tapi mempertahankan daftar fasal agar boleh dipakai sesi baru
    await expect(resetMaqroBoard({ categoryId: cat.id, reason: '' })).rejects.toThrow(/Alasan reset/i);
    const resetRes = await resetMaqroBoard({
      categoryId: cat.id,
      reason: 'Gladi selesai, mulai babak final',
    });
    expect(resetRes.resetSlotsCount).toBe(1);
    const afterReset = await getMaqroTopicsByCategory(cat.id);
    expect(afterReset.every((t) => t.status === TOPIC_STATUS.CLOSED)).toBe(true);
    expect(afterReset.some((t) => t.fromFasal === 'Fasal Syarat Wajib Sholat')).toBe(true);
  });

  it('Maqro Import Excel, Backup v2 & Kompatibilitas Backup v1', async () => {
    const cat = await createCategory({ code: 'FIQ', name: 'Fiqih Dasar' });

    const maqroFile = createExcelFileFromRows('Maqro', [
      ['Nomor', 'Nama Kitab', 'Dari Fasal', 'Sampai Fasal', 'Keterangan'],
      [1, 'Safinatun Najah', 'Fasal Rukun Islam', 'Fasal Rukun Iman', 'Hal. 3'],
      [2, 'Safinatun Najah', 'Fasal Syarat Wudhu', 'Fasal Fardhu Wudhu', 'Hal. 6'],
      [2, 'Duplikat Nomor', 'Fasal A', 'Fasal B', 'Harus gagal'],
    ]);

    const parsed = await parseExcelWorkbook(maqroFile);
    const { headers, rows } = parsed.extractSheet('Maqro');
    const mapping = autoDetectMaqroColumnMapping(headers);
    expect(mapping.slotNumber).toBe('Nomor');
    expect(mapping.kitabName).toBe('Nama Kitab');
    expect(mapping.fromFasal).toBe('Dari Fasal');
    expect(mapping.toFasal).toBe('Sampai Fasal');

    const validation = validateMaqroImportRows({ rows, mapping, existingTopics: [] });
    expect(validation.validCount).toBe(2);
    expect(validation.invalidCount).toBe(1);

    const imported = await bulkImportMaqroTopics(cat.id, validation.validRows);
    expect(imported.createdCount).toBe(2);

    const opened = await openMaqroSlot({
      categoryId: cat.id,
      slotNumber: 1,
      lockAfterOpen: true,
    });
    expect(opened.topic.fromFasal).toBe('Fasal Rukun Islam');

    // Export Backup v2 & Restore
    const backupV2 = await createBackupPayload();
    expect(backupV2.schemaVersion).toBe(SCHEMA_VERSION);
    expect(backupV2.kitabTopics).toHaveLength(2);
    expect(backupV2.topicSelections).toHaveLength(1);

    await db.kitabTopics.clear();
    await db.topicSelections.clear();
    const restoreV2 = await restoreFromBackupData(backupV2, { sourceFileName: 'v2.json' });
    expect(restoreV2.kitabTopicsCount).toBe(2);
    expect(restoreV2.topicSelectionsCount).toBe(1);

    // Uji Kompatibilitas Backup v1 (tanpa tabel kitabTopics & topicSelections)
    const legacyV1Payload = {
      appName: APP_NAME,
      backupVersion: '1.0',
      schemaVersion: 1,
      exportedAt: backupV2.exportedAt,
      categories: backupV2.categories,
      participants: backupV2.participants,
      drawResults: backupV2.drawResults,
      drawHistory: backupV2.drawHistory,
      auditLogs: backupV2.auditLogs,
      settings: backupV2.settings,
    };
    const v1File = new File([JSON.stringify(legacyV1Payload)], 'legacy_v1.json', {
      type: 'application/json',
    });
    const v1Check = await parseAndValidateBackupFile(v1File);
    expect(v1Check.valid).toBe(true);
    const v1Restore = await restoreFromBackupData(v1Check.data, { sourceFileName: 'legacy_v1.json' });
    expect(v1Restore.kitabTopicsCount).toBe(0);
    expect(v1Restore.categoriesCount).toBe(1);
  });

  it('Teks Arab RTL, multi-baris panjang, dan penerapan Nama Kitab seragam 1–30', async () => {
    expect(hasArabicScript('رابعها : (مسح بعض رأسه) (و)')).toBe(true);
    expect(resolveTextDirection('رابعها : (مسح بعض رأسه) (و)')).toBe('rtl');
    expect(resolveTextDirection('Fathul Qorib')).toBe('ltr');

    const cat = await createCategory({ code: 'ARB', name: 'Kitab Kuning Arab' });
    await generateMaqroSlots(cat.id, { count: 30 });

    const longArabic =
      'فصل في فروض الوضوء وهي ستة أشياء:\nالأول: النية عند غسل الوجه\nرابعها : (مسح بعض رأسه) (و) غسل رجليه إلى الكعبين';
    await upsertMaqroTopic({
      categoryId: cat.id,
      slotNumber: 1,
      kitabName: 'فتح القريب (Fathul Qorib)',
      fromFasal: longArabic,
      toFasal: 'فصل في سنن الوضوء وهي عشرة أشياء',
      applyKitabToEmptySlots: true,
    });

    const slotsAfterFirst = await getMaqroTopicsByCategory(cat.id);
    expect(slotsAfterFirst[0].fromFasal).toContain('\n');
    expect(slotsAfterFirst.every((t) => t.kitabName === 'فتح القريب (Fathul Qorib)')).toBe(true);

    // Buka slot #1 lalu uji applyKitabNameToCategory tidak mengubah slot yang sudah terkunci
    await openMaqroSlot({ categoryId: cat.id, slotNumber: 1 });
    const batchRes = await applyKitabNameToCategory({
      categoryId: cat.id,
      kitabName: 'فتح المعين',
      onlyEmpty: false,
    });
    expect(batchRes.updatedCount).toBe(29);
    const updatedTopics = await getMaqroTopicsByCategory(cat.id);
    expect(updatedTopics[0].kitabName).toBe('فتح القريب (Fathul Qorib)');
    expect(updatedTopics[1].kitabName).toBe('فتح المعين');
  });
});
