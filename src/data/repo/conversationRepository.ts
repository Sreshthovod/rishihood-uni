import { ConversationTurn } from '../../services/voice/types';
import { SnehaDB } from './db';

/** What was said in patient conversations (text only). */
export interface ConversationRepository {
  add(turn: ConversationTurn): Promise<void>;
  list(patientId: string): Promise<ConversationTurn[]>;
}

export function createDexieConversationRepository(db: SnehaDB): ConversationRepository {
  return {
    async add(turn) { await db.conversation_turns.put(turn); },
    list: patientId => db.conversation_turns.where('patient_id').equals(patientId).sortBy('at')
  };
}
