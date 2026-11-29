import { 
  PersonalMemory, 
  SessionContext, 
  ActivityResult, 
  SessionSummary, 
  CaregiverObservation, 
  PersonalizationProfile, 
  SnehaCaregiverRequest
} from '../types/workflow';
import { CognitiveActivityType, PatientProfile } from '../types/sneha';
import { storageService } from './storageService';

const STORAGE_KEYS = {
  PERSONAL_MEMORIES: 'sneha_personal_memories_v2',
  SESSION_CONTEXT: 'sneha_active_session_context',
  ACTIVITY_RESULTS: 'sneha_structured_activity_results_v2',
  SESSION_SUMMARIES: 'sneha_session_summaries_v2',
  CAREGIVER_OBSERVATIONS: 'sneha_caregiver_observations_v2',
  PERSONALIZATION_PROFILE: 'sneha_personalization_profile_v2',
  CAREGIVER_REQUESTS: 'sneha_caregiver_requests_v2',
  CURRENT_DEMO_DAY: 'sneha_current_demo_day_v2'
};

/** Synthetic demo memories; only loaded with the demo patient (data/demoPatient.ts). */
export const DEFAULT_MEMORIES: PersonalMemory[] = [
  {
    memory_id: 'pm-1',
    patient_id: 'patient-001',
    media_type: 'photo',
    title: 'Tea Garden & Morning Dew',
    category: 'favourite_place',
    media_url: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80',
    description: 'Emerald green tea estate in Jorhat where grandfather enjoys morning walks and cool river breeze.',
    tags: ['tea', 'garden', 'Assam', 'morning', 'walk'],
    created_at: '2026-08-10'
  },
  {
    memory_id: 'pm-2',
    patient_id: 'patient-001',
    media_type: 'photo',
    title: 'Family Gathering on Sunday',
    category: 'family',
    media_url: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80',
    description: 'Sunday family afternoon lunch with daughter Priya and grandson Aarav.',
    person_name: 'Priya & Aarav',
    relationship: 'Daughter & Grandson',
    tags: ['family', 'daughter', 'grandson', 'home'],
    created_at: '2026-08-12'
  },
  {
    memory_id: 'pm-3',
    patient_id: 'patient-001',
    media_type: 'photo',
    title: 'Rongali Bihu Courtyard Dance',
    category: 'festival',
    media_url: 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=800&q=80',
    description: 'Spring festival celebration with Pepa tunes, Til Pitha, and traditional red Gamochas.',
    tags: ['Bihu', 'festival', 'Assam', 'music', 'dance'],
    created_at: '2026-08-15'
  },
  {
    memory_id: 'pm-4',
    patient_id: 'patient-001',
    media_type: 'video',
    title: 'Chapchar Kut & Cheraw Rhythm',
    category: 'festival',
    media_url: '/videos/mizo_hills.mp4',
    description: 'Traditional bamboo dance celebration celebrating harvest blessings.',
    tags: ['Kut', 'festival', 'bamboo', 'dance'],
    created_at: '2026-08-18'
  }
];

export class WorkflowService {
  private memories: PersonalMemory[];
  private currentContext: SessionContext | null = null;
  private results: ActivityResult[];
  private summaries: SessionSummary[];
  private observations: CaregiverObservation[];
  private requests: SnehaCaregiverRequest[];
  private demoDay: 1 | 2 | 3;

  constructor() {
    this.memories = storageService.load<PersonalMemory[]>(STORAGE_KEYS.PERSONAL_MEMORIES, []);
    this.currentContext = storageService.load<SessionContext | null>(STORAGE_KEYS.SESSION_CONTEXT, null);
    this.results = storageService.load<ActivityResult[]>(STORAGE_KEYS.ACTIVITY_RESULTS, []);
    this.summaries = storageService.load<SessionSummary[]>(STORAGE_KEYS.SESSION_SUMMARIES, []);
    this.observations = storageService.load<CaregiverObservation[]>(STORAGE_KEYS.CAREGIVER_OBSERVATIONS, []);
    this.requests = storageService.load<SnehaCaregiverRequest[]>(STORAGE_KEYS.CAREGIVER_REQUESTS, []);
    this.demoDay = storageService.load<1 | 2 | 3>(STORAGE_KEYS.CURRENT_DEMO_DAY, 1);
  }

