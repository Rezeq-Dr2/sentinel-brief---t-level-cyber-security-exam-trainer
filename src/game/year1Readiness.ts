import type { StudentAccountRecord } from './cloudService';
import type { McqQuestion, McqQuiz, McqSubmission } from './mcqTypes';
import { CA7_TOPIC_QUIZ_PRESETS } from './ca7McqBank';

export const BOX_INTERVALS_DAYS = [1, 3, 7, 16, 35, 70] as const;
export const HALF_LIFE_LADDER_DAYS = [10, 21, 45, 90] as const;
export const LAPSED_HALF_LIFE_DAYS = 5;
export const DECAY_FLOOR = 0.45;
const MS_PER_DAY = 86_400_000;

export interface LeitnerCardState {
  questionId: string;
  topicTag: string;
  box: number; // 0..5
  ewma: number; // 0..100
  attempts: number;
  lastReviewedMs: number;
  nextDueMs: number;
  lastConfident: boolean;
  lastBrier: number;
}

export interface Year1PracticeState {
  cards: Record<string, LeitnerCardState>;
  brierHistory: number[];
}

export interface TopicReadinessSummary {
  topic: string;
  rawAccuracyPct: number;
  decayedReadinessPct: number;
  attemptsCount: number;
  daysSinceLast: number;
}

export interface WorthTeachingItem {
  topic: string;
  quizTitle: string;
  avgPercent: number | null;
  strugglingOrUntouched: number;
  rosterSize: number;
  reason: string;
}

export interface WorthAWordStudent {
  studentId: string;
  cohortLabel: string;
  flag: 'not started' | 'gone quiet' | 'behind';
  detail: string;
}

export interface Year1TeacherTriage {
  worthTeaching: WorthTeachingItem[];
  worthAWord: WorthAWordStudent[];
}

export function computeDecayedRetention(
  ewmaPct: number,
  daysElapsed: number,
  box: number,
  lapsed: boolean
): number {
  const halfLife = lapsed
    ? LAPSED_HALF_LIFE_DAYS
    : HALF_LIFE_LADDER_DAYS[Math.min(HALF_LIFE_LADDER_DAYS.length - 1, Math.max(0, box - 1))];
  const clampedDays = Math.max(0, daysElapsed);
  const decayFactor = Math.max(DECAY_FLOOR, Math.pow(0.5, clampedDays / Math.max(1, halfLife)));
  return Math.round(Math.max(0, Math.min(100, ewmaPct * decayFactor)));
}

export function recordSpacedPracticeAttempt(
  prev: Year1PracticeState,
  question: McqQuestion,
  selectedIndex: number,
  confident: boolean,
  nowMs = Date.now()
): Year1PracticeState {
  const isCorrect = selectedIndex === question.correctIndex;
  const score = isCorrect ? 100 : 0;
  const cur = prev.cards[question.id] ?? {
    questionId: question.id,
    topicTag: question.topicTag,
    box: 0,
    ewma: 50,
    attempts: 0,
    lastReviewedMs: 0,
    nextDueMs: 0,
    lastConfident: false,
    lastBrier: 0.25,
  };

  // Hypercorrection: high-confidence errors drop back to box 0 with short interval
  const nextBox = isCorrect
    ? Math.min(BOX_INTERVALS_DAYS.length - 1, cur.box + 1)
    : confident
      ? 0
      : Math.max(0, cur.box - 1);
  const intervalDays = BOX_INTERVALS_DAYS[nextBox];
  const nextEwma = cur.attempts === 0 ? score : Math.round(cur.ewma * 0.65 + score * 0.35);

  const p = confident ? 0.9 : 0.4;
  const brier = Number(Math.pow(p - (isCorrect ? 1 : 0), 2).toFixed(3));

  return {
    cards: {
      ...prev.cards,
      [question.id]: {
        questionId: question.id,
        topicTag: question.topicTag,
        box: nextBox,
        ewma: nextEwma,
        attempts: cur.attempts + 1,
        lastReviewedMs: nowMs,
        nextDueMs: nowMs + intervalDays * MS_PER_DAY,
        lastConfident: confident,
        lastBrier: brier,
      },
    },
    brierHistory: [...prev.brierHistory.slice(-49), brier],
  };
}

