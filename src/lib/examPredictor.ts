import type { SubjectId } from '../types/domain';

export const PREDICTOR_MIN_SOLVED_TASKS = 15;
export const PREDICTOR_MIN_SHEETS = 1;
export const PREDICTOR_MIN_SHEET_POINTS = 5;
export const PREDICTOR_MAX_ATTEMPTS = 8;
export const PREDICTOR_SAMPLE_WINDOW_DAYS = 90;
export const PREDICTOR_FRESH_MISTAKE_DAYS = 30;

const DAY_MS = 86_400_000;
const RECOGNIZED_MODES = new Set([
  'cke_sheet',
  'topic_mini_exam',
  'mini_exam',
  'mini',
  'custom_topic',
]);

export type PredictorConfidence = 'low' | 'medium' | 'high';

const CONFIDENCE_LABELS: Record<PredictorConfidence, string> = {
  low: 'Niska',
  medium: 'Średnia',
  high: 'Wysoka',
};

export interface PredictorAttempt {
  id: string;
  completedAt: number;
  subjectId: SubjectId;
  pointsEarned: number;
  pointsMax: number;
  mode?: string;
  sheetId?: string;
}

export interface PredictorMistake {
  taskId: string;
  subjectId: SubjectId;
  correctStreak: number;
  lastMistakeAt: number;
}

export interface PredictorChapter {
  chapterId: string;
  title: string;
}

export interface PredictorTask {
  id: string;
  chapterId?: string;
}

export interface PredictorLesson {
  id: string;
  chapterId: string;
}

export interface PredictorFullSheet {
  id: string;
  maxPoints: number;
}

export interface ExamPredictorInput {
  now: number;
  totalTasksSolved: number;
  examHistory: readonly PredictorAttempt[];
  completedLessonIds: readonly string[];
  mistakeBank: readonly PredictorMistake[];
  chapters: readonly PredictorChapter[];
  tasks: readonly PredictorTask[];
  lessons: readonly PredictorLesson[];
  fullSheets: readonly PredictorFullSheet[];
  calibrationConfirmed?: boolean;
}

export interface PredictorProgress {
  taskRatio: number;
  sheetRatio: number;
}

export interface ExamPredictorLocked {
  status: 'locked';
  reason: 'tasks' | 'sheet' | 'both';
  solvedTasks: number;
  requiredTasks: number;
  qualifyingSheets: number;
  requiredSheets: number;
  progress: PredictorProgress;
}

export interface PredictorWeakChapter {
  chapterId: string;
  title: string;
  mistakes: number;
  weight: number;
}

export interface PredictorNextStep {
  kind: 'chapter' | 'fullSheet' | 'none';
  chapterId?: string;
  chapterTitle?: string;
  label: string;
}

export interface ExamPredictorReady {
  status: 'ready';
  lowPercent: number;
  highPercent: number;
  centerPercent: number;
  confidence: PredictorConfidence;
  confidenceLabelPl: string;
  calibrationConfirmed: boolean;
  sample: {
    attempts: number;
    days: number;
    fullSheets: number;
    coveragePercent: number;
    topicOnly: boolean;
  };
  weakestChapters: PredictorWeakChapter[];
  nextStep: PredictorNextStep;
}

export type ExamPredictorResult = ExamPredictorLocked | ExamPredictorReady;

interface WeightedAttempt {
  points: number;
  weight: number;
}

/** Klucz doby w Europe/Warsaw — niezależny od strefy urządzenia. */
export function warsawDayKey(timestamp: number): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestamp));
  const pick = (type: 'year' | 'month' | 'day') =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

function isRecognizedAttempt(attempt: PredictorAttempt): boolean {
  if (attempt.mode === undefined) return Boolean(attempt.sheetId);
  return RECOGNIZED_MODES.has(attempt.mode);
}

function isNewer(candidate: PredictorAttempt, current: PredictorAttempt): boolean {
  if (candidate.completedAt !== current.completedAt) {
    return candidate.completedAt > current.completedAt;
  }
  return candidate.id < current.id;
}

function keepNewestBy(
  attempts: readonly PredictorAttempt[],
  keyOf: (attempt: PredictorAttempt) => string,
): PredictorAttempt[] {
  const newest = new Map<string, PredictorAttempt>();
  for (const attempt of attempts) {
    const key = keyOf(attempt);
    const current = newest.get(key);
    if (!current || isNewer(attempt, current)) {
      newest.set(key, attempt);
    }
  }
  return [...newest.values()];
}