  // ───────────────────────────────────────────────
  // DEMO DAY CONTROLLER (Day 1, Day 2, Day 3)
  // ───────────────────────────────────────────────
  public getDemoDay(): 1 | 2 | 3 {
    return this.demoDay;
  }

  public setDemoDay(day: 1 | 2 | 3): void {
    this.demoDay = day;
    storageService.save(STORAGE_KEYS.CURRENT_DEMO_DAY, day);
  }

  public advanceDemoDay(): 1 | 2 | 3 {
    const nextDay = this.demoDay < 3 ? ((this.demoDay + 1) as 1 | 2 | 3) : 3;
    this.setDemoDay(nextDay);
    return nextDay;
  }

  // ───────────────────────────────────────────────
  // MEMORY BANK MANAGEMENT
  // ───────────────────────────────────────────────
  public getMemories(): PersonalMemory[] {
    return this.memories;
  }

  public addMemory(mem: Omit<PersonalMemory, 'memory_id' | 'created_at'>): PersonalMemory {
    const newMem: PersonalMemory = {
      ...mem,
      memory_id: `mem-${Date.now()}`,
      created_at: new Date().toISOString().split('T')[0]
    };
    this.memories = [newMem, ...this.memories];
    storageService.save(STORAGE_KEYS.PERSONAL_MEMORIES, this.memories);

    // If an active request matches this category, resolve it
    this.requests = this.requests.map(r => 
      r.category === mem.media_type ? { ...r, resolved: true } : r
    );
    storageService.save(STORAGE_KEYS.CAREGIVER_REQUESTS, this.requests);

    return newMem;
  }

  public deleteMemory(id: string): void {
    this.memories = this.memories.filter(m => m.memory_id !== id);
    storageService.save(STORAGE_KEYS.PERSONAL_MEMORIES, this.memories);
  }

  // ───────────────────────────────────────────────
  // SESSION CONTEXT (Temporary Session Context)
  // ───────────────────────────────────────────────
  public getSessionContext(): SessionContext | null {
    return this.currentContext;
  }

  public setSessionContext(ctx: SessionContext | null): void {
    this.currentContext = ctx;
    storageService.save(STORAGE_KEYS.SESSION_CONTEXT, ctx);
  }

  /**
   * Detects real-life context from patient speech and links to Memory Bank
   */
  public extractContextFromSpeech(utterance: string): SessionContext | null {
    const lower = utterance.toLowerCase();
    let detectedType: SessionContext['context_type'] | null = null;
    let detectedValue = '';
    let matchedMemId: string | undefined = undefined;

    if (lower.includes('garden') || lower.includes('tea') || lower.includes('green') || lower.includes('chah')) {
      detectedType = 'place';
      detectedValue = 'Tea Garden';
      const gardenMem = this.memories.find(m => m.title.toLowerCase().includes('tea') || m.tags.includes('tea'));
      if (gardenMem) matchedMemId = gardenMem.memory_id;
    } else if (lower.includes('bihu') || lower.includes('festival') || lower.includes('kut') || lower.includes('diwali')) {
      detectedType = 'festival';
      detectedValue = 'Bihu Celebration';
      const bihuMem = this.memories.find(m => m.title.toLowerCase().includes('bihu') || m.tags.includes('Bihu'));
      if (bihuMem) matchedMemId = bihuMem.memory_id;
    } else if (lower.includes('family') || lower.includes('priya') || lower.includes('aarav') || lower.includes('daughter') || lower.includes('grandson')) {
      detectedType = 'family';
      detectedValue = 'Family Gathering';
      const famMem = this.memories.find(m => m.category === 'family');
      if (famMem) matchedMemId = famMem.memory_id;
    } else if (lower.includes('breakfast') || lower.includes('walk') || lower.includes('routine') || lower.includes('morning')) {
      detectedType = 'routine';
      detectedValue = 'Morning Walk & Chai';
    }

    if (detectedType) {
      const ctx: SessionContext = {
        context_id: `ctx-${Date.now()}`,
        context_type: detectedType,
        context_value: detectedValue,
        detected_from_utterance: utterance,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        associated_memory_id: matchedMemId
      };
      this.setSessionContext(ctx);
      return ctx;
    }

    return null;
  }

