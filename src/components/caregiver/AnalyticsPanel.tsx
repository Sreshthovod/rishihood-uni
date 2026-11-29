import React, { useMemo, useState } from 'react';
import { BarChart3, BookOpen, ListTree } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import { ActivityAnalytics, Analytics, buildAnalytics, daysBetween } from '../../domain/analytics';
import { RecordedActivityType } from '../../domain/activityLog';
import { ACTIVITY_LABELS, formatMedianMs, formatRate } from '../../domain/metricFormat';
import { DEFAULT_PATIENT_TIME_ZONE, localDayKey, MetricValue } from '../../domain/metrics';
import { METRIC_DICTIONARY, SOURCE_LABELS } from '../../domain/metricDictionary';
import { EvidenceSource } from '../../domain/evidenceTimeline';
import { EvidenceTimeline } from './EvidenceTimeline';

const INK = '#4f46e5'; // single series: the dashboard's indigo
const GRID = '#e2e8f0';
const MUTED = '#64748b';

function shiftDay(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

const SourceTag: React.FC<{ source: EvidenceSource }> = ({ source }) => (
  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{SOURCE_LABELS[source]}</span>
);

const Card: React.FC<{ label: string; value: string; detail?: string; source: EvidenceSource; testId?: string }> = ({ label, value, detail, source, testId }) => (
  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1" data-testid={testId}>
    <SourceTag source={source} />
    <p className="text-xs font-bold text-slate-700">{label}</p>
    <p className="text-xl font-black text-slate-900">{value}</p>
    {detail && <p className="text-[11px] text-slate-500">{detail}</p>}
  </div>
);

/** Sessions per day. A day without sessions is an empty slot, labelled in its tooltip. */
const DailySessionsChart: React.FC<{ a: Analytics }> = ({ a }) => {
  const w = 640, h = 140, pad = { l: 28, r: 8, t: 10, b: 22 };
  const max = Math.max(1, ...a.daily.map(d => d.sessions));
  const slot = (w - pad.l - pad.r) / a.daily.length;
  const bar = Math.max(2, Math.min(24, slot - 2));
  const y = (v: number) => pad.t + (h - pad.t - pad.b) * (1 - v / max);
  const labelEvery = Math.ceil(a.daily.length / 8);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Sessions per day">
      {[0, max].map(v => (
        <g key={v}>
          <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} />
          <text x={pad.l - 4} y={y(v) + 3} fontSize="9" textAnchor="end" fill={MUTED}>{v}</text>
        </g>
      ))}
      {a.daily.map((d, i) => {
        const x = pad.l + i * slot + (slot - bar) / 2;
        const tip = d.sessions === 0
          ? `${d.day}: no sessions`
          : `${d.day}: ${d.sessions} session${d.sessions > 1 ? 's' : ''} (${d.completed} completed, ${d.leftEarly} left early, ${d.interrupted} cut short) · ${d.presented} questions, ${d.skipped} skipped`;
        return (
          <g key={d.day}>
            {/* hit target taller than the mark */}
            <rect x={pad.l + i * slot} y={pad.t} width={slot} height={h - pad.t - pad.b} fill="transparent"><title>{tip}</title></rect>
            {d.sessions > 0 && (
              <path
                d={`M${x},${y(0)} V${y(d.sessions) + 3} q0,-3 3,-3 h${bar - 6} q3,0 3,3 V${y(0)} Z`}
                fill={INK} pointerEvents="none"
              />
            )}
            {i % labelEvery === 0 && <text x={x + bar / 2} y={h - 6} fontSize="9" textAnchor="middle" fill={MUTED}>{d.day.slice(5)}</text>}
          </g>
        );
      })}
    </svg>
  );
};

