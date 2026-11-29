import { useCallback, useEffect, useRef, useState } from 'react';
import { useSneha } from '../context/SnehaContext';
import { RecordedActivityType } from '../domain/activityLog';
import { buildItemHistory, personaliseOrder, PersonalisedItem } from '../domain/itemHistory';
import { DEFAULT_PATIENT_TIME_ZONE, localDayKey } from '../domain/metrics';

/**
 * Today's personalised order of an activity's items (src/domain/itemHistory.ts).
 * The order is fixed when the activity opens — answers during the session update the history,
 * but must not reshuffle the items already on screen — and recalculated by `refresh()` (e.g. "Play again")
 * or when the set of available items changes.
 */
export function usePersonalisedOrder(
  activityType: RecordedActivityType, poolIds: string[], count: number, keyOf?: (contentId: string) => string
): { items: PersonalisedItem[]; refresh: () => void } {
  const { activityLog, activityLogStatus, profile, todayPlan } = useSneha();
  const latest = useRef({ activityLog, profile, todayPlan, poolIds, count, keyOf });
  latest.current = { activityLog, profile, todayPlan, poolIds, count, keyOf };

  const compute = useCallback(() => {
    const { activityLog: log, profile: p, todayPlan: plan, poolIds: pool, count: n, keyOf: k } = latest.current;
    const timeZone = p.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
    const history = buildItemHistory(log, { patientId: p.id, timeZone, activityType, keyOf: k });
    const easier = plan?.context.state === 'some_effect' || plan?.context.state === 'strong_effect';
    return personaliseOrder(pool, history, { today: localDayKey(new Date().toISOString(), timeZone), count: n, mode: easier ? 'easier' : 'standard' });
  }, [activityType]);

  const [items, setItems] = useState<PersonalisedItem[]>(compute);
  const poolKey = poolIds.join('|');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setItems(compute());
  }, [poolKey, activityLogStatus, compute]); // also once the stored history has loaded

  return { items, refresh: useCallback(() => setItems(compute()), [compute]) };
}
