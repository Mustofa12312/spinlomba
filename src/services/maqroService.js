import db from '../database/db.js';
import { AUDIT_ACTIONS, TOPIC_STATUS } from '../utils/constants.js';
import { nowISO } from '../utils/date.js';
import { generateUUID, secureRandomInt } from '../utils/random.js';
import { normalizeText, validateMaqroTopicInput } from '../utils/validation.js';
import { buildAuditEntry } from './auditService.js';

export async function getMaqroTopicsByCategory(categoryId) {
  if (!categoryId) return [];
  const items = await db.kitabTopics.where('categoryId').equals(categoryId).toArray();
  return items.sort((a, b) => a.slotNumber - b.slotNumber);
}

export async function getTopicSelectionsByCategory(categoryId) {
  if (!categoryId) return [];
  const items = await db.topicSelections.where('categoryId').equals(categoryId).toArray();
  return items.sort((a, b) => (b.selectedAt || '').localeCompare(a.selectedAt || ''));
}

/**
 * Membuat slot nomor 1..N (default 1..30) untuk kategori tertentu.
 * Mempertahankan slot yang sudah ada jika overwriteExisting = false.
 */
export async function generateMaqroSlots(
  categoryId,
  {
    count = 30,
    defaultKitabName = '',
    defaultFromFasal = '',
    defaultToFasal = '',
    overwriteExisting = false,
  } = {}
) {
  const parsedCount = Number(count);
  if (!categoryId) {
    throw new Error('Pilih kategori terlebih dahulu.');
  }
  if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 500) {
    throw new Error('Jumlah slot Maqro harus bilangan bulat antara 1 sampai 500.');
  }

  const now = nowISO();
  const cleanKitab = normalizeText(defaultKitabName);
  const cleanFrom = normalizeText(defaultFromFasal);
  const cleanTo = normalizeText(defaultToFasal);

  return db.transaction('rw', db.categories, db.kitabTopics, db.auditLogs, async () => {
    const category = await db.categories.get(categoryId);
    if (!category) {
      throw new Error('Kategori tidak ditemukan.');
    }

    const existing = await db.kitabTopics.where('categoryId').equals(categoryId).toArray();
    const openedExisting = existing.filter((t) => t.status === TOPIC_STATUS.OPENED);

    if (overwriteExisting && openedExisting.length > 0) {
      throw new Error(
        `Terdapat ${openedExisting.length} kartu Maqro yang sudah dibuka peserta. Lakukan Reset Pilihan Maqro terlebih dahulu sebelum menimpa ulang seluruh slot.`
      );
    }

    if (overwriteExisting) {
      await db.kitabTopics.where('categoryId').equals(categoryId).delete();
    }

    const existingSlotSet = overwriteExisting
      ? new Set()
      : new Set(existing.map((t) => t.slotNumber));

    const toCreate = [];
    for (let slot = 1; slot <= parsedCount; slot += 1) {
      if (existingSlotSet.has(slot)) continue;
      toCreate.push({
        id: generateUUID(),
        categoryId,
        slotNumber: slot,
        kitabName: cleanKitab,
        fromFasal: cleanFrom,
        toFasal: cleanTo,
        notes: '',
        status: TOPIC_STATUS.CLOSED,
        openedAt: null,
        openedByParticipantId: null,
        openedCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (toCreate.length > 0) {
      await db.kitabTopics.bulkAdd(toCreate);
      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.MAQRO_SAVE,
          entityType: 'kitab_topic_batch',
          entityId: categoryId,
          description: `Membuat ${toCreate.length} slot Maqro (1–${parsedCount}) untuk kategori ${category.name}${cleanKitab ? ` (${cleanKitab})` : ''}`,
          metadata: {
            categoryId,
            categoryName: category.name,
            count: parsedCount,
            createdCount: toCreate.length,
            overwriteExisting,
            defaultKitabName: cleanKitab || null,
          },
          createdAt: now,
        })
      );
    }

    const allSlots = await db.kitabTopics.where('categoryId').equals(categoryId).toArray();
    return {
      createdCount: toCreate.length,
      totalCount: allSlots.length,
      topics: allSlots.sort((a, b) => a.slotNumber - b.slotNumber),
    };
  });
}

