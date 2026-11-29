import type { ExportDocument } from '../shared/report/workflow';
import { TICK_LABELS } from '../shared/report/caregiverInput';

/**
 * A real PDF file of a confirmed report, made in the browser. Each block (header, figures, each
 * section …) is drawn by the browser and placed on A4 pages whole, so Hindi, Assamese or Mizo text
 * in names and comments shows correctly. The pages are images: their text cannot be selected.
 * The PDF libraries are loaded only when a PDF is made.
 */

const PAGE_W_MM = 210, PAGE_H_MM = 297, MARGIN_MM = 12;
const BLOCK_PX = 760; // drawing width; scaled to the page width

type El = HTMLElement;
function el(tag: string, style: Partial<CSSStyleDeclaration> = {}, text?: string, children: El[] = []): El {
  const e = document.createElement(tag);
  Object.assign(e.style, style);
  if (text !== undefined) e.textContent = text; // always text, never HTML
  children.forEach(c => e.appendChild(c));
  return e;
}

const H2 = (t: string) => el('div', { fontSize: '11px', fontWeight: '800', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 6px', color: '#0f172a' }, t);
const P = (t: string, style: Partial<CSSStyleDeclaration> = {}) => el('p', { margin: '0 0 4px', ...style }, t);
const rate = (r: { numerator: number; denominator: number; percent: number | null }) =>
  r.denominator === 0 ? '—' : r.percent === null ? `${r.numerator} of ${r.denominator}` : `${r.percent}% (${r.numerator} of ${r.denominator})`;

function table(head: string[], rows: string[][]): El {
  const cell = (t: string, th = false) => el(th ? 'th' : 'td', {
    border: '1px solid #cbd5e1', padding: '4px 6px', textAlign: 'left', fontWeight: th ? '800' : '400', background: th ? '#f1f5f9' : 'transparent'
  }, t);
  return el('table', { borderCollapse: 'collapse', width: '100%', fontSize: '11px' }, undefined, [
    el('thead', {}, undefined, [el('tr', {}, undefined, head.map(h => cell(h, true)))]),
    el('tbody', {}, undefined, rows.map(r => el('tr', {}, undefined, r.map(c => cell(c)))))
  ]);
}

const fmt = (iso: string, tz: string) => new Date(iso).toLocaleString('en-IN', { timeZone: tz, dateStyle: 'medium', timeStyle: 'short' });
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short', timeZone: 'UTC' });

/** The report as separate blocks, in reading order. */
export function reportBlocks(doc: ExportDocument): El[] {
  const blocks: El[] = [];
  blocks.push(el('div', { borderBottom: '2px solid #0f172a', paddingBottom: '8px' }, undefined, [
    el('div', { fontSize: '20px', fontWeight: '900', marginBottom: '4px' }, 'SNEHA Activity Report'),
    P(`Patient: ${doc.patient_label} · Period: ${doc.period.from} to ${doc.period.to} (${doc.time_zone})`),
    P(`Confirmed by the caregiver ${fmt(doc.approved_at, doc.time_zone)} · Version ${doc.version_no} · Wording: ${doc.drafted_by}`, { fontSize: '11px', color: '#475569' }),
    P(`Report ${doc.report_id.slice(0, 8)} · Fingerprint ${doc.content_hash.slice(0, 12)}`, { fontSize: '10px', color: '#64748b' })
  ]));

  const f = doc.figures;
  if (f) {
    const card = (label: string, value: string) => el('div', { border: '1px solid #cbd5e1', borderRadius: '8px', padding: '6px 8px' }, undefined, [
      el('div', { fontSize: '10px', color: '#475569', fontWeight: '700' }, label), el('div', { fontSize: '15px', fontWeight: '900' }, value)
    ]);
    blocks.push(el('div', {}, undefined, [
      H2('Key figures'),
      el('div', { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }, undefined, [
        card('Days practised', `${f.daysPractised} of ${f.daysInPeriod}`),
        card('Sessions completed', `${f.sessions.completed} of ${f.sessions.started}`),
        card('Minutes practised', String(f.minutes)),
        card('Questions answered', `${f.questions.answered} of ${f.questions.presented}`),
        card('Right first time (scored games)', rate(f.rightFirstTime)),
        card('Median response', f.medianResponseSeconds === null ? 'Too few answers' : `${f.medianResponseSeconds} s`)
      ]),
      P('A % is shown from 5 scored answers. Skipped, not understood and no answer are never counted as wrong.', { fontSize: '10px', color: '#64748b', marginTop: '4px' })
    ]));
    if (f.daily.length) {
      blocks.push(el('div', {}, undefined, [
        H2('Day by day'),
        table(['Date', 'Sessions', 'Answered', 'Right first time'],
          f.daily.map(d => [day(d.date), String(d.sessions), `${d.answered} of ${d.presented}`, rate(d.rightFirstTime)])),
        P('Only days with practice are listed.', { fontSize: '10px', color: '#64748b', marginTop: '4px' })
      ]));
    }
  }

  const ci = doc.caregiver_input;
  if (ci) {
    blocks.push(el('div', {}, undefined, [
      H2("Caregiver's check"),
      P(ci.numbers === 'match' ? 'The results match what the caregiver sees at home.' : 'The caregiver said some results do not match what they see at home (see below).'),
      P(ci.ticks.length ? `During this period: ${ci.ticks.map(t => TICK_LABELS[t].toLowerCase()).join('; ')}.` : 'Nothing was ticked for this period.')
    ]));
  }

  for (const s of doc.sections) {
    blocks.push(el('div', {}, undefined, [
      H2(s.title),
      ...s.claims.map(c => el('div', { borderLeft: '2px solid #cbd5e1', paddingLeft: '8px', marginBottom: '6px' }, undefined, [
        P(c.text, { fontSize: '12px' }),
        P(`${c.verification}${c.evidence_count ? ` · based on ${c.evidence_count} record${c.evidence_count > 1 ? 's' : ''}` : ''}`, { fontSize: '9px', color: '#64748b' })
      ]))
    ]));
  }
  blocks.push(el('div', {}, undefined, [H2('How this report was made'), ...doc.methodology.map(m => P(`• ${m}`, { fontSize: '10px' }))]));
  blocks.push(el('div', { borderTop: '2px solid #0f172a', paddingTop: '6px', fontSize: '10px', fontWeight: '700' }, doc.disclaimer));
  return blocks;
}

export const pdfFileName = (doc: ExportDocument) =>
  `SNEHA-report-${doc.patient_label.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'patient'}-${doc.period.from}-to-${doc.period.to}.pdf`;

/** Builds the PDF and starts the download. */
export async function downloadReportPdf(doc: ExportDocument): Promise<void> {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')]);
  const host = el('div', {
    position: 'fixed', left: '-10000px', top: '0', width: `${BLOCK_PX}px`, background: '#ffffff', color: '#0f172a',
    fontFamily: "'Plus Jakarta Sans', 'Noto Sans', system-ui, sans-serif", fontSize: '12px', lineHeight: '1.45'
  });
  document.body.appendChild(host);
  try {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const usableW = PAGE_W_MM - 2 * MARGIN_MM, usableH = PAGE_H_MM - 2 * MARGIN_MM - 6;
    let y = MARGIN_MM, page = 1;
    const footer = () => {
      pdf.setFontSize(8);
      pdf.setTextColor(100);
      pdf.text(`SNEHA activity report · page ${page}`, PAGE_W_MM / 2, PAGE_H_MM - 6, { align: 'center' });
    };
    for (const block of reportBlocks(doc)) {
      const wrap = el('div', { padding: '0 0 10px' }, undefined, [block]);
      host.replaceChildren(wrap);
      const canvas = await html2canvas(wrap, { scale: 2, backgroundColor: '#ffffff', logging: false });
      const hMm = (canvas.height / canvas.width) * usableW;
      if (hMm <= usableH) {
        if (y + hMm > MARGIN_MM + usableH) { footer(); pdf.addPage(); page++; y = MARGIN_MM; }
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_MM, y, usableW, hMm);
        y += hMm;
        continue;
      }
      // A block taller than a page: split it across pages
      const pxPerPage = Math.floor((usableH / usableW) * canvas.width);
      for (let top = 0; top < canvas.height; top += pxPerPage) {
        if (y > MARGIN_MM) { footer(); pdf.addPage(); page++; y = MARGIN_MM; }
        const part = document.createElement('canvas');
        part.width = canvas.width;
        part.height = Math.min(pxPerPage, canvas.height - top);
        part.getContext('2d')!.drawImage(canvas, 0, -top);
        const partMm = (part.height / part.width) * usableW;
        pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_MM, y, usableW, partMm);
        y += partMm;
      }
    }
    footer();
    pdf.setProperties({ title: `SNEHA activity report ${doc.period.from} to ${doc.period.to}`, creator: 'SNEHA' });
    pdf.save(pdfFileName(doc));
  } finally {
    host.remove();
  }
}
