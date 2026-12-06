import db from '../database/db.js';
import {
  AUDIT_ACTIONS,
  CORRECTION_MODES,
  CORRECTION_TYPES,
  DEFAULT_SETTINGS,
  PARTICIPANT_STATUS,
} from '../utils/constants.js';
import { nowISO } from '../utils/date.js';
import { generateUUID, secureRandomChoice } from '../utils/random.js';
import { validateCorrectionInput } from '../utils/validation.js';
import { buildAuditEntry } from './auditService.js';

const inFlightDrawLocks = new Set();

/**
 * Mengakuisisi lock lokal dan lintas-tab (Web Locks API) untuk mencegah pengundian ganda.
 */
async function withDrawLock(categoryId, taskFn) {
  const lockKey = String(categoryId || '__DEFAULT__');
  if (inFlightDrawLocks.has(lockKey)) {
    const err = new Error('Pengundian sedang berlangsung. Harap tunggu hingga proses selesai.');
    err.code = 'DRAW_IN_PROGRESS';
    throw err;
  }

  inFlightDrawLocks.add(lockKey);
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.locks &&
      typeof navigator.locks.request === 'function'
    ) {
      return await navigator.locks.request(
        `panyeppen_spin_draw_${lockKey}`,
        { ifAvailable: true },
        async (lock) => {
          if (!lock) {
            const err = new Error(
              'Pengundian untuk kategori ini sedang diproses pada tab lain.'
            );
            err.code = 'DRAW_IN_PROGRESS';
            throw err;
          }
          return taskFn();
        }
      );
    }
    return await taskFn();
  } finally {
    inFlightDrawLocks.delete(lockKey);
  }
}

/**
 * Spin Engine utama (terpisah dari komponen visual UI).
 * Memilih tepat satu peserta PENDING menggunakan Web Crypto API dan menyimpannya dalam satu transaksi Dexie.
 */
export async function drawParticipant(categoryId) {
  if (!categoryId) {
    throw new Error('Pilih kategori lomba terlebih dahulu sebelum melakukan pengundian.');
  }

  return withDrawLock(categoryId, async () => {
    const now = nowISO();

    return db.transaction(
      'rw',
      db.categories,
      db.participants,
      db.drawResults,
      db.auditLogs,
      db.settings,
      async () => {
        const category = await db.categories.get(categoryId);
        if (!category) {
          throw new Error('Kategori lomba tidak ditemukan.');
        }

        const allInCategory = await db.participants
          .where('categoryId')
          .equals(categoryId)
          .toArray();
        const candidates = allInCategory.filter(
          (p) => p.status === PARTICIPANT_STATUS.PENDING
        );

        if (candidates.length === 0) {
          return {
            status: 'NO_CANDIDATES',
            category,
            remainingPendingCount: 0,
            totalInCategory: allInCategory.length,
          };
        }

        const { item: selected } = secureRandomChoice(candidates);

        const existingDraws = await db.drawResults
          .where('categoryId')
          .equals(categoryId)
          .toArray();
        const highestSequence = existingDraws.reduce(
          (max, item) => Math.max(max, item.sequenceNumber),
          0
        );
        const nextSequence = highestSequence + 1;

        const settings = await db.settings.get(DEFAULT_SETTINGS.id);
        const operatorName = settings?.operatorName || DEFAULT_SETTINGS.operatorName;

        const drawResult = {
          id: generateUUID(),
          participantId: selected.id,
          categoryId,
          sequenceNumber: nextSequence,
          drawnAt: now,
          drawnBy: operatorName,
        };

        await db.drawResults.add(drawResult);
        await db.participants.update(selected.id, {
          status: PARTICIPANT_STATUS.DRAWN,
          updatedAt: now,
        });

        await db.auditLogs.add(
          buildAuditEntry({
            action: AUDIT_ACTIONS.DRAW_SUCCESS,
            entityType: 'drawResult',
            entityId: drawResult.id,
            description: `Pengundian ${category.name} (${category.code}): Nomor Urut #${nextSequence} diraih oleh ${selected.name}`,
            metadata: {
              categoryId,
              categoryCode: category.code,
              categoryName: category.name,
              participantId: selected.id,
              participantName: selected.name,
              institution: selected.institution,
              sequenceNumber: nextSequence,
              drawnBy: operatorName,
            },
            createdAt: now,
          })
        );

        return {
          status: 'SUCCESS',
          drawResult,
          participant: {
            ...selected,
            status: PARTICIPANT_STATUS.DRAWN,
            updatedAt: now,
          },
          category,
          remainingPendingCount: candidates.length - 1,
          totalInCategory: allInCategory.length,
        };
      }
    );
  });
}

