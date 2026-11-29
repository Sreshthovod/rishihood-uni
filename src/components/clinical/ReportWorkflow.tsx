import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, FileDown, History, PenLine, Sparkles } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import { reportRepository } from '../../data/repo';
import { createDeviceReport, DeviceReportDeps, finalizeDeviceReport } from '../../services/reportService';
import { getCloudApi, isCloudConfigured } from '../../services/cloud/supabaseClient';
import { currentVersion, exportApproved, ReportError } from '../../shared/report/workflow';
import { ReportAggregate, ReportVersion, SECTION_KEYS, SECTION_TITLES } from '../../shared/report/types';
import { buildReportFigures, ReportFigures, Tick, TICK_LABELS } from '../../shared/report/caregiverInput';
import { ACTIVITY_LABELS } from '../../domain/metricFormat';
import { RecordedActivityType } from '../../domain/activityLog';
import { DEFAULT_PATIENT_TIME_ZONE, localDayKey } from '../../domain/metrics';
import { newId } from '../../utils/id';
import { useOnline } from '../../hooks/useOnline';

function shiftDay(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const rate = (r: { numerator: number; denominator: number; percent: number | null }) =>
  r.denominator === 0 ? '—' : r.percent === null ? `${r.numerator} of ${r.denominator}` : `${r.percent}% (${r.numerator} of ${r.denominator})`;
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short', timeZone: 'UTC' });

const HEALTH: Tick[] = ['unwell', 'poor_sleep', 'medicine_change'];
const ROUTINE: Tick[] = ['routine_change', 'low_mood'];
const HELP: Tick[] = ['more_help'];

/** The key figures: cards and a short table of the days with practice. */
const Figures: React.FC<{ f: ReportFigures }> = ({ f }) => {
  const card = (label: string, value: string, detail?: string) => (
    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
      <p className="text-[11px] font-bold text-slate-600">{label}</p>
      <p className="text-lg font-black text-slate-900">{value}</p>
      {detail && <p className="text-[11px] text-slate-500">{detail}</p>}
    </div>
  );
  return (
    <div className="space-y-3" data-testid="report-figures">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
        {card('Days practised', `${f.daysPractised} of ${f.daysInPeriod}`, `${f.minutes} min in total`)}
        {card('Sessions completed', `${f.sessions.completed} of ${f.sessions.started}`)}
        {card('Questions answered', `${f.questions.answered} of ${f.questions.presented}`, `${f.questions.noAnswer} without an answer`)}
        {card('Right first time', rate(f.rightFirstTime), 'Scored games; % from 5 answers')}
        {card('Hints used', f.hints.denominator ? `${f.hints.numerator} of ${f.hints.denominator}` : '—', 'Scored questions with a hint')}
        {card('Median response', f.medianResponseSeconds === null ? 'Too few answers' : `${f.medianResponseSeconds} s`, 'Right first answers')}
      </div>
      {f.daily.length > 0 && (
        <details className="text-xs border border-slate-200 rounded-2xl">
          <summary className="p-3 font-bold cursor-pointer text-slate-800">Day by day ({f.daily.length} day{f.daily.length === 1 ? '' : 's'} with practice)</summary>
          <div className="overflow-x-auto px-3 pb-3">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="font-extrabold"><tr><th className="p-1.5">Date</th><th className="p-1.5">Sessions</th><th className="p-1.5">Answered</th><th className="p-1.5">Right first time</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {f.daily.map(d => (
                  <tr key={d.date}><td className="p-1.5 font-bold whitespace-nowrap">{dayLabel(d.date)}</td><td className="p-1.5">{d.sessions}</td><td className="p-1.5">{d.answered} of {d.presented}</td><td className="p-1.5">{rate(d.rightFirstTime)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
};

/** The written summary: the version's statements, section by section, as plain text. */
const SummaryText: React.FC<{ v: ReportVersion }> = ({ v }) => (
  <div className="space-y-3" data-testid="report-summary">
    {SECTION_KEYS.map(key => {
      const claims = v.claims.filter(c => c.section === key);
      if (claims.length === 0) return null;
      return (
        <section key={key}>
          <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1">{SECTION_TITLES[key]}</h4>
          <ul className="space-y-1 text-sm text-slate-900 list-disc pl-5">
            {claims.map(c => (
              <li key={c.id}>
                {c.text}
                {c.disputed && <span className="ml-1.5 text-[10px] font-bold uppercase text-rose-700">questioned by caregiver</span>}
              </li>
            ))}
          </ul>
        </section>
      );
    })}
  </div>
);

/** Request → summary → caregiver's quick check → final report → PDF, for reports on this device. */
export const ReportWorkflow: React.FC = () => {
  const { profile, caregiverProfile, activityLog, caregiverObservations, planHistory } = useSneha();
  const timeZone = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
  const today = localDayKey(new Date().toISOString(), timeZone);
  const reviewer = caregiverProfile.id || 'local-caregiver';
  const online = useOnline();
  const canUseModel = isCloudConfigured && isUuid(profile.id);

  const [reports, setReports] = useState<ReportAggregate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [from, setFrom] = useState(shiftDay(today, -29));
  const [to, setTo] = useState(today);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [activities, setActivities] = useState<RecordedActivityType[]>([]);
  const [useModel, setUseModel] = useState(canUseModel);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // The caregiver's quick check
  const [numbers, setNumbers] = useState<'match' | 'wrong' | null>(null);
  const [numbersNote, setNumbersNote] = useState('');
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [comments, setComments] = useState('');
  const [changing, setChanging] = useState(false);

  const deps = useMemo<DeviceReportDeps>(() => ({
    repo: reportRepository,
    requestModelDraft: canUseModel
      ? async (patientId, period, facts) => {
        const api = await getCloudApi();
        if (!api) throw new Error('cloud is not configured');
        return api.modelDraft(patientId, period, facts);
      }
      : null,
    now: () => new Date().toISOString()
  }), [canUseModel]);

  const reload = useCallback(async () => {
    const list = await reportRepository.listReports(profile.id);
    setReports(list);
    return list;
  }, [profile.id]);

  useEffect(() => { reload().catch(() => setMessage('Reports could not be loaded from this device.')); }, [reload]);

  const selected = reports.find(r => r.report.id === selectedId) ?? null;
  const v = selected ? currentVersion(selected) : null;
  const isFinal = Boolean(selected && v?.approval && selected.report.status === 'approved');
  const isQuickFinal = Boolean(isFinal && v?.caregiver_input);

  // The form starts from the last answers (when changing a final report) or empty
  useEffect(() => {
    const ci = v?.caregiver_input;
    setNumbers(ci?.numbers ?? null);
    setNumbersNote(ci?.numbers_note ?? '');
    setTicks(ci?.ticks ?? []);
    setComments(ci?.comments ?? '');
    setChanging(false);
  }, [selectedId, v?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const liveFigures = useMemo(() => (selected ? buildReportFigures(activityLog, selected.snapshot) : null), [selected, activityLog]);
  const figures = isFinal && v?.figures ? v.figures : liveFigures;

  const run = async (work: () => Promise<ReportAggregate>) => {
    setBusy(true);
    setMessage(null);
    try {
      const next = await work();
      await reload();
      setSelectedId(next.report.id);
    } catch (e) {
      setMessage(e instanceof ReportError || e instanceof Error ? e.message : 'Something went wrong.');
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const create = () => run(() => createDeviceReport(deps, {
    reportId: newId(), patientId: profile.id, timeZone, from, to,
    options: { includeObservations: includeNotes, activityTypes: activities }, useModel, createdBy: reviewer,
    log: activityLog,
    notes: caregiverObservations.filter(o => o.patient_id === profile.id)
      .map(o => ({ id: o.observation_id, observed_at: o.observed_at ?? null, category: o.category, effect: o.effect ?? null, note: o.note })),
    plans: planHistory.map(p => ({ id: p.id, date: p.date, plan: p.plan }))
  }));

  const finalize = () => selected && numbers && run(() => finalizeDeviceReport(deps, {
    reportId: selected.report.id, baseUpdatedAt: selected.report.updated_at, useModel, log: activityLog,
    input: {
      numbers, numbers_note: numbers === 'wrong' ? numbersNote.trim() || null : null, ticks,
      comments: comments.trim() || null, given_by: reviewer, given_at: new Date().toISOString()
    }
  }));

  const download = async () => {
    if (!selected || !v) return;
    setBusy(true);
    setMessage(null);
    try {
      const doc = exportApproved(selected, v.id, profile.name.trim() || 'Patient');
      const { downloadReportPdf } = await import('../../services/reportPdf');
      await downloadReportPdf(doc);
    } catch (e) {
      setMessage(e instanceof Error ? `The PDF could not be made: ${e.message}` : 'The PDF could not be made.');
    } finally {
      setBusy(false);
    }
  };

  const toggle = (t: Tick) => setTicks(x => (x.includes(t) ? x.filter(y => y !== t) : [...x, t]));
  const input = 'px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900';
  const tickGroup = (title: string, list: Tick[]) => (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-bold text-slate-800 mb-1">{title}</legend>
      {list.map(t => (
        <label key={t} className="flex items-center gap-2 text-sm text-slate-800">
          <input type="checkbox" checked={ticks.includes(t)} onChange={() => toggle(t)} className="w-4 h-4" data-testid={`tick-${t}`} />
          {TICK_LABELS[t]}
        </label>
      ))}
    </fieldset>
  );
  const showForm = Boolean(selected && v && selected.report.status !== 'failed' && (!isQuickFinal || changing));

  return (
    <div className="no-print bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 shadow-xl space-y-5" data-testid="report-workflow">
      <div>
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2"><ClipboardCheck className="w-5 h-5 text-[var(--primary-color)]" /> Report for the clinician</h2>
        <p className="text-xs text-slate-500 mt-1">
          SNEHA summarises the recorded activities. You check the summary, tick what applied during the period and add any comments;
          SNEHA then makes the final report for you to download. Your confirmation is not a clinical validation.
        </p>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
        <p className="font-bold text-slate-800">New report</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1 font-bold text-slate-600">From <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={input} /></label>
          <label className="flex items-center gap-1 font-bold text-slate-600">To <input type="date" value={to} min={from} max={today} onChange={e => setTo(e.target.value)} className={input} /></label>
          <label className="flex items-center gap-1.5 font-bold text-slate-700"><input type="checkbox" checked={includeNotes} onChange={e => setIncludeNotes(e.target.checked)} /> Include caregiver notes</label>
        </div>
        <label className="flex items-start gap-1.5 text-slate-700">
          <input type="checkbox" checked={useModel} onChange={e => setUseModel(e.target.checked)} className="mt-0.5" />
          <span>
            <span className="font-bold inline-flex items-center gap-1"><Sparkles className="w-3 h-3" /> Word the report with Google Gemini</span>
            <span className="block text-slate-500">
              Gemini sees only coded facts and the items you tick (no names, notes, comments or photos). Every sentence is checked against
              the records. Needs a cloud account; otherwise SNEHA's fixed wording is used.
              {!online && <strong className="block text-amber-800">Offline: SNEHA's fixed wording will be used.</strong>}
            </span>
          </span>
        </label>
        <details>
          <summary className="cursor-pointer font-bold text-slate-600">More options</summary>
          <div className="flex flex-wrap gap-3 mt-2">
            <span className="font-bold text-slate-600">Activities (none ticked = all):</span>
            {(Object.keys(ACTIVITY_LABELS) as RecordedActivityType[]).map(t => (
              <label key={t} className="flex items-center gap-1 text-slate-700">
                <input type="checkbox" checked={activities.includes(t)} onChange={() => setActivities(a => (a.includes(t) ? a.filter(x => x !== t) : [...a, t]))} />
                {ACTIVITY_LABELS[t]}
              </label>
            ))}
          </div>
        </details>
        <button type="button" disabled={busy || from > to} onClick={create}
          className="px-4 py-2 rounded-xl bg-[var(--primary-color)] text-white font-extrabold disabled:opacity-40" data-testid="create-summary">
          {busy ? 'Working…' : 'Create summary'}
        </button>
      </div>

      {message && <p className="text-xs font-bold text-rose-700" role="alert">{message}</p>}

      {reports.length > 0 && (
        <div className="space-y-1 text-xs">
          <p className="font-bold text-slate-800 flex items-center gap-1.5"><History className="w-4 h-4" /> Reports on this device</p>
          <ul className="flex flex-wrap gap-2">
            {reports.map(r => {
              const latest = currentVersion(r);
              const status = r.report.status === 'failed' ? 'Could not be made' : r.report.status === 'approved' && latest?.approval ? 'Final' : 'Waiting for your check';
              return (
                <li key={r.report.id}>
                  <button type="button" onClick={() => setSelectedId(r.report.id)}
                    className={`px-3 py-1.5 rounded-xl border font-bold ${r.report.id === selectedId ? 'bg-[var(--primary-color)] text-white border-[var(--primary-color)]' : 'bg-white border-slate-300 text-slate-700'}`}>
                    {r.report.period.from} → {r.report.period.to} · {status}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {selected && (
        <div className="space-y-5" data-testid="report-detail">
          <div className={`p-3 rounded-2xl border text-xs space-y-1 ${isFinal ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
            <p className="font-black" data-testid="report-status">
              {selected.report.status === 'failed'
                ? 'This report could not be made'
                : isFinal
                  ? `Final report, confirmed by the caregiver on ${new Date(v!.approval!.at).toLocaleDateString('en-IN')}`
                  : 'Summary, waiting for your check'}
              {' · '}{selected.report.period.from} to {selected.report.period.to}
            </p>
            {selected.report.failure && <p>{selected.report.failure}</p>}
            {v && <p>Worded by {v.drafter.kind === 'ai_model' ? `Google Gemini (${v.drafter.model_id})` : v.drafter.kind === 'caregiver_edit' ? 'caregiver edits' : "SNEHA's fixed wording"}{v.drafter.fallback_reason ? ` (${v.drafter.fallback_reason})` : ''}.</p>}
            {v && v.rejected.length > 0 && <p>{v.rejected.length} sentence{v.rejected.length > 1 ? 's were' : ' was'} left out because {v.rejected.length > 1 ? 'they' : 'it'} did not match the records.</p>}
          </div>

          {figures && (
            <div className="space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900">Key figures</h3>
              <Figures f={figures} />
              {!(isFinal && v?.figures) && <p className="text-[11px] text-slate-500">Calculated from the records on this device; frozen into the final report when you create it.</p>}
            </div>
          )}

          {v && (
            <div className="space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900">{isFinal ? 'Report' : 'Summary'}</h3>
              <SummaryText v={v} />
            </div>
          )}

          {showForm && (
            <div className="p-4 rounded-2xl border-2 border-[var(--primary-color)]/20 bg-white space-y-4" data-testid="caregiver-check">
              <h3 className="text-sm font-extrabold text-slate-900">Your check</h3>

              <fieldset className="space-y-1.5">
                <legend className="text-xs font-bold text-slate-800 mb-1">Do these results look right?</legend>
                <label className="flex items-center gap-2 text-sm text-slate-800">
                  <input type="radio" name="numbers" checked={numbers === 'match'} onChange={() => setNumbers('match')} className="w-4 h-4" data-testid="numbers-match" />
                  Yes, they match what I see at home
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-800">
                  <input type="radio" name="numbers" checked={numbers === 'wrong'} onChange={() => setNumbers('wrong')} className="w-4 h-4" data-testid="numbers-wrong" />
                  Something looks wrong
                </label>
                {numbers === 'wrong' && (
                  <textarea value={numbersNote} onChange={e => setNumbersNote(e.target.value)} maxLength={1000} rows={2}
                    aria-label="What looks wrong" placeholder="What looks wrong? (required)"
                    className="w-full p-2 border border-slate-300 rounded-xl text-sm" />
                )}
              </fieldset>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {tickGroup('Health during this period', HEALTH)}
                {tickGroup('Routine and mood', ROUTINE)}
                {tickGroup('Help needed', HELP)}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-800">Your comments for the clinician (optional)</span>
                <textarea value={comments} onChange={e => setComments(e.target.value)} maxLength={2000} rows={3}
                  aria-label="Your comments for the clinician" placeholder="Anything else the clinician should know about this period"
                  className="w-full p-2 border border-slate-300 rounded-xl text-sm" />
                <span className="block text-[11px] text-slate-500">Quoted in the report exactly as you write it. It is never sent to Gemini.</span>
              </label>

              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || !numbers || (numbers === 'wrong' && !numbersNote.trim())} onClick={finalize}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-extrabold inline-flex items-center gap-1.5 disabled:opacity-40"
                  data-testid="create-final">
                  <CheckCircle2 className="w-4 h-4" /> {busy ? 'Making the final report…' : 'Create final report'}
                </button>
                {changing && (
                  <button type="button" onClick={() => setChanging(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold">Cancel</button>
                )}
              </div>
              {!numbers && <p className="text-[11px] text-slate-500">Answer "Do these results look right?" to continue.</p>}
            </div>
          )}

          {isFinal && !changing && (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={download}
                className="px-4 py-2 rounded-xl bg-[var(--primary-color)] text-white text-sm font-extrabold inline-flex items-center gap-1.5 disabled:opacity-40"
                data-testid="download-pdf">
                <FileDown className="w-4 h-4" /> {busy ? 'Making the PDF…' : 'Download PDF'}
              </button>
              <button type="button" disabled={busy} onClick={() => setChanging(true)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold inline-flex items-center gap-1.5">
                <PenLine className="w-4 h-4" /> Change my answers
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
