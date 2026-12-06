import db from './db.js';
import { DEFAULT_SETTINGS, SCHEMA_VERSION } from '../utils/constants.js';
import { nowISO } from '../utils/date.js';

let initPromise = null;

/**
 * Menjalankan inisialisasi dan migrasi skema database lokal IndexedDB.
 * Menjamin pengaturan default tersedia saat pertama kali aplikasi dibuka.
 */
export async function initializeDatabase() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await db.open();

    const existingSettings = await db.settings.get(DEFAULT_SETTINGS.id);
    if (!existingSettings) {
      await db.settings.put({
        ...DEFAULT_SETTINGS,
        schemaVersion: SCHEMA_VERSION,
        updatedAt: nowISO(),
      });
    } else {
      const patch = {};
      if (!existingSettings.schemaVersion) {
        patch.schemaVersion = SCHEMA_VERSION;
      }
      if (
        existingSettings.eventLogo === '/assets/logo-panyeppen.svg' ||
        existingSettings.eventLogo === '/assets/Logo%20Doang.png' ||
        existingSettings.eventLogo === './assets/Logo%20Doang.png'
      ) {
        if (existingSettings.eventLogo !== DEFAULT_SETTINGS.eventLogo) {
          patch.eventLogo = DEFAULT_SETTINGS.eventLogo;
        }
      }
      if (Object.keys(patch).length > 0) {
        await db.settings.update(DEFAULT_SETTINGS.id, patch);
      }
    }

    return db;
  })();

  try {
    return await initPromise;
  } catch (error) {
    initPromise = null;
    throw error;
  }
}

/**
 * Mengambil estimasi pemakaian penyimpanan lokal browser (jika didukung).
 */
export async function getLocalStorageInfo() {
  try {
    if (navigator?.storage?.estimate) {
      const estimate = await navigator.storage.estimate();
      return {
        supported: true,
        usageBytes: estimate.usage || 0,
        quotaBytes: estimate.quota || 0,
      };
    }
  } catch {
    // Abaikan jika browser membatasi StorageManager API
  }
  return { supported: false, usageBytes: 0, quotaBytes: 0 };
}

export function resetDbInitStateForTests() {
  initPromise = null;
}
