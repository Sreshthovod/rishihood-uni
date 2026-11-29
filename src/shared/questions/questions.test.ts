import { describe, it, expect } from 'vitest';
import { buildQuestionContext, collectTopics } from './context';
import { checkGenerated, questionProblems, GeneratedQuestion } from './validate';
import { ruleQuestions } from './rules';
import { chooseTodayQuestions } from './select';
import { buildQuestionPrompt } from './prompt';
import { PersonalQuestion, QuestionContext } from './types';
import { buildItemHistory } from '../../domain/itemHistory';
import { ActivityLog } from '../../domain/activityLog';
import { PatientProfile } from '../../types/sneha';
import { MemoryRecord } from '../../domain/memoryBank';

const profile = (over: Partial<PatientProfile> = {}): PatientProfile => ({
  id: 'p1', name: 'Synthetic Patient', honorific: 'Aita', age: 78, gender: '', primaryLanguage: 'en', hometown: 'Jorhat',
  pastProfession: 'teacher', interests: ['gardening'], favoriteMusic: ['Bihu songs'], favoriteFood: ['pitha'],
  favoriteFestivals: ['Bihu'], nostalgicMemories: [], routine: [],
  familyMembers: [{ id: 'f1', name: 'Rina', relation: 'daughter', photoUrl: '' }, { id: 'f2', name: 'Arun', relation: 'son', photoUrl: '' }],
  fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 1, topicsToAvoid: ['hospital', 'Arun'], ...over
});

const memory = (over: Partial<MemoryRecord>): MemoryRecord => ({
  id: 'm1', patient_id: 'p1', type: 'place', title: 'Tea garden walk', description: 'Evening walks', tags: [], language: 'en', media_id: null,
  person_name: null, relationship: null, event_date: null, source: 'caregiver', confirmation_state: 'caregiver_confirmed', excluded: false,
  exclusion_reason: null, review_due: null, created_by: 'cg', created_at: '2026-10-01T00:00:00.000Z', state_changed_by: null,
  state_changed_at: null, version: 1, deleted_at: null, updated_at: '2026-10-01T00:00:00.000Z', ...over
} as MemoryRecord);

const ctxFor = (over: Partial<Parameters<typeof buildQuestionContext>[0]> = {}): QuestionContext => buildQuestionContext({
  profile: profile(), memoryBank: [], practicePhotoIds: [], recentRefs: [], notUnderstoodRefs: [], easierDay: false, ...over
});

const gq = (over: Partial<GeneratedQuestion> = {}): GeneratedQuestion => ({
  topic_ref: 'family:f1', text: 'Aita, what do you and Rina enjoy cooking together?', hint: 'Maybe a festival dish.',
  reply: 'That sounds lovely, Aita.', chips: ['Pitha', 'Fish curry', 'Tea'], gentle: false, ...over
});

describe('question context', () => {
  it('collects topics from caregiver entries, leaving out things to avoid and unconfirmed or excluded memories', () => {
    const topics = collectTopics(profile(), [
      memory({ id: 'm1' }),
      memory({ id: 'm2', title: 'Old house', confirmation_state: 'unverified' }),
      memory({ id: 'm3', title: 'River trip', excluded: true, exclusion_reason: 'upsetting' }),
      memory({ id: 'm4', title: 'Visit to the hospital' })
    ]);
    const refs = topics.map(t => t.ref);
    expect(refs).toContain('family:f1');
    expect(refs).not.toContain('family:f2'); // "Arun" is a topic to avoid
    expect(refs).toEqual(expect.arrayContaining(['place:hometown', 'work:profession', 'festival:0', 'food:0', 'music:0', 'hobby:0', 'memory:m1']));
    expect(refs).not.toEqual(expect.arrayContaining(['memory:m2']));
    expect(refs.some(r => r === 'memory:m3' || r === 'memory:m4')).toBe(false);
  });

  it('links photos being practised to their topics and keeps only known refs', () => {
    const ctx = ctxFor({ practicePhotoIds: ['f1', 'unknown-photo'], recentRefs: ['food:0', 'gone:1'], notUnderstoodRefs: ['music:0'] });
    expect(ctx.practiceRefs).toEqual(['family:f1']);
    expect(ctx.recentRefs).toEqual(['food:0']);
    expect(ctx.notUnderstoodRefs).toEqual(['music:0']);
    expect(ctx.honorific).toBe('Aita');
  });

  it('uses English for languages without question content', () => {
    expect(ctxFor({ profile: profile({ primaryLanguage: 'ta' as never }) }).language).toBe('en');
  });
});

