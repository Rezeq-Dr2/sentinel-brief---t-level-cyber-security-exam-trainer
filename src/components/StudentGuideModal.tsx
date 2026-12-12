import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Compass,
  FileCheck2,
  FileSignature,
  FolderOpen,
  KeyRound,
  Keyboard,
  Layers,
  PenTool,
  Save,
  ShieldAlert,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react';
import { soundFx } from '../game/sound';

interface StudentGuideModalProps {
  open: boolean;
  yearGroup: 'year1' | 'year2';
  isGuest: boolean;
  onClose: () => void;
  onStartAssessment: () => void;
  onOpenStudentLogin: () => void;
}

type GuideTabId = 'start' | 'tasks' | 'distinction' | 'controls';

const GUIDE_TABS: { id: GuideTabId; label: string }[] = [
  { id: 'start', label: '1. Sign In & Setup' },
  { id: 'tasks', label: '2. Tasks & Full Exam' },
  { id: 'distinction', label: '3. Distinction & Save/Resume' },
  { id: 'controls', label: '4. Privacy & Shortcuts' },
];

export function StudentGuideModal({
  open,
  yearGroup,
  isGuest,
  onClose,
  onStartAssessment,
  onOpenStudentLogin,
}: StudentGuideModalProps) {
  const [activeTab, setActiveTab] = useState<GuideTabId>('start');

  if (!open) return null;

  if (yearGroup === 'year1') {
    return (
      <div
        className="fixed inset-0 z-50 bg-[#05080F]/85 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-guide-title"
        data-testid="student-guide-modal"
      >
        <div className="w-full max-w-3xl max-h-[88vh] bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h2
                  id="student-guide-title"
                  className="font-display text-lg font-bold text-slate-100 leading-tight"
                >
                  How to Use Sentinel Brief · Year 1 MCQ Guide
                </h2>
                <p className="text-xs text-slate-400">
                  Quick walkthrough for Year 1 scheduled multiple-choice quizzes, auto-grading &amp; answer sheets
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              aria-label="Close Student Guide"
              className="w-9 h-9 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-slate-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-emerald-300 font-display text-sm font-semibold">
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>1. Sign In with Your Year 1 Student ID</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Enter the pre-issued ID from your tutor (e.g.{' '}
                  <span className="font-mono text-emerald-300">Y1CYBER-01</span>) and temporary
                  password. On first login, set your own private 10+ character passphrase. Your
                  account automatically opens directly to Year 1 MCQ quizzes.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-sky-300 font-display text-sm font-semibold">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>2. Open Windows &amp; Auto-Submit Timers</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Quizzes appear under <strong className="text-slate-100">Open Now</strong>,{' '}
                  <strong className="text-slate-100">Upcoming Scheduled</strong>, or{' '}
                  <strong className="text-slate-100">Closed</strong>. If your tutor sets a
                  countdown timer or shutdown time, the clock runs live and submits your answers
                  automatically at <span className="font-mono text-amber-300">00:00</span>.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-amber-300 font-display text-sm font-semibold">
                  <FileCheck2 className="w-4 h-4 shrink-0" />
                  <span>3. Instant Auto-Grading &amp; Answer Sheets</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Your quiz is marked immediately on submission. Depending on your tutor&apos;s quiz
                  settings, full explanations and your downloadable{' '}
                  <strong className="text-slate-100">Full Answer Sheet</strong> unlock immediately,
                  after the quiz closes, or show score confirmation only.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-slate-100 font-display text-sm font-semibold">
                  <Keyboard className="w-4 h-4 shrink-0 text-sky-400" />
                  <span>4. Fast Shortcuts &amp; Flagging</span>
                </div>
                <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                  <li>
                    • Press <kbd className="font-mono text-emerald-300">1–4</kbd> or{' '}
                    <kbd className="font-mono text-emerald-300">A–D</kbd> to pick an answer.
                  </li>
                  <li>
                    • Use <kbd className="font-mono text-sky-300">← / →</kbd> to move between
                    questions and <kbd className="font-mono text-amber-300">F</kbd> to flag tricky
                    questions for review before submitting.
                  </li>
                  <li>
                    • Answers auto-save in your browser during an attempt if you accidentally reload.
                  </li>
                </ul>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-700/45 text-xs text-slate-200 flex items-start gap-2.5 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-emerald-200">Resubmissions &amp; Privacy:</strong> If your
                tutor allows resubmissions, your quiz card clearly shows how many attempts remain
                and whether your <strong>highest</strong>, <strong>latest</strong>, or{' '}
                <strong>average</strong> score counts. Always click <strong>Sign Out</strong> on
                shared classroom PCs.
              </span>
            </div>
          </div>

          <div className="px-6 py-3.5 border-t border-slate-800 bg-[#101824] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              className="px-4 py-2 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-slate-200 hover:text-white text-xs font-medium transition-colors cursor-pointer"
            >
              Close Guide
            </button>
            {isGuest && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onClose();
                  onOpenStudentLogin();
                }}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Sign In with Year 1 Student ID</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-guide-title"
      data-testid="student-guide-modal"
    >
      <div className="w-full max-w-4xl max-h-[88vh] bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2
                id="student-guide-title"
                className="font-display text-lg font-bold text-slate-100 leading-tight"
              >
                How to Use Sentinel Brief · Year 2 Student Guide
              </h2>
              <p className="text-xs text-slate-400">
                Sign in, train across Practice ESP (Bramwell &amp; Crest Heritage Ltd), OS Tasks 1–3 (CSDC Bristol), or Topology Drills
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            aria-label="Close Student Guide"
            className="w-9 h-9 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-slate-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Tabs */}
        <div
          className="px-6 py-3 border-b border-slate-800 bg-[#0F1724] flex flex-wrap gap-2 shrink-0"
          role="tablist"
          aria-label="Student Guide Sections"
        >
          {GUIDE_TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundFx.playClick();
                  setActiveTab(tab.id);
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-[#152030] text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'start' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-sky-300 font-display text-sm font-semibold">
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>Step 1 · Sign In with Student ID</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Click <strong className="text-slate-100">Student ID Sign-In</strong> at the top
                    right and enter the pre-issued ID (e.g.{' '}
                    <span className="font-mono text-sky-300">Y2CYBER-01</span>) and temporary
                    password from your tutor.
                  </p>
                  <p className="text-xs text-amber-200/90 leading-relaxed">
                    On your first login, replace the temporary password with your own private 10+
                    character passphrase (try 3 random words).{' '}
                    <strong>Never reuse your real college password.</strong>
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-display text-sm font-semibold">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>Step 2 · Mode, Clock &amp; Format</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                    <li>
                      • <strong className="text-slate-100">Study Mode:</strong> Untimed practice
                      with the Exam Field Guide open.
                    </li>
                    <li>
                      • <strong className="text-slate-100">Timed Mock + Exam Clock:</strong> Pick{' '}
                      <span className="font-mono text-amber-300">15m</span>,{' '}
                      <span className="font-mono text-amber-300">60m</span>,{' '}
                      <span className="font-mono text-amber-300">3h</span>, or{' '}
                      <span className="font-mono text-amber-300">5h Full T-Level Exam</span> (Field
                      Guide locked; Case File stays open).
                    </li>
                    <li>
                      • <strong className="text-slate-100">Guided vs. Written Exam Mode:</strong>{' '}
                      Switch to Written Exam Mode to draft real paragraphs checked by Examiner
                      X-Ray.
                    </li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 font-display text-sm font-semibold">
                    <Layers className="w-4 h-4 shrink-0" />
                    <span>Step 3 · Choose Tier &amp; Brief</span>
                  </div>
                  <div className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                    <p>
                      <strong className="text-indigo-300">Practice ESP · Bramwell &amp; Crest Heritage Ltd:</strong>{' '}
                      Pre-task plus <strong className="text-slate-100">Tasks 1, 2, 3, 4a &amp; 4b (89 marks)</strong>{' '}
                      covering Manchester Gantt/Profit planning, Bath VLAN/FTP defect fixing &amp; Security Plan, and Durham Visitor Kiosk build &amp; reflective evaluation.
                    </p>
                    <p>
                      <strong className="text-sky-300">Occupational Specialism (CSDC Bristol):</strong>{' '}
                      <strong className="text-slate-100">Task 1 (51 marks)</strong> Security Design &amp;
                      Packet Tracer, <strong className="text-emerald-300">Task 2 (45 marks)</strong>{' '}
                      Defect Triage, Patching &amp; Policy, and{' '}
                      <strong className="text-amber-300">Task 3 (45 marks)</strong> Incident Response &amp; DR.
                    </p>
                    <p>
                      <strong className="text-amber-300">Case Study &amp; Quick Drills:</strong>{' '}
                      Meridian Diagnostics (10 assets · £42k) and 15–25m Quick Lesson Drills.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-sky-950/25 border border-sky-700/45 text-xs text-slate-200 leading-relaxed flex items-start gap-3">
                <BookOpen className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-sky-200">Recommended Study Path:</strong> Start with a{' '}
                  <strong>Quick Lesson Drill</strong> (Pennine MedTech in{' '}
                  <strong>Study Mode</strong>) to build core audit and Cisco IOS CLI confidence,
                  then work through <strong className="text-sky-300">Task 1</strong>,{' '}
                  <strong className="text-emerald-300">Task 2</strong>, and{' '}
                  <strong className="text-amber-300">Task 3</strong> for CSDC Bristol in Study Mode
                  with live checklists &amp; QoC Coach before re-attempting under{' '}
                  <strong>Timed Mock</strong> conditions — using{' '}
                  <strong>Save Draft &amp; Resume</strong> whenever a college lesson ends.
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tasks' && (
            <div className="space-y-3.5">
              <div className="p-4 rounded-xl bg-indigo-950/25 border border-indigo-500/45 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-indigo-300">
                    Practice ESP · Bramwell &amp; Crest Heritage Ltd (89 Marks · 14.5h)
                  </h3>
                  <span className="font-mono text-[11px] text-indigo-200/90">
                    T1 (18) + T2 (21) + T3 (18) + T4a (23) + T4b (9) = 89 Marks
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Original practice Employer Set Project with a <strong className="text-white">pinned Exam Context panel</strong> open beside your answers: plan the 16-task Manchester project &amp; 3-year profit forecast (<strong>Task 1</strong>), fix Bath VLANs 15/25/35/45, WPA2 WAP, HTTPS &amp; disguised FTP rights + Test Log (<strong>Task 2</strong>), audit the interactive Bath Network Plan into a Security Plan (<strong>Task 3</strong>), build the Durham Visitor Kiosk switch/firewall/CLI (<strong>Task 4a</strong>), and write your reflective evaluation against read-only Task 4a evidence (<strong>Task 4b</strong>).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-sky-950/20 border border-sky-600/45 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-sky-300">
                    OS Task 1 · Designing a Security Solution (51 Marks · CSDC Bristol)
                  </h3>
                  <span className="font-mono text-[11px] text-sky-200/90">
                    Activity A (18) + Activity B (18) + Activity C (9) + QoC (6) = 51 Marks
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Audit the interactive <strong className="text-white">Site Blueprint</strong>,
                  document structured Risk Assessment (Act A) &amp; Physical/Technical/Admin
                  Security Requirements (Act B) with live Study Mode checklists &amp; QoC Coach, and
                  configure VLANs 10/20/30/40, Router ACL{' '}
                  <code className="font-mono text-amber-200">VISITOR-ISOLATE</code>, console
                  passwords, and WPA2-PSK on <strong>WAP-A to WAP-D</strong> (Act C).
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-600/45 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <h3 className="font-display text-sm font-semibold text-emerald-300">
                      Task 2 · Security Defects, Patching &amp; Policy (45 Marks)
                    </h3>
                    <span className="font-mono text-[11px] text-emerald-200/90">
                      15 + 15 + 9 + 6 QoC
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                    <li>
                      • <strong className="text-white">Activity A (15 marks):</strong> Triage 6 pre-launch
                      server, identity, GPO, backup, DNS &amp; SIEM artifacts — flag the 4 real
                      defects and mark the 2 hardened decoys Compliant.
                    </li>
                    <li>
                      • <strong className="text-white">Activity B (15 marks):</strong> Apply technical
                      fixes and run the live Verification Rescan to confirm clean remediation.
                    </li>
                    <li>
                      • <strong className="text-white">Activity C (9 marks) + QoC (6 marks):</strong> Draft
                      enforceable Information Security Policy clauses with UK compliance links.
                    </li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-600/45 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <h3 className="font-display text-sm font-semibold text-amber-300">
                      Task 3 · Incident Response, DR &amp; Evaluation (45 Marks)
                    </h3>
                    <span className="font-mono text-[11px] text-amber-200/90">
                      15 + 15 + 9 + 6 QoC
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                    <li>
                      • <strong className="text-white">Activity A (15 marks):</strong> Manage a 4-stage
                      live ransomware &amp; exfiltration incident and justify the UK GDPR 72-hour
                      ICO notification decision.
                    </li>
                    <li>
                      • <strong className="text-white">Activity B (15 marks):</strong> Calibrate RTO,
                      RPO, and 3-2-1 backup tiers with recovery runbooks for CSDC&apos;s 4 core
                      systems.
                    </li>
                    <li>
                      • <strong className="text-white">Activity C (9 marks) + QoC (6 marks):</strong> Write
                      a 4-part Evaluation Report covering brief fitness, testing &amp; residual
                      risk, constraints, and future roadmap.
                    </li>
                  </ul>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-amber-300">
                    Task 1a · Network Asset Audit, Evidence Sleuth &amp; Client Case File (Meridian &amp; Drills)
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400">
                    Quick Drills: 6 Assets (4 Flaws · 2 Decoys) · Full Exam: 10 Assets (7 Flaws · 3 Decoys)
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  <li>
                    • <strong className="text-sky-300 inline-flex items-center gap-1"><FolderOpen className="w-3.5 h-3.5 inline" /> Open Case File (4 Docs — Full Exam):</strong>{' '}
                    Cross-reference the <strong>Client Brief</strong>, <strong>Internal Staff Emails</strong>,{' '}
                    <strong>InfoSec Policy v1.2</strong>, and <strong>Asset/VLAN Register</strong>{' '}
                    against live asset logs to catch <em>policy-vs-reality contradictions</em>. The
                    Case File stays open even in Timed Mock mode.
                  </li>
                  <li>
                    • <strong className="text-emerald-300">Evidence Sleuth Bonus:</strong> Click the
                    exact log/config line that proves the vulnerability (the &ldquo;smoking
                    gun&rdquo;) to cite primary evidence for extra marks.
                  </li>
                  <li>
                    • <strong className="text-slate-100">Avoid False Positives:</strong> Hardened
                    decoy nodes (2 in Quick Drills, 3 in Meridian Diagnostics) must be marked{' '}
                    <strong>Compliant / No Action</strong>.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-sky-300">
                    Task 1b · 5×5 Risk Matrix &amp; UK Compliance Calibration
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400">Likelihood × Impact (1–25)</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  For each vulnerable asset, click a cell on the interactive{' '}
                  <strong className="text-slate-100">5×5 Risk Matrix</strong> to rate Likelihood and
                  Impact, select the primary{' '}
                  <strong className="text-slate-100">UK Compliance / Regulatory Driver</strong>{' '}
                  (e.g., UK GDPR Art. 32, NHS DSPT, ISO 27001, PCI-DSS, FCA), and justify why that
                  rating fits the client&apos;s operational and SLA impact.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-emerald-300">
                    Task 1c · Budgeted Remediation, Boardroom Pushback &amp; Red Team Replay
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400">Stay Within GBP Ceiling</span>
                </div>
                <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                  <li>
                    • <strong className="text-slate-100">Proportionate Controls:</strong> Balance{' '}
                    <strong>Technical, Administrative, and Physical</strong> controls without
                    blowing the GBP ceiling on unnecessary enterprise &ldquo;overkill&rdquo; traps.
                  </li>
                  <li>
                    • <strong className="text-amber-300">Boardroom Pushback:</strong> Midway through
                    Task 1c, an executive challenges your budget or downtime impact — defend your
                    plan using risk-vs-cost reasoning.
                  </li>
                  <li>
                    • <strong className="text-sky-300">Practical Network &amp; CLI Lab:</strong>{' '}
                    Switch to Step 2 inside Task 1c to configure routers, firewalls, and switches
                    with real Cisco IOS commands (VLANs, Extended ACLs, SSHv2, port-security, and{' '}
                    <code className="font-mono text-amber-200">wr</code>) and run live Packet
                    Verification probes.{' '}
                    <strong className="text-slate-100">New to Packet Tracer CLI?</strong> In Study
                    Mode, open the <strong className="text-sky-200">IOS Quick Primer</strong> or
                    click <strong className="text-sky-200">Step-by-Step</strong> on any objective to
                    learn each command with plain-English explanations and 1-click{' '}
                    <em>Paste to CLI</em>.
                  </li>
                  <li>
                    • <strong className="text-rose-300">Red Team Attack Replay:</strong> Launch the
                    live multi-wave attack simulation (4 waves in Quick Drills · 7 waves in Full
                    Exam-Scale) to see which attacks your architecture blocks and how much loss you
                    prevented.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-600/45 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-amber-300 inline-flex items-center gap-1.5">
                    <FileSignature className="w-4 h-4 shrink-0" />
                    <span>Formal Written Exam Report · Full Exam-Scale Mock Only</span>
                  </h3>
                  <span className="font-mono text-[11px] text-amber-200/90">3 Sections · 90 Points (3 × 30 pts)</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  After the Red Team Replay on <strong className="text-white">Meridian Diagnostics</strong>,
                  you complete a real T-Level style 3-section written report — checked live by
                  Examiner X-Ray and exported straight into your final Tutor Dossier:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#0E1623] border border-slate-800 text-slate-200">
                    <strong className="text-amber-300 block mb-0.5">1. Executive Summary</strong>
                    Prioritise top risks, SLA impact, and policy-vs-reality findings for the board.
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0E1623] border border-slate-800 text-slate-200">
                    <strong className="text-sky-300 block mb-0.5">2. Phased Roadmap</strong>
                    Sequence Quick Wins vs. 30–90 day Technical, Admin &amp; Physical controls within £42k.
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0E1623] border border-slate-800 text-slate-200">
                    <strong className="text-emerald-300 block mb-0.5">3. Testing &amp; 3-2-1 DR</strong>
                    Define validation tests, rollback windows, RPO/RTO targets, and immutable backups.
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'distinction' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-300 font-display text-sm font-semibold">
                    <Award className="w-4 h-4" />
                    <span>How Grading Works (Bands 0–3)</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Every task (plus the 3-section Formal Written Report on Full Exam-Scale mocks)
                    is mapped to T-Level Best-Fit Bands (PO1, PO2, PO3):
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs">
                    <div className="p-2 rounded-lg bg-emerald-950/30 border border-emerald-700/40 text-emerald-300">
                      Distinction · 80%+
                    </div>
                    <div className="p-2 rounded-lg bg-sky-950/30 border border-sky-700/40 text-sky-300">
                      Merit · 65%–79%
                    </div>
                    <div className="p-2 rounded-lg bg-amber-950/30 border border-amber-700/40 text-amber-300">
                      Pass · 50%–64%
                    </div>
                    <div className="p-2 rounded-lg bg-rose-950/30 border border-rose-700/40 text-rose-300">
                      Working Towards · &lt;50%
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-sky-300 font-display text-sm font-semibold">
                    <Target className="w-4 h-4" />
                    <span>Examiner X-Ray &amp; Live Study Coaching</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    In <strong className="text-slate-100">CSDC Study Mode</strong>, every Activity A
                    Risk and Activity B Requirement shows a live per-row Band-3 checklist plus a{' '}
                    <strong className="text-purple-300">QoC Coach</strong>. In Meridian &amp; Drills
                    Written Mode, watch the 4 <strong className="text-slate-100">Examiner X-Ray</strong>{' '}
                    checkpoints beneath each box:
                  </p>
                  <ul className="space-y-1 text-xs text-slate-200">
                    <li>• Specific technical / admin / physical mechanism</li>
                    <li>• Clear business, clinical, visitor, or SLA impact</li>
                    <li>• Named UK regulation or NCSC / ISO / PCI-DSS standard</li>
                    <li>• Risk-to-control traceability &amp; cost-benefit feasibility</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-display text-sm font-semibold">
                    <Save className="w-4 h-4" />
                    <span>Multi-Lesson Save Draft &amp; Resume</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Splitting CSDC Bristol or a 3h/5h Meridian Mock across lessons? Click{' '}
                    <strong className="text-slate-100">Save Draft</strong> in the top bar (or{' '}
                    <strong className="text-slate-100">Save Draft &amp; Return to Title</strong> from
                    Pause) to store your exact tables, CLI state, written answers, and clock. Next
                    lesson, sign in and click <strong className="text-emerald-300">Resume</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 font-display text-sm font-semibold">
                    <FileCheck2 className="w-4 h-4" />
                    <span>Cloud Sync, Submission Pack &amp; Red-Pen Lab</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Signed-in attempts sync automatically to your tutor&apos;s console. On CSDC
                    Bristol you can export your full{' '}
                    <strong className="text-slate-100">Submission Pack</strong> (printable Risk
                    Assessment, Security Requirements, and plain-text Dossier), and on all briefs
                    you can practise marking beforehand in{' '}
                    <strong className="text-rose-300 inline-flex items-center gap-1"><PenTool className="w-3 h-3 inline" /> Be the Examiner (Red-Pen)</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'controls' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-display text-sm font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Privacy &amp; Password Help</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  <li>
                    • <strong className="text-slate-100">Zero Personal Data Stored:</strong>{' '}
                    Sentinel Brief never stores your real name, email address, or date of birth —
                    only your pre-issued classroom Student ID, saved drafts, and mock results.
                  </li>
                  <li>
                    • <strong className="text-slate-100">Forgotten Password?</strong> Ask your tutor
                    for a 1-click password reset. They will hand you a fresh temporary password, and
                    you will set a new personal password on your next sign-in.
                  </li>
                  <li>
                    • <strong className="text-slate-100">Shared Classroom PCs:</strong> Save your
                    draft if mid-exam, then always click{' '}
                    <strong className="text-slate-100">Sign Out</strong> at the top right when you
                    finish a lesson.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-amber-300 font-display text-sm font-semibold">
                  <Keyboard className="w-4 h-4" />
                  <span>Keyboard Shortcuts &amp; Quick Controls</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
                    <span className="text-slate-300">Start selected brief (Title Screen)</span>
                    <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#152030] border border-slate-700 text-amber-300">
                      Enter / Space
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
                    <span className="text-slate-300">Toggle Exam Field Guide (Study Mode)</span>
                    <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#152030] border border-slate-700 text-sky-300">
                      G
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
                    <span className="text-slate-300">Pause / Save Draft / Resume</span>
                    <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#152030] border border-slate-700 text-slate-200">
                      P / Esc
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
                    <span className="text-slate-300">Mute / Unmute Sound Effects</span>
                    <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#152030] border border-slate-700 text-slate-200">
                      M
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-300">Open this Student Guide (Title Screen)</span>
                    <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#152030] border border-slate-700 text-emerald-300">
                      H / ?
                    </kbd>
                  </div>
                </div>
              </div>

              <div className="md:col-span-2 p-3.5 rounded-xl bg-amber-950/20 border border-amber-700/40 text-xs text-amber-100 flex items-start gap-2.5 leading-relaxed">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold">Full Exam Tip:</strong> In{' '}
                  <strong>Timed Mock (15m / 60m / 3h / 5h)</strong> mode, the Exam Field Guide is
                  locked, but the <strong>Client Case File (4 Docs)</strong> stays open on Meridian
                  Diagnostics — read the emails and InfoSec Policy first so you spot policy-vs-log
                  contradictions and the 3 compliant decoys quickly. Use <strong>Save Draft</strong>{' '}
                  before logging off if splitting a 3h or 5h mock over multiple lessons.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-[#101824] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            className="px-4 py-2 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-slate-200 hover:text-white text-xs font-medium transition-colors cursor-pointer"
          >
            Close Guide
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {isGuest && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onClose();
                  onOpenStudentLogin();
                }}
                className="px-4 py-2 rounded-lg border border-sky-500/50 bg-sky-950/35 hover:border-sky-400 text-sky-200 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Sign In with Student ID</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartAssessment();
              }}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Start Assessment Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
