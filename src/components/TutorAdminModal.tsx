import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CloudExamAttempt,
  deleteStudentAndAttempts,
  fetchAllExamAttempts,
  fetchAllStudentAccounts,
  provisionStudentBatch,
  purgeEntireCohortData,
  resetStudentPassword,
  StudentAccountRecord,
  toggleStudentStatus,
  updateStudentYearGroup,
} from '../game/cloudService';
import {
  buildCredentialsCsv,
  buildPrintableHandoutSlipsHtml,
  GeneratedCredentialItem,
  StudentCodeFormat,
  StudentYearGroup,
} from '../game/accountValidation';
import {
  buildCohortAnalytics,
  buildGradebookCsv,
  TaskBestSummary,
} from '../game/cohortAnalytics';
import { fetchAllMcqQuizzes, fetchAllMcqSubmissions } from '../game/mcqCloudService';
import { exportYear1GradebookExcel } from '../game/mcqEngine';
import { McqQuiz, McqSubmission } from '../game/mcqTypes';
import { subscribeToClassroomPresence } from '../game/presenceCloudService';
import {
  deriveEffectivePresenceStatus,
  StudentPresenceRecord,
} from '../game/presenceEngine';
import { firebaseProjectId } from '../firebase';
import { formatTimeRemaining } from '../game/scoring';
import { soundFx } from '../game/sound';
import { TutorLiveMonitor } from './TutorLiveMonitor';
import { TutorMcqStudio } from './TutorMcqStudio';

interface TutorAdminModalProps {
  open: boolean;
  tutorEmail: string;
  onClose: () => void;
}

type TutorTab = 'live' | 'y1cohort' | 'y1studio' | 'y2cohort' | 'results' | 'gdpr';

interface CohortFormState {
  prefix: string;
  startNumber: number;
  count: number;
  cohortLabel: string;
  codeFormat: StudentCodeFormat;
}

