import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import { buildDayProgress, countAndRate, DayRow, DAYS_PER_WEEK, summarizeDays } from '../../domain/dayProgress';
import { ACTIVITY_LABELS, formatMedianMs } from '../../domain/metricFormat';
import { DEFAULT_PATIENT_TIME_ZONE, localDayKey, MetricsSummary, MetricValue } from '../../domain/metrics';

const INK = '#4f46e5'; // right first time (the dashboard's indigo)
const OTHER = '#d97706'; // other answers (amber; checked for colour-blind separation)
const NEUTRAL = '#94a3b8'; // no answer: skipped, not understood, no answer in time
const GRID = '#e2e8f0';
const MUTED = '#64748b';

const dateLabel = (day: string, withWeekday = false) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(withWeekday ? { weekday: 'short' } : {}), timeZone: 'UTC' });

const rft = (m: MetricValue) => {
  const { counts, percent } = countAndRate(m);
  return percent === null ? counts : `${percent}% (${counts})`;
};
const noAnswer = (s: MetricsSummary) => s.items.skipped + s.items.notUnderstood + s.items.timedOut + s.items.abandoned;
const firstRight = (s: MetricsSummary) => s.firstAttemptAccuracy.numerator;

/** Right first time per day: a point only from 5 scored answers; smaller days are hollow and unlabelled by %. */
const RightFirstTimeChart: React.FC<{ week: DayRow[]; slots: number }> = ({ week, slots }) => {
  const w = 640, h = 170, pad = { l: 36, r: 12, t: 14, b: 34 };
  const slot = (w - pad.l - pad.r) / slots;
  const x = (i: number) => pad.l + slot * (i + 0.5);
  const y = (v: number) => pad.t + (h - pad.t - pad.b) * (1 - v);
  const points = week.map((d, i) => ({ d, i, m: d.summary.firstAttemptAccuracy }));
  const calculated = points.filter(p => p.m.status === 'calculated');
  // The line joins neighbouring calculated days only, and never across a setting change
  const segments: typeof calculated[] = [];
  for (const p of calculated) {
    const last = segments[segments.length - 1];
    const prev = last?.[last.length - 1];
    if (prev && p.i === prev.i + 1 && p.d.settingChanges.length === 0) last.push(p);
    else segments.push([p]);
  }
  const summary = points.map(p => `Day ${p.d.dayNo}: ${!p.d.practised ? 'no practice' : rft(p.m)}`).join('; ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto min-w-[520px]" role="img" aria-label={`Right first time each day. ${summary}`}>
      {[0, 0.5, 1].map(v => (
        <g key={v}>
          <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} />
          <text x={pad.l - 6} y={y(v) + 3} fontSize="10" textAnchor="end" fill={MUTED}>{v * 100}%</text>
        </g>
      ))}
      {points.filter(p => p.d.settingChanges.length > 0).map(p => (
        <g key={`c${p.i}`}>
          <line x1={x(p.i) - slot / 2} x2={x(p.i) - slot / 2} y1={pad.t} y2={h - pad.b} stroke={MUTED} strokeDasharray="3 3" />
          <title>{`Day ${p.d.dayNo}: ${p.d.settingChanges.map(c => `${ACTIVITY_LABELS[c.activityType]} ${c.changed.join(', ')} changed`).join('; ')}. Results before and after are not directly comparable.`}</title>
        </g>
      ))}
      {segments.filter(s => s.length > 1).map(s => (
        <polyline key={`s${s[0].i}`} fill="none" stroke={INK} strokeWidth={2} points={s.map(p => `${x(p.i)},${y(p.m.value as number)}`).join(' ')} />
      ))}
      {points.map(p => {
        const tip = `Day ${p.d.dayNo} · ${dateLabel(p.d.date, true)}: ${!p.d.practised ? 'no practice' : p.m.denominator === 0 ? 'no scored answers' : `right first time ${rft(p.m)}`}`;
        return (
          <g key={p.i}>
            <rect x={x(p.i) - slot / 2} y={pad.t} width={slot} height={h - pad.t - pad.b} fill="transparent"><title>{tip}</title></rect>
            {p.m.status === 'calculated' && (
              <>
                <circle cx={x(p.i)} cy={y(p.m.value as number)} r={5} fill={INK} stroke="#fff" strokeWidth={2} pointerEvents="none" />
                <text x={x(p.i)} y={y(p.m.value as number) - 9} fontSize="10" fontWeight="700" textAnchor="middle" fill="#1e293b">{Math.round((p.m.value as number) * 100)}%</text>
              </>
            )}
            {p.m.status === 'insufficient_data' && (
              <>
                <circle cx={x(p.i)} cy={y(p.m.numerator / p.m.denominator)} r={4.5} fill="#fff" stroke={INK} strokeWidth={2} strokeDasharray="2 2" pointerEvents="none" />
                <text x={x(p.i)} y={y(p.m.numerator / p.m.denominator) - 9} fontSize="9" textAnchor="middle" fill={MUTED}>{p.m.numerator} of {p.m.denominator}</text>
              </>
            )}
            <text x={x(p.i)} y={h - 18} fontSize="10" fontWeight="700" textAnchor="middle" fill={p.d.practised ? '#1e293b' : MUTED}>Day {p.d.dayNo}</text>
            <text x={x(p.i)} y={h - 6} fontSize="9" textAnchor="middle" fill={MUTED}>{p.d.practised ? dateLabel(p.d.date) : 'no practice'}</text>
          </g>
        );
      })}
    </svg>
  );
};

