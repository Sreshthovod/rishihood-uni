import { CognitiveActivityType } from './sneha';
export type { CognitiveActivityType };

/**
 * Structured engagement result for every individual activity / question attempt.
 * Fully compatible with Module 4 (Engine), Module 5 (Tracking), and Module 6 (Personalization).
 */
export interface StructuredActivityResult {
  patient_id: string;
  activity_id: string;
  activity_type: CognitiveActivityType;
  context_used: string;
  difficulty: number; // 1 (Easy), 2 (Medium), 3 (Hard), etc.
  question_number: number;
  response: string;
  correct: boolean;
  response_time: number; // in milliseconds
  attempts: number;
  hints_used: number;
  completion: 'completed' | 'abandoned' | 'partial';
  engagement_signal: 'high' | 'moderate' | 'hesitant' | 'fatigued';
  timestamp: string;
}

/**
 * Session summary generated upon activity completion or exit.
 * Feedable into longitudinal records and future adaptive selection.
 */
export interface CognitiveSessionSummary {
  session_id: string;
  patient_id: string;
  activity_type: CognitiveActivityType;
  performance_score: number; // 0 - 100%
  engagement_score: number; // 0 - 100%
  completion_status: 'completed' | 'abandoned' | 'paused';
  difficulty_reached: number;
  recommended_next_activity: CognitiveActivityType;
  total_questions: number;
  total_time_ms: number;
  average_latency_ms: number;
  total_hints_used: number;
  total_attempts: number;
  adaptation_reason: string;
  timestamp: string;
}

/**
 * Configurable rule criteria for Activity Selection Engine
 */
export interface ActivitySelectionRule {
  id: string;
  description: string;
  weight: number;
  evaluate: (context: ActivitySelectionContext) => number; // Returns preference score modifier (-1.0 to 1.0)
}

export interface ActivitySelectionContext {
  patientProfile: {
    id: string;
    interests: string[];
    primaryLanguage: string;
    routineCount: number;
    familyCount: number;
  };
  previousPerformance: Record<CognitiveActivityType, {
    averageAccuracy: number;
    averageLatencyMs: number;
    recentAttempts: number;
    lastPlayedTimestamp?: string;
  }>;
  previousEngagement: Record<CognitiveActivityType, number>; // 0 - 100 score
  currentConversationTopic?: string;
  activityHistory: StructuredActivityResult[];
}

export interface ActivitySelectionResult {
  selectedActivity: CognitiveActivityType;
  recommendedDifficulty: number;
  selectionReason: string;
  candidateScores: Record<CognitiveActivityType, number>;
}