export async function getDrawResultsWithDetails(categoryId = 'ALL') {
  const [drawResults, participants, categories, history] = await Promise.all([
    categoryId && categoryId !== 'ALL'
      ? db.drawResults.where('categoryId').equals(categoryId).toArray()
      : db.drawResults.toArray(),
    db.participants.toArray(),
    db.categories.toArray(),
    db.drawHistory.toArray(),
  ]);

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const historyByDrawId = new Map();

  for (const h of history) {
    if (!historyByDrawId.has(h.originalDrawResultId)) {
      historyByDrawId.set(h.originalDrawResultId, []);
    }
    historyByDrawId.get(h.originalDrawResultId).push(h);
  }

  return drawResults
    .map((dr) => {
      const p = participantMap.get(dr.participantId);
      const c = categoryMap.get(dr.categoryId);
      return {
        ...dr,
        participantName: p?.name || '(Peserta Tidak Ditemukan)',
        institution: p?.institution || '-',
        registrationNumber: p?.registrationNumber || null,
        notes: p?.notes || null,
        categoryName: c?.name || 'Kategori Tidak Dikenal',
        categoryCode: c?.code || '-',
        correctionHistory: (historyByDrawId.get(dr.id) || []).sort(
          (a, b) => new Date(b.correctedAt) - new Date(a.correctedAt)
        ),
      };
    })
    .sort((a, b) => {
      const catCompare = a.categoryName.localeCompare(b.categoryName, 'id');
      if (catCompare !== 0) return catCompare;
      return a.sequenceNumber - b.sequenceNumber;
    });
}

export async function getLatestDrawForCategory(categoryId) {
  if (!categoryId) return null;
  const results = await getDrawResultsWithDetails(categoryId);
  if (results.length === 0) return null;
  return results.reduce((latest, curr) =>
    new Date(curr.drawnAt) > new Date(latest.drawnAt) ? curr : latest
  );
}

export async function getDrawHistory(categoryId = 'ALL') {
  const all = await db.drawHistory.toArray();
  const filtered =
    categoryId && categoryId !== 'ALL' ? all.filter((h) => h.categoryId === categoryId) : all;
  return filtered.sort((a, b) => new Date(b.correctedAt) - new Date(a.correctedAt));
}

/**
 * Menghitung pratinjau dampak perubahan nomor urut sebelum koreksi dijalankan.
 */
