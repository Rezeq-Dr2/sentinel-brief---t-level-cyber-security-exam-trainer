import { useEffect, useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Clock,
  Compass,
  FileSearch,
  FileSignature,
  FolderOpen,
  GraduationCap,
  Home,
  KeyRound,
  Layers,
  ListChecks,
  LogOut,
  Menu,
  PenLine,
  PenTool,
  Play,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  ExamTimerPreset,
  GameMode,
  ResponseFormat,
  SavedExamDraft,
  SavedScenarioProgress,
  Scenario,
} from '../game/types';
import { ActiveSession } from '../game/cloudService';
import { ExtraTimePct } from '../game/accessibility';
import { ESP_19601_META, EspTaskKey } from '../game/espMoseyData';
import { McqQuiz, McqSubmission, YearGroup } from '../game/mcqTypes';
import { formatCurrencyGbp, formatTimeRemaining } from '../game/scoring';
import { soundFx } from '../game/sound';
import { SentinelEmblem } from './NodeIcon';
import { Year1QuizHub } from './Year1QuizHub';

const TIMER_PRESETS: { seconds: ExamTimerPreset; shortLabel: string; label: string }[] = [
  { seconds: 900, shortLabel: '15m', label: '15m Quick Drill' },
  { seconds: 3600, shortLabel: '60m', label: '60m Lesson Block' },
  { seconds: 10800, shortLabel: '3h', label: '3h Exam Block' },
  { seconds: 18000, shortLabel: '5h', label: '5h Full T-Level Exam' },
];

type HubPage = 'home' | 'esp-19601' | 'os-tasks' | 'extended-case' | 'quick-drills';
type ObjectiveFilter = 'all' | 'PO1' | 'PO2' | 'PO3';
type EspBranchFilter = 'all' | 'pretask' | 'london' | 'warwick' | 'york';
type DifficultyFilter = 'all' | 'Standard' | 'Intermediate' | 'Advanced';

interface TitleScreenProps {
  activeYear: YearGroup | null;
  isYearLocked: boolean;
  onSelectYear: (year: YearGroup | null) => void;
  year1Quizzes: McqQuiz[];
  year1Submissions: McqSubmission[];
  year1Loading: boolean;
  year1Error?: string;
  onRefreshYear1Quizzes: () => void;
  onStartMcqQuiz: (quiz: McqQuiz, nextAttemptNumber: number) => void;
  onReviewMcqSubmission: (quiz: McqQuiz, submission: McqSubmission) => void;
  onOpenCa7SimLab?: () => void;
  scenarios: Scenario[];
  selectedScenarioId: string;
  mode: GameMode;
  responseFormat: ResponseFormat;
  timerLimitSeconds: ExamTimerPreset;
  savedProgress: Record<string, SavedScenarioProgress>;
  savedDrafts: Record<string, SavedExamDraft>;
  session: ActiveSession;
  onSelectScenario: (id: string) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectResponseFormat: (format: ResponseFormat) => void;
  onSelectTimerLimit: (seconds: ExamTimerPreset) => void;
  onStart: (scenarioId?: string) => void;
  onResumeDraft: (scenarioId: string) => void;
  onOpenFieldGuide: () => void;
  onOpenStudentGuide: () => void;
  onOpenExaminerMode: () => void;
  onOpenTask1Design: () => void;
  hasTask1DesignDraft: boolean;
  task1DesignProgress?: SavedScenarioProgress;
  onOpenTask2Mock: () => void;
  hasTask2Draft: boolean;
  task2Progress?: SavedScenarioProgress;
  onOpenTask3Mock: () => void;
  hasTask3Draft: boolean;
  task3Progress?: SavedScenarioProgress;
  onOpenEspTask: (taskKey: EspTaskKey) => void;
  hasEspDraft: boolean;
  onOpenStudentLogin: () => void;
  onOpenTutorLogin: () => void;
  onOpenTutorConsole: () => void;
  onSignOut: () => void;
  extraTimePct?: ExtraTimePct;
  onOpenAccessibility?: () => void;
}

const TITLE_BG_PATH = '/src/assets/images/title_bg_1796656916827.jpg';