/**
 * Menambah atau memperbarui 1 slot kartu Maqro (Kitab, Dari Fasal, Sampai Fasal, Keterangan).
 */
export async function upsertMaqroTopic({
  id = null,
  categoryId,
  slotNumber,
  kitabName,
  fromFasal,
  toFasal,
  notes = '',
  applyKitabToEmptySlots = false,
}) {
  if (!categoryId) {
    throw new Error('Kategori Maqro wajib dipilih.');
  }

  const validation = validateMaqroTopicInput({
    slotNumber,
    kitabName,
    fromFasal,
    toFasal,
    notes,
  });

  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    const err = new Error(firstMsg || 'Data Maqro tidak valid.');
    err.fieldErrors = validation.errors;
    throw err;
  }

  const normalized = validation.normalized;
  const now = nowISO();

  return db.transaction('rw', db.categories, db.kitabTopics, db.auditLogs, async () => {
    const category = await db.categories.get(categoryId);
    if (!category) {
      throw new Error('Kategori tidak ditemukan.');
    }

    const existingById = id ? await db.kitabTopics.get(id) : null;
    const existingBySlot = await db.kitabTopics
      .where('[categoryId+slotNumber]')
      .equals([categoryId, normalized.slotNumber])
      .first();

    if (existingBySlot && (!existingById || existingBySlot.id !== existingById.id)) {
      if (existingById) {
        throw new Error(
          `Nomor Maqro #${normalized.slotNumber} sudah digunakan di kategori ${category.name}.`
        );
      }
    }

    const target = existingById || existingBySlot;
    let savedTopic = null;

    if (target) {
      if (target.status === TOPIC_STATUS.OPENED) {
        throw new Error(
          `Nomor Maqro #${target.slotNumber} sudah dibuka di panggung dan terkunci. Reset pilihan terlebih dahulu untuk mengubah materinya.`
        );
      }

      const updated = {
        ...target,
        slotNumber: normalized.slotNumber,
        kitabName: normalized.kitabName,
        fromFasal: normalized.fromFasal,
        toFasal: normalized.toFasal,
        notes: normalized.notes,
        updatedAt: now,
      };
      await db.kitabTopics.put(updated);
      savedTopic = updated;

      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.MAQRO_SAVE,
          entityType: 'kitab_topic',
          entityId: updated.id,
          description: `Memperbarui Maqro #${updated.slotNumber} (${category.code}): ${updated.kitabName}`,
          metadata: { topic: updated },
          createdAt: now,
        })
      );
    } else {
      const created = {
        id: generateUUID(),
        categoryId,
        slotNumber: normalized.slotNumber,
        kitabName: normalized.kitabName,
        fromFasal: normalized.fromFasal,
        toFasal: normalized.toFasal,
        notes: normalized.notes,
        status: TOPIC_STATUS.CLOSED,
        openedAt: null,
        openedByParticipantId: null,
        openedCount: 0,
        createdAt: now,
        updatedAt: now,
      };

      await db.kitabTopics.add(created);
      savedTopic = created;
      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.MAQRO_SAVE,
          entityType: 'kitab_topic',
          entityId: created.id,
          description: `Menambahkan Maqro #${created.slotNumber} (${category.code}): ${created.kitabName}`,
          metadata: { topic: created },
          createdAt: now,
        })
      );
    }

    if (applyKitabToEmptySlots && normalized.kitabName) {
      const categoryTopics = await db.kitabTopics.where('categoryId').equals(categoryId).toArray();
      const emptyOthers = categoryTopics.filter(
        (t) =>
          t.id !== savedTopic.id &&
          t.status === TOPIC_STATUS.CLOSED &&
          !normalizeText(t.kitabName)
      );
      if (emptyOthers.length > 0) {
        await db.kitabTopics.bulkPut(
          emptyOthers.map((t) => ({
            ...t,
            kitabName: normalized.kitabName,
            updatedAt: now,
          }))
        );
      }
    }

    return savedTopic;
  });
}