/** Questions per day, split into right first time / other answers / no answer. */
const PracticeChart: React.FC<{ week: DayRow[]; slots: number }> = ({ week, slots }) => {
  const w = 640, h = 150, pad = { l: 36, r: 12, t: 12, b: 34 };
  const slot = (w - pad.l - pad.r) / slots;
  const bar = Math.min(40, slot * 0.55);
  const parts = (d: DayRow) => {
    const right = firstRight(d.summary);
    return [
      { label: 'Right first time', value: right, color: INK },
      { label: 'Other answers', value: d.summary.items.responded - right, color: OTHER },
      { label: 'No answer', value: noAnswer(d.summary), color: NEUTRAL }
    ];
  };
  const max = Math.max(1, ...week.map(d => d.summary.items.presented));
  const scale = (v: number) => (h - pad.t - pad.b) * (v / max);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto min-w-[520px]" role="img"
      aria-label={`Questions each day. ${week.map(d => `Day ${d.dayNo}: ${d.summary.items.presented} questions, ${d.summary.items.responded} answered`).join('; ')}`}>
      {[0, max].map(v => (
        <g key={v}>
          <line x1={pad.l} x2={w - pad.r} y1={h - pad.b - scale(v)} y2={h - pad.b - scale(v)} stroke={GRID} />
          <text x={pad.l - 6} y={h - pad.b - scale(v) + 3} fontSize="10" textAnchor="end" fill={MUTED}>{v}</text>
        </g>
      ))}
      {week.map((d, i) => {
        const cx = pad.l + slot * (i + 0.5);
        let top = h - pad.b;
        const visible = parts(d).filter(p => p.value > 0);
        const tip = !d.practised
          ? `Day ${d.dayNo}: no practice`
          : `Day ${d.dayNo} · ${dateLabel(d.date, true)}: ${d.summary.sessions.started} session${d.summary.sessions.started === 1 ? '' : 's'}, ${d.minutesPractised} min · ${d.summary.items.presented} questions: ${parts(d).map(p => `${p.label.toLowerCase()} ${p.value}`).join(', ')}`;
        return (
          <g key={d.date}>
            <rect x={cx - slot / 2} y={pad.t} width={slot} height={h - pad.t - pad.b} fill="transparent"><title>{tip}</title></rect>
            {visible.map((p, k) => {
              const hgt = scale(p.value);
              top -= hgt;
              const isTop = k === visible.length - 1;
              // 2px surface gap between segments; the top segment gets rounded data-end
              const r = isTop ? Math.min(4, hgt / 2, bar / 2) : 0;
              const bottom = top + hgt - (k > 0 ? 2 : 0);
              return (
                <path key={p.label} pointerEvents="none" fill={p.color}
                  d={`M${cx - bar / 2},${bottom} V${top + r} q0,-${r} ${r},-${r} h${bar - 2 * r} q${r},0 ${r},${r} V${bottom} Z`} />
              );
            })}
            {d.practised && <text x={cx} y={top - 4} fontSize="10" fontWeight="700" textAnchor="middle" fill="#1e293b">{d.summary.items.presented}</text>}
            <text x={cx} y={h - 18} fontSize="10" fontWeight="700" textAnchor="middle" fill={d.practised ? '#1e293b' : MUTED}>Day {d.dayNo}</text>
            <text x={cx} y={h - 6} fontSize="9" textAnchor="middle" fill={MUTED}>{d.practised ? dateLabel(d.date) : 'no practice'}</text>
          </g>
        );
      })}
    </svg>
  );
};

