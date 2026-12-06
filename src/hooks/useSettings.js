import { useLiveQuery } from 'dexie-react-hooks';
import db from '../database/db.js';
import { DEFAULT_SETTINGS } from '../utils/constants.js';

export function useSettings() {
  const stored = useLiveQuery(() => db.settings.get(DEFAULT_SETTINGS.id), []);

  return {
    settings: stored ? { ...DEFAULT_SETTINGS, ...stored } : DEFAULT_SETTINGS,
    loading: stored === undefined,
  };
}