/** Right first time per day for one activity; the line breaks wherever the setting changes. */
const TrendChart: React.FC<{ act: ActivityAnalytics; days: string[] }> = ({ act, days }) => {
  const w = 300, h = 120, pad = { l: 30, r: 8, t: 10, b: 20 };
  const x = (day: string) => pad.l + (w - pad.l - pad.r) * (days.length > 1 ? days.indexOf(day) / (days.length - 1) : 0.5);
  const y = (v: number) => pad.t + (h - pad.t - pad.b) * (1 - v);
  const shown = act.trend.filter(t => t.firstAttemptAccuracy.value !== null);
  const segments = new Map<number, typeof shown>();
  for (const t of shown) segments.set(t.segment, [...(segments.get(t.segment) ?? []), t]);
  const withheld = act.trend.length - shown.length;
  return (
    <div className="p-3 rounded-2xl border border-slate-200 bg-white space-y-1">
      <p className="text-xs font-bold text-slate-800">{ACTIVITY_LABELS[act.activityType]}</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label={`Right first time per day, ${ACTIVITY_LABELS[act.activityType]}`}>
        {[0, 0.5, 1].map(v => (
          <g key={v}>
            <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} />
            <text x={pad.l - 4} y={y(v) + 3} fontSize="9" textAnchor="end" fill={MUTED}>{v * 100}%</text>
          </g>
        ))}
        {act.changes.map(c => (
          <g key={`${c.day}-${c.to.difficulty}-${c.to.language}-${c.to.version}`}>
            <line x1={x(c.day)} x2={x(c.day)} y1={pad.t} y2={h - pad.b} stroke={MUTED} strokeDasharray="3 3" />
            <title>{`${c.day}: ${c.changed.join(', ')} changed (level ${c.from.difficulty}→${c.to.difficulty}, ${c.from.language}→${c.to.language}, v${c.from.version}→v${c.to.version}). Results before and after are not compared.`}</title>
          </g>
        ))}
        {[...segments.values()].map(seg => seg.length > 1 && (
          <polyline key={seg[0].day + seg[0].segment} fill="none" stroke={INK} strokeWidth={2}
            points={seg.map(t => `${x(t.day)},${y(t.firstAttemptAccuracy.value!)}`).join(' ')} />
        ))}
        {shown.map(t => (
          <circle key={`${t.day}-${t.segment}`} cx={x(t.day)} cy={y(t.firstAttemptAccuracy.value!)} r={4} fill={INK} stroke="#fff" strokeWidth={2}>
            <title>{`${t.day} · level ${t.setting.difficulty} · ${t.setting.language} · v${t.setting.version}: ${formatRate(t.firstAttemptAccuracy)}`}</title>
          </circle>
        ))}
        <text x={pad.l} y={h - 6} fontSize="9" fill={MUTED}>{days[0]?.slice(5)}</text>
        <text x={w - pad.r} y={h - 6} fontSize="9" textAnchor="end" fill={MUTED}>{days[days.length - 1]?.slice(5)}</text>
      </svg>
      <p className="text-[11px] text-slate-500">
        {shown.length === 0 ? 'No day had enough scored answers to show a value. ' : ''}
        {withheld > 0 ? `${withheld} day${withheld > 1 ? 's' : ''} with fewer than 5 scored answers not shown. ` : ''}
        {act.changes.length > 0 ? 'Dashed lines mark a change of level, language or version.' : ''}
      </p>
    </div>
  );
};

const ResponseTimeChart: React.FC<{ a: Analytics }> = ({ a }) => {
  const max = Math.max(1, ...a.responseTimes.bands.map(b => b.count));
  return (
    <div className="space-y-1.5">
      {a.responseTimes.bands.map(b => (
        <div key={b.label} className="flex items-center gap-2 text-[11px]" title={`${b.label}: ${b.count} of ${a.responseTimes.used}`}>
          <span className="w-24 text-slate-600 shrink-0">{b.label}</span>
          <div className="flex-1 h-3 bg-slate-100 rounded">
            {b.count > 0 && <div className="h-3 rounded" style={{ width: `${(b.count / max) * 100}%`, background: INK }} />}
          </div>
          <span className="w-8 text-right font-bold text-slate-700">{b.count}</span>
        </div>
      ))}
    </div>
  );
};

