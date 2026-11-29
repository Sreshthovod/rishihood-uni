export type SupportedLanguage = 
  | 'as' // Assamese (অসমীয়া - North East)
  | 'mni' // Manipuri / Meiteilon (মৈতৈলোন্ - North East)
  | 'brx' // Bodo (बर' - North East)
  | 'kha' // Khasi (Ka Ktien Khasi - Meghalaya)
  | 'lus' // Mizo (Mizo ṭawng - Mizoram)
  | 'ne' // Nepali (नेपाली - Sikkim & Himalayas)
  | 'en' // English
  | 'hi' // Hindi
  | 'ta' // Tamil
  | 'te' // Telugu
  | 'bn' // Bengali
  | 'mr' // Marathi
  | 'kn' // Kannada
  | 'gu' // Gujarati
  | 'ml'; // Malayalam

export interface FamilyMember {
  id: string;
  name: string;
  relation: string; // e.g., Daughter, Grandson, Brother
  nickname?: string;
  location?: string;
  photoUrl: string; // legacy or demo image URL; new photos use photoMediaId
  photoMediaId?: string; // stored photo (see data/repo/db.ts media table)
  favoriteSharedMemory?: string;
  phoneNumber?: string;
}

export interface DailyRoutineItem {
  id: string;
  time: string; // e.g. "07:00 AM"
  activity: string; // e.g. "Morning Chai & Tulsi garden walk"
  category: 'wake' | 'tea' | 'prayer' | 'walk' | 'meal' | 'rest' | 'evening' | 'sleep';
  contextualPrompt: string; // gentle recall prompt
}

export interface PatientProfile {
  id: string;
  name: string;
  honorific: string; // "Dada ji", "Aaji", "Paati", "Uncle", "Masi ji", etc.
  age: number;
  gender: string;
  primaryLanguage: SupportedLanguage;
  hometown: string;
  pastProfession: string;
  interests: string[];
  favoriteMusic: string[];
  favoriteFood: string[];
  favoriteFestivals: string[];
  nostalgicMemories: string[];
  familyMembers: FamilyMember[];
  familyPhotoUrl?: string;
  routine: DailyRoutineItem[];
  fontSizePreference: 'normal' | 'large' | 'extra-large';
  highContrastMode: boolean;
  voiceSpeed: number; // 0.8 to 1.1
  isDemo?: boolean; // true only for the synthetic demo patient
  timeZone?: string; // IANA zone for day boundaries in reports; Asia/Kolkata when unset
  pronunciationNote?: string; // how to say the patient's name and honorific
  topicsToAvoid?: string[]; // subjects SNEHA should not bring up
  careNotes?: string; // practical context, e.g. hearing aid, glasses, best time of day
}

export type ActiveAppRole = 'patient' | 'caregiver';

export interface CaregiverProfile {
  id: string;
  name: string;
  relation: string; // e.g. "Daughter", "Son", "Spouse", "Primary Caregiver"
  phoneNumber: string;
  emergencyContact: string;
  email?: string;
  avatarUrl?: string;
  receiveEmergencyAlerts: boolean;
  receiveDailyReports: boolean;
  preferredContactMethod: 'phone' | 'whatsapp' | 'sms';
  notesForSneha?: string;
  sessionDurationSeconds?: number;
}

export type MemoryType = 'person' | 'place' | 'event' | 'food' | 'music' | 'routine' | 'nostalgia' | 'health';

export interface MemoryItem {
  id: string;
  type: MemoryType;
  title: string;
  description: string;
  tags: string[];
  timestamp: string;
  confidenceScore: number;
  extractedVia: 'profile' | 'voice_conversation' | 'game_recall' | 'caregiver';
  associatedImageUrl?: string;
}

export type CognitiveActivityType = 
  | 'photo_recall'
  | 'object_recognition'
  | 'pattern_sequence'
  | 'story_recall'
  | 'routine_recall';

export interface ActivityMetric {
  id: string;
  activityType: CognitiveActivityType;
  activityTitle: string;
  difficultyLevel: number; // 1 to 5
  accuracy: number; // 0 - 100%
  completionStatus: 'completed' | 'paused' | 'abandoned';
  responseTimeMs: number;
  attemptsCount: number;
  hesitationCount: number;
  engagementScore: number; // 0 - 100
  timestamp: string;
  domain: 'visual_memory' | 'object_naming' | 'executive_function' | 'narrative_recall' | 'temporal_orientation';
  notes?: string;
}

export interface PersonalizationAdaptation {
  id: string;
  cycleStep: 'Try' | 'Observe' | 'Learn' | 'Adapt' | 'Repeat';
  activityType: CognitiveActivityType;
  difficultyBefore: number;
  difficultyAfter: number;
  observedAccuracy: number;
  observedLatencyMs: number;
  reason: string;
  timestamp: string;
}

export interface IndependentCareReminder {
  id: string;
  title: string;
  category: 'medication' | 'hydration' | 'doctor' | 'vitals';
  scheduledTime: string;
  details: string;
  isTaken: boolean;
  takenAt?: string;
  strictlyIndependent: true; // Keeps medical safety strictly unhindered by cognitive games
}

export interface ContextualInteraction {
  id: string;
  title: string;
  timeContext: string;
  triggerEvent: string; // e.g., "Evening 4:30 PM Chai"
  associatedMemoryTitle: string;
  promptQuestion: string;
  options: string[];
  correctAnswer: string;
  hasInteracted: boolean;
  patientAnswer?: string;
}
