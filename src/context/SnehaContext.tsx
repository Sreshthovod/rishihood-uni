import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { 
  PatientProfile, 
  CaregiverProfile,
  ActiveAppRole,
  DailyRoutineItem,
  MemoryItem, 
  IndependentCareReminder, 
  ContextualInteraction, 
  ActivityMetric, 
  CognitiveActivityType,
  PersonalizationAdaptation,
  SupportedLanguage
} from '../types/sneha';
import { RegionalThemeId } from '../types/regionalTheme';
import { REGIONAL_THEMES, DEFAULT_THEME_ID } from '../data/regionalThemes';
import { createEmptyProfile, createEmptyCaregiverProfile } from '../data/emptyPatient';
import { buildDemoPatient, isLegacySeedProfile, LEGACY_SEED_METRIC_IDS } from '../data/demoPatient';
import { ActivityAttempt, ActivityLog, ActivitySession, EMPTY_ACTIVITY_LOG } from '../domain/activityLog';
import { activityLogRepository, localDb, memoryRepository, planRepository, questionRepository, reportRepository, syncStore } from '../data/repo';
import { convertEmbeddedFamilyPhotos, migrateMemoryBank, sha256Hex } from '../data/repo/memoryMigration';
import {
  CONSENT_STATEMENT_V1, createMemory, deleteMemory as tombstoneMemory, editMemory, MemoryInput, MemoryRecord, MemorySource, MemoryState,
  MemoryValidationError, setMemoryExcluded, setMemoryState, validateUpload
} from '../domain/memoryBank';
import { migrateLocalStorage } from '../data/repo/localMigration';
import { closeInterruptedSessions } from '../domain/sessionRecorder';
import { LocalePreferences, normalizePreferences, preferencesFromLegacy } from '../locale/preferences';
import { packFor } from '../locale/registry';
import { addExclusion, ContentExclusion, ExclusionReason, setExclusionActive } from '../domain/contentExclusion';
import { newId } from '../utils/id';
import { engagementCollector } from '../services/activityEngine/EngagementCollector';
import { storageService } from '../services/storageService';
import { AdaptivePlan, buildAdaptivePlan, ContextNote } from '../domain/adaptation';
import { levelsForDate, StoredPlan, storedPlanId, todayLevels, toStoredPlan } from '../domain/difficultyState';
import { DEFAULT_PATIENT_TIME_ZONE, localDayKey } from '../domain/metrics';
import { planAvailability } from '../services/planAvailability';
import { workflowService } from '../services/workflowService';
import { 
  PersonalMemory, 
  SessionContext, 
  ActivityResult, 
  SessionSummary, 
  CaregiverObservation, 
  SnehaCaregiverRequest
} from '../types/workflow';
import { nerService } from '../services/nerService';
import { voiceService } from '../services/voiceService';
import { voiceCommandService } from '../services/voiceCommandService';
import { COMPANION_LANGUAGE_PACKS } from '../data/regionalTranslations';

export type AppMode = 'patient' | 'activities' | 'caregiver' | 'doctor';

// Unchanged starting levels from earlier versions; adaptation rules are reworked in a later phase.
const DEFAULT_ACTIVITY_DIFFICULTY: Record<CognitiveActivityType, number> = {
  photo_recall: 2,
  object_recognition: 2,
  pattern_sequence: 2,
  story_recall: 2,
  routine_recall: 1
};

interface SnehaContextType {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  activeRole: ActiveAppRole;
  setActiveRole: (role: ActiveAppRole) => void;
  patientSessionView: 'conversation' | 'activities';
  setPatientSessionView: (view: 'conversation' | 'activities') => void;
  sessionDurationSeconds: number;
  setSessionDurationSeconds: (seconds: number) => void;
  isMemoryRecallFocus: boolean;
  setIsMemoryRecallFocus: (focus: boolean) => void;
  launchPatientSession: (durationSeconds?: number) => void;
  exitPatientSession: () => void;
  profile: PatientProfile;
  updateProfile: (updated: Partial<PatientProfile>) => void;
  caregiverProfile: CaregiverProfile;
  updateCaregiverProfile: (updated: Partial<CaregiverProfile>) => void;
  setLanguage: (lang: SupportedLanguage) => void;

  // Caregiver routine configuration for patient
  addRoutineItem: (item: Omit<DailyRoutineItem, 'id'>) => void;
  updateRoutineItem: (id: string, updated: Partial<DailyRoutineItem>) => void;
  deleteRoutineItem: (id: string) => void;

  // Caregiver independent medical reminder configuration for patient
  addIndependentReminder: (reminder: Omit<IndependentCareReminder, 'id' | 'isTaken' | 'strictlyIndependent'>) => void;
  deleteIndependentReminder: (id: string) => void;
  
  // Regional Theme (Cultural backgrounds chosen by user)
  currentTheme: RegionalThemeId;
  setRegionalTheme: (theme: RegionalThemeId, announce?: boolean) => void;
  showThemeSelector: boolean;
  setShowThemeSelector: (show: boolean) => void;

  // Caretaker Intake Setup Modal (Initial onboarding window)
  showCaretakerSetup: boolean;
  setShowCaretakerSetup: (show: boolean) => void;

  // Voice Command Assistant state
  isVoiceAssistantActive: boolean;
  setIsVoiceAssistantActive: (active: boolean) => void;
  readCurrentScreenAloud: () => void;

  // Memory Bank (Module 2)
  memories: MemoryItem[];
  addMemory: (mem: Omit<MemoryItem, 'id' | 'timestamp'>) => void;
  deleteMemory: (id: string) => void;