  // ───────────────────────────────────────────────
  // ACTIVITY RESULTS & PERFORMANCE TRACKING (MODULE 5)
  // ───────────────────────────────────────────────
  public recordActivityResult(result: ActivityResult): void {
    this.results.push(result);
    if (this.results.length > 300) {
      this.results = this.results.slice(-300);
    }
    storageService.save(STORAGE_KEYS.ACTIVITY_RESULTS, this.results);
  }

  public getActivityResults(): ActivityResult[] {
    return this.results;
  }

  public getResultsForDay(day: 1 | 2 | 3): ActivityResult[] {
    // For demo mode, group results by timestamp or explicit tag
    return this.results.filter(r => r.session_id.includes(`day-${day}`));
  }

  public recordSessionSummary(summary: SessionSummary): void {
    // Replace if same demo_day already exists or prepend
    this.summaries = [summary, ...this.summaries.filter(s => s.demo_day !== summary.demo_day)];
    storageService.save(STORAGE_KEYS.SESSION_SUMMARIES, this.summaries);
  }

  public getSessionSummaries(): SessionSummary[] {
    return this.summaries;
  }

  // ───────────────────────────────────────────────
  // CAREGIVER OBSERVATIONS / "TELL SNEHA" (MODULE 5 & PILLAR 3)
  // ───────────────────────────────────────────────
  public addCaregiverObservation(obs: Omit<CaregiverObservation, 'observation_id' | 'timestamp' | 'observed_at'>): CaregiverObservation {
    const now = new Date();
    const fullObs: CaregiverObservation = {
      ...obs,
      observation_id: `obs-${now.getTime()}`,
      timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' }),
      observed_at: now.toISOString()
    };
    this.observations = [fullObs, ...this.observations];
    storageService.save(STORAGE_KEYS.CAREGIVER_OBSERVATIONS, this.observations);
    return fullObs;
  }

  public getCaregiverObservations(): CaregiverObservation[] {
    return this.observations;
  }

  /** Adds notes made on another device (from cloud sync); notes already here are kept as they are. */
  public importCaregiverObservations(incoming: CaregiverObservation[]): CaregiverObservation[] {
    const known = new Set(this.observations.map(o => o.observation_id));
    const fresh = incoming.filter(o => !known.has(o.observation_id));
    if (fresh.length) {
      this.observations = [...fresh, ...this.observations].sort((a, b) => (b.observed_at ?? '').localeCompare(a.observed_at ?? ''));
      storageService.save(STORAGE_KEYS.CAREGIVER_OBSERVATIONS, this.observations);
    }
    return this.observations;
  }

  // ───────────────────────────────────────────────
  // SNEHA CAREGIVER REQUESTS (PART 11)
  // ───────────────────────────────────────────────
  public getCaregiverRequests(): SnehaCaregiverRequest[] {
    return this.requests;
  }

  public addCaregiverRequest(req: Omit<SnehaCaregiverRequest, 'request_id' | 'resolved' | 'timestamp'>): void {
    const newReq: SnehaCaregiverRequest = {
      ...req,
      request_id: `req-${Date.now()}`,
      resolved: false,
      timestamp: `Day ${this.demoDay}`
    };
    this.requests = [newReq, ...this.requests];
    storageService.save(STORAGE_KEYS.CAREGIVER_REQUESTS, this.requests);
  }

