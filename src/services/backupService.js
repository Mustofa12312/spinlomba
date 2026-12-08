import db from '../database/db.js';
import {
  APP_NAME,
  AUDIT_ACTIONS,
  BACKUP_VERSION,
  DEFAULT_SETTINGS,
  SCHEMA_VERSION,
} from '../utils/constants.js';
import { formatFileTimestamp, nowISO } from '../utils/date.js';
import { validateBackupData } from '../utils/validation.js';
import { buildAuditEntry } from './auditService.js';

/**
 * Mengumpulkan seluruh data IndexedDB menjadi objek backup JSON terstandar (Section 17.1).
 */
export async function createBackupPayload({ recordAudit = true } = {}) {
  const now = nowISO();

  const [categories, participants, drawResults, drawHistory, kitabTopics, topicSelections, auditLogs, settings] =
    await Promise.all([
      db.categories.toArray(),
      db.participants.toArray(),
      db.drawResults.toArray(),
      db.drawHistory.toArray(),
      db.kitabTopics.toArray(),
      db.topicSelections.toArray(),
      db.auditLogs.toArray(),
      db.settings.get(DEFAULT_SETTINGS.id),
    ]);

  const payload = {
    appName: APP_NAME,
    backupVersion: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now,
    categories,
    participants,
    drawResults,
    drawHistory,
    kitabTopics,
    topicSelections,
    auditLogs,
    settings: settings || { ...DEFAULT_SETTINGS, schemaVersion: SCHEMA_VERSION, updatedAt: now },
  };

  if (recordAudit) {
    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.BACKUP_EXPORT,
        entityType: 'backup',
        entityId: `backup-${now}`,
        description: `Backup JSON dibuat (${categories.length} kategori, ${participants.length} peserta, ${drawResults.length} hasil aktif)`,
        metadata: {
          categoriesCount: categories.length,
          participantsCount: participants.length,
          drawResultsCount: drawResults.length,
          drawHistoryCount: drawHistory.length,
          auditLogsCount: auditLogs.length,
        },
        createdAt: now,
      })
    );
  }

  return payload;
}

export function downloadBackupPayload(payload, prefix = 'Panyeppen_Spin_Backup') {
  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const fileName = `${prefix}_${formatFileTimestamp(new Date())}.json`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { fileName, sizeBytes: blob.size };
}

export async function exportAndDownloadBackup(prefix = 'Panyeppen_Spin_Backup', options = {}) {
  const payload = await createBackupPayload(options);
  const fileInfo = downloadBackupPayload(payload, prefix);
  return { payload, ...fileInfo };
}

/**
 * Membaca dan memvalidasi file JSON backup tanpa mengubah database aktif.
 */
export async function parseAndValidateBackupFile(file) {
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      valid: false,
      errors: ['File tidak dapat dibaca sebagai JSON yang valid (kemungkinan rusak atau terpotong).'],
      data: null,
      summary: null,
    };
  }

  const validation = validateBackupData(parsed);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      data: null,
      summary: null,
    };
  }

  return {
    valid: true,
    errors: [],
    data: parsed,
    summary: {
      appName: parsed.appName,
      backupVersion: parsed.backupVersion,
      schemaVersion: parsed.schemaVersion,
      exportedAt: parsed.exportedAt,
      categoriesCount: parsed.categories.length,
      participantsCount: parsed.participants.length,
      drawResultsCount: parsed.drawResults.length,
      drawHistoryCount: parsed.drawHistory.length,
      kitabTopicsCount: Array.isArray(parsed.kitabTopics) ? parsed.kitabTopics.length : 0,
      topicSelectionsCount: Array.isArray(parsed.topicSelections) ? parsed.topicSelections.length : 0,
      auditLogsCount: parsed.auditLogs.length,
      hasSettings: Boolean(parsed.settings),
    },
  };
}

