import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import { EXCLUSION_REASON_LABELS, EXCLUSION_REASONS, ExclusionReason } from '../../domain/contentExclusion';
import { voiceService } from '../../services/voiceService';

interface ReportContentButtonProps {
  /** e.g. contentRef.object(item.id) */
  contentRef: string;
}

/**
 * Lets the caregiver (or the patient, with help) remove an item that is wrong or upsetting.
 * The item is disabled for this patient immediately; caregivers can review it in Caregiver Setup.
 */
export const ReportContentButton: React.FC<ReportContentButtonProps> = ({ contentRef }) => {
  const { reportContent } = useSneha();
  const [open, setOpen] = useState(false);

  const report = (reason: ExclusionReason) => {
    voiceService.stopSpeaking();
    reportContent(contentRef, reason);
    setOpen(false);
  };

  if (!open) {
    return (
      <div className="text-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Report this content</span>
        </button>
      </div>
    );
  }

  return (
    <div role="group" aria-label="Why should this be removed?" className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-center">
      <p className="text-xs font-bold text-slate-700">Remove this item for this patient? It will not be shown again.</p>
      <div className="flex flex-wrap justify-center gap-2">
        {EXCLUSION_REASONS.map(reason => (
          <button
            key={reason}
            type="button"
            onClick={() => report(reason)}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-rose-50 hover:border-rose-300 text-xs font-bold text-slate-800 cursor-pointer"
          >
            {EXCLUSION_REASON_LABELS[reason]}
          </button>
        ))}
        <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-500 cursor-pointer">
          Cancel
        </button>
      </div>
    </div>
  );
};

/** Shown when every item of an activity has been removed for this patient. */
export const NoContentAvailable: React.FC<{ onFinish: () => void }> = ({ onFinish }) => (
  <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
    <p className="text-base font-bold text-slate-800">All items in this activity have been turned off for this patient.</p>
    <p className="text-sm text-slate-600">A caregiver can turn items back on in Caregiver Setup → Language &amp; Content.</p>
    <button onClick={onFinish} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white text-sm font-bold cursor-pointer">Back</button>
  </div>
);
