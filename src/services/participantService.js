import db from '../database/db.js';
import { AUDIT_ACTIONS, PARTICIPANT_STATUS } from '../utils/constants.js';
import { nowISO } from '../utils/date.js';
import { generateUUID } from '../utils/random.js';
import { normalizeText, validateParticipantInput } from '../utils/validation.js';
import { buildAuditEntry } from './auditService.js';
import { getSettings } from './settingsService.js';

export function buildParticipantIdentityKey(name, institution, categoryId) {
  return `${normalizeText(name).toLowerCase()}::${normalizeText(institution).toLowerCase()}::${categoryId}`;
}

export async function getParticipantsWithDetails() {
  const [participants, categories, drawResults] = await Promise.all([
    db.participants.orderBy('createdAt').reverse().toArray(),
    db.categories.toArray(),
    db.drawResults.toArray(),
  ]);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const drawMap = new Map(drawResults.map((r) => [r.participantId, r]));

  return participants.map((p) => {
    const category = categoryMap.get(p.categoryId) || null;
    const drawResult = drawMap.get(p.id) || null;
    return {
      ...p,
      categoryName: category?.name || 'Kategori Tidak Dikenal',
      categoryCode: category?.code || '-',
      sequenceNumber: drawResult?.sequenceNumber ?? null,
      drawnAt: drawResult?.drawnAt ?? null,
      drawResultId: drawResult?.id ?? null,
    };
  });
}

async function checkDuplicateParticipant({
  name,
  institution,
  categoryId,
  registrationNumber,
  excludeId = null,
  uniqueRegistrationGlobal = false,
}) {
  const all = await db.participants.toArray();
  const targetReg = registrationNumber ? registrationNumber.toLowerCase() : null;
  const targetIdentity = buildParticipantIdentityKey(name, institution, categoryId);

  for (const item of all) {
    if (excludeId && item.id === excludeId) continue;

    if (targetReg && item.registrationNumber && item.registrationNumber.toLowerCase() === targetReg) {
      if (uniqueRegistrationGlobal || item.categoryId === categoryId) {
        return uniqueRegistrationGlobal
          ? `Nomor registrasi "${registrationNumber}" sudah terdaftar atas nama ${item.name}.`
          : `Nomor registrasi "${registrationNumber}" sudah digunakan oleh ${item.name} pada kategori ini.`;
      }
    }

    const existingIdentity = buildParticipantIdentityKey(
      item.name,
      item.institution,
      item.categoryId
    );
    if (existingIdentity === targetIdentity) {
      return `Peserta "${name}" dari "${institution || '-'}" sudah terdaftar pada kategori ini.`;
    }
  }
  return null;
}

export async function createParticipant(input) {
  const settings = await getSettings();
  const validation = validateParticipantInput(input, {
    requireInstitution: settings.requireInstitution,
  });

  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    const error = new Error(firstMsg);
    error.validationErrors = validation.errors;
    throw error;
  }

  const normalized = validation.normalized;
  const now = nowISO();

  return db.transaction('rw', db.categories, db.participants, db.auditLogs, async () => {
    const category = await db.categories.get(normalized.categoryId);
    if (!category) {
      const error = new Error('Kategori yang dipilih tidak ditemukan.');
      error.validationErrors = { categoryId: error.message };
      throw error;
    }

    const dupMsg = await checkDuplicateParticipant({
      ...normalized,
      uniqueRegistrationGlobal: Boolean(settings.uniqueRegistrationGlobal),
    });
    if (dupMsg) {
      throw new Error(dupMsg);
    }

    const participant = {
      id: generateUUID(),
      registrationNumber: normalized.registrationNumber,
      name: normalized.name,
      institution: normalized.institution,
      categoryId: normalized.categoryId,
      status: PARTICIPANT_STATUS.PENDING,
      notes: normalized.notes,
      createdAt: now,
      updatedAt: now,
    };

    await db.participants.add(participant);
    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.PARTICIPANT_CREATE,
        entityType: 'participant',
        entityId: participant.id,
        description: `Peserta "${participant.name}" ditambahkan ke kategori ${category.name}`,
        metadata: { participant, categoryCode: category.code },
        createdAt: now,
      })
    );

    return participant;
  });
}