  // Cognitive Activity Engine & Tracking (Modules 4, 5, 6)
  currentActivity: CognitiveActivityType | null;
  setCurrentActivity: (act: CognitiveActivityType | null) => void;
  /** Today's level per activity, from today's plan (levels change at most once a day). */
  activityDifficulty: Record<CognitiveActivityType, number>;
  /** Today's adaptive plan with its reasons; null while records are loading. */
  todayPlan: AdaptivePlan | null;
  /** Every stored daily plan of this patient (the record of level decisions). */
  planHistory: StoredPlan[];
  metricsHistory: ActivityMetric[];
  recordActivityMetric: (metric: Omit<ActivityMetric, 'id' | 'timestamp'>) => void;
  adaptations: PersonalizationAdaptation[];

  // Raw activity sessions/attempts: the only input to report calculations (src/domain/metrics.ts)
  activityLog: ActivityLog;
  activityLogStatus: 'loading' | 'ready' | 'error';
  saveActivitySession: (session: ActivitySession) => void;
  saveActivityAttempt: (attempt: ActivityAttempt) => void;
  /** Last local-storage failure shown to the caregiver, or null. */
  storageError: string | null;
  dismissStorageError: () => void;

  // Memory Bank (personal memories and their photos, stored on this device)
  memoryBank: MemoryRecord[];
  memoryBankStatus: 'loading' | 'ready' | 'error';
  addMemoryRecord: (input: MemoryInput, options?: { photo?: PhotoUpload; source?: MemorySource }) => Promise<MemoryRecord>;
  editMemoryRecord: (id: string, input: MemoryInput, photo?: PhotoUpload | 'remove') => Promise<void>;
  setMemoryRecordState: (id: string, state: MemoryState) => void;
  setMemoryRecordExcluded: (id: string, excluded: boolean, reason: string | null) => void;
  deleteMemoryRecord: (id: string) => Promise<void>;
  /** Stores a family photo and returns its media id. */
  storeFamilyPhoto: (photo: PhotoUpload) => Promise<string>;
  deleteStoredPhoto: (mediaId: string) => Promise<void>;

  // Locale settings, each chosen separately (see locale/preferences.ts)
  localePreferences: LocalePreferences;
  updateLocalePreferences: (changes: Partial<Omit<LocalePreferences, 'version'>>) => void;
  /** Spoken language that has no voice on this device, while that is the case; otherwise null. */
  speechUnavailableLanguage: SupportedLanguage | null;

  // Content reported as wrong or upsetting, disabled for this patient
  contentExclusions: ContentExclusion[];
  reportContent: (ref: string, reason: ExclusionReason, note?: string) => void;
  setContentExclusionActive: (id: string, active: boolean) => void;

  // Synthetic demo patient (loaded only on explicit request)
  isDemoPatient: boolean;
  loadDemoPatient: () => void;
  exitDemoPatient: () => void;

  // Contextual Reminders & Independent Care Reminders (Module 7)
  contextualInteractions: ContextualInteraction[];
  independentReminders: IndependentCareReminder[];
  toggleReminderStatus: (id: string) => void;
  answerContextualInteraction: (id: string, answer: string) => void;

  // Conversational Messages (Module 3)
  conversation: { sender: 'sneha' | 'patient'; text: string; time: string }[];
  sendPatientSpeech: (text: string) => void;
  isSpeaking: boolean;
  isListening: boolean;
  setIsListening: (val: boolean) => void;
  stopVoiceCompanion: () => void;

  // 3-Day Demo & Workflow Integration (Modules 2, 4, 5, 6)
  demoDay: 1 | 2 | 3;
  setDemoDay: (day: 1 | 2 | 3) => void;
  advanceDemoDay: () => 1 | 2 | 3;
  personalMemories: PersonalMemory[];
  addPersonalMemory: (mem: Omit<PersonalMemory, 'memory_id' | 'created_at'>) => void;
  deletePersonalMemory: (id: string) => void;
  sessionContext: SessionContext | null;
  setSessionContext: (ctx: SessionContext | null) => void;
  caregiverObservations: CaregiverObservation[];
  addCaregiverObservation: (obs: Omit<CaregiverObservation, 'observation_id' | 'timestamp' | 'observed_at'>) => void;
  importCaregiverObservations: (incoming: CaregiverObservation[]) => void;
  importMemoryRecords: (records: MemoryRecord[]) => Promise<void>;
  removePatientFromDevice: () => void;
  caregiverRequests: SnehaCaregiverRequest[];
  resolveCaregiverRequest: (id: string) => void;
  activityResults: ActivityResult[];
  recordActivityResult: (res: ActivityResult) => void;
  sessionSummaries: SessionSummary[];
}

/** A photo chosen by the caregiver, with their confirmation of the consent statement. */
export interface PhotoUpload {
  file: Blob;
  consentConfirmed: boolean;
}

const SnehaContext = createContext<SnehaContextType | undefined>(undefined);

