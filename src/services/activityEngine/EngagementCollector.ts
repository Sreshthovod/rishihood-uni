import { StructuredActivityResult, CognitiveSessionSummary } from '../../types/cognitiveEngine';
import { CognitiveActivityType } from '../../types/sneha';
import { storageService } from '../storageService';

const STORAGE_KEY_RESULTS = 'sneha_structured_activity_results';
const STORAGE_KEY_SUMMARIES = 'sneha_cognitive_session_summaries';

/**
 * Collects and persists structured engagement and performance telemetry.
 * Formatted cleanly for immediate consumption by Module 5 & Module 6.
 */
export class EngagementCollector {
  private inMemoryResults: StructuredActivityResult[] = [];
  private inMemorySummaries: CognitiveSessionSummary[] = [];

  constructor() {
    this.inMemoryResults = storageService.load<StructuredActivityResult[]>(STORAGE_KEY_RESULTS, []);
    this.inMemorySummaries = storageService.load<CognitiveSessionSummary[]>(STORAGE_KEY_SUMMARIES, []);
  }

  /**
   * Records a single question / stimulus attempt
   */
  public recordResult(result: StructuredActivityResult): void {
    this.inMemoryResults.push(result);
    // Keep last 300 question-level records
    if (this.inMemoryResults.length > 300) {
      this.inMemoryResults = this.inMemoryResults.slice(-300);
    }
    storageService.save(STORAGE_KEY_RESULTS, this.inMemoryResults);
  }

  /**
   * Records an entire activity session summary
   */
  public recordSessionSummary(summary: CognitiveSessionSummary): void {
    this.inMemorySummaries.unshift(summary);
    if (this.inMemorySummaries.length > 100) {
      this.inMemorySummaries = this.inMemorySummaries.slice(0, 100);
    }
    storageService.save(STORAGE_KEY_SUMMARIES, this.inMemorySummaries);
  }

  /**
   * Helper to derive engagement signal from latency, attempts, and hints
   */
  public calculateEngagementSignal(
    correct: boolean,
    responseTimeMs: number,
    attempts: number,
    hintsUsed: number
  ): 'high' | 'moderate' | 'hesitant' | 'fatigued' {
    if (correct && attempts === 1 && hintsUsed === 0 && responseTimeMs < 4000) {
      return 'high';
    }
    if (hintsUsed >= 2 || attempts >= 3 || responseTimeMs > 9000) {
      return 'fatigued';
    }
    if (attempts >= 2 || responseTimeMs > 5500 || hintsUsed === 1) {
      return 'hesitant';
    }
    return 'moderate';
  }

  /** Clears stored telemetry (used when leaving the synthetic demo patient). */
  public clear(): void {
    this.inMemoryResults = [];
    this.inMemorySummaries = [];
    storageService.save(STORAGE_KEY_RESULTS, this.inMemoryResults);
    storageService.save(STORAGE_KEY_SUMMARIES, this.inMemorySummaries);
  }

  public getRecentResults(limit: number = 20): StructuredActivityResult[] {
    return this.inMemoryResults.slice(-limit).reverse();
  }

  public getAllSummaries(): CognitiveSessionSummary[] {
    return this.inMemorySummaries;
  }

  public getEngagementStatsByActivity(): Record<CognitiveActivityType, { count: number; avgAccuracy: number; avgLatency: number; engagementScore: number }> {
    const stats: Record<CognitiveActivityType, { totalAcc: number; totalLat: number; count: number; highEngCount: number }> = {
      photo_recall: { totalAcc: 0, totalLat: 0, count: 0, highEngCount: 0 },
      story_recall: { totalAcc: 0, totalLat: 0, count: 0, highEngCount: 0 },
      routine_recall: { totalAcc: 0, totalLat: 0, count: 0, highEngCount: 0 },
      object_recognition: { totalAcc: 0, totalLat: 0, count: 0, highEngCount: 0 },
      pattern_sequence: { totalAcc: 0, totalLat: 0, count: 0, highEngCount: 0 }
    };

    this.inMemoryResults.forEach(r => {
      if (stats[r.activity_type]) {
        stats[r.activity_type].count += 1;
        stats[r.activity_type].totalAcc += r.correct ? 100 : 0;
        stats[r.activity_type].totalLat += r.response_time;
        if (r.engagement_signal === 'high' || r.engagement_signal === 'moderate') {
          stats[r.activity_type].highEngCount += 1;
        }
      }
    });

    const result: any = {};
    (Object.keys(stats) as CognitiveActivityType[]).forEach(act => {
      const s = stats[act];
      result[act] = {
        count: s.count,
        avgAccuracy: s.count > 0 ? Math.round(s.totalAcc / s.count) : 85,
        avgLatency: s.count > 0 ? Math.round(s.totalLat / s.count) : 3200,
        engagementScore: s.count > 0 ? Math.round((s.highEngCount / s.count) * 100) : 80
      };
    });

    return result;
  }
}

export const engagementCollector = new EngagementCollector();