export function computeMeanBrierScore(brierHistory: number[]): number | null {
  if (brierHistory.length === 0) return null;
  const avg = brierHistory.reduce((a, b) => a + b, 0) / brierHistory.length;
  return Number(avg.toFixed(2));
}

export function pickDuePracticeQuestions(
  state: Year1PracticeState,
  limitCount = 6,
  nowMs = Date.now()
): McqQuestion[] {
  const corePack = CA7_TOPIC_QUIZ_PRESETS.find((p) => p.packId === 'ca7-core-36');
  const pool = corePack ? corePack.questions : [];
  if (pool.length === 0) return [];

  const scored = pool.map((q) => {
    const card = state.cards[q.id];
    if (!card) return { q, priority: 100 }; // Unseen high priority
    const isDue = card.nextDueMs <= nowMs;
    const priority = isDue ? 200 - card.ewma : Math.max(0, 50 - card.ewma);
    return { q, priority };
  });

  return scored
    .sort((a, b) => b.priority - a.priority)
    .slice(0, limitCount)
    .map((s) => s.q);
}

export function buildTopicReadinessSummary(
  quizzes: McqQuiz[],
  submissions: McqSubmission[],
  practiceState: Year1PracticeState,
  nowMs = Date.now()
): TopicReadinessSummary[] {
  const quizById = new Map(quizzes.map((q) => [q.quizId, q]));
  const topicAgg = new Map<
    string,
    { sumPct: number; count: number; latestMs: number }
  >();

  for (const sub of submissions) {
    const qz = quizById.get(sub.quizId);
    const topic = qz?.topic || sub.quizTitle || 'Year 1 Core';
    const cur = topicAgg.get(topic) ?? { sumPct: 0, count: 0, latestMs: 0 };
    cur.sumPct += sub.scorePercent;
    cur.count += 1;
    cur.latestMs = Math.max(cur.latestMs, sub.submittedAtMs);
    topicAgg.set(topic, cur);
  }

  for (const card of Object.values(practiceState.cards)) {
    const topic = card.topicTag || 'CA7 Practice';
    const cur = topicAgg.get(topic) ?? { sumPct: 0, count: 0, latestMs: 0 };
    cur.sumPct += card.ewma;
    cur.count += 1;
    cur.latestMs = Math.max(cur.latestMs, card.lastReviewedMs);
    topicAgg.set(topic, cur);
  }

  return Array.from(topicAgg.entries())
    .map(([topic, info]) => {
      const rawAccuracyPct = Math.round(info.sumPct / Math.max(1, info.count));
      const daysSinceLast = Math.max(0, Math.round((nowMs - info.latestMs) / MS_PER_DAY));
      const decayedReadinessPct = computeDecayedRetention(
        rawAccuracyPct,
        daysSinceLast,
        rawAccuracyPct >= 75 ? 2 : 1,
        rawAccuracyPct < 50
      );
      return {
        topic,
        rawAccuracyPct,
        decayedReadinessPct,
        attemptsCount: info.count,
        daysSinceLast,
      };
    })
    .sort((a, b) => a.decayedReadinessPct - b.decayedReadinessPct);
}

/**
 * Syllatra-style actionable class insights:
 * - "Worth a Teaching Hour": quizzes/topics where struggling + untouched exceeds half of Year 1 roster.
 * - "Worth a Word": individual Year 1 students needing a check-in.
 */
