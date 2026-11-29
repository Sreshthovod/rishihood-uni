import { describe, it, expect } from 'vitest';
import { buildDemoActivityLog, buildDemoPatient, DEMO_PATIENT_ID, isLegacySeedProfile } from './demoPatient';
import { computeMetrics } from '../domain/metrics';
import { INITIAL_PROFILE } from './initialMockData';

const NOW = new Date('2026-10-22T06:00:00.000Z');

describe('demo patient', () => {
  it('is deterministic for a given date', () => {
    expect(buildDemoActivityLog(NOW)).toEqual(buildDemoActivityLog(NOW));
  });

  it('is flagged as demo and uses its own patient id', () => {
    const demo = buildDemoPatient(NOW);
    expect(demo.profile.isDemo).toBe(true);
    expect(demo.profile.id).toBe(DEMO_PATIENT_ID);
    expect(demo.activityLog.sessions.every(s => s.patient_id === DEMO_PATIENT_ID)).toBe(true);
    expect(demo.activityLog.attempts.every(a => a.patient_id === DEMO_PATIENT_ID)).toBe(true);
  });

  it('never leaks into a real patient report', () => {
    const log = buildDemoActivityLog(NOW);
    const m = computeMetrics(log, { patientId: 'real-patient', timeZone: 'Asia/Kolkata' });
    expect(m.sessions.started).toBe(0);
    expect(m.firstAttemptAccuracy.status).toBe('no_data');
  });

  it('produces a log the metrics module can summarise', () => {
    const log = buildDemoActivityLog(NOW);
    expect(log.sessions).toHaveLength(21);
    const m = computeMetrics(log, { patientId: DEMO_PATIENT_ID, timeZone: 'Asia/Kolkata' });
    expect(m.items.presented).toBe(105);
    expect(m.firstAttemptAccuracy.status).toBe('calculated');
  });

  it('recognises an untouched legacy seed profile but not an edited one', () => {
    expect(isLegacySeedProfile(INITIAL_PROFILE)).toBe(true);
    expect(isLegacySeedProfile({ ...INITIAL_PROFILE, name: 'Real Person' })).toBe(false);
  });
});
