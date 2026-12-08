import 'fake-indexeddb/auto';
import '@testing-library/jest-dom';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach } from 'vitest';
import db from '../database/db.js';
import { initializeDatabase, resetDbInitStateForTests } from '../database/migrations.js';

if (!globalThis.crypto || !globalThis.crypto.getRandomValues) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

// Polyfill File.prototype.text & arrayBuffer jika environment jsdom memerlukannya
if (typeof File !== 'undefined' && !File.prototype.text) {
  File.prototype.text = function text() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(this);
    });
  };
}

if (typeof File !== 'undefined' && !File.prototype.arrayBuffer) {
  File.prototype.arrayBuffer = function arrayBuffer() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(this);
    });
  };
}

beforeEach(async () => {
  resetDbInitStateForTests();
  await db.open();
  await db.transaction(
    'rw',
    db.categories,
    db.participants,
    db.drawResults,
    db.drawHistory,
    db.kitabTopics,
    db.topicSelections,
    db.auditLogs,
    db.settings,
    async () => {
      await Promise.all([
        db.categories.clear(),
        db.participants.clear(),
        db.drawResults.clear(),
        db.drawHistory.clear(),
        db.kitabTopics.clear(),
        db.topicSelections.clear(),
        db.auditLogs.clear(),
        db.settings.clear(),
      ]);
    }
  );
  await initializeDatabase();
});

afterEach(async () => {
  localStorage.clear();
});
