/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { SCENARIOS, getScenarioById } from './game/scenarios';
import {
  calculateFinalReport,
  calculateRemainingBudget,
  evaluateTask1aNode,
  evaluateTask1bRisk,
  evaluateTask1cDeployment,
} from './game/scoring';
import {
  deleteLocalDraft,
  loadLocalDrafts,
  loadSavedProgress,
  saveLocalDraft,
  saveScenarioResult,
} from './game/storage';
import { buildPlainTextDossier } from './game/dossierExport';
import {
  ActiveSession,
  CloudModularDraft,
  deleteStudentExamDraft,
  deleteStudentModularDraft,
  fetchStudentExamDrafts,
  fetchStudentModularDrafts,
  fetchStudentSavedProgress,
  ModularTaskId,
  resolveAuthSession,
  saveStudentExamAttempt,
  saveStudentExamDraft,
  saveStudentModularDraft,
  signOutAccount,
} from './game/cloudService';
import { soundFx } from './game/sound';
import { getBoardroomPushback } from './game/enhancementsData';
import {
  RedTeamSimulationSummary,
  simulateRedTeamAttacks,
} from './game/redTeamSimulation';
import {
  BoardroomPushbackSubmission,
  CiaPillar,
  ExamTimerPreset,
  ExtendedDeliverablesSubmission,
  FinalExamReport,
  GameMode,
  GameScreenState,
  NetworkNode,
  PacketLabSubmission,
  RemediationControl,
  ResponseFormat,
  SavedExamDraft,
  SavedScenarioProgress,
  Task1aSubmission,
  Task1bSubmission,
  Task1cSubmission,
  TaskPhase,
} from './game/types';
import { DeliverableSectionId } from './game/examDeliverables';
import {
  cloneLabDevices,
  evaluatePacketLab,
  executeCliCommand,
  LabDeviceState,
} from './game/packetLabEngine';
import { getPacketLabBlueprint } from './game/packetLabScenarios';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { Task1aView } from './components/Task1aView';
import { Task1bView } from './components/Task1bView';
import { Task1cView } from './components/Task1cView';
import { FieldGuideModal } from './components/FieldGuideModal';
import { PauseModal } from './components/PauseModal';
import { DebriefModal } from './components/DebriefModal';
import { BoardroomPushbackModal } from './components/BoardroomPushbackModal';
import { RedTeamReplayModal } from './components/RedTeamReplayModal';
import { ExaminerChallengeView } from './components/ExaminerChallengeView';
import { StudentLoginModal } from './components/StudentLoginModal';
import { ForcePasswordChangeModal } from './components/ForcePasswordChangeModal';
import { TutorAdminModal } from './components/TutorAdminModal';
import { StudentGuideModal } from './components/StudentGuideModal';
import { CaseFileModal } from './components/CaseFileModal';
import {
  DeliverableDraftsState,
  ExtendedDeliverablesModal,
} from './components/ExtendedDeliverablesModal';
import { Task1DesignMockView } from './components/Task1DesignMockView';
import { Task2MockView } from './components/Task2MockView';
import { Task3MockView } from './components/Task3MockView';
import { EspMoseyMockView } from './components/EspMoseyMockView';
import { EspTaskKey } from './game/espMoseyData';
import {
  createInitialEspTask1State,
  createInitialEspTask2State,
  createInitialEspTask3State,
  createInitialEspTask4aState,
  createInitialEspTask4bState,
  EspMoseyDraftBundle,
  loadEspMoseyDraft,
  saveEspMoseyDraft,
} from './game/espMoseyEngine';
import {
  CSDC_TASK1_BRIEF,
  loadTask1DesignDraft,
  saveTask1DesignDraft,
  Task1DesignDraft,
  Task1DesignTab,
} from './game/task1DesignEngine';
import { loadTask2Draft, saveTask2Draft, TASK2_SPEC, Task2Draft } from './game/task2Engine';
import { loadTask3Draft, saveTask3Draft, TASK3_SPEC, Task3Draft } from './game/task3Engine';
import {
  buildYear1GuestDemoQuiz,
  McqQuiz,
  McqSubmission,
  YearGroup,
} from './game/mcqTypes';
import {
  fetchAllMcqQuizzes,
  fetchPublishedYear1Quizzes,
  fetchStudentMcqSubmissions,
} from './game/mcqCloudService';
import { Year1QuizRunner } from './components/Year1QuizRunner';
import { Ca7SimLabView } from './components/Ca7SimLabView';
import { AccessibilityDrawer } from './components/AccessibilityDrawer';
import {
  AccessibilityPrefs,
  applyAccessibilityPrefsToDocument,
  applyExtraTimeSeconds,
  loadAccessibilityPrefs,
  saveAccessibilityPrefs,
} from './game/accessibility';
import { pushRouteHistory, readRouteFromLocation } from './game/router';
import { ESP_19601_META } from './game/espMoseyData';
import type { StudentActivityDescriptor } from './game/presenceEngine';
import { useStudentPresenceTracker } from './hooks/useStudentPresenceTracker';

function isModularTaskId(id: string): id is ModularTaskId {
  return (
    id === 'csdc-bristol-task1' ||
    id === 'csdc-bristol-task2' ||
    id === 'csdc-bristol-task3' ||
    id === 'esp-19601-task1' ||
    id === 'esp-19601-task2' ||
    id === 'esp-19601-task3' ||
    id === 'esp-19601-task4a' ||
    id === 'esp-19601-task4b'
  );
}

const EMPTY_DELIVERABLE_DRAFTS: DeliverableDraftsState = {
  executiveSummary: '',
  phasedRoadmap: '',
  testingAndDr: '',
};

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function getInitialResponseFormat(): ResponseFormat {
  if (typeof window === 'undefined') return 'guided';
  return new URLSearchParams(window.location.search).get('format') === 'written'
    ? 'written'
    : 'guided';
}

function getInitialScenarioId(): string {
  if (typeof window === 'undefined') return SCENARIOS[0].id;
  const param = new URLSearchParams(window.location.search).get('scenario');
  if (param && SCENARIOS.some((s) => s.id === param)) return param;
  return SCENARIOS[0].id;
}

function getInitialPhase(): TaskPhase {
  if (typeof window === 'undefined') return '1a';
  const param = new URLSearchParams(window.location.search).get('phase');
  if (param === '1b' || param === '1c') return param;
  return '1a';
}

function getInitialTask1cSubStep(): 'plan' | 'lab' {
  if (typeof window === 'undefined') return 'plan';
  return new URLSearchParams(window.location.search).get('lab') === '1' ? 'lab' : 'plan';
}

function coerceTimerPreset(seconds: number): ExamTimerPreset {
  if (seconds === 900 || seconds === 3600 || seconds === 10800 || seconds === 18000) {
    return seconds;
  }
  return 900;
}

function shouldAutostartTask1Mock(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('task1mock') === '1';
}

function shouldAutostartTask2Mock(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('task2mock') === '1';
}

function shouldAutostartTask3Mock(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('task3mock') === '1';
}

function getInitialTask1DesignTab(): Task1DesignTab | undefined {
  if (typeof window === 'undefined') return undefined;
  const act = new URLSearchParams(window.location.search).get('activity');
  if (act === 'brief') return 'brief';
  if (act === 'a' || act === 'activityA') return 'activityA';
  if (act === 'b' || act === 'activityB') return 'activityB';
  if (act === 'c' || act === 'activityC') return 'activityC';
  return undefined;
}

function getInitialYearGroup(): YearGroup | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const year = params.get('year');
  if (year === '1' || year === 'year1') return 'year1';
  if (
    year === '2' ||
    year === 'year2' ||
    params.get('autostart') === '1' ||
    params.get('task1mock') === '1' ||
    params.get('task2mock') === '1' ||
    params.get('task3mock') === '1'
  ) {
    return 'year2';
  }
  return null;
}