/**
 * Menerapkan satu Nama Kitab seragam ke slot kategori (semua slot tertutup atau hanya yang masih kosong).
 */
export async function applyKitabNameToCategory({
  categoryId,
  kitabName,
  onlyEmpty = false,
}) {
  if (!categoryId) {
    throw new Error('Pilih kategori terlebih dahulu.');
  }
  const cleanKitab = normalizeText(kitabName);
  if (!cleanKitab) {
    throw new Error('Nama kitab wajib diisi sebelum diterapkan.');
  }
  if (cleanKitab.length > 200) {
    throw new Error('Nama kitab maksimal 200 karakter.');
  }

  const now = nowISO();

  return db.transaction('rw', db.categories, db.kitabTopics, db.auditLogs, async () => {
    const category = await db.categories.get(categoryId);
    if (!category) {
      throw new Error('Kategori tidak ditemukan.');
    }

    const topics = await db.kitabTopics.where('categoryId').equals(categoryId).toArray();
    if (topics.length === 0) {
      throw new Error('Belum ada slot Maqro pada kategori ini.');
    }

    const candidates = topics.filter((t) => {
      if (t.status !== TOPIC_STATUS.CLOSED) return false;
      if (onlyEmpty) return !normalizeText(t.kitabName);
      return normalizeText(t.kitabName) !== cleanKitab;
    });

    if (candidates.length > 0) {
      await db.kitabTopics.bulkPut(
        candidates.map((t) => ({
          ...t,
          kitabName: cleanKitab,
          updatedAt: now,
        }))
      );

      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.MAQRO_SAVE,
          entityType: 'kitab_topic_batch',
          entityId: categoryId,
          description: `Menerapkan nama kitab "${cleanKitab}" ke ${candidates.length} slot kategori ${category.name}`,
          metadata: {
            categoryId,
            kitabName: cleanKitab,
            onlyEmpty: Boolean(onlyEmpty),
            updatedCount: candidates.length,
          },
          createdAt: now,
        })
      );
    }

    return { updatedCount: candidates.length, totalSlots: topics.length };
  });
}

/**
 * Mengimpor daftar fasal Maqro (dari Excel) ke kategori aktif.
 * Slot yang sedang berstatus OPENED dilindungi agar tidak tertimpa.
 */
