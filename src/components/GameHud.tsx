import { BookOpen, Check, FolderOpen, Lock, Pause, Save, Volume2, VolumeX } from 'lucide-react';
import { GameMode, ResponseFormat, Scenario, TaskPhase } from '../game/types';
import { formatTimeRemaining } from '../game/scoring';
import { SentinelEmblem } from './NodeIcon';

interface GameHudProps {
  scenario: Scenario;
  phase: TaskPhase;
  highestUnlockedPhase: TaskPhase;
  mode: GameMode;
  responseFormat: ResponseFormat;
  livePoints: number;
  maxPoints: number;
  timeSeconds: number;
  muted: boolean;
  studentId?: string;
  hasCasePack?: boolean;
  casePackCount?: number;
  draftSavedNotice?: boolean;
  onSelectPhase: (phase: TaskPhase) => void;
  onOpenFieldGuide: () => void;
  onOpenCaseFile?: () => void;
  onSaveDraft?: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

const PHASE_ORDER: Record<TaskPhase, number> = { '1a': 0, '1b': 1, '1c': 2 };

const PHASE_LABELS: { id: TaskPhase; label: string }[] = [
  { id: '1a', label: '1a · Asset Audit' },
  { id: '1b', label: '1b · Risk Matrix' },
  { id: '1c', label: '1c · Remediation' },
];

export function GameHud({
  scenario,
  phase,
  highestUnlockedPhase,
  mode,
  responseFormat,
  livePoints,
  maxPoints,
  timeSeconds,
  muted,
  studentId,
  hasCasePack = false,
  casePackCount = 0,
  draftSavedNotice = false,
  onSelectPhase,
  onOpenFieldGuide,
  onOpenCaseFile,
  onSaveDraft,
  onToggleMute,
  onPause,
}: GameHudProps) {
  const isMockLowTime = mode === 'mock' && timeSeconds <= 120;

  return (
    <div
      className="w-full bg-[#101824] border-b border-slate-800 shrink-0"
      role="region"
      aria-label="Assessment HUD"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Brand Emblem & Scenario Title */}
        <div className="flex items-center gap-3 min-w-0">
          <SentinelEmblem className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-sm font-semibold text-slate-100 truncate">
              {scenario.title}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {studentId && (
                <>
                  <span className="font-mono text-emerald-300 font-semibold">{studentId}</span>
                  {' · '}
                </>
              )}
              {mode === 'mock' ? 'Timed Mock' : 'Study Mode'} ·{' '}
              {responseFormat === 'written' ? (
                <span className="text-sky-300 font-medium">Written Exam Mode</span>
              ) : (
                'Guided Options'
              )}{' '}
              · {scenario.companyName}
            </div>
          </div>
        </div>

        {/* Center: Task 1a / 1b / 1c Stage Stepper */}
        <nav aria-label="Task Stages" className="flex items-center gap-1 p-1 rounded-lg bg-[#0B111A] border border-slate-800">
          {PHASE_LABELS.map((item) => {
            const unlocked = PHASE_ORDER[item.id] <= PHASE_ORDER[highestUnlockedPhase];
            const active = item.id === phase;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!unlocked}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectPhase(item.id);
                }}
                aria-current={active ? 'step' : undefined}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : unlocked
                    ? 'text-slate-300 hover:text-white cursor-pointer'
                    : 'text-slate-600 cursor-not-allowed'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Live Score, Clock & Utility Buttons */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-4 text-right">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
              <div
                className="font-mono text-sm font-semibold text-slate-100 tabular-nums leading-tight"
                data-testid="hud-score"
              >
                {livePoints} / {maxPoints}
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                {mode === 'mock' ? 'Remaining' : 'Elapsed'}
              </div>
              <div
                className={`font-mono text-sm font-semibold tabular-nums leading-tight ${
                  isMockLowTime ? 'text-rose-400' : 'text-amber-400'
                }`}
                data-testid="hud-timer"
              >
                {formatTimeRemaining(timeSeconds)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {hasCasePack && onOpenCaseFile && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCaseFile();
                }}
                data-testid="hud-case-file-btn"
                aria-label={`Open Client Case File (${casePackCount} documents)`}
                title="Open Client Evidence Pack (Case File)"
                className="h-9 px-2.5 rounded-lg border border-sky-500/50 bg-sky-950/35 hover:border-sky-400 text-sky-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5 text-sky-300" />
                <span className="hidden sm:inline">Case File ({casePackCount})</span>
              </button>
            )}

            {onSaveDraft && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSaveDraft();
                }}
                data-testid="hud-save-draft-btn"
                aria-label="Save assessment draft to resume later"
                title="Save progress draft to resume in a later lesson"
                className={`h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  draftSavedNotice
                    ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-200'
                    : 'border-slate-700 bg-[#152030] hover:border-emerald-400 text-slate-200 hover:text-white'
                }`}
              >
                {draftSavedNotice ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span className="hidden sm:inline">
                  {draftSavedNotice ? 'Saved' : 'Save Draft'}
                </span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              disabled={mode === 'mock'}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenFieldGuide();
              }}
              aria-label={
                mode === 'mock'
                  ? 'Exam Field Guide locked during Timed Mock'
                  : 'Open Exam Field Guide (G)'
              }
              title={
                mode === 'mock'
                  ? 'Field Guide locked in Timed Mock mode'
                  : 'Exam Field Guide (G)'
              }
              className={`h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                mode === 'mock'
                  ? 'border-slate-800 bg-[#0B111A] text-slate-600 cursor-not-allowed'
                  : 'border-slate-700 bg-[#152030] text-slate-200 hover:border-sky-400 hover:text-white cursor-pointer'
              }`}
            >
              {mode === 'mock' ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <BookOpen className="w-3.5 h-3.5 text-sky-400" />
              )}
              <span className="hidden sm:inline">Guide</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              title={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              className="w-9 h-9 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-slate-200 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause assessment (P)"
              title="Pause assessment (P)"
              className="w-9 h-9 rounded-lg border border-slate-700 bg-[#152030] hover:border-amber-400 text-slate-200 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