  public resolveCaregiverRequest(id: string): void {
    this.requests = this.requests.map(r => r.request_id === id ? { ...r, resolved: true } : r);
    storageService.save(STORAGE_KEYS.CAREGIVER_REQUESTS, this.requests);
  }

  // ───────────────────────────────────────────────
  // MODULE 6: CONTINUOUS PERSONALIZATION ENGINE
  // ───────────────────────────────────────────────
  /**
   * Transparent rule-based weights calculation across Day 1, Day 2, Day 3
   */
  public computePersonalizationProfile(patient: PatientProfile): PersonalizationProfile {
    const weights: Record<CognitiveActivityType, number> = {
      photo_recall: 0.70,
      story_recall: 0.70,
      routine_recall: 0.65,
      object_recognition: 0.60,
      pattern_sequence: 0.50
    };

    const reasons: string[] = [];

    // Observe activity attempts
    const activityCounts: Record<CognitiveActivityType, { count: number; totalAcc: number; highEng: number }> = {
      photo_recall: { count: 0, totalAcc: 0, highEng: 0 },
      story_recall: { count: 0, totalAcc: 0, highEng: 0 },
      routine_recall: { count: 0, totalAcc: 0, highEng: 0 },
      object_recognition: { count: 0, totalAcc: 0, highEng: 0 },
      pattern_sequence: { count: 0, totalAcc: 0, highEng: 0 }
    };

    this.results.forEach(r => {
      if (activityCounts[r.activity_type]) {
        activityCounts[r.activity_type].count += 1;
        activityCounts[r.activity_type].totalAcc += r.accuracy;
        if (r.engagement_signal === 'high') {
          activityCounts[r.activity_type].highEng += 1;
        }
      }
    });

    // Update weights with repeated observation rule:
    // Repeated high engagement -> increase probability
    // Repeated low engagement -> reduce frequency
    (Object.keys(activityCounts) as CognitiveActivityType[]).forEach(act => {
      const data = activityCounts[act];
      if (data.count >= 1) {
        const avgAcc = data.totalAcc / data.count;
        const engRate = data.highEng / data.count;
        if (engRate >= 0.7 && avgAcc >= 80) {
          weights[act] = Math.min(0.95, Number((weights[act] + 0.15).toFixed(2)));
          reasons.push(`High engagement in ${act.replace('_', ' ')} (${Math.round(avgAcc)}% accuracy).`);
        } else if (data.count >= 2 && engRate < 0.4) {
          weights[act] = Math.max(0.20, Number((weights[act] - 0.20).toFixed(2)));
          reasons.push(`Reduced ${act.replace('_', ' ')} frequency due to repeated hesitation.`);
        }
      }
    });

    // Context boost if current context exists (Pillar 2)
    if (this.currentContext) {
      if (this.currentContext.context_type === 'place' || this.currentContext.context_type === 'family') {
        weights.photo_recall = Math.min(0.98, weights.photo_recall + 0.15);
        reasons.push(`Real-time boost: Conversational context "${this.currentContext.context_value}" aligns with Photo Recall.`);
      } else if (this.currentContext.context_type === 'festival') {
        weights.story_recall = Math.min(0.98, weights.story_recall + 0.15);
        reasons.push(`Real-time boost: Conversational context "${this.currentContext.context_value}" aligns with Cultural Story Recall.`);
      }
    }

    // Caregiver observation attenuation (Pillar 3)
    const latestObservation = this.observations[0];
    if (latestObservation && latestObservation.category === 'fatigue') {
      reasons.push(`Caregiver observation noted: "${latestObservation.note}". Sustaining gentle baseline to protect comfort.`);
    }

    // Pick top activity
    let bestActivity: CognitiveActivityType = 'photo_recall';
    let maxWeight = -Infinity;
    (Object.keys(weights) as CognitiveActivityType[]).forEach(act => {
      if (weights[act] > maxWeight) {
        maxWeight = weights[act];
        bestActivity = act;
      }
    });

    return {
      patient_id: patient.id,
      updated_at: new Date().toISOString(),
      activity_weights: weights,
      preferred_topics: ['Tea Gardens', 'Family Reunions', 'Bihu Celebrations'],
      suggested_next_activity: bestActivity,
      reasoning: reasons.slice(-2).join(' ') || 'Standard balanced rotation based on friendly baseline criteria.'
    };
  }