export async function bulkImportMaqroTopics(categoryId, validRows = []) {
  if (!categoryId) {
    throw new Error('Pilih kategori tujuan impor terlebih dahulu.');
  }
  if (!Array.isArray(validRows) || validRows.length === 0) {
    throw new Error('Tidak ada baris Maqro valid yang dipilih untuk diimpor.');
  }

  const now = nowISO();

  return db.transaction('rw', db.categories, db.kitabTopics, db.auditLogs, async () => {
    const category = await db.categories.get(categoryId);
    if (!category) {
      throw new Error('Kategori tidak ditemukan.');
    }

    const existing = await db.kitabTopics.where('categoryId').equals(categoryId).toArray();
    const existingBySlot = new Map(existing.map((item) => [item.slotNumber, item]));

    const toPut = [];
    let createdCount = 0;
    let updatedCount = 0;

    for (const row of validRows) {
      const slotNumber = Number(row.slotNumber);
      const prev = existingBySlot.get(slotNumber);

      if (prev && prev.status === TOPIC_STATUS.OPENED) {
        throw new Error(
          `Nomor Maqro #${slotNumber} sedang berstatus SUDAH DIBUKA sehingga tidak dapat ditimpa melalui impor.`
        );
      }

      if (prev) {
        updatedCount += 1;
        toPut.push({
          ...prev,
          kitabName: normalizeText(row.kitabName),
          fromFasal: normalizeText(row.fromFasal),
          toFasal: normalizeText(row.toFasal),
          notes: normalizeText(row.notes),
          updatedAt: now,
        });
      } else {
        createdCount += 1;
        toPut.push({
          id: generateUUID(),
          categoryId,
          slotNumber,
          kitabName: normalizeText(row.kitabName),
          fromFasal: normalizeText(row.fromFasal),
          toFasal: normalizeText(row.toFasal),
          notes: normalizeText(row.notes),
          status: TOPIC_STATUS.CLOSED,
          openedAt: null,
          openedByParticipantId: null,
          openedCount: 0,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    if (toPut.length > 0) {
      await db.kitabTopics.bulkPut(toPut);
    }

    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.MAQRO_IMPORT,
        entityType: 'kitab_topic_batch',
        entityId: categoryId,
        description: `Mengimpor ${toPut.length} slot Maqro untuk kategori ${category.name} (${createdCount} baru, ${updatedCount} diperbarui)`,
        metadata: {
          categoryId,
          categoryName: category.name,
          totalImported: toPut.length,
          createdCount,
          updatedCount,
        },
        createdAt: now,
      })
    );

    return { totalImported: toPut.length, createdCount, updatedCount };
  });
}

/**
 * Mengacak distribusi materi fasal across nomor 1..N menggunakan Web Crypto Fisher-Yates.
 * Hanya dapat dilakukan ketika belum ada nomor yang terbuka.
 */
export async function shuffleMaqroContents(categoryId) {
  if (!categoryId) {
    throw new Error('Pilih kategori terlebih dahulu.');
  }

  const now = nowISO();

  return db.transaction('rw', db.categories, db.kitabTopics, db.auditLogs, async () => {
    const category = await db.categories.get(categoryId);
    if (!category) {
      throw new Error('Kategori tidak ditemukan.');
    }

    const topics = await db.kitabTopics.where('categoryId').equals(categoryId).toArray();
    topics.sort((a, b) => a.slotNumber - b.slotNumber);

    if (topics.length < 2) {
      throw new Error('Minimal diperlukan 2 slot Maqro untuk melakukan pengacakan posisi nomor.');
    }

    const openedCount = topics.filter((t) => t.status === TOPIC_STATUS.OPENED).length;
    if (openedCount > 0) {
      throw new Error(
        `Tidak dapat mengacak nomor karena ${openedCount} kartu sudah dibuka peserta. Reset pilihan terlebih dahulu.`
      );
    }

    const hasContent = topics.some(
      (t) => normalizeText(t.kitabName) || normalizeText(t.fromFasal) || normalizeText(t.toFasal)
    );
    if (!hasContent) {
      throw new Error('Belum ada materi kitab/fasal yang diisi untuk diacak.');
    }

    const payloads = topics.map((t) => ({
      kitabName: t.kitabName,
      fromFasal: t.fromFasal,
      toFasal: t.toFasal,
      notes: t.notes,
    }));

    // Fisher-Yates menggunakan CSPRNG crypto.getRandomValues
    for (let i = payloads.length - 1; i > 0; i -= 1) {
      const j = secureRandomInt(i + 1);
      [payloads[i], payloads[j]] = [payloads[j], payloads[i]];
    }

    const updatedTopics = topics.map((topic, idx) => ({
      ...topic,
      kitabName: payloads[idx].kitabName,
      fromFasal: payloads[idx].fromFasal,
      toFasal: payloads[idx].toFasal,
      notes: payloads[idx].notes,
      updatedAt: now,
    }));

    await db.kitabTopics.bulkPut(updatedTopics);
    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.MAQRO_SHUFFLE,
        entityType: 'kitab_topic_batch',
        entityId: categoryId,
        description: `Mengacak posisi isi ${updatedTopics.length} nomor Maqro pada kategori ${category.name} dengan CSPRNG`,
        metadata: { categoryId, categoryName: category.name, slotCount: updatedTopics.length },
        createdAt: now,
      })
    );

    return updatedTopics;
  });
}

/**
 * Membuka kartu nomor Maqro yang dipilih peserta di panggung.
 */
