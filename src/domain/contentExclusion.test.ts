import { describe, it, expect } from 'vitest';
import { addExclusion, allowedItems, contentRef, excludedRefs, setExclusionActive } from './contentExclusion';

const T1 = '2026-10-22T05:00:00.000Z';
const T2 = '2026-10-22T06:00:00.000Z';
const items = [{ id: 'cup' }, { id: 'umbrella' }, { id: 'comb' }];

describe('content exclusions', () => {
  it('removes a reported item for that patient only', () => {
    const list = addExclusion([], { id: 'e1', patientId: 'p1', ref: contentRef.object('umbrella'), reason: 'distressing', now: T1 });
    const forP1 = allowedItems(items, i => contentRef.object(i.id), excludedRefs(list, 'p1'));
    const forP2 = allowedItems(items, i => contentRef.object(i.id), excludedRefs(list, 'p2'));
    expect(forP1.map(i => i.id)).toEqual(['cup', 'comb']);
    expect(forP2).toHaveLength(3);
  });

  it('is idempotent for repeated reports and can be undone and redone', () => {
    let list = addExclusion([], { id: 'e1', patientId: 'p1', ref: 'story:s1', reason: 'incorrect', now: T1 });
    list = addExclusion(list, { id: 'e2', patientId: 'p1', ref: 'story:s1', reason: 'offensive', now: T2 });
    expect(list).toHaveLength(1);
    expect(list[0].reason).toBe('incorrect');

    list = setExclusionActive(list, 'e1', false, T2);
    expect(excludedRefs(list, 'p1').size).toBe(0);
    list = addExclusion(list, { id: 'e3', patientId: 'p1', ref: 'story:s1', reason: 'offensive', note: 'Synthetic note', now: T2 });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'e1', active: true, reason: 'offensive', note: 'Synthetic note', created_at: T1, updated_at: T2 });
  });

  it('keys content by type so equal ids in different libraries do not collide', () => {
    const list = addExclusion([], { id: 'e1', patientId: 'p1', ref: contentRef.story('x'), reason: 'other', now: T1 });
    expect(excludedRefs(list, 'p1').has(contentRef.object('x'))).toBe(false);
  });
});
