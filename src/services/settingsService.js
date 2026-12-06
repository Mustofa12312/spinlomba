import db from '../database/db.js';
import { AUDIT_ACTIONS, DEFAULT_SETTINGS, SCHEMA_VERSION } from '../utils/constants.js';
import { nowISO } from '../utils/date.js';
import { hashPin, secureRandomInt } from '../utils/random.js';
import { validatePinInput } from '../utils/validation.js';
import { buildAuditEntry } from './auditService.js';

const RECOVERY_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRecoveryCode() {
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += RECOVERY_CHARSET[secureRandomInt(RECOVERY_CHARSET.length)];
  }
  return `PS-${raw.slice(0, 4)}-${raw.slice(4)}`;
}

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
      (k) => k !== 'pinHash' && k !== 'recoveryHash' && current[k] !== next[k]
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
  const recoveryCode = generateRecoveryCode();
  const [hashed, recoveryHash] = await Promise.all([
    hashPin(check.pin),
    hashPin(recoveryCode),
  ]);
  const saved = await updateSettings({
    pinEnabled: true,
    pinHash: hashed,
    recoveryHash,
  });
  return {
    settings: saved,
    recoveryCode,
  };
}

export async function disableAppPin() {
  return updateSettings({
    pinEnabled: false,
    pinHash: null,
    recoveryHash: null,
  });
}

export async function verifyRecoveryAndDisablePin(recoveryCodeInput) {
  const current = await getSettings();
  if (!current.pinEnabled || !current.recoveryHash) {
    throw new Error('Kode pemulihan PIN tidak tersedia pada perangkat ini.');
  }
  const normalized = String(recoveryCodeInput ?? '')
    .trim()
    .toUpperCase();
  const candidateHash = await hashPin(normalized);
  if (candidateHash !== current.recoveryHash) {
    return false;
  }
  await disableAppPin();
  return true;
}

export async function verifyAppPin(pin) {
  const current = await getSettings();
  if (!current.pinEnabled || !current.pinHash) return true;
  const candidateHash = await hashPin(String(pin ?? '').trim());
  return candidateHash === current.pinHash;
}
