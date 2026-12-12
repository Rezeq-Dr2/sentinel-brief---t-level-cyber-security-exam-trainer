import { useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Mail,
  ShieldAlert,
  X,
} from 'lucide-react';
import { CasePackDocument, Scenario } from '../game/types';
import { soundFx } from '../game/sound';

interface CaseFileModalProps {
  scenario: Scenario;
  onClose: () => void;
}

function DocIcon({ type }: { type: CasePackDocument['docType'] }) {
  switch (type) {
    case 'brief':
      return <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'email':
      return <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'policy':
      return <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'register':
      return <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />;
  }
}

export function CaseFileModal({ scenario, onClose }: CaseFileModalProps) {
  const docs = scenario.casePack ?? [];
  const [activeDocId, setActiveDocId] = useState<string>(docs[0]?.id ?? '');

  if (docs.length === 0) return null;

  const activeDoc = docs.find((d) => d.id === activeDocId) ?? docs[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${scenario.companyName} Client Evidence Pack`}
      data-testid="case-file-modal"
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#101826] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#142032] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-mono uppercase tracking-wider">
              <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Client Evidence Pack · {docs.length} Documents</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold text-slate-100 truncate">
              {scenario.companyName} — Official Case File
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Cross-reference internal emails, outdated Policy v1.2, and the VLAN register against live logs to spot hidden policy-vs-reality contradictions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            aria-label="Close Client Evidence Pack"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Document Tabs */}
        <div
          className="px-6 py-2.5 border-b border-slate-800 bg-[#0D1522] flex flex-wrap gap-2"
          role="tablist"
          aria-label="Case file documents"
        >
          {docs.map((doc) => {
            const isSelected = doc.id === activeDoc.id;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  soundFx.playClick();
                  setActiveDocId(doc.id);
                }}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                    : 'bg-[#121B28] border-slate-700/80 text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                <DocIcon type={doc.docType} />
                <span>{doc.title}</span>
              </button>
            );
          })}
        </div>

        {/* Active Document Viewer */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-amber-400">
                {activeDoc.badge}
              </div>
              <h3 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                {activeDoc.title}
              </h3>
            </div>
            <span className="text-xs text-slate-400">{activeDoc.subtitle}</span>
          </div>

          <div className="rounded-xl bg-[#0B111A] border border-slate-800 p-5">
            <pre
              className={`whitespace-pre-wrap break-words leading-relaxed text-slate-200 ${
                activeDoc.docType === 'register'
                  ? 'font-mono text-xs'
                  : 'font-sans text-sm'
              }`}
            >
              {activeDoc.content}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-[#0D1522] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            Available throughout Tasks 1a, 1b, 1c, and Written Exam Deliverables — even under Timed Mock conditions.
          </span>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
          >
            Return to Assessment
          </button>
        </div>
      </div>
    </div>
  );
}
