import { useLiveQuery } from 'dexie-react-hooks';
import { getParticipantsWithDetails } from '../services/participantService.js';

const EMPTY_LIST = [];

export function useParticipants() {
  const participants = useLiveQuery(() => getParticipantsWithDetails(), []);

  return {
    participants: participants ?? EMPTY_LIST,
    loading: participants === undefined,
  };
}
