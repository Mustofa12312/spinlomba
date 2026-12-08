import db from '../database/db.js';
import { AUDIT_ACTIONS, PARTICIPANT_STATUS } from '../utils/constants.js';
import { nowISO } from '../utils/date.js';
import { generateUUID } from '../utils/random.js';
import { normalizeCategoryCode, validateCategoryInput } from '../utils/validation.js';
import { buildAuditEntry } from './auditService.js';

export async function getAllCategories() {
  return db.categories.orderBy('createdAt').toArray();
}

export async function getAllCategoriesWithStats() {
  const [categories, participants, drawResults] = await Promise.all([
    db.categories.orderBy('createdAt').toArray(),
    db.participants.toArray(),
    db.drawResults.toArray(),
  ]);

  const participantsByCat = new Map();
  for (const p of participants) {
    if (!participantsByCat.has(p.categoryId)) {
      participantsByCat.set(p.categoryId, []);
    }
    participantsByCat.get(p.categoryId).push(p);
  }

  const resultsByCat = new Map();
  for (const r of drawResults) {
    if (!resultsByCat.has(r.categoryId)) {
      resultsByCat.set(r.categoryId, []);
    }
    resultsByCat.get(r.categoryId).push(r);
  }

  return categories.map((cat) => {
    const catParticipants = participantsByCat.get(cat.id) || [];
    const catResults = resultsByCat.get(cat.id) || [];
    const totalParticipants = catParticipants.length;
    const pendingCount = catParticipants.filter(
      (p) => p.status === PARTICIPANT_STATUS.PENDING
    ).length;
    const drawnCount = catParticipants.filter(
      (p) => p.status === PARTICIPANT_STATUS.DRAWN
    ).length;
    const highestSequence = catResults.reduce(
      (max, item) => Math.max(max, item.sequenceNumber),
      0
    );
    const progressPercent =
      totalParticipants > 0 ? Math.round((drawnCount / totalParticipants) * 100) : 0;

    return {
      ...cat,
      totalParticipants,
      pendingCount,
      drawnCount,
      activeDrawCount: catResults.length,
      highestSequence,
      nextSequenceNumber: highestSequence + 1,
      progressPercent,
      isComplete: totalParticipants > 0 && pendingCount === 0,
    };
  });
}

export async function createCategory(input) {
  const validation = validateCategoryInput(input);
  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    const error = new Error(firstMsg);
    error.validationErrors = validation.errors;
    throw error;
  }

  const { code, name, description } = validation.normalized;
  const now = nowISO();

  return db.transaction('rw', db.categories, db.auditLogs, async () => {
    const existing = await db.categories.where('code').equals(code).first();
    if (existing) {
      const error = new Error(`Kode kategori "${code}" sudah digunakan. Gunakan kode yang berbeda.`);
      error.validationErrors = { code: error.message };
      throw error;
    }

    const category = {
      id: generateUUID(),
      code,
      name,
      description,
      createdAt: now,
      updatedAt: now,
    };

    await db.categories.add(category);
    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.CATEGORY_CREATE,
        entityType: 'category',
        entityId: category.id,
        description: `Kategori "${category.name}" (${category.code}) ditambahkan`,
        metadata: { category },
        createdAt: now,
      })
    );

    return category;
  });
}

export async function updateCategory(id, input) {
  const validation = validateCategoryInput(input);
  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    const error = new Error(firstMsg);
    error.validationErrors = validation.errors;
    throw error;
  }

  const { code, name, description } = validation.normalized;
  const now = nowISO();

  return db.transaction('rw', db.categories, db.auditLogs, async () => {
    const current = await db.categories.get(id);
    if (!current) {
      throw new Error('Kategori tidak ditemukan.');
    }

    const duplicate = await db.categories.where('code').equals(code).first();
    if (duplicate && duplicate.id !== id) {
      const error = new Error(`Kode kategori "${code}" sudah digunakan oleh kategori lain.`);
      error.validationErrors = { code: error.message };
      throw error;
    }

    const updated = {
      ...current,
      code,
      name,
      description,
      updatedAt: now,
    };

    await db.categories.put(updated);
    await db.auditLogs.add(
      buildAuditEntry({
        action: AUDIT_ACTIONS.CATEGORY_UPDATE,
        entityType: 'category',
        entityId: id,
        description: `Kategori "${updated.name}" (${updated.code}) diperbarui`,
        metadata: { before: current, after: updated },
        createdAt: now,
      })
    );

    return updated;
  });
}

