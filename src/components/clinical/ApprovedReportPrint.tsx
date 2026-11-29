import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ExportDocument } from '../../shared/report/workflow';

/**
 * Printable view of one approved report version, rendered outside the app so printing
 * ("Save as PDF") contains only this document. All text is rendered as text (React escapes it).
 */
export const ApprovedReportPrint: React.FC<{ doc: ExportDocument; onClose: () => void }> = ({ doc, onClose }) => {
  useEffect(() => {
    document.body.classList.add('printing-approved-report');
    const done = () => onClose();
    window.addEventListener('afterprint', done);
    const t = setTimeout(() => window.print(), 300);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('printing-approved-report');
    };
  }, [onClose]);

  const fmt = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: doc.time_zone, dateStyle: 'medium', timeStyle: 'short' });

  return createPortal(
    <div className="approved-report-print fixed inset-0 z-[100] overflow-y-auto bg-white text-slate-900" data-testid="approved-report-print">
      <div className="max-w-3xl mx-auto p-8 space-y-6 text-sm">
        <div className="no-print flex justify-end gap-2">
          <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-[var(--primary-color)] text-white font-bold">Print / Save as PDF</button>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 font-bold">Close</button>
        </div>

        <header className="border-b-2 border-slate-800 pb-3 space-y-1">
          <h1 className="text-xl font-black">SNEHA Activity Report — caregiver verified</h1>
          <p>Patient: <strong>{doc.patient_label}</strong> · Period: <strong>{doc.period.from} to {doc.period.to}</strong> ({doc.time_zone})</p>
          <p>Version {doc.version_no} · created {fmt(doc.generated_at)} · approved by the caregiver {fmt(doc.approved_at)}</p>
          <p className="text-xs text-slate-600">Drafted by: {doc.drafted_by} · Report {doc.report_id.slice(0, 8)} · Fingerprint {doc.content_hash.slice(0, 12)}</p>
        </header>

        <section>
          <h2 className="font-black uppercase text-xs tracking-wider mb-1">Data used</h2>
          <table className="w-full text-left border border-slate-300">
            <tbody>
              {[['Activity sessions', doc.coverage.sessions], ['Recorded answers', doc.coverage.attempts], ['Caregiver notes', doc.coverage.observations], ['Daily plans', doc.coverage.plans]].map(([k, v]) => (
                <tr key={k as string} className="border-b border-slate-200"><td className="p-1.5">{k}</td><td className="p-1.5 font-bold">{v}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        {doc.sections.map(s => (
          <section key={s.key}>
            <h2 className="font-black uppercase text-xs tracking-wider mb-1">{s.title}</h2>
            <ul className="space-y-1.5">
              {s.claims.map((c, i) => (
                <li key={i} className="border-l-2 border-slate-300 pl-2" style={{ breakInside: 'avoid' }}>
                  <p>{c.text}</p>
                  <p className="text-[10px] text-slate-500">{c.verification} · {c.kind.replace('_', ' ')}{c.evidence_count ? ` · based on ${c.evidence_count} record${c.evidence_count > 1 ? 's' : ''}` : ''}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section>
          <h2 className="font-black uppercase text-xs tracking-wider mb-1">How this report was made</h2>
          <ul className="list-disc list-inside space-y-1 text-xs">{doc.methodology.map(m => <li key={m}>{m}</li>)}</ul>
        </section>

        <footer className="border-t-2 border-slate-800 pt-3 text-xs font-bold">{doc.disclaimer}</footer>
      </div>
    </div>,
    document.body
  );
};