export async function previewCorrectionImpact(
  drawResultId,
  { type, sequenceMode, replacementParticipantId, targetCategoryId }
) {
  const drawResult = await db.drawResults.get(drawResultId);
  if (!drawResult) {
    throw new Error('Hasil pengundian tidak ditemukan.');
  }

  const [participant, category, categoryDraws, participantsInCat, allCategories] =
    await Promise.all([
      db.participants.get(drawResult.participantId),
      db.categories.get(drawResult.categoryId),
      db.drawResults.where('categoryId').equals(drawResult.categoryId).toArray(),
      db.participants.where('categoryId').equals(drawResult.categoryId).toArray(),
      db.categories.toArray(),
    ]);

  const participantMap = new Map(participantsInCat.map((p) => [p.id, p]));
  const sortedDraws = [...categoryDraws].sort((a, b) => a.sequenceNumber - b.sequenceNumber);

  const affectedReorders = [];
  if (
    type !== CORRECTION_TYPES.REPLACE_PARTICIPANT &&
    sequenceMode === CORRECTION_MODES.REORDER_CONTIGUOUS
  ) {
    for (const row of sortedDraws) {
      if (row.sequenceNumber > drawResult.sequenceNumber) {
        const p = participantMap.get(row.participantId);
        affectedReorders.push({
          drawResultId: row.id,
          participantId: row.participantId,
          participantName: p?.name || '(Tidak diketahui)',
          oldSequence: row.sequenceNumber,
          newSequence: row.sequenceNumber - 1,
        });
      }
    }
  }

  let replacementParticipant = null;
  if (type === CORRECTION_TYPES.REPLACE_PARTICIPANT && replacementParticipantId) {
    replacementParticipant = await db.participants.get(replacementParticipantId);
  }

  let targetCategory = null;
  if (type === CORRECTION_TYPES.MOVE_CATEGORY && targetCategoryId) {
    targetCategory = allCategories.find((c) => c.id === targetCategoryId) || null;
  }

  return {
    drawResult,
    participant,
    category,
    affectedReorders,
    replacementParticipant,
    targetCategory,
  };
}

/**
 * Menjalankan koreksi hasil pengundian secara transaksional dengan jejak historis & audit log lengkap.
 */
