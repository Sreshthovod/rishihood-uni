import { 
  ActivityMetric, 
  CognitiveActivityType, 
  PersonalizationAdaptation 
} from '../types/sneha';
import { activitySelector } from './activityEngine/ActivitySelector';
import { difficultyManager } from './activityEngine/DifficultyManager';
import { engagementCollector } from './activityEngine/EngagementCollector';
import { StructuredActivityResult, CognitiveSessionSummary } from '../types/cognitiveEngine';

export interface AdaptationRecommendation {
  nextActivityType: CognitiveActivityType;
  recommendedDifficulty: number;
  reason: string;
  scaffoldingSuggested: boolean;
  engagementLevel: 'high' | 'moderate' | 'fatigued';
  cycleLog: PersonalizationAdaptation;
}

export class ContinuousPersonalizationEngine {
  /**
   * Implements the Try -> Observe -> Learn -> Adapt -> Repeat closed loop
   */
  public evaluateAndAdapt(
    recentMetrics: ActivityMetric[],
    currentActivity: CognitiveActivityType,
    currentDifficulty: number
  ): AdaptationRecommendation {
    // 1. OBSERVE recent performance in this domain
    const filteredMetrics = recentMetrics.filter(m => m.activityType === currentActivity);
    const lastSession = filteredMetrics[filteredMetrics.length - 1];

    if (!lastSession) {
      return {
        nextActivityType: currentActivity,
        recommendedDifficulty: currentDifficulty,
        reason: 'Initial friendly baseline setup',
        scaffoldingSuggested: false,
        engagementLevel: 'moderate',
        cycleLog: {
          id: `cycle-${Date.now()}`,
          cycleStep: 'Try',
          activityType: currentActivity,
          difficultyBefore: currentDifficulty,
          difficultyAfter: currentDifficulty,
          observedAccuracy: 100,
          observedLatencyMs: 3000,
          reason: 'Starting with warm baseline difficulty',
          timestamp: new Date().toISOString()
        }
      };
    }

    const { accuracy, responseTimeMs, hesitationCount, attemptsCount } = lastSession;

    // 2. LEARN & ADAPT via DifficultyManager
    const isCorrect = accuracy >= 70;
    const adjustment = difficultyManager.evaluateRealtimePerformance(
      currentActivity,
      currentDifficulty,
      isCorrect,
      attemptsCount,
      responseTimeMs,
      hesitationCount
    );

    const engagementSignal = engagementCollector.calculateEngagementSignal(
      isCorrect,
      responseTimeMs,
      attemptsCount,
      hesitationCount
    );

    const engagementLevel: 'high' | 'moderate' | 'fatigued' = 
      engagementSignal === 'fatigued' || engagementSignal === 'hesitant' ? 'fatigued' :
      engagementSignal === 'high' ? 'high' : 'moderate';

    // 3. Determine next activity using ActivitySelector
    const activityStats = engagementCollector.getEngagementStatsByActivity();
    const selectionContext = {
      patientProfile: {
        id: 'patient-active',
        interests: ['culture', 'family', 'tea'],
        primaryLanguage: 'as',
        routineCount: 6,
        familyCount: 4
      },
      previousPerformance: {
        photo_recall: { averageAccuracy: activityStats.photo_recall.avgAccuracy, averageLatencyMs: activityStats.photo_recall.avgLatency, recentAttempts: activityStats.photo_recall.count },
        story_recall: { averageAccuracy: activityStats.story_recall.avgAccuracy, averageLatencyMs: activityStats.story_recall.avgLatency, recentAttempts: activityStats.story_recall.count },
        routine_recall: { averageAccuracy: activityStats.routine_recall.avgAccuracy, averageLatencyMs: activityStats.routine_recall.avgLatency, recentAttempts: activityStats.routine_recall.count },
        object_recognition: { averageAccuracy: activityStats.object_recognition.avgAccuracy, averageLatencyMs: activityStats.object_recognition.avgLatency, recentAttempts: activityStats.object_recognition.count },
        pattern_sequence: { averageAccuracy: activityStats.pattern_sequence.avgAccuracy, averageLatencyMs: activityStats.pattern_sequence.avgLatency, recentAttempts: activityStats.pattern_sequence.count }
      },
      previousEngagement: {
        photo_recall: activityStats.photo_recall.engagementScore,
        story_recall: activityStats.story_recall.engagementScore,
        routine_recall: activityStats.routine_recall.engagementScore,
        object_recognition: activityStats.object_recognition.engagementScore,
        pattern_sequence: activityStats.pattern_sequence.engagementScore
      },
      activityHistory: engagementCollector.getRecentResults(10)
    };

    const nextActivitySelection = activitySelector.selectNextActivity(
      selectionContext,
      {
        photo_recall: currentDifficulty,
        story_recall: currentDifficulty,
        routine_recall: currentDifficulty,
        object_recognition: currentDifficulty,
        pattern_sequence: currentDifficulty
      }
    );

    const cycleLog: PersonalizationAdaptation = {
      id: `cycle-${Date.now()}`,
      cycleStep: 'Adapt',
      activityType: currentActivity,
      difficultyBefore: currentDifficulty,
      difficultyAfter: adjustment.newDifficulty,
      observedAccuracy: accuracy,
      observedLatencyMs: responseTimeMs,
      reason: adjustment.reason,
      timestamp: new Date().toISOString()
    };

    return {
      nextActivityType: nextActivitySelection.selectedActivity,
      recommendedDifficulty: adjustment.newDifficulty,
      reason: adjustment.reason,
      scaffoldingSuggested: adjustment.shouldProvideImmediateHint,
      engagementLevel,
      cycleLog
    };
  }
}

export const personalizationEngine = new ContinuousPersonalizationEngine();