  public getPersonalizationWeights(patient?: PatientProfile): Record<CognitiveActivityType, number> {
    const dummyPatient: PatientProfile = patient || {
      id: 'patient-001',
      name: 'Deuta',
      honorific: 'Deuta',
      age: 72,
      gender: 'Male',
      primaryLanguage: 'as',
      hometown: 'Jorhat, Assam',
      pastProfession: 'Teacher',
      interests: ['Tea Gardens', 'Bihu Dance'],
      favoriteMusic: [],
      favoriteFood: [],
      favoriteFestivals: [],
      nostalgicMemories: [],
      familyMembers: [],
      routine: [],
      fontSizePreference: 'normal',
      highContrastMode: false,
      voiceSpeed: 1
    };
    return this.computePersonalizationProfile(dummyPatient).activity_weights;
  }

  public getRecommendation(memories?: PersonalMemory[], patient?: PatientProfile): {
    recommended_activity: CognitiveActivityType;
    reason: string;
    matched_memory?: PersonalMemory;
  } {
    const dummyPatient: PatientProfile = patient || {
      id: 'patient-001',
      name: 'Deuta',
      honorific: 'Deuta',
      age: 72,
      gender: 'Male',
      primaryLanguage: 'as',
      hometown: 'Jorhat, Assam',
      pastProfession: 'Teacher',
      interests: ['Tea Gardens', 'Bihu Dance'],
      favoriteMusic: [],
      favoriteFood: [],
      favoriteFestivals: [],
      nostalgicMemories: [],
      familyMembers: [],
      routine: [],
      fontSizePreference: 'normal',
      highContrastMode: false,
      voiceSpeed: 1
    };
    const profile = this.computePersonalizationProfile(dummyPatient);
    const memList = memories || this.memories;

    let matched: PersonalMemory | undefined;
    if (this.currentContext) {
      matched = memList.find(m => 
        m.tags.some(t => this.currentContext?.context_value.toLowerCase().includes(t.toLowerCase())) ||
        m.title.toLowerCase().includes(this.currentContext?.context_value.toLowerCase() || '')
      );
    }

    return {
      recommended_activity: profile.suggested_next_activity,
      reason: profile.reasoning,
      matched_memory: matched
    };
  }

  // ───────────────────────────────────────────────
  // DEMO PATIENT SUPPORT
  // ───────────────────────────────────────────────
  /** Replaces the Memory Bank (used when loading the synthetic demo patient). */
  public replaceMemories(memories: PersonalMemory[]): void {
    this.memories = memories;
    storageService.save(STORAGE_KEYS.PERSONAL_MEMORIES, this.memories);
  }

  /** Clears all workflow data (used when leaving the synthetic demo patient). */
  public resetAll(): void {
    this.memories = [];
    this.currentContext = null;
    this.results = [];
    this.summaries = [];
    this.observations = [];
    this.requests = [];
    this.demoDay = 1;
    storageService.save(STORAGE_KEYS.PERSONAL_MEMORIES, this.memories);
    storageService.save(STORAGE_KEYS.SESSION_CONTEXT, null);
    storageService.save(STORAGE_KEYS.ACTIVITY_RESULTS, this.results);
    storageService.save(STORAGE_KEYS.SESSION_SUMMARIES, this.summaries);
    storageService.save(STORAGE_KEYS.CAREGIVER_OBSERVATIONS, this.observations);
    storageService.save(STORAGE_KEYS.CAREGIVER_REQUESTS, this.requests);
    storageService.save(STORAGE_KEYS.CURRENT_DEMO_DAY, this.demoDay);
  }
}

export const workflowService = new WorkflowService();