export async function applyDrawCorrection(drawResultId, rawInput) {
  const validation = validateCorrectionInput(rawInput);
  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    const error = new Error(firstMsg);
    error.validationErrors = validation.errors;
    throw error;
  }

  const { type, reason, sequenceMode, replacementParticipantId, targetCategoryId } =
    validation.normalized;
  const now = nowISO();

  return db.transaction(
    'rw',
    db.categories,
    db.participants,
    db.drawResults,
    db.drawHistory,
    db.auditLogs,
    db.settings,
    async () => {
      const drawResult = await db.drawResults.get(drawResultId);
      if (!drawResult) {
        throw new Error('Hasil pengundian aktif tidak ditemukan atau sudah dikoreksi.');
      }

      const [participant, category, settings] = await Promise.all([
        db.participants.get(drawResult.participantId),
        db.categories.get(drawResult.categoryId),
        db.settings.get(DEFAULT_SETTINGS.id),
      ]);

      if (!participant || !category) {
        throw new Error('Data peserta atau kategori terkait tidak ditemukan.');
      }

      const operatorName = settings?.operatorName || DEFAULT_SETTINGS.operatorName;

      if (type === CORRECTION_TYPES.REPLACE_PARTICIPANT) {
        const replacement = await db.participants.get(replacementParticipantId);
        if (!replacement) {
          throw new Error('Peserta pengganti tidak ditemukan.');
        }
        if (replacement.categoryId !== drawResult.categoryId) {
          throw new Error('Peserta pengganti harus berasal dari kategori yang sama.');
        }
        if (replacement.status !== PARTICIPANT_STATUS.PENDING) {
          throw new Error('Peserta pengganti harus berstatus PENDING (belum diundi).');
        }
        const replacementDraw = await db.drawResults
          .where('participantId')
          .equals(replacement.id)
          .first();
        if (replacementDraw) {
          throw new Error('Peserta pengganti sudah memiliki nomor urut aktif.');
        }

        const updatedDrawResult = {
          ...drawResult,
          participantId: replacement.id,
          drawnAt: now,
          drawnBy: operatorName,
        };

        await db.drawHistory.add({
          id: generateUUID(),
          originalDrawResultId: drawResult.id,
          participantId: participant.id,
          participantName: participant.name,
          participantInstitution: participant.institution,
          registrationNumber: participant.registrationNumber,
          categoryId: category.id,
          categoryName: category.name,
          sequenceNumber: drawResult.sequenceNumber,
          drawnAt: drawResult.drawnAt,
          drawnBy: drawResult.drawnBy,
          status: 'CORRECTED',
          correctionType: type,
          reason,
          correctedAt: now,
          correctedBy: operatorName,
          beforeData: {
            drawResult,
            participantName: participant.name,
          },
          afterData: {
            drawResult: updatedDrawResult,
            participantName: replacement.name,
          },
        });

        // Hapus & tambah kembali untuk menjaga keunikan index &participantId secara eksplisit
        await db.drawResults.delete(drawResult.id);
        await db.drawResults.add(updatedDrawResult);

        await db.participants.update(participant.id, {
          status: PARTICIPANT_STATUS.PENDING,
          updatedAt: now,
        });
        await db.participants.update(replacement.id, {
          status: PARTICIPANT_STATUS.DRAWN,
          updatedAt: now,
        });

        await db.auditLogs.add(
          buildAuditEntry({
            action: AUDIT_ACTIONS.DRAW_CORRECTION,
            entityType: 'drawResult',
            entityId: drawResult.id,
            description: `Koreksi substitusi pada ${category.name} #${drawResult.sequenceNumber}: ${participant.name} diganti menjadi ${replacement.name}. Alasan: ${reason}`,
            metadata: {
              correctionType: type,
              reason,
              sequenceNumber: drawResult.sequenceNumber,
              beforeParticipant: { id: participant.id, name: participant.name },
              afterParticipant: { id: replacement.id, name: replacement.name },
              operator: operatorName,
            },
            createdAt: now,
          })
        );

        return {
          correctionType: type,
          reorderedCount: 0,
        };
      }

      // CANCEL_TO_PENDING atau MOVE_CATEGORY
      let targetCategory = null;
      if (type === CORRECTION_TYPES.MOVE_CATEGORY) {
        if (targetCategoryId === category.id) {
          throw new Error('Kategori tujuan harus berbeda dengan kategori saat ini.');
        }
        targetCategory = await db.categories.get(targetCategoryId);
        if (!targetCategory) {
          throw new Error('Kategori tujuan tidak ditemukan.');
        }
      }

      const categoryDraws = await db.drawResults
        .where('categoryId')
        .equals(category.id)
        .toArray();
      const sortedDraws = [...categoryDraws].sort((a, b) => a.sequenceNumber - b.sequenceNumber);

      await db.drawHistory.add({
        id: generateUUID(),
        originalDrawResultId: drawResult.id,
        participantId: participant.id,
        participantName: participant.name,
        participantInstitution: participant.institution,
        registrationNumber: participant.registrationNumber,
        categoryId: category.id,
        categoryName: category.name,
        sequenceNumber: drawResult.sequenceNumber,
        drawnAt: drawResult.drawnAt,
        drawnBy: drawResult.drawnBy,
        status: 'CANCELLED',
        correctionType: type,
        reason,
        correctedAt: now,
        correctedBy: operatorName,
        beforeData: {
          drawResult,
          participantStatus: participant.status,
          categoryId: participant.categoryId,
        },
        afterData: {
          drawResult: null,
          participantStatus: PARTICIPANT_STATUS.PENDING,
          categoryId: targetCategory ? targetCategory.id : participant.categoryId,
        },
      });

      // Hapus hasil aktif terlebih dahulu agar nomor urut kosong sebelum pergeseran
      await db.drawResults.delete(drawResult.id);

      await db.participants.update(participant.id, {
        status: PARTICIPANT_STATUS.PENDING,
        categoryId: targetCategory ? targetCategory.id : participant.categoryId,
        updatedAt: now,
      });

      const reorderedItems = [];
      if (sequenceMode === CORRECTION_MODES.REORDER_CONTIGUOUS) {
        const followingRows = sortedDraws.filter(
          (row) => row.sequenceNumber > drawResult.sequenceNumber
        );
        // Proses secara menaik agar compound unique index [categoryId+sequenceNumber] selalu aman
        for (const row of followingRows) {
          const oldSeq = row.sequenceNumber;
          const newSeq = oldSeq - 1;
          const affectedParticipant = await db.participants.get(row.participantId);

          await db.drawResults.update(row.id, { sequenceNumber: newSeq });

          reorderedItems.push({
            drawResultId: row.id,
            participantId: row.participantId,
            participantName: affectedParticipant?.name || '(Tidak diketahui)',
            oldSequence: oldSeq,
            newSequence: newSeq,
          });

          await db.drawHistory.add({
            id: generateUUID(),
            originalDrawResultId: row.id,
            participantId: row.participantId,
            participantName: affectedParticipant?.name || '(Tidak diketahui)',
            participantInstitution: affectedParticipant?.institution || '',
            registrationNumber: affectedParticipant?.registrationNumber || null,
            categoryId: category.id,
            categoryName: category.name,
            sequenceNumber: oldSeq,
            drawnAt: row.drawnAt,
            drawnBy: row.drawnBy,
            status: 'RENUMBERED',
            correctionType: type,
            reason: `Penyesuaian nomor urut (#${oldSeq} -> #${newSeq}) akibat koreksi #${drawResult.sequenceNumber}: ${reason}`,
            correctedAt: now,
            correctedBy: operatorName,
            beforeData: { sequenceNumber: oldSeq },
            afterData: { sequenceNumber: newSeq },
          });
        }
      }

      const actionDesc =
        type === CORRECTION_TYPES.MOVE_CATEGORY
          ? `Hasil #${drawResult.sequenceNumber} (${participant.name}) dibatalkan & dipindah ke kategori ${targetCategory.name}`
          : `Hasil #${drawResult.sequenceNumber} (${participant.name}) pada kategori ${category.name} dibatalkan dan dikembalikan ke PENDING`;

      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.DRAW_CORRECTION,
          entityType: 'drawResult',
          entityId: drawResult.id,
          description: `${actionDesc}. Alasan: ${reason}`,
          metadata: {
            correctionType: type,
            sequenceMode,
            reason,
            cancelledDrawResult: drawResult,
            participant: { id: participant.id, name: participant.name },
            fromCategory: { id: category.id, code: category.code, name: category.name },
            toCategory: targetCategory
              ? { id: targetCategory.id, code: targetCategory.code, name: targetCategory.name }
              : null,
            reorderedItems,
            operator: operatorName,
          },
          createdAt: now,
        })
      );

      return {
        correctionType: type,
        reorderedCount: reorderedItems.length,
        reorderedItems,
      };
    }
  );
}

