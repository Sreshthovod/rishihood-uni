import { CognitiveActivityType } from '../../types/sneha';

export interface DifficultyStepAdjustment {
  newDifficulty: number;
  reason: string;
  action: 'step_up' | 'step_down' | 'maintain';
  shouldProvideImmediateHint: boolean;
  simplifiedOptionsCount: number; // e.g. 2 options instead of 4
}

/**
 * Real-Time Adaptive Difficulty Manager
 * 
 * SNEHA Principles:
 * - Gentle, elderly-friendly transitions
 * - Never frustrate or make patient feel "tested"
 * - Step-Up: Correct on first attempt + rapid response (<3.5s) -> move up difficulty
 * - Step-Down / Scaffold: Multiple attempts (>2), hesitation, or response time >7s -> step down + provide warm audio clue
 */
export class DifficultyManager {
  /**
   * Evaluates question response in real time to adapt on-the-fly
   */
  public evaluateRealtimePerformance(
    activityType: CognitiveActivityType,
    currentDifficulty: number, // 1 (Easy), 2 (Medium), 3 (Hard)
    isCorrect: boolean,
    attempts: number,
    responseTimeMs: number,
    hintsUsed: number
  ): DifficultyStepAdjustment {
    // Struggling marker: Incorrect or multiple attempts or long latency
    if (!isCorrect || attempts >= 2 || responseTimeMs > 6500 || hintsUsed > 0) {
      if (currentDifficulty > 1) {
        return {
          newDifficulty: currentDifficulty - 1,
          reason: `Gentle adaptation: Reduced to Level ${currentDifficulty - 1} with supporting hints to keep the session comfortable.`,
          action: 'step_down',
          shouldProvideImmediateHint: true,
          simplifiedOptionsCount: 2
        };
      } else {
        return {
          newDifficulty: 1,
          reason: `Maintained gentle Level 1 with supportive hints and clear options.`,
          action: 'maintain',
          shouldProvideImmediateHint: true,
          simplifiedOptionsCount: 2
        };
      }
    }

    // High performance marker: Fast & 1st attempt correct
    if (isCorrect && attempts === 1 && responseTimeMs < 3500) {
      if (currentDifficulty < 3) {
        return {
          newDifficulty: currentDifficulty + 1,
          reason: `Effortless recall noticed: Elevated gently to Level ${currentDifficulty + 1}.`,
          action: 'step_up',
          shouldProvideImmediateHint: false,
          simplifiedOptionsCount: currentDifficulty === 1 ? 3 : 4
        };
      } else {
        return {
          newDifficulty: 3,
          reason: `Peak cognitive fluency sustained at Level 3.`,
          action: 'maintain',
          shouldProvideImmediateHint: false,
          simplifiedOptionsCount: 4
        };
      }
    }

    // Moderate/optimal flow
    return {
      newDifficulty: currentDifficulty,
      reason: `Stable cognitive rhythm observed. Maintaining Level ${currentDifficulty}.`,
      action: 'maintain',
      shouldProvideImmediateHint: false,
      simplifiedOptionsCount: currentDifficulty === 1 ? 2 : currentDifficulty === 2 ? 3 : 4
    };
  }

  /**
   * Helper to determine item count for Photo Recall based on difficulty
   * Easy: 2 images, Medium: 3 images, Hard: 4 images
   */
  public getPhotoRecallItemCount(difficulty: number): number {
    if (difficulty <= 1) return 2;
    if (difficulty === 2) return 3;
    return 4;
  }

  /**
   * Helper to determine observation display duration (in ms)
   */
  public getObservationDuration(difficulty: number): number {
    if (difficulty <= 1) return 8000; // 8 seconds for easy (relaxed observation)
    if (difficulty === 2) return 6000; // 6 seconds for medium
    return 5000; // 5 seconds for hard
  }
}

export const difficultyManager = new DifficultyManager();