export const SnehaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<AppMode>(() => storageService.load('app_mode', 'caregiver'));
  const [activeRole, setActiveRoleState] = useState<ActiveAppRole>(() => storageService.load('active_role', 'caregiver'));
  const [patientSessionView, setPatientSessionView] = useState<'conversation' | 'activities'>('conversation');
  const [profile, setProfile] = useState<PatientProfile>(() => {
    const stored = storageService.load<PatientProfile | null>('patient_profile', null);
    if (!stored) return createEmptyProfile();
    // Older versions seeded this synthetic profile by default; label it as demo data.
    return isLegacySeedProfile(stored) && !stored.isDemo ? { ...stored, isDemo: true } : stored;
  });
  const [caregiverProfile, setCaregiverProfile] = useState<CaregiverProfile>(() =>
    storageService.load<CaregiverProfile | null>('caregiver_profile', null) ?? createEmptyCaregiverProfile()
  );
  const [sessionDurationSeconds, setSessionDurationSecondsState] = useState<number>(() =>
    storageService.load('session_duration_sec', caregiverProfile.sessionDurationSeconds || 60)
  );
  const [isMemoryRecallFocus, setIsMemoryRecallFocus] = useState<boolean>(false);
  const [memories, setMemories] = useState<MemoryItem[]>(() => storageService.load<MemoryItem[]>('memories', []));
  const [independentReminders, setIndependentReminders] = useState<IndependentCareReminder[]>(() => 
    storageService.load<IndependentCareReminder[]>('reminders', [])
  );
  const [contextualInteractions, setContextualInteractions] = useState<ContextualInteraction[]>(() => 
    storageService.load<ContextualInteraction[]>('contextual', [])
  );
  const [metricsHistory, setMetricsHistory] = useState<ActivityMetric[]>(() => 
    // Drop the fabricated metrics older versions seeded on first run
    storageService.load<ActivityMetric[]>('metrics', []).filter(m => !LEGACY_SEED_METRIC_IDS.has(m.id))
  );
  const [activityLog, setActivityLog] = useState<ActivityLog>(EMPTY_ACTIVITY_LOG);
  const [activityLogStatus, setActivityLogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [memoryBank, setMemoryBank] = useState<MemoryRecord[]>([]);
  const [memoryBankStatus, setMemoryBankStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [adaptations, setAdaptations] = useState<PersonalizationAdaptation[]>(() => 
    storageService.load('adaptations', [])
  );
  const [currentActivity, setCurrentActivity] = useState<CognitiveActivityType | null>(null);

  // Levels saved by earlier versions (changed after every answer). Only the starting point
  // for a patient with no plans yet; after that, stored daily plans decide the levels.
  const [legacyDifficulty, setActivityDifficulty] = useState<Record<CognitiveActivityType, number>>(() =>
    storageService.load('activity_difficulty', DEFAULT_ACTIVITY_DIFFICULTY)
  );
  const [storedPlans, setStoredPlans] = useState<StoredPlan[] | null>(null);

  const [localePreferences, setLocalePreferences] = useState<LocalePreferences>(() =>
    normalizePreferences(storageService.load<unknown>('locale_preferences', null), profile.primaryLanguage)
  );
  const [speechUnavailableLanguage, setSpeechUnavailableLanguage] = useState<SupportedLanguage | null>(null);
  const [contentExclusions, setContentExclusions] = useState<ContentExclusion[]>(() =>
    storageService.load<ContentExclusion[]>('content_exclusions', [])
  );

  // Regional Theme (User selected cultural backgrounds)
  const [currentTheme, setCurrentThemeState] = useState<RegionalThemeId>(() => 
    storageService.load('regional_theme', DEFAULT_THEME_ID)
  );
  const [showThemeSelector, setShowThemeSelector] = useState<boolean>(false);
  const [showCaretakerSetup, setShowCaretakerSetup] = useState<boolean>(false);
  const [isVoiceAssistantActive, setIsVoiceAssistantActive] = useState<boolean>(true);

  // Voice Companion states
  const [conversation, setConversation] = useState<{ sender: 'sneha' | 'patient'; text: string; time: string }[]>([
    {
      sender: 'sneha',
      text: `Namaste! I hope your morning tea was refreshing. How is your garden looking today?`,
      time: '09:00 AM'
    }
  ]);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);

  // 3-Day Demo & Workflow Engine state (workflowService)
  const [demoDay, setDemoDayState] = useState<1 | 2 | 3>(() => workflowService.getDemoDay());
  const [personalMemories, setPersonalMemories] = useState<PersonalMemory[]>(() => workflowService.getMemories());
  const [sessionContext, setSessionContextState] = useState<SessionContext | null>(() => workflowService.getSessionContext());
  const [caregiverObservations, setCaregiverObservations] = useState<CaregiverObservation[]>(() => workflowService.getCaregiverObservations());
  const [caregiverRequests, setCaregiverRequests] = useState<SnehaCaregiverRequest[]>(() => workflowService.getCaregiverRequests());
  const [activityResults, setActivityResultsState] = useState<ActivityResult[]>(() => workflowService.getActivityResults());
  const [sessionSummaries, setSessionSummariesState] = useState<SessionSummary[]>(() => workflowService.getSessionSummaries());

  // Workflow Handlers
  const setDemoDay = (day: 1 | 2 | 3) => {
    setDemoDayState(day);
    workflowService.setDemoDay(day);
  };

  const advanceDemoDay = (): 1 | 2 | 3 => {
    const next = workflowService.advanceDemoDay();
    setDemoDayState(next);
    return next;
  };

  const addPersonalMemory = (mem: Omit<PersonalMemory, 'memory_id' | 'created_at'>) => {
    const added = workflowService.addMemory(mem);
    setPersonalMemories(workflowService.getMemories());
    setCaregiverRequests(workflowService.getCaregiverRequests());
  };

  const deletePersonalMemory = (id: string) => {
    workflowService.deleteMemory(id);
    setPersonalMemories(workflowService.getMemories());
  };

  const setSessionContext = (ctx: SessionContext | null) => {
    setSessionContextState(ctx);
    workflowService.setSessionContext(ctx);
  };

  /** Notes made on another device, from cloud sync. */
  const importCaregiverObservations = (incoming: CaregiverObservation[]) => {
    setCaregiverObservations([...workflowService.importCaregiverObservations(incoming)]);
  };

  const addCaregiverObservation = (obs: Omit<CaregiverObservation, 'observation_id' | 'timestamp' | 'observed_at'>) => {
    workflowService.addCaregiverObservation(obs);
    setCaregiverObservations(workflowService.getCaregiverObservations());
  };

  const resolveCaregiverRequest = (id: string) => {
    workflowService.resolveCaregiverRequest(id);
    setCaregiverRequests(workflowService.getCaregiverRequests());
  };

  const recordActivityResult = (res: ActivityResult) => {
    workflowService.recordActivityResult(res);
    setActivityResultsState(workflowService.getActivityResults());
  };

  // Replaces all patient-scoped data. Only reachable through the demo actions below,
  // which refuse to run while a real (non-demo) patient is configured.
  const replacePatientData = (next: ReturnType<typeof buildDemoPatient> | null) => {
    workflowService.resetAll();
    engagementCollector.clear();
    if (next) workflowService.replaceMemories(next.personalMemories);

    setProfile(next ? next.profile : createEmptyProfile());
    setCaregiverProfile(next ? next.caregiverProfile : createEmptyCaregiverProfile());
    setMemories(next ? next.memories : []);
    setIndependentReminders(next ? next.reminders : []);
    setContextualInteractions(next ? next.contextualInteractions : []);
    const previousPatientId = profile.id;
    setMemoryBank(prev => [...prev.filter(m => m.patient_id !== previousPatientId), ...(next ? next.memoryRecords : [])]);
    memoryRepository.deletePatientData(previousPatientId)
      .then(() => (next ? memoryRepository.importMemories(next.memoryRecords) : undefined))
      .catch(reportStorageFailure);
    planRepository.deletePatientData(previousPatientId).catch(reportStorageFailure);
    reportRepository.deletePatientData(previousPatientId).catch(reportStorageFailure);
    questionRepository.deletePatientData(previousPatientId).catch(reportStorageFailure);
    syncStore.deletePatientData(previousPatientId).catch(reportStorageFailure);
    setActivityLog(prev => {
      const kept = {
        sessions: prev.sessions.filter(s => s.patient_id !== previousPatientId),
        attempts: prev.attempts.filter(a => a.patient_id !== previousPatientId)
      };
      return next
        ? { sessions: [...kept.sessions, ...next.activityLog.sessions], attempts: [...kept.attempts, ...next.activityLog.attempts] }
        : kept;
    });
    activityLogRepository.deletePatientData(previousPatientId)
      .then(() => (next ? activityLogRepository.importLog(next.activityLog) : undefined))
      .catch(reportStorageFailure);
    setActivityDifficulty(DEFAULT_ACTIVITY_DIFFICULTY);
    setContentExclusions(prev => prev.filter(e => e.patient_id !== previousPatientId));
    setLocalePreferences(preferencesFromLegacy(next ? next.profile.primaryLanguage : undefined));
    setMetricsHistory([]);
    setAdaptations([]);
    setCurrentThemeState(next ? 'assam' : DEFAULT_THEME_ID);

    setDemoDayState(workflowService.getDemoDay());
    setPersonalMemories(workflowService.getMemories());
    setSessionContextState(null);
    setCaregiverObservations([]);
    setCaregiverRequests([]);
    setActivityResultsState([]);
    setSessionSummariesState([]);
  };

  const loadDemoPatient = () => {
    if (profile.name.trim() && !profile.isDemo) return;
    replacePatientData(buildDemoPatient());
  };

  /** Removes this patient's records from this device (e.g. a shared computer). The cloud copy is not touched. */
  const removePatientFromDevice = () => {
    replacePatientData(null);
  };

  const exitDemoPatient = () => {
    if (!profile.isDemo) return;
    replacePatientData(null);
  };

  // Persist state changes
  useEffect(() => { storageService.save('app_mode', mode); }, [mode]);
  useEffect(() => { storageService.save('active_role', activeRole); }, [activeRole]);
  useEffect(() => { storageService.save('patient_profile', profile); }, [profile]);
  useEffect(() => { storageService.save('caregiver_profile', caregiverProfile); }, [caregiverProfile]);
  useEffect(() => { storageService.save('regional_theme', currentTheme); }, [currentTheme]);
  useEffect(() => { storageService.save('memories', memories); }, [memories]);
  useEffect(() => { storageService.save('reminders', independentReminders); }, [independentReminders]);
  useEffect(() => { storageService.save('contextual', contextualInteractions); }, [contextualInteractions]);
  useEffect(() => { storageService.save('metrics', metricsHistory); }, [metricsHistory]);
  useEffect(() => { storageService.save('activity_difficulty', legacyDifficulty); }, [legacyDifficulty]);
  useEffect(() => { storageService.save('locale_preferences', localePreferences); }, [localePreferences]);
  useEffect(() => { storageService.save('content_exclusions', contentExclusions); }, [contentExclusions]);

  // Screen-text language and direction on <html>, so browsers pick the right fonts for the script
  useEffect(() => {
    const pack = packFor(localePreferences.interfaceLanguage);
    document.documentElement.lang = pack.bcp47;
    document.documentElement.dir = pack.direction;
  }, [localePreferences.interfaceLanguage]);

  useEffect(() => voiceService.onSpeechStatus(({ lang, status }) => {
    setSpeechUnavailableLanguage(prev => (status === 'no_voice' ? lang : prev === lang ? null : prev));
  }), []);

  // Load raw activity records from IndexedDB (after the one-time localStorage migration)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await migrateLocalStorage(localDb, localStorage);
        loadMemoryBank();
        const stored = await activityLogRepository.load();
        const interrupted = closeInterruptedSessions(stored, Date.now());
        await Promise.all(interrupted.map(s => activityLogRepository.saveSession(s)));
        const log = {
          ...stored,
          sessions: stored.sessions.map(s => interrupted.find(i => i.id === s.id) ?? s)
        };
        if (cancelled) return;
        // Keep anything recorded while loading (e.g. a demo loaded immediately)
        setActivityLog(prev => ({
          sessions: [...log.sessions.filter(s => !prev.sessions.some(p => p.id === s.id)), ...prev.sessions],
          attempts: [...log.attempts.filter(a => !prev.attempts.some(p => p.id === a.id)), ...prev.attempts]
        }));
        setActivityLogStatus('ready');
      } catch (e) {
        console.error('Loading activity records failed:', e);
        if (!cancelled) {
          setActivityLogStatus('error');
          setStorageError('Activity records could not be loaded from this device. New activity may not be saved.');
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Memory Bank: one-time migration of the older memory lists, then load; embedded family photos move to stored media.
  const loadMemoryBank = async () => {
    try {
      await migrateMemoryBank(localDb, localStorage);
      setMemoryBank(await memoryRepository.loadMemories());
      setMemoryBankStatus('ready');
      const converted = await convertEmbeddedFamilyPhotos(localDb, profile.id, profile.familyMembers ?? []);
      if (converted) setProfile(prev => ({ ...prev, familyMembers: converted }));
    } catch (e) {
      console.error('Loading the Memory Bank failed:', e);
      setMemoryBankStatus('error');
      setStorageError('The Memory Bank could not be loaded from this device.');
    }
  };

  const actor = () => caregiverProfile.name.trim() || 'Caregiver';

  /** Validates and stores a photo; throws MemoryValidationError with a caregiver-readable message. */
  const storePhoto = async (photo: PhotoUpload): Promise<string> => {
    const problem = validateUpload({ type: photo.file.type, size: photo.file.size });
    if (problem) throw new MemoryValidationError(problem);
    if (!photo.consentConfirmed) throw new MemoryValidationError('Confirm that you are allowed to use this photo.');
    const id = newId();
    const at = new Date().toISOString();
    await memoryRepository.saveMedia({
      id, patient_id: profile.id, blob: photo.file, mime_type: photo.file.type, byte_size: photo.file.size,
      sha256: await sha256Hex(photo.file), created_at: at,
      consent: { statement: CONSENT_STATEMENT_V1, confirmed_by: actor(), confirmed_at: at }
    });
    return id;
  };

  const putMemory = (record: MemoryRecord, removedMediaId: string | null = null) => {
    setMemoryBank(prev => [...prev.filter(m => m.id !== record.id), record]);
    return memoryRepository.saveMemoryReplacingMedia(record, removedMediaId).catch(e => {
      reportStorageFailure(e);
      throw e;
    });
  };

  /** Memory Bank entries from another device, from cloud sync (photos are not synced yet). */
  const importMemoryRecords = async (records: MemoryRecord[]) => {
    for (const r of records) await putMemory(r);
  };

  const findMemory = (id: string) => {
    const m = memoryBank.find(r => r.id === id);
    if (!m) throw new MemoryValidationError('This memory no longer exists.');
    return m;
  };

  const addMemoryRecord = async (input: MemoryInput, options: { photo?: PhotoUpload; source?: MemorySource } = {}) => {
    const mediaId = options.photo ? await storePhoto(options.photo) : null;
    const record = createMemory({ ...input, media_id: mediaId ?? input.media_id ?? null }, {
      id: newId(), patientId: profile.id, actor: options.source === 'patient_conversation' ? 'SNEHA (heard in conversation)' : actor(),
      now: new Date().toISOString(), source: options.source
    });
    await putMemory(record);
    return record;
  };

  const editMemoryRecord = async (id: string, input: MemoryInput, photo?: PhotoUpload | 'remove') => {
    const current = findMemory(id);
    let mediaId = current.media_id;
    if (photo === 'remove') mediaId = null;
    else if (photo) mediaId = await storePhoto(photo);
    const updated = editMemory(current, { ...input, media_id: mediaId }, { actor: actor(), now: new Date().toISOString() });
    await putMemory(updated, current.media_id && current.media_id !== mediaId ? current.media_id : null);
  };

  const setMemoryRecordState = (id: string, state: MemoryState) => {
    putMemory(setMemoryState(findMemory(id), state, { actor: actor(), now: new Date().toISOString() })).catch(() => {});
  };

  const setMemoryRecordExcluded = (id: string, excluded: boolean, reason: string | null) => {
    putMemory(setMemoryExcluded(findMemory(id), excluded, reason, new Date().toISOString())).catch(() => {});
  };

  /** Erases the memory's content and its photo; a tombstone remains for sync. */
  const deleteMemoryRecord = async (id: string) => {
    const current = findMemory(id);
    await putMemory(tombstoneMemory(current, new Date().toISOString()), current.media_id);
  };

  const deleteStoredPhoto = (mediaId: string) => memoryRepository.deleteMedia(mediaId).catch(reportStorageFailure);

  // ── Daily adaptive plan (src/domain/adaptation.ts) ──
  useEffect(() => {
    let live = true;
    setStoredPlans(null);
    planRepository.loadPlans(profile.id)
      .then(rows => { if (live) setStoredPlans(rows); })
      .catch(e => { reportStorageFailure(e); if (live) setStoredPlans([]); });
    return () => { live = false; };
  }, [profile.id]);

  const timeZone = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
  const planDate = localDayKey(new Date().toISOString(), timeZone);
  const todayPlan = useMemo<AdaptivePlan | null>(() => {
    // Wait for every input, so a plan is never decided from half-loaded records.
    if (!storedPlans || activityLogStatus !== 'ready' || memoryBankStatus === 'loading') return null;
    const notes: ContextNote[] = caregiverObservations
      .filter(o => o.patient_id === profile.id)
      .map(o => ({ id: o.observation_id, observed_at: o.observed_at ?? null, category: o.category, effect: o.effect ?? null }));
    const { baseline, decided } = levelsForDate(storedPlans, profile.id, planDate, legacyDifficulty);
    return buildAdaptivePlan({
      date: planDate, now: new Date().toISOString(), timeZone, patientId: profile.id,
      voiceLanguage: profile.primaryLanguage, baseline, decided, notes, log: activityLog,
      ...planAvailability(profile, memoryBank, contentExclusions)
    });
  }, [storedPlans, activityLogStatus, memoryBankStatus, caregiverObservations, profile, planDate, timeZone, legacyDifficulty, activityLog, memoryBank, contentExclusions]);

  useEffect(() => {
    if (!todayPlan || !storedPlans || storedPlans.some(p => p.id === storedPlanId(todayPlan))) return;
    const row = toStoredPlan(todayPlan, new Date().toISOString());
    planRepository.savePlanIfAbsent(row)
      .then(() => planRepository.loadPlans(row.patient_id))
      .then(rows => setStoredPlans(rows))
      .catch(reportStorageFailure);
  }, [todayPlan, storedPlans]);

  const activityDifficulty = todayPlan ? todayLevels(todayPlan, legacyDifficulty) : legacyDifficulty;

  const reportStorageFailure = (e: unknown) => {
    console.error('Saving activity record failed:', e);
    setStorageError('An activity record could not be saved on this device. Check available storage and try again.');
  };

  const saveActivitySession = (session: ActivitySession) => {
    setActivityLog(prev => ({
      ...prev,
      sessions: [...prev.sessions.filter(s => s.id !== session.id), session]
    }));
    activityLogRepository.saveSession(session).catch(reportStorageFailure);
  };

  const saveActivityAttempt = (attempt: ActivityAttempt) => {
    // Upsert by id: a retried save never creates a duplicate
    setActivityLog(prev => ({ ...prev, attempts: [...prev.attempts.filter(a => a.id !== attempt.id), attempt] }));
    activityLogRepository.saveAttempt(attempt).catch(reportStorageFailure);
  };
  useEffect(() => { storageService.save('adaptations', adaptations); }, [adaptations]);

  const setRegionalTheme = (themeId: RegionalThemeId, announce: boolean = true) => {
    setCurrentThemeState(themeId);
    const themeMeta = REGIONAL_THEMES[themeId];
    if (announce && themeMeta) {
      voiceService.playComfortChime('reminder');
      const announcement = `Switched theme to ${themeMeta.name}. ${themeMeta.culturalMotif}.`;
      voiceService.speak(announcement, profile.primaryLanguage, profile.voiceSpeed);
    }
  };

  const readCurrentScreenAloud = () => {
    const screenPrompt = voiceCommandService.getCurrentScreenPrompt();
    if (screenPrompt) {
      voiceService.speak(screenPrompt, profile.primaryLanguage, profile.voiceSpeed);
    } else {
      const genericGreeting = `Namaste ${profile.honorific || profile.name}! Say "Start Game", "Story Game", "Daily Routine", or "Change Theme".`;
      voiceService.speak(genericGreeting, profile.primaryLanguage, profile.voiceSpeed);
    }
  };

  // Register Global Voice Command Handlers
  useEffect(() => {
    voiceCommandService.registerGlobalHandler('home', () => {
      setCurrentActivity(null);
      setModeState('patient');
    });
    voiceCommandService.registerGlobalHandler('activities', () => {
      setModeState('activities');
      setCurrentActivity(null);
    });
    voiceCommandService.registerGlobalHandler('play_story', () => {
      setModeState('patient');
      setCurrentActivity('story_recall');
    });
    voiceCommandService.registerGlobalHandler('play_routine', () => {
      setModeState('patient');
      setCurrentActivity('routine_recall');
    });
    voiceCommandService.registerGlobalHandler('play_photo', () => {
      setModeState('patient');
      setCurrentActivity('photo_recall');
    });
    voiceCommandService.registerGlobalHandler('play_object', () => {
      setModeState('patient');
      setCurrentActivity('object_recognition');
    });
    voiceCommandService.registerGlobalHandler('open_theme_selector', () => {
      setShowThemeSelector(true);
    });
    voiceCommandService.registerGlobalHandler('reminders', () => {
      setModeState('patient');
      const el = document.getElementById('independent-reminders-section');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
    voiceCommandService.registerGlobalHandler('repeat', () => {
      readCurrentScreenAloud();
    });
  }, [profile, currentTheme]);

  const setMode = (newMode: AppMode) => {
    setModeState(newMode);
    if (newMode === 'caregiver' || newMode === 'doctor') {
      setActiveRoleState('caregiver');
    } else if (newMode === 'patient' || newMode === 'activities') {
      setActiveRoleState('patient');
    }
    voiceService.stopSpeaking();
    setIsSpeaking(false);
    setIsListening(false);
  };

  const setActiveRole = (role: ActiveAppRole) => {
    setActiveRoleState(role);
    if (role === 'caregiver') {
      setModeState('caregiver');
    } else {
      setModeState('patient');
    }
    voiceService.stopSpeaking();
    setIsSpeaking(false);
    setIsListening(false);
  };

  const setSessionDurationSeconds = (seconds: number) => {
    setSessionDurationSecondsState(seconds);
    storageService.save('session_duration_sec', seconds);
    updateCaregiverProfile({ sessionDurationSeconds: seconds });
  };

  const launchPatientSession = (durationSeconds?: number) => {
    setIsMemoryRecallFocus(false);
    if (durationSeconds) {
      setSessionDurationSeconds(durationSeconds);
    }
    setActiveRoleState('patient');
    setModeState('patient');
    voiceService.stopSpeaking();
    setIsSpeaking(false);
    setIsListening(false);
  };

  const exitPatientSession = () => {
    setIsMemoryRecallFocus(false);
    setActiveRoleState('caregiver');
    setModeState('caregiver');
    voiceService.stopSpeaking();
    setIsSpeaking(false);
    setIsListening(false);
  };

  const updateProfile = (updated: Partial<PatientProfile>) => {
    setProfile(prev => ({ ...prev, ...updated }));
  };

  const updateCaregiverProfile = (updated: Partial<CaregiverProfile>) => {
    setCaregiverProfile(prev => ({ ...prev, ...updated }));
  };

  const addRoutineItem = (item: Omit<DailyRoutineItem, 'id'>) => {
    const newItem: DailyRoutineItem = {
      ...item,
      id: `rout-${Date.now()}`
    };
    setProfile(prev => ({
      ...prev,
      routine: [...(prev.routine || []), newItem]
    }));
  };

  const updateRoutineItem = (id: string, updated: Partial<DailyRoutineItem>) => {
    setProfile(prev => ({
      ...prev,
      routine: (prev.routine || []).map(r => r.id === id ? { ...r, ...updated } : r)
    }));
  };

  const deleteRoutineItem = (id: string) => {
    setProfile(prev => ({
      ...prev,
      routine: (prev.routine || []).filter(r => r.id !== id)
    }));
  };

  const addIndependentReminder = (reminder: Omit<IndependentCareReminder, 'id' | 'isTaken' | 'strictlyIndependent'>) => {
    const newRem: IndependentCareReminder = {
      ...reminder,
      id: `rem-${Date.now()}`,
      isTaken: false,
      strictlyIndependent: true
    };
    setIndependentReminders(prev => [newRem, ...prev]);
  };

  const deleteIndependentReminder = (id: string) => {
    setIndependentReminders(prev => prev.filter(r => r.id !== id));
  };

  /** Sets the spoken language (also used for activity content). */
  const setLanguage = (lang: SupportedLanguage) => {
    updateProfile({ primaryLanguage: lang });

    // The spoken language is independent: it no longer changes the screen language or the theme.
    setLocalePreferences(prev => ({ ...prev, voiceLanguage: lang }));

    const langPack = COMPANION_LANGUAGE_PACKS[lang] || COMPANION_LANGUAGE_PACKS.en;

    // Immediately announce and post the switch in the new language
    const announcementMsg = {
      sender: 'sneha' as const,
      text: langPack.switchAnnouncement,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setConversation(prev => [...prev, announcementMsg]);

    // Only speak here if not in patient mode (in patient mode, PatientHome sequentially speaks greeting then question)
    if (mode !== 'patient') {
      setIsSpeaking(true);
      voiceService.speak(langPack.switchAnnouncement, lang, profile.voiceSpeed, () => {
        setIsSpeaking(false);
      });
    }
  };

  const updateLocalePreferences = (changes: Partial<Omit<LocalePreferences, 'version'>>) => {
    const next = normalizePreferences({ ...localePreferences, ...changes }, profile.primaryLanguage);
    if (next.voiceLanguage !== localePreferences.voiceLanguage) {
      setLanguage(next.voiceLanguage);
    }
    setLocalePreferences(next);
  };

  const reportContent = (ref: string, reason: ExclusionReason, note?: string) => {
    setContentExclusions(prev => addExclusion(prev, { id: newId(), patientId: profile.id, ref, reason, note, now: new Date().toISOString() }));
  };

  const setContentExclusionActive = (id: string, active: boolean) => {
    setContentExclusions(prev => setExclusionActive(prev, id, active, new Date().toISOString()));
  };

  // Add memory (Memory Bank)
  const addMemory = (mem: Omit<MemoryItem, 'id' | 'timestamp'>) => {
    const newMem: MemoryItem = {
      ...mem,
      id: `mem-${Date.now()}`,
      timestamp: new Date().toISOString().split('T')[0]
    };
    setMemories(prev => [newMem, ...prev]);
  };

  const deleteMemory = (id: string) => {
    setMemories(prev => prev.filter(m => m.id !== id));
  };

  // Legacy per-answer metric (kept for older screens); activity records come from the session recorder
  const recordActivityMetric = (metric: Omit<ActivityMetric, 'id' | 'timestamp'>) => {
    const fullMetric: ActivityMetric = {
      ...metric,
      id: `met-${Date.now()}`,
      timestamp: new Date().toISOString()
    };

    setMetricsHistory(prev => [...prev, fullMetric]);
    // Levels are no longer changed after each answer; today's plan decides them once a day.

    // Play gentle victory chime
    voiceService.playComfortChime(metric.accuracy >= 70 ? 'success' : 'gentle');
  };

  // Toggle independent medication / care reminder
  const toggleReminderStatus = (id: string) => {
    setIndependentReminders(prev => prev.map(rem => {
      if (rem.id === id) {
        const nextState = !rem.isTaken;
        if (nextState) {
          voiceService.playComfortChime('reminder');
        }
        return {
          ...rem,
          isTaken: nextState,
          takenAt: nextState ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined
        };
      }
      return rem;
    }));
  };

  // Contextual interaction answer
  const answerContextualInteraction = (id: string, answer: string) => {
    setContextualInteractions(prev => prev.map(ci => {
      if (ci.id === id) {
        const isCorrect = answer === ci.correctAnswer;
        voiceService.playComfortChime(isCorrect ? 'success' : 'gentle');
        return {
          ...ci,
          hasInteracted: true,
          patientAnswer: answer
        };
      }
      return ci;
    }));
  };

  // Conversational Companion Speech with Offline NER integration
  const sendPatientSpeech = (text: string) => {
    if (!text.trim()) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg = { sender: 'patient' as const, text, time: timeStr };
    setConversation(prev => [...prev, userMsg]);

    // Run Offline NER on user utterance to detect and enrich Memory Bank
    const entities = nerService.extractEntities(text);
    if (entities.length > 0) {
      for (const ent of entities) {
        // Check if memory already exists
        const exists = memoryBank.some(m => !m.deleted_at && m.title.toLowerCase() === ent.normalizedValue.toLowerCase());
        if (!exists) {
          // Heard in conversation: a suggestion for the caregiver to confirm, never used by activities until then
          const heard = nerService.createMemoryItemFromEntity(ent, text);
          addMemoryRecord(
            { type: (['person', 'place', 'event', 'food', 'music', 'routine'] as const).find(t => t === heard.type) ?? 'other',
              title: heard.title, description: heard.description, tags: heard.tags, language: profile.primaryLanguage },
            { source: 'patient_conversation' }
          ).catch(e => console.warn('Could not save a conversation suggestion:', e));
        }
      }
    }

    // Generate warm companion response in chosen regional language
    const { reply } = nerService.generateSnehaCompanionResponse(
      text, 
      profile.name, 
      profile.honorific, 
      profile.primaryLanguage
    );
    const snehaMsg = {
      sender: 'sneha' as const,
      text: reply,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setTimeout(() => {
      setConversation(prev => [...prev, snehaMsg]);
      setIsSpeaking(true);
      voiceService.speak(reply, profile.primaryLanguage, profile.voiceSpeed, () => {
        setIsSpeaking(false);
      });
    }, 600);
  };

  const stopVoiceCompanion = () => {
    voiceService.stopSpeaking();
    voiceService.stopListening();
    setIsSpeaking(false);
    setIsListening(false);
  };

  return (
    <SnehaContext.Provider
      value={{
        mode,
        setMode,
        activeRole,
        setActiveRole,
        patientSessionView,
        setPatientSessionView,
        sessionDurationSeconds,
        setSessionDurationSeconds,
        isMemoryRecallFocus,
        setIsMemoryRecallFocus,
        launchPatientSession,
        exitPatientSession,
        profile,
        updateProfile,
        caregiverProfile,
        updateCaregiverProfile,
        setLanguage,
        addRoutineItem,
        updateRoutineItem,
        deleteRoutineItem,
        addIndependentReminder,
        deleteIndependentReminder,
        currentTheme,
        setRegionalTheme,
        showThemeSelector,
        setShowThemeSelector,
        showCaretakerSetup,
        setShowCaretakerSetup,
        isVoiceAssistantActive,
        setIsVoiceAssistantActive,
        readCurrentScreenAloud,
        memories,
        addMemory,
        deleteMemory,
        currentActivity,
        setCurrentActivity,
        activityDifficulty,
        todayPlan,
        planHistory: storedPlans ?? [],
        metricsHistory,
        recordActivityMetric,
        adaptations,
        activityLog,
        activityLogStatus,
        saveActivitySession,
        saveActivityAttempt,
        storageError,
        dismissStorageError: () => setStorageError(null),
        memoryBank,
        memoryBankStatus,
        addMemoryRecord,
        editMemoryRecord,
        setMemoryRecordState,
        setMemoryRecordExcluded,
        deleteMemoryRecord,
        storeFamilyPhoto: storePhoto,
        deleteStoredPhoto,
        localePreferences,
        updateLocalePreferences,
        speechUnavailableLanguage,
        contentExclusions,
        reportContent,
        setContentExclusionActive,
        isDemoPatient: !!profile.isDemo,
        loadDemoPatient,
        exitDemoPatient,
        contextualInteractions,
        independentReminders,
        toggleReminderStatus,
        answerContextualInteraction,
        conversation,
        sendPatientSpeech,
        isSpeaking,
        isListening,
        setIsListening,
        stopVoiceCompanion,
        demoDay,
        setDemoDay,
        advanceDemoDay,
        personalMemories,
        addPersonalMemory,
        deletePersonalMemory,
        sessionContext,
        setSessionContext,
        caregiverObservations,
        importCaregiverObservations,
        importMemoryRecords,
        removePatientFromDevice,
        addCaregiverObservation,
        caregiverRequests,
        resolveCaregiverRequest,
        activityResults,
        recordActivityResult,
        sessionSummaries
      }}
    >
      {children}
    </SnehaContext.Provider>
  );
};

export const useSneha = (): SnehaContextType => {
  const context = useContext(SnehaContext);
  if (!context) {
    throw new Error('useSneha must be used within a SnehaProvider');
  }
  return context;
};