export async function openMaqroSlot({
  topicId = null,
  categoryId = null,
  slotNumber = null,
  participantId = null,
  lockAfterOpen = true,
  operatorName = 'Admin Panitia',
}) {
  const now = nowISO();

  return db.transaction(
    'rw',
    db.categories,
    db.participants,
    db.drawResults,
    db.kitabTopics,
    db.topicSelections,
    db.auditLogs,
    async () => {
      let topic = topicId ? await db.kitabTopics.get(topicId) : null;
      if (!topic && categoryId && slotNumber !== null) {
        topic = await db.kitabTopics
          .where('[categoryId+slotNumber]')
          .equals([categoryId, Number(slotNumber)])
          .first();
      }

      if (!topic) {
        throw new Error('Kartu nomor Maqro tidak ditemukan.');
      }

      const category = await db.categories.get(topic.categoryId);
      if (!category) {
        throw new Error('Kategori Maqro tidak ditemukan.');
      }

      if (topic.status === TOPIC_STATUS.OPENED) {
        throw new Error(
          `Nomor Maqro #${topic.slotNumber} sudah dibuka sebelumnya dan tidak bisa dibuka lagi.`
        );
      }

      let participant = null;
      let drawResult = null;
      if (participantId) {
        participant = await db.participants.get(participantId);
        if (!participant) {
          throw new Error('Peserta yang dipilih tidak ditemukan.');
        }
        drawResult = await db.drawResults.where('participantId').equals(participant.id).first();
      }

      const updatedTopic = {
        ...topic,
        status: TOPIC_STATUS.OPENED,
        openedAt: now,
        openedByParticipantId: participant?.id || topic.openedByParticipantId || null,
        openedCount: (topic.openedCount || 0) + 1,
        updatedAt: now,
      };

      await db.kitabTopics.put(updatedTopic);

      const selection = {
        id: generateUUID(),
        categoryId: topic.categoryId,
        topicId: topic.id,
        slotNumber: topic.slotNumber,
        participantId: participant?.id || null,
        participantName: participant?.name || null,
        participantInstitution: participant?.institution || null,
        registrationNumber: participant?.registrationNumber || null,
        drawSequenceNumber: drawResult?.sequenceNumber || null,
        kitabName: topic.kitabName || '',
        fromFasal: topic.fromFasal || '',
        toFasal: topic.toFasal || '',
        notes: topic.notes || '',
        lockApplied: true,
        selectedAt: now,
        operatorName: normalizeText(operatorName) || 'Admin Panitia',
      };

      await db.topicSelections.add(selection);

      const actorLabel = participant
        ? `${participant.name}${drawResult ? ` (Urut #${drawResult.sequenceNumber})` : ''}`
        : 'Peserta Panggung';
      const fasalSummary =
        topic.fromFasal && topic.toFasal
          ? `${topic.kitabName || 'Kitab'}: ${topic.fromFasal} s.d. ${topic.toFasal}`
          : topic.kitabName || 'Materi belum diisi';

      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.MAQRO_OPEN,
          entityType: 'kitab_topic',
          entityId: topic.id,
          description: `${actorLabel} membuka Maqro #${topic.slotNumber} (${category.code}) — ${fasalSummary}`,
          metadata: {
            selection,
            lockAfterOpen: true,
          },
          createdAt: now,
        })
      );

      return {
        topic: updatedTopic,
        selection,
        category,
        participant,
        drawResult,
      };
    }
  );
}

/**
 * Mereset status terbuka kartu Maqro 1..N pada kategori menjadi TERTUTUP kembali,
 * tanpa menghapus daftar kitab & fasal yang sudah diatur admin.
 */