export function TitleScreen({
  activeYear,
  isYearLocked,
  onSelectYear,
  year1Quizzes,
  year1Submissions,
  year1Loading,
  year1Error,
  onRefreshYear1Quizzes,
  onStartMcqQuiz,
  onReviewMcqSubmission,
  onOpenCa7SimLab,
  scenarios,
  selectedScenarioId,
  mode,
  responseFormat,
  timerLimitSeconds,
  savedProgress,
  savedDrafts,
  session,
  onSelectScenario,
  onSelectMode,
  onSelectResponseFormat,
  onSelectTimerLimit,
  onStart,
  onResumeDraft,
  onOpenFieldGuide,
  onOpenStudentGuide,
  onOpenExaminerMode,
  onOpenTask1Design,
  hasTask1DesignDraft,
  task1DesignProgress,
  onOpenTask2Mock,
  hasTask2Draft,
  task2Progress,
  onOpenTask3Mock,
  hasTask3Draft,
  task3Progress,
  onOpenEspTask,
  hasEspDraft,
  onOpenStudentLogin,
  onOpenTutorLogin,
  onOpenTutorConsole,
  onSignOut,
  extraTimePct = 0,
  onOpenAccessibility,
}: TitleScreenProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activePage, setActivePage] = useState<HubPage>('home');
  const [objectiveFilter, setObjectiveFilter] = useState<ObjectiveFilter>('all');
  const [espBranchFilter, setEspBranchFilter] = useState<EspBranchFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');
  const [sideMenuOpen, setSideMenuOpen] = useState(false);

  // Reset Year 2 subpage back to home whenever year switches
  useEffect(() => {
    setActivePage('home');
    setSideMenuOpen(false);
  }, [activeYear]);

  const activeTimerPreset =
    TIMER_PRESETS.find((t) => t.seconds === timerLimitSeconds) ?? TIMER_PRESETS[0];

  const examScenarios = scenarios.filter((s) => s.tier === 'exam');
  const drillScenarios = scenarios.filter((s) => s.tier !== 'exam');
  const filteredDrills =
    difficultyFilter === 'all'
      ? drillScenarios
      : drillScenarios.filter((s) => s.difficulty === difficultyFilter);

  const navigateTo = (
    page: HubPage,
    objective: ObjectiveFilter = 'all',
    espBranch: EspBranchFilter = 'all'
  ) => {
    soundFx.playClick();
    setActivePage(page);
    setObjectiveFilter(objective);
    setEspBranchFilter(espBranch);
    if (page === 'quick-drills') {
      setDifficultyFilter('all');
    }
    setSideMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const espTaskList: {
    key: EspTaskKey;
    branch: EspBranchFilter;
    accent: 'violet' | 'sky' | 'emerald' | 'amber' | 'rose';
    highlights: string[];
  }[] = [
    {
      key: 'pretask',
      branch: 'pretask',
      accent: 'violet',
      highlights: [
        'Bramwell & Crest Heritage Ltd overview (Manchester, Bath & Durham)',
        'Hardware, software, VLAN & staff profile pre-release context',
        'Structured preparation checklist before Tasks 1–4b',
      ],
    },
    {
      key: 'task1',
      branch: 'london',
      accent: 'sky',
      highlights: [
        '16-task Manchester Gantt chart (Days 1–52) & 5-specialist staffing table',
        'Live 3-year profit forecast & £135,000 budget validation',
        'Executive Project Proposal & risks/assumptions justification',
      ],
    },
    {
      key: 'task2',
      branch: 'warwick',
      accent: 'emerald',
      highlights: [
        'Fix Bath VLAN 15/25/35/45 switch ports & WPA2-AES WAP security',
        'Disable unencrypted HTTP & disguise all 9 staff FTP accounts/rights',
        'Structured 4-column Practice Test Log documentation',
      ],
    },
    {
      key: 'task3',
      branch: 'warwick',
      accent: 'sky',
      highlights: [
        'Interactive zoomable Bath Branch Network Plan diagram',
        '7-step Process audit: threats, vulnerabilities & GDPR/DPA 2018',
        'Structured 3-column Security Plan mitigations template',
      ],
    },
    {
      key: 'task4a',
      branch: 'york',
      accent: 'amber',
      highlights: [
        'Dedicated Durham Visitor Kiosk switch (2 PCs, 2 Kiosks, 4 Café tablets)',
        'Port-security, Firewall threat rules & scalable RFC 1918 IP plan',
        'Interactive Durham Cisco IOS CLI lab & configuration verification',
      ],
    },
    {
      key: 'task4b',
      branch: 'york',
      accent: 'rose',
      highlights: [
        'Read-only Task 4a Durham evidence viewer (no edits permitted)',
        'Evaluate how well solution meets Durham security requirements',
        'Justified further-development recommendations with specific examples',
      ],
    },
  ];

  const filteredEspTasks =
    espBranchFilter === 'all'
      ? espTaskList
      : espTaskList.filter((item) => item.branch === espBranchFilter);

  // Close auto-hide drawer on Escape
  useEffect(() => {
    if (!sideMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSideMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sideMenuOpen]);

  const showTask1 = objectiveFilter === 'all' || objectiveFilter === 'PO1';
  const showTask2 = objectiveFilter === 'all' || objectiveFilter === 'PO2';
  const showTask3 = objectiveFilter === 'all' || objectiveFilter === 'PO3';

  const hasAnySavedDraft =
    hasEspDraft ||
    hasTask1DesignDraft ||
    hasTask2Draft ||
    hasTask3Draft ||
    Object.keys(savedDrafts).length > 0;

  const renderAssessmentModeControls = () => (
    <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
      <div
        className="inline-flex items-center p-1 rounded-lg bg-[#121B28] border border-slate-700/80"
        role="group"
        aria-label="Assessment Mode"
      >
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onSelectMode('study');
          }}
          aria-pressed={mode === 'study'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            mode === 'study'
              ? 'bg-sky-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>Study Mode</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onSelectMode('mock');
          }}
          aria-pressed={mode === 'mock'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            mode === 'mock'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Timed Mock</span>
        </button>
      </div>
      <span className="text-xs text-slate-400">
        {mode === 'study'
          ? 'Live checklists, QoC Coach & CLI hints enabled'
          : `Independent exam conditions · ${activeTimerPreset.label}`}
      </span>
    </div>
  );

  const renderTimerPresets = () =>
    mode === 'mock' ? (
      <div
        className="mt-4 inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-[#101824] border border-amber-500/40 self-start"
        role="group"
        aria-label="Timed Mock Duration"
        data-testid="timer-preset-group"
      >
        <span className="px-2 text-[11px] font-mono uppercase tracking-wider text-amber-300">
          Exam Countdown ({activeTimerPreset.shortLabel}):
        </span>
        {TIMER_PRESETS.map((preset) => {
          const selected = timerLimitSeconds === preset.seconds;
          return (
            <button
              key={preset.seconds}
              type="button"
              onClick={() => {
                soundFx.playClick();
                onSelectTimerLimit(preset.seconds);
              }}
              aria-pressed={selected}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                selected
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    ) : null;

  const renderFormatToggle = () => (
    <div
      className="inline-flex items-center p-0.5 rounded-lg bg-[#121B28] border border-slate-700/80"
      role="group"
      aria-label="Topology Answer Format"
    >
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
          onSelectResponseFormat('guided');
        }}
        aria-pressed={responseFormat === 'guided'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          responseFormat === 'guided'
            ? 'bg-slate-200 text-slate-950'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        <ListChecks className="w-3.5 h-3.5" />
        <span>Guided</span>
      </button>
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
          onSelectResponseFormat('written');
        }}
        aria-pressed={responseFormat === 'written'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          responseFormat === 'written'
            ? 'bg-emerald-400 text-slate-950'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        <PenLine className="w-3.5 h-3.5" />
        <span>Written</span>
      </button>
    </div>
  );

  const navLinkClass = (isActive: boolean) =>
    `text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b-2 ${
      isActive
        ? 'text-sky-300 border-sky-400'
        : 'text-slate-300 hover:text-white border-transparent hover:border-slate-600'
    }`;

  return (
    <div className="relative min-h-screen w-full overflow-x-clip flex flex-col justify-between bg-[#0B111A]">
      {/* Illustrated Key-Art Backdrop with Symmetrical Vignette */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
        {!failedImages['title_bg'] && (
          <img
            src={TITLE_BG_PATH}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setFailedImages((prev) => ({ ...prev, title_bg: true }))}
            className="w-full h-full object-cover object-center opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B111A]/82 via-[#0B111A]/85 to-[#0B111A]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(11,17,26,0.48)_0%,rgba(11,17,26,0.96)_100%)]" />
      </div>

      {/* SINGLE-ROW STICKY TOP NAVIGATION HEADER */}
      <header className="sticky top-0 z-30 w-full border-b border-slate-800/80 bg-[#0B111A]/92 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-6">
          {/* Zone 1 (Left): Auto-Hide Side Menu Trigger + Brand Lockup */}
          <div className="flex items-center gap-3 shrink-0">
            {activeYear !== null && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setSideMenuOpen((open) => !open);
                }}
                aria-expanded={sideMenuOpen}
                aria-controls="sentinel-side-drawer"
                aria-label="Open navigation menu"
                data-testid="open-side-menu-btn"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                if (!isYearLocked && activeYear !== null && activePage === 'home') {
                  onSelectYear(null);
                } else {
                  navigateTo('home');
                }
              }}
              data-testid="brand-home-btn"
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer text-left"
            >
              <SentinelEmblem className="w-8 h-8 shrink-0" />
              <span className="font-display text-lg font-bold tracking-tight text-slate-50">
                Sentinel Brief
              </span>
              {activeYear && (
                <span
                  className={`hidden sm:inline font-mono text-[11px] font-semibold uppercase tracking-wider ${
                    activeYear === 'year1' ? 'text-emerald-400' : 'text-sky-400'
                  }`}
                >
                  · {activeYear === 'year1' ? 'Year 1' : 'Year 2'}
                </span>
              )}
            </button>
          </div>

          {/* Zone 2 (Center): Year-Scoped Primary Navigation */}
          {activeYear === 'year1' && (
            <nav
              aria-label="Year 1 Navigation"
              className="hidden lg:flex items-center gap-6"
            >
              <button
                type="button"
                onClick={() => navigateTo('home')}
                data-testid="nav-y1-quizzes-btn"
                className="text-sm font-medium text-emerald-300 border-b-2 border-emerald-400 py-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Year 1 MCQ Quizzes
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onOpenStudentGuide();
                }}
                data-testid="nav-y1-guide-btn"
                className="text-sm font-medium text-slate-300 hover:text-white border-b-2 border-transparent hover:border-slate-600 py-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                How to Use (Year 1)
              </button>
              {!isYearLocked && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onSelectYear('year2');
                  }}
                  data-testid="switch-to-year2-btn"
                  className="text-xs font-semibold text-slate-400 hover:text-sky-300 border border-slate-700 hover:border-sky-500/60 px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Switch to Year 2
                </button>
              )}
            </nav>
          )}

          {activeYear === 'year2' && (
            <nav
              aria-label="Primary Assessment Navigation"
              className="hidden lg:flex items-center gap-5 xl:gap-6"
            >
              <button
                type="button"
                onClick={() => navigateTo('home')}
                data-testid="nav-home-btn"
                className={navLinkClass(activePage === 'home')}
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => navigateTo('esp-19601')}
                data-testid="nav-esp-19601-btn"
                className={navLinkClass(activePage === 'esp-19601')}
              >
                Practice ESP
              </button>
              <button
                type="button"
                onClick={() => navigateTo('os-tasks')}
                data-testid="nav-os-tasks-btn"
                className={navLinkClass(activePage === 'os-tasks')}
              >
                OS Tasks 1–3
              </button>
              <button
                type="button"
                onClick={() => navigateTo('extended-case')}
                data-testid="nav-extended-case-btn"
                className={navLinkClass(activePage === 'extended-case')}
              >
                Case Study
              </button>
              <button
                type="button"
                onClick={() => navigateTo('quick-drills')}
                data-testid="nav-quick-drills-btn"
                className={navLinkClass(activePage === 'quick-drills')}
              >
                Quick Drills
              </button>
              <button
                type="button"
                onClick={onOpenExaminerMode}
                data-testid="open-examiner-mode-btn"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-300/90 hover:text-rose-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-rose-400/70"
              >
                <PenTool className="w-3.5 h-3.5 text-rose-400" />
                <span>Be the Examiner</span>
              </button>
              {!isYearLocked && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onSelectYear('year1');
                  }}
                  data-testid="switch-to-year1-btn"
                  className="text-xs font-semibold text-slate-400 hover:text-emerald-300 border border-slate-700 hover:border-emerald-500/60 px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Switch to Year 1
                </button>
              )}
            </nav>
          )}

          {/* Zone 3 (Right): Account & Classroom Actions */}
          <div className="flex items-center gap-3 shrink-0">
            {onOpenAccessibility && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onOpenAccessibility();
                }}
                data-testid="open-a11y-btn"
                title="Accessibility & Exam Extra Time"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#121B28] hover:border-sky-400 text-slate-200 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Accessibility className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">
                  Access{extraTimePct > 0 ? ` (+${extraTimePct}%)` : ''}
                </span>
              </button>
            )}
            {session.role === 'guest' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenTutorLogin();
                  }}
                  data-testid="open-tutor-login-btn"
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  <span>Tutor Admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenStudentLogin();
                  }}
                  data-testid="open-student-login-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Student Sign-In</span>
                </button>
              </>
            )}

            {session.role === 'student' && (
              <>
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300 whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{session.account.studentId}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onSignOut();
                  }}
                  data-testid="sign-out-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            )}

            {session.role === 'tutor' && (
              <>
                <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-slate-400 whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-slate-200">{session.email}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenTutorConsole();
                  }}
                  data-testid="open-tutor-console-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Tutor Console</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onSignOut();
                  }}
                  data-testid="sign-out-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* AUTO-HIDE SLIDE-OUT SIDE NAVIGATION DRAWER */}
      {sideMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Assessment & Study Navigation Menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={() => setSideMenuOpen(false)}
          />
          <aside
            id="sentinel-side-drawer"
            data-testid="side-menu-drawer"
            className="relative z-10 w-80 max-w-[85vw] h-full bg-[#0F1724] border-r border-slate-800 flex flex-col justify-between p-5 overflow-y-auto"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="flex items-center gap-2.5 cursor-pointer"
                >
                  <SentinelEmblem className="w-7 h-7 shrink-0" />
                  <span className="font-display text-base font-bold text-slate-50">
                    Sentinel Brief
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSideMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Content: Year 1 ONLY when activeYear === 'year1' */}
              {activeYear === 'year1' ? (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                      Year 1 · Multiple-Choice Portal
                    </div>
                    <button
                      type="button"
                      onClick={() => setSideMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm bg-emerald-500/15 text-emerald-300 font-semibold cursor-pointer"
                    >
                      <BookOpenCheck className="w-4 h-4 shrink-0" />
                      <span>Year 1 MCQ Quizzes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSideMenuOpen(false);
                        onOpenStudentGuide();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm text-slate-200 hover:bg-slate-800/70 hover:text-white cursor-pointer"
                    >
                      <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>How to Use (Year 1)</span>
                    </button>
                  </div>

                  {!isYearLocked && (
                    <div className="space-y-1 pt-4 border-t border-slate-800/80">
                      <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                        Year Switcher
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSideMenuOpen(false);
                          onSelectYear('year2');
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-slate-800/70 hover:text-sky-300 cursor-pointer"
                      >
                        <span>Switch to Year 2 Suite</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSideMenuOpen(false);
                          onSelectYear(null);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-400 hover:bg-slate-800/70 hover:text-white cursor-pointer"
                      >
                        <span>Year Selector Landing</span>
                        <Home className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Drawer Section 1: Year 2 Main Pages */}
                  <div className="space-y-1">
                    <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                      Year 2 Assessments by Track &amp; Length
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('home')}
                      data-testid="drawer-nav-home"
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                        activePage === 'home'
                          ? 'bg-sky-500/15 text-sky-300 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`}
                    >
                      <Home className="w-4 h-4 shrink-0" />
                      <span>Year 2 Home</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('esp-19601')}
                      data-testid="drawer-nav-esp-19601"
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                        activePage === 'esp-19601'
                          ? 'bg-indigo-500/20 text-indigo-200 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <FileSignature className="w-4 h-4 text-indigo-400 shrink-0" />
                        <span>Practice ESP</span>
                      </span>
                      <span className="text-xs font-mono text-indigo-300">89 Marks</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('os-tasks')}
                      data-testid="drawer-nav-os-tasks"
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                        activePage === 'os-tasks'
                          ? 'bg-sky-500/15 text-sky-300 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Shield className="w-4 h-4 text-sky-400 shrink-0" />
                        <span>OS Tasks 1–3</span>
                      </span>
                      <span className="text-xs font-mono text-slate-400">PO1–PO3</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('extended-case')}
                      data-testid="drawer-nav-extended-case"
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                        activePage === 'extended-case'
                          ? 'bg-amber-500/15 text-amber-300 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Extended Case Study</span>
                      </span>
                      <span className="text-xs font-mono text-slate-400">3–5h</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('quick-drills')}
                      data-testid="drawer-nav-quick-drills"
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                        activePage === 'quick-drills'
                          ? 'bg-emerald-500/15 text-emerald-300 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Quick Lesson Drills</span>
                      </span>
                      <span className="text-xs font-mono text-slate-400">15–25m</span>
                    </button>
                  </div>

                  {/* Drawer Section 2: Jump by Exam Component / Objective */}
                  <div className="space-y-1 pt-4 border-t border-slate-800/80">
                    <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                      Practice ESP · Bramwell &amp; Crest
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('esp-19601', 'all', 'london')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Manchester · Project Plan &amp; Budget</span>
                      <span className="font-mono text-sky-400">Task 1</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('esp-19601', 'all', 'warwick')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Bath · Defects &amp; Security Plan</span>
                      <span className="font-mono text-emerald-400">Tasks 2–3</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('esp-19601', 'all', 'york')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Durham · Build &amp; Evaluation</span>
                      <span className="font-mono text-amber-400">Tasks 4a–4b</span>
                    </button>
                  </div>

                  <div className="space-y-1 pt-4 border-t border-slate-800/80">
                    <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                      OS By Performance Outcome
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('os-tasks', 'PO1')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>PO1 · Security Design &amp; Risk</span>
                      <span className="font-mono text-sky-400">Task 1</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('os-tasks', 'PO2')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>PO2 · Defects, Patching &amp; Policy</span>
                      <span className="font-mono text-emerald-400">Task 2</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('os-tasks', 'PO3')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>PO3 · Incident Response &amp; DR</span>
                      <span className="font-mono text-amber-400">Task 3</span>
                    </button>
                  </div>

                  {/* Drawer Section 3: Study & Examiner Tools */}
                  <div className="space-y-1 pt-4 border-t border-slate-800/80">
                    <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                      Reference &amp; Examiner Tools
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSideMenuOpen(false);
                        onOpenExaminerMode();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <PenTool className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>Be the Examiner</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSideMenuOpen(false);
                        onOpenFieldGuide();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
                      <span>Field Guide</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSideMenuOpen(false);
                        onOpenStudentGuide();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>How to Use (Year 2)</span>
                    </button>
                  </div>

                  {!isYearLocked && (
                    <div className="space-y-1 pt-4 border-t border-slate-800/80">
                      <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                        Year Switcher
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSideMenuOpen(false);
                          onSelectYear('year1');
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-slate-800/70 hover:text-emerald-300 cursor-pointer"
                      >
                        <span>Switch to Year 1 Quizzes</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSideMenuOpen(false);
                          onSelectYear(null);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-400 hover:bg-slate-800/70 hover:text-white cursor-pointer"
                      >
                        <span>Year Selector Landing</span>
                        <Home className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Drawer Footer: Account Status */}
            <div className="pt-4 border-t border-slate-800 space-y-2.5">
              <div className="text-xs text-slate-400">
                {session.role === 'student' ? (
                  <span className="text-emerald-300 font-mono">
                    Signed in: {session.account.studentId} · Cloud Sync Active
                  </span>
                ) : session.role === 'tutor' ? (
                  <span className="text-amber-300">Tutor Admin · {session.email}</span>
                ) : (
                  <span>Guest Mode · Local browser storage</span>
                )}
              </div>
              {session.role === 'guest' && (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSideMenuOpen(false);
                      onOpenStudentLogin();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Student ID Sign-In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSideMenuOpen(false);
                      onOpenTutorLogin();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-700 hover:border-amber-400/70 text-slate-200 text-xs font-medium cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    <span>Tutor Admin Sign-In</span>
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 0: MULTI-YEAR ROOT SELECTOR LANDING (UNAUTHENTICATED / TUTOR)    */}
      {/* ===================================================================== */}
      {activeYear === null && (
        <main
          data-testid="year-selector-landing"
          className="relative z-10 w-full max-w-[1040px] mx-auto px-6 md:px-10 py-10 md:py-14 flex-1 flex flex-col items-center justify-center text-center"
        >
          <div className="flex flex-col items-center max-w-2xl mx-auto">
            <SentinelEmblem className="w-14 h-14 mb-4" />
            <p className="text-xs md:text-sm font-mono uppercase tracking-[0.14em] text-sky-300">
              T-Level Digital Support &amp; Security · Years 1 &amp; 2
            </p>
            <h1 className="mt-2 font-display text-4xl md:text-5xl font-bold tracking-tight text-slate-50 leading-tight text-balance">
              Sentinel Brief
            </h1>
            <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed text-balance">
              An automated practice platform for T-Level Digital Support &amp; Security. Choose your
              study year below, or sign in with your Student ID to open your cohort portal
              automatically.
            </p>
          </div>

          {/* Year 1 & Year 2 Selector Cards */}
          <div className="w-full max-w-4xl mt-8 grid grid-cols-1 md:grid-cols-2 gap-5 text-left">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onSelectYear('year1');
              }}
              data-testid="select-year1-card"
              className="group text-left rounded-2xl border border-emerald-500/40 bg-[#101A26]/95 hover:border-emerald-400 hover:bg-[#13222E] p-7 transition-all cursor-pointer flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Year 1 · Core Programme
                  </span>
                  <BookOpenCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-50">
                  Year 1 — Core Foundations
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  An automated practice platform supporting Year 1 T-Level Digital Support &amp;
                  Security learners across core digital, networking, security, and regulatory
                  foundations.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-sm font-semibold text-emerald-300 group-hover:text-emerald-200">
                <span>Enter Year 1 Portal</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onSelectYear('year2');
              }}
              data-testid="select-year2-card"
              className="group text-left rounded-2xl border border-sky-500/40 bg-[#101825]/95 hover:border-sky-400 hover:bg-[#132030] p-7 transition-all cursor-pointer flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-400">
                    Year 2 · Specialism Programme
                  </span>
                  <Shield className="w-5 h-5 text-sky-400 shrink-0" />
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-50">
                  Year 2 — Cyber Security Specialism
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  An automated practice platform for Year 2 T-Level Digital Support &amp; Security
                  learners developing applied cyber security and occupational specialism skills.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-sm font-semibold text-sky-300 group-hover:text-sky-200">
                <span>Enter Year 2 Portal</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          </div>

          {/* Account Shortcuts below Selector Cards */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {session.role === 'guest' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenStudentLogin();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Sign In with Student ID (Year 1 or Year 2)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenTutorLogin();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 bg-[#121B28]/85 hover:border-amber-400 text-slate-200 hover:text-white font-medium text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-4 h-4 text-amber-400" />
                  <span>Tutor Admin Sign-In</span>
                </button>
              </>
            )}
            {session.role === 'tutor' && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onOpenTutorConsole();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4" />
                <span>Open Tutor Console (Student IDs &amp; Year 1 MCQ Studio)</span>
              </button>
            )}
          </div>
        </main>
      )}

      {/* ===================================================================== */}
      {/* VIEW 0B: YEAR 1 DEDICATED MCQ QUIZ HUB                                */}
      {/* ===================================================================== */}
      {activeYear === 'year1' && (
        <main className="relative z-10 w-full flex-1">
          <Year1QuizHub
            quizzes={year1Quizzes}
            submissions={year1Submissions}
            loading={year1Loading}
            loadError={year1Error}
            isGuest={session.role === 'guest'}
            isTutorPreview={session.role === 'tutor'}
            studentIdLabel={session.role === 'student' ? session.account.studentId : undefined}
            onStartQuiz={onStartMcqQuiz}
            onReviewSubmission={onReviewMcqSubmission}
            onRefresh={onRefreshYear1Quizzes}
            onOpenHowToUse={onOpenStudentGuide}
            onOpenStudentLogin={onOpenStudentLogin}
            onOpenTutorConsole={session.role === 'tutor' ? onOpenTutorConsole : undefined}
            onOpenCa7SimLab={onOpenCa7SimLab}
          />
        </main>
      )}

      {/* ===================================================================== */}
      {/* VIEW 1: YEAR 2 CLEAN CENTERED LANDING PAGE (HOME)                     */}
      {/* ===================================================================== */}
      {activeYear === 'year2' && activePage === 'home' && (
        <main
          data-testid="landing-home-view"
          className="relative z-10 w-full max-w-[1040px] mx-auto px-6 md:px-10 py-8 md:py-10 flex-1 flex flex-col items-center justify-center text-center"
        >
          {/* Centered Brand Emblem & Hero Copy */}
          <div className="flex flex-col items-center max-w-2xl mx-auto">
            <SentinelEmblem className="w-14 h-14 mb-4" />
            <p className="text-xs md:text-sm font-medium text-sky-300 tracking-wide">
              Year 2 · T-Level Digital Support &amp; Security · Practice ESP &amp; Occupational Specialism
            </p>
            <h1 className="mt-2 font-display text-4xl md:text-5xl font-bold tracking-tight text-slate-50 leading-tight text-balance">
              Sentinel Brief · Year 2
            </h1>
            <p className="mt-3.5 text-sm md:text-base text-slate-300 leading-relaxed text-balance">
              Prepare for controlled-assessment conditions across the{' '}
              <strong className="text-slate-100 font-semibold">
                Practice Employer Set Project (Bramwell &amp; Crest Heritage Ltd)
              </strong>{' '}
              and{' '}
              <strong className="text-slate-100 font-semibold">
                Occupational Specialism Tasks 1–3
              </strong>
              . Use the navigation bar or side menu to enter any assessment track by task,
              objective, or session length.
            </p>

            {/* Primary Centered Action */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setSideMenuOpen(true);
                }}
                data-testid="landing-open-menu-cta"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Menu className="w-4 h-4" />
                <span>Choose an Assessment</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {session.role === 'guest' && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenStudentLogin();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-700 bg-[#121B28]/85 hover:border-slate-500 text-slate-200 hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4 text-sky-400" />
                  <span>Student ID Sign-In</span>
                </button>
              )}

              {session.role === 'tutor' && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenTutorConsole();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-amber-500/50 bg-[#1A1814]/85 hover:border-amber-400 text-amber-200 hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-4 h-4 text-amber-400" />
                  <span>Open Tutor Console</span>
                </button>
              )}
            </div>

            {/* Quiet Session & Draft Status Line */}
            <p className="mt-3.5 text-xs text-slate-400">
              {session.role === 'student'
                ? `Signed in as ${session.account.studentId} (Year 2) · Cloud saves & tutor marking active`
                : session.role === 'tutor'
                  ? `Tutor Admin (${session.email}) · Preview any Year 2 task from the navigation menu`
                  : 'Practising as Guest (local browser saves) · Sign in with your Year 2 Student ID to sync scripts'}
              {hasAnySavedDraft ? ' · Saved drafts ready in your assessment tracks' : ''}
            </p>
          </div>

          {/* Centered Divider + Generic Reference Guides (How to Use & Field Guide) */}
          <div className="w-full max-w-3xl mt-9 pt-8 border-t border-slate-800/80">
            <h2 className="font-display text-base font-semibold text-slate-200">
              Year 2 Getting Started &amp; Reference Library
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Review the Year 2 platform walkthrough or open the technical reference before starting
              a timed mock.
            </p>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={onOpenStudentGuide}
                data-testid="open-student-guide-btn"
                className="group rounded-xl border border-slate-800 bg-[#101825]/90 hover:border-emerald-500/60 hover:bg-[#13202E] p-6 transition-all cursor-pointer flex flex-col items-center text-center justify-between gap-4"
              >
                <div className="space-y-2 flex flex-col items-center">
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300">
                    <Compass className="w-4 h-4 text-emerald-400" />
                    <span>Year 2 Walkthrough</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-50">
                    How to Use (Year 2)
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Understand Study Mode vs. Timed Mock conditions, how Practice ESP &amp; OS
                    Tasks 1–3 are marked, multi-lesson drafts, and the interactive Site Blueprint
                    &amp; Packet Tracer CLI lab.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 group-hover:text-emerald-200">
                  <span>Open Year 2 Guide</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenFieldGuide}
                data-testid="open-field-guide-btn"
                className="group rounded-xl border border-slate-800 bg-[#101825]/90 hover:border-sky-500/60 hover:bg-[#132030] p-6 transition-all cursor-pointer flex flex-col items-center text-center justify-between gap-4"
              >
                <div className="space-y-2 flex flex-col items-center">
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-300">
                    <BookOpen className="w-4 h-4 text-sky-400" />
                    <span>Technical Reference</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-50">
                    Cyber Security Field Guide
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Quick-reference notes on UK GDPR &amp; 72-hour ICO reporting, NCSC Cyber
                    Essentials, ISO/IEC 27001, 5×5 Risk Matrix calibration, Cisco IOS CLI commands,
                    and 3-2-1 Disaster Recovery.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 group-hover:text-sky-200">
                  <span>Open Field Guide</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            </div>

            {/* Quiet Centered Curriculum Index Links */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
              <button
                type="button"
                onClick={() => navigateTo('esp-19601')}
                className="hover:text-indigo-300 transition-colors cursor-pointer"
              >
                Practice ESP · Bramwell &amp; Crest (89 marks)
              </button>
              <span className="text-slate-700" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => navigateTo('os-tasks')}
                className="hover:text-sky-300 transition-colors cursor-pointer"
              >
                OS Tasks 1–3 (PO1 · PO2 · PO3)
              </button>
              <span className="text-slate-700" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => navigateTo('extended-case')}
                className="hover:text-amber-300 transition-colors cursor-pointer"
              >
                Extended Case Study (3–5h)
              </button>
              <span className="text-slate-700" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => navigateTo('quick-drills')}
                className="hover:text-emerald-300 transition-colors cursor-pointer"
              >
                Quick Lesson Drills (15–25m)
              </button>
              <span className="text-slate-700" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={onOpenExaminerMode}
                className="hover:text-rose-300 transition-colors cursor-pointer"
              >
                Be the Examiner
              </button>
            </div>
          </div>
        </main>
      )}

      {/* ===================================================================== */}
      {/* VIEW 1B: DEDICATED PRACTICE ESP (BRAMWELL & CREST HERITAGE LTD)       */}
      {/* ===================================================================== */}
      {activeYear === 'year2' && activePage === 'esp-19601' && (
        <main
          data-testid="esp-19601-hub-section"
          className="relative z-10 w-full max-w-[1280px] mx-auto px-6 md:px-10 pt-7 pb-10 flex-1 flex flex-col"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-800/80">
            <div className="max-w-2xl">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-indigo-300 transition-colors cursor-pointer mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Year 2 Home</span>
              </button>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-50 leading-tight">
                Practice Employer Set Project · Bramwell &amp; Crest Heritage Ltd
              </h1>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                Original T-Level style Cyber Security ESP across Pre-task,{' '}
                <strong className="text-slate-100">Manchester</strong> (Task 1),{' '}
                <strong className="text-slate-100">Bath</strong> (Tasks 2 &amp; 3), and{' '}
                <strong className="text-slate-100">Durham</strong> (Tasks 4a &amp; 4b) with pinned
                scenario context and structured assessment templates.
              </p>
            </div>
            {renderAssessmentModeControls()}
          </div>

          {/* Branch & Stage Filter Bar */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter Practice ESP by Branch or Stage"
            >
              <span className="text-xs font-mono uppercase tracking-wider text-slate-500 mr-1">
                Branch / Stage:
              </span>
              {(
                [
                  { id: 'all', label: 'All Booklets (6)' },
                  { id: 'pretask', label: 'Pre-task Brief' },
                  { id: 'london', label: 'Manchester · Task 1' },
                  { id: 'warwick', label: 'Bath · Tasks 2–3' },
                  { id: 'york', label: 'Durham · Tasks 4a–4b' },
                ] as { id: EspBranchFilter; label: string }[]
              ).map((branch) => {
                const active = espBranchFilter === branch.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`esp-filter-${branch.id}`}
                    onClick={() => {
                      soundFx.playClick();
                      setEspBranchFilter(branch.id);
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/60'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70 border border-transparent'
                    }`}
                  >
                    {branch.label}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              89 Marks Total · 14.5h Practice Suite · Bramwell &amp; Crest
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredEspTasks.map((item) => {
              const meta = ESP_19601_META[item.key];
              const progress = meta.scenarioId ? savedProgress[meta.scenarioId] : undefined;
              const accentBar =
                item.accent === 'violet'
                  ? 'bg-indigo-400/80'
                  : item.accent === 'sky'
                    ? 'bg-sky-400/80'
                    : item.accent === 'emerald'
                      ? 'bg-emerald-400/80'
                      : item.accent === 'amber'
                        ? 'bg-amber-400/80'
                        : 'bg-rose-400/80';
              const accentBorder =
                item.accent === 'violet'
                  ? 'border-indigo-500/45'
                  : item.accent === 'sky'
                    ? 'border-sky-500/45'
                    : item.accent === 'emerald'
                      ? 'border-emerald-500/45'
                      : item.accent === 'amber'
                        ? 'border-amber-500/45'
                        : 'border-rose-500/45';
              const accentText =
                item.accent === 'violet'
                  ? 'text-indigo-300'
                  : item.accent === 'sky'
                    ? 'text-sky-300'
                    : item.accent === 'emerald'
                      ? 'text-emerald-300'
                      : item.accent === 'amber'
                        ? 'text-amber-300'
                        : 'text-rose-300';
              const accentBtn =
                item.accent === 'violet'
                  ? 'bg-indigo-500 hover:bg-indigo-400'
                  : item.accent === 'sky'
                    ? 'bg-sky-500 hover:bg-sky-400'
                    : item.accent === 'emerald'
                      ? 'bg-emerald-500 hover:bg-emerald-400'
                      : item.accent === 'amber'
                        ? 'bg-amber-500 hover:bg-amber-400'
                        : 'bg-rose-500 hover:bg-rose-400';

              return (
                <article
                  key={item.key}
                  data-testid={`esp-card-${item.key}`}
                  className={`rounded-xl border ${accentBorder} bg-[#101A28] flex flex-col justify-between overflow-hidden`}
                >
                  <div className={`h-1 w-full ${accentBar}`} />
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono">
                        <span className={`${accentText} font-semibold uppercase tracking-wider`}>
                          {meta.taskLabel} · {meta.paperCode.split(' · ')[0]}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          {meta.maxMarks > 0
                            ? `${meta.maxMarks} Marks · ${meta.durationLabel}`
                            : meta.durationLabel}
                        </span>
                      </div>

                      <h2 className="font-display text-lg font-bold text-slate-50 leading-snug">
                        {meta.title}
                      </h2>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {meta.branch} · {meta.examDateLabel}
                      </p>

                      <ul className="pt-2 space-y-1.5 text-xs text-slate-300 border-t border-slate-800/90">
                        {item.highlights.map((hl) => (
                          <li key={hl} className="flex items-start gap-2 leading-relaxed">
                            <Shield className={`w-3.5 h-3.5 ${accentText} shrink-0 mt-0.5`} />
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2.5 pt-2.5 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-slate-400 truncate max-w-[60%]">{meta.branch}</span>
                        {progress ? (
                          <span className="text-emerald-400 font-semibold tabular-nums">
                            Best: {progress.bestGrade} ({progress.bestPercent}%)
                          </span>
                        ) : hasEspDraft && item.key !== 'pretask' ? (
                          <span className="text-emerald-300 font-semibold">Saved Draft Ready</span>
                        ) : (
                          <span className="text-slate-500">
                            {meta.maxMarks > 0 ? 'Not attempted' : 'Reference brief'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        data-testid={`launch-esp-${item.key}-btn`}
                        onClick={() => {
                          soundFx.playPhaseAdvance();
                          onOpenEspTask(item.key);
                        }}
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg ${accentBtn} text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap`}
                      >
                        <Play className="w-4 h-4" />
                        <span>
                          {item.key === 'pretask'
                            ? 'Open Pre-task Context'
                            : hasEspDraft
                              ? `Open / Resume ${meta.taskLabel}`
                              : `Launch ${meta.taskLabel}`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: DEDICATED OCCUPATIONAL SPECIALISM PAGE (TASKS 1, 2 & 3)       */}
      {/* ===================================================================== */}
      {activeYear === 'year2' && activePage === 'os-tasks' && (
        <main
          data-testid="os-task-suite-section"
          className="relative z-10 w-full max-w-[1280px] mx-auto px-6 md:px-10 pt-7 pb-10 flex-1 flex flex-col"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-800/80">
            <div className="max-w-2xl">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-sky-300 transition-colors cursor-pointer mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Home</span>
              </button>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-50 leading-tight">
                Occupational Specialism · Tasks 1, 2 &amp; 3
              </h1>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                Caledonia Science &amp; Space Discovery Centre (Bristol Harbourside) · Complete
                Year 2 Occupational Specialism suite mapped to PO1, PO2 &amp; PO3.
              </p>
            </div>
            {renderAssessmentModeControls()}
          </div>

          {renderTimerPresets()}

          {/* Performance Outcome Filter Bar */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter by Performance Outcome"
            >
              <span className="text-xs font-mono uppercase tracking-wider text-slate-500 mr-1">
                Objective:
              </span>
              {(
                [
                  { id: 'all', label: 'All Tasks (3)' },
                  { id: 'PO1', label: 'PO1 · Task 1 Design & Risk' },
                  { id: 'PO2', label: 'PO2 · Task 2 Patching & Policy' },
                  { id: 'PO3', label: 'PO3 · Task 3 Incident & DR' },
                ] as { id: ObjectiveFilter; label: string }[]
              ).map((obj) => {
                const active = objectiveFilter === obj.id;
                return (
                  <button
                    key={obj.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`objective-filter-${obj.id}`}
                    onClick={() => {
                      soundFx.playClick();
                      setObjectiveFilter(obj.id);
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/50'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70 border border-transparent'
                    }`}
                  >
                    {obj.label}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-mono text-slate-400">
              45–51 marks per task · Multi-session &amp; modular
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* TASK 1 CARD */}
            {showTask1 && (
              <article
                data-testid="task1-design-launch-card"
                className="rounded-xl border border-sky-500/45 bg-[#101C2C] flex flex-col justify-between overflow-hidden"
              >
                <div className="h-1 w-full bg-sky-400/80" />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-sky-300 font-semibold uppercase tracking-wider">
                        PO1 · Task 1 · 51 Marks
                      </span>
                      <span className="text-slate-400 tabular-nums">15h (3 × 5h)</span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-slate-50 leading-snug">
                      Designing a Security Solution
                    </h2>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      Audit the interactive <strong className="text-slate-100">Site Blueprint</strong>{' '}
                      for CSDC Bristol, build structured Risk Assessment &amp; Security Requirements
                      tables, and configure VLANs, Router ACLs, Console Passwords &amp; WPA2 WAPs in
                      the Packet Tracer CLI Lab.
                    </p>

                    <div className="pt-2 space-y-1.5 text-xs text-slate-300 border-t border-slate-800/90">
                      <div className="flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>Activity A · Risk Assessment (18 marks)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FileSignature className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>Activity B · Security Requirements (18 marks)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FolderOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>Activity C · Packet Tracer CLI &amp; WAP Lab (9 marks) · QoC (6 marks)</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-sky-300/90">Exam-calibrated structure</span>
                      {hasTask1DesignDraft ? (
                        <span className="text-emerald-300 font-semibold">Saved Draft Ready</span>
                      ) : task1DesignProgress ? (
                        <span className="text-emerald-400 font-semibold tabular-nums">
                          Best: {task1DesignProgress.bestGrade} ({task1DesignProgress.bestPercent}%)
                        </span>
                      ) : (
                        <span className="text-slate-500">Not attempted</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playPhaseAdvance();
                        onOpenTask1Design();
                      }}
                      data-testid="launch-task1-design-btn"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4" />
                      <span>{hasTask1DesignDraft ? 'Resume Task 1 Mock' : 'Launch Task 1 Mock'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            )}

            {/* TASK 2 CARD */}
            {showTask2 && (
              <article
                data-testid="task2-mock-launch-card"
                className="rounded-xl border border-emerald-500/45 bg-[#101C28] flex flex-col justify-between overflow-hidden"
              >
                <div className="h-1 w-full bg-emerald-400/80" />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-emerald-300 font-semibold uppercase tracking-wider">
                        PO2 · Task 2 · 45 Marks
                      </span>
                      <span className="text-slate-400 tabular-nums">2–3h Modular</span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-slate-50 leading-snug">
                      Security Defects, Patching &amp; Policy
                    </h2>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      Inspect 6 pre-launch server, identity, GPO, backup, DNS &amp; SIEM artifacts
                      (catching the 2 hardened decoys), apply technical fixes with a live
                      verification rescan, and draft enforceable Information Security Policy clauses.
                    </p>

                    <div className="pt-2 space-y-1.5 text-xs text-slate-300 border-t border-slate-800/90">
                      <div className="flex items-center gap-2">
                        <FileSearch className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Activity A · Defect Triage &amp; Severity (15 marks)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Wrench className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Activity B · Technical Patching &amp; Scan (15 marks)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FileSignature className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Activity C · InfoSec Policy Clauses (9 marks) · QoC (6 marks)</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-400">Modular practice engine</span>
                      {hasTask2Draft ? (
                        <span className="text-emerald-300 font-semibold">Saved Draft Ready</span>
                      ) : task2Progress ? (
                        <span className="text-emerald-400 font-semibold tabular-nums">
                          Best: {task2Progress.bestGrade} ({task2Progress.bestPercent}%)
                        </span>
                      ) : (
                        <span className="text-slate-500">Not attempted</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playPhaseAdvance();
                        onOpenTask2Mock();
                      }}
                      data-testid="launch-task2-mock-btn"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4" />
                      <span>{hasTask2Draft ? 'Resume Task 2 Mock' : 'Launch Task 2 Mock'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            )}

            {/* TASK 3 CARD */}
            {showTask3 && (
              <article
                data-testid="task3-mock-launch-card"
                className="rounded-xl border border-amber-500/45 bg-[#151A26] flex flex-col justify-between overflow-hidden"
              >
                <div className="h-1 w-full bg-amber-400/80" />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-amber-300 font-semibold uppercase tracking-wider">
                        PO3 · Task 3 · 45 Marks
                      </span>
                      <span className="text-slate-400 tabular-nums">2–3h Modular</span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-slate-50 leading-snug">
                      Incident Response, DR &amp; Evaluation
                    </h2>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      Lead CSDC&apos;s response to a 4-stage live ransomware &amp; exfiltration
                      incident (including the UK GDPR 72-hour ICO call), calibrate RTO/RPO &amp;
                      3-2-1 recovery runbooks, and write a 4-part Solution Evaluation briefing.
                    </p>

                    <div className="pt-2 space-y-1.5 text-xs text-slate-300 border-t border-slate-800/90">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Activity A · Incident Triage &amp; ICO 72h (15 marks)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Activity B · RTO/RPO &amp; 3-2-1 DR Runbooks (15 marks)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FileSignature className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Activity C · 4-Part Evaluation (9 marks) · QoC (6 marks)</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-400">Modular practice engine</span>
                      {hasTask3Draft ? (
                        <span className="text-emerald-300 font-semibold">Saved Draft Ready</span>
                      ) : task3Progress ? (
                        <span className="text-emerald-400 font-semibold tabular-nums">
                          Best: {task3Progress.bestGrade} ({task3Progress.bestPercent}%)
                        </span>
                      ) : (
                        <span className="text-slate-500">Not attempted</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playPhaseAdvance();
                        onOpenTask3Mock();
                      }}
                      data-testid="launch-task3-mock-btn"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4" />
                      <span>{hasTask3Draft ? 'Resume Task 3 Mock' : 'Launch Task 3 Mock'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            )}
          </div>
        </main>
      )}

      {/* ===================================================================== */}
      {/* VIEW 3: DEDICATED EXTENDED EMPLOYER CASE STUDY PAGE (3–5 HOURS)       */}
      {/* ===================================================================== */}
      {activeYear === 'year2' && activePage === 'extended-case' && (
        <main
          data-testid="extended-case-study-section"
          className="relative z-10 w-full max-w-[1280px] mx-auto px-6 md:px-10 pt-7 pb-10 flex-1 flex flex-col"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-800/80">
            <div className="max-w-2xl">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 transition-colors cursor-pointer mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Home</span>
              </button>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-50 leading-tight">
                Extended Employer Case Study · 3–5 Hours
              </h1>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                PO1 · Full-scale 10-asset interactive topology audit with a 4-document Client Case
                File, 5×5 Risk Matrix, Red Team Replay &amp; Formal Written Deliverables.
              </p>
            </div>
            {renderAssessmentModeControls()}
          </div>

          {renderTimerPresets()}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-mono text-slate-400">
              PO1 · Controlled Exam-Scale Simulation · 10 Assets · £42,000 Remediation Budget
            </span>
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-slate-400">Answer format:</span>
              {renderFormatToggle()}
            </div>
          </div>

          <div className="mt-4 space-y-5">
            {examScenarios.map((scenario) => {
              const isSelected = scenario.id === selectedScenarioId;
              const progress = savedProgress[scenario.id];
              const draft = savedDrafts[scenario.id];
              const imgFailed = failedImages[scenario.id];

              return (
                <article
                  key={scenario.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onClick={() => {
                    soundFx.playScanSelect();
                    onSelectScenario(scenario.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundFx.playScanSelect();
                      onSelectScenario(scenario.id);
                    }
                  }}
                  data-testid={`scenario-card-${scenario.id}`}
                  className={`group w-full rounded-xl border overflow-hidden transition-all duration-150 grid grid-cols-1 md:grid-cols-12 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'bg-[#152234] border-amber-400/80 ring-1 ring-amber-400/40'
                      : 'bg-[#111B2A]/95 border-slate-700/80 hover:border-amber-400/60'
                  }`}
                >
                  <div className="md:col-span-5 relative min-h-[240px] bg-[#0E1623] overflow-hidden border-b md:border-b-0 md:border-r border-slate-800/80">
                    {!imgFailed ? (
                      <img
                        src={scenario.imagePath}
                        alt={`${scenario.title} clinical pathology and server operations environment`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [scenario.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500">
                        <Shield className="w-8 h-8" />
                        <span className="text-xs font-medium">{scenario.companyName}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D1521]/90 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-amber-300 font-semibold">
                        PO1 · 3–5 Hours
                      </span>
                      <span className="font-mono text-slate-100 tabular-nums font-medium">
                        {formatCurrencyGbp(scenario.budgetGbp)}
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-7 p-6 flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-xl font-bold text-slate-100 leading-snug">
                          {scenario.title}
                        </h2>
                        {draft ? (
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-300">
                            <Save className="w-3.5 h-3.5" />
                            <span>
                              Draft · Task {draft.phase} ({formatTimeRemaining(draft.elapsedSeconds)})
                            </span>
                          </span>
                        ) : progress ? (
                          <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                            Best: {progress.bestGrade} ({progress.bestPercent}%)
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-slate-400">
                            Extended Controlled Mock
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        {scenario.sector} · {scenario.location} · {scenario.staffCount} Staff ·{' '}
                        {scenario.regulatoryContext.join(' / ')}
                      </div>
                      <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                        {scenario.briefSummary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300">
                        <span>{scenario.nodes.length} Assets (7 Flaws + 3 Compliant)</span>
                        <span className="text-slate-600">·</span>
                        <span>{scenario.casePack?.length ?? 4}-Doc Case File</span>
                        <span className="text-slate-600">·</span>
                        <span>Red Team Replay</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {draft && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onResumeDraft(scenario.id);
                            }}
                            data-testid="resume-saved-draft-btn"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Resume Draft</span>
                          </button>
                        )}
                        <button
                          type="button"
                          data-start="true"
                          data-testid={`launch-scenario-${scenario.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStart(scenario.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-4 h-4" />
                          <span>{draft ? 'Start Fresh' : 'Launch Case Study'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      )}

      {/* ===================================================================== */}
      {/* VIEW 4: DEDICATED QUICK LESSON DRILLS PAGE (15–25 MINUTES)            */}
      {/* ===================================================================== */}
      {activeYear === 'year2' && activePage === 'quick-drills' && (
        <main
          data-testid="quick-drills-section"
          className="relative z-10 w-full max-w-[1280px] mx-auto px-6 md:px-10 pt-7 pb-10 flex-1 flex flex-col"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-800/80">
            <div className="max-w-2xl">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Home</span>
              </button>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-50 leading-tight">
                Quick Lesson Drills · 15–25 Minutes
              </h1>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                PO1 · Focused 6-asset topology audits built for single-lesson practice across
                Healthcare, Logistics &amp; Financial Advisory environments.
              </p>
            </div>
            {renderAssessmentModeControls()}
          </div>

          {renderTimerPresets()}

          {/* Difficulty Filter + Answer Format Toggle */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter Quick Drills by Difficulty"
            >
              <span className="text-xs font-mono uppercase tracking-wider text-slate-500 mr-1">
                Difficulty:
              </span>
              {(['all', 'Standard', 'Intermediate', 'Advanced'] as DifficultyFilter[]).map(
                (level) => {
                  const active = difficultyFilter === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={active}
                      data-testid={`difficulty-filter-${level.toLowerCase()}`}
                      onClick={() => {
                        soundFx.playClick();
                        setDifficultyFilter(level);
                      }}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70 border border-transparent'
                      }`}
                    >
                      {level === 'all' ? 'All Levels (3)' : level}
                    </button>
                  );
                }
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-xs text-slate-400">Answer format:</span>
              {renderFormatToggle()}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
            {filteredDrills.map((scenario) => {
              const isSelected = scenario.id === selectedScenarioId;
              const progress = savedProgress[scenario.id];
              const draft = savedDrafts[scenario.id];
              const imgFailed = failedImages[scenario.id];

              return (
                <article
                  key={scenario.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onClick={() => {
                    soundFx.playScanSelect();
                    onSelectScenario(scenario.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundFx.playScanSelect();
                      onSelectScenario(scenario.id);
                    }
                  }}
                  data-testid={`scenario-card-${scenario.id}`}
                  className={`group rounded-xl border overflow-hidden transition-all duration-150 flex flex-col cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isSelected
                      ? 'bg-[#152132] border-sky-400/80 ring-1 ring-sky-400/40'
                      : 'bg-[#111A27]/95 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="relative aspect-video w-full bg-[#0E1623] overflow-hidden border-b border-slate-800/80">
                    {!imgFailed ? (
                      <img
                        src={scenario.imagePath}
                        alt={`${scenario.title} operations environment`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [scenario.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500">
                        <Shield className="w-8 h-8" />
                        <span className="text-xs font-medium">{scenario.companyName}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D1521]/85 via-transparent to-transparent" />
                    <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-sky-300 font-medium">
                        PO1 · {scenario.difficulty} · 15–25m
                      </span>
                      <span className="font-mono text-slate-200 tabular-nums">
                        {formatCurrencyGbp(scenario.budgetGbp)}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-100 leading-snug">
                        {scenario.title}
                      </h2>
                      <div className="mt-1 text-xs text-slate-400">
                        {scenario.sector} · {scenario.location}
                      </div>
                      <p className="mt-2 text-xs text-slate-300 leading-relaxed line-clamp-3">
                        {scenario.briefSummary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-800/90 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 tabular-nums">
                          {scenario.nodes.length} Assets
                        </span>
                        {draft ? (
                          <span className="font-mono font-semibold text-emerald-300">
                            Draft · Task {draft.phase}
                          </span>
                        ) : progress ? (
                          <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                            Best: {progress.bestGrade} ({progress.bestPercent}%)
                          </span>
                        ) : (
                          <span className="text-slate-500">Not attempted</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {draft && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onResumeDraft(scenario.id);
                            }}
                            data-testid={
                              isSelected ? 'resume-saved-draft-btn' : `resume-draft-${scenario.id}`
                            }
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Resume</span>
                          </button>
                        )}
                        <button
                          type="button"
                          data-start={isSelected ? 'true' : undefined}
                          data-testid={`launch-scenario-${scenario.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStart(scenario.id);
                          }}
                          className={`${
                            draft ? 'px-3' : 'w-full px-3.5'
                          } inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-700 bg-[#162233] hover:border-sky-400 hover:bg-sky-500 hover:text-slate-950 text-slate-100 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap`}
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{draft ? 'Fresh' : 'Launch Drill'}</span>
                          {!draft && <ArrowRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      )}

      {/* Flat Borderless Bottom Control Hint Bar */}
      <footer className="relative z-10 w-full max-w-[1280px] mx-auto px-6 md:px-10 py-4 text-xs text-slate-400 flex flex-wrap items-center justify-center md:justify-between gap-2 border-t border-slate-800/50">
        <span>
          {activeYear === 'year1'
            ? 'H How to Use (Year 1) · 1–4 / A–D Select Answer · F Flag Question'
            : activeYear === 'year2'
              ? 'H How to Use · G Field Guide · M Mute · P Pause'
              : 'H How to Use · Choose Year 1 or Year 2 to begin'}
        </span>
        <span className="text-slate-500">
          {activeYear === 'year1'
            ? 'T-Level Digital Support & Security · Year 1 Multiple-Choice Quiz Platform'
            : activeYear === 'year2'
              ? 'T-Level Digital Support & Security · Year 2 Practice ESP & Occupational Specialism (PO1 · PO2 · PO3)'
              : 'T-Level Digital Support & Security · Year 1 & Year 2 Assessment Platform'}
        </span>
      </footer>
    </div>
  );
}
