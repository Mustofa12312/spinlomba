import db from '../database/db.js';
import { nowISO } from '../utils/date.js';
import { generateUUID } from '../utils/random.js';

/**
 * Membuat objek audit log terstruktur untuk disimpan dalam transaksi Dexie.
 */
export function buildAuditEntry({
  action,
  entityType,
  entityId,
  description,
  metadata = {},
  createdAt = nowISO(),
}) {
  return {
    id: generateUUID(),
    action,
    entityType,
    entityId: String(entityId ?? ''),
    description,
    metadata,
    createdAt,
  };
}

export async function logAudit(entry) {
  const record = buildAuditEntry(entry);
  await db.auditLogs.add(record);
  return record;
}

export async function getAuditLogs({ action = 'ALL', entityType = 'ALL', search = '', limit = 200 } = {}) {
  const allLogs = await db.auditLogs.orderBy('createdAt').reverse().toArray();
  const q = String(search || '').trim().toLowerCase();

  const filtered = allLogs.filter((item) => {
    if (action !== 'ALL' && item.action !== action) return false;
    if (entityType !== 'ALL' && item.entityType !== entityType) return false;
    if (q) {
      const hay = `${item.description} ${item.action} ${item.entityType} ${item.entityId}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return limit ? filtered.slice(0, limit) : filtered;
}

export async function getEntityAuditLogs(entityId) {
  if (!entityId) return [];
  const logs = await db.auditLogs.where('entityId').equals(entityId).toArray();
  return logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
