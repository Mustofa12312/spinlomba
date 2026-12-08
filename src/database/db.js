import Dexie from 'dexie';
import { DB_NAME, SCHEMA_VERSION } from '../utils/constants.js';

export const db = new Dexie(DB_NAME);

db.version(1).stores({
  categories: 'id, &code, name, createdAt',
  participants: 'id, categoryId, status, [categoryId+status], registrationNumber, name, createdAt',
  drawResults:
    'id, &participantId, categoryId, &[categoryId+sequenceNumber], sequenceNumber, drawnAt',
  drawHistory: 'id, originalDrawResultId, participantId, categoryId, correctedAt',
  auditLogs: 'id, action, entityType, entityId, createdAt',
  settings: 'id',
});

db.version(SCHEMA_VERSION).stores({
  categories: 'id, &code, name, createdAt',
  participants: 'id, categoryId, status, [categoryId+status], registrationNumber, name, createdAt',
  drawResults:
    'id, &participantId, categoryId, &[categoryId+sequenceNumber], sequenceNumber, drawnAt',
  drawHistory: 'id, originalDrawResultId, participantId, categoryId, correctedAt',
  kitabTopics: 'id, categoryId, &[categoryId+slotNumber], slotNumber, status, openedAt',
  topicSelections: 'id, categoryId, topicId, participantId, slotNumber, selectedAt',
  auditLogs: 'id, action, entityType, entityId, createdAt',
  settings: 'id',
});

export default db;
