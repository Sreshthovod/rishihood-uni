import { CognitiveActivityType } from '../../types/sneha';
import { 
  ActivitySelectionContext, 
  ActivitySelectionResult 
} from '../../types/cognitiveEngine';

const ALL_ACTIVITIES: readonly CognitiveActivityType[] = [
  'photo_recall',
  'story_recall',
  'routine_recall',
  'object_recognition',
  'pattern_sequence'
] as const;

export interface ConfigurableRule {
  id: string;
  name: string;
  enabled: boolean;
  weight: number;
}

/**
 * Transparent, deterministic Rule-Based Activity Selection Engine.
 * 
 * Rules:
 * 1. High repeated engagement with Photo Recall -> increase probability of Photo Recall
 * 2. Low engagement with Pattern activities -> reduce their frequency and try another activity type
 * 3. High performance -> slightly increase difficulty recommendation
 * 4. Low performance -> decrease difficulty / provide assistance recommendation
 * 5. Current conversation related to a topic -> prefer related activity (e.g. food/festival -> story, family -> photo, time/habits -> routine)
 * 6. Content Availability -> Ensure sufficient profile data (e.g. family photos, routine items)
 * 7. Recency balancing -> Prevent immediate fatigue from repetition of the same game
 */
export class ActivitySelector {
  private rulesConfig: Record<string, ConfigurableRule> = {
    high_engagement_preference: {
      id: 'high_engagement_preference',
      name: 'High Engagement Prioritization',
      enabled: true,
      weight: 1.5
    },
    low_engagement_attenuation: {
      id: 'low_engagement_attenuation',
      name: 'Low Engagement Attenuation',
      enabled: true,
      weight: 1.8
    },
    conversation_topic_matching: {
      id: 'conversation_topic_matching',
      name: 'Contextual Conversation Matching',
      enabled: true,
      weight: 2.0
    },
    recency_balancing: {
      id: 'recency_balancing',
      name: 'Recency & Variety Balancing',
      enabled: true,
      weight: 1.2
    },
    profile_data_feasibility: {
      id: 'profile_data_feasibility',
      name: 'Profile Data Feasibility Check',
      enabled: true,
      weight: 3.0
    }
  };

