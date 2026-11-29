import React from 'react';
import { CalendarCheck } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import { ACTIVITY_LIBRARY } from '../../domain/activityLibrary';
import { buildItemHistory, personaliseOrder, summariseOrder } from '../../domain/itemHistory';
import { DEFAULT_PATIENT_TIME_ZONE } from '../../domain/metrics';
import { CognitiveActivityType } from '../../types/sneha';
import { activityPools } from '../../services/personalisedPools';

const SESSION_TEXT = {
  standard: 'Usual session',
  short: 'Shorter session today',
  rest_suggested: 'Rest suggested today: conversation only'
} as const;

const CHANGE_TEXT = { up: 'one level harder', down: 'one level easier', hold: 'same level' } as const;

/** Today's activities for this patient, with the reason for every choice and level. */
export const TodayPlanCard: React.FC = () => {
  const { todayPlan: plan, activityLog, profile, memoryBank, contentExclusions, activityDifficulty } = useSneha();

  // What today's personalised item choice focuses on, per activity (domain/itemHistory.ts)
  const focus = (type: string): string | null => {
    if (!plan || type === 'conversation') return null;
    const pool = activityPools(profile, memoryBank, contentExclusions, activityDifficulty)[type as CognitiveActivityType];
    if (!pool || pool.ids.length === 0) return null;
    const history = buildItemHistory(activityLog, {
      patientId: profile.id, timeZone: profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE, activityType: type as CognitiveActivityType, keyOf: pool.keyOf
    });
    const easier = plan.context.state === 'some_effect' || plan.context.state === 'strong_effect';
    const order = personaliseOrder(pool.ids, history, { today: plan.date, count: pool.perSession, mode: easier ? 'easier' : 'standard' });
    return summariseOrder(order.slice(0, pool.perSession));
  };

  return (
    <div className="bg-white/95 backdrop-blur-2xl border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2 text-slate-900">
          <CalendarCheck className="w-5 h-5 text-indigo-600" />
          <h2 className="text-base sm:text-lg font-black tracking-tight">Today's Plan</h2>
        </div>
        {plan && <span className="text-xs font-bold text-slate-500">{plan.date}</span>}
      </div>

      {!plan ? (
        <p className="text-xs text-slate-500">Loading this patient's records…</p>
      ) : (
        <>
          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs space-y-1" data-testid="plan-context">
            <p className="font-bold text-indigo-900">{SESSION_TEXT[plan.session.length]}</p>
            <p className="text-indigo-800">{plan.context.explanation}</p>
          </div>

          <ol className="space-y-2 text-xs">
            {plan.activities.map((a, i) => {
              const def = ACTIVITY_LIBRARY[a.activityType];
              const level = plan.levels.find(l => l.activityType === a.activityType);
              return (
                <li key={a.activityType} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">{i + 1}. {def.title}</p>
                    <span className="text-slate-500 font-semibold">
                      about {def.durationMinutes} min{def.scoring === 'objective' ? ` · level ${a.todayLevel}` : ' · answers not scored'}
                    </span>
                  </div>
                  <p className="text-slate-500">{a.reason}</p>
                  {focus(a.activityType) && (
                    <p className="text-slate-600" data-testid="item-focus"><span className="font-bold">Items:</span> {focus(a.activityType)}.</p>
                  )}
                  {level && (
                    <p className="text-slate-600">
                      <span className="font-bold">Level: {CHANGE_TEXT[level.change]}.</span> {level.reasons.join(' ')}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>

          {(plan.session.breaksOffered || plan.session.hintsOfferedEarly) && plan.session.length !== 'standard' && (
            <p className="text-xs text-slate-600">Offer breaks whenever needed{plan.session.hintsOfferedEarly ? ', and help early' : ''}.</p>
          )}

          {plan.technicalNotes.length > 0 && (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-1">
              {plan.technicalNotes.map(n => <p key={n}>{n}</p>)}
            </div>
          )}

          {plan.deprioritised.length > 0 && (
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-bold text-slate-800">Offered later</p>
              <ul className="list-disc list-inside">
                {plan.deprioritised.map(d => <li key={d.activityType}>{ACTIVITY_LIBRARY[d.activityType].title}: {d.reason}</li>)}
              </ul>
            </div>
          )}

          {plan.unavailable.length > 0 && (
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-bold text-slate-800">Not available yet</p>
              <ul className="list-disc list-inside">
                {plan.unavailable.map(u => <li key={u.activityType}>{ACTIVITY_LIBRARY[u.activityType].title}: {u.reason}</li>)}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-slate-400">
            Levels change at most one step a day, only after enough similar practice on at least two days, and never because of
            speech-recognition problems or caregiver help. This describes activity practice only; it is not a medical assessment.
          </p>
        </>
      )}
    </div>
  );
};