export async function updateParticipant(id, input) {
  const settings = await getSettings();
  const validation = validateParticipantInput(input, {
    requireInstitution: settings.requireInstitution,
  });

  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    const error = new Error(firstMsg);
    error.validationErrors = validation.errors;
    throw error;
  }

  const normalized = validation.normalized;
  const now = nowISO();

  return db.transaction(
    'rw',
    db.categories,
    db.participants,
    db.drawResults,
    db.auditLogs,
    async () => {
      const existing = await db.participants.get(id);
      if (!existing) {
        throw new Error('Data peserta tidak ditemukan.');
      }

      if (
        existing.status === PARTICIPANT_STATUS.DRAWN &&
        normalized.categoryId !== existing.categoryId
      ) {
        const error = new Error(
          'Peserta yang telah diundi tidak boleh diubah kategorinya secara langsung. Gunakan prosedur Koreksi Hasil.'
        );
        error.validationErrors = { categoryId: error.message };
        throw error;
      }

      const category = await db.categories.get(normalized.categoryId);
      if (!category) {
        const error = new Error('Kategori yang dipilih tidak ditemukan.');
        error.validationErrors = { categoryId: error.message };
        throw error;
      }

      const dupMsg = await checkDuplicateParticipant({
        ...normalized,
        excludeId: id,
        uniqueRegistrationGlobal: Boolean(settings.uniqueRegistrationGlobal),
      });
      if (dupMsg) {
        throw new Error(dupMsg);
      }

      const updated = {
        ...existing,
        registrationNumber: normalized.registrationNumber,
        name: normalized.name,
        institution: normalized.institution,
        categoryId: normalized.categoryId,
        notes: normalized.notes,
        updatedAt: now,
      };

      await db.participants.put(updated);
      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.PARTICIPANT_UPDATE,
          entityType: 'participant',
          entityId: id,
          description: `Data peserta "${updated.name}" diperbarui`,
          metadata: { before: existing, after: updated },
          createdAt: now,
        })
      );

      return updated;
    }
  );
}

export async function deleteParticipant(id) {
  const now = nowISO();

  return db.transaction('rw', db.participants, db.drawResults, db.auditLogs, async () => {
    const existing = await db.participants.get(id);
    if (!existing) {
      throw new Error('Peserta tidak ditemukan.');
    }

    const activeDraw = await db.drawResults.where('participantId').equals(id).first();
    if (existing.status === PARTICIPANT_STATUS.DRAWN || activeDraw) {
      throw new Error(
        `Peserta "${existing.name}" telah diundi${activeDraw ? ` (Nomor Urut #${activeDraw.sequenceNumber})` : ''} dan tidak boleh dihapus langsung tanpa proses koreksi/pembatalan hasil.`
      );
    }

    await db.participants.delete(id);
    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.PARTICIPANT_DELETE,
        entityType: 'participant',
        entityId: id,
        description: `Peserta "${existing.name}" dihapus`,
        metadata: { deleted: existing },
        createdAt: now,
      })
    );

    return { deleted: true };
  });
}

/**
 * Menghapus banyak peserta berstatus PENDING sekaligus dalam satu transaksi.
 * Peserta berstatus DRAWN atau yang memiliki hasil undian aktif akan ditolak/dilindungi.
 */