/**
 * Memulihkan seluruh database secara atomik dalam satu transaksi Dexie.
 * Jika terjadi kegagalan selama transaksi, IndexedDB otomatis membatalkan seluruh perubahan (rollback).
 */
export async function restoreFromBackupData(parsedBackup, { sourceFileName = 'backup.json' } = {}) {
  const validation = validateBackupData(parsedBackup);
  if (!validation.valid) {
    const err = new Error(validation.errors[0] || 'Struktur file backup tidak valid.');
    err.validationErrors = validation.errors;
    throw err;
  }

  const now = nowISO();

  return db.transaction(
    'rw',
    db.categories,
    db.participants,
    db.drawResults,
    db.drawHistory,
    db.kitabTopics,
    db.topicSelections,
    db.auditLogs,
    db.settings,
    async () => {
      await Promise.all([
        db.categories.clear(),
        db.participants.clear(),
        db.drawResults.clear(),
        db.drawHistory.clear(),
        db.kitabTopics.clear(),
        db.topicSelections.clear(),
        db.auditLogs.clear(),
        db.settings.clear(),
      ]);

      if (parsedBackup.categories.length > 0) {
        await db.categories.bulkAdd(parsedBackup.categories);
      }
      if (parsedBackup.participants.length > 0) {
        await db.participants.bulkAdd(parsedBackup.participants);
      }
      const kitabTopics = Array.isArray(parsedBackup.kitabTopics) ? parsedBackup.kitabTopics : [];
      const topicSelections = Array.isArray(parsedBackup.topicSelections)
        ? parsedBackup.topicSelections
        : [];

      if (parsedBackup.drawResults.length > 0) {
        await db.drawResults.bulkAdd(parsedBackup.drawResults);
      }
      if (parsedBackup.drawHistory.length > 0) {
        await db.drawHistory.bulkAdd(parsedBackup.drawHistory);
      }
      if (kitabTopics.length > 0) {
        await db.kitabTopics.bulkAdd(kitabTopics);
      }
      if (topicSelections.length > 0) {
        await db.topicSelections.bulkAdd(topicSelections);
      }
      if (parsedBackup.auditLogs.length > 0) {
        await db.auditLogs.bulkAdd(parsedBackup.auditLogs);
      }

      const restoredSettings = {
        ...DEFAULT_SETTINGS,
        ...(parsedBackup.settings || {}),
        id: DEFAULT_SETTINGS.id,
        schemaVersion: SCHEMA_VERSION,
        updatedAt: now,
      };
      await db.settings.put(restoredSettings);

      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.BACKUP_RESTORE,
          entityType: 'backup',
          entityId: `restore-${now}`,
          description: `Database dipulihkan dari file "${sourceFileName}" (${parsedBackup.categories.length} kategori, ${parsedBackup.participants.length} peserta, ${parsedBackup.drawResults.length} hasil aktif, ${kitabTopics.length} slot Maqro)`,
          metadata: {
            sourceFileName,
            backupExportedAt: parsedBackup.exportedAt,
            backupSchemaVersion: parsedBackup.schemaVersion,
            counts: {
              categories: parsedBackup.categories.length,
              participants: parsedBackup.participants.length,
              drawResults: parsedBackup.drawResults.length,
              drawHistory: parsedBackup.drawHistory.length,
              kitabTopics: kitabTopics.length,
              topicSelections: topicSelections.length,
            },
          },
          createdAt: now,
        })
      );

      // Verifikasi konsistensi hasil setelah restore dalam transaksi
      const [catCount, partCount, drawCount, maqroCount] = await Promise.all([
        db.categories.count(),
        db.participants.count(),
        db.drawResults.count(),
        db.kitabTopics.count(),
      ]);

      return {
        restoredAt: now,
        categoriesCount: catCount,
        participantsCount: partCount,
        drawResultsCount: drawCount,
        drawHistoryCount: parsedBackup.drawHistory.length,
        kitabTopicsCount: maqroCount,
        topicSelectionsCount: topicSelections.length,
      };
    }
  );
}