/**
 * Mereset hasil pengundian (per kategori atau semua kategori) secara transaksional.
 * Semua hasil yang dibatalkan tetap dicatat ke drawHistory dan auditLogs,
 * dan seluruh peserta yang terpengaruh dikembalikan ke status PENDING.
 */
export async function resetDrawResults({ categoryId = 'ALL', reason = '' } = {}) {
  const normalizedReason = String(reason || '').trim();
  if (normalizedReason.length < 5) {
    const err = new Error('Alasan reset wajib diisi (minimal 5 karakter) untuk keperluan audit.');
    err.validationErrors = { reason: err.message };
    throw err;
  }

  return withDrawLock(categoryId === 'ALL' ? '__RESET_ALL__' : categoryId, async () => {
    const now = nowISO();

    return db.transaction(
      'rw',
      db.categories,
      db.participants,
      db.drawResults,
      db.drawHistory,
      db.auditLogs,
      db.settings,
      async () => {
        const isAll = !categoryId || categoryId === 'ALL';
        const targetCategory = isAll ? null : await db.categories.get(categoryId);
        if (!isAll && !targetCategory) {
          throw new Error('Kategori yang dipilih untuk direset tidak ditemukan.');
        }

        const [targetResults, allParticipants, allCategories, settings] = await Promise.all([
          isAll
            ? db.drawResults.toArray()
            : db.drawResults.where('categoryId').equals(categoryId).toArray(),
          isAll
            ? db.participants.toArray()
            : db.participants.where('categoryId').equals(categoryId).toArray(),
          db.categories.toArray(),
          db.settings.get(DEFAULT_SETTINGS.id),
        ]);

        const drawnParticipantsWithoutResult = allParticipants.filter(
          (p) => p.status === PARTICIPANT_STATUS.DRAWN
        );

        if (targetResults.length === 0 && drawnParticipantsWithoutResult.length === 0) {
          throw new Error('Tidak ada hasil pengundian aktif yang dapat direset.');
        }

        const operatorName = settings?.operatorName || DEFAULT_SETTINGS.operatorName;
        const participantMap = new Map(allParticipants.map((p) => [p.id, p]));
        const categoryMap = new Map(allCategories.map((c) => [c.id, c]));

        const historyEntries = targetResults.map((dr) => {
          const p = participantMap.get(dr.participantId);
          const c = categoryMap.get(dr.categoryId);
          return {
            id: generateUUID(),
            originalDrawResultId: dr.id,
            participantId: dr.participantId,
            participantName: p?.name || '(Tidak diketahui)',
            participantInstitution: p?.institution || '',
            registrationNumber: p?.registrationNumber || null,
            categoryId: dr.categoryId,
            categoryName: c?.name || 'Kategori Tidak Dikenal',
            sequenceNumber: dr.sequenceNumber,
            drawnAt: dr.drawnAt,
            drawnBy: dr.drawnBy,
            status: 'CANCELLED',
            correctionType: 'RESET_RESULTS',
            reason: normalizedReason,
            correctedAt: now,
            correctedBy: operatorName,
            beforeData: {
              drawResult: dr,
              participantStatus: PARTICIPANT_STATUS.DRAWN,
            },
            afterData: {
              drawResult: null,
              participantStatus: PARTICIPANT_STATUS.PENDING,
            },
          };
        });

        if (historyEntries.length > 0) {
          await db.drawHistory.bulkAdd(historyEntries);
        }

        if (targetResults.length > 0) {
          await db.drawResults.bulkDelete(targetResults.map((r) => r.id));
        }

        const affectedParticipantIds = new Set([
          ...targetResults.map((r) => r.participantId),
          ...drawnParticipantsWithoutResult.map((p) => p.id),
        ]);

        for (const participantId of affectedParticipantIds) {
          await db.participants.update(participantId, {
            status: PARTICIPANT_STATUS.PENDING,
            updatedAt: now,
          });
        }

        const scopeLabel = isAll
          ? 'Seluruh Kategori'
          : `${targetCategory.name} (${targetCategory.code})`;

        await db.auditLogs.add(
          buildAuditEntry({
            action: AUDIT_ACTIONS.DRAW_RESET,
            entityType: 'drawResult',
            entityId: isAll ? 'ALL' : categoryId,
            description: `Reset hasil pengundian (${scopeLabel}): ${targetResults.length} hasil dibatalkan & ${affectedParticipantIds.size} peserta dikembalikan ke PENDING. Alasan: ${normalizedReason}`,
            metadata: {
              scope: isAll ? 'ALL' : 'CATEGORY',
              categoryId: isAll ? null : categoryId,
              categoryName: targetCategory?.name || null,
              resetResultsCount: targetResults.length,
              resetParticipantsCount: affectedParticipantIds.size,
              reason: normalizedReason,
              operator: operatorName,
            },
            createdAt: now,
          })
        );

        return {
          resetCount: targetResults.length,
          resetParticipantsCount: affectedParticipantIds.size,
          scopeLabel,
        };
      }
    );
  });
}