describe('question checks', () => {
  const ctx = ctxFor();
  it('accepts a warm, open question about a known topic', () => {
    expect(questionProblems(gq(), ctx)).toEqual([]);
  });

  it('rejects a question about something that was not given (the app could not place it)', () => {
    expect(questionProblems(gq({ topic_ref: 'family:zz' }), ctx)).toContain('not about anything the caregiver entered');
  });

  // Owner decision (2026-10-24): Gemini's wording is no longer filtered; these all go to the patient.
  it.each([
    ['topic to avoid', { text: 'Aita, how was the hospital?' }],
    ['memory test', { text: 'Aita, do you remember Rina\'s wedding?' }],
    ['quiz', { text: 'Aita, what day is it today?' }],
    ['clinical', { reply: 'Good for your dementia.' }],
    ['health', { text: 'Aita, did Rina bring your medicine?' }],
    ['death', { text: 'Aita, how did you feel when your friend passed away?' }],
    ['two questions', { text: 'Aita, who is Rina? What does she cook?' }]
  ])('no longer filters %s', (_name, over) => {
    expect(questionProblems(gq(over), ctx)).toEqual([]);
  });

  it('no longer checks the script or gentleness', () => {
    const hi = ctxFor({ profile: profile({ primaryLanguage: 'hi' }) });
    expect(questionProblems(gq(), hi)).toEqual([]);
    expect(questionProblems(gq(), ctxFor({ easierDay: true }))).toEqual([]);
  });

  it('validates raw model output: format, duplicates, and keeps reasons for rejections', () => {
    expect(checkGenerated({ text: 'not a list' }, ctx)).toHaveProperty('error');
    const r = checkGenerated({ questions: [gq(), gq(), gq({ topic_ref: 'nope' })] }, ctx);
    if ('error' in r) throw new Error(r.error);
    expect(r.accepted).toHaveLength(1);
    expect(r.accepted[0].kind).toBe('family');
    expect(r.rejected.map(x => x.reasons[0])).toEqual(['duplicate', 'not about anything the caregiver entered']);
  });

  it('the prompt carries the rules, the avoid list and the topics, nothing else about the person', () => {
    const { system, user } = buildQuestionPrompt(ctx, 5);
    expect(system).toMatch(/Never ask whether they remember/);
    expect(system).toContain('hospital, Arun');
    expect(JSON.parse(user).topics.some((t: { name: string }) => t.name === 'Rina')).toBe(true);
    expect(user).not.toContain('Arun');
  });
});

describe('rule-based questions', () => {
  it('builds one checked question per topic in each language', () => {
    for (const lang of ['en', 'hi', 'as', 'lus'] as const) {
      const ctx = ctxFor({ profile: profile({ primaryLanguage: lang }) });
      const qs = ruleQuestions(ctx, 'p1', '2026-10-23T00:00:00.000Z');
      expect(qs.length).toBe(ctx.topics.length);
      for (const q of qs) {
        expect(q).toMatchObject({ source: 'rule', status: 'approved', language: lang });
        expect(q.chips).toHaveLength(3);
        expect(questionProblems({ topic_ref: q.topic.ref, text: q.text, hint: q.hint, reply: q.reply, chips: q.chips, gentle: q.gentle }, { ...ctx, easierDay: false })).toEqual([]);
      }
    }
    const en = ruleQuestions(ctxFor(), 'p1', 'now');
    expect(en.find(q => q.topic.ref === 'family:f1')!.text).toBe('Aita, tell me a little about Rina. What do you enjoy doing together?');
  });

  it('gives nothing when the caregiver has entered nothing', () => {
    const empty = profile({ hometown: '', pastProfession: '', interests: [], favoriteMusic: [], favoriteFood: [], favoriteFestivals: [], familyMembers: [] });
    expect(ruleQuestions(ctxFor({ profile: empty }), 'p1', 'now')).toEqual([]);
  });
});