export async function getCategoryDependencies(id) {
  const [participants, drawResults, kitabTopics, topicSelections] = await Promise.all([
    db.participants.where('categoryId').equals(id).toArray(),
    db.drawResults.where('categoryId').equals(id).toArray(),
    db.kitabTopics.where('categoryId').equals(id).toArray(),
    db.topicSelections.where('categoryId').equals(id).toArray(),
  ]);

  const pendingCount = participants.filter((p) => p.status === PARTICIPANT_STATUS.PENDING).length;
  const drawnCount = participants.filter((p) => p.status === PARTICIPANT_STATUS.DRAWN).length;

  return {
    participantCount: participants.length,
    pendingCount,
    drawnCount,
    drawResultCount: drawResults.length,
    kitabTopicsCount: kitabTopics.length,
    topicSelectionsCount: topicSelections.length,
    hasDependencies:
      participants.length > 0 || drawResults.length > 0 || topicSelections.length > 0,
  };
}

/**
 * Menghapus kategori dengan validasi relasi.
 * Kategori yang memiliki peserta/hasil undian tidak boleh dihapus langsung tanpa prosedur cascade eksplisit.
 */
export async function deleteCategory(id, { cascade = false, confirmCode = '', reason = '' } = {}) {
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
    async () => {
      const category = await db.categories.get(id);
      if (!category) {
        throw new Error('Kategori tidak ditemukan.');
      }

      const [participants, drawResults, topicSelections] = await Promise.all([
        db.participants.where('categoryId').equals(id).toArray(),
        db.drawResults.where('categoryId').equals(id).toArray(),
        db.topicSelections.where('categoryId').equals(id).toArray(),
      ]);

      const hasRelations =
        participants.length > 0 || drawResults.length > 0 || topicSelections.length > 0;
      if (hasRelations && !cascade) {
        throw new Error(
          `Kategori "${category.name}" memiliki ${participants.length} peserta, ${drawResults.length} hasil pengundian, dan ${topicSelections.length} riwayat Maqro sehingga tidak dapat dihapus langsung.`
        );
      }

      if (hasRelations && cascade) {
        if (normalizeCategoryCode(confirmCode) !== category.code) {
          throw new Error(
            `Konfirmasi kode kategori tidak cocok. Ketik "${category.code}" untuk melanjutkan penghapusan berjenjang.`
          );
        }

        const participantMap = new Map(participants.map((p) => [p.id, p]));
        for (const dr of drawResults) {
          const p = participantMap.get(dr.participantId);
          await db.drawHistory.add({
            id: generateUUID(),
            originalDrawResultId: dr.id,
            participantId: dr.participantId,
            participantName: p?.name || '(Tidak diketahui)',
            participantInstitution: p?.institution || '',
            registrationNumber: p?.registrationNumber || null,
            categoryId: category.id,
            categoryName: category.name,
            sequenceNumber: dr.sequenceNumber,
            drawnAt: dr.drawnAt,
            drawnBy: dr.drawnBy,
            status: 'CANCELLED',
            correctionType: 'CATEGORY_CASCADE_DELETE',
            reason:
              reason.trim() ||
              `Penghapusan kategori berjenjang pada "${category.name}" (${category.code})`,
            correctedAt: now,
            correctedBy: 'Admin Panitia',
            beforeData: dr,
            afterData: null,
          });
        }

        await db.drawResults.where('categoryId').equals(id).delete();
        await db.participants.where('categoryId').equals(id).delete();
        await db.topicSelections.where('categoryId').equals(id).delete();
        await db.kitabTopics.where('categoryId').equals(id).delete();
        await db.categories.delete(id);

        await db.auditLogs.add(
          buildAuditEntry({
            action: AUDIT_ACTIONS.CATEGORY_CASCADE_DELETE,
            entityType: 'category',
            entityId: id,
            description: `Kategori "${category.name}" (${category.code}) dihapus berjenjang beserta ${participants.length} peserta dan ${drawResults.length} hasil undian`,
            metadata: {
              category,
              deletedParticipantsCount: participants.length,
              cancelledDrawResultsCount: drawResults.length,
              reason: reason.trim() || null,
            },
            createdAt: now,
          })
        );

        return {
          deleted: true,
          cascade: true,
          deletedParticipantsCount: participants.length,
          cancelledDrawResultsCount: drawResults.length,
        };
      }

      await db.kitabTopics.where('categoryId').equals(id).delete();
      await db.categories.delete(id);
      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.CATEGORY_DELETE,
          entityType: 'category',
          entityId: id,
          description: `Kategori "${category.name}" (${category.code}) dihapus`,
          metadata: { category },
          createdAt: now,
        })
      );

      return { deleted: true, cascade: false, deletedParticipantsCount: 0, cancelledDrawResultsCount: 0 };
    }
  );
}