export default function App() {
  const [screenState, setScreenState] = useState<GameScreenState>(() => {
    if (shouldAutostartTask2Mock()) return 'task2-mock';
    if (shouldAutostartTask3Mock()) return 'task3-mock';
    if (shouldAutostart() && shouldAutostartTask1Mock()) return 'task1-design';
    if (shouldAutostart()) return 'playing';
    return readRouteFromLocation().screen;
  });
  const [task1InitialTab] = useState<Task1DesignTab | undefined>(() =>
    getInitialTask1DesignTab()
  );
  const [espInitialTask, setEspInitialTask] = useState<EspTaskKey>('pretask');
  const [task1DraftTick, setTask1DraftTick] = useState<number>(0);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(() =>
    getInitialScenarioId()
  );
  const [mode, setMode] = useState<GameMode>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'mock'
      ? 'mock'
      : 'study'
  );
  const [responseFormat, setResponseFormat] = useState<ResponseFormat>(() =>
    getInitialResponseFormat()
  );
  const [timerLimitSeconds, setTimerLimitSeconds] = useState<ExamTimerPreset>(3600);
  const [phase, setPhase] = useState<TaskPhase>(() => getInitialPhase());
  const [highestUnlockedPhase, setHighestUnlockedPhase] = useState<TaskPhase>(() =>
    getInitialPhase()
  );
  const [initialTask1cSubStep] = useState<'plan' | 'lab'>(() => getInitialTask1cSubStep());

  const [task1a, setTask1a] = useState<Record<string, Task1aSubmission>>({});
  const [task1b, setTask1b] = useState<Record<string, Task1bSubmission>>({});
  const [task1c, setTask1c] = useState<Record<string, Task1cSubmission>>({});
  const [packetLabDevices, setPacketLabDevices] = useState<Record<string, LabDeviceState>>(() =>
    cloneLabDevices(getPacketLabBlueprint(getInitialScenarioId()).devices)
  );
  const [pushbackSubmission, setPushbackSubmission] =
    useState<BoardroomPushbackSubmission | null>(null);
  const [pushbackOpen, setPushbackOpen] = useState<boolean>(false);
  const [pushbackTriggered, setPushbackTriggered] = useState<boolean>(false);
  const [deliverableDrafts, setDeliverableDrafts] = useState<DeliverableDraftsState>(
    EMPTY_DELIVERABLE_DRAFTS
  );
  const [deliverablesSubmission, setDeliverablesSubmission] =
    useState<ExtendedDeliverablesSubmission | null>(null);
  const [deliverablesOpen, setDeliverablesOpen] = useState<boolean>(false);
  const [caseFileOpen, setCaseFileOpen] = useState<boolean>(false);
  const [redTeamSimulation, setRedTeamSimulation] =
    useState<RedTeamSimulationSummary | null>(null);

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [finalReport, setFinalReport] = useState<FinalExamReport | null>(null);

  const [fieldGuideOpen, setFieldGuideOpen] = useState<boolean>(false);
  const [studentGuideOpen, setStudentGuideOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [savedProgress, setSavedProgress] = useState<Record<string, SavedScenarioProgress>>(() =>
    loadSavedProgress()
  );
  const [savedDrafts, setSavedDrafts] = useState<Record<string, SavedExamDraft>>(() =>
    loadLocalDrafts()
  );
  const [draftSavedNotice, setDraftSavedNotice] = useState<boolean>(false);

  // Multi-Year & Year 1 MCQ Platform State
  const [activeYear, setActiveYear] = useState<YearGroup | null>(() => {
    const initialYear = getInitialYearGroup();
    if (initialYear) return initialYear;
    return readRouteFromLocation().year;
  });
  const [a11yPrefs, setA11yPrefs] = useState<AccessibilityPrefs>(() => loadAccessibilityPrefs());
  const [a11yOpen, setA11yOpen] = useState<boolean>(false);
  const [year1Quizzes, setYear1Quizzes] = useState<McqQuiz[]>(() => [buildYear1GuestDemoQuiz()]);
  const [year1Submissions, setYear1Submissions] = useState<McqSubmission[]>([]);
  const [year1Loading, setYear1Loading] = useState<boolean>(false);
  const [year1LoadError, setYear1LoadError] = useState<string>('');
  const [activeMcqSession, setActiveMcqSession] = useState<{
    quiz: McqQuiz;
    attemptNumber: number;
    reviewSubmission: McqSubmission | null;
  } | null>(null);
  const [mcqLiveDetail, setMcqLiveDetail] = useState<string>('');

  // Classroom Account & Cloud Sync State
  const [session, setSession] = useState<ActiveSession>({ role: 'guest' });
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [loginInitialTab, setLoginInitialTab] = useState<'student' | 'tutor'>('student');
  const [tutorModalOpen, setTutorModalOpen] = useState<boolean>(false);
  const [cloudSaveStatus, setCloudSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );

  const isYearLocked = session.role === 'student';
  const mustChangePassword =
    session.role === 'student' && session.account.mustChangePassword;
  const activeStudentId =
    session.role === 'student' ? session.account.studentId : undefined;
  const accountOverlayOpen = loginModalOpen || tutorModalOpen || mustChangePassword;

  // Observe Firebase Auth state
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        const resolved = await resolveAuthSession(user);
        if (!active) return;
        setSession((prev) => {
          if (
            resolved.role === 'student' &&
            prev.role === 'student' &&
            prev.uid === resolved.uid &&
            prev.tempPasswordUsed
          ) {
            return { ...resolved, tempPasswordUsed: prev.tempPasswordUsed };
          }
          return resolved;
        });
      } catch {
        if (active) setSession({ role: 'guest' });
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Load cloud progress, classic drafts & modular Task 1/2/3 drafts when an active student signs in
  useEffect(() => {
    let cancelled = false;
    if (session.role === 'student' && !session.account.mustChangePassword) {
      Promise.all([
        fetchStudentSavedProgress(session.uid),
        fetchStudentExamDrafts(session.uid).catch(() => ({} as Record<string, SavedExamDraft>)),
        fetchStudentModularDrafts(session.uid).catch(
          () => ({} as Partial<Record<ModularTaskId, CloudModularDraft>>)
        ),
      ])
        .then(([cloudProgress, cloudDrafts, cloudModularDrafts]) => {
          if (cancelled) return;
          setSavedProgress(cloudProgress);
          setSavedDrafts({ ...loadLocalDrafts(), ...cloudDrafts });

          let hydratedAny = false;
          const t1Cloud = cloudModularDrafts['csdc-bristol-task1'];
          if (t1Cloud?.payload) {
            const localT1 = loadTask1DesignDraft();
            const cloudTime = Date.parse(t1Cloud.updatedAtIso) || 0;
            const localTime = localT1 ? Date.parse(localT1.updatedAtIso) || 0 : 0;
            if (!localT1 || cloudTime > localTime) {
              saveTask1DesignDraft(t1Cloud.payload as unknown as Task1DesignDraft);
              hydratedAny = true;
            }
          }
          const t2Cloud = cloudModularDrafts['csdc-bristol-task2'];
          if (t2Cloud?.payload) {
            const localT2 = loadTask2Draft();
            const cloudTime = Date.parse(t2Cloud.updatedAtIso) || 0;
            const localTime = localT2 ? Date.parse(localT2.updatedAtIso) || 0 : 0;
            if (!localT2 || cloudTime > localTime) {
              saveTask2Draft(t2Cloud.payload as unknown as Task2Draft);
              hydratedAny = true;
            }
          }
          const t3Cloud = cloudModularDrafts['csdc-bristol-task3'];
          if (t3Cloud?.payload) {
            const localT3 = loadTask3Draft();
            const cloudTime = Date.parse(t3Cloud.updatedAtIso) || 0;
            const localTime = localT3 ? Date.parse(localT3.updatedAtIso) || 0 : 0;
            if (!localT3 || cloudTime > localTime) {
              saveTask3Draft(t3Cloud.payload as unknown as Task3Draft);
              hydratedAny = true;
            }
          }

          // Hydrate ESP Series A (Bramwell & Crest) cloud drafts if newer than local bundle
          const espKeys: { id: ModularTaskId; field: keyof Pick<EspMoseyDraftBundle, 'task1' | 'task2' | 'task3' | 'task4a' | 'task4b'>; shortKey: string }[] = [
            { id: 'esp-19601-task1', field: 'task1', shortKey: 'task1' },
            { id: 'esp-19601-task2', field: 'task2', shortKey: 'task2' },
            { id: 'esp-19601-task3', field: 'task3', shortKey: 'task3' },
            { id: 'esp-19601-task4a', field: 'task4a', shortKey: 'task4a' },
            { id: 'esp-19601-task4b', field: 'task4b', shortKey: 'task4b' },
          ];
          const localEsp = loadEspMoseyDraft();
          const localEspTime = localEsp ? Date.parse(localEsp.updatedAtIso) || 0 : 0;
          let nextEspBundle: EspMoseyDraftBundle | null = null;
          let latestCloudEspIso = localEsp?.updatedAtIso ?? '';

          for (const entry of espKeys) {
            const cloudEsp = cloudModularDrafts[entry.id];
            const payloadValue = cloudEsp?.payload?.[entry.field];
            if (!cloudEsp || !payloadValue) continue;
            const cloudTime = Date.parse(cloudEsp.updatedAtIso) || 0;
            if (!localEsp || cloudTime > localEspTime) {
              if (!nextEspBundle) {
                nextEspBundle = localEsp
                  ? {
                      ...localEsp,
                      elapsedSecondsByTask: { ...localEsp.elapsedSecondsByTask },
                    }
                  : {
                      task1: createInitialEspTask1State(),
                      task2: createInitialEspTask2State(),
                      task3: createInitialEspTask3State(),
                      task4a: createInitialEspTask4aState(),
                      task4b: createInitialEspTask4bState(),
                      elapsedSecondsByTask: {},
                      updatedAtIso: cloudEsp.updatedAtIso,
                    };
              }
              (nextEspBundle as unknown as Record<string, unknown>)[entry.field] = payloadValue;
              if (cloudEsp.elapsedSeconds > 0) {
                nextEspBundle.elapsedSecondsByTask[entry.shortKey] = cloudEsp.elapsedSeconds;
              }
              if (cloudEsp.updatedAtIso > latestCloudEspIso) {
                latestCloudEspIso = cloudEsp.updatedAtIso;
              }
            }
          }
          if (nextEspBundle) {
            nextEspBundle.updatedAtIso = latestCloudEspIso || new Date().toISOString();
            saveEspMoseyDraft(nextEspBundle);
            hydratedAny = true;
          }

          if (hydratedAny) {
            setTask1DraftTick((t) => t + 1);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSavedProgress(loadSavedProgress());
            setSavedDrafts(loadLocalDrafts());
          }
        });
    } else if (session.role === 'guest') {
      setSavedProgress(loadSavedProgress());
      setSavedDrafts(loadLocalDrafts());
    }
    return () => {
      cancelled = true;
    };
  }, [session]);

  // Enforce strict year isolation for signed-in students
  useEffect(() => {
    if (session.role === 'student') {
      const assignedYear: YearGroup = session.account.yearGroup ?? 'year2';
      setActiveYear(assignedYear);
      if (
        assignedYear === 'year1' &&
        screenState !== 'title' &&
        screenState !== 'mcq-runner' &&
        screenState !== 'ca7-sim-lab'
      ) {
        setScreenState('title');
      }
      if (assignedYear === 'year2' && (screenState === 'mcq-runner' || screenState === 'ca7-sim-lab')) {
        setActiveMcqSession(null);
        setScreenState('title');
      }
    }
  }, [session, screenState]);

  // Load Year 1 MCQ quizzes and submissions appropriate to current role
  const loadYear1Data = useCallback(async () => {
    if (session.role === 'student') {
      if (session.account.yearGroup !== 'year1' || session.account.mustChangePassword) {
        setYear1Quizzes([]);
        setYear1Submissions([]);
        return;
      }
      setYear1Loading(true);
      setYear1LoadError('');
      try {
        const [quizzes, subs] = await Promise.all([
          fetchPublishedYear1Quizzes(),
          fetchStudentMcqSubmissions(session.uid),
        ]);
        setYear1Quizzes(quizzes);
        setYear1Submissions(subs);
      } catch (err) {
        setYear1Quizzes([]);
        setYear1Submissions([]);
        setYear1LoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load your Year 1 quizzes from cloud storage.'
        );
      } finally {
        setYear1Loading(false);
      }
      return;
    }

    if (session.role === 'tutor') {
      setYear1Loading(true);
      try {
        const allQuizzes = await fetchAllMcqQuizzes();
        const visibleY1 = allQuizzes.filter((q) => q.yearGroup === 'year1');
        setYear1Quizzes(visibleY1.length > 0 ? visibleY1 : [buildYear1GuestDemoQuiz()]);
      } catch {
        setYear1Quizzes([buildYear1GuestDemoQuiz()]);
      } finally {
        setYear1Loading(false);
      }
      return;
    }

    // Guest visitors get the built-in interactive Year 1 sample MCQ quiz
    setYear1Quizzes([buildYear1GuestDemoQuiz()]);
  }, [session]);

  useEffect(() => {
    void loadYear1Data();
  }, [loadYear1Data]);

  const scenario = useMemo(() => getScenarioById(selectedScenarioId), [selectedScenarioId]);
  const pushbackSpec = useMemo(() => getBoardroomPushback(scenario.id), [scenario.id]);
  const packetLabBlueprint = useMemo(() => getPacketLabBlueprint(scenario.id), [scenario.id]);

  const packetLabSubmission: PacketLabSubmission = useMemo(() => {
    const ev = evaluatePacketLab(packetLabBlueprint, packetLabDevices);
    return {
      scenarioId: scenario.id,
      objectivesMetCount: ev.objectivesMetCount,
      totalObjectives: ev.totalObjectives,
      probesPassedCount: ev.probesPassedCount,
      totalProbes: ev.totalProbes,
      pointsEarned: ev.pointsEarned,
      maxPoints: ev.maxPoints,
      percent: ev.percent,
      band: ev.band,
      totalCommandsRun: ev.totalCommandsRun,
      commandTranscript: ev.commandTranscript,
      objectiveSummaries: ev.objectives.map((o) => ({
        title: o.title,
        deviceHostname: o.deviceHostname,
        met: o.met,
        detail: o.detail,
      })),
    };
  }, [packetLabBlueprint, packetLabDevices, scenario.id]);

  const maxPoints = useMemo(() => {
    const vulnCount = scenario.nodes.filter((n) => n.vulnerability !== null).length;
    const compCount = scenario.nodes.length - vulnCount;
    const deliverablesMax = scenario.tier === 'exam' ? 90 : 0;
    return (
      vulnCount * 30 +
      compCount * 20 +
      vulnCount * 30 +
      vulnCount * 40 +
      packetLabBlueprint.maxPoints +
      deliverablesMax
    );
  }, [scenario, packetLabBlueprint]);

  const livePoints = useMemo(() => {
    const p1a = Object.values(task1a).reduce((sum, s) => sum + s.pointsEarned, 0);
    const p1b = Object.values(task1b).reduce((sum, s) => sum + s.pointsEarned, 0);
    const p1c = Object.values(task1c).reduce((sum, s) => sum + s.pointsEarned, 0);
    const pLab = packetLabSubmission.pointsEarned;
    const pDeliv = deliverablesSubmission?.totalPoints ?? 0;
    return p1a + p1b + p1c + pLab + pDeliv;
  }, [task1a, task1b, task1c, packetLabSubmission, deliverablesSubmission]);

  // Mirror state machine to document.body.dataset.state & persist accessibility prefs
  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  useEffect(() => {
    applyAccessibilityPrefsToDocument(a11yPrefs);
    saveAccessibilityPrefs(a11yPrefs);
  }, [a11yPrefs]);

  // History API route sync for primary portal views + browser Back/Forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = window.location.search;
    if (qs.includes('autostart=') || qs.includes('activity=') || qs.includes('scenario=')) {
      return;
    }
    if (
      screenState === 'title' ||
      screenState === 'ca7-sim-lab' ||
      screenState === 'examiner' ||
      screenState === 'esp-mosey' ||
      screenState === 'task1-design' ||
      screenState === 'task2-mock' ||
      screenState === 'task3-mock'
    ) {
      pushRouteHistory({ screen: screenState, year: activeYear });
    }
  }, [screenState, activeYear]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const next = readRouteFromLocation();
      setActiveYear((prev) => (isYearLocked ? prev : next.year));
      setScreenState(next.screen);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isYearLocked]);

  const effectiveTimerLimitSeconds = useMemo(
    () => applyExtraTimeSeconds(timerLimitSeconds, a11yPrefs.extraTimePct),
    [timerLimitSeconds, a11yPrefs.extraTimePct]
  );

  const handleSelectScenario = useCallback((id: string) => {
    setSelectedScenarioId(id);
    const chosen = getScenarioById(id);
    setTimerLimitSeconds(chosen.tier === 'exam' ? 10800 : 900);
    setPacketLabDevices(cloneLabDevices(getPacketLabBlueprint(id).devices));
  }, []);

  const resetRunState = useCallback(
    (scenarioIdOverride?: string) => {
      const targetId = scenarioIdOverride ?? selectedScenarioId;
      setPhase('1a');
      setHighestUnlockedPhase('1a');
      setTask1a({});
      setTask1b({});
      setTask1c({});
      setPacketLabDevices(cloneLabDevices(getPacketLabBlueprint(targetId).devices));
      setPushbackSubmission(null);
      setPushbackOpen(false);
      setPushbackTriggered(false);
      setDeliverableDrafts(EMPTY_DELIVERABLE_DRAFTS);
      setDeliverablesSubmission(null);
      setDeliverablesOpen(false);
      setCaseFileOpen(false);
      setRedTeamSimulation(null);
      setElapsedSeconds(0);
      setFinalReport(null);
      setFieldGuideOpen(false);
      setCloudSaveStatus('idle');
      setDraftSavedNotice(false);
    },
    [selectedScenarioId]
  );

  const persistCurrentDraft = useCallback(
    (overrides?: Partial<SavedExamDraft>, showToast = true) => {
      const commandsByDevice: Record<string, string[]> = {};
      for (const [devId, devState] of Object.entries(packetLabDevices)) {
        if (devState.commandHistory.length > 0) {
          commandsByDevice[devId] = devState.commandHistory;
        }
      }

      const draft: SavedExamDraft = {
        scenarioId: scenario.id,
        mode,
        responseFormat,
        timerLimitSeconds,
        phase: overrides?.phase ?? phase,
        highestUnlockedPhase: overrides?.highestUnlockedPhase ?? highestUnlockedPhase,
        elapsedSeconds: overrides?.elapsedSeconds ?? elapsedSeconds,
        task1a: overrides?.task1a ?? task1a,
        task1b: overrides?.task1b ?? task1b,
        task1c: overrides?.task1c ?? task1c,
        pushback: overrides?.pushback !== undefined ? overrides.pushback : pushbackSubmission,
        pushbackTriggered: overrides?.pushbackTriggered ?? pushbackTriggered,
        deliverableDrafts: overrides?.deliverableDrafts ?? deliverableDrafts,
        deliverablesSubmission:
          overrides?.deliverablesSubmission !== undefined
            ? overrides.deliverablesSubmission
            : deliverablesSubmission,
        packetLabCommandsByDevice: commandsByDevice,
        updatedAtIso: new Date().toISOString(),
      };

      const nextLocal = saveLocalDraft(draft);
      setSavedDrafts((prev) => ({ ...prev, ...nextLocal }));

      if (session.role === 'student' && !session.account.mustChangePassword) {
        void saveStudentExamDraft({
          studentAccount: session.account,
          draft,
        }).catch(() => {
          // Local draft fallback is already persisted
        });
      }

      if (showToast) {
        setDraftSavedNotice(true);
        window.setTimeout(() => setDraftSavedNotice(false), 2200);
      }
    },
    [
      scenario.id,
      mode,
      responseFormat,
      timerLimitSeconds,
      phase,
      highestUnlockedPhase,
      elapsedSeconds,
      task1a,
      task1b,
      task1c,
      packetLabDevices,
      pushbackSubmission,
      pushbackTriggered,
      deliverableDrafts,
      deliverablesSubmission,
      session,
    ]
  );

  const handleStartAssessment = useCallback(
    (scenarioIdOverride?: string) => {
      const targetId = typeof scenarioIdOverride === 'string' ? scenarioIdOverride : undefined;
      if (targetId && targetId !== selectedScenarioId) {
        setSelectedScenarioId(targetId);
        const chosen = getScenarioById(targetId);
        setTimerLimitSeconds(chosen.tier === 'exam' ? 10800 : 900);
      }
      soundFx.playPhaseAdvance();
      resetRunState(targetId);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setScreenState('playing');
    },
    [resetRunState, selectedScenarioId]
  );

  const handleResumeDraft = useCallback(
    (scenarioId: string) => {
      const draft = savedDrafts[scenarioId];
      if (!draft) {
        handleStartAssessment();
        return;
      }
      soundFx.playPhaseAdvance();
      setSelectedScenarioId(draft.scenarioId);
      setMode(draft.mode);
      setResponseFormat(draft.responseFormat);
      setTimerLimitSeconds(coerceTimerPreset(draft.timerLimitSeconds));
      setPhase(draft.phase);
      setHighestUnlockedPhase(draft.highestUnlockedPhase);
      setElapsedSeconds(draft.elapsedSeconds);
      setTask1a(draft.task1a ?? {});
      setTask1b(draft.task1b ?? {});
      setTask1c(draft.task1c ?? {});

      // Replay any saved Packet Lab CLI commands deterministically
      const restoredDevices = cloneLabDevices(getPacketLabBlueprint(draft.scenarioId).devices);
      if (draft.packetLabCommandsByDevice) {
        for (const [devId, cmds] of Object.entries(draft.packetLabCommandsByDevice)) {
          if (restoredDevices[devId] && Array.isArray(cmds)) {
            restoredDevices[devId] = cmds.reduce(
              (acc, cmd) => executeCliCommand(acc, cmd),
              restoredDevices[devId]
            );
          }
        }
      }
      setPacketLabDevices(restoredDevices);

      setPushbackSubmission(draft.pushback ?? null);
      setPushbackTriggered(Boolean(draft.pushbackTriggered));
      setPushbackOpen(false);
      setDeliverableDrafts(draft.deliverableDrafts ?? EMPTY_DELIVERABLE_DRAFTS);
      setDeliverablesSubmission(draft.deliverablesSubmission ?? null);
      setDeliverablesOpen(false);
      setCaseFileOpen(false);
      setRedTeamSimulation(null);
      setFinalReport(null);
      setFieldGuideOpen(false);
      setCloudSaveStatus('idle');
      setScreenState('playing');
    },
    [savedDrafts, handleStartAssessment]
  );

  const activeStudentForPresence =
    session.role === 'student' && !session.account.mustChangePassword
      ? session.account
      : null;

  const liveActivity = useMemo<StudentActivityDescriptor>(() => {
    if (screenState === 'mcq-runner' && activeMcqSession) {
      return {
        screen: 'y1-quiz',
        title: activeMcqSession.quiz.title,
        detail: mcqLiveDetail || `Attempt #${activeMcqSession.attemptNumber}`,
      };
    }
    if (screenState === 'ca7-sim-lab') {
      return {
        screen: 'y1-sim-lab',
        title: 'CA7 Interactive Visual Simulations',
        detail: 'Exploring Year 1 network, OSI, backup & virtualisation labs',
      };
    }
    if (screenState === 'task1-design') {
      return {
        screen: 'y2-task1',
        title: 'CSDC Task 1 · Designing a Security Solution',
        detail: `${mode === 'mock' ? 'Timed Mock' : 'Study Mode'} · Working on Task 1`,
      };
    }
    if (screenState === 'task2-mock') {
      return {
        screen: 'y2-task2',
        title: 'CSDC Task 2 · Patching & Policy',
        detail: `${mode === 'mock' ? 'Timed Mock' : 'Study Mode'} · Working on Task 2`,
      };
    }
    if (screenState === 'task3-mock') {
      return {
        screen: 'y2-task3',
        title: 'CSDC Task 3 · Incident Response & DR',
        detail: `${mode === 'mock' ? 'Timed Mock' : 'Study Mode'} · Working on Task 3`,
      };
    }
    if (screenState === 'esp-mosey') {
      const espMeta = ESP_19601_META[espInitialTask];
      return {
        screen: 'y2-esp',
        title: 'Practice ESP · Bramwell & Crest Heritage Ltd',
        detail: espMeta ? `${espMeta.taskLabel} · ${espMeta.title}` : 'Practice ESP workspace',
      };
    }
    if (screenState === 'examiner') {
      return {
        screen: 'y2-examiner',
        title: 'Year 2 · Be the Examiner',
        detail: 'Marking sample candidate answers',
      };
    }
    if (screenState === 'playing') {
      const phaseLabel =
        phase === '1a'
          ? 'Task 1a · Vulnerability Audit'
          : phase === '1b'
            ? 'Task 1b · 5×5 Risk Matrix'
            : 'Task 1c · Controls & Packet Lab';
      return {
        screen: 'y2-scenario',
        title: scenario.title,
        detail: `${phaseLabel} (${mode === 'mock' ? 'Timed Mock' : 'Study'})`,
      };
    }
    if (screenState === 'paused') {
      return {
        screen: 'paused',
        title: scenario.title,
        detail: 'Assessment Paused',
      };
    }
    if (screenState === 'replay') {
      return {
        screen: 'y2-replay',
        title: scenario.title,
        detail: 'Watching Red Team Attack Replay',
      };
    }
    if (screenState === 'gameover') {
      return {
        screen: 'y2-debrief',
        title: scenario.title,
        detail: finalReport
          ? `Reviewing Debrief · ${finalReport.grade} (${finalReport.overallPercent}%)`
          : 'Reviewing Final Debrief',
      };
    }
    if (activeYear === 'year1') {
      return {
        screen: 'y1-hub',
        title: 'Year 1 MCQ Quiz Hub',
        detail: 'Browsing scheduled Year 1 quizzes',
      };
    }
    return {
      screen: 'y2-hub',
      title: 'Year 2 Assessment Portal',
      detail: 'Browsing Year 2 mocks & reference guides',
    };
  }, [
    screenState,
    activeMcqSession,
    mcqLiveDetail,
    mode,
    espInitialTask,
    phase,
    scenario.title,
    finalReport,
    activeYear,
  ]);

  const { markOfflineNow } = useStudentPresenceTracker(activeStudentForPresence, liveActivity);

  const handleSignOut = useCallback(async () => {
    try {
      if (session.role === 'student') {
        await markOfflineNow();
      }
      await signOutAccount();
    } finally {
      setTutorModalOpen(false);
      setSession({ role: 'guest' });
      setActiveYear(null);
      setActiveMcqSession(null);
      setMcqLiveDetail('');
      setYear1Submissions([]);
      setScreenState('title');
      setSavedProgress(loadSavedProgress());
      setSavedDrafts(loadLocalDrafts());
    }
  }, [session.role, markOfflineNow]);

  const finishAndGrade = useCallback(
    (
      override1a?: Record<string, Task1aSubmission>,
      override1b?: Record<string, Task1bSubmission>,
      override1c?: Record<string, Task1cSubmission>,
      overrideElapsed?: number,
      overrideDeliverables?: ExtendedDeliverablesSubmission | null
    ) => {
      const effective1a = override1a ?? task1a;
      const effective1b = override1b ?? task1b;
      const effective1c = override1c ?? task1c;
      const effectiveDeliverables =
        overrideDeliverables !== undefined ? overrideDeliverables : deliverablesSubmission;

      const report = calculateFinalReport({
        scenario,
        mode,
        responseFormat,
        task1a: effective1a,
        task1b: effective1b,
        task1c: effective1c,
        pushback: pushbackSubmission,
        packetLab: packetLabSubmission,
        extendedDeliverables: effectiveDeliverables,
        elapsedSeconds: overrideElapsed ?? elapsedSeconds,
      });
      setFinalReport(report);
      setFieldGuideOpen(false);
      setPushbackOpen(false);
      setCaseFileOpen(false);
      setDeliverablesOpen(false);
      setScreenState('gameover');

      // Remove in-progress draft now that the assessment is submitted
      const remainingDrafts = deleteLocalDraft(scenario.id);
      setSavedDrafts(remainingDrafts);

      const updated = saveScenarioResult(report);
      setSavedProgress((prev) =>
        session.role === 'student'
          ? {
              ...prev,
              [report.scenarioId]: {
                bestPercent: Math.max(
                  prev[report.scenarioId]?.bestPercent ?? 0,
                  report.overallPercent
                ),
                bestGrade:
                  report.overallPercent >= (prev[report.scenarioId]?.bestPercent ?? 0)
                    ? report.grade
                    : prev[report.scenarioId].bestGrade,
                attempts: (prev[report.scenarioId]?.attempts ?? 0) + 1,
                lastPlayedIso: new Date().toISOString(),
              },
            }
          : updated
      );
      soundFx.playGradeFanfare(report.grade === 'Distinction' || report.grade === 'Merit');

      // Sync immutable attempt + written exam dossier to Firestore for signed-in students
      if (session.role === 'student' && !session.account.mustChangePassword) {
        const studentAccount = session.account;
        const studentUid = session.uid;
        const dossierText =
          `STUDENT ID: ${studentAccount.studentId}\nCOHORT: ${studentAccount.cohortLabel}\n\n` +
          buildPlainTextDossier({
            scenario,
            report,
            task1a: effective1a,
            task1b: effective1b,
            task1c: effective1c,
            pushback: pushbackSubmission,
            packetLab: packetLabSubmission,
            extendedDeliverables: effectiveDeliverables,
          });
        setCloudSaveStatus('saving');
        saveStudentExamAttempt({ studentAccount, report, dossierText })
          .then(async () => {
            setCloudSaveStatus('saved');
            await deleteStudentExamDraft(studentAccount, scenario.id);
            const synced = await fetchStudentSavedProgress(studentUid);
            setSavedProgress(synced);
          })
          .catch(() => {
            setCloudSaveStatus('error');
          });
      }
    },
    [
      scenario,
      mode,
      responseFormat,
      task1a,
      task1b,
      task1c,
      pushbackSubmission,
      packetLabSubmission,
      deliverablesSubmission,
      elapsedSeconds,
      session,
    ]
  );

  const handleSaveModularCloudDraft = useCallback(
    (taskId: ModularTaskId, elapsedSec: number, payload: Record<string, unknown>) => {
      if (session.role !== 'student' || session.account.mustChangePassword) return;
      void saveStudentModularDraft({
        studentAccount: session.account,
        taskId,
        elapsedSeconds: elapsedSec,
        payload,
      }).catch(() => {
        // Local storage draft is already saved as fallback
      });
    },
    [session]
  );

  const handleClearModularCloudDraft = useCallback(
    (taskId: ModularTaskId) => {
      if (session.role !== 'student' || session.account.mustChangePassword) return;
      void deleteStudentModularDraft(session.account, taskId).catch(() => {
        // Ignore deletion failure
      });
    },
    [session]
  );

  const handleCompleteTask1DesignAttempt = useCallback(
    (report: FinalExamReport, dossierText: string) => {
      const updated = saveScenarioResult(report);
      setSavedProgress((prev) =>
        session.role === 'student'
          ? {
              ...prev,
              [report.scenarioId]: {
                bestPercent: Math.max(
                  prev[report.scenarioId]?.bestPercent ?? 0,
                  report.overallPercent
                ),
                bestGrade:
                  report.overallPercent >= (prev[report.scenarioId]?.bestPercent ?? 0)
                    ? report.grade
                    : prev[report.scenarioId].bestGrade,
                attempts: (prev[report.scenarioId]?.attempts ?? 0) + 1,
                lastPlayedIso: new Date().toISOString(),
              },
            }
          : updated
      );

      if (session.role === 'student' && !session.account.mustChangePassword) {
        const studentAccount = session.account;
        const studentUid = session.uid;
        const fullDossier =
          `STUDENT ID: ${studentAccount.studentId}\nCOHORT: ${studentAccount.cohortLabel}\n\n` +
          dossierText;
        setCloudSaveStatus('saving');
        saveStudentExamAttempt({ studentAccount, report, dossierText: fullDossier })
          .then(async () => {
            setCloudSaveStatus('saved');
            if (isModularTaskId(report.scenarioId)) {
              await deleteStudentModularDraft(studentAccount, report.scenarioId);
            }
            const synced = await fetchStudentSavedProgress(studentUid);
            setSavedProgress(synced);
          })
          .catch(() => {
            setCloudSaveStatus('error');
          });
      }
    },
    [session]
  );

  // Active clock loop (freezes on pause, replay, examiner, gameover, or title)
  useEffect(() => {
    if (screenState !== 'playing') return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (mode === 'mock' && next >= effectiveTimerLimitSeconds) {
          window.clearInterval(timer);
          window.setTimeout(() => {
            finishAndGrade(undefined, undefined, undefined, effectiveTimerLimitSeconds);
          }, 0);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [screenState, mode, effectiveTimerLimitSeconds, finishAndGrade]);

  // Global keyboard shortcuts (Enter/Space on Title, P/Escape Pause, M Mute, G Field Guide)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inFormField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA');

      if (a11yOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setA11yOpen(false);
        }
        return;
      }

      if (accountOverlayOpen) {
        if (e.key === 'Escape' && !mustChangePassword) {
          if (loginModalOpen) {
            e.preventDefault();
            setLoginModalOpen(false);
          } else if (tutorModalOpen) {
            e.preventDefault();
            setTutorModalOpen(false);
          }
        }
        return;
      }

      if (screenState === 'title') {
        if (
          activeYear === 'year2' &&
          (e.key === 'Enter' || e.key === ' ') &&
          !fieldGuideOpen &&
          !studentGuideOpen &&
          !inFormField
        ) {
          if (!target || target.tagName !== 'BUTTON') {
            e.preventDefault();
            handleStartAssessment();
          }
        } else if (e.key === 'Escape' && studentGuideOpen) {
          e.preventDefault();
          setStudentGuideOpen(false);
        } else if (e.key === 'Escape' && fieldGuideOpen) {
          e.preventDefault();
          setFieldGuideOpen(false);
        } else if (
          (e.key.toLowerCase() === 'h' || e.key === '?') &&
          !fieldGuideOpen &&
          !inFormField
        ) {
          e.preventDefault();
          setStudentGuideOpen((prev) => !prev);
        }
        return;
      }

      if (
        screenState === 'examiner' ||
        screenState === 'replay' ||
        screenState === 'task1-design' ||
        screenState === 'task2-mock' ||
        screenState === 'task3-mock' ||
        screenState === 'esp-mosey' ||
        screenState === 'mcq-runner'
      ) {
        if (!inFormField && e.key.toLowerCase() === 'm') {
          e.preventDefault();
          setMuted(soundFx.toggleMute());
        }
        return;
      }

      if (e.key === 'Escape') {
        if (caseFileOpen) {
          e.preventDefault();
          setCaseFileOpen(false);
          return;
        }
        if (deliverablesOpen) {
          e.preventDefault();
          setDeliverablesOpen(false);
          return;
        }
        if (fieldGuideOpen) {
          e.preventDefault();
          setFieldGuideOpen(false);
          return;
        }
        if (pushbackOpen) {
          return;
        }
        if (screenState === 'playing') {
          e.preventDefault();
          setScreenState('paused');
        } else if (screenState === 'paused') {
          e.preventDefault();
          setScreenState('playing');
        }
        return;
      }

      if (inFormField || pushbackOpen || caseFileOpen || deliverablesOpen) return;

      if (e.key.toLowerCase() === 'p' && (screenState === 'playing' || screenState === 'paused')) {
        e.preventDefault();
        setFieldGuideOpen(false);
        setScreenState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        const nextMuted = soundFx.toggleMute();
        setMuted(nextMuted);
      } else if (
        e.key.toLowerCase() === 'g' &&
        screenState === 'playing' &&
        mode === 'study'
      ) {
        e.preventDefault();
        setFieldGuideOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screenState,
    fieldGuideOpen,
    studentGuideOpen,
    pushbackOpen,
    caseFileOpen,
    deliverablesOpen,
    accountOverlayOpen,
    mustChangePassword,
    loginModalOpen,
    tutorModalOpen,
    mode,
    activeYear,
    handleStartAssessment,
  ]);

  const handleSubmitTask1a = (
    node: NetworkNode,
    input: {
      flaggedAsVulnerable: boolean;
      vulnerabilityType?: string;
      ciaPillar?: CiaPillar;
      threatVector?: string;
      citedLineText?: string;
      isSmokingGun?: boolean;
    }
  ) => {
    const result = evaluateTask1aNode(node, input);
    setTask1a((prev) => ({ ...prev, [node.id]: result }));
    if (result.isExact) soundFx.playSuccess();
    else if (result.pointsEarned > 0) soundFx.playPartial();
    else soundFx.playError();
  };

  const handleAdvanceTo1b = () => {
    soundFx.playPhaseAdvance();
    const nextHighest = highestUnlockedPhase === '1a' ? '1b' : highestUnlockedPhase;
    setPhase('1b');
    setHighestUnlockedPhase(nextHighest);
    persistCurrentDraft({ phase: '1b', highestUnlockedPhase: nextHighest }, false);
  };

  const handleSubmitTask1b = (
    node: NetworkNode,
    input: {
      likelihood: 1 | 2 | 3 | 4 | 5;
      impact: 1 | 2 | 3 | 4 | 5;
      complianceDriver: string;
      writtenRationale?: string;
      writtenBand?: 1 | 2 | 3;
      writtenFeedback?: string;
    }
  ) => {
    const result = evaluateTask1bRisk(node, input);
    setTask1b((prev) => ({ ...prev, [node.id]: result }));
    if (result.manhattanError === 0 && result.complianceMatch) soundFx.playSuccess();
    else if (result.pointsEarned >= 15) soundFx.playPartial();
    else soundFx.playError();
  };

  const handleAdvanceTo1c = () => {
    soundFx.playPhaseAdvance();
    setPhase('1c');
    setHighestUnlockedPhase('1c');
    persistCurrentDraft({ phase: '1c', highestUnlockedPhase: '1c' }, false);
  };

  const handleDeployTask1c = (
    node: NetworkNode,
    control: RemediationControl,
    justificationId: string,
    writtenOverride?: {
      text: string;
      band: 1 | 2 | 3;
      feedback: string;
    }
  ) => {
    const remaining = calculateRemainingBudget(scenario.budgetGbp, task1c);
    const result = evaluateTask1cDeployment(
      node,
      control,
      justificationId,
      remaining,
      writtenOverride
    );
    const nextTask1c = { ...task1c, [node.id]: result };
    setTask1c(nextTask1c);

    if (result.controlFit === 'optimal' && result.justificationBand === 3) {
      soundFx.playDeployControl();
    } else if (result.pointsEarned >= 20) {
      soundFx.playPartial();
    } else {
      soundFx.playError();
    }

    // Trigger mid-task Boardroom Pushback (after 3rd deployment on Exam-Scale, 2nd on Quick Drills)
    const pushbackThreshold = scenario.tier === 'exam' ? 3 : 2;
    if (!pushbackTriggered && Object.keys(nextTask1c).length === pushbackThreshold) {
      setPushbackTriggered(true);
      setPushbackOpen(true);
    }
  };

  const handleResetTask1cBudget = () => {
    soundFx.playClick();
    setTask1c({});
  };

  const launchReplayNow = () => {
    soundFx.playPhaseAdvance();
    const sim = simulateRedTeamAttacks(scenario, task1c);
    setRedTeamSimulation(sim);
    setFieldGuideOpen(false);
    setPushbackOpen(false);
    setCaseFileOpen(false);
    setDeliverablesOpen(false);
    setScreenState('replay');
  };

  const handleFinishTask1c = () => {
    if (scenario.tier === 'exam' && !deliverablesSubmission) {
      soundFx.playPhaseAdvance();
      setDeliverablesOpen(true);
      return;
    }
    launchReplayNow();
  };

  const handleDeliverableDraftChange = (sectionId: DeliverableSectionId, value: string) => {
    setDeliverableDrafts((prev) => ({
      ...prev,
      [sectionId]: value,
    }));
  };

  const handleSubmitDeliverables = (submission: ExtendedDeliverablesSubmission) => {
    setDeliverablesSubmission(submission);
    setDeliverablesOpen(false);
    launchReplayNow();
  };

  const handleToggleMute = () => {
    const nextMuted = soundFx.toggleMute();
    setMuted(nextMuted);
  };

  const currentScenarioIndex = SCENARIOS.findIndex((s) => s.id === selectedScenarioId);
  const hasNextScenario = currentScenarioIndex < SCENARIOS.length - 1;

  const handleNextScenario = () => {
    if (!hasNextScenario) return;
    const nextScenario = SCENARIOS[currentScenarioIndex + 1];
    handleSelectScenario(nextScenario.id);
    soundFx.playPhaseAdvance();
    resetRunState(nextScenario.id);
    setScreenState('playing');
  };

  const displayedClockSeconds =
    mode === 'mock'
      ? Math.max(0, effectiveTimerLimitSeconds - elapsedSeconds)
      : elapsedSeconds;

  const accountModals = (
    <>
      <AccessibilityDrawer
        open={a11yOpen}
        prefs={a11yPrefs}
        onChange={setA11yPrefs}
        onClose={() => setA11yOpen(false)}
      />
      {loginModalOpen && (
        <StudentLoginModal
          open={loginModalOpen}
          initialTab={loginInitialTab}
          onClose={() => setLoginModalOpen(false)}
          onAuthenticated={(nextSession) => {
            setSession(nextSession);
            if (nextSession.role === 'tutor') {
              setTutorModalOpen(true);
            }
          }}
        />
      )}

      {session.role === 'tutor' && tutorModalOpen && (
        <TutorAdminModal
          open={tutorModalOpen}
          tutorEmail={session.email}
          onClose={() => {
            setTutorModalOpen(false);
            void loadYear1Data();
          }}
        />
      )}

      {session.role === 'student' && session.account.mustChangePassword && (
        <ForcePasswordChangeModal
          account={session.account}
          tempPasswordUsed={session.tempPasswordUsed}
          onComplete={(updatedAccount) => {
            setSession({
              role: 'student',
              uid: session.uid,
              account: updatedAccount,
            });
          }}
          onSignOut={() => {
            void handleSignOut();
          }}
        />
      )}
    </>
  );

  if (screenState === 'mcq-runner' && activeMcqSession) {
    const isPreviewRunner =
      session.role !== 'student' || activeMcqSession.quiz.quizId.startsWith('demo-');
    return (
      <>
        <Year1QuizRunner
          quiz={activeMcqSession.quiz}
          attemptNumber={activeMcqSession.attemptNumber}
          studentAccount={session.role === 'student' ? session.account : null}
          existingSubmission={activeMcqSession.reviewSubmission}
          isPreviewMode={isPreviewRunner}
          extraTimePct={a11yPrefs.extraTimePct}
          readAloudEnabled={a11yPrefs.readAloud}
          onActivityDetailChange={setMcqLiveDetail}
          onSubmissionSaved={(saved) => {
            setYear1Submissions((prev) => [
              saved,
              ...prev.filter((s) => s.submissionId !== saved.submissionId),
            ]);
          }}
          onExit={() => {
            soundFx.playClick();
            setActiveMcqSession(null);
            setMcqLiveDetail('');
            setScreenState('title');
            if (session.role === 'student') {
              void loadYear1Data();
            }
          }}
        />
        {accountModals}
      </>
    );
  }

  if (screenState === 'ca7-sim-lab') {
    return (
      <>
        <Ca7SimLabView
          onExit={() => {
            soundFx.playClick();
            setScreenState('title');
          }}
        />
        {accountModals}
      </>
    );
  }

  if (screenState === 'title') {
    return (
      <>
        <TitleScreen
          activeYear={activeYear}
          isYearLocked={isYearLocked}
          onSelectYear={(nextYear) => {
            if (isYearLocked) return;
            setActiveYear(nextYear);
          }}
          year1Quizzes={year1Quizzes}
          year1Submissions={year1Submissions}
          year1Loading={year1Loading}
          year1Error={year1LoadError}
          onRefreshYear1Quizzes={() => {
            void loadYear1Data();
          }}
          onStartMcqQuiz={(quiz, nextAttemptNumber) => {
            setFieldGuideOpen(false);
            setStudentGuideOpen(false);
            setActiveMcqSession({
              quiz,
              attemptNumber: nextAttemptNumber,
              reviewSubmission: null,
            });
            setScreenState('mcq-runner');
          }}
          onReviewMcqSubmission={(quiz, submission) => {
            setFieldGuideOpen(false);
            setStudentGuideOpen(false);
            setActiveMcqSession({
              quiz,
              attemptNumber: submission.attemptNumber,
              reviewSubmission: submission,
            });
            setScreenState('mcq-runner');
          }}
          onOpenCa7SimLab={() => {
            setFieldGuideOpen(false);
            setStudentGuideOpen(false);
            setScreenState('ca7-sim-lab');
          }}
          scenarios={SCENARIOS}
          selectedScenarioId={selectedScenarioId}
          mode={mode}
          responseFormat={responseFormat}
          timerLimitSeconds={timerLimitSeconds}
          savedProgress={savedProgress}
          savedDrafts={savedDrafts}
          session={session}
          onSelectScenario={handleSelectScenario}
          onSelectMode={setMode}
          onSelectResponseFormat={setResponseFormat}
          onSelectTimerLimit={setTimerLimitSeconds}
          onStart={handleStartAssessment}
          onResumeDraft={handleResumeDraft}
          onOpenFieldGuide={() => {
            soundFx.playClick();
            setFieldGuideOpen(true);
          }}
          onOpenStudentGuide={() => {
            soundFx.playClick();
            setStudentGuideOpen(true);
          }}
          onOpenExaminerMode={() => {
            soundFx.playPhaseAdvance();
            setFieldGuideOpen(false);
            setStudentGuideOpen(false);
            setScreenState('examiner');
          }}
          onOpenTask1Design={() => {
            setFieldGuideOpen(false);
            setStudentGuideOpen(false);
            setCloudSaveStatus('idle');
            setScreenState('task1-design');
          }}
          hasTask1DesignDraft={task1DraftTick >= 0 && Boolean(loadTask1DesignDraft())}
          task1DesignProgress={savedProgress[CSDC_TASK1_BRIEF.id]}
          onOpenTask2Mock={() => {
            setFieldGuideOpen(false);
            setStudentGuideOpen(false);
            setCloudSaveStatus('idle');
            setScreenState('task2-mock');
          }}
          hasTask2Draft={task1DraftTick >= 0 && Boolean(loadTask2Draft())}
          task2Progress={savedProgress[TASK2_SPEC.id]}
          onOpenTask3Mock={() => {
            setFieldGuideOpen(false);
            setStudentGuideOpen(false);
            setCloudSaveStatus('idle');
            setScreenState('task3-mock');
          }}
          hasTask3Draft={task1DraftTick >= 0 && Boolean(loadTask3Draft())}
          task3Progress={savedProgress[TASK3_SPEC.id]}
          onOpenEspTask={(taskKey) => {
            setFieldGuideOpen(false);
            setStudentGuideOpen(false);
            setCloudSaveStatus('idle');
            setEspInitialTask(taskKey);
            setScreenState('esp-mosey');
          }}
          hasEspDraft={task1DraftTick >= 0 && Boolean(loadEspMoseyDraft())}
          onOpenStudentLogin={() => {
            setLoginInitialTab('student');
            setLoginModalOpen(true);
          }}
          onOpenTutorLogin={() => {
            setLoginInitialTab('tutor');
            setLoginModalOpen(true);
          }}
          onOpenTutorConsole={() => setTutorModalOpen(true)}
          onSignOut={() => {
            void handleSignOut();
          }}
          extraTimePct={a11yPrefs.extraTimePct}
          onOpenAccessibility={() => {
            soundFx.playClick();
            setA11yOpen(true);
          }}
        />
        <FieldGuideModal open={fieldGuideOpen} onClose={() => setFieldGuideOpen(false)} />
        {studentGuideOpen && (
          <StudentGuideModal
            open={studentGuideOpen}
            isGuest={session.role === 'guest'}
            yearGroup={activeYear === 'year1' ? 'year1' : 'year2'}
            onClose={() => setStudentGuideOpen(false)}
            onStartAssessment={
              activeYear === 'year1'
                ? () => setStudentGuideOpen(false)
                : handleStartAssessment
            }
            onOpenStudentLogin={() => {
              setLoginInitialTab('student');
              setLoginModalOpen(true);
            }}
          />
        )}
        {accountModals}
      </>
    );
  }

  if (screenState === 'task1-design') {
    return (
      <>
        <Task1DesignMockView
          mode={mode}
          studentId={activeStudentId}
          initialTab={task1InitialTab}
          timerLimitSeconds={effectiveTimerLimitSeconds}
          cloudSaveStatus={cloudSaveStatus}
          onSaveCloudDraft={(elapsedSec, payload) =>
            handleSaveModularCloudDraft('csdc-bristol-task1', elapsedSec, payload)
          }
          onClearCloudDraft={() => handleClearModularCloudDraft('csdc-bristol-task1')}
          onCompleteAttempt={handleCompleteTask1DesignAttempt}
          onExitToTitle={() => {
            setTask1DraftTick((t) => t + 1);
            setScreenState('title');
          }}
        />
        {accountModals}
      </>
    );
  }

  if (screenState === 'task2-mock') {
    return (
      <>
        <Task2MockView
          mode={mode}
          studentId={activeStudentId}
          timerLimitSeconds={effectiveTimerLimitSeconds}
          isStudentSignedIn={session.role === 'student' && !session.account.mustChangePassword}
          cloudSaveStatus={cloudSaveStatus}
          onSaveCloudDraft={(elapsedSec, payload) =>
            handleSaveModularCloudDraft('csdc-bristol-task2', elapsedSec, payload)
          }
          onClearCloudDraft={() => handleClearModularCloudDraft('csdc-bristol-task2')}
          onCompleteAttempt={handleCompleteTask1DesignAttempt}
          onExitToTitle={() => {
            setTask1DraftTick((t) => t + 1);
            setScreenState('title');
          }}
        />
        {accountModals}
      </>
    );
  }

  if (screenState === 'task3-mock') {
    return (
      <>
        <Task3MockView
          mode={mode}
          studentId={activeStudentId}
          timerLimitSeconds={effectiveTimerLimitSeconds}
          isStudentSignedIn={session.role === 'student' && !session.account.mustChangePassword}
          cloudSaveStatus={cloudSaveStatus}
          onSaveCloudDraft={(elapsedSec, payload) =>
            handleSaveModularCloudDraft('csdc-bristol-task3', elapsedSec, payload)
          }
          onClearCloudDraft={() => handleClearModularCloudDraft('csdc-bristol-task3')}
          onCompleteAttempt={handleCompleteTask1DesignAttempt}
          onExitToTitle={() => {
            setTask1DraftTick((t) => t + 1);
            setScreenState('title');
          }}
        />
        {accountModals}
      </>
    );
  }

  if (screenState === 'esp-mosey') {
    return (
      <>
        <EspMoseyMockView
          initialTask={espInitialTask}
          mode={mode}
          studentId={activeStudentId}
          cloudSaveStatus={cloudSaveStatus}
          onSaveCloudDraft={handleSaveModularCloudDraft}
          onCompleteAttempt={handleCompleteTask1DesignAttempt}
          onExitToTitle={() => {
            setTask1DraftTick((t) => t + 1);
            setScreenState('title');
          }}
        />
        {accountModals}
      </>
    );
  }

  if (screenState === 'examiner') {
    return (
      <>
        <ExaminerChallengeView
          onReturnToTitle={() => {
            soundFx.playClick();
            setScreenState('title');
          }}
        />
        {accountModals}
      </>
    );
  }

  const hasCasePack = Boolean(scenario.casePack && scenario.casePack.length > 0);

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#0B111A] text-slate-100">
      <GameHud
        scenario={scenario}
        phase={phase}
        highestUnlockedPhase={highestUnlockedPhase}
        mode={mode}
        responseFormat={responseFormat}
        livePoints={livePoints}
        maxPoints={maxPoints}
        timeSeconds={displayedClockSeconds}
        muted={muted}
        studentId={activeStudentId}
        hasCasePack={hasCasePack}
        casePackCount={scenario.casePack?.length ?? 0}
        draftSavedNotice={draftSavedNotice}
        onSelectPhase={(target) => {
          soundFx.playClick();
          setPhase(target);
        }}
        onOpenFieldGuide={() => {
          if (mode === 'study') {
            soundFx.playClick();
            setFieldGuideOpen(true);
          }
        }}
        onOpenCaseFile={() => {
          soundFx.playClick();
          setCaseFileOpen(true);
        }}
        onSaveDraft={() => {
          soundFx.playClick();
          persistCurrentDraft(undefined, true);
        }}
        onToggleMute={handleToggleMute}
        onPause={() => {
          soundFx.playClick();
          setFieldGuideOpen(false);
          setCaseFileOpen(false);
          setScreenState('paused');
        }}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 py-5 min-h-0 flex flex-col">
        {phase === '1a' && (
          <Task1aView
            key={`${scenario.id}-1a`}
            scenario={scenario}
            submissions={task1a}
            onSubmitNode={handleSubmitTask1a}
            onAdvanceTo1b={handleAdvanceTo1b}
            onOpenCaseFile={hasCasePack ? () => setCaseFileOpen(true) : undefined}
          />
        )}

        {phase === '1b' && (
          <Task1bView
            key={`${scenario.id}-1b`}
            scenario={scenario}
            responseFormat={responseFormat}
            submissions={task1b}
            onSubmitRisk={handleSubmitTask1b}
            onAdvanceTo1c={handleAdvanceTo1c}
          />
        )}

        {phase === '1c' && (
          <Task1cView
            key={`${scenario.id}-1c`}
            scenario={scenario}
            mode={mode}
            responseFormat={responseFormat}
            submissions={task1c}
            packetLabBlueprint={packetLabBlueprint}
            packetLabDevices={packetLabDevices}
            initialSubStep={initialTask1cSubStep}
            onUpdatePacketLabDevice={(deviceId, nextState) => {
              setPacketLabDevices((prev) => ({ ...prev, [deviceId]: nextState }));
            }}
            onResetPacketLabDevice={(deviceId) => {
              const fresh = cloneLabDevices(packetLabBlueprint.devices)[deviceId];
              if (fresh) {
                setPacketLabDevices((prev) => ({ ...prev, [deviceId]: fresh }));
              }
            }}
            onDeployControl={handleDeployTask1c}
            onResetTask1cBudget={handleResetTask1cBudget}
            onFinishAssessment={handleFinishTask1c}
          />
        )}
      </main>

      <FieldGuideModal open={fieldGuideOpen} onClose={() => setFieldGuideOpen(false)} />

      {caseFileOpen && hasCasePack && (
        <CaseFileModal scenario={scenario} onClose={() => setCaseFileOpen(false)} />
      )}

      {deliverablesOpen && screenState === 'playing' && (
        <ExtendedDeliverablesModal
          scenario={scenario}
          mode={mode}
          drafts={deliverableDrafts}
          onChangeDraft={handleDeliverableDraftChange}
          onSaveDraft={() => persistCurrentDraft(undefined, true)}
          onOpenCaseFile={() => setCaseFileOpen(true)}
          onSubmitDeliverables={handleSubmitDeliverables}
          onClose={() => setDeliverablesOpen(false)}
        />
      )}

      {pushbackOpen && screenState === 'playing' && (
        <BoardroomPushbackModal
          spec={pushbackSpec}
          responseFormat={responseFormat}
          onComplete={(submission) => {
            setPushbackSubmission(submission);
            setPushbackOpen(false);
          }}
        />
      )}

      {screenState === 'replay' && redTeamSimulation && (
        <RedTeamReplayModal
          scenario={scenario}
          simulation={redTeamSimulation}
          onProceedToDebrief={() => finishAndGrade()}
        />
      )}

      {screenState === 'paused' && (
        <PauseModal
          scenario={scenario}
          mode={mode}
          livePoints={livePoints}
          maxPoints={maxPoints}
          timeSeconds={displayedClockSeconds}
          onResume={() => {
            soundFx.playClick();
            setScreenState('playing');
          }}
          onSaveAndExit={() => {
            soundFx.playClick();
            persistCurrentDraft(undefined, false);
            resetRunState();
            setScreenState('title');
          }}
          onRestart={handleStartAssessment}
          onExitToTitle={() => {
            soundFx.playClick();
            resetRunState();
            setScreenState('title');
          }}
        />
      )}

      {screenState === 'gameover' && finalReport && (
        <DebriefModal
          scenario={scenario}
          report={finalReport}
          task1a={task1a}
          task1b={task1b}
          task1c={task1c}
          pushback={pushbackSubmission}
          packetLab={packetLabSubmission}
          extendedDeliverables={deliverablesSubmission}
          hasNextScenario={hasNextScenario}
          studentId={activeStudentId}
          cloudSaveStatus={cloudSaveStatus}
          onPlayAgain={handleStartAssessment}
          onNextScenario={handleNextScenario}
          onReturnToTitle={() => {
            soundFx.playClick();
            resetRunState();
            setScreenState('title');
          }}
        />
      )}

      {accountModals}
    </div>
  );
}
