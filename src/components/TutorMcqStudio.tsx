import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  BookOpenCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  FileUp,
  Flame,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { StudentAccountRecord } from '../game/cloudService';
import {
  callGenerateMcqQuizApi,
  callParseTeacherDocApi,
  callRegenerateMcqItemApi,
  deleteMcqQuizAndSubmissions,
  fetchServerCapabilities,
  QuizFilePayload,
  readFileAsBase64Payload,
  saveMcqQuiz,
  ServerCapabilities,
  updateMcqQuizQuickControl,
} from '../game/mcqCloudService';
import {
  buildQuizAnalytics,
  downloadCohortAnswerSheets,
  downloadStudentAnswerSheet,
  exportYear1GradebookExcel,
  formatShortDateTime,
  getEffectiveQuizAvailability,
} from '../game/mcqEngine';
import {
  CA7_CURATED_MCQ_COUNT,
  CA7_TOPIC_QUIZ_PRESETS,
  Ca7PresetQuizPack,
  formatCa7PackAsImportText,
} from '../game/ca7McqBank';
import { lintMcqQuizDraft, validateMcqQuizPayload } from '../game/quizLinter';
import { buildClassTriageInsights } from '../game/year1Readiness';
import {
  McqDifficulty,
  McqQuestion,
  McqQuiz,
  McqScoringPolicy,
  McqShowAnswersPolicy,
  McqSourceType,
  McqSubmission,
  YEAR1_TOPIC_PRESETS,
} from '../game/mcqTypes';
import { soundFx } from '../game/sound';

interface TutorMcqStudioProps {
  quizzes: McqQuiz[];
  submissions: McqSubmission[];
  accounts: StudentAccountRecord[];
  onRefresh: () => Promise<void>;
  onOpenYear1Cohort?: () => void;
}

type StudioView = 'library' | 'editor' | 'monitor';
type AuthorSourceTab = 'import' | 'ai' | 'ca7' | 'manual';
type EditorStep = 1 | 2 | 3;
type AvailabilityMode = 'immediate' | 'scheduled';
type ReviewFilter = 'all' | 'needs_key' | 'incomplete';
type MonitorTab = 'tracker' | 'heatmap';
type TrackerFilter = 'all' | 'submitted' | 'missing';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const IMMEDIATE_DURATION_OPTIONS = [
  { minutes: 45, label: '45 mins (single lesson)' },
  { minutes: 120, label: '2 hours (double lesson)' },
  { minutes: 1440, label: '24 hours (homework window)' },
  { minutes: 10080, label: '7 days (week-long practice)' },
] as const;

function accuracyWidthClass(percent: number): string {
  if (percent >= 95) return 'w-full';
  if (percent >= 85) return 'w-11/12';
  if (percent >= 75) return 'w-3/4';
  if (percent >= 65) return 'w-2/3';
  if (percent >= 55) return 'w-3/5';
  if (percent >= 45) return 'w-1/2';
  if (percent >= 35) return 'w-2/5';
  if (percent >= 25) return 'w-1/4';
  if (percent >= 15) return 'w-1/6';
  return 'w-1/12';
}

function toDateTimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseDateTimeLocalValue(val: string, fallbackMs: number): number {
  const parsed = Date.parse(val);
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

function createBlankQuestion(index: number, defaultTopic: string): McqQuestion {
  return {
    id: `q_${Date.now().toString(36)}_${index + 1}`,
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
    difficulty: 'intermediate',
    topicTag: defaultTopic || 'Year 1 Core',
    answerDetected: true,
  };
}

function sourceTypeLabel(source: McqSourceType): string {
  switch (source) {
    case 'ai_document':
      return 'AI from Study Doc';
    case 'ai_prompt':
      return 'AI from Prompt';
    case 'teacher_document':
      return 'Teacher Question Doc';
    default:
      return 'Manual';
  }
}

function policyLabel(policy: McqScoringPolicy): string {
  if (policy === 'latest') return 'Latest attempt';
  if (policy === 'average') return 'Average score';
  return 'Highest score';
}

function revealLabel(policy: McqShowAnswersPolicy): string {
  if (policy === 'after_close') return 'Reveal after close';
  if (policy === 'score_only') return 'Score only';
  return 'Immediate answers';
}

export function TutorMcqStudio({
  quizzes,
  submissions,
  accounts,
  onRefresh,
  onOpenYear1Cohort,
}: TutorMcqStudioProps) {
  const [view, setView] = useState<StudioView>('library');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [busyQuizId, setBusyQuizId] = useState<string | null>(null);
  const [confirmDeleteQuizId, setConfirmDeleteQuizId] = useState<string | null>(null);

  // Editor 3-step wizard state
  const [editorStep, setEditorStep] = useState<EditorStep>(1);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [authorTab, setAuthorTab] = useState<AuthorSourceTab>('import');
  const [sourceType, setSourceType] = useState<McqSourceType>('teacher_document');
  const [title, setTitle] = useState<string>('');
  const [topic, setTopic] = useState<string>(YEAR1_TOPIC_PRESETS[0]);
  const [description, setDescription] = useState<string>('');
  const [availabilityMode, setAvailabilityMode] = useState<AvailabilityMode>('immediate');
  const [immediateDurationMinutes, setImmediateDurationMinutes] = useState<number>(120);
  const [opensAtInput, setOpensAtInput] = useState<string>(() => toDateTimeLocalValue(Date.now()));
  const [closesAtInput, setClosesAtInput] = useState<string>(() =>
    toDateTimeLocalValue(Date.now() + 2 * 60 * 60 * 1000)
  );
  const [timeLimitEnabled, setTimeLimitEnabled] = useState<boolean>(true);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(30);
  const [allowResubmission, setAllowResubmission] = useState<boolean>(false);
  const [maxAttempts, setMaxAttempts] = useState<number>(2);
  const [scoringPolicy, setScoringPolicy] = useState<McqScoringPolicy>('highest');
  const [showAnswersPolicy, setShowAnswersPolicy] = useState<McqShowAnswersPolicy>('immediate');
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(true);
  const [shuffleOptions, setShuffleOptions] = useState<boolean>(true);
  const [manualOverride, setManualOverride] = useState<
    'none' | 'force_open' | 'force_closed'
  >('none');
  const [questions, setQuestions] = useState<McqQuestion[]>([]);
  const [draftWarnings, setDraftWarnings] = useState<string[]>([]);
  const [savingQuiz, setSavingQuiz] = useState<boolean>(false);

  // Step 2 review UI state
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [expandedQuestionIds, setExpandedQuestionIds] = useState<Record<string, boolean>>({});

  // AI generator / document importer controls
  const [aiPromptText, setAiPromptText] = useState<string>('');
  const [aiQuestionCount, setAiQuestionCount] = useState<number>(10);
  const [aiDifficulty, setAiDifficulty] = useState<
    'foundation' | 'intermediate' | 'challenge' | 'mixed'
  >('mixed');
  const [aiStyle, setAiStyle] = useState<'recall' | 'scenario' | 'mixed'>('mixed');
  const [aiExtraInstructions, setAiExtraInstructions] = useState<string>('');
  const [aiUploadedFile, setAiUploadedFile] = useState<QuizFilePayload | null>(null);
  const [importUploadedFile, setImportUploadedFile] = useState<QuizFilePayload | null>(null);
  const [importRawText, setImportRawText] = useState<string>('');
  const [aiBusy, setAiBusy] = useState<boolean>(false);
  const [extractingLabel, setExtractingLabel] = useState<string>('');
  const [regenQuestionId, setRegenQuestionId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);
  const [previewIndex, setPreviewIndex] = useState<number>(0);

  const aiFileInputRef = useRef<HTMLInputElement | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  // Monitor / Analytics state
  const [serverCaps, setServerCaps] = useState<ServerCapabilities | null>(null);
  useEffect(() => {
    void fetchServerCapabilities().then(setServerCaps);
  }, []);
  const [selectedMonitorQuizId, setSelectedMonitorQuizId] = useState<string | null>(null);
  const [monitorTab, setMonitorTab] = useState<MonitorTab>('tracker');
  const [trackerFilter, setTrackerFilter] = useState<TrackerFilter>('all');
  const [cohortFilter, setCohortFilter] = useState<string>('');
  const [heatmapSortHardest, setHeatmapSortHardest] = useState<boolean>(true);
  const [copiedMissing, setCopiedMissing] = useState<boolean>(false);
  const [selectedAttemptByStudent, setSelectedAttemptByStudent] = useState<Record<string, string>>(
    {}
  );

  const year1Accounts = useMemo(
    () => accounts.filter((a) => a.yearGroup === 'year1'),
    [accounts]
  );

  const year1Cohorts = useMemo(() => {
    const set = new Set<string>();
    for (const acc of year1Accounts) {
      if (acc.cohortLabel.trim()) set.add(acc.cohortLabel.trim());
    }
    return Array.from(set).sort();
  }, [year1Accounts]);

  const year1Quizzes = useMemo(
    () => quizzes.filter((q) => q.yearGroup === 'year1'),
    [quizzes]
  );

  const classTriage = useMemo(
    () =>
      buildClassTriageInsights({
        quizzes: year1Quizzes,
        submissions,
        accounts,
      }),
    [year1Quizzes, submissions, accounts]
  );

  const monitorQuiz = useMemo(
    () => year1Quizzes.find((q) => q.quizId === selectedMonitorQuizId) ?? null,
    [year1Quizzes, selectedMonitorQuizId]
  );

  const monitorAnalytics = useMemo(() => {
    if (!monitorQuiz) return null;
    return buildQuizAnalytics({
      quiz: monitorQuiz,
      accounts,
      submissions,
      cohortFilter,
    });
  }, [monitorQuiz, accounts, submissions, cohortFilter]);

  const sortedHeatmap = useMemo(() => {
    if (!monitorAnalytics) return [];
    const list = [...monitorAnalytics.questionHeatmap];
    if (heatmapSortHardest) {
      list.sort((a, b) => a.accuracyPercent - b.accuracyPercent || a.questionIndex - b.questionIndex);
    }
    return list;
  }, [monitorAnalytics, heatmapSortHardest]);

  const questionValidationStats = useMemo(() => {
    let needsKeyCount = 0;
    const incompleteIndices: number[] = [];
    questions.forEach((q, idx) => {
      if (q.answerDetected === false) needsKeyCount += 1;
      if (!q.prompt.trim() || q.options.some((opt) => !opt.trim())) {
        incompleteIndices.push(idx);
      }
    });
    const lint = lintMcqQuizDraft(questions);
    return {
      total: questions.length,
      completeCount: questions.length - incompleteIndices.length,
      incompleteIndices,
      needsKeyCount,
      detectedKeyCount: questions.length - needsKeyCount,
      lint,
    };
  }, [questions]);

  const openNewQuizEditor = (initialTab: AuthorSourceTab = 'import') => {
    soundFx.playClick();
    setErrorMessage('');
    setStatusMessage('');
    setEditingQuizId(null);
    setEditorStep(1);
    setAuthorTab(initialTab);
    setSourceType(
      initialTab === 'import' || initialTab === 'ca7'
        ? 'teacher_document'
        : initialTab === 'manual'
          ? 'manual'
          : 'ai_prompt'
    );
    setTitle('');
    setTopic(YEAR1_TOPIC_PRESETS[0]);
    setDescription('');
    const now = Date.now();
    setAvailabilityMode('immediate');
    setImmediateDurationMinutes(120);
    setOpensAtInput(toDateTimeLocalValue(now));
    setClosesAtInput(toDateTimeLocalValue(now + 2 * 60 * 60 * 1000));
    setTimeLimitEnabled(true);
    setTimeLimitMinutes(30);
    setAllowResubmission(false);
    setMaxAttempts(2);
    setScoringPolicy('highest');
    setShowAnswersPolicy('immediate');
    setShuffleQuestions(true);
    setShuffleOptions(true);
    setManualOverride('none');
    setQuestions([]);
    setDraftWarnings([]);
    setReviewFilter('all');
    setExpandedQuestionIds({});
    setAiPromptText('');
    setAiUploadedFile(null);
    setImportUploadedFile(null);
    setImportRawText('');
    setExtractingLabel('');
    setView('editor');
  };

  const openEditQuiz = (quiz: McqQuiz, cloneMode = false) => {
    soundFx.playClick();
    setErrorMessage('');
    setStatusMessage('');
    setEditingQuizId(cloneMode ? null : quiz.quizId);
    setEditorStep(2);
    setAuthorTab('manual');
    setSourceType(quiz.sourceType);
    setTitle(cloneMode ? `${quiz.title} (Copy)` : quiz.title);
    setTopic(quiz.topic);
    setDescription(quiz.description);
    const now = Date.now();
    setAvailabilityMode(cloneMode ? 'immediate' : 'scheduled');
    setImmediateDurationMinutes(120);
    setOpensAtInput(toDateTimeLocalValue(cloneMode ? now : quiz.opensAtMs));
    setClosesAtInput(
      toDateTimeLocalValue(cloneMode ? now + 2 * 60 * 60 * 1000 : quiz.closesAtMs)
    );
    setTimeLimitEnabled(quiz.timeLimitMinutes !== null);
    setTimeLimitMinutes(quiz.timeLimitMinutes ?? 30);
    setAllowResubmission(quiz.allowResubmission);
    setMaxAttempts(quiz.maxAttempts);
    setScoringPolicy(quiz.scoringPolicy);
    setShowAnswersPolicy(quiz.showAnswersPolicy);
    setShuffleQuestions(quiz.shuffleQuestions);
    setShuffleOptions(quiz.shuffleOptions);
    setManualOverride(cloneMode ? 'none' : quiz.manualOverride);
    setQuestions(
      quiz.questions.map((q) => ({
        ...q,
        options: [...q.options] as [string, string, string, string],
      }))
    );
    setDraftWarnings([]);
    setReviewFilter('all');
    setExpandedQuestionIds({});
    setView('editor');
  };

  const openMonitorQuiz = (quizId: string) => {
    soundFx.playClick();
    setErrorMessage('');
    setStatusMessage('');
    setSelectedMonitorQuizId(quizId);
    setMonitorTab('tracker');
    setTrackerFilter('all');
    setView('monitor');
  };

  const runParseTeacherDoc = async (opts: {
    file?: QuizFilePayload | null;
    rawText?: string;
  }) => {
    if (aiBusy) return;
    const activeFile = opts.file ?? null;
    const activeText = (opts.rawText ?? '').trim();
    if (!activeFile && !activeText) {
      setErrorMessage('Upload a Word (.docx), PDF, or text file, or paste your questions below.');
      return;
    }
    setAiBusy(true);
    setExtractingLabel(
      activeFile
        ? `Reading & extracting questions from ${activeFile.fileName}...`
        : 'Extracting pasted questions...'
    );
    setErrorMessage('');
    setStatusMessage('');
    setDraftWarnings([]);
    try {
      const result = await callParseTeacherDocApi({
        rawText: activeText || undefined,
        defaultTitle: title.trim() || undefined,
        file: activeFile ?? undefined,
      });
      setTitle(result.title);
      setDescription(result.description);
      if (result.topic) setTopic(result.topic);
      setQuestions(result.questions);
      setSourceType('teacher_document');
      setDraftWarnings(result.warnings ?? []);
      setReviewFilter('all');
      setExpandedQuestionIds({});
      const unconfirmedCount = result.questions.filter((q) => q.answerDetected === false).length;
      setStatusMessage(
        unconfirmedCount > 0
          ? `Extracted ${result.questions.length} questions from your document. ${unconfirmedCount} need a quick answer-key check below, then click Continue to Schedule & Publish.`
          : `Extracted all ${result.questions.length} questions with answer keys detected. Review below, then click Continue to Schedule & Publish.`
      );
      setEditorStep(2);
      soundFx.playDeployControl();
    } catch (err) {
      soundFx.playError();
      setErrorMessage(err instanceof Error ? err.message : 'Could not parse question document.');
    } finally {
      setAiBusy(false);
      setExtractingLabel('');
    }
  };

  const handleFileSelect = async (
    file: File | undefined,
    target: 'ai' | 'import'
  ) => {
    if (!file) return;
    setErrorMessage('');
    try {
      const payload = await readFileAsBase64Payload(file);
      if (target === 'ai') {
        setAiUploadedFile(payload);
        soundFx.playClick();
      } else {
        setImportUploadedFile(payload);
        soundFx.playClick();
        // Automatically extract immediately so uploading a .docx flows straight to Step 2 Review
        await runParseTeacherDoc({ file: payload, rawText: '' });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to read uploaded file.');
    } finally {
      if (target === 'import' && importFileInputRef.current) {
        importFileInputRef.current.value = '';
      }
    }
  };

  const handleGenerateAiQuiz = async () => {
    if (aiBusy) return;
    if (!aiUploadedFile && !aiPromptText.trim() && !topic.trim()) {
      setErrorMessage('Upload a study document, pick a topic, or paste curriculum notes first.');
      return;
    }
    setAiBusy(true);
    setExtractingLabel(`Generating ${aiQuestionCount} Year 1 MCQ questions with AI...`);
    setErrorMessage('');
    setStatusMessage('');
    setDraftWarnings([]);
    try {
      const result = await callGenerateMcqQuizApi({
        topic: topic.trim(),
        promptText: aiPromptText.trim(),
        questionCount: aiQuestionCount,
        difficulty: aiDifficulty,
        questionStyle: aiStyle,
        extraInstructions: aiExtraInstructions.trim(),
        file: aiUploadedFile ?? undefined,
      });
      setTitle(result.title);
      setDescription(result.description);
      if (result.topic) setTopic(result.topic);
      setQuestions(result.questions);
      setSourceType(aiUploadedFile ? 'ai_document' : 'ai_prompt');
      setDraftWarnings(result.warnings ?? []);
      setReviewFilter('all');
      setExpandedQuestionIds({});
      setStatusMessage(
        `Generated ${result.questions.length} multiple-choice questions. Review any question below, then click Continue to Schedule & Publish.`
      );
      setEditorStep(2);
      soundFx.playDeployControl();
    } catch (err) {
      soundFx.playError();
      setErrorMessage(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setAiBusy(false);
      setExtractingLabel('');
    }
  };

  const handleLoadCa7Pack = (pack: Ca7PresetQuizPack) => {
    soundFx.playDeployControl();
    setErrorMessage('');
    setEditingQuizId(null);
    setManualOverride('none');
    setTitle(pack.title.slice(0, 120));
    setDescription(pack.description.slice(0, 400));
    setTopic(pack.topic.slice(0, 80));
    setSourceType('teacher_document');
    setTimeLimitEnabled(true);
    setTimeLimitMinutes(pack.recommendedMinutes);
    setQuestions(
      pack.questions.map((q) => ({
        ...q,
        options: [...q.options] as [string, string, string, string],
      }))
    );
    setDraftWarnings([]);
    setReviewFilter('all');
    setExpandedQuestionIds({});
    setStatusMessage(
      `Loaded "${pack.title}" (${pack.questions.length} verified CA7 MCQs). Review any item below, then continue to Step 3 to schedule & publish.`
    );
    setEditorStep(2);
  };

  const handleDownloadCa7Txt = (pack: Ca7PresetQuizPack) => {
    soundFx.playClick();
    const text = formatCa7PackAsImportText(pack);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pack.packId}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleStartManualQuiz = () => {
    soundFx.playClick();
    setErrorMessage('');
    setSourceType('manual');
    if (questions.length === 0) {
      const first = createBlankQuestion(0, topic);
      setQuestions([first]);
      setExpandedQuestionIds({ [first.id]: true });
    }
    if (!title.trim()) {
      setTitle(`${topic || 'Year 1 Core'} — MCQ Quiz`);
    }
    setEditorStep(2);
  };

  const handleRegenerateSingle = async (idx: number) => {
    const target = questions[idx];
    if (!target || regenQuestionId) return;
    setRegenQuestionId(target.id);
    setErrorMessage('');
    try {
      const replacement = await callRegenerateMcqItemApi({
        quizTitle: title.trim() || 'Year 1 MCQ Quiz',
        topic: target.topicTag || topic || 'Year 1 Core',
        existingStems: questions.map((q) => q.prompt),
        difficulty: target.difficulty,
        currentPrompt: target.prompt,
      });
      setQuestions((prev) =>
        prev.map((q, i) => (i === idx ? { ...replacement, id: target.id } : q))
      );
      soundFx.playSuccess();
    } catch (err) {
      soundFx.playError();
      setErrorMessage(err instanceof Error ? err.message : 'Unable to regenerate question.');
    } finally {
      setRegenQuestionId(null);
    }
  };

  const updateQuestionField = <K extends keyof McqQuestion>(
    idx: number,
    field: K,
    value: McqQuestion[K]
  ) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === idx
          ? {
              ...q,
              [field]: value,
              ...(field === 'correctIndex' ? { answerDetected: true } : {}),
            }
          : q
      )
    );
  };

  const updateQuestionOption = (qIdx: number, optIdx: 0 | 1 | 2 | 3, value: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options] as [string, string, string, string];
        nextOpts[optIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const moveQuestion = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const applySchedulePreset = (preset: 'now45' | 'now24h' | 'tomorrow9') => {
    soundFx.playClick();
    const now = Date.now();
    if (preset === 'now45') {
      setOpensAtInput(toDateTimeLocalValue(now));
      setClosesAtInput(toDateTimeLocalValue(now + 45 * 60 * 1000));
    } else if (preset === 'now24h') {
      setOpensAtInput(toDateTimeLocalValue(now));
      setClosesAtInput(toDateTimeLocalValue(now + 24 * 60 * 60 * 1000));
    } else {
      const tomorrow = new Date(now + 24 * 60 * 60 * 1000);
      tomorrow.setHours(9, 0, 0, 0);
      const start = tomorrow.getTime();
      setOpensAtInput(toDateTimeLocalValue(start));
      setClosesAtInput(toDateTimeLocalValue(start + 60 * 60 * 1000));
    }
  };

  const handleSaveQuiz = async (publishStatus: 'draft' | 'published') => {
    if (savingQuiz) return;
    setErrorMessage('');
    setStatusMessage('');

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMessage('Enter a quiz title before publishing.');
      setEditorStep(3);
      return;
    }
    if (questions.length === 0) {
      setErrorMessage('Upload, generate, or add at least 1 question before saving.');
      setEditorStep(1);
      return;
    }
    const incompleteIdx = questions.findIndex(
      (q) => !q.prompt.trim() || q.options.some((opt) => !opt.trim())
    );
    if (incompleteIdx >= 0) {
      const broken = questions[incompleteIdx];
      setErrorMessage(
        `Question ${incompleteIdx + 1} is missing a question prompt or one of its 4 options. Fix it in Step 2 first.`
      );
      setExpandedQuestionIds((prev) => ({ ...prev, [broken.id]: true }));
      setReviewFilter('incomplete');
      setEditorStep(2);
      return;
    }

    const cleanDescription =
      description.trim() ||
      `Year 1 MCQ quiz on ${topic.trim() || 'T-Level Digital Support & Security Core'}.`;
    const cleanTopic = topic.trim() || 'Year 1 Core';

    const schemaCheck = validateMcqQuizPayload({
      title: cleanTitle,
      description: cleanDescription,
      topic: cleanTopic,
      questions,
    });
    if (!schemaCheck.valid) {
      setErrorMessage(schemaCheck.message);
      setEditorStep(2);
      return;
    }

    const lintCheck = lintMcqQuizDraft(questions);
    if (lintCheck.errors.length > 0) {
      const firstErr = lintCheck.errors[0];
      setErrorMessage(`Fix quality error before saving: ${firstErr.message}`);
      if (firstErr.questionIndex !== null) {
        const badQ = questions[firstErr.questionIndex];
        if (badQ) setExpandedQuestionIds((prev) => ({ ...prev, [badQ.id]: true }));
      }
      setEditorStep(2);
      return;
    }

    const now = Date.now();
    const opensAtMs =
      availabilityMode === 'immediate'
        ? now - 30_000
        : parseDateTimeLocalValue(opensAtInput, now);
    const closesAtMs =
      availabilityMode === 'immediate'
        ? now + immediateDurationMinutes * 60 * 1000
        : parseDateTimeLocalValue(closesAtInput, opensAtMs + 60 * 60 * 1000);

    if (closesAtMs <= opensAtMs) {
      setErrorMessage('Shutdown time must be later than the opening time.');
      setEditorStep(3);
      return;
    }

    setSavingQuiz(true);
    try {
      await saveMcqQuiz(
        {
          quizId: editingQuizId ?? undefined,
          title: cleanTitle,
          description:
            description.trim() ||
            `Year 1 MCQ quiz on ${topic.trim() || 'T-Level Digital Support & Security Core'}.`,
          topic: topic.trim() || 'Year 1 Core',
          yearGroup: 'year1',
          sourceType,
          status: publishStatus,
          opensAtMs,
          closesAtMs,
          manualOverride,
          timeLimitMinutes: timeLimitEnabled ? timeLimitMinutes : null,
          allowResubmission,
          maxAttempts: allowResubmission ? maxAttempts : 1,
          scoringPolicy,
          showAnswersPolicy,
          shuffleQuestions,
          shuffleOptions,
          questions,
        },
        Boolean(editingQuizId)
      );
      soundFx.playDeployControl();
      await onRefresh();
      setStatusMessage(
        publishStatus === 'published'
          ? availabilityMode === 'immediate'
            ? `Published "${cleanTitle}" (${questions.length} questions) — it is OPEN NOW for Year 1 students.`
            : `Published "${cleanTitle}" (${questions.length} questions) for Year 1 students.`
          : `Saved "${cleanTitle}" as a draft.`
      );
      setView('library');
    } catch (err) {
      soundFx.playError();
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save quiz.');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleQuickControl = async (
    quiz: McqQuiz,
    action: 'open_now' | 'extend_10' | 'close_now'
  ) => {
    if (busyQuizId) return;
    setBusyQuizId(quiz.quizId);
    setErrorMessage('');
    setStatusMessage('');
    try {
      if (action === 'open_now') {
        await updateMcqQuizQuickControl(quiz, {
          status: 'published',
          manualOverride: 'force_open',
        });
        setStatusMessage(`"${quiz.title}" is now open for Year 1 students.`);
      } else if (action === 'extend_10') {
        const baseClose = Math.max(Date.now(), quiz.closesAtMs);
        await updateMcqQuizQuickControl(quiz, {
          status: 'published',
          manualOverride: quiz.manualOverride === 'force_closed' ? 'none' : quiz.manualOverride,
          closesAtMs: baseClose + 10 * 60 * 1000,
        });
        setStatusMessage(`Extended shutdown time for "${quiz.title}" by 10 minutes.`);
      } else {
        await updateMcqQuizQuickControl(quiz, {
          status: 'closed',
          manualOverride: 'force_closed',
        });
        setStatusMessage(`"${quiz.title}" has been shut down immediately.`);
      }
      soundFx.playClick();
      await onRefresh();
    } catch (err) {
      soundFx.playError();
      setErrorMessage(err instanceof Error ? err.message : 'Quick control failed.');
    } finally {
      setBusyQuizId(null);
    }
  };

  const handleDeleteQuiz = async (quiz: McqQuiz) => {
    if (busyQuizId) return;
    setBusyQuizId(quiz.quizId);
    setErrorMessage('');
    try {
      await deleteMcqQuizAndSubmissions(quiz.quizId);
      setConfirmDeleteQuizId(null);
      if (selectedMonitorQuizId === quiz.quizId) {
        setSelectedMonitorQuizId(null);
        setView('library');
      }
      soundFx.playClick();
      await onRefresh();
      setStatusMessage(`Deleted "${quiz.title}" and its recorded attempts.`);
    } catch (err) {
      soundFx.playError();
      setErrorMessage(err instanceof Error ? err.message : 'Could not delete quiz.');
    } finally {
      setBusyQuizId(null);
    }
  };

  const handleCopyMissingIds = async () => {
    if (!monitorAnalytics || monitorAnalytics.missingRows.length === 0) return;
    soundFx.playClick();
    const list = monitorAnalytics.missingRows.map((r) => `${r.studentId} (${r.cohortLabel})`).join('\n');
    try {
      await navigator.clipboard.writeText(list);
      setCopiedMissing(true);
      window.setTimeout(() => setCopiedMissing(false), 2200);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const renderAvailabilityStatus = (quiz: McqQuiz) => {
    const state = getEffectiveQuizAvailability(quiz);
    if (state === 'open') {
      return (
        <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold text-xs whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Open Now</span>
        </span>
      );
    }
    if (state === 'scheduled') {
      return (
        <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold text-xs whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Scheduled</span>
        </span>
      );
    }
    if (state === 'closed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-rose-300 font-semibold text-xs whitespace-nowrap">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Closed</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold text-xs whitespace-nowrap">
        <Edit3 className="w-3.5 h-3.5 shrink-0" />
        <span>Draft</span>
      </span>
    );
  };

  return (
    <div className="space-y-4" data-testid="tutor-mcq-studio">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-start gap-2 text-xs text-emerald-200 bg-emerald-950/35 border border-emerald-700/60 rounded-lg p-3"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* VIEW 1: QUIZ LIBRARY                                      */}
      {/* ========================================================= */}
      {view === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#0E1623] border border-slate-800">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-100 flex items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-emerald-400" />
                <span>Year 1 MCQ Quiz Studio &amp; Gradebook</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {year1Quizzes.length} {year1Quizzes.length === 1 ? 'quiz' : 'quizzes'} ·{' '}
                {year1Accounts.length} provisioned Year 1 Student IDs · AI quiz generator, teacher
                document import, live window controls &amp; Excel exports.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenYear1Cohort && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenYear1Cohort();
                  }}
                  data-testid="studio-open-y1-cohort-btn"
                  className="px-3.5 py-2 rounded-lg border border-amber-500/60 bg-amber-950/30 hover:border-amber-400 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-amber-400" />
                  <span>Year 1 Cohort &amp; IDs ({year1Accounts.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  exportYear1GradebookExcel({
                    quizzes: year1Quizzes,
                    submissions,
                    accounts,
                  });
                }}
                disabled={year1Accounts.length === 0 && submissions.length === 0}
                className="px-3.5 py-2 rounded-lg border border-emerald-600/60 bg-emerald-950/35 hover:border-emerald-400 disabled:opacity-45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export All Year 1 Grades (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => openNewQuizEditor('import')}
                data-testid="upload-y1-doc-btn"
                className="px-3.5 py-2 rounded-lg border border-sky-500/60 bg-sky-950/35 hover:border-sky-400 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
                <span>Upload Question Doc</span>
              </button>
              <button
                type="button"
                onClick={() => openNewQuizEditor('ca7')}
                data-testid="import-ca7-bank-btn"
                className="px-3.5 py-2 rounded-lg border border-amber-500/60 bg-amber-950/30 hover:border-amber-400 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpenCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>CA7 Question Bank ({CA7_CURATED_MCQ_COUNT})</span>
              </button>
              <button
                type="button"
                onClick={() => openNewQuizEditor('ai')}
                data-testid="new-y1-quiz-btn"
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>New AI Quiz</span>
              </button>
            </div>
          </div>

          {/* Server Key Protection & AI Capability Status Bar */}
          {serverCaps && (
            <div className="px-3.5 py-2 rounded-xl bg-[#0D1623] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 font-mono ${
                  serverCaps.serverGradingReady ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {serverCaps.serverGradingReady
                    ? 'Exam-Secure Mode: Server answer-key split (/mcqQuizKeys) active'
                    : 'Starter Compatibility Mode: set FIREBASE_SERVICE_ACCOUNT_JSON secret to enforce strict server key redaction'}
                </span>
              </span>
              <span
                className={`font-mono ${
                  serverCaps.aiConfigured ? 'text-sky-300' : 'text-slate-400'
                }`}
              >
                {serverCaps.aiConfigured ? 'Gemini AI Connected' : 'Gemini AI Key Not Set'}
              </span>
            </div>
          )}

          {/* Actionable Teacher Class Triage (Syllatra-style alerts) */}
          {year1Accounts.length > 0 &&
            (classTriage.worthTeaching.length > 0 || classTriage.worthAWord.length > 0) && (
              <div
                data-testid="y1-class-triage-panel"
                className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-4"
              >
                <div className="space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
                    Worth a Teaching Hour ({classTriage.worthTeaching.length})
                  </div>
                  {classTriage.worthTeaching.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No quiz topics currently exceed 50% cohort struggle or non-attempt.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {classTriage.worthTeaching.map((item) => (
                        <div
                          key={`${item.topic}-${item.quizTitle}`}
                          className="p-2.5 rounded-lg bg-[#0B111A] border border-amber-700/40 text-xs flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-100 truncate">
                              {item.topic} — {item.quizTitle}
                            </div>
                            <div className="text-[11px] text-slate-400">{item.reason}</div>
                          </div>
                          <span className="font-mono text-amber-300 shrink-0 tabular-nums">
                            {item.avgPercent !== null ? `${item.avgPercent}% avg` : '0 attempts'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-rose-300 font-semibold">
                    Worth a Word ({classTriage.worthAWord.length})
                  </div>
                  {classTriage.worthAWord.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      All active Year 1 students are participating above target thresholds.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {classTriage.worthAWord.map((stu) => (
                        <div
                          key={stu.studentId}
                          className="p-2 rounded-lg bg-[#0B111A] border border-rose-800/40 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-semibold text-slate-100">
                              {stu.studentId}
                            </span>{' '}
                            {stu.cohortLabel && (
                              <span className="text-[11px] text-slate-400">({stu.cohortLabel})</span>
                            )}
                            <div className="text-[11px] text-slate-400 truncate">{stu.detail}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-700/50 text-rose-200 font-mono text-[10px] uppercase shrink-0">
                            {stu.flag}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

          {year1Accounts.length === 0 && (
            <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-700/50 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 shrink-0 text-amber-400" />
                <span>
                  No Year 1 Student IDs exist yet. Create a Year 1 cohort batch so students can sign
                  in to take published quizzes and appear on live trackers &amp; Excel exports.
                </span>
              </div>
              {onOpenYear1Cohort && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onOpenYear1Cohort();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Year 1 Cohort &amp; IDs</span>
                </button>
              )}
            </div>
          )}

          {year1Quizzes.length === 0 ? (
            <div className="p-10 rounded-xl border border-slate-800 bg-[#0E1623] text-center space-y-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="font-display text-base font-bold text-slate-100">
                No Year 1 MCQ Quizzes Created Yet
              </div>
              <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                Generate tailored T-Level Year 1 multiple-choice quizzes from a study guide PDF/DOCX
                or prompt, or upload your own teacher question sheet to run timed, auto-graded
                assessments with Excel gradebooks.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => openNewQuizEditor('ai')}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Quiz with AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => openNewQuizEditor('import')}
                  className="px-4 py-2 rounded-lg border border-slate-700 bg-[#152030] hover:border-sky-400 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5 text-sky-400" />
                  <span>Import Teacher Question Document</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {year1Quizzes.map((quiz) => {
                const quizSubs = submissions.filter((s) => s.quizId === quiz.quizId);
                const uniqueSubmitters = new Set(quizSubs.map((s) => s.studentId)).size;
                const isBusy = busyQuizId === quiz.quizId;
                const availability = getEffectiveQuizAvailability(quiz);

                return (
                  <div
                    key={quiz.quizId}
                    className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 hover:border-slate-700 transition-colors space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          {renderAvailabilityStatus(quiz)}
                          <span className="text-slate-600">·</span>
                          <span className="text-xs text-slate-400">
                            {sourceTypeLabel(quiz.sourceType)}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className="text-xs font-mono text-slate-300 tabular-nums">
                            {quiz.questions.length} Qs
                          </span>
                          {quiz.timeLimitMinutes && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-xs font-mono text-amber-300 tabular-nums">
                                {quiz.timeLimitMinutes}m timer
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="font-display text-base font-bold text-slate-100 truncate">
                          {quiz.title}
                        </h4>
                        <p className="text-xs text-slate-400">
                          Window: {formatShortDateTime(quiz.opensAtMs)} →{' '}
                          {formatShortDateTime(quiz.closesAtMs)} ·{' '}
                          {quiz.allowResubmission
                            ? `Resubmits: ${quiz.maxAttempts === 0 ? 'Unlimited' : `Max ${quiz.maxAttempts}`} (${policyLabel(quiz.scoringPolicy)})`
                            : 'Single submission'}{' '}
                          · {revealLabel(quiz.showAnswersPolicy)}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-lg font-mono font-bold text-emerald-300 tabular-nums">
                          {uniqueSubmitters}
                          <span className="text-slate-500 text-xs font-normal">
                            /{year1Accounts.length || uniqueSubmitters} submitted
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {quizSubs.length} total {quizSubs.length === 1 ? 'attempt' : 'attempts'}
                        </div>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {availability !== 'open' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleQuickControl(quiz, 'open_now')}
                            className="px-2.5 py-1.5 rounded-md border border-emerald-600/60 bg-emerald-950/35 hover:border-emerald-400 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            <span>Open Now</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleQuickControl(quiz, 'extend_10')}
                          className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#141E2E] hover:border-sky-400 text-slate-200 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Clock className="w-3 h-3 text-sky-400" />
                          <span>+10m Close</span>
                        </button>
                        {availability !== 'closed' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleQuickControl(quiz, 'close_now')}
                            className="px-2.5 py-1.5 rounded-md border border-rose-800/60 bg-rose-950/30 hover:border-rose-500 text-rose-200 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Close Now</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openMonitorQuiz(quiz.quizId)}
                          className="px-3 py-1.5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>Monitor, Heatmap &amp; Exports</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditQuiz(quiz, false)}
                          className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#141E2E] hover:border-slate-500 text-slate-200 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditQuiz(quiz, true)}
                          className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#141E2E] hover:border-slate-500 text-slate-300 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Clone</span>
                        </button>
                        {confirmDeleteQuizId === quiz.quizId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteQuiz(quiz)}
                              className="px-2.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteQuizId(null)}
                              className="px-2 py-1.5 rounded-md border border-slate-700 text-slate-300 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteQuizId(quiz.quizId)}
                            aria-label={`Delete ${quiz.title}`}
                            className="p-1.5 rounded-md border border-rose-900/60 bg-rose-950/20 hover:border-rose-500 text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* VIEW 2: 3-STEP QUIZ WIZARD (SOURCE → REVIEW → PUBLISH)    */}
      {/* ========================================================= */}
      {view === 'editor' && (
        <div className="space-y-4">
          {/* Wizard Top Navigation & Stepper */}
          <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setView('library');
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-slate-500 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quiz Library</span>
            </button>

            <nav aria-label="Quiz creation steps" className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { step: 1 as EditorStep, label: '1. Upload or Generate', disabled: false },
                  {
                    step: 2 as EditorStep,
                    label: `2. Review Questions (${questions.length})`,
                    disabled: questions.length === 0,
                  },
                  {
                    step: 3 as EditorStep,
                    label: '3. Schedule & Publish',
                    disabled: questions.length === 0,
                  },
                ] as const
              ).map((item, idx) => {
                const isActive = editorStep === item.step;
                const isComplete =
                  (item.step === 1 && questions.length > 0 && editorStep > 1) ||
                  (item.step === 2 &&
                    questions.length > 0 &&
                    questionValidationStats.incompleteIndices.length === 0 &&
                    editorStep > 2);
                return (
                  <div key={item.step} className="inline-flex items-center gap-1.5">
                    {idx > 0 && <span className="text-slate-600 text-xs">→</span>}
                    <button
                      type="button"
                      disabled={item.disabled}
                      onClick={() => {
                        soundFx.playClick();
                        setErrorMessage('');
                        setEditorStep(item.step);
                      }}
                      data-testid={`wizard-step-${item.step}`}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isActive
                          ? 'bg-emerald-500 text-slate-950'
                          : isComplete
                            ? 'bg-emerald-950/40 border border-emerald-700/60 text-emerald-200 hover:border-emerald-400'
                            : 'bg-[#0B111A] border border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {isComplete && <Check className="w-3.5 h-3.5" />}
                      <span>{item.label}</span>
                    </button>
                  </div>
                );
              })}
            </nav>

            <button
              type="button"
              disabled={questions.length === 0}
              onClick={() => {
                soundFx.playClick();
                setPreviewIndex(0);
                setPreviewOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-sky-400 disabled:opacity-40 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-sky-400" />
              <span>Preview as Student</span>
            </button>
          </div>

          {/* =================================================== */}
          {/* STEP 1: CHOOSE SOURCE — UPLOAD DOC / AI / MANUAL    */}
          {/* =================================================== */}
          {editorStep === 1 && (
            <div className="space-y-4">
              {/* 4 Source Mode Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setErrorMessage('');
                    setAuthorTab('import');
                  }}
                  data-testid="source-mode-import"
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
                    authorTab === 'import'
                      ? 'bg-sky-950/35 border-sky-400'
                      : 'bg-[#0E1623] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Upload
                      className={`w-5 h-5 ${authorTab === 'import' ? 'text-sky-400' : 'text-slate-400'}`}
                    />
                    <span className="text-[11px] font-mono text-sky-300">Up to 50 Qs · Instant</span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-100">
                    Upload Teacher Question Doc
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Upload a Word (.docx), PDF, or text file with your ready-made MCQs. Extracts
                    verbatim and detects answer keys automatically.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setErrorMessage('');
                    setAuthorTab('ai');
                  }}
                  data-testid="source-mode-ai"
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
                    authorTab === 'ai'
                      ? 'bg-emerald-950/35 border-emerald-400'
                      : 'bg-[#0E1623] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Sparkles
                      className={`w-5 h-5 ${authorTab === 'ai' ? 'text-emerald-400' : 'text-slate-400'}`}
                    />
                    <span className="text-[11px] font-mono text-emerald-300">5–50 Qs · Custom</span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-100">
                    Generate Quiz with AI
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Build fresh T-Level Year 1 MCQs from a study guide document, topic preset, or
                    prompt with custom difficulty and count.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setErrorMessage('');
                    setAuthorTab('ca7');
                  }}
                  data-testid="source-mode-ca7"
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
                    authorTab === 'ca7'
                      ? 'bg-emerald-950/35 border-emerald-400'
                      : 'bg-[#0E1623] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <BookOpenCheck
                      className={`w-5 h-5 ${authorTab === 'ca7' ? 'text-emerald-400' : 'text-slate-400'}`}
                    />
                    <span className="text-[11px] font-mono text-emerald-300">
                      {CA7_CURATED_MCQ_COUNT} Curated
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-100">
                    CA7 Curriculum Bank
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Import ready-verified CBL CA7 Digital Environments topic quizzes (Topics 7.1–7.6)
                    in one click.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setErrorMessage('');
                    setAuthorTab('manual');
                  }}
                  data-testid="source-mode-manual"
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
                    authorTab === 'manual'
                      ? 'bg-amber-950/35 border-amber-400'
                      : 'bg-[#0E1623] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Edit3
                      className={`w-5 h-5 ${authorTab === 'manual' ? 'text-amber-400' : 'text-slate-400'}`}
                    />
                    <span className="text-[11px] font-mono text-amber-300">Full Control</span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-100">
                    Write Manually
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Start with a blank editor and author each question, distractor, and explanation
                    by hand.
                  </p>
                </button>
              </div>

              {/* Active Mode Panel */}
              <div className="p-5 rounded-xl bg-[#0E1623] border border-slate-800 space-y-4">
                {authorTab === 'import' && (
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-100">
                        Upload Your Teacher Question Document
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Selecting a file extracts your questions immediately and takes you straight
                        to Step 2 to review answer keys. Supports numbered MCQs (1. / A–D), bolded
                        Word answers, inline &quot;Answer: B&quot;, or an Answer Key section at the
                        end.
                      </p>
                    </div>

                    <input
                      ref={importFileInputRef}
                      type="file"
                      accept=".docx,.pdf,.txt,.md"
                      onChange={(e) => void handleFileSelect(e.target.files?.[0], 'import')}
                      className="hidden"
                    />

                    {/* Primary 1-Click Upload Drop Zone */}
                    <div className="p-6 rounded-xl border-2 border-dashed border-sky-600/50 bg-[#0B111A] text-center space-y-3">
                      {aiBusy ? (
                        <div className="py-3 space-y-2">
                          <Loader2 className="w-7 h-7 text-sky-400 animate-spin mx-auto" />
                          <div className="text-sm font-semibold text-sky-200">
                            {extractingLabel || 'Extracting questions...'}
                          </div>
                          <p className="text-xs text-slate-400">
                            Word documents with up to 50 structured MCQs extract in seconds.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/35 text-sky-400 flex items-center justify-center mx-auto">
                            <FileUp className="w-5 h-5" />
                          </div>
                          <div className="space-y-1">
                            <div className="text-sm font-semibold text-slate-100">
                              {importUploadedFile
                                ? `Last uploaded: ${importUploadedFile.fileName}`
                                : 'Choose your Word (.docx), PDF, or Text question sheet'}
                            </div>
                            <p className="text-xs text-slate-400">
                              Extracts automatically on file selection — no extra submit step needed
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => importFileInputRef.current?.click()}
                            data-testid="choose-teacher-docx-btn"
                            className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
                          >
                            <Upload className="w-4 h-4" />
                            <span>
                              {importUploadedFile
                                ? 'Upload Different Document'
                                : 'Select .docx / .pdf / .txt File'}
                            </span>
                          </button>
                        </>
                      )}
                    </div>

                    {/* Alternative: Paste questions directly */}
                    <div className="pt-2 border-t border-slate-800 space-y-2.5">
                      <label
                        htmlFor="import-raw-text"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Or Paste Teacher Questions Directly
                      </label>
                      <textarea
                        id="import-raw-text"
                        rows={4}
                        value={importRawText}
                        onChange={(e) => setImportRawText(e.target.value)}
                        placeholder={`1. Which protocol encrypts web traffic?\nA) HTTP\nB) HTTPS\nC) Telnet\nD) FTP\nAnswer: B`}
                        className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-400"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          Paste up to 50 numbered questions and click Extract to move to Step 2.
                        </span>
                        <button
                          type="button"
                          disabled={aiBusy || !importRawText.trim()}
                          onClick={() =>
                            void runParseTeacherDoc({ file: null, rawText: importRawText })
                          }
                          className="px-4 py-2 rounded-lg border border-sky-500/60 bg-sky-950/40 hover:border-sky-400 disabled:opacity-45 text-sky-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Extract Pasted Questions →</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {authorTab === 'ai' && (
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-100">
                        Generate Year 1 MCQs from Study Material or Prompt
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Configure your question count (5–50), difficulty, and topic, then generate.
                        You will review and edit every question in Step 2 before publishing.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Document upload + prompt */}
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                            Study Guide / Lesson Notes (Optional — PDF, DOCX, TXT, MD up to 10 MB)
                          </label>
                          <input
                            ref={aiFileInputRef}
                            type="file"
                            accept=".pdf,.docx,.txt,.md,.csv"
                            onChange={(e) => void handleFileSelect(e.target.files?.[0], 'ai')}
                            className="hidden"
                          />
                          <div className="p-3.5 rounded-lg border border-dashed border-slate-700 bg-[#0B111A] flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              {aiUploadedFile ? (
                                <div className="text-xs text-emerald-300 font-medium truncate">
                                  Attached: {aiUploadedFile.fileName}
                                </div>
                              ) : (
                                <div className="text-xs text-slate-400">
                                  Attach slides, revision handout, or curriculum notes to ground the
                                  questions
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {aiUploadedFile && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAiUploadedFile(null);
                                    if (aiFileInputRef.current) aiFileInputRef.current.value = '';
                                  }}
                                  className="p-1.5 rounded-md border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
                                  aria-label="Remove study file"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => aiFileInputRef.current?.click()}
                                className="px-3 py-1.5 rounded-md border border-slate-600 bg-[#141E2E] hover:border-emerald-400 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                              >
                                <FileUp className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{aiUploadedFile ? 'Replace File' : 'Attach File'}</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="ai-prompt-notes"
                            className="block text-xs font-semibold text-slate-200 mb-1"
                          >
                            Prompt / Learning Outcomes / Pasted Notes
                          </label>
                          <textarea
                            id="ai-prompt-notes"
                            rows={4}
                            value={aiPromptText}
                            onChange={(e) => setAiPromptText(e.target.value)}
                            placeholder="e.g. Focus on TCP/UDP port numbers, OSI layers 2-4, firewall packet filtering, and UK GDPR 72-hour reporting rules..."
                            className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                          />
                        </div>
                      </div>

                      {/* Customization controls */}
                      <div className="space-y-3">
                        <div>
                          <label
                            htmlFor="ai-topic-select"
                            className="block text-xs font-semibold text-slate-200 mb-1"
                          >
                            Year 1 Curriculum Topic
                          </label>
                          <select
                            id="ai-topic-select"
                            value={
                              YEAR1_TOPIC_PRESETS.includes(
                                topic as (typeof YEAR1_TOPIC_PRESETS)[number]
                              )
                                ? topic
                                : '__custom__'
                            }
                            onChange={(e) => {
                              if (e.target.value !== '__custom__') setTopic(e.target.value);
                            }}
                            className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                          >
                            {YEAR1_TOPIC_PRESETS.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                            <option value="__custom__">Custom topic (set in Step 3)</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                          <div>
                            <label
                              htmlFor="ai-q-count"
                              className="block text-[11px] font-semibold text-slate-300 mb-1"
                            >
                              Questions (5–50)
                            </label>
                            <input
                              id="ai-q-count"
                              type="number"
                              min={5}
                              max={50}
                              value={aiQuestionCount}
                              onChange={(e) =>
                                setAiQuestionCount(
                                  Math.max(5, Math.min(50, Number(e.target.value) || 5))
                                )
                              }
                              className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="ai-difficulty"
                              className="block text-[11px] font-semibold text-slate-300 mb-1"
                            >
                              Difficulty
                            </label>
                            <select
                              id="ai-difficulty"
                              value={aiDifficulty}
                              onChange={(e) =>
                                setAiDifficulty(
                                  e.target.value as
                                    | 'foundation'
                                    | 'intermediate'
                                    | 'challenge'
                                    | 'mixed'
                                )
                              }
                              className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                            >
                              <option value="mixed">Mixed (Balanced)</option>
                              <option value="foundation">Foundation</option>
                              <option value="intermediate">Intermediate</option>
                              <option value="challenge">Challenge</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="ai-style"
                              className="block text-[11px] font-semibold text-slate-300 mb-1"
                            >
                              Question Style
                            </label>
                            <select
                              id="ai-style"
                              value={aiStyle}
                              onChange={(e) =>
                                setAiStyle(e.target.value as 'recall' | 'scenario' | 'mixed')
                              }
                              className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                            >
                              <option value="mixed">Mixed</option>
                              <option value="recall">Knowledge Recall</option>
                              <option value="scenario">Applied Scenario</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="ai-extra"
                            className="block text-[11px] font-semibold text-slate-300 mb-1"
                          >
                            Extra Teacher Guidance (Optional)
                          </label>
                          <input
                            id="ai-extra"
                            type="text"
                            value={aiExtraInstructions}
                            onChange={(e) => setAiExtraInstructions(e.target.value)}
                            placeholder="e.g. Include at least 3 workplace troubleshooting scenarios"
                            className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={() => void handleGenerateAiQuiz()}
                          className="w-full py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          {aiBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                          <span>
                            {aiBusy
                              ? extractingLabel || `Generating ${aiQuestionCount} Questions...`
                              : `Generate ${aiQuestionCount} Questions & Continue →`}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {authorTab === 'ca7' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-bold text-slate-100">
                          Import Verified Content Area 7 (Digital Environments) Quiz Packs
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Curated directly from the CBL CA7 workbook (Topics 7.1–7.6) including all
                          36 official single-select items and 25 multi/two-tier synthesis questions.
                          Load any pack straight into Step 2 to customise or publish.
                        </p>
                      </div>
                      <a
                        href="/ca7/index.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0B111A] hover:border-emerald-400 text-xs font-semibold text-emerald-300 whitespace-nowrap"
                      >
                        Preview CA7 Workbook (/ca7/) ↗
                      </a>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {CA7_TOPIC_QUIZ_PRESETS.map((pack) => (
                        <div
                          key={pack.packId}
                          data-testid={`ca7-pack-${pack.packId}`}
                          className="p-4 rounded-xl bg-[#0B111A] border border-slate-800 hover:border-emerald-600/60 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                              <span className="text-emerald-300 font-semibold">
                                {pack.questions.length} MCQs · {pack.recommendedMinutes}m suggested
                              </span>
                              <span className="text-slate-500 truncate">{pack.packId}</span>
                            </div>
                            <div className="font-display text-sm font-bold text-slate-100">
                              {pack.title}
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">
                              {pack.description}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                            <button
                              type="button"
                              onClick={() => handleLoadCa7Pack(pack)}
                              data-testid={`load-ca7-pack-${pack.packId}`}
                              className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Rocket className="w-3.5 h-3.5" />
                              <span>Load into Quiz Editor</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadCa7Txt(pack)}
                              title="Download formatted quiz sheet (.txt)"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-slate-500 text-xs text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>.txt</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {authorTab === 'manual' && (
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-100">
                        Start a Manual Year 1 MCQ Quiz
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Give your quiz a starting title and topic, then build questions one by one
                        in Step 2.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="manual-title"
                          className="block text-[11px] font-semibold text-slate-300 mb-1"
                        >
                          Quiz Title
                        </label>
                        <input
                          id="manual-title"
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g. Week 5 — Network Protocols & Security Check"
                          className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="manual-topic"
                          className="block text-[11px] font-semibold text-slate-300 mb-1"
                        >
                          Topic Label
                        </label>
                        <input
                          id="manual-topic"
                          type="text"
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleStartManualQuiz}
                      className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>Start Writing Questions →</span>
                    </button>
                  </div>
                )}

                {questions.length > 0 && (
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-300 font-medium">
                      {questions.length} question{questions.length === 1 ? '' : 's'} currently loaded
                      in this draft.
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditorStep(2)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Return to Loaded Questions</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =================================================== */}
          {/* STEP 2: REVIEW QUESTIONS & CONFIRM ANSWER KEYS      */}
          {/* =================================================== */}
          {editorStep === 2 && (
            <div className="space-y-4">
              {/* Warnings from Document Parser / AI */}
              {(draftWarnings.length > 0 || questionValidationStats.lint.issues.length > 0) && (
                <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-600/60 space-y-1.5 text-xs text-amber-100">
                  <div className="font-semibold text-amber-300 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Pedagogical &amp; Key Check Before Publishing</span>
                    </span>
                    <span className="font-mono text-[11px]">
                      {questionValidationStats.lint.errors.length} errors ·{' '}
                      {questionValidationStats.lint.warnings.length} warnings
                    </span>
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-200/90 max-h-32 overflow-y-auto">
                    {Array.from(
                      new Set([...draftWarnings, ...questionValidationStats.lint.summaryWarnings])
                    )
                      .slice(0, 12)
                      .map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                  </ul>
                </div>
              )}

              {/* Compact Summary & Filter Toolbar */}
              <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-display text-sm font-bold text-slate-100">
                    Review Questions &amp; Confirm Answer Keys
                  </div>
                  <p className="text-xs text-slate-400 font-mono tabular-nums">
                    {questionValidationStats.total} loaded ·{' '}
                    <span className="text-emerald-300">
                      {questionValidationStats.detectedKeyCount} keys confirmed
                    </span>
                    {questionValidationStats.needsKeyCount > 0 && (
                      <>
                        {' '}
                        ·{' '}
                        <span className="text-amber-300">
                          {questionValidationStats.needsKeyCount} need key check
                        </span>
                      </>
                    )}
                    {questionValidationStats.incompleteIndices.length > 0 && (
                      <>
                        {' '}
                        ·{' '}
                        <span className="text-rose-300">
                          {questionValidationStats.incompleteIndices.length} incomplete
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B111A] border border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setReviewFilter('all')}
                      className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                        reviewFilter === 'all'
                          ? 'bg-slate-700 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      All ({questions.length})
                    </button>
                    {questionValidationStats.needsKeyCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setReviewFilter('needs_key')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                          reviewFilter === 'needs_key'
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-amber-300 hover:text-amber-200'
                        }`}
                      >
                        Needs Key Check ({questionValidationStats.needsKeyCount})
                      </button>
                    )}
                    {questionValidationStats.incompleteIndices.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setReviewFilter('incomplete')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                          reviewFilter === 'incomplete'
                            ? 'bg-rose-500 text-white'
                            : 'text-rose-300 hover:text-rose-200'
                        }`}
                      >
                        Incomplete ({questionValidationStats.incompleteIndices.length})
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      const created = createBlankQuestion(questions.length, topic);
                      setQuestions((prev) => [...prev, created]);
                      setExpandedQuestionIds((prev) => ({ ...prev, [created.id]: true }));
                      setReviewFilter('all');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-emerald-400 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Add Question</span>
                  </button>
                </div>
              </div>

              {/* Scannable Question List (click any A–D option directly to confirm/change answer key) */}
              {(() => {
                const indexedQuestions = questions
                  .map((q, idx) => ({ q, idx }))
                  .filter(({ q }) => {
                    if (reviewFilter === 'needs_key') return q.answerDetected === false;
                    if (reviewFilter === 'incomplete') {
                      return !q.prompt.trim() || q.options.some((opt) => !opt.trim());
                    }
                    return true;
                  });

                if (indexedQuestions.length === 0) {
                  return (
                    <div className="p-8 rounded-xl border border-dashed border-slate-800 bg-[#0E1623] text-center space-y-2 text-xs text-slate-400">
                      <div>
                        {questions.length === 0
                          ? 'No questions loaded yet.'
                          : 'No questions match this filter — all items look good here.'}
                      </div>
                      {reviewFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setReviewFilter('all')}
                          className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-slate-500 cursor-pointer"
                        >
                          Show All {questions.length} Questions
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div className="space-y-2.5">
                    {indexedQuestions.map(({ q, idx }) => {
                      const needsKeyCheck = q.answerDetected === false;
                      const isIncomplete = !q.prompt.trim() || q.options.some((o) => !o.trim());
                      const isExpanded = Boolean(expandedQuestionIds[q.id]) || isIncomplete;
                      const isRegenerating = regenQuestionId === q.id;
                      const qLintIssues = questionValidationStats.lint.byQuestionIndex[idx] ?? [];

                      return (
                        <div
                          key={q.id}
                          className={`p-3.5 rounded-xl bg-[#0E1623] border space-y-2.5 ${
                            isIncomplete
                              ? 'border-rose-500/70'
                              : needsKeyCheck
                                ? 'border-amber-500/70'
                                : 'border-slate-800'
                          }`}
                        >
                          {/* Card Top Row */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                                Q{idx + 1}
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className="text-slate-400">{q.topicTag || topic}</span>
                              <span className="text-slate-600">·</span>
                              <span className="capitalize text-slate-400">{q.difficulty}</span>
                              <span className="text-slate-600">·</span>
                              {isIncomplete ? (
                                <span className="text-rose-300 font-semibold">
                                  Missing stem or option
                                </span>
                              ) : needsKeyCheck ? (
                                <span className="text-amber-300 font-semibold">
                                  Click the correct option (A–D) to confirm key
                                </span>
                              ) : (
                                <span className="text-emerald-300 font-mono font-semibold">
                                  Key:{' '}
                                  {q.correctIndex === 0 ||
                                  q.correctIndex === 1 ||
                                  q.correctIndex === 2 ||
                                  q.correctIndex === 3
                                    ? OPTION_LETTERS[q.correctIndex]
                                    : '?'}{' '}
                                  ✓
                                </span>
                              )}
                              {qLintIssues.map((issue, lIdx) => (
                                <span
                                  key={`${issue.code}-${lIdx}`}
                                  title={issue.message}
                                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${
                                    issue.severity === 'error'
                                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  }`}
                                >
                                  {issue.code}
                                </span>
                              ))}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedQuestionIds((prev) => ({
                                    ...prev,
                                    [q.id]: !isExpanded,
                                  }))
                                }
                                className="px-2.5 py-1 rounded-md border border-slate-700 bg-[#141E2E] hover:border-sky-400 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                {isExpanded ? (
                                  <>
                                    <ChevronUp className="w-3 h-3" />
                                    <span>Collapse</span>
                                  </>
                                ) : (
                                  <>
                                    <Edit3 className="w-3 h-3 text-sky-400" />
                                    <span>Edit Text</span>
                                    <ChevronDown className="w-3 h-3" />
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(regenQuestionId)}
                                onClick={() => void handleRegenerateSingle(idx)}
                                className="px-2 py-1 rounded-md border border-slate-700 bg-[#141E2E] hover:border-emerald-400 disabled:opacity-45 text-[11px] font-medium text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                                title="Replace this question using AI"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 text-emerald-400 ${isRegenerating ? 'animate-spin' : ''}`}
                                />
                                <span className="hidden sm:inline">
                                  {isRegenerating ? 'Regen...' : 'AI Replace'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveQuestion(idx, -1)}
                                aria-label={`Move question ${idx + 1} up`}
                                className="p-1 rounded-md border border-slate-700 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === questions.length - 1}
                                onClick={() => moveQuestion(idx, 1)}
                                aria-label={`Move question ${idx + 1} down`}
                                className="p-1 rounded-md border border-slate-700 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeQuestion(idx)}
                                aria-label={`Remove question ${idx + 1}`}
                                className="p-1 rounded-md border border-rose-900/60 text-rose-300 hover:border-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Compact Read + 1-Click Key Confirmation View */}
                          {!isExpanded ? (
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-slate-100 leading-relaxed">
                                {q.prompt}
                              </p>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                                {([0, 1, 2, 3] as const).map((optIdx) => {
                                  const isSelected = q.correctIndex === optIdx;
                                  const isUnconfirmedDefault = isSelected && needsKeyCheck;
                                  return (
                                    <button
                                      key={optIdx}
                                      type="button"
                                      onClick={() => {
                                        soundFx.playClick();
                                        updateQuestionField(idx, 'correctIndex', optIdx);
                                      }}
                                      className={`px-2.5 py-2 rounded-lg border text-left text-xs flex items-start gap-2 transition-colors cursor-pointer ${
                                        isUnconfirmedDefault
                                          ? 'border-amber-500/80 bg-amber-950/30 text-amber-100'
                                          : isSelected
                                            ? 'border-emerald-500/70 bg-emerald-950/30 text-emerald-100'
                                            : 'border-slate-800 bg-[#0B111A] hover:border-slate-600 text-slate-300'
                                      }`}
                                    >
                                      <span
                                        className={`font-mono font-bold shrink-0 ${
                                          isUnconfirmedDefault
                                            ? 'text-amber-300'
                                            : isSelected
                                              ? 'text-emerald-400'
                                              : 'text-slate-500'
                                        }`}
                                      >
                                        {OPTION_LETTERS[optIdx]}.
                                      </span>
                                      <span className="flex-1 leading-snug">{q.options[optIdx]}</span>
                                      {isSelected && (
                                        <span
                                          className={`text-[10px] font-semibold shrink-0 ${
                                            isUnconfirmedDefault
                                              ? 'text-amber-300'
                                              : 'text-emerald-400'
                                          }`}
                                        >
                                          {isUnconfirmedDefault ? 'Verify?' : 'Correct'}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                              {q.explanation && (
                                <p className="text-[11px] text-slate-400 leading-snug">
                                  <span className="text-slate-300 font-medium">Explanation:</span>{' '}
                                  {q.explanation}
                                </p>
                              )}
                            </div>
                          ) : (
                            /* Full Inline Editor View */
                            <div className="space-y-3 pt-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={q.difficulty}
                                  onChange={(e) =>
                                    updateQuestionField(
                                      idx,
                                      'difficulty',
                                      e.target.value as McqDifficulty
                                    )
                                  }
                                  aria-label={`Question ${idx + 1} difficulty`}
                                  className="rounded-md bg-[#0B111A] border border-slate-700 px-2 py-1 text-[11px] text-slate-200"
                                >
                                  <option value="foundation">Foundation</option>
                                  <option value="intermediate">Intermediate</option>
                                  <option value="challenge">Challenge</option>
                                </select>
                                <input
                                  type="text"
                                  value={q.topicTag}
                                  onChange={(e) =>
                                    updateQuestionField(idx, 'topicTag', e.target.value)
                                  }
                                  aria-label={`Question ${idx + 1} topic tag`}
                                  placeholder="Topic tag"
                                  className="w-44 rounded-md bg-[#0B111A] border border-slate-700 px-2 py-1 text-[11px] text-slate-300"
                                />
                              </div>

                              <textarea
                                rows={2}
                                value={q.prompt}
                                onChange={(e) => updateQuestionField(idx, 'prompt', e.target.value)}
                                placeholder="Enter the multiple-choice question prompt..."
                                className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                              />

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {([0, 1, 2, 3] as const).map((optIdx) => {
                                  const isCorrect = q.correctIndex === optIdx;
                                  return (
                                    <div
                                      key={optIdx}
                                      className={`flex items-center gap-2 p-2 rounded-lg border ${
                                        isCorrect
                                          ? 'border-emerald-500/70 bg-emerald-950/25'
                                          : 'border-slate-800 bg-[#0B111A]'
                                      }`}
                                    >
                                      <input
                                        type="radio"
                                        name={`correct-${q.id}`}
                                        checked={isCorrect}
                                        onChange={() =>
                                          updateQuestionField(idx, 'correctIndex', optIdx)
                                        }
                                        aria-label={`Mark option ${OPTION_LETTERS[optIdx]} correct for Q${idx + 1}`}
                                        className="accent-emerald-500 cursor-pointer shrink-0"
                                      />
                                      <span className="font-mono text-xs font-bold text-slate-400 w-4 shrink-0">
                                        {OPTION_LETTERS[optIdx]}
                                      </span>
                                      <input
                                        type="text"
                                        value={q.options[optIdx]}
                                        onChange={(e) =>
                                          updateQuestionOption(idx, optIdx, e.target.value)
                                        }
                                        placeholder={`Option ${OPTION_LETTERS[optIdx]}`}
                                        className="flex-1 bg-transparent text-xs text-slate-100 focus:outline-none"
                                      />
                                    </div>
                                  );
                                })}
                              </div>

                              <input
                                type="text"
                                value={q.explanation}
                                onChange={(e) =>
                                  updateQuestionField(idx, 'explanation', e.target.value)
                                }
                                placeholder="Feedback explanation shown to students after grading (optional)..."
                                className="w-full rounded-lg bg-[#0B111A] border border-slate-800 px-3 py-1.5 text-xs text-slate-300 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-400"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Sticky Bottom Action Bar for Step 2 */}
              <div className="sticky bottom-0 z-10 p-3.5 rounded-xl bg-[#101928]/95 backdrop-blur border border-slate-700 shadow-lg flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setEditorStep(1);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0B111A] hover:border-slate-500 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back: Change Source</span>
                </button>

                <div className="text-xs font-mono text-slate-300 tabular-nums">
                  {questionValidationStats.completeCount}/{questionValidationStats.total} complete
                  {questionValidationStats.needsKeyCount > 0 && (
                    <span className="text-amber-300 ml-2">
                      · {questionValidationStats.needsKeyCount} unconfirmed key
                      {questionValidationStats.needsKeyCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={questions.length === 0}
                  onClick={() => {
                    soundFx.playClick();
                    setErrorMessage('');
                    setEditorStep(3);
                  }}
                  data-testid="wizard-next-schedule-btn"
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Continue: Schedule &amp; Publish</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* =================================================== */}
          {/* STEP 3: SCHEDULE, CLASSROOM RULES & PUBLISH         */}
          {/* =================================================== */}
          {editorStep === 3 && (
            <div className="space-y-4">
              {/* Quiz Details & Availability */}
              <div className="p-5 rounded-xl bg-[#0E1623] border border-slate-800 space-y-4">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-100">
                    Quiz Details &amp; Open Window
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Choose whether this {questions.length}-question quiz opens immediately for Year
                    1 students or at a scheduled classroom time.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label
                      htmlFor="quiz-title-input"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Quiz Title
                    </label>
                    <input
                      id="quiz-title-input"
                      type="text"
                      maxLength={120}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Week 4 — OSI Model & Security Controls Check"
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quiz-topic-input"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      Topic Label
                    </label>
                    <input
                      id="quiz-topic-input"
                      type="text"
                      maxLength={80}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                  </div>
                </div>

                {/* Availability Mode Toggle: Open Immediately vs Custom Schedule */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setAvailabilityMode('immediate');
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                      availabilityMode === 'immediate'
                        ? 'bg-emerald-950/35 border-emerald-400'
                        : 'bg-[#0B111A] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                      <Rocket
                        className={`w-4 h-4 ${
                          availabilityMode === 'immediate' ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      />
                      <span>Open Immediately on Publish</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Students can start the quiz the instant you click Publish, with an automatic
                      shutdown timer.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setAvailabilityMode('scheduled');
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                      availabilityMode === 'scheduled'
                        ? 'bg-sky-950/35 border-sky-400'
                        : 'bg-[#0B111A] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                      <CalendarClock
                        className={`w-4 h-4 ${
                          availabilityMode === 'scheduled' ? 'text-sky-400' : 'text-slate-400'
                        }`}
                      />
                      <span>Schedule Custom Open &amp; Shutdown Window</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Pick exact opening and shutdown dates/times for a future lesson or exam slot.
                    </p>
                  </button>
                </div>

                {availabilityMode === 'immediate' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#0B111A] border border-slate-800">
                    <div>
                      <label
                        htmlFor="immediate-duration-select"
                        className="block text-[11px] font-semibold text-slate-300 mb-1"
                      >
                        Keep Quiz Open For
                      </label>
                      <select
                        id="immediate-duration-select"
                        value={immediateDurationMinutes}
                        onChange={(e) => setImmediateDurationMinutes(Number(e.target.value))}
                        className="w-full rounded-lg bg-[#121B28] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                      >
                        {IMMEDIATE_DURATION_OPTIONS.map((opt) => (
                          <option key={opt.minutes} value={opt.minutes}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Per-Attempt Countdown Timer
                      </label>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={timeLimitEnabled}
                            onChange={(e) => setTimeLimitEnabled(e.target.checked)}
                            className="rounded border-slate-600 bg-[#0B111A] text-emerald-500"
                          />
                          <span>Enabled</span>
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={180}
                          disabled={!timeLimitEnabled}
                          value={timeLimitMinutes}
                          onChange={(e) =>
                            setTimeLimitMinutes(
                              Math.max(5, Math.min(180, Number(e.target.value) || 15))
                            )
                          }
                          aria-label="Timer minutes"
                          className="w-20 rounded-lg bg-[#121B28] border border-slate-700 disabled:opacity-45 px-2.5 py-2 font-mono text-xs text-slate-100"
                        />
                        <span className="text-xs text-slate-400">mins</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 p-3.5 rounded-lg bg-[#0B111A] border border-slate-800">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-400 mr-1">Quick presets:</span>
                      <button
                        type="button"
                        onClick={() => applySchedulePreset('now45')}
                        className="px-2.5 py-1 rounded-md border border-slate-700 bg-[#141E2E] hover:border-emerald-400 text-[11px] text-slate-300 cursor-pointer"
                      >
                        Now (45m)
                      </button>
                      <button
                        type="button"
                        onClick={() => applySchedulePreset('now24h')}
                        className="px-2.5 py-1 rounded-md border border-slate-700 bg-[#141E2E] hover:border-emerald-400 text-[11px] text-slate-300 cursor-pointer"
                      >
                        Now (24h)
                      </button>
                      <button
                        type="button"
                        onClick={() => applySchedulePreset('tomorrow9')}
                        className="px-2.5 py-1 rounded-md border border-slate-700 bg-[#141E2E] hover:border-sky-400 text-[11px] text-slate-300 cursor-pointer"
                      >
                        Tomorrow 09:00–10:00
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label
                          htmlFor="quiz-opens-at"
                          className="block text-[11px] font-semibold text-slate-300 mb-1"
                        >
                          Quiz Opens At
                        </label>
                        <input
                          id="quiz-opens-at"
                          type="datetime-local"
                          value={opensAtInput}
                          onChange={(e) => setOpensAtInput(e.target.value)}
                          className="w-full rounded-lg bg-[#121B28] border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="quiz-closes-at"
                          className="block text-[11px] font-semibold text-slate-300 mb-1"
                        >
                          Quiz Shuts Down At
                        </label>
                        <input
                          id="quiz-closes-at"
                          type="datetime-local"
                          value={closesAtInput}
                          onChange={(e) => setClosesAtInput(e.target.value)}
                          className="w-full rounded-lg bg-[#121B28] border border-slate-700 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Per-Attempt Countdown Timer
                        </label>
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={timeLimitEnabled}
                              onChange={(e) => setTimeLimitEnabled(e.target.checked)}
                              className="rounded border-slate-600 bg-[#0B111A] text-emerald-500"
                            />
                            <span>Enabled</span>
                          </label>
                          <input
                            type="number"
                            min={5}
                            max={180}
                            disabled={!timeLimitEnabled}
                            value={timeLimitMinutes}
                            onChange={(e) =>
                              setTimeLimitMinutes(
                                Math.max(5, Math.min(180, Number(e.target.value) || 15))
                              )
                            }
                            aria-label="Timer minutes"
                            className="w-20 rounded-lg bg-[#121B28] border border-slate-700 disabled:opacity-45 px-2.5 py-2 font-mono text-xs text-slate-100"
                          />
                          <span className="text-xs text-slate-400">mins</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Classroom Rules Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Resubmissions */}
                  <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 space-y-2.5">
                    <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                      <span>Allow Resubmissions</span>
                      <input
                        type="checkbox"
                        checked={allowResubmission}
                        onChange={(e) => setAllowResubmission(e.target.checked)}
                        className="rounded border-slate-600 text-emerald-500"
                      />
                    </label>
                    {allowResubmission ? (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label
                            htmlFor="max-attempts-select"
                            className="block text-[10px] text-slate-400 mb-1"
                          >
                            Max Attempts
                          </label>
                          <select
                            id="max-attempts-select"
                            value={maxAttempts}
                            onChange={(e) => setMaxAttempts(Number(e.target.value))}
                            className="w-full rounded-md bg-[#121B28] border border-slate-700 px-2 py-1.5 text-xs text-slate-100"
                          >
                            <option value={2}>2 attempts</option>
                            <option value={3}>3 attempts</option>
                            <option value={5}>5 attempts</option>
                            <option value={0}>Unlimited</option>
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="scoring-policy-select"
                            className="block text-[10px] text-slate-400 mb-1"
                          >
                            Excel Final Grade
                          </label>
                          <select
                            id="scoring-policy-select"
                            value={scoringPolicy}
                            onChange={(e) => setScoringPolicy(e.target.value as McqScoringPolicy)}
                            className="w-full rounded-md bg-[#121B28] border border-slate-700 px-2 py-1.5 text-xs text-slate-100"
                          >
                            <option value="highest">Highest score</option>
                            <option value="latest">Latest attempt</option>
                            <option value="average">Average score</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400">
                        Students can submit once only within the open window.
                      </p>
                    )}
                  </div>

                  {/* Answer Reveal Policy */}
                  <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 space-y-2">
                    <label
                      htmlFor="reveal-policy-select"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Student Answer Reveal Policy
                    </label>
                    <select
                      id="reveal-policy-select"
                      value={showAnswersPolicy}
                      onChange={(e) =>
                        setShowAnswersPolicy(e.target.value as McqShowAnswersPolicy)
                      }
                      className="w-full rounded-md bg-[#121B28] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      <option value="immediate">Immediate (answers + explanations right away)</option>
                      <option value="after_close">After Close (unlocks once quiz shuts down)</option>
                      <option value="score_only">Score Only (hide answer key &amp; explanations)</option>
                    </select>
                    <p className="text-[11px] text-slate-400">
                      Prevents sharing answers mid-lesson when set to After Close or Score Only.
                    </p>
                  </div>

                  {/* Randomisation */}
                  <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 space-y-2">
                    <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                      <Shuffle className="w-3.5 h-3.5 text-sky-400" />
                      <span>Per-Student Randomisation</span>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shuffleQuestions}
                        onChange={(e) => setShuffleQuestions(e.target.checked)}
                      />
                      <span>Shuffle question order per student</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shuffleOptions}
                        onChange={(e) => setShuffleOptions(e.target.checked)}
                      />
                      <span>Shuffle option order (A–D) per student</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Pre-Publish Readiness Checklist */}
              <div className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">
                  Pre-Publish Readiness Check
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    {title.trim() ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span className={title.trim() ? 'text-slate-200' : 'text-rose-300'}>
                      {title.trim() ? `Title: "${title.trim()}"` : 'Enter a Quiz Title above'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {questionValidationStats.incompleteIndices.length === 0 &&
                      questions.length > 0 ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span
                        className={
                          questionValidationStats.incompleteIndices.length === 0 &&
                          questions.length > 0
                            ? 'text-slate-200'
                            : 'text-rose-300'
                        }
                      >
                        {questionValidationStats.completeCount}/{questionValidationStats.total}{' '}
                        questions complete
                      </span>
                    </div>
                    {questionValidationStats.incompleteIndices.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const firstBad = questions[questionValidationStats.incompleteIndices[0]];
                          if (firstBad) {
                            setExpandedQuestionIds((prev) => ({ ...prev, [firstBad.id]: true }));
                          }
                          setReviewFilter('incomplete');
                          setEditorStep(2);
                        }}
                        className="text-rose-300 underline hover:text-rose-200 cursor-pointer shrink-0"
                      >
                        Fix Q{questionValidationStats.incompleteIndices[0] + 1}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {questionValidationStats.needsKeyCount === 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <span
                      className={
                        questionValidationStats.needsKeyCount === 0
                          ? 'text-slate-200'
                          : 'text-amber-300'
                      }
                    >
                      {questionValidationStats.needsKeyCount === 0
                        ? `All ${questions.length} answer keys verified`
                        : `${questionValidationStats.needsKeyCount} question(s) flagged for key check (you can still publish)`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {year1Accounts.length > 0 ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span className={year1Accounts.length > 0 ? 'text-slate-200' : 'text-amber-300'}>
                        {year1Accounts.length > 0
                          ? `${year1Accounts.length} Year 1 Student IDs ready`
                          : '0 Year 1 Student IDs provisioned yet'}
                      </span>
                    </div>
                    {year1Accounts.length === 0 && onOpenYear1Cohort && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          onOpenYear1Cohort();
                        }}
                        className="text-amber-300 underline hover:text-amber-200 cursor-pointer shrink-0"
                      >
                        Create Year 1 Cohort
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Inline Error Banner Pinned Directly Above Publish Bar */}
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/45 border border-rose-700/80 rounded-lg p-3"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Sticky Bottom Publish Bar */}
              <div className="sticky bottom-0 z-10 p-4 rounded-xl bg-[#101928]/95 backdrop-blur border border-emerald-700/50 shadow-xl flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setEditorStep(2);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0B111A] hover:border-slate-500 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Questions</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingQuiz}
                    onClick={() => void handleSaveQuiz('draft')}
                    className="px-4 py-2 rounded-lg border border-slate-600 bg-[#141E2E] hover:border-slate-400 disabled:opacity-50 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={
                      savingQuiz ||
                      !title.trim() ||
                      questions.length === 0 ||
                      questionValidationStats.incompleteIndices.length > 0
                    }
                    onClick={() => void handleSaveQuiz('published')}
                    data-testid="publish-y1-quiz-btn"
                    className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    {savingQuiz ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Rocket className="w-4 h-4" />
                    )}
                    <span>
                      {savingQuiz
                        ? 'Publishing Quiz...'
                        : editingQuizId
                          ? 'Save & Publish Changes'
                          : availabilityMode === 'immediate'
                            ? `Publish & Open Now (${questions.length} Qs)`
                            : `Publish Scheduled Quiz (${questions.length} Qs)`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Student Preview Overlay */}
          {previewOpen && questions.length > 0 && (
            <div
              className="fixed inset-0 z-[60] bg-[#05080F]/90 p-4 flex items-center justify-center"
              role="dialog"
              aria-modal="true"
              aria-label="Student Quiz Preview"
            >
              <div className="w-full max-w-2xl rounded-xl bg-[#101825] border border-slate-700 overflow-hidden shadow-2xl">
                <div className="px-5 py-3.5 border-b border-slate-800 bg-[#152030] flex items-center justify-between">
                  <div>
                    <div className="text-xs font-mono text-emerald-400 uppercase tracking-wider">
                      Student View Preview · Q{previewIndex + 1} of {questions.length}
                    </div>
                    <div className="font-display text-sm font-bold text-slate-100">
                      {title || 'Untitled Year 1 Quiz'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(false)}
                    className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    aria-label="Close Student Preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6 space-y-4">
                  <div className="text-xs text-slate-400">
                    {questions[previewIndex].topicTag} · {questions[previewIndex].difficulty}
                  </div>
                  <p className="text-base font-semibold text-slate-100 leading-relaxed">
                    {questions[previewIndex].prompt || '(Empty prompt)'}
                  </p>
                  <div className="space-y-2">
                    {questions[previewIndex].options.map((opt, optIdx) => (
                      <div
                        key={optIdx}
                        className={`p-3 rounded-lg border text-sm flex items-center justify-between ${
                          questions[previewIndex].correctIndex === optIdx
                            ? 'border-emerald-500/60 bg-emerald-950/25 text-emerald-100'
                            : 'border-slate-800 bg-[#0B111A] text-slate-200'
                        }`}
                      >
                        <span>
                          <strong className="font-mono mr-2">{OPTION_LETTERS[optIdx]}.</strong>
                          {opt || '(Empty option)'}
                        </span>
                        {questions[previewIndex].correctIndex === optIdx && (
                          <span className="text-[11px] font-semibold text-emerald-400">
                            Correct Key
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                  {questions[previewIndex].explanation && (
                    <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 text-xs text-slate-300">
                      <strong className="text-slate-100">Explanation:</strong>{' '}
                      {questions[previewIndex].explanation}
                    </div>
                  )}
                </div>

                <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between">
                  <button
                    type="button"
                    disabled={previewIndex === 0}
                    onClick={() => setPreviewIndex((i) => Math.max(0, i - 1))}
                    className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={previewIndex >= questions.length - 1}
                    onClick={() => setPreviewIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs disabled:opacity-40 cursor-pointer"
                  >
                    Next Question
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* VIEW 3: LIVE SUBMISSION TRACKER, HEATMAP & EXPORTS        */}
      {/* ========================================================= */}
      {view === 'monitor' && monitorQuiz && monitorAnalytics && (
        <div className="space-y-4">
          {/* Header & Quick Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setView('library');
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Library</span>
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-display text-sm font-bold text-slate-100">
                    {monitorQuiz.title}
                  </h4>
                  {renderAvailabilityStatus(monitorQuiz)}
                </div>
                <p className="text-[11px] text-slate-400">
                  Policy: {policyLabel(monitorQuiz.scoringPolicy)} ·{' '}
                  {revealLabel(monitorQuiz.showAnswersPolicy)} · Closes{' '}
                  {formatShortDateTime(monitorQuiz.closesAtMs)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {year1Cohorts.length > 1 && (
                <select
                  value={cohortFilter}
                  onChange={(e) => setCohortFilter(e.target.value)}
                  aria-label="Filter by Year 1 cohort"
                  className="rounded-lg bg-[#0B111A] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="">All Year 1 Cohorts</option>
                  {year1Cohorts.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={monitorAnalytics.submittedRows.length === 0}
                onClick={() => {
                  soundFx.playClick();
                  const primarySubs = monitorAnalytics.submittedRows
                    .map((r) => r.primarySubmission)
                    .filter((s): s is McqSubmission => Boolean(s));
                  downloadCohortAnswerSheets(monitorQuiz, primarySubs);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-sky-400 disabled:opacity-45 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" />
                <span>Class Answer Sheets</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  exportYear1GradebookExcel({
                    quizzes: year1Quizzes,
                    submissions,
                    accounts,
                    selectedQuiz: monitorQuiz,
                    cohortFilter,
                  });
                }}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Quiz Grades (.xlsx)</span>
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800">
              <div className="text-[11px] text-slate-400">Submitted</div>
              <div className="font-mono text-xl font-bold text-emerald-300 tabular-nums mt-0.5">
                {monitorAnalytics.submittedCount}/{monitorAnalytics.totalRosterStudents}
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                {monitorAnalytics.completionPercent}% complete
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800">
              <div className="text-[11px] text-slate-400">Missing IDs</div>
              <div className="font-mono text-xl font-bold text-amber-300 tabular-nums mt-0.5">
                {monitorAnalytics.missingCount}
              </div>
              <div className="text-[11px] text-slate-500">Not submitted yet</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800">
              <div className="text-[11px] text-slate-400">Class Average</div>
              <div className="font-mono text-xl font-bold text-sky-300 tabular-nums mt-0.5">
                {monitorAnalytics.averagePercent !== null
                  ? `${monitorAnalytics.averagePercent}%`
                  : '—'}
              </div>
              <div className="text-[11px] text-slate-500">{policyLabel(monitorQuiz.scoringPolicy)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800">
              <div className="text-[11px] text-slate-400">Pass Rate (≥50%)</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                {monitorAnalytics.passRatePercent !== null
                  ? `${monitorAnalytics.passRatePercent}%`
                  : '—'}
              </div>
              <div className="text-[11px] text-slate-500">Submitted cohort</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0E1623] border border-slate-800">
              <div className="text-[11px] text-slate-400">Range (High / Low)</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                {monitorAnalytics.highestPercent !== null
                  ? `${monitorAnalytics.highestPercent}% / ${monitorAnalytics.lowestPercent}%`
                  : '—'}
              </div>
              <div className="text-[11px] text-slate-500">Across final grades</div>
            </div>
          </div>

          {/* Sub-Tabs: Live Tracker vs Missed-Question Heatmap */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B111A] border border-slate-800">
              <button
                type="button"
                onClick={() => setMonitorTab('tracker')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  monitorTab === 'tracker'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Live Submission Tracker ({monitorAnalytics.submittedCount}/{monitorAnalytics.totalRosterStudents})
              </button>
              <button
                type="button"
                onClick={() => setMonitorTab('heatmap')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  monitorTab === 'heatmap'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Missed-Question Heatmap ({monitorQuiz.questions.length} Qs)
              </button>
            </div>

            {monitorTab === 'tracker' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B111A] border border-slate-800 text-xs">
                  {(['all', 'submitted', 'missing'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTrackerFilter(f)}
                      className={`px-2.5 py-1 rounded text-xs font-medium capitalize cursor-pointer ${
                        trackerFilter === f
                          ? 'bg-slate-700 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f === 'missing'
                        ? `Missing (${monitorAnalytics.missingCount})`
                        : f === 'submitted'
                          ? `Submitted (${monitorAnalytics.submittedCount})`
                          : `All (${monitorAnalytics.totalRosterStudents})`}
                    </button>
                  ))}
                </div>

                {monitorAnalytics.missingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleCopyMissingIds()}
                    className="px-3 py-1.5 rounded-lg border border-amber-700/60 bg-amber-950/30 hover:border-amber-500 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedMissing ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMissing ? 'Copied Missing IDs' : 'Copy Missing IDs'}</span>
                  </button>
                )}
              </div>
            )}

            {monitorTab === 'heatmap' && (
              <button
                type="button"
                onClick={() => setHeatmapSortHardest((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-xs font-medium text-slate-200 cursor-pointer"
              >
                Sort: {heatmapSortHardest ? 'Most Missed First' : 'Question Order (Q1→QN)'}
              </button>
            )}
          </div>

          {/* LIVE SUBMISSION TRACKER TABLE */}
          {monitorTab === 'tracker' && (
            <div className="rounded-xl border border-slate-800 bg-[#0E1623] overflow-hidden">
              {(() => {
                const rows =
                  trackerFilter === 'submitted'
                    ? monitorAnalytics.submittedRows
                    : trackerFilter === 'missing'
                      ? monitorAnalytics.missingRows
                      : monitorAnalytics.allRows;

                if (rows.length === 0) {
                  return (
                    <div className="p-8 text-center text-xs text-slate-400">
                      No students match this filter yet.
                    </div>
                  );
                }

                return (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#101824] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-2.5">Student ID</th>
                          <th className="px-4 py-2.5">Cohort</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Attempts</th>
                          <th className="px-4 py-2.5">
                            Final Grade ({policyLabel(monitorQuiz.scoringPolicy)})
                          </th>
                          <th className="px-4 py-2.5">Submitted</th>
                          <th className="px-4 py-2.5 text-right">Answer Sheet</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {rows.map((row) => {
                          const chosenSubId = selectedAttemptByStudent[row.studentId];
                          const downloadSub =
                            row.allSubmissions.find((s) => s.submissionId === chosenSubId) ??
                            row.primarySubmission;
                          return (
                            <tr key={row.studentId} className="hover:bg-[#131E2E]">
                              <td className="px-4 py-2.5 font-mono font-semibold text-sky-300">
                                {row.studentId}
                              </td>
                              <td className="px-4 py-2.5 text-slate-300">{row.cohortLabel}</td>
                              <td className="px-4 py-2.5">
                                {row.submitted ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Submitted</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                                    <Clock className="w-3.5 h-3.5" />
                                    <span>Missing</span>
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-300 tabular-nums">
                                {row.attemptsCount}
                              </td>
                              <td className="px-4 py-2.5 font-mono font-semibold tabular-nums">
                                {row.finalScorePercent !== null ? (
                                  <span
                                    className={
                                      row.finalScorePercent >= 70
                                        ? 'text-emerald-300'
                                        : row.finalScorePercent >= 50
                                          ? 'text-sky-300'
                                          : 'text-rose-300'
                                    }
                                  >
                                    {row.finalScorePercent}% ({row.finalCorrectCount}/
                                    {row.totalQuestions})
                                  </span>
                                ) : (
                                  <span className="text-slate-500">—</span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-slate-400">
                                {row.latestSubmittedAtMs
                                  ? formatShortDateTime(row.latestSubmittedAtMs)
                                  : '—'}
                              </td>
                              <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                {downloadSub ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    {row.allSubmissions.length > 1 && (
                                      <select
                                        value={downloadSub.submissionId}
                                        onChange={(e) =>
                                          setSelectedAttemptByStudent((prev) => ({
                                            ...prev,
                                            [row.studentId]: e.target.value,
                                          }))
                                        }
                                        aria-label={`Select attempt for ${row.studentId}`}
                                        className="rounded bg-[#0B111A] border border-slate-700 px-1.5 py-1 text-[11px] font-mono text-slate-200"
                                      >
                                        {row.allSubmissions.map((s) => (
                                          <option key={s.submissionId} value={s.submissionId}>
                                            #{s.attemptNumber} ({s.scorePercent}%)
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        soundFx.playClick();
                                        downloadStudentAnswerSheet(monitorQuiz, downloadSub);
                                      }}
                                      className="px-2.5 py-1 rounded-md border border-sky-500/60 bg-sky-950/35 hover:border-sky-400 text-sky-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>Answer Sheet</span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-500 text-[11px]">No attempt</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          )}

          {/* MISSED-QUESTION ANALYTICS HEATMAP */}
          {monitorTab === 'heatmap' && (
            <div className="space-y-2.5">
              {monitorAnalytics.submittedCount === 0 ? (
                <div className="p-8 rounded-xl border border-slate-800 bg-[#0E1623] text-center text-xs text-slate-400">
                  Item-level accuracy and distractor heatmap will populate automatically as soon as
                  the first Year 1 student submits this quiz.
                </div>
              ) : (
                sortedHeatmap.map((item) => {
                  const barTone =
                    item.accuracyPercent < 60
                      ? 'bg-rose-500'
                      : item.accuracyPercent < 80
                        ? 'bg-amber-400'
                        : 'bg-emerald-500';
                  const statusTone =
                    item.accuracyPercent < 60
                      ? 'text-rose-300'
                      : item.accuracyPercent < 80
                        ? 'text-amber-300'
                        : 'text-emerald-300';
                  const statusLabel =
                    item.accuracyPercent < 60
                      ? 'Needs Reteach (<60%)'
                      : item.accuracyPercent < 80
                        ? 'Moderate (60–79%)'
                        : 'Strong (80%+)';

                  return (
                    <div
                      key={item.questionId}
                      className="p-4 rounded-xl bg-[#0E1623] border border-slate-800 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-mono font-bold text-slate-200">
                              Q{item.questionIndex + 1}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400">{item.topicTag}</span>
                            <span className="text-slate-600">·</span>
                            <span className="capitalize text-slate-400">{item.difficulty}</span>
                            <span className="text-slate-600">·</span>
                            <span className={`font-semibold inline-flex items-center gap-1 ${statusTone}`}>
                              {item.needsReteaching && <Flame className="w-3 h-3" />}
                              <span>{statusLabel}</span>
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-100 leading-relaxed">
                            {item.prompt}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <div className={`font-mono text-lg font-bold tabular-nums ${statusTone}`}>
                            {item.accuracyPercent}%
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            {item.correctCount}/{item.totalResponses} correct
                          </div>
                        </div>
                      </div>

                      {/* Accuracy Bar */}
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all ${barTone} ${accuracyWidthClass(item.accuracyPercent)}`}
                        />
                      </div>

                      {/* Option Distribution & Top Distractor */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                          {OPTION_LETTERS.map((letter, optIdx) => {
                            const count = item.optionDistribution[optIdx];
                            const isKey = optIdx === item.correctIndex;
                            return (
                              <span
                                key={letter}
                                className={
                                  isKey ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                                }
                              >
                                {letter}: {count}
                                {isKey ? ' ✓' : ''}
                              </span>
                            );
                          })}
                          {item.unansweredCount > 0 && (
                            <span className="text-slate-500">Blank: {item.unansweredCount}</span>
                          )}
                        </div>

                        {item.mostMissedDistractorIndex !== null && item.mostMissedDistractorText && (
                          <div className="text-rose-300/90">
                            Most chosen distractor:{' '}
                            <strong className="font-mono">
                              {OPTION_LETTERS[item.mostMissedDistractorIndex]} (
                              {item.mostMissedDistractorPercent}%)
                            </strong>{' '}
                            — {item.mostMissedDistractorText.slice(0, 72)}
                            {item.mostMissedDistractorText.length > 72 ? '…' : ''}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
