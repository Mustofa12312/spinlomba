import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../database/db.js';
import { DEFAULT_SETTINGS } from '../utils/constants.js';

export function useSettings() {
  const stored = useLiveQuery(() => db.settings.get(DEFAULT_SETTINGS.id), []);
  const settings = useMemo(
    () => (stored ? { ...DEFAULT_SETTINGS, ...stored } : DEFAULT_SETTINGS),
    [stored]
  );

  return {
    settings,
    loading: stored === undefined,
  };
}