export async function bulkDeletePendingParticipants(participantIds = []) {
  const uniqueIds = Array.from(new Set(participantIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error('Pilih minimal satu peserta berstatus PENDING untuk dihapus.');
  }

  const now = nowISO();

  return db.transaction('rw', db.participants, db.drawResults, db.auditLogs, async () => {
    const [targets, activeDraws] = await Promise.all([
      db.participants.bulkGet(uniqueIds),
      db.drawResults.where('participantId').anyOf(uniqueIds).toArray(),
    ]);

    const drawnIdSet = new Set(activeDraws.map((d) => d.participantId));
    const deletable = [];
    let blockedDrawnCount = 0;

    for (const p of targets) {
      if (!p) continue;
      if (p.status === PARTICIPANT_STATUS.DRAWN || drawnIdSet.has(p.id)) {
        blockedDrawnCount += 1;
        continue;
      }
      deletable.push(p);
    }

    if (deletable.length === 0) {
      throw new Error(
        'Tidak ada peserta PENDING yang dapat dihapus (peserta yang sudah diundi tidak boleh dihapus langsung).'
      );
    }

    await db.participants.bulkDelete(deletable.map((p) => p.id));

    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.PARTICIPANT_DELETE,
        entityType: 'participant',
        entityId: `bulk-${now}`,
        description: `Hapus massal ${deletable.length} peserta berstatus PENDING${blockedDrawnCount ? ` (${blockedDrawnCount} peserta DRAWN dilindungi)` : ''}`,
        metadata: {
          deletedCount: deletable.length,
          blockedDrawnCount,
          deletedNames: deletable.slice(0, 20).map((p) => p.name),
        },
        createdAt: now,
      })
    );

    return {
      deletedCount: deletable.length,
      blockedDrawnCount,
    };
  });
}

/**
 * Menyimpan batch peserta valid hasil import Excel secara transaksional.
 */
export async function bulkImportParticipants(validRows, meta = {}) {
  if (!Array.isArray(validRows) || validRows.length === 0) {
    throw new Error('Tidak ada baris peserta valid untuk diimpor.');
  }

  const settings = await getSettings();
  const uniqueGlobal = Boolean(settings.uniqueRegistrationGlobal);
  const now = nowISO();

  return db.transaction('rw', db.categories, db.participants, db.auditLogs, async () => {
    const existingParticipants = await db.participants.toArray();
    const existingRegSet = new Set(
      existingParticipants
        .filter((p) => p.registrationNumber)
        .map((p) =>
          uniqueGlobal
            ? p.registrationNumber.toLowerCase()
            : `${p.categoryId}::${p.registrationNumber.toLowerCase()}`
        )
    );
    const existingIdentitySet = new Set(
      existingParticipants.map((p) =>
        buildParticipantIdentityKey(p.name, p.institution, p.categoryId)
      )
    );

    const toInsert = [];
    const skippedDuplicates = [];

    for (const row of validRows) {
      const regKey = row.registrationNumber
        ? uniqueGlobal
          ? row.registrationNumber.toLowerCase()
          : `${row.categoryId}::${row.registrationNumber.toLowerCase()}`
        : null;
      const idKey = buildParticipantIdentityKey(row.name, row.institution, row.categoryId);

      if ((regKey && existingRegSet.has(regKey)) || existingIdentitySet.has(idKey)) {
        skippedDuplicates.push(row);
        continue;
      }

      if (regKey) existingRegSet.add(regKey);
      existingIdentitySet.add(idKey);

      toInsert.push({
        id: generateUUID(),
        registrationNumber: row.registrationNumber || null,
        name: row.name,
        institution: row.institution || '',
        categoryId: row.categoryId,
        status: PARTICIPANT_STATUS.PENDING,
        notes: row.notes || null,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (toInsert.length > 0) {
      await db.participants.bulkAdd(toInsert);
    }

    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.PARTICIPANT_IMPORT,
        entityType: 'participant',
        entityId: `import-${now}`,
        description: `Import Excel: ${toInsert.length} peserta berhasil disimpan${skippedDuplicates.length ? `, ${skippedDuplicates.length} dilewati karena duplikasi` : ''}`,
        metadata: {
          fileName: meta.fileName || null,
          sheetName: meta.sheetName || null,
          insertedCount: toInsert.length,
          skippedAtSaveCount: skippedDuplicates.length,
          rejectedValidationCount: meta.invalidCount || 0,
        },
        createdAt: now,
      })
    );

    return {
      insertedCount: toInsert.length,
      skippedDuplicatesCount: skippedDuplicates.length,
      insertedParticipants: toInsert,
    };
  });
}
