import { SnehaDB } from './db';
import { createDexieActivityLogRepository } from './activityLogRepository';
import { createDexieMemoryRepository } from './memoryRepository';
import { createDexiePlanRepository } from './planRepository';
import { createDexieReportRepository } from './reportRepository';
import { createDexieQuestionRepository } from './questionRepository';
import { createDexieSyncStore } from './syncRepository';
import { createDexieConversationRepository } from './conversationRepository';

/** App-wide local database and repositories (browser only). */
export const localDb = new SnehaDB();
export const activityLogRepository = createDexieActivityLogRepository(localDb);
export const memoryRepository = createDexieMemoryRepository(localDb);
export const planRepository = createDexiePlanRepository(localDb);
export const reportRepository = createDexieReportRepository(localDb);
export const questionRepository = createDexieQuestionRepository(localDb);
export const syncStore = createDexieSyncStore(localDb);
export const conversationRepository = createDexieConversationRepository(localDb);