  /**
   * Evaluates rules deterministically to pick the most appropriate activity for the patient.
   */
  public selectNextActivity(
    context: ActivitySelectionContext,
    currentDifficulties: Record<CognitiveActivityType, number>
  ): ActivitySelectionResult {
    const scores: Record<CognitiveActivityType, number> = {
      photo_recall: 10.0,
      story_recall: 10.0,
      routine_recall: 10.0,
      object_recognition: 10.0,
      pattern_sequence: 10.0
    };

    const rationale: string[] = [];

    // Rule 1: Data Feasibility
    if (context.patientProfile.familyCount < 1) {
      scores.photo_recall -= 20.0 * this.rulesConfig.profile_data_feasibility.weight;
      rationale.push('Reduced Photo Recall due to zero registered family photos.');
    }
    if (context.patientProfile.routineCount < 2) {
      scores.routine_recall -= 15.0 * this.rulesConfig.profile_data_feasibility.weight;
      rationale.push('Reduced Routine Recall due to insufficient daily routine items.');
    }

    // Rule 2: High Repeated Engagement Boost
    ALL_ACTIVITIES.forEach((act: CognitiveActivityType) => {
      const eng = (context.previousEngagement as Record<string, number>)[act] ?? 70;
      if (eng >= 85 && this.rulesConfig.high_engagement_preference.enabled) {
        const bonus = ((eng - 80) / 10) * 3.0 * this.rulesConfig.high_engagement_preference.weight;
        scores[act] += bonus;
        rationale.push(`Elevated ${act} (+${bonus.toFixed(1)} pts) due to strong patient engagement (${eng}%).`);
      }
    });

    // Rule 3: Low Engagement Attenuation (e.g. Pattern/Sequence frustration)
    ALL_ACTIVITIES.forEach((act: CognitiveActivityType) => {
      const eng = (context.previousEngagement as Record<string, number>)[act] ?? 70;
      if (eng < 60 && this.rulesConfig.low_engagement_attenuation.enabled) {
        const penalty = ((60 - eng) / 10) * 4.0 * this.rulesConfig.low_engagement_attenuation.weight;
        scores[act] -= penalty;
        rationale.push(`Reduced ${act} (-${penalty.toFixed(1)} pts) to prevent cognitive frustration (${eng}% engagement).`);
      }
    });

    // Rule 4: Conversation / Context topic matching
    if (context.currentConversationTopic && this.rulesConfig.conversation_topic_matching.enabled) {
      const topic = context.currentConversationTopic.toLowerCase();
      if (topic.includes('family') || topic.includes('child') || topic.includes('daughter') || topic.includes('son') || topic.includes('photo')) {
        scores.photo_recall += 8.0 * this.rulesConfig.conversation_topic_matching.weight;
        rationale.push('Context Match: Family conversation topic boosts Photo Recall.');
      } else if (topic.includes('bihu') || topic.includes('story') || topic.includes('tea') || topic.includes('festival') || topic.includes('assam')) {
        scores.story_recall += 8.0 * this.rulesConfig.conversation_topic_matching.weight;
        rationale.push('Context Match: Cultural reminiscence topic boosts Cultural Story Recall.');
      } else if (topic.includes('morning') || topic.includes('walk') || topic.includes('breakfast') || topic.includes('medicine') || topic.includes('time')) {
        scores.routine_recall += 8.0 * this.rulesConfig.conversation_topic_matching.weight;
        rationale.push('Context Match: Routine & time topic boosts Daily Routine Recall.');
      } else if (topic.includes('cup') || topic.includes('glasses') || topic.includes('bell') || topic.includes('item')) {
        scores.object_recognition += 8.0 * this.rulesConfig.conversation_topic_matching.weight;
        rationale.push('Context Match: Household item topic boosts Object Recognition.');
      }
    }

    // Rule 5: Recency Balancing (Avoid immediate repeat of the very last activity unless requested)
    if (context.activityHistory.length > 0 && this.rulesConfig.recency_balancing.enabled) {
      const lastActivity = context.activityHistory[context.activityHistory.length - 1].activity_type;
      scores[lastActivity] -= 5.0 * this.rulesConfig.recency_balancing.weight;
      rationale.push(`Recency balance: Diversifying after recently playing ${lastActivity}.`);
    }

    // Select candidate with highest score
    let bestActivity: CognitiveActivityType = 'photo_recall';
    let highestScore = -Infinity;

    ALL_ACTIVITIES.forEach((act: CognitiveActivityType) => {
      if (scores[act] > highestScore) {
        highestScore = scores[act];
        bestActivity = act;
      }
    });

    // Recommended difficulty calculation (Rule 3 & 4: Performance -> Difficulty)
    const perf = (context.previousPerformance as Record<string, any>)[bestActivity];
    let recommendedDiff = currentDifficulties[bestActivity] || 1;
    if (perf && perf.recentAttempts > 0) {
      if (perf.averageAccuracy >= 90 && perf.averageLatencyMs < 4000) {
        recommendedDiff = Math.min(3, recommendedDiff + 1);
        rationale.push(`High mastery in ${bestActivity} (Accuracy ${perf.averageAccuracy}%): Suggesting Level ${recommendedDiff}.`);
      } else if (perf.averageAccuracy < 65 || perf.averageLatencyMs > 7500) {
        recommendedDiff = Math.max(1, recommendedDiff - 1);
        rationale.push(`Patient needed support in ${bestActivity}: Suggesting reassuring Level ${recommendedDiff}.`);
      }
    }

    return {
      selectedActivity: bestActivity,
      recommendedDifficulty: recommendedDiff,
      selectionReason: rationale.slice(-2).join(' ') || 'Standard balanced rotation based on friendly baseline criteria.',
      candidateScores: scores
    };
  }

  public getRulesConfig(): Record<string, ConfigurableRule> {
    return this.rulesConfig;
  }

  public updateRule(ruleId: string, updates: Partial<ConfigurableRule>): void {
    if (this.rulesConfig[ruleId]) {
      this.rulesConfig[ruleId] = { ...this.rulesConfig[ruleId], ...updates };
    }
  }
}

export const activitySelector = new ActivitySelector();