function normalizeAttempts(input: ExamPredictorInput): PredictorAttempt[] {
  const seenIds = new Set<string>();
  const valid: PredictorAttempt[] = [];

  for (const attempt of input.examHistory) {
    if (!attempt || typeof attempt.id !== 'string' || attempt.id.length === 0) continue;
    if (seenIds.has(attempt.id)) continue;
    if (attempt.subjectId !== 'math') continue;
    if (!Number.isFinite(attempt.completedAt) || attempt.completedAt <= 0) continue;
    if (attempt.completedAt > input.now) continue;
    if (!Number.isFinite(attempt.pointsEarned) || !Number.isFinite(attempt.pointsMax)) {
      continue;
    }
    if (!isRecognizedAttempt(attempt)) continue;
    seenIds.add(attempt.id);
    valid.push(attempt);
  }

  return valid;
}

/**
 * Próbka prognosty: ostatnia próba każdego zestawu (nawet zerowa) oraz
 * najwyżej jedno najnowsze podejście na warszawską dobę dla pozostałych.
 * Dopiero potem odrzucamy podejścia niekwalifikujące się do prognozy.
 */
function buildSample(input: ExamPredictorInput): PredictorAttempt[] {
  const normalized = normalizeAttempts(input);
  const withSheet = normalized.filter(
    (attempt) => typeof attempt.sheetId === 'string' && attempt.sheetId.length > 0,
  );
  const withoutSheet = normalized.filter(
    (attempt) => typeof attempt.sheetId !== 'string' || attempt.sheetId.length === 0,
  );

  const candidates = [
    ...keepNewestBy(withSheet, (attempt) => `sheet:${attempt.sheetId}`),
    ...keepNewestBy(withoutSheet, (attempt) => `day:${warsawDayKey(attempt.completedAt)}`),
  ];

  const cutoff = input.now - PREDICTOR_SAMPLE_WINDOW_DAYS * DAY_MS;
  return candidates
    .filter(
      (attempt) =>
        attempt.completedAt >= cutoff &&
        attempt.pointsMax >= PREDICTOR_MIN_SHEET_POINTS &&
        attempt.pointsEarned > 0 &&
        attempt.pointsEarned <= attempt.pointsMax,
    )
    .sort((a, b) => {
      if (a.completedAt !== b.completedAt) return b.completedAt - a.completedAt;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
    .slice(0, PREDICTOR_MAX_ATTEMPTS);
}

function isConfirmedFullSheet(
  attempt: PredictorAttempt,
  fullSheets: readonly PredictorFullSheet[],
): boolean {
  if (attempt.mode !== 'cke_sheet' || !attempt.sheetId) return false;
  return fullSheets.some(
    (sheet) => sheet.id === attempt.sheetId && sheet.maxPoints === attempt.pointsMax,
  );
}

function typeWeight(attempt: PredictorAttempt, fullSheets: readonly PredictorFullSheet[]): number {
  if (isConfirmedFullSheet(attempt, fullSheets)) return 2;
  if (attempt.mode === 'topic_mini_exam' || attempt.mode === 'custom_topic') return 0.5;
  return 1;
}

function ageInDays(now: number, timestamp: number): number {
  return Math.max(0, now - timestamp) / DAY_MS;
}

function buildWeightedSample(
  sample: readonly PredictorAttempt[],
  input: ExamPredictorInput,
): WeightedAttempt[] {
  return sample.map((attempt) => {
    const points = (100 * attempt.pointsEarned) / attempt.pointsMax;
    const freshness = ageInDays(input.now, attempt.completedAt) <= 30 ? 1 : 0.5;
    return {
      points,
      weight: typeWeight(attempt, input.fullSheets) * Math.min(attempt.pointsMax, 30) * freshness,
    };
  });
}

function computeCoverage(input: ExamPredictorInput): number {
  if (input.chapters.length === 0) return 0;

  const completedLessons = new Set(input.completedLessonIds);
  const lessonChapters = new Set(
    input.lessons
      .filter((lesson) => completedLessons.has(lesson.id))
      .map((lesson) => lesson.chapterId),
  );

  const chapterByTask = new Map(input.tasks.map((task) => [task.id, task.chapterId]));
  const mistakeChapters = new Set<string>();
  for (const mistake of input.mistakeBank) {
    if (mistake.subjectId !== 'math') continue;
    const chapterId = chapterByTask.get(mistake.taskId);
    if (chapterId) mistakeChapters.add(chapterId);
  }

  const covered = input.chapters.filter(
    (chapter) => lessonChapters.has(chapter.chapterId) || mistakeChapters.has(chapter.chapterId),
  ).length;
  return covered / input.chapters.length;
}

/** Unikalne, świeże błędy matematyczne (0 lub 1 poprawna odpowiedź z rzędu). */
function collectFreshMistakes(input: ExamPredictorInput): PredictorMistake[] {
  const byTask = new Map<string, PredictorMistake>();
  for (const mistake of input.mistakeBank) {
    if (mistake.subjectId !== 'math') continue;
    if (mistake.correctStreak !== 0 && mistake.correctStreak !== 1) continue;
    if (!Number.isFinite(mistake.lastMistakeAt) || mistake.lastMistakeAt > input.now) continue;
    if (ageInDays(input.now, mistake.lastMistakeAt) > PREDICTOR_FRESH_MISTAKE_DAYS) continue;

    const current = byTask.get(mistake.taskId);
    if (!current || mistake.lastMistakeAt > current.lastMistakeAt) {
      byTask.set(mistake.taskId, mistake);
    }
  }
  return [...byTask.values()];
}

function mistakeWeight(mistake: PredictorMistake): number {
  return 1 - mistake.correctStreak / 2;
}

function buildWeakChapters(
  input: ExamPredictorInput,
  freshMistakes: readonly PredictorMistake[],
): PredictorWeakChapter[] {
  const chapterByTask = new Map(input.tasks.map((task) => [task.id, task.chapterId]));
  const chapterById = new Map(input.chapters.map((chapter) => [chapter.chapterId, chapter]));
  const order = new Map(input.chapters.map((chapter, index) => [chapter.chapterId, index]));
  const aggregated = new Map<
    string,
    { weight: number; freshest: number; mistakes: number }
  >();

  for (const mistake of freshMistakes) {
    const chapterId = chapterByTask.get(mistake.taskId);
    if (!chapterId || !chapterById.has(chapterId)) continue;
    const current = aggregated.get(chapterId) ?? { weight: 0, freshest: 0, mistakes: 0 };
    current.weight += mistakeWeight(mistake);
    current.mistakes += 1;
    current.freshest = Math.max(current.freshest, mistake.lastMistakeAt);
    aggregated.set(chapterId, current);
  }

  return [...aggregated.entries()]
    .sort(([aId, a], [bId, b]) => {
      if (a.weight !== b.weight) return b.weight - a.weight;
      if (a.freshest !== b.freshest) return b.freshest - a.freshest;
      return (order.get(aId) ?? 0) - (order.get(bId) ?? 0);
    })
    .slice(0, 2)
    .map(([chapterId, stats]) => ({
      chapterId,
      title: chapterById.get(chapterId)?.title ?? chapterId,
      mistakes: stats.mistakes,
      weight: stats.weight,
    }));
}

function buildNextStep(
  input: ExamPredictorInput,
  weakChapters: readonly PredictorWeakChapter[],
): PredictorNextStep {
  const firstWeak = weakChapters[0];
  if (firstWeak) {
    return {
      kind: 'chapter',
      chapterId: firstWeak.chapterId,
      chapterTitle: firstWeak.title,
      label: `Powtórz zadania z działu: ${firstWeak.title}`,
    };
  }

  const completedLessons = new Set(input.completedLessonIds);
  const lessonChapters = new Set(
    input.lessons
      .filter((lesson) => completedLessons.has(lesson.id))
      .map((lesson) => lesson.chapterId),
  );
  const mistakeChapters = new Set<string>();
  const chapterByTask = new Map(input.tasks.map((task) => [task.id, task.chapterId]));
  for (const mistake of input.mistakeBank) {
    if (mistake.subjectId !== 'math') continue;
    const chapterId = chapterByTask.get(mistake.taskId);
    if (chapterId) mistakeChapters.add(chapterId);
  }

  const uncovered = input.chapters.find(
    (chapter) =>
      !lessonChapters.has(chapter.chapterId) && !mistakeChapters.has(chapter.chapterId),
  );
  if (uncovered) {
    return {
      kind: 'chapter',
      chapterId: uncovered.chapterId,
      chapterTitle: uncovered.title,
      label: `Nie masz jeszcze sygnału z działu: ${uncovered.title}`,
    };
  }

  return {
    kind: 'fullSheet',
    label: 'Masz kontakt ze wszystkimi działami — sprawdź się na pełnym arkuszu CKE.',
  };
}

function confidenceFor(
  input: ExamPredictorInput,
  sample: readonly PredictorAttempt[],
  days: number,
  fullSheetIds: ReadonlySet<string>,
  coverage: number,
  topicOnly: boolean,
): PredictorConfidence {
  if (topicOnly) return 'low';
  const attempts = sample.length;
  const high =
    Boolean(input.calibrationConfirmed) &&
    attempts >= 5 &&
    days >= 3 &&
    fullSheetIds.size >= 3 &&
    coverage >= 0.75;
  if (high) return 'high';
  const medium =
    attempts >= 3 && days >= 2 && fullSheetIds.size >= 1 && coverage >= 0.5;
  return medium ? 'medium' : 'low';
}

const BASE_MARGIN: Record<PredictorConfidence, number> = {
  low: 20,
  medium: 12,
  high: 8,
};

export function evaluateExamPredictor(input: ExamPredictorInput): ExamPredictorResult {
  const sample = buildSample(input);
  const solvedTasks = Math.max(0, Math.floor(input.totalTasksSolved));
  const qualifyingSheets = sample.length > 0 ? 1 : 0;
  const taskRatio = Math.min(1, solvedTasks / PREDICTOR_MIN_SOLVED_TASKS);
  const sheetRatio = Math.min(1, qualifyingSheets / PREDICTOR_MIN_SHEETS);

  if (solvedTasks < PREDICTOR_MIN_SOLVED_TASKS || qualifyingSheets < PREDICTOR_MIN_SHEETS) {
    const reason =
      solvedTasks < PREDICTOR_MIN_SOLVED_TASKS && qualifyingSheets < PREDICTOR_MIN_SHEETS
        ? 'both'
        : solvedTasks < PREDICTOR_MIN_SOLVED_TASKS
          ? 'tasks'
          : 'sheet';
    return {
      status: 'locked',
      reason,
      solvedTasks,
      requiredTasks: PREDICTOR_MIN_SOLVED_TASKS,
      qualifyingSheets,
      requiredSheets: PREDICTOR_MIN_SHEETS,
      progress: { taskRatio, sheetRatio },
    };
  }

  const weighted = buildWeightedSample(sample, input);
  const totalWeight = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  const center =
    totalWeight > 0
      ? weighted.reduce((sum, entry) => sum + entry.weight * entry.points, 0) / totalWeight
      : 0;

  const variance =
    totalWeight > 0
      ? weighted.reduce((sum, entry) => sum + entry.weight * (entry.points - center) ** 2, 0) /
        totalWeight
      : 0;
  const weightedStdDev = Math.sqrt(variance);

  const days = new Set(sample.map((attempt) => warsawDayKey(attempt.completedAt))).size;
  const fullSheetIds = new Set(
    sample
      .filter((attempt) => isConfirmedFullSheet(attempt, input.fullSheets))
      .map((attempt) => attempt.sheetId as string),
  );
  const topicOnly = sample.every(
    (attempt) => attempt.mode === 'topic_mini_exam' || attempt.mode === 'custom_topic',
  );
  const coverage = computeCoverage(input);
  const freshMistakes = collectFreshMistakes(input);
  const confidence = confidenceFor(input, sample, days, fullSheetIds, coverage, topicOnly);

  const lowerCorrection = Math.min(
    6,
    freshMistakes.reduce((sum, mistake) => sum + mistakeWeight(mistake), 0),
  );
  const margin =
    Math.max(BASE_MARGIN[confidence], weightedStdDev) + 10 * (1 - coverage);
  const lowPercent = Math.max(0, Math.floor(center - margin - lowerCorrection));
  const highPercent = Math.min(100, Math.ceil(center + margin));

  const weakestChapters = buildWeakChapters(input, freshMistakes);

  return {
    status: 'ready',
    lowPercent,
    highPercent: Math.max(lowPercent, highPercent),
    centerPercent: Math.round(center),
    confidence,
    confidenceLabelPl: CONFIDENCE_LABELS[confidence],
    calibrationConfirmed: Boolean(input.calibrationConfirmed),
    sample: {
      attempts: sample.length,
      days,
      fullSheets: fullSheetIds.size,
      coveragePercent: Math.round(coverage * 100),
      topicOnly,
    },
    weakestChapters,
    nextStep: buildNextStep(input, weakestChapters),
  };
}