export function TutorAdminModal({ open, tutorEmail, onClose }: TutorAdminModalProps) {
  const [tab, setTab] = useState<TutorTab>('live');
  const [accounts, setAccounts] = useState<StudentAccountRecord[]>([]);
  const [attempts, setAttempts] = useState<CloudExamAttempt[]>([]);
  const [mcqQuizzes, setMcqQuizzes] = useState<McqQuiz[]>([]);
  const [mcqSubmissions, setMcqSubmissions] = useState<McqSubmission[]>([]);
  const [presenceByStudentId, setPresenceByStudentId] = useState<
    Record<string, StudentPresenceRecord>
  >({});
  const [presenceStreamError, setPresenceStreamError] = useState<string>('');
  const [presenceTickMs, setPresenceTickMs] = useState<number>(() => Date.now());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [emailPasswordDisabled, setEmailPasswordDisabled] = useState<boolean>(false);

  // Independent per-year batch generator forms so Year 1 and Year 2 never overwrite each other
  const [y1Form, setY1Form] = useState<CohortFormState>({
    prefix: 'Y1CYBER',
    startNumber: 1,
    count: 10,
    cohortLabel: 'Year 1 T-Level Group A',
    codeFormat: 'random',
  });
  const [y2Form, setY2Form] = useState<CohortFormState>({
    prefix: 'Y2CYBER',
    startNumber: 1,
    count: 10,
    cohortLabel: 'Year 2 T-Level Group A',
    codeFormat: 'random',
  });
  const [y1CohortFilter, setY1CohortFilter] = useState<string>('');
  const [y2CohortFilter, setY2CohortFilter] = useState<string>('');
  const [generatingYear, setGeneratingYear] = useState<StudentYearGroup | null>(null);
  const [genProgress, setGenProgress] = useState<{ done: number; total: number } | null>(null);
  const [handoutItems, setHandoutItems] = useState<GeneratedCredentialItem[]>([]);
  const [handoutYearGroup, setHandoutYearGroup] = useState<StudentYearGroup>('year1');
  const [handoutCopied, setHandoutCopied] = useState<boolean>(false);

  // Results inspection state
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [selectedAttempt, setSelectedAttempt] = useState<CloudExamAttempt | null>(null);
  const [dossierCopied, setDossierCopied] = useState<boolean>(false);

  // GDPR Purge state
  const [purgeConfirmText, setPurgeConfirmText] = useState<string>('');
  const [purging, setPurging] = useState<boolean>(false);
  const [purgeResult, setPurgeResult] = useState<string>('');

  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [accList, attList, quizList, mcqSubList] = await Promise.all([
        fetchAllStudentAccounts(),
        fetchAllExamAttempts(),
        fetchAllMcqQuizzes(),
        fetchAllMcqSubmissions(),
      ]);
      setAccounts(accList);
      setAttempts(attList);
      setMcqQuizzes(quizList);
      setMcqSubmissions(mcqSubList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load classroom records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadData();
    }
  }, [open, loadData]);

  // Live Firestore onSnapshot stream for Year 1 & Year 2 student presence while Tutor Console is open
  useEffect(() => {
    if (!open) return;
    setPresenceStreamError('');
    const unsubscribe = subscribeToClassroomPresence(
      (nextMap) => {
        setPresenceByStudentId(nextMap);
        setPresenceTickMs(Date.now());
      },
      (msg) => {
        setPresenceStreamError(msg);
      }
    );
    const tick = window.setInterval(() => setPresenceTickMs(Date.now()), 15_000);
    return () => {
      unsubscribe();
      window.clearInterval(tick);
    };
  }, [open]);

  const liveConnectedCount = useMemo(() => {
    let count = 0;
    for (const p of Object.values(presenceByStudentId)) {
      const status = deriveEffectivePresenceStatus(p, presenceTickMs);
      if (status === 'active' || status === 'idle' || status === 'hidden') {
        count += 1;
      }
    }
    return count;
  }, [presenceByStudentId, presenceTickMs]);

  useEffect(() => {
    if (!selectedAttempt) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setSelectedAttempt(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [selectedAttempt]);

  const attemptsByStudent = useMemo(() => {
    const map: Record<string, CloudExamAttempt[]> = {};
    for (const att of attempts) {
      if (!map[att.studentId]) map[att.studentId] = [];
      map[att.studentId].push(att);
    }
    return map;
  }, [attempts]);

  const mcqSubmissionsByStudent = useMemo(() => {
    const map: Record<string, McqSubmission[]> = {};
    for (const sub of mcqSubmissions) {
      if (!map[sub.studentId]) map[sub.studentId] = [];
      map[sub.studentId].push(sub);
    }
    return map;
  }, [mcqSubmissions]);

  const year1Accounts = useMemo(
    () => accounts.filter((a) => a.yearGroup === 'year1'),
    [accounts]
  );
  const year2Accounts = useMemo(
    () => accounts.filter((a) => a.yearGroup === 'year2'),
    [accounts]
  );

  const year1CohortLabels = useMemo(() => {
    const set = new Set<string>();
    for (const acc of year1Accounts) {
      if (acc.cohortLabel.trim()) set.add(acc.cohortLabel.trim());
    }
    return Array.from(set).sort();
  }, [year1Accounts]);

  const year2CohortLabels = useMemo(() => {
    const set = new Set<string>();
    for (const acc of year2Accounts) {
      if (acc.cohortLabel.trim()) set.add(acc.cohortLabel.trim());
    }
    return Array.from(set).sort();
  }, [year2Accounts]);

  const filteredYear1Accounts = useMemo(() => {
    if (!y1CohortFilter) return year1Accounts;
    return year1Accounts.filter((a) => a.cohortLabel.trim() === y1CohortFilter);
  }, [year1Accounts, y1CohortFilter]);

  const filteredYear2Accounts = useMemo(() => {
    if (!y2CohortFilter) return year2Accounts;
    return year2Accounts.filter((a) => a.cohortLabel.trim() === y2CohortFilter);
  }, [year2Accounts, y2CohortFilter]);

  const year1Quizzes = useMemo(
    () => mcqQuizzes.filter((q) => q.yearGroup === 'year1'),
    [mcqQuizzes]
  );

  const cohortAnalytics = useMemo(
    () => buildCohortAnalytics(year2Accounts, attempts),
    [year2Accounts, attempts]
  );

  const filteredAttempts = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return attempts;
    return attempts.filter(
      (a) =>
        a.studentId.toLowerCase().includes(q) ||
        a.scenarioTitle.toLowerCase().includes(q) ||
        a.grade.toLowerCase().includes(q)
    );
  }, [attempts, searchFilter]);

  const handleExportGradebookCsv = () => {
    soundFx.playClick();
    const csv = buildGradebookCsv(year2Accounts, attempts);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinel-brief-y2-gradebook-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!open) return null;

  const handleGenerateBatch = async (e: React.FormEvent, targetYear: StudentYearGroup) => {
    e.preventDefault();
    if (generatingYear) return;
    const form = targetYear === 'year1' ? y1Form : y2Form;
    setError('');
    setEmailPasswordDisabled(false);
    setGeneratingYear(targetYear);
    setGenProgress({ done: 0, total: form.count });
    const createdSoFar: GeneratedCredentialItem[] = [];

    try {
      const existingIds = new Set(accounts.map((a) => a.studentId));
      const res = await provisionStudentBatch({
        prefix: form.prefix,
        startNumber: form.startNumber,
        count: form.count,
        cohortLabel: form.cohortLabel,
        yearGroup: targetYear,
        codeFormat: form.codeFormat,
        existingIds,
        onProgress: (done, total) => setGenProgress({ done, total }),
        onItemCreated: (item) => {
          createdSoFar.push(item);
          setHandoutYearGroup(targetYear);
          setHandoutItems([...createdSoFar]);
        },
      });
      setHandoutYearGroup(targetYear);
      setHandoutItems(res.created);
      if (res.created.length === 0 && res.skipped.length > 0) {
        soundFx.playError();
        setError(
          `Could not create ${res.skipped.length} Student ID(s) (${res.skipped.slice(0, 4).join(', ')}${res.skipped.length > 4 ? '…' : ''}) because all auth slots were already occupied. Try a different prefix or higher Start #.`
        );
      } else {
        if (res.skipped.length > 0) {
          setError(
            `Created ${res.created.length} account(s), skipped ${res.skipped.length} ID(s) that could not be allocated.`
          );
        }
        soundFx.playDeployControl();
      }
      await loadData();
    } catch (err) {
      soundFx.playError();
      if (createdSoFar.length > 0) {
        setHandoutYearGroup(targetYear);
        setHandoutItems([...createdSoFar]);
        await loadData();
      }
      const msg = err instanceof Error ? err.message : 'Batch generation failed.';
      if (msg === 'EMAIL_PASSWORD_DISABLED') {
        setEmailPasswordDisabled(true);
      } else {
        setError(msg);
      }
    } finally {
      setGeneratingYear(null);
      setGenProgress(null);
    }
  };

  const handleDownloadCsv = () => {
    soundFx.playClick();
    const csv = buildCredentialsCsv(handoutItems);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinel-brief-${handoutYearGroup}-student-ids-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintSlips = () => {
    soundFx.playClick();
    const portalOrigin =
      typeof window !== 'undefined' ? window.location.origin + '/' : 'https://cyber-t-level.ai.studio/';
    const html = buildPrintableHandoutSlipsHtml(handoutItems, portalOrigin);
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      return;
    }
    // Fallback download if popup blocked
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinel-brief-${handoutYearGroup}-signin-slips.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyHandout = async () => {
    soundFx.playClick();
    const lines = handoutItems.map(
      (item) =>
        `${item.studentId}\t${item.temporaryPassword}\t${item.yearGroup === 'year1' ? 'Year 1' : 'Year 2'}\t${item.cohortLabel}`
    );
    try {
      await navigator.clipboard.writeText(
        ['Student ID\tOne-Time Temp Password\tYear Group\tCohort', ...lines].join('\n')
      );
      setHandoutCopied(true);
      window.setTimeout(() => setHandoutCopied(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleResetPassword = async (account: StudentAccountRecord) => {
    if (busyStudentId) return;
    setError('');
    setEmailPasswordDisabled(false);
    setBusyStudentId(account.studentId);
    try {
      const resetItem = await resetStudentPassword(account);
      setHandoutYearGroup(account.yearGroup);
      setHandoutItems([resetItem]);
      soundFx.playSuccess();
      await loadData();
    } catch (err) {
      soundFx.playError();
      const msg = err instanceof Error ? err.message : 'Failed to reset password.';
      if (msg === 'EMAIL_PASSWORD_DISABLED') {
        setEmailPasswordDisabled(true);
      } else {
        setError(msg);
      }
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleToggleStatus = async (account: StudentAccountRecord) => {
    if (busyStudentId) return;
    setError('');
    setBusyStudentId(account.studentId);
    try {
      await toggleStudentStatus(account);
      soundFx.playClick();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleChangeStudentYear = async (
    account: StudentAccountRecord,
    nextYear: StudentYearGroup
  ) => {
    if (busyStudentId || account.yearGroup === nextYear) return;
    setError('');
    setBusyStudentId(account.studentId);
    try {
      await updateStudentYearGroup(account.studentId, nextYear);
      soundFx.playClick();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update student year group.');
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (busyStudentId) return;
    setError('');
    setBusyStudentId(studentId);
    try {
      await deleteStudentAndAttempts(studentId);
      soundFx.playClick();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete student record.');
    } finally {
      setBusyStudentId(null);
    }
  };

  const handlePurgeCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (purging || purgeConfirmText.trim().toUpperCase() !== 'PURGE') return;
    setPurging(true);
    setError('');
    setPurgeResult('');
    try {
      const { deletedCount } = await purgeEntireCohortData();
      setHandoutItems([]);
      setSelectedAttempt(null);
      setPurgeConfirmText('');
      setPurgeResult(`GDPR purge complete: ${deletedCount} cloud records permanently deleted.`);
      soundFx.playSuccess();
      await loadData();
    } catch (err) {
      soundFx.playError();
      setError(err instanceof Error ? err.message : 'GDPR purge failed.');
    } finally {
      setPurging(false);
    }
  };

  const firebaseAuthProvidersUrl = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/90 overflow-y-auto p-4 md:p-6 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutor-admin-title"
      data-testid="tutor-admin-modal"
    >
      <div className="w-full max-w-6xl bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#152030] flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2
                id="tutor-admin-title"
                className="font-display text-lg font-bold text-slate-100 leading-tight"
              >
                Tutor Admin Console · Year 1 &amp; Year 2 Classroom Suite
              </h2>
              <p className="text-xs text-slate-400">
                Signed in as <span className="text-amber-300 font-medium">{tutorEmail}</span> ·{' '}
                <span className="text-emerald-300 font-mono font-semibold tabular-nums">
                  {liveConnectedCount} online now
                </span>{' '}
                · {accounts.length} IDs ({year1Accounts.length} Y1 / {year2Accounts.length} Y2) ·{' '}
                {mcqQuizzes.length} Y1 quizzes · {attempts.length} Y2 scripts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                void loadData();
              }}
              className="px-3 py-2 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              aria-label="Close Tutor Admin Console"
              className="w-9 h-9 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 py-3 border-b border-slate-800 bg-[#101824] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B111A] border border-slate-800">
            <button
              type="button"
              onClick={() => setTab('live')}
              data-testid="tutor-tab-live"
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                tab === 'live'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  liveConnectedCount > 0
                    ? tab === 'live'
                      ? 'bg-slate-950 animate-pulse'
                      : 'bg-emerald-400 animate-pulse'
                    : 'bg-slate-500'
                }`}
              />
              <span>Live Monitor ({liveConnectedCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('y1cohort')}
              data-testid="tutor-tab-y1cohort"
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'y1cohort'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Year 1 Cohort &amp; IDs ({year1Accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('y1studio')}
              data-testid="tutor-tab-y1studio"
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'y1studio'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Year 1 MCQ Studio ({mcqQuizzes.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('y2cohort')}
              data-testid="tutor-tab-y2cohort"
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'y2cohort'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Year 2 Cohort &amp; IDs ({year2Accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('results')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'results'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Year 2 Scripts ({attempts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('gdpr')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'gdpr'
                  ? 'bg-rose-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              UK GDPR Purge
            </button>
          </div>

          <span className="text-[11px] font-mono text-emerald-400">
            Zero-PII Mode Active · Keep ID → Name lookup strictly on College Drive
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {emailPasswordDisabled && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-amber-950/35 border border-amber-500/60 space-y-2.5 text-xs text-amber-100"
            >
              <div className="flex items-center gap-2 font-semibold text-sm text-amber-300">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>One-Time 15-Second Firebase Setup Required</span>
              </div>
              <p className="leading-relaxed">
                Firebase automatically enables Google Sign-In for tutors, and needs one quick switch
                to allow Student ID + Password sign-in:
              </p>
              <ol className="list-decimal list-inside space-y-1 text-slate-200">
                <li>Open the Firebase Authentication Sign-in Providers page below.</li>
                <li>
                  Click <strong>Add new provider</strong> → <strong>Email/Password</strong> → toggle{' '}
                  <strong>Enable</strong> (leave Passwordless off) → click <strong>Save</strong>.
                </li>
                <li>Return here and click <strong>Generate Student Batch</strong> again.</li>
              </ol>
              <a
                href={firebaseAuthProvidersUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
              >
                <span>Open Firebase Auth Providers Console</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 0: LIVE CLASSROOM MONITOR (YEAR 1 & YEAR 2) */}
          {tab === 'live' && (
            <TutorLiveMonitor
              accounts={accounts}
              presenceByStudentId={presenceByStudentId}
              streamError={presenceStreamError}
            />
          )}

          {/* TAB 1: YEAR 1 COHORT & STUDENT IDS */}
          {tab === 'y1cohort' && (
            <div className="space-y-5" data-testid="y1-cohort-panel">
              {/* Year 1 Summary & Quick Actions */}
              <div className="p-4 rounded-xl bg-[#0E1623] border border-emerald-800/40 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-100 flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>Year 1 Cohort &amp; Student IDs</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {year1Accounts.length} Year 1 Student IDs · {year1CohortLabels.length}{' '}
                    {year1CohortLabels.length === 1 ? 'cohort' : 'cohorts'} · {year1Quizzes.length}{' '}
                    Year 1 MCQ quizzes · {mcqSubmissions.length} graded submissions
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      exportYear1GradebookExcel({
                        quizzes: year1Quizzes,
                        submissions: mcqSubmissions,
                        accounts,
                      });
                    }}
                    disabled={year1Accounts.length === 0 && mcqSubmissions.length === 0}
                    className="px-3.5 py-2 rounded-lg border border-emerald-600/60 bg-emerald-950/35 hover:border-emerald-400 disabled:opacity-45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Export Year 1 Grades (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setTab('y1studio');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <BookOpenCheck className="w-3.5 h-3.5" />
                    <span>Open Year 1 MCQ Studio</span>
                  </button>
                </div>
              </div>

              {/* Create Year 1 Cohort Batch Form */}
              <form
                onSubmit={(e) => void handleGenerateBatch(e, 'year1')}
                className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-4"
              >
                <div>
                  <h4 className="font-display text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-emerald-400" />
                    <span>Create Year 1 Cohort &amp; Student IDs</span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every Student ID created here is locked to{' '}
                    <strong className="text-emerald-300">Year 1 (MCQ Quizzes)</strong> with a unique
                    one-time temporary password. Students see only Year 1 quizzes when they sign in.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                  <div>
                    <label
                      htmlFor="y1-batch-cohort"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Year 1 Cohort Name
                    </label>
                    <input
                      id="y1-batch-cohort"
                      type="text"
                      maxLength={64}
                      value={y1Form.cohortLabel}
                      onChange={(e) => setY1Form((f) => ({ ...f, cohortLabel: e.target.value }))}
                      placeholder="Year 1 T-Level Group A"
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="y1-batch-prefix"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      ID Prefix
                    </label>
                    <input
                      id="y1-batch-prefix"
                      type="text"
                      value={y1Form.prefix}
                      onChange={(e) =>
                        setY1Form((f) => ({ ...f, prefix: e.target.value.toUpperCase() }))
                      }
                      placeholder="Y1CYBER"
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 font-mono text-xs uppercase text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="y1-batch-start"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Start #
                    </label>
                    <input
                      id="y1-batch-start"
                      type="number"
                      min={1}
                      max={999}
                      value={y1Form.startNumber}
                      onChange={(e) =>
                        setY1Form((f) => ({ ...f, startNumber: Number(e.target.value) || 1 }))
                      }
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="y1-batch-count"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Students (1–40)
                    </label>
                    <input
                      id="y1-batch-count"
                      type="number"
                      min={1}
                      max={40}
                      value={y1Form.count}
                      onChange={(e) =>
                        setY1Form((f) => ({
                          ...f,
                          count: Math.max(1, Math.min(40, Number(e.target.value) || 1)),
                        }))
                      }
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={Boolean(generatingYear)}
                    data-testid="create-y1-cohort-btn"
                    className="py-2 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer h-[34px] whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {generatingYear === 'year1' && genProgress
                        ? `Creating ${genProgress.done}/${genProgress.total}...`
                        : 'Create Year 1 Batch'}
                    </span>
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <div>
                    Will create <strong className="text-emerald-300">Year 1</strong> IDs like{' '}
                    <span className="font-mono text-slate-200">
                      {(y1Form.prefix.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || '—')}-
                      {y1Form.codeFormat === 'random'
                        ? '4K9M'
                        : String(Math.max(1, y1Form.startNumber)).padStart(2, '0')}
                    </span>{' '}
                    ({y1Form.count} {y1Form.count === 1 ? 'account' : 'accounts'} in{' '}
                    <span className="text-slate-200">{y1Form.cohortLabel || 'Year 1 Cohort'}</span>).
                  </div>
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={y1Form.codeFormat === 'random'}
                      onChange={(e) =>
                        setY1Form((f) => ({
                          ...f,
                          codeFormat: e.target.checked ? 'random' : 'sequential',
                        }))
                      }
                      className="accent-emerald-500"
                    />
                    <span>Non-sequential anti-enumeration codes (Recommended)</span>
                  </label>
                </div>
              </form>

              {/* One-Time Credential Handout Sheet (Year 1) */}
              {handoutItems.length > 0 && handoutYearGroup === 'year1' && (
                <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-600/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
                        <KeyRound className="w-4 h-4" />
                        <span>
                          Year 1 One-Time Credential Handout ({handoutItems.length}{' '}
                          {handoutItems.length === 1 ? 'account' : 'accounts'})
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Download this CSV to your restricted college drive now to record student
                        names offline. Temporary passwords are never stored in Firestore.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadCsv}
                        className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePrintSlips}
                        className="px-3 py-2 rounded-lg border border-emerald-600/70 bg-[#0D1E1A] hover:border-emerald-400 text-emerald-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print A4 Slips</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyHandout}
                        className="px-3 py-2 rounded-lg border border-emerald-700 bg-[#0D1E1A] hover:border-emerald-500 text-emerald-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {handoutCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Table</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B111A]">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-[#121B28] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-3 py-2">Student ID</th>
                          <th className="px-3 py-2">One-Time Temp Password</th>
                          <th className="px-3 py-2">Cohort</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 text-slate-200">
                        {handoutItems.map((item) => (
                          <tr key={item.studentId}>
                            <td className="px-3 py-2 font-semibold text-emerald-300">
                              {item.studentId}
                            </td>
                            <td className="px-3 py-2 text-amber-300">{item.temporaryPassword}</td>
                            <td className="px-3 py-2 text-slate-400 font-sans">
                              {item.cohortLabel}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Year 1 Provisioned Accounts Table */}
              <div className="rounded-xl border border-slate-800 bg-[#0E1623] overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 bg-[#141E2D] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Year 1 Student Accounts ({filteredYear1Accounts.length})
                  </span>
                  {year1CohortLabels.length > 1 && (
                    <select
                      value={y1CohortFilter}
                      onChange={(e) => setY1CohortFilter(e.target.value)}
                      aria-label="Filter Year 1 accounts by cohort"
                      className="rounded-md bg-[#0B111A] border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200"
                    >
                      <option value="">All Year 1 Cohorts ({year1Accounts.length})</option>
                      {year1CohortLabels.map((label) => (
                        <option key={label} value={label}>
                          {label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {filteredYear1Accounts.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No Year 1 Student IDs created yet. Use the <strong>Create Year 1 Batch</strong>{' '}
                    form above to provision your first Year 1 cohort.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#101824] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-2.5">Student ID</th>
                          <th className="px-4 py-2.5">Cohort</th>
                          <th className="px-4 py-2.5">Password State</th>
                          <th className="px-4 py-2.5">MCQ Activity</th>
                          <th className="px-4 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {filteredYear1Accounts.map((acc) => {
                          const stuMcqs = mcqSubmissionsByStudent[acc.studentId] ?? [];
                          const isBusy = busyStudentId === acc.studentId;
                          return (
                            <tr key={acc.studentId} className="hover:bg-[#131E2E]">
                              <td className="px-4 py-2.5 font-mono font-semibold text-emerald-300">
                                {acc.studentId}
                                {acc.status === 'disabled' && (
                                  <span className="ml-2 text-[10px] text-rose-400 uppercase">
                                    Disabled
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-slate-300">{acc.cohortLabel}</td>
                              <td className="px-4 py-2.5 font-mono text-[11px]">
                                {acc.mustChangePassword ? (
                                  <span className="text-amber-300">
                                    Pending 1st-Login Change (v{acc.authVersion})
                                  </span>
                                ) : (
                                  <span className="text-emerald-300">
                                    Personal Password Active
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-200 tabular-nums">
                                {stuMcqs.length} MCQ {stuMcqs.length === 1 ? 'submit' : 'submits'}
                              </td>
                              <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleResetPassword(acc)}
                                  className="px-2.5 py-1 rounded-md border border-slate-700 bg-[#152030] hover:border-amber-400 text-[11px] font-medium text-slate-200 cursor-pointer"
                                >
                                  Reset Password
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleChangeStudentYear(acc, 'year2')}
                                  className="px-2 py-1 rounded-md border border-slate-700 bg-[#152030] hover:border-sky-400 text-[11px] font-medium text-sky-300 cursor-pointer"
                                  title="Move student to Year 2"
                                >
                                  Move → Y2
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleStatus(acc)}
                                  className="px-2.5 py-1 rounded-md border border-slate-700 bg-[#152030] hover:border-sky-400 text-[11px] font-medium text-slate-300 cursor-pointer"
                                >
                                  {acc.status === 'active' ? 'Disable' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteStudent(acc.studentId)}
                                  aria-label={`Delete ${acc.studentId}`}
                                  className="px-2 py-1 rounded-md border border-rose-900/60 bg-rose-950/25 hover:border-rose-500 text-rose-300 inline-flex items-center cursor-pointer align-middle"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: YEAR 1 MCQ QUIZ STUDIO */}
          {tab === 'y1studio' && (
            <TutorMcqStudio
              quizzes={mcqQuizzes}
              submissions={mcqSubmissions}
              accounts={accounts}
              onRefresh={loadData}
              onOpenYear1Cohort={() => setTab('y1cohort')}
            />
          )}

          {/* TAB 3: YEAR 2 COHORT, STUDENT IDS & READINESS MATRIX */}
          {tab === 'y2cohort' && (
            <div className="space-y-5" data-testid="y2-cohort-panel">
              {/* Create Year 2 Cohort Batch Form */}
              <form
                onSubmit={(e) => void handleGenerateBatch(e, 'year2')}
                className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-4"
              >
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-sky-400" />
                    <span>Create Year 2 Cohort &amp; Student IDs</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every Student ID created here is locked to{' '}
                    <strong className="text-sky-300">Year 2 (OS Tasks 1–3 &amp; ESP Mocks)</strong>{' '}
                    with a unique one-time temporary password.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                  <div>
                    <label
                      htmlFor="y2-batch-cohort"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Year 2 Cohort Name
                    </label>
                    <input
                      id="y2-batch-cohort"
                      type="text"
                      maxLength={64}
                      value={y2Form.cohortLabel}
                      onChange={(e) => setY2Form((f) => ({ ...f, cohortLabel: e.target.value }))}
                      placeholder="Year 2 T-Level Group A"
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="y2-batch-prefix"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      ID Prefix
                    </label>
                    <input
                      id="y2-batch-prefix"
                      type="text"
                      value={y2Form.prefix}
                      onChange={(e) =>
                        setY2Form((f) => ({ ...f, prefix: e.target.value.toUpperCase() }))
                      }
                      placeholder="Y2CYBER"
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 font-mono text-xs uppercase text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="y2-batch-start"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Start #
                    </label>
                    <input
                      id="y2-batch-start"
                      type="number"
                      min={1}
                      max={999}
                      value={y2Form.startNumber}
                      onChange={(e) =>
                        setY2Form((f) => ({ ...f, startNumber: Number(e.target.value) || 1 }))
                      }
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="y2-batch-count"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Students (1–40)
                    </label>
                    <input
                      id="y2-batch-count"
                      type="number"
                      min={1}
                      max={40}
                      value={y2Form.count}
                      onChange={(e) =>
                        setY2Form((f) => ({
                          ...f,
                          count: Math.max(1, Math.min(40, Number(e.target.value) || 1)),
                        }))
                      }
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={Boolean(generatingYear)}
                    data-testid="create-y2-cohort-btn"
                    className="py-2 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer h-[34px] whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {generatingYear === 'year2' && genProgress
                        ? `Creating ${genProgress.done}/${genProgress.total}...`
                        : 'Create Year 2 Batch'}
                    </span>
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <div>
                    Will create <strong className="text-sky-300">Year 2</strong> IDs like{' '}
                    <span className="font-mono text-slate-200">
                      {(y2Form.prefix.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || '—')}-
                      {y2Form.codeFormat === 'random'
                        ? '4K9M'
                        : String(Math.max(1, y2Form.startNumber)).padStart(2, '0')}
                    </span>{' '}
                    ({y2Form.count} {y2Form.count === 1 ? 'account' : 'accounts'} in{' '}
                    <span className="text-slate-200">{y2Form.cohortLabel || 'Year 2 Cohort'}</span>).
                  </div>
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={y2Form.codeFormat === 'random'}
                      onChange={(e) =>
                        setY2Form((f) => ({
                          ...f,
                          codeFormat: e.target.checked ? 'random' : 'sequential',
                        }))
                      }
                      className="accent-sky-500"
                    />
                    <span>Non-sequential anti-enumeration codes (Recommended)</span>
                  </label>
                </div>
              </form>

              {/* One-Time Credential Handout Sheet (Year 2) */}
              {handoutItems.length > 0 && handoutYearGroup === 'year2' && (
                <div className="p-4 rounded-xl bg-sky-950/25 border border-sky-600/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-sky-300 flex items-center gap-2">
                        <KeyRound className="w-4 h-4" />
                        <span>
                          Year 2 One-Time Credential Handout ({handoutItems.length}{' '}
                          {handoutItems.length === 1 ? 'account' : 'accounts'})
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Download this CSV to your restricted college drive now to record student
                        names offline. Temporary passwords are never stored in Firestore.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadCsv}
                        className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePrintSlips}
                        className="px-3 py-2 rounded-lg border border-sky-600/70 bg-[#0D1A26] hover:border-sky-400 text-sky-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print A4 Slips</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyHandout}
                        className="px-3 py-2 rounded-lg border border-sky-700 bg-[#0D1A26] hover:border-sky-500 text-sky-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {handoutCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Table</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B111A]">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-[#121B28] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-3 py-2">Student ID</th>
                          <th className="px-3 py-2">One-Time Temp Password</th>
                          <th className="px-3 py-2">Cohort</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 text-slate-200">
                        {handoutItems.map((item) => (
                          <tr key={item.studentId}>
                            <td className="px-3 py-2 font-semibold text-sky-300">
                              {item.studentId}
                            </td>
                            <td className="px-3 py-2 text-amber-300">{item.temporaryPassword}</td>
                            <td className="px-3 py-2 text-slate-400 font-sans">
                              {item.cohortLabel}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Year 2 Readiness Summary & CSV Export */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-slate-300">
                  Active Year 2 Students:{' '}
                  <strong className="text-slate-100">{cohortAnalytics.activeStudentCount}</strong> ·
                  Completed All 3 OS Tasks:{' '}
                  <strong className="text-emerald-300">
                    {cohortAnalytics.fullSuiteCompletedStudents}
                  </strong>{' '}
                  · Not Started Yet:{' '}
                  <strong className="text-amber-300">{cohortAnalytics.zeroAttemptStudents}</strong>
                </div>
                <button
                  type="button"
                  onClick={handleExportGradebookCsv}
                  data-testid="export-gradebook-csv-btn"
                  disabled={year2Accounts.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Year 2 Gradebook (.csv)</span>
                </button>
              </div>

              {/* Class-Wide Task Mastery Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {cohortAnalytics.taskStats.map((stat) => (
                  <div
                    key={stat.taskKey}
                    className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2"
                  >
                    <div className="text-xs font-semibold text-slate-200">{stat.label}</div>
                    <div className="flex items-baseline justify-between gap-2 font-mono">
                      <span className="text-lg font-bold text-sky-300 tabular-nums">
                        {stat.averageBestPercent !== null ? `${stat.averageBestPercent}% avg` : '—'}
                      </span>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {stat.attemptedStudents}/{stat.totalStudents} ({stat.completionPercent}%)
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      D:{stat.distinctionCount} · M:{stat.meritCount} · P:{stat.passCount} · WT:
                      {stat.workingTowardsCount}
                    </div>
                  </div>
                ))}
              </div>

              {/* Per-Student Mastery Matrix */}
              <div className="rounded-xl border border-slate-800 bg-[#0E1623] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-800 bg-[#141E2D] text-xs font-semibold text-slate-200">
                  Year 2 OS Task Readiness Matrix ({cohortAnalytics.rows.length})
                </div>
                {cohortAnalytics.rows.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Create a Year 2 cohort batch above to track OS Task 1–3 readiness here.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#101824] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-2.5">Student ID</th>
                          <th className="px-4 py-2.5">Cohort</th>
                          <th className="px-4 py-2.5">Task 1 (51m)</th>
                          <th className="px-4 py-2.5">Task 2 (45m)</th>
                          <th className="px-4 py-2.5">Task 3 (45m)</th>
                          <th className="px-4 py-2.5">Meridian</th>
                          <th className="px-4 py-2.5 text-right">Suite</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {cohortAnalytics.rows.map((row) => {
                          const renderCell = (cell: TaskBestSummary) => {
                            if (cell.bestPercent === null || !cell.bestGrade) {
                              return <span className="text-slate-500">—</span>;
                            }
                            const tone =
                              cell.bestGrade === 'Distinction'
                                ? 'text-emerald-300'
                                : cell.bestGrade === 'Merit'
                                  ? 'text-sky-300'
                                  : cell.bestGrade === 'Pass'
                                    ? 'text-amber-300'
                                    : 'text-rose-300';
                            return (
                              <span className={`font-mono font-semibold tabular-nums ${tone}`}>
                                {cell.bestGrade.slice(0, 1)} · {cell.bestPercent}%
                              </span>
                            );
                          };
                          return (
                            <tr key={row.studentId} className="hover:bg-[#131E2E]">
                              <td className="px-4 py-2.5 font-mono font-semibold text-sky-300">
                                {row.studentId}
                              </td>
                              <td className="px-4 py-2.5 text-slate-300">{row.cohortLabel}</td>
                              <td className="px-4 py-2.5">{renderCell(row.task1)}</td>
                              <td className="px-4 py-2.5">{renderCell(row.task2)}</td>
                              <td className="px-4 py-2.5">{renderCell(row.task3)}</td>
                              <td className="px-4 py-2.5">{renderCell(row.meridian)}</td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-200">
                                {row.tasksCompletedCount}/3
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Year 2 Provisioned Accounts Management Table */}
              <div className="rounded-xl border border-slate-800 bg-[#0E1623] overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 bg-[#141E2D] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Year 2 Student Accounts ({filteredYear2Accounts.length})
                  </span>
                  {year2CohortLabels.length > 1 && (
                    <select
                      value={y2CohortFilter}
                      onChange={(e) => setY2CohortFilter(e.target.value)}
                      aria-label="Filter Year 2 accounts by cohort"
                      className="rounded-md bg-[#0B111A] border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200"
                    >
                      <option value="">All Year 2 Cohorts ({year2Accounts.length})</option>
                      {year2CohortLabels.map((label) => (
                        <option key={label} value={label}>
                          {label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {filteredYear2Accounts.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No Year 2 Student IDs created yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#101824] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-2.5">Student ID</th>
                          <th className="px-4 py-2.5">Cohort</th>
                          <th className="px-4 py-2.5">Password State</th>
                          <th className="px-4 py-2.5">Mock Activity</th>
                          <th className="px-4 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {filteredYear2Accounts.map((acc) => {
                          const stuAttempts = attemptsByStudent[acc.studentId] ?? [];
                          const best = stuAttempts.reduce<CloudExamAttempt | null>(
                            (top, cur) =>
                              !top || cur.overallPercent > top.overallPercent ? cur : top,
                            null
                          );
                          const isBusy = busyStudentId === acc.studentId;
                          return (
                            <tr key={acc.studentId} className="hover:bg-[#131E2E]">
                              <td className="px-4 py-2.5 font-mono font-semibold text-sky-300">
                                {acc.studentId}
                                {acc.status === 'disabled' && (
                                  <span className="ml-2 text-[10px] text-rose-400 uppercase">
                                    Disabled
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-slate-300">{acc.cohortLabel}</td>
                              <td className="px-4 py-2.5 font-mono text-[11px]">
                                {acc.mustChangePassword ? (
                                  <span className="text-amber-300">
                                    Pending 1st-Login Change (v{acc.authVersion})
                                  </span>
                                ) : (
                                  <span className="text-emerald-300">
                                    Personal Password Active
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-200 tabular-nums">
                                {best
                                  ? `${stuAttempts.length} · Best: ${best.grade} (${best.overallPercent}%)`
                                  : '0 mock attempts'}
                              </td>
                              <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleResetPassword(acc)}
                                  className="px-2.5 py-1 rounded-md border border-slate-700 bg-[#152030] hover:border-amber-400 text-[11px] font-medium text-slate-200 cursor-pointer"
                                >
                                  Reset Password
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleChangeStudentYear(acc, 'year1')}
                                  className="px-2 py-1 rounded-md border border-slate-700 bg-[#152030] hover:border-emerald-400 text-[11px] font-medium text-emerald-300 cursor-pointer"
                                  title="Move student to Year 1"
                                >
                                  Move → Y1
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleStatus(acc)}
                                  className="px-2.5 py-1 rounded-md border border-slate-700 bg-[#152030] hover:border-sky-400 text-[11px] font-medium text-slate-300 cursor-pointer"
                                >
                                  {acc.status === 'active' ? 'Disable' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteStudent(acc.studentId)}
                                  aria-label={`Delete ${acc.studentId}`}
                                  className="px-2 py-1 rounded-md border border-rose-900/60 bg-rose-950/25 hover:border-rose-500 text-rose-300 inline-flex items-center cursor-pointer align-middle"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MOCK RESULTS & WRITTEN DOSSIERS */}
          {tab === 'results' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Filter by Student ID, employer brief, or grade..."
                  className="w-full max-w-sm rounded-lg bg-[#0B111A] border border-slate-700 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">
                    Showing {filteredAttempts.length} of {attempts.length} saved submissions
                  </span>
                  <button
                    type="button"
                    onClick={handleExportGradebookCsv}
                    disabled={accounts.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/35 hover:border-emerald-400 disabled:opacity-45 text-emerald-200 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Gradebook CSV</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0E1623] overflow-hidden">
                {filteredAttempts.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No mock exam submissions recorded yet. Completed assessments from signed-in
                    students appear here automatically.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#101824] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-2.5">Student ID</th>
                          <th className="px-4 py-2.5">Employer Brief</th>
                          <th className="px-4 py-2.5">Format</th>
                          <th className="px-4 py-2.5">Grade &amp; Score</th>
                          <th className="px-4 py-2.5">Task / Act Bands</th>
                          <th className="px-4 py-2.5">Verification</th>
                          <th className="px-4 py-2.5 text-right">Dossier</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {filteredAttempts.map((att) => {
                          const isEspTask = att.scenarioId.startsWith('esp-19601-');
                          const isModularTask =
                            att.scenarioId === 'csdc-bristol-task1' ||
                            att.scenarioId === 'csdc-bristol-task2' ||
                            att.scenarioId === 'csdc-bristol-task3' ||
                            isEspTask;
                          const verifyUnit = isEspTask
                            ? 'checks'
                            : att.scenarioId === 'csdc-bristol-task2'
                              ? 'fixes'
                              : att.scenarioId === 'csdc-bristol-task3'
                                ? 'stages'
                                : 'probes';
                          const isSelected = selectedAttempt?.attemptId === att.attemptId;
                          return (
                            <tr
                              key={att.attemptId}
                              className={
                                isSelected
                                  ? 'bg-sky-950/35'
                                  : 'hover:bg-[#131E2E]'
                              }
                            >
                              <td className="px-4 py-2.5 font-mono font-semibold text-sky-300">
                                {att.studentId}
                              </td>
                              <td className="px-4 py-2.5 text-slate-200">{att.scenarioTitle}</td>
                              <td className="px-4 py-2.5 text-slate-400">
                                {att.responseFormat === 'written' ? 'Written' : 'Guided'} ·{' '}
                                {att.mode === 'mock' ? 'Mock' : 'Study'}
                              </td>
                              <td className="px-4 py-2.5 font-mono font-semibold text-emerald-300 tabular-nums">
                                {att.grade} ({att.overallPercent}% · {att.totalPoints}/{att.maxPoints})
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-300 tabular-nums">
                                {isModularTask
                                  ? `A B${att.task1aBand} / B B${att.task1bBand} / C B${att.task1cBand}`
                                  : `1a B${att.task1aBand} / 1b B${att.task1bBand} / 1c B${att.task1cBand}`}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-300 tabular-nums">
                                {isModularTask
                                  ? `${att.attacksBlocked}/${att.totalAttacks} ${verifyUnit} · QoC ${att.evidenceBonusPoints}/6`
                                  : `${att.attacksBlocked}/${att.totalAttacks} blocked`}
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <button
                                  type="button"
                                  data-testid={`inspect-script-${att.attemptId}`}
                                  onClick={() => {
                                    soundFx.playClick();
                                    setDossierCopied(false);
                                    setSelectedAttempt(att);
                                  }}
                                  className="px-2.5 py-1 rounded-md border border-sky-500/60 bg-sky-950/40 hover:bg-sky-900/50 hover:border-sky-400 text-[11px] font-semibold text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Inspect Script</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: UK GDPR RETENTION & PURGE */}
          {tab === 'gdpr' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-5 rounded-xl bg-[#0E1623] border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                  <ShieldCheck className="w-5 h-5" />
                  <span>UK GDPR Privacy by Design Safeguards</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  <li>
                    • <strong className="text-slate-100">Data Minimisation (Art. 5(1)(c)):</strong>{' '}
                    Zero student names, college emails, DOBs, or MIS IDs are stored in Firestore.
                  </li>
                  <li>
                    • <strong className="text-slate-100">Pseudonymisation (Art. 32):</strong> Only
                    made-up classroom IDs exist in the cloud; your College Drive sheet holds the
                    offline mapping key.
                  </li>
                  <li>
                    • <strong className="text-slate-100">Forced IAM Rotation:</strong> Students must
                    replace tutor-issued temporary passwords on first login; temporary passwords are
                    never written to Firestore.
                  </li>
                  <li>
                    • <strong className="text-slate-100">Zero-Trust Access Rules:</strong> Students
                    can only read their own active account and immutable mock submissions.
                  </li>
                </ul>
              </div>

              <form
                onSubmit={handlePurgeCohort}
                className="p-5 rounded-xl bg-rose-950/20 border border-rose-800/60 space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                  <ShieldAlert className="w-5 h-5" />
                  <span>Storage Limitation — End-of-Term Cohort Purge</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Permanently deletes all <strong>{accounts.length} student accounts</strong>,
                  directory entries, <strong>{mcqSubmissions.length} Year 1 MCQ submissions</strong>,
                  and <strong>{attempts.length} Year 2 mock exam dossiers</strong> from Firestore.
                  Use this at the end of mock season or academic year.
                </p>

                <div className="space-y-1.5">
                  <label
                    htmlFor="gdpr-purge-confirm"
                    className="block text-xs font-semibold text-rose-200"
                  >
                    Type <span className="font-mono">PURGE</span> to confirm permanent deletion
                  </label>
                  <input
                    id="gdpr-purge-confirm"
                    type="text"
                    value={purgeConfirmText}
                    onChange={(e) => setPurgeConfirmText(e.target.value)}
                    placeholder="PURGE"
                    className="w-full rounded-lg bg-[#0B111A] border border-rose-800/70 px-3.5 py-2 font-mono text-xs uppercase text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-400"
                  />
                </div>

                {purgeResult && (
                  <div className="p-3 rounded-lg bg-emerald-950/35 border border-emerald-700/60 text-xs text-emerald-200">
                    {purgeResult}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={purging || purgeConfirmText.trim().toUpperCase() !== 'PURGE'}
                  className="w-full py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{purging ? 'Purging Cloud Records...' : 'Permanently Wipe Cohort Data'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Full-Visibility Student Script Inspector Overlay */}
      {selectedAttempt && (() => {
        const isEspTask = selectedAttempt.scenarioId.startsWith('esp-19601-');
        const isModularTask =
          selectedAttempt.scenarioId === 'csdc-bristol-task1' ||
          selectedAttempt.scenarioId === 'csdc-bristol-task2' ||
          selectedAttempt.scenarioId === 'csdc-bristol-task3' ||
          isEspTask;
        const modularVerifyTitle = isEspTask
          ? 'Practice ESP Verification'
          : selectedAttempt.scenarioId === 'csdc-bristol-task2'
            ? 'QoC & Fixes Verified'
            : selectedAttempt.scenarioId === 'csdc-bristol-task3'
              ? 'QoC & Incident Stages'
              : 'QoC & Packet Probes';
        const modularVerifyMetric = isEspTask
          ? `Checks: ${selectedAttempt.attacksBlocked}/${selectedAttempt.totalAttacks} met`
          : selectedAttempt.scenarioId === 'csdc-bristol-task2'
            ? `Fixes: ${selectedAttempt.attacksBlocked}/${selectedAttempt.totalAttacks} verified`
            : selectedAttempt.scenarioId === 'csdc-bristol-task3'
              ? `Stages: ${selectedAttempt.attacksBlocked}/${selectedAttempt.totalAttacks} optimal`
              : `Probes: ${selectedAttempt.attacksBlocked}/${selectedAttempt.totalAttacks} passed`;
        const submittedDate = new Date(selectedAttempt.createdAtMs).toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const scriptText = selectedAttempt.dossierText?.trim() ?? '';
        const handleDownloadScript = () => {
          soundFx.playClick();
          const content =
            scriptText ||
            `Student ID: ${selectedAttempt.studentId}\nBrief: ${selectedAttempt.scenarioTitle}\nGrade: ${selectedAttempt.grade} (${selectedAttempt.overallPercent}%)\n(No full script body was recorded for this attempt.)`;
          const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${selectedAttempt.studentId}_${selectedAttempt.scenarioId}_${new Date(selectedAttempt.createdAtMs).toISOString().slice(0, 10)}.txt`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        };

        return (
          <div
            className="fixed inset-0 z-[60] bg-[#03060C]/85 flex items-center justify-center p-4 md:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="script-inspector-title"
            data-testid="tutor-script-inspector"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedAttempt(null);
              }
            }}
          >
            <div className="w-full max-w-5xl max-h-[88vh] bg-[#0F1826] border border-sky-500/60 rounded-xl shadow-2xl flex flex-col overflow-hidden">
              {/* Inspector Header */}
              <div className="px-5 py-4 border-b border-slate-800 bg-[#142032] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200">
                      {selectedAttempt.studentId}
                    </span>
                    <h3
                      id="script-inspector-title"
                      className="font-display text-base font-bold text-slate-100 truncate"
                    >
                      {selectedAttempt.scenarioTitle}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Submitted {submittedDate} ·{' '}
                    {selectedAttempt.mode === 'mock' ? 'Timed Mock' : 'Study Mode'} ·{' '}
                    {selectedAttempt.responseFormat === 'written'
                      ? 'Written Exam Mode'
                      : 'Guided Options'}{' '}
                    · Duration {formatTimeRemaining(selectedAttempt.elapsedSeconds)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadScript}
                    className="px-3 py-1.5 rounded-lg border border-emerald-600/60 bg-emerald-950/40 hover:border-emerald-400 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .txt</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(scriptText);
                        setDossierCopied(true);
                        window.setTimeout(() => setDossierCopied(false), 2000);
                      } catch {
                        // Ignore clipboard restriction
                      }
                    }}
                    disabled={!scriptText}
                    className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#152030] hover:border-sky-400 disabled:opacity-45 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {dossierCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{dossierCopied ? 'Copied' : 'Copy Full Script'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setSelectedAttempt(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </button>
                </div>
              </div>

              {/* Structured KPI Summary Bar */}
              <div className="px-5 py-3 border-b border-slate-800 bg-[#0C1420] grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
                <div className="p-2.5 rounded-lg bg-[#121D2E] border border-slate-800">
                  <div className="text-[10px] font-mono uppercase text-slate-400">Overall Grade</div>
                  <div className="font-mono text-sm font-bold text-emerald-300 mt-0.5 tabular-nums">
                    {selectedAttempt.grade} · {selectedAttempt.overallPercent}%
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {selectedAttempt.totalPoints} / {selectedAttempt.maxPoints} pts
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#121D2E] border border-slate-800">
                  <div className="text-[10px] font-mono uppercase text-slate-400">
                    {isModularTask ? 'Activity A / B / C' : 'Task 1a / 1b / 1c'}
                  </div>
                  <div className="font-mono text-xs font-semibold text-sky-200 mt-1 tabular-nums">
                    {isModularTask
                      ? `A: B${selectedAttempt.task1aBand} (${selectedAttempt.task1aPercent}%) · B: B${selectedAttempt.task1bBand} (${selectedAttempt.task1bPercent}%)`
                      : `1a: B${selectedAttempt.task1aBand} (${selectedAttempt.task1aPercent}%) · 1b: B${selectedAttempt.task1bBand} (${selectedAttempt.task1bPercent}%)`}
                  </div>
                  <div className="font-mono text-xs font-semibold text-amber-200 tabular-nums">
                    {isModularTask
                      ? `C: B${selectedAttempt.task1cBand} (${selectedAttempt.task1cPercent}%)`
                      : `1c: B${selectedAttempt.task1cBand} (${selectedAttempt.task1cPercent}%)`}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#121D2E] border border-slate-800">
                  <div className="text-[10px] font-mono uppercase text-slate-400">
                    {isModularTask ? modularVerifyTitle : 'Red Team & Bonuses'}
                  </div>
                  <div className="font-mono text-xs font-semibold text-purple-200 mt-1 tabular-nums">
                    {isModularTask
                      ? `QoC: ${selectedAttempt.evidenceBonusPoints}/6 marks`
                      : `Red Team: ${selectedAttempt.attacksBlocked}/${selectedAttempt.totalAttacks} blocked`}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {isModularTask
                      ? modularVerifyMetric
                      : `Sleuth +${selectedAttempt.evidenceBonusPoints} · Pushback +${selectedAttempt.pushbackBonusPoints}`}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#121D2E] border border-slate-800">
                  <div className="text-[10px] font-mono uppercase text-slate-400">
                    Script Record Size
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-100 mt-0.5 tabular-nums">
                    {scriptText ? `${scriptText.split('\n').length} lines` : 'Empty'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {scriptText ? `${scriptText.length.toLocaleString()} chars` : 'No script body'}
                  </div>
                </div>
              </div>

              {/* Full Student Answers & Examiner Feedback Body */}
              <div className="flex-1 overflow-y-auto p-5 bg-[#080D15]">
                {scriptText ? (
                  <pre
                    data-testid="tutor-script-content"
                    className="p-4 rounded-lg bg-[#0B121D] border border-slate-800 text-xs font-mono text-slate-100 whitespace-pre-wrap leading-relaxed select-text"
                  >
                    {scriptText}
                  </pre>
                ) : (
                  <div className="p-8 rounded-lg bg-[#0B121D] border border-amber-700/40 text-center space-y-2">
                    <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto" />
                    <div className="text-sm font-semibold text-slate-100">
                      No written script body was attached to this record
                    </div>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Only the summary band scores above are stored on this attempt. New completed
                      attempts automatically save every student answer, CLI transcript, and examiner
                      feedback here.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