describe('choosing today\'s questions', () => {
  const builtin = (id: string): PersonalQuestion => ({
    id, patient_id: 'p1', source: 'builtin', status: 'approved', language: 'en', text: id, hint: '', reply: '', chips: ['a', 'b', 'c'],
    topic: { kind: 'memory', ref: `builtin:${id}` }, gentle: true, model_id: null, prompt_version: null, created_at: '', reviewed_by: null, reviewed_at: null, notes: []
  });
  const ai = (ref: string, over: Partial<PersonalQuestion> = {}): PersonalQuestion => ({
    ...builtin(`ai-${ref}`), source: 'ai', text: `AI question about ${ref}`, topic: { kind: 'family', ref }, gentle: false, ...over
  });
  let seq = 0;
  /** Conversation history: question id asked on a day with an outcome. */
  const asked = (entries: [string, string, 'unscorable' | 'recognition_failed'][]): ActivityLog => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    for (const [id, day, outcome] of entries) {
      const s = { id: `s${++seq}`, patient_id: 'p1', activity_type: 'conversation' as const, difficulty: 1, language: 'en', started_at: `${day}T04:00:00.000Z`, ended_at: null, end_reason: 'completed' as const };
      log.sessions.push(s);
      log.attempts.push({ id: `a${++seq}`, session_id: s.id, patient_id: 'p1', item_index: 0, attempt_no: 1, content_id: id, difficulty: 1, outcome, response_ms: 1000, hints_used: 0, input_mode: 'voice', asr_confidence: 0.9, responded_at: `${day}T04:01:00.000Z` });
    }
    return log;
  };
  const choose = (over: { candidates?: PersonalQuestion[]; log?: ActivityLog; ctx?: QuestionContext; today?: string } = {}) => {
    const ctx = over.ctx ?? ctxFor();
    return chooseTodayQuestions({
      candidates: over.candidates ?? ruleQuestions(ctx, 'p1', 'now'), builtins: ['cq-2', 'cq-3', 'cq-4'].map(builtin),
      history: buildItemHistory(over.log ?? { sessions: [], attempts: [] }, { patientId: 'p1', timeZone: 'Asia/Kolkata', activityType: 'conversation' }),
      ctx, today: over.today ?? '2026-10-23', count: 2
    });
  };

  it('with no history, asks about topics never discussed, one per topic', () => {
    const chosen = choose();
    expect(chosen).toHaveLength(2);
    expect(new Set(chosen.map(c => c.question.topic.ref)).size).toBe(2);
    expect(chosen.every(c => c.question.source === 'rule' && c.reason === 'A topic not talked about yet.')).toBe(true);
  });

  it('puts a person being practised first, and prefers approved AI questions to rule-based ones', () => {
    const ctx = ctxFor({ practicePhotoIds: ['f1'] });
    const candidates = [...ruleQuestions(ctx, 'p1', 'now'), ai('food:0')];
    const chosen = choose({ ctx, candidates });
    expect(chosen[0].question.topic.ref).toBe('family:f1');
    expect(chosen[0].reason).toMatch(/practising/);
    expect(chosen[1].question.id).toBe('ai-food:0');
  });

  it('never asks a suggested or rejected AI question', () => {
    const chosen = choose({ candidates: [ai('family:f1', { status: 'suggested' }), ai('food:0', { status: 'rejected' })] });
    expect(chosen.map(c => c.question.source)).toEqual(['builtin', 'builtin']);
  });

  it('rotates: recently discussed topics wait, and ones not understood last time come after', () => {
    const ctx = ctxFor();
    const qs = ruleQuestions(ctx, 'p1', 'now');
    const id = (ref: string) => qs.find(q => q.topic.ref === ref)!.id;
    const others = qs.map(q => q.topic.ref).filter(r => !['family:f1', 'food:0'].includes(r));
    const log = asked([
      ...others.map(r => [id(r), '2026-10-20', 'unscorable'] as [string, string, 'unscorable']),
      [id('family:f1'), '2026-10-21', 'recognition_failed'],
      [id('food:0'), '2026-10-22', 'unscorable']
    ]);
    const chosen = choose({ ctx, candidates: qs, log });
    expect(chosen.map(c => c.question.topic.ref)).not.toContain('family:f1');
    expect(chosen.map(c => c.question.topic.ref)).not.toContain('food:0');
    expect(chosen[0].reason).toBe('Not talked about since 2026-10-20.');
  });

  it('on a harder day asks only gentle questions', () => {
    const chosen = choose({ ctx: ctxFor({ easierDay: true }) });
    expect(chosen.every(c => c.question.gentle)).toBe(true);
  });

  it('falls back to built-in questions without personal information, and is deterministic', () => {
    const empty = ctxFor({ profile: profile({ hometown: '', pastProfession: '', interests: [], favoriteMusic: [], favoriteFood: [], favoriteFestivals: [], familyMembers: [] }) });
    const a = choose({ ctx: empty });
    expect(a.map(c => c.question.id)).toEqual(['cq-2', 'cq-3']);
    expect(choose({ ctx: empty })).toEqual(a);
  });
});

describe('question checks: one item at a time', () => {
  it('a malformed suggestion is rejected alone, keeping the good ones', () => {
    const r = checkGenerated({ questions: [gq(), { text: 'Aita?', chips: [] }, 'nonsense'] }, ctxFor());
    if ('error' in r) throw new Error(r.error);
    expect(r.accepted).toHaveLength(1);
    expect(r.rejected.map(x => [x.text, x.reasons[0]])).toEqual([['Aita?', 'missing, empty or too long fields'], ['(no text)', 'missing, empty or too long fields']]);
    expect(checkGenerated({ questions: new Array(21).fill(gq()) }, ctxFor())).toHaveProperty('error');
  });
});