export function buildClassTriageInsights(params: {
  quizzes: McqQuiz[];
  submissions: McqSubmission[];
  accounts: StudentAccountRecord[];
  nowMs?: number;
}): Year1TeacherTriage {
  const nowMs = params.nowMs ?? Date.now();
  const y1Accounts = params.accounts.filter(
    (a) => a.yearGroup === 'year1' && a.status === 'active'
  );
  const y1Quizzes = params.quizzes.filter(
    (q) => q.yearGroup === 'year1' && (q.status === 'published' || q.status === 'closed')
  );

  const worthTeaching: WorthTeachingItem[] = [];
  if (y1Accounts.length > 0) {
    for (const qz of y1Quizzes) {
      const qSubs = params.submissions.filter((s) => s.quizId === qz.quizId);
      const bestByStudent = new Map<string, number>();
      for (const s of qSubs) {
        const prev = bestByStudent.get(s.studentId) ?? -1;
        if (s.scorePercent > prev) bestByStudent.set(s.studentId, s.scorePercent);
      }

      let struggling = 0;
      let untouched = 0;
      let sum = 0;
      for (const acc of y1Accounts) {
        const best = bestByStudent.get(acc.studentId);
        if (best === undefined) untouched += 1;
        else {
          sum += best;
          if (best < 55) struggling += 1;
        }
      }

      const avgPercent = bestByStudent.size > 0 ? Math.round(sum / bestByStudent.size) : null;
      const issueCount = struggling + untouched;
      if (issueCount > y1Accounts.length / 2) {
        worthTeaching.push({
          topic: qz.topic,
          quizTitle: qz.title,
          avgPercent,
          strugglingOrUntouched: issueCount,
          rosterSize: y1Accounts.length,
          reason:
            struggling > untouched
              ? `${struggling} struggling (<55%) + ${untouched} untouched`
              : `${untouched} untouched + ${struggling} struggling`,
        });
      }
    }
  }

  const worthAWord: WorthAWordStudent[] = [];
  for (const acc of y1Accounts) {
    const stuSubs = params.submissions.filter((s) => s.studentId === acc.studentId);
    if (stuSubs.length === 0) {
      if (y1Quizzes.length > 0) {
        worthAWord.push({
          studentId: acc.studentId,
          cohortLabel: acc.cohortLabel,
          flag: 'not started',
          detail: `0 submissions across ${y1Quizzes.length} open/closed Year 1 quizzes`,
        });
      }
      continue;
    }

    const latestMs = Math.max(...stuSubs.map((s) => s.submittedAtMs));
    const avgPct = Math.round(stuSubs.reduce((a, b) => a + b.scorePercent, 0) / stuSubs.length);
    const daysQuiet = Math.round((nowMs - latestMs) / MS_PER_DAY);

    if (daysQuiet >= 14) {
      worthAWord.push({
        studentId: acc.studentId,
        cohortLabel: acc.cohortLabel,
        flag: 'gone quiet',
        detail: `Last quiz activity ${daysQuiet} days ago (avg ${avgPct}%)`,
      });
    } else if (avgPct < 50) {
      worthAWord.push({
        studentId: acc.studentId,
        cohortLabel: acc.cohortLabel,
        flag: 'behind',
        detail: `Mean score ${avgPct}% across ${stuSubs.length} attempt(s)`,
      });
    }
  }

  return {
    worthTeaching: worthTeaching.slice(0, 6),
    worthAWord: worthAWord.slice(0, 12),
  };
}

export function loadYear1PracticeState(studentKey: string): Year1PracticeState {
  try {
    if (typeof window === 'undefined') return { cards: {}, brierHistory: [] };
    const raw = window.localStorage.getItem(`sentinel_y1_leitner_v1_${studentKey}`);
    if (!raw) return { cards: {}, brierHistory: [] };
    const parsed = JSON.parse(raw) as Partial<Year1PracticeState>;
    return {
      cards: parsed.cards && typeof parsed.cards === 'object' ? parsed.cards : {},
      brierHistory: Array.isArray(parsed.brierHistory) ? parsed.brierHistory : [],
    };
  } catch {
    return { cards: {}, brierHistory: [] };
  }
}

export function saveYear1PracticeState(studentKey: string, state: Year1PracticeState): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(`sentinel_y1_leitner_v1_${studentKey}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}
