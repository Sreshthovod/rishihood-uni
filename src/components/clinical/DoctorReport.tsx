import React, { useMemo, useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import {
  Printer,
  Activity,
  Info,
  AlertTriangle,
  Award
} from 'lucide-react';
import {
  computeMetrics,
  summarizeByActivity,
  compareFirstAttemptAccuracyToBaseline,
  localDayKey,
  DEFAULT_PATIENT_TIME_ZONE,
  METRIC_RULES
} from '../../domain/metrics';
import { ACTIVITY_LABELS, formatMedianMs, formatPercentagePoints, formatRate } from '../../domain/metricFormat';
import { ReportWorkflow } from './ReportWorkflow';

type Period = '7' | '30' | 'all';

function daysAgoKey(days: number, timeZone: string): string {
  return localDayKey(new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(), timeZone);
}

export const DoctorReport: React.FC = () => {
  const {
    profile,
    activityLog,
    caregiverObservations,
    isDemoPatient,
    activityLogStatus
  } = useSneha();

  const [period, setPeriod] = useState<Period>('30');

  const TZ = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
  const today = localDayKey(new Date().toISOString(), TZ);
  const from = period === 'all' ? undefined : daysAgoKey(Number(period) - 1, TZ);
  const query = { patientId: profile.id, timeZone: TZ, from, to: today };

  const overall = useMemo(() => computeMetrics(activityLog, query), [activityLog, profile.id, from, today, TZ]);
  const byActivity = useMemo(() => summarizeByActivity(activityLog, query), [activityLog, profile.id, from, today, TZ]);

  const baselineFor = (activityType: (typeof byActivity)[number]['activityType']) => {
    // Compare at the most recently used level (difficulty is recorded per item)
    const sessionIds = new Set(activityLog.sessions
      .filter(s => s.patient_id === profile.id && s.activity_type === activityType)
      .map(s => s.id));
    const latest = activityLog.attempts
      .filter(a => sessionIds.has(a.session_id))
      .sort((a, b) => b.responded_at.localeCompare(a.responded_at))[0];
    if (!latest) return null;
    return {
      difficulty: latest.difficulty,
      result: compareFirstAttemptAccuracyToBaseline(activityLog, {
        patientId: profile.id,
        activityType,
        difficulty: latest.difficulty,
        timeZone: TZ,
        asOf: today
      })
    };
  };

  const reportDate = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const hasPatient = profile.name.trim().length > 0;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8 animate-in fade-in text-slate-900">

      {/* ──────────────────────────────────────────
          TOP BAR & PRINT BUTTON (HIDDEN IN PRINT)
         ────────────────────────────────────────── */}
      <div className="no-print bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Activity Summary Report
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-xs font-extrabold">
              Caregiver &amp; Clinician Review
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Descriptive summary of recorded SNEHA activities. Not a diagnostic or clinical assessment.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <label className="sr-only" htmlFor="report-period">Report period</label>
          <select
            id="report-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            className="px-3 py-3 rounded-2xl border border-slate-300 bg-white text-sm font-bold text-slate-800"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="all">All recorded</option>
          </select>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[var(--primary-color)] hover:bg-[var(--primary-hover)] text-white font-extrabold text-sm shadow-md transition active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {hasPatient && <ReportWorkflow />}

      {/* ──────────────────────────────────────────
          PRINTABLE DOCUMENT
         ────────────────────────────────────────── */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-8 sm:p-12 shadow-2xl space-y-8 print:border-none print:shadow-none print:p-0">

        {isDemoPatient && (
          <div className="p-4 rounded-2xl bg-amber-100 border-2 border-amber-400 text-amber-950 text-sm font-extrabold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>SYNTHETIC DEMO PATIENT: every person and number in this report is fictional demonstration data.</span>
          </div>
        )}

        {/* Document Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-slate-900 pb-6 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-3xl font-black tracking-tight text-[var(--primary-color)]">SNEHA</span>
              <span className="text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md border border-slate-300">
                Activity Summary
              </span>
            </div>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mt-1">
              Descriptive record of cognitive-stimulation activities
            </p>
          </div>

          <div className="text-left sm:text-right text-xs text-slate-500 space-y-0.5 font-medium">
            <p><strong className="text-slate-800">Report Date:</strong> {reportDate}</p>
            <p><strong className="text-slate-800">Period:</strong> {from ? `${from} to ${today}` : `All records to ${today}`}</p>
            <p><strong className="text-slate-800">Time Zone:</strong> {TZ}</p>
          </div>
        </div>

        {!hasPatient ? (
          <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center text-sm text-slate-600 font-medium">
            No patient has been set up yet. Add the patient's details in Caregiver Setup to start recording activities.
          </div>
        ) : (
          <>
            {/* Patient Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-slate-50 border border-slate-200">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Patient Name</p>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">{profile.name}</p>
                {profile.honorific && (
                  <p className="text-xs text-slate-500">({profile.honorific})</p>
                )}
              </div>

              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Age / Gender</p>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">
                  {profile.age > 0 ? `${profile.age} Years` : 'Not recorded'} • {profile.gender || 'Not recorded'}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Activity Language</p>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">{profile.primaryLanguage.toUpperCase()}</p>
              </div>

              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Sessions in Period</p>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">{overall.sessions.started}</p>
              </div>
            </div>

            {activityLogStatus === 'loading' ? (
              <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center text-sm text-slate-600 font-medium">
                Loading activity records…
              </div>
            ) : activityLogStatus === 'error' ? (
              <div role="alert" className="p-8 rounded-2xl bg-rose-50 border border-rose-200 text-center text-sm text-rose-800 font-medium">
                Activity records could not be loaded on this device, so no figures are shown.
              </div>
            ) : overall.sessions.started === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center text-sm text-slate-600 font-medium">
                No activity sessions have been recorded for this patient in this period.
              </div>
            ) : (
              <>
                {/* Measured counts */}
                <div className="space-y-3">
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[var(--primary-color)]" />
                    <span>Recorded Activity (Measured)</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                    {[
                      ['Sessions started', overall.sessions.started],
                      ['Sessions completed', overall.sessions.completed],
                      ['Items presented', overall.items.presented],
                      ['Items answered', overall.items.responded],
                      ['Items skipped', overall.items.skipped],
                      ['Items timed out', overall.items.timedOut],
                      ['Left unanswered on exit', overall.items.abandoned],
                      ['Sessions interrupted (app closed or reloaded)', overall.sessions.open],
                      ['Sessions with technical errors (excluded)', overall.sessions.excludedTechnical]
                    ].map(([label, value]) => (
                      <div key={label as string} className="p-3 rounded-xl border border-slate-200 bg-white">
                        <p className="text-[11px] font-bold text-slate-500">{label}</p>
                        <p className="text-xl font-black text-slate-900">{value}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Calculated, per activity */}
                <div className="space-y-3">
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                    <Award className="w-4 h-4 text-[var(--primary-color)]" />
                    <span>By Activity (Calculated)</span>
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
                      <thead className="bg-slate-100 text-slate-700 uppercase font-extrabold border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-3">Activity</th>
                          <th className="py-3 px-3">Sessions</th>
                          <th className="py-3 px-3">Completion</th>
                          <th className="py-3 px-3">Correct on 1st try</th>
                          <th className="py-3 px-3">Correct eventually</th>
                          <th className="py-3 px-3">Needed a hint</th>
                          <th className="py-3 px-3">Median response</th>
                          <th className="py-3 px-3">Change vs. own baseline</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                        {byActivity.map(({ activityType, summary }) => {
                          const baseline = baselineFor(activityType);
                          return (
                            <tr key={activityType}>
                              <td className="py-3 px-3 font-bold text-slate-900">{ACTIVITY_LABELS[activityType]}</td>
                              <td className="py-3 px-3">{summary.sessions.started}</td>
                              <td className="py-3 px-3">{formatRate(summary.completionRate)}</td>
                              <td className="py-3 px-3">{formatRate(summary.firstAttemptAccuracy)}</td>
                              <td className="py-3 px-3">{formatRate(summary.eventualAccuracy)}</td>
                              <td className="py-3 px-3">{formatRate(summary.assistanceRate)}</td>
                              <td className="py-3 px-3">{formatMedianMs(summary.medianResponseMs)}</td>
                              <td className="py-3 px-3">
                                {baseline && baseline.result.status === 'calculated' && baseline.result.deltaPercentagePoints !== null
                                  ? `${formatPercentagePoints(baseline.result.deltaPercentagePoints)} (Level ${baseline.difficulty}, 1st try)`
                                  : <span className="text-slate-500" title={baseline?.result.reason ?? undefined}>Not enough history</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* Caregiver Observation Log (measured caregiver input) */}
            {caregiverObservations.length > 0 && (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Caregiver Observations (as entered, not verified by SNEHA)
                </span>
                <div className="space-y-2">
                  {caregiverObservations.map((obs) => (
                    <div key={obs.observation_id} className="p-3 rounded-xl bg-white border border-slate-200 text-xs flex items-center justify-between gap-4">
                      <p className="text-slate-800 font-medium">"{obs.note}"</p>
                      <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap">
                        {obs.timestamp} • {obs.category}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* How to read this report */}
        <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-600">
          <h3 className="font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <Info className="w-4 h-4" />
            <span>How to read this report</span>
          </h3>
          <p><strong>Measured</strong> values are counts of recorded sessions, answers and caregiver notes.</p>
          <p>
            <strong>Calculated</strong> values are simple proportions and medians of those records. A value is shown only when at least {METRIC_RULES.MIN_ITEMS_FOR_RATE} answered items
            (or {METRIC_RULES.MIN_SESSIONS_FOR_RATE} finished sessions for completion) are available; otherwise the report says so. Baseline changes compare the first {METRIC_RULES.BASELINE_WINDOW_DAYS} days
            with data against the last {METRIC_RULES.BASELINE_WINDOW_DAYS} days, for the same activity and difficulty only.
          </p>
          <p>SNEHA does not produce a cognitive score, a risk rating or a diagnosis. Activity performance can change with fatigue, mood, illness, hearing, eyesight or technical problems.</p>
        </div>

        {/* Footer */}
        <div className="pt-6 border-t border-slate-300 text-xs text-slate-500">
          <p className="font-bold text-slate-800">Generated by SNEHA from recorded activity data on {reportDate}.</p>
          <p>For review together with a clinical assessment by a qualified professional. Not a medical diagnosis.</p>
        </div>

      </div>

    </div>
  );
};