export async function resetMaqroBoard({ categoryId, reason = '', clearSelections = false }) {
  if (!categoryId) {
    throw new Error('Kategori wajib dipilih untuk reset papan Maqro.');
  }
  const cleanReason = normalizeText(reason);
  if (!cleanReason) {
    throw new Error('Alasan reset pilihan Maqro wajib diisi untuk jejak audit.');
  }

  const now = nowISO();

  return db.transaction(
    'rw',
    db.categories,
    db.kitabTopics,
    db.topicSelections,
    db.auditLogs,
    async () => {
      const category = await db.categories.get(categoryId);
      if (!category) {
        throw new Error('Kategori tidak ditemukan.');
      }

      const topics = await db.kitabTopics.where('categoryId').equals(categoryId).toArray();
      const openedTopics = topics.filter((t) => t.status === TOPIC_STATUS.OPENED);

      if (topics.length === 0) {
        throw new Error(`Kategori "${category.name}" belum memiliki slot Maqro.`);
      }

      const resetTopics = topics.map((t) => ({
        ...t,
        status: TOPIC_STATUS.CLOSED,
        openedAt: null,
        openedByParticipantId: null,
        updatedAt: now,
      }));

      await db.kitabTopics.bulkPut(resetTopics);

      let clearedSelectionsCount = 0;
      if (clearSelections) {
        clearedSelectionsCount = await db.topicSelections
          .where('categoryId')
          .equals(categoryId)
          .count();
        await db.topicSelections.where('categoryId').equals(categoryId).delete();
      } else {
        const existingSelections = await db.topicSelections
          .where('categoryId')
          .equals(categoryId)
          .toArray();
        const activeSelections = existingSelections.filter((s) => !s.cancelledAt);
        if (activeSelections.length > 0) {
          await db.topicSelections.bulkPut(
            activeSelections.map((s) => ({
              ...s,
              cancelledAt: now,
              cancelReason: cleanReason,
            }))
          );
        }
      }

      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.MAQRO_RESET,
          entityType: 'kitab_topic_batch',
          entityId: categoryId,
          description: `Reset papan Maqro kategori ${category.name} (${openedTopics.length} nomor dibuka ditutup kembali). Alasan: ${cleanReason}`,
          metadata: {
            scope: 'CATEGORY_BOARD',
            categoryId,
            categoryName: category.name,
            resetSlotsCount: openedTopics.length,
            totalSlots: topics.length,
            clearSelections: Boolean(clearSelections),
            clearedSelectionsCount,
            reason: cleanReason,
          },
          createdAt: now,
        })
      );

      return {
        categoryId,
        resetSlotsCount: openedTopics.length,
        totalSlots: topics.length,
        clearedSelectionsCount,
      };
    }
  );
}

/**
 * Mereset 1 slot Maqro yang sudah dibuka kembali ke status TERTUTUP tanpa memengaruhi slot lain.
 */
export async function resetSingleMaqroSlot({ topicId, reason = '' }) {
  if (!topicId) {
    throw new Error('Kartu Maqro wajib dipilih untuk direset.');
  }
  const cleanReason = normalizeText(reason);
  if (!cleanReason) {
    throw new Error('Alasan reset nomor Maqro wajib diisi untuk jejak audit.');
  }

  const now = nowISO();

  return db.transaction(
    'rw',
    db.categories,
    db.kitabTopics,
    db.topicSelections,
    db.auditLogs,
    async () => {
      const topic = await db.kitabTopics.get(topicId);
      if (!topic) {
        throw new Error('Kartu Maqro tidak ditemukan.');
      }
      if (topic.status !== TOPIC_STATUS.OPENED) {
        throw new Error(`Nomor Maqro #${topic.slotNumber} belum dibuka sehingga tidak perlu direset.`);
      }

      const category = await db.categories.get(topic.categoryId);
      const updated = {
        ...topic,
        status: TOPIC_STATUS.CLOSED,
        openedAt: null,
        openedByParticipantId: null,
        updatedAt: now,
      };
      await db.kitabTopics.put(updated);

      const relatedSelections = await db.topicSelections.where('topicId').equals(topic.id).toArray();
      const activeRelated = relatedSelections.filter((s) => !s.cancelledAt);
      if (activeRelated.length > 0) {
        await db.topicSelections.bulkPut(
          activeRelated.map((s) => ({
            ...s,
            cancelledAt: now,
            cancelReason: cleanReason,
          }))
        );
      }

      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.MAQRO_RESET,
          entityType: 'kitab_topic',
          entityId: topic.id,
          description: `Reset Maqro #${topic.slotNumber}${category ? ` (${category.code})` : ''} kembali tertutup. Alasan: ${cleanReason}`,
          metadata: {
            scope: 'SINGLE_SLOT',
            topicId: topic.id,
            slotNumber: topic.slotNumber,
            categoryId: topic.categoryId,
            categoryName: category?.name || null,
            reason: cleanReason,
          },
          createdAt: now,
        })
      );

      return updated;
    }
  );
}
