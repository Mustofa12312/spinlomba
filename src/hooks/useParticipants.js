import { useLiveQuery } from 'dexie-react-hooks';
import { getParticipantsWithDetails } from '../services/participantService.js';

export function useParticipants() {
  const participants = useLiveQuery(() => getParticipantsWithDetails(), []);

  return {
    participants: participants || [],
    loading: participants === undefined,
  };
}
