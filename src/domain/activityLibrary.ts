import { RecordedActivityType } from './activityLog.js';

/**
 * Versioned activity definitions. Mirrors the server table `activity_definitions`
 * (supabase/migrations/0002_data_foundation.sql). A definition is never edited once used:
 * a change in instructions, content or scoring gets a new version, so history stays interpretable.
 */

export type ScoringMethod =
  /** Each item has a single right answer chosen from options. */
  | 'objective'
  /** Open answers; responses are recorded but not marked right or wrong. */
  | 'not_scorable'
  /** Mostly open conversation with one multiple-choice story question. */
  | 'mixed';

export type ContentSource = 'built_in_library' | 'family_and_memory_bank' | 'patient_routine';

export interface ActivityDefinition {
  type: RecordedActivityType;
  version: number;
  title: string;
  /** What the activity exercises. Descriptive only; not a clinical domain score. */
  domain: string;
  instructions: string;
  scoring: ScoringMethod;
  contentSource: ContentSource;
  /** Kinds of help the activity offers. */
  assistance: string[];
  /** Typical minutes for one session. */
  durationMinutes: number;
  difficultyRange: [number, number];
  /** No content has been culturally or clinically reviewed yet. */
  reviewStatus: 'prototype' | 'reviewed' | 'retired';
  /** Version label stored with each built-in content item shown. */
  contentVersion: string;
}

const COMMON_HELP = ['repeat the question', 'gentle hint', 'skip', 'take a break', 'caregiver can help'];

export const ACTIVITY_LIBRARY: Record<RecordedActivityType, ActivityDefinition> = {
  conversation: {
    type: 'conversation', version: 1, title: 'Guided Conversation',
    domain: 'conversation and reminiscence',
    instructions: 'Three friendly questions, a familiar picture, then a short story with one question.',
    scoring: 'mixed', contentSource: 'built_in_library',
    assistance: ['repeat', 'sample answers', 'caregiver can help'], durationMinutes: 6, difficultyRange: [1, 1],
    reviewStatus: 'prototype', contentVersion: 'v1'
  },
  photo_recall: {
    type: 'photo_recall', version: 1, title: 'Photo & Memory Recall',
    domain: 'visual memory', instructions: 'Look at the photos, then choose who or what was shown.',
    scoring: 'objective', contentSource: 'family_and_memory_bank',
    assistance: COMMON_HELP, durationMinutes: 4, difficultyRange: [1, 3], reviewStatus: 'prototype', contentVersion: 'patient-media'
  },
  object_recognition: {
    type: 'object_recognition', version: 1, title: 'Traditional Object Recognition',
    domain: 'object naming', instructions: 'Choose the name of the familiar object.',
    scoring: 'objective', contentSource: 'built_in_library',
    assistance: COMMON_HELP, durationMinutes: 4, difficultyRange: [1, 3], reviewStatus: 'prototype', contentVersion: 'v1'
  },
  pattern_sequence: {
    type: 'pattern_sequence', version: 1, title: 'Pattern & Sound Memory Sequence',
    domain: 'sequencing', instructions: 'Choose what comes next in the sequence.',
    scoring: 'objective', contentSource: 'built_in_library',
    assistance: COMMON_HELP, durationMinutes: 4, difficultyRange: [1, 3], reviewStatus: 'prototype', contentVersion: 'v1'
  },
  story_recall: {
    type: 'story_recall', version: 1, title: 'Cultural Story Reminiscence',
    domain: 'story recall', instructions: 'Listen to the story, then answer a friendly question.',
    scoring: 'objective', contentSource: 'built_in_library',
    assistance: COMMON_HELP, durationMinutes: 6, difficultyRange: [1, 3], reviewStatus: 'prototype', contentVersion: 'v1'
  },
  routine_recall: {
    type: 'routine_recall', version: 1, title: 'Daily Routine Orientation',
    domain: 'daily routine', instructions: 'Choose what usually happens next in the day.',
    scoring: 'objective', contentSource: 'patient_routine',
    assistance: COMMON_HELP, durationMinutes: 4, difficultyRange: [1, 3], reviewStatus: 'prototype', contentVersion: 'patient-routine'
  }
};