const accuracyCell = (act: ActivityAnalytics, m: MetricValue) => (act.objectiveScoring ? formatRate(m) : 'Not scored (open answers)');

/** Caregiver analytics and Evidence Timeline. Every number is computed from recorded data. */
export const AnalyticsPanel: React.FC = () => {
  const { profile, activityLog, activityLogStatus } = useSneha();
  const timeZone = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
  const today = localDayKey(new Date().toISOString(), timeZone);
  const [from, setFrom] = useState(shiftDay(today, -13));
  const [to, setTo] = useState(today);
  const [activity, setActivity] = useState<RecordedActivityType | ''>('');
  const [showTable, setShowTable] = useState(false);

  const validRange = from <= to && daysBetween(from, to).length <= 366;
  const a = useMemo(
    () => (validRange ? buildAnalytics(activityLog, { patientId: profile.id, timeZone, from, to, activityType: activity || undefined }) : null),
    [activityLog, profile.id, timeZone, from, to, activity, validRange]
  );

  const preset = (days: number) => { setTo(today); setFrom(shiftDay(today, -(days - 1))); };
  const input = 'px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900';

  return (
    <div className="space-y-6" data-testid="analytics-panel">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-[var(--primary-color)]" />
        <h3 className="text-base font-extrabold text-slate-900">Activity analytics</h3>
      </div>

      {/* One filter row; it applies to every card, chart, table and the timeline below. */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[7, 14, 30].map(n => (
          <button key={n} type="button" onClick={() => preset(n)} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-100">
            Last {n} days
          </button>
        ))}
        <label className="flex items-center gap-1 font-bold text-slate-600">From <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={input} /></label>
        <label className="flex items-center gap-1 font-bold text-slate-600">To <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className={input} /></label>
        <select aria-label="Activity" value={activity} onChange={e => setActivity(e.target.value as RecordedActivityType | '')} className={input}>
          <option value="">All activities</option>
          {(Object.keys(ACTIVITY_LABELS) as RecordedActivityType[]).map(t => <option key={t} value={t}>{ACTIVITY_LABELS[t]}</option>)}
        </select>
        <span className="text-slate-500">Dates in the patient's time zone ({timeZone}).</span>
      </div>

      {activityLogStatus === 'loading' && <p className="text-xs text-slate-500">Loading records…</p>}
      {!a && <p className="text-xs text-rose-700">Choose a start date before the end date (at most one year).</p>}

      {a && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <Card testId="card-sessions" source="measured" label="Sessions" value={String(a.summary.sessions.started)}
              detail={`${a.summary.sessions.completed} completed${a.summary.sessions.excludedTechnical ? ` · ${a.summary.sessions.excludedTechnical} with a technical problem (not counted)` : ''}`} />
            <Card testId="card-coverage" source="calculated" label="Days with activity" value={`${a.coverage.daysWithSessions} of ${a.coverage.daysInRange}`}
              detail="Days without sessions are gaps, not zero results." />
            <Card source="calculated" label="Completion rate" value={formatRate(a.summary.completionRate)} detail="Completed ÷ sessions that ended" />
            <Card source="measured" label="Questions shown / answered / skipped"
              value={`${a.summary.items.presented} / ${a.summary.items.responded} / ${a.summary.items.skipped}`}
              detail={`${a.summary.items.notUnderstood} not understood by speech recognition · ${a.summary.items.timedOut} no answer in time · ${a.summary.items.caregiverAssisted} with caregiver help`} />
            <Card source="measured" label="Left early / cut short" value={`${a.sessionsByEnd.leftEarly} / ${a.sessionsByEnd.interrupted}`}
              detail="Cut short = app closed or reloaded (a technical matter)." />
            <Card source="calculated" label="Median session length" value={formatMedianMs(a.sessionDurationMs)}
              detail="Completed sessions, start to end, breaks included." />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-800">Sessions per day <SourceTag source="measured" /></p>
              <button type="button" onClick={() => setShowTable(v => !v)} className="text-xs font-bold text-indigo-700 underline">
                {showTable ? 'Show chart' : 'Show as table'}
              </button>
            </div>
            {showTable ? (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl max-h-72">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-100 font-extrabold">
                    <tr><th className="p-2">Day</th><th className="p-2">Sessions</th><th className="p-2">Completed</th><th className="p-2">Left early</th><th className="p-2">Cut short</th><th className="p-2">Questions</th><th className="p-2">Skipped</th><th className="p-2">Scored</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {a.daily.map(d => (
                      <tr key={d.day}>
                        <td className="p-2 font-bold">{d.day}</td>
                        {d.sessions === 0
                          ? <td className="p-2 text-slate-400" colSpan={7}>No sessions</td>
                          : [d.sessions, d.completed, d.leftEarly, d.interrupted, d.presented, d.skipped, d.eligibleForAccuracy].map((v, i) => <td key={i} className="p-2">{v}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <DailySessionsChart a={a} />}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-800">By activity <SourceTag source="calculated" /></p>
            {a.byActivity.length === 0 ? (
              <p className="text-xs text-slate-500">No sessions in this period.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left text-xs text-slate-700" data-testid="activity-table">
                  <thead className="bg-slate-100 font-extrabold">
                    <tr><th className="p-2">Activity</th><th className="p-2">Sessions</th><th className="p-2">Right first time</th><th className="p-2">Hints used</th><th className="p-2">Median response</th><th className="p-2">Skipped</th><th className="p-2">Caregiver help</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {a.byActivity.map(act => (
                      <tr key={act.activityType}>
                        <td className="p-2 font-bold">{ACTIVITY_LABELS[act.activityType]}</td>
                        <td className="p-2">{act.summary.sessions.started}</td>
                        <td className="p-2">{accuracyCell(act, act.summary.firstAttemptAccuracy)}</td>
                        <td className="p-2">{act.objectiveScoring ? formatRate(act.summary.assistanceRate) : '—'}</td>
                        <td className="p-2">{formatMedianMs(act.summary.medianResponseMs)}</td>
                        <td className="p-2">{act.summary.items.skipped}</td>
                        <td className="p-2">{act.summary.items.caregiverAssisted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {a.byActivity.some(b => b.objectiveScoring) && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-800">Right first time, by day and setting <SourceTag source="calculated" /></p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {a.byActivity.filter(b => b.objectiveScoring).map(act => <TrendChart key={act.activityType} act={act} days={a.days} />)}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-800">
              Response times of right first answers (n={a.responseTimes.used}) <SourceTag source="measured" />
            </p>
            {a.responseTimes.used === 0
              ? <p className="text-xs text-slate-500">No response times recorded in this period.</p>
              : <ResponseTimeChart a={a} />}
            <p className="text-[11px] text-slate-500">
              {a.summary.items.excludedOutlierTimes} over 2 minutes and {a.summary.items.excludedImplausible} accidental taps left out. Break time is never counted.
            </p>
          </div>

          <details className="text-xs text-slate-700 border border-slate-200 rounded-2xl p-3">
            <summary className="font-bold cursor-pointer flex items-center gap-1.5"><BookOpen className="w-4 h-4" /> How each number is calculated</summary>
            <dl className="mt-3 space-y-2">
              {METRIC_DICTIONARY.map(m => (
                <div key={m.key}>
                  <dt className="font-bold">{m.label} <SourceTag source={m.source} /></dt>
                  <dd>{m.formula} <span className="text-slate-500">{m.notes}</span></dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-slate-500">
              These describe activity practice only. There is no combined score, benchmark, stage or decline alert, and a single day's result says little on its own.
            </p>
          </details>

          <div className="border-t border-slate-200 pt-6 space-y-3">
            <div className="flex items-center gap-2">
              <ListTree className="w-5 h-5 text-[var(--primary-color)]" />
              <h3 className="text-base font-extrabold text-slate-900">Evidence Timeline</h3>
            </div>
            <EvidenceTimeline from={from} to={to} activityType={activity || undefined} />
          </div>
        </>
      )}
    </div>
  );
};
