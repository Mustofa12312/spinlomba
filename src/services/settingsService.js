import db from '../database/db.js';
import { AUDIT_ACTIONS, DEFAULT_SETTINGS, SCHEMA_VERSION } from '../utils/constants.js';
import { nowISO } from '../utils/date.js';
import { hashPin } from '../utils/random.js';
import { validatePinInput } from '../utils/validation.js';
import { buildAuditEntry } from './auditService.js';

export async function getSettings() {
  const stored = await db.settings.get(DEFAULT_SETTINGS.id);
  if (!stored) {
    const initial = {
      ...DEFAULT_SETTINGS,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: nowISO(),
    };
    await db.settings.put(initial);
    return initial;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
  };
}

export async function updateSettings(updates) {
  const now = nowISO();
  return db.transaction('rw', db.settings, db.auditLogs, async () => {
    const current = (await db.settings.get(DEFAULT_SETTINGS.id)) || {
      ...DEFAULT_SETTINGS,
      schemaVersion: SCHEMA_VERSION,
    };

    const next = {
      ...DEFAULT_SETTINGS,
      ...current,
      ...updates,
      id: DEFAULT_SETTINGS.id,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: now,
    };

    await db.settings.put(next);

    const changedFields = Object.keys(updates).filter(
      (k) => k !== 'pinHash' && current[k] !== next[k]
    );

    if (changedFields.length > 0) {
      await db.auditLogs.add(
        buildAuditEntry({
          action: AUDIT_ACTIONS.SETTINGS_UPDATE,
          entityType: 'settings',
          entityId: DEFAULT_SETTINGS.id,
          description: `Pengaturan aplikasi diperbarui (${changedFields.join(', ')})`,
          metadata: { changedFields },
          createdAt: now,
        })
      );
    }

    return next;
  });
}

export async function setAppPin(pin) {
  const check = validatePinInput(pin);
  if (!check.valid) {
    throw new Error(check.error);
  }
  const hashed = await hashPin(check.pin);
  return updateSettings({
    pinEnabled: true,
    pinHash: hashed,
  });
}

export async function disableAppPin() {
  return updateSettings({
    pinEnabled: false,
    pinHash: null,
  });
}

export async function verifyAppPin(pin) {
  const current = await getSettings();
  if (!current.pinEnabled || !current.pinHash) return true;
  const candidateHash = await hashPin(String(pin ?? '').trim());
  return candidateHash === current.pinHash;
}