const Legend: React.FC = () => (
  <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
    {[[INK, 'Right first time'], [OTHER, 'Other answers (not right first time, open answers, caregiver help)'], [NEUTRAL, 'No answer (skipped, not understood, no answer in time)']].map(([c, l]) => (
      <span key={l} className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm inline-block" style={{ background: c }} />{l}</span>
    ))}
  </div>
);

const Stat: React.FC<{ label: string; value: string; detail?: string }> = ({ label, value, detail }) => (
  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
    <p className="text-[11px] font-bold text-slate-600">{label}</p>
    <p className="text-lg font-black text-slate-900">{value}</p>
    {detail && <p className="text-[11px] text-slate-500">{detail}</p>}
  </div>
);

const hintsCell = (s: MetricsSummary) => (s.assistanceRate.denominator === 0 ? '—' : `${s.assistanceRate.numerator} of ${s.assistanceRate.denominator}`);
const medianCell = (s: MetricsSummary) => (s.medianResponseMs.status === 'calculated' ? formatMedianMs(s.medianResponseMs).split(' (')[0] : s.medianResponseMs.denominator ? `few (${s.medianResponseMs.denominator})` : '—');

/** Day 1 … Day N of practice, a week at a time, with the overall picture. Every number is from recorded data. */
export const DayByDayProgress: React.FC = () => {
  const { profile, activityLog, activityLogStatus } = useSneha();
  const timeZone = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
  const today = localDayKey(new Date().toISOString(), timeZone);
  const progress = useMemo(() => buildDayProgress(activityLog, { patientId: profile.id, timeZone, today }), [activityLog, profile.id, timeZone, today]);
  const [weekIndex, setWeekIndex] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  if (activityLogStatus === 'loading') return null;
  const heading = (
    <div className="flex items-center gap-2">
      <CalendarDays className="w-5 h-5 text-[var(--primary-color)]" />
      <h3 className="text-base font-extrabold text-slate-900">Day-by-day progress</h3>
    </div>
  );
  if (!progress) {
    return (
      <div className="space-y-2" data-testid="day-progress">
        {heading}
        <p className="text-xs text-slate-500">Day 1 starts with the first activity session.</p>
      </div>
    );
  }

  // Opens on the latest week with practice, so a new, still-empty week is not the first view
  const latestPractised = progress.weeks.reduce((last, w, i) => (w.some(d => d.practised) ? i : last), 0);
  const current = Math.min(weekIndex ?? latestPractised, progress.weeks.length - 1);
  const week = progress.weeks[current];
  const weekTotal = summarizeDays(activityLog, { patientId: profile.id, timeZone }, week)!;
  const weekMinutes = week.reduce((n, d) => n + d.minutesPractised, 0);
  const all = progress.overall;
  const daysSoFar = progress.days.length;
  const practisedDays = progress.days.filter(d => d.practised).length;
  const navBtn = 'p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-100';
  const cell = 'p-2 whitespace-nowrap';

  return (
    <div className="space-y-5" data-testid="day-progress">
      {heading}

      <div>
        <p className="text-xs font-bold text-slate-800 mb-2">Overall · Day 1 ({dateLabel(progress.startDay)}) to today (Day {daysSoFar})</p>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2" data-testid="day-progress-overall">
          <Stat label="Days practised" value={`${practisedDays} of ${daysSoFar}`} detail={`${progress.overallMinutes} min in total`} />
          <Stat label="Sessions completed" value={`${all.sessions.completed} of ${all.sessions.started}`} />
          <Stat label="Questions answered" value={`${all.items.responded} of ${all.items.presented}`} detail={`${noAnswer(all)} without an answer`} />
          <Stat label="Right first time" value={rft(all.firstAttemptAccuracy)} detail="Scored games only" />
          <Stat label="Hints used" value={hintsCell(all)} detail="Scored questions with a hint" />
          <Stat label="Median response" value={medianCell(all)} detail="Right first answers" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={navBtn} disabled={current === 0} onClick={() => setWeekIndex(current - 1)} aria-label="Previous week"><ChevronLeft className="w-4 h-4" /></button>
        <p className="text-sm font-extrabold text-slate-900" data-testid="day-progress-week">
          Week {current + 1} · {week.length === 1 ? `Day ${week[0].dayNo} · ${dateLabel(week[0].date)}` : `Day ${week[0].dayNo}–${week[week.length - 1].dayNo} · ${dateLabel(week[0].date)} – ${dateLabel(week[week.length - 1].date)}`}
        </p>
        <button type="button" className={navBtn} disabled={current === progress.weeks.length - 1} onClick={() => setWeekIndex(current + 1)} aria-label="Next week"><ChevronRight className="w-4 h-4" /></button>
        <span className="text-[11px] text-slate-500">Dates in the patient's time zone ({timeZone}).</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-3 rounded-2xl border border-slate-200 bg-white space-y-1">
          <p className="text-xs font-bold text-slate-800">Right first time each day</p>
          <div className="overflow-x-auto"><RightFirstTimeChart week={week} slots={DAYS_PER_WEEK} /></div>
          <p className="text-[11px] text-slate-500">
            Filled dot = % from 5 or more scored answers. Hollow dot = fewer answers ("3 of 4"), too few for a %. No dot = no scored games that day.
            {week.some(d => d.settingChanges.length) ? ' Dashed line = a level, language or version changed.' : ''}
          </p>
        </div>
        <div className="p-3 rounded-2xl border border-slate-200 bg-white space-y-1">
          <p className="text-xs font-bold text-slate-800">Practice each day (questions)</p>
          <div className="overflow-x-auto"><PracticeChart week={week} slots={DAYS_PER_WEEK} /></div>
          <Legend />
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-2xl">
        <table className="w-full text-left text-xs text-slate-700" data-testid="day-progress-table">
          <thead className="bg-slate-100 font-extrabold">
            <tr>
              <th className={cell}>Day</th><th className={cell}>Date</th><th className={cell}>Activities (level)</th><th className={cell}>Sessions done</th>
              <th className={cell}>Minutes</th><th className={cell}>Answered</th><th className={cell}>Right first time</th><th className={cell}>Hints</th>
              <th className={cell}>Median time</th><th className={cell}>No answer</th><th className={cell}><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {week.map(d => (
              <React.Fragment key={d.date}>
                {!d.practised ? (
                  <tr className="text-slate-400">
                    <td className={`${cell} font-bold`}>Day {d.dayNo}</td><td className={cell}>{dateLabel(d.date, true)}</td>
                    <td className={cell} colSpan={9}>No practice</td>
                  </tr>
                ) : (
                  <tr className="hover:bg-slate-50 cursor-pointer" onClick={() => setOpen(open === d.date ? null : d.date)}>
                    <td className={`${cell} font-bold`}>Day {d.dayNo}</td>
                    <td className={cell}>{dateLabel(d.date, true)}</td>
                    <td className="p-2 min-w-[12rem]">
                      {d.activities.map(a => `${ACTIVITY_LABELS[a.activityType]} (${a.levels.join(', ')})`).join(' · ')}
                      {d.settingChanges.length > 0 && <span className="ml-1 text-[10px] font-bold text-amber-700">level/setting changed</span>}
                    </td>
                    <td className={cell}>{d.summary.sessions.completed} of {d.summary.sessions.started}</td>
                    <td className={cell}>{d.minutesPractised}</td>
                    <td className={cell}>{d.summary.items.responded} of {d.summary.items.presented}</td>
                    <td className={`${cell} font-bold`}>{rft(d.summary.firstAttemptAccuracy)}</td>
                    <td className={cell}>{hintsCell(d.summary)}</td>
                    <td className={cell}>{medianCell(d.summary)}</td>
                    <td className={cell}>{noAnswer(d.summary)}</td>
                    <td className={cell}>
                      <button type="button" aria-expanded={open === d.date} aria-label={`Day ${d.dayNo} by activity`} className="text-indigo-700"
                        onClick={e => { e.stopPropagation(); setOpen(open === d.date ? null : d.date); }}>
                        {open === d.date ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>
                )}
                {open === d.date && d.activities.map(a => (
                  <tr key={a.activityType} className="bg-indigo-50/40 text-[11px]" data-testid="day-progress-activity">
                    <td className={cell} />
                    <td className={cell} />
                    <td className="p-2">{ACTIVITY_LABELS[a.activityType]} · level {a.levels.join(', ')} · {a.languages.join(', ')}</td>
                    <td className={cell}>{a.summary.sessions.completed} of {a.summary.sessions.started}</td>
                    <td className={cell} />
                    <td className={cell}>{a.summary.items.responded} of {a.summary.items.presented}</td>
                    <td className={cell}>{a.objectiveScoring ? rft(a.summary.firstAttemptAccuracy) : 'Not scored (open answers)'}</td>
                    <td className={cell}>{a.objectiveScoring ? hintsCell(a.summary) : '—'}</td>
                    <td className={cell}>{medianCell(a.summary)}</td>
                    <td className={cell}>{noAnswer(a.summary)}</td>
                    <td className={cell} />
                  </tr>
                ))}
              </React.Fragment>
            ))}
            <tr className="bg-slate-50 font-bold" data-testid="day-progress-week-total">
              <td className={cell} colSpan={3}>Week {current + 1} total</td>
              <td className={cell}>{weekTotal.sessions.completed} of {weekTotal.sessions.started}</td>
              <td className={cell}>{weekMinutes}</td>
              <td className={cell}>{weekTotal.items.responded} of {weekTotal.items.presented}</td>
              <td className={cell}>{rft(weekTotal.firstAttemptAccuracy)}</td>
              <td className={cell}>{hintsCell(weekTotal)}</td>
              <td className={cell}>{medianCell(weekTotal)}</td>
              <td className={cell}>{noAnswer(weekTotal)}</td>
              <td className={cell} />
            </tr>
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-slate-500">
        Right first time counts the scored games only. Conversation answers are not scored; not understood, skipped and no answer are never
        counted as wrong; answers with caregiver help are left out. A % is shown from 5 scored answers. The mix of activities and levels
        differs between days, so compare days with care. This describes practice only; it is not a clinical score.
      </p>
    </div>
  );
};
