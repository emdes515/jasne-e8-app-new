import { useSyncExternalStore } from 'react';
import { scoreOpenTaskEvaluation } from '../../components/exam/examFilters';
import {
  calculateTaskXp,
  detectNewRankUp,
  MAX_VAULT_FIFO_SIZE,
} from '../../lib/gamification';
import { evaluateVisualWork, type OpenWorkDraft } from '../../lib/openWork';
import type {
  AppState,
  ExamAttemptRecord,
  OpenTaskRubric,
  RankDefinition,
  SubjectId,
  TaskDefinition,
  TaskEvalOutcome,
} from '../../types/domain';
import {
  DEFAULT_OPEN_EVAL_TIMEOUT_MS,
  evaluateOpenTaskWithClient,
  type EvaluateOpenRequest,
  type OpenTaskEvaluation,
} from '../ai/aiTutorClient';
import { aiTutorService } from '../ai/aiTutorMock';

export type OpenTaskGradingStatus = 'pending' | 'completed';
export type OpenTaskEvaluationSource = 'ai' | 'fallback';

export interface OpenTaskGradingJob {
  attemptId: string;
  task: TaskDefinition;
  userAnswer: string;
  pointsMax: number;
  work?: OpenWorkDraft;
}

export interface GradedOpenTaskResult {
  attemptId: string;
  taskId: string;
  subjectId: SubjectId;
  evaluation: OpenTaskEvaluation;
  source: OpenTaskEvaluationSource;
  pointsEarned: number;
  pointsMax: number;
  outcome: Exclude<TaskEvalOutcome, 'ungraded'>;
  aiScore: 0 | 1 | 2;
  xpEarned: number;
}

export interface AttemptGradingTaskState {
  taskId: string;
  status: OpenTaskGradingStatus;
  result?: GradedOpenTaskResult;
}

export interface AttemptGradingSnapshot {
  attemptId: string;
  totalCount: number;
  pendingCount: number;
  completedCount: number;
  isGrading: boolean;
  tasks: Record<string, AttemptGradingTaskState>;
}

export interface OpenTaskGradingQueueOptions {
  concurrency?: number;
  timeoutMs?: number;
  evaluateRemote?: (
    request: EvaluateOpenRequest,
    rubric: OpenTaskRubric,
    options: { timeoutMs: number; signal: AbortSignal }
  ) => Promise<OpenTaskEvaluation>;
  evaluateLocalFallback?: (
    userAnswer: string,
    rubric: OpenTaskRubric,
    work?: OpenWorkDraft
  ) => OpenTaskEvaluation;
}

export type OpenTaskResultListener = (
  result: GradedOpenTaskResult,
  snapshot: AttemptGradingSnapshot
) => void;

const DEFAULT_CONCURRENCY = 2;

function defaultEvaluateLocalFallback(
  userAnswer: string,
  rubric: OpenTaskRubric,
  work?: OpenWorkDraft
): OpenTaskEvaluation {
  if (work && work.mode !== 'text') {
    return evaluateVisualWork(userAnswer, rubric.expectedResult, rubric.resultOnly);
  }
  return aiTutorService.evaluateOpenTaskSync(userAnswer, rubric);
}

function buildFallbackRubric(task: TaskDefinition): OpenTaskRubric {
  return (
    task.rubric ?? {
      keywords: [],
      expectedResult: task.correctAnswer || task.explanation || '',
      resultOnly: false,
    }
  );
}

function isValidEvaluation(value: unknown): value is OpenTaskEvaluation {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<OpenTaskEvaluation>;
  return (
    (candidate.score === 0 || candidate.score === 1 || candidate.score === 2) &&
    typeof candidate.feedback === 'string' &&
    candidate.feedback.trim().length > 0 &&
    typeof candidate.expectedResultFound === 'boolean'
  );
}

export function createOpenTaskGradingQueue(options: OpenTaskGradingQueueOptions = {}) {
  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY);
  const timeoutMs = Math.max(50, options.timeoutMs ?? DEFAULT_OPEN_EVAL_TIMEOUT_MS);
  const evaluateRemote = options.evaluateRemote ?? evaluateOpenTaskWithClient;
  const evaluateLocalFallback =
    options.evaluateLocalFallback ?? defaultEvaluateLocalFallback;

  const seenKeys = new Set<string>();
  const pendingQueue: OpenTaskGradingJob[] = [];
  const attempts = new Map<string, AttemptGradingSnapshot>();
  const storeListeners = new Set<() => void>();
  const resultListeners = new Set<OpenTaskResultListener>();
  const attemptWaiters = new Map<string, Array<() => void>>();

  let activeCount = 0;
  let version = 0;

  function notifyStore() {
    version += 1;
    for (const listener of storeListeners) {
      listener();
    }
  }

  function resolveWaitersIfSettled(attemptId: string, snapshot: AttemptGradingSnapshot) {
    if (snapshot.pendingCount > 0) return;
    const waiters = attemptWaiters.get(attemptId);
    if (!waiters) return;
    attemptWaiters.delete(attemptId);
    for (const resolve of waiters) {
      resolve();
    }
  }

  async function evaluateJobWithTimeout(job: OpenTaskGradingJob): Promise<OpenTaskEvaluation> {
    const rubric = buildFallbackRubric(job.task);
    if (job.work && job.work.mode !== 'text') {
      return evaluateLocalFallback(job.userAnswer, rubric, job.work);
    }

    const request: EvaluateOpenRequest = {
      subjectId: job.task.subjectId,
      prompt: job.task.prompt,
      studentAnswer: job.userAnswer,
      expectedResult: rubric.expectedResult,
      explanationSteps: job.task.explanationSteps ?? [],
      ...(job.task.openKind ? { openKind: job.task.openKind } : {}),
    };

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Open task AI evaluation timed out'));
        }, timeoutMs);
      });

      const remoteResult = await Promise.race([
        evaluateRemote(request, rubric, { timeoutMs, signal: controller.signal }),
        timeoutPromise,
      ]);

      if (isValidEvaluation(remoteResult)) {
        return remoteResult;
      }
    } catch {
      // Automatyczny fallback do lokalnej oceny przy błędzie, braku sieci lub przekroczeniu czasu
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }

    return evaluateLocalFallback(job.userAnswer, rubric, job.work);
  }

  function completeJob(job: OpenTaskGradingJob, evaluation: OpenTaskEvaluation) {
    const scored = scoreOpenTaskEvaluation(evaluation.score, job.pointsMax);
    const outcome = scored.outcome === 'ungraded' ? 'wrong' : scored.outcome;
    const source: OpenTaskEvaluationSource =
      evaluation.isSimulatedPhase1 === false ? 'ai' : 'fallback';
    const xpEarned = calculateTaskXp({
      type: 'open',
      outcome,
      openScore: evaluation.score,
      hintsUsed: 0,
      comboCountAfterAnswer: 0,
      source: 'lesson',
    });

    const result: GradedOpenTaskResult = {
      attemptId: job.attemptId,
      taskId: job.task.id,
      subjectId: job.task.subjectId,
      evaluation,
      source,
      pointsEarned: scored.pointsEarned,
      pointsMax: job.pointsMax,
      outcome,
      aiScore: evaluation.score,
      xpEarned,
    };

    const current = attempts.get(job.attemptId);
    if (current) {
      const nextTasks: Record<string, AttemptGradingTaskState> = {
        ...current.tasks,
        [job.task.id]: {
          taskId: job.task.id,
          status: 'completed',
          result,
        },
      };
      const completedCount = Object.values(nextTasks).filter(
        (item) => item.status === 'completed'
      ).length;
      const pendingCount = Math.max(0, current.totalCount - completedCount);
      const nextSnapshot: AttemptGradingSnapshot = {
        attemptId: job.attemptId,
        totalCount: current.totalCount,
        pendingCount,
        completedCount,
        isGrading: pendingCount > 0,
        tasks: nextTasks,
      };
      attempts.set(job.attemptId, nextSnapshot);

      for (const listener of resultListeners) {
        try {
          listener(result, nextSnapshot);
        } catch {
          // Błąd pojedynczego odbiorcy nie może zatrzymać kolejki
        }
      }
      notifyStore();
      resolveWaitersIfSettled(job.attemptId, nextSnapshot);
    }
  }

  function pump() {
    while (activeCount < concurrency && pendingQueue.length > 0) {
      const nextJob = pendingQueue.shift();
      if (!nextJob) break;
      activeCount += 1;

      void evaluateJobWithTimeout(nextJob)
        .then((evaluation) => {
          completeJob(nextJob, evaluation);
        })
        .catch(() => {
          const rubric = buildFallbackRubric(nextJob.task);
          completeJob(nextJob, evaluateLocalFallback(nextJob.userAnswer, rubric, nextJob.work));
        })
        .finally(() => {
          activeCount = Math.max(0, activeCount - 1);
          pump();
        });
    }
  }

  function enqueueJobs(jobs: readonly OpenTaskGradingJob[]): number {
    let added = 0;

    for (const job of jobs) {
      const key = `${job.attemptId}:${job.task.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const existing = attempts.get(job.attemptId);
      const nextTasks: Record<string, AttemptGradingTaskState> = {
        ...(existing?.tasks ?? {}),
        [job.task.id]: {
          taskId: job.task.id,
          status: 'pending',
        },
      };
      const totalCount = Object.keys(nextTasks).length;
      const completedCount = Object.values(nextTasks).filter(
        (item) => item.status === 'completed'
      ).length;
      const pendingCount = Math.max(0, totalCount - completedCount);

      attempts.set(job.attemptId, {
        attemptId: job.attemptId,
        totalCount,
        pendingCount,
        completedCount,
        isGrading: pendingCount > 0,
        tasks: nextTasks,
      });

      pendingQueue.push(job);
      added += 1;
    }

    if (added > 0) {
      notifyStore();
      pump();
    }

    return added;
  }

  function subscribe(listener: () => void): () => void {
    storeListeners.add(listener);
    return () => {
      storeListeners.delete(listener);
    };
  }

  function subscribeResults(listener: OpenTaskResultListener): () => void {
    resultListeners.add(listener);
    return () => {
      resultListeners.delete(listener);
    };
  }

  function getSnapshot(): number {
    return version;
  }

  function getAttemptSnapshot(attemptId: string): AttemptGradingSnapshot | null {
    return attempts.get(attemptId) ?? null;
  }

  function getTaskState(attemptId: string, taskId: string): AttemptGradingTaskState | null {
    return attempts.get(attemptId)?.tasks[taskId] ?? null;
  }

  function waitForAttempt(attemptId: string): Promise<AttemptGradingSnapshot | null> {
    const snap = attempts.get(attemptId);
    if (!snap || snap.pendingCount === 0) {
      return Promise.resolve(snap ?? null);
    }
    return new Promise((resolve) => {
      const list = attemptWaiters.get(attemptId) ?? [];
      list.push(() => resolve(attempts.get(attemptId) ?? null));
      attemptWaiters.set(attemptId, list);
    });
  }

  function reset() {
    seenKeys.clear();
    pendingQueue.length = 0;
    attempts.clear();
    attemptWaiters.clear();
    activeCount = 0;
    notifyStore();
  }

  return {
    enqueueJobs,
    subscribe,
    subscribeResults,
    getSnapshot,
    getAttemptSnapshot,
    getTaskState,
    waitForAttempt,
    reset,
  };
}

export const openTaskGradingQueue = createOpenTaskGradingQueue();

export function useOpenTaskGradingVersion(): number {
  return useSyncExternalStore(
    openTaskGradingQueue.subscribe,
    openTaskGradingQueue.getSnapshot,
    openTaskGradingQueue.getSnapshot
  );
}

export interface ExamAsyncAttemptTracker {
  readonly gradedTaskIds: ReadonlySet<string>;
  readonly challengeOpenTaskAiCredited: boolean;
  readonly challengeExam80Credited: boolean;
  readonly cloudRecorded: boolean;
  readonly isRepeatToday: boolean;
}

export interface ApplyAsyncOpenEvalOutcome {
  nextState: AppState;
  nextTracker: ExamAsyncAttemptTracker;
  updatedAttempt: ExamAttemptRecord | null;
  newlyApplied: boolean;
  shouldRecordAttemptInCloud: boolean;
  allOpenTasksSettled: boolean;
  deltaXp: number;
  newlyUnlockedRank: RankDefinition | null;
}

export function createExamAsyncAttemptTracker(params: {
  challengeOpenTaskAiCredited: boolean;
  challengeExam80Credited: boolean;
  cloudRecorded: boolean;
  isRepeatToday: boolean;
}): ExamAsyncAttemptTracker {
  return {
    gradedTaskIds: new Set<string>(),
    challengeOpenTaskAiCredited: params.challengeOpenTaskAiCredited,
    challengeExam80Credited: params.challengeExam80Credited,
    cloudRecorded: params.cloudRecorded,
    isRepeatToday: params.isRepeatToday,
  };
}

/**
 * Czysta funkcja aktualizująca `AppState` po nadejściu asynchronicznej oceny zadania otwartego.
 * Gwarantuje idempotentność po `attemptId + taskId`, brak podwójnego zapisu do `exam_attempts`
 * (append-only w Firestore) oraz dopisanie błędu do `mistakeBank` wyłącznie przy potwierdzonym 0 pkt.
 */
export function applyAsyncOpenEvaluationToState(
  prev: AppState,
  result: GradedOpenTaskResult,
  tracker: ExamAsyncAttemptTracker,
  nowMs: number = Date.now()
): ApplyAsyncOpenEvalOutcome {
  if (tracker.gradedTaskIds.has(result.taskId)) {
    return {
      nextState: prev,
      nextTracker: tracker,
      updatedAttempt: null,
      newlyApplied: false,
      shouldRecordAttemptInCloud: false,
      allOpenTasksSettled: false,
      deltaXp: 0,
      newlyUnlockedRank: null,
    };
  }

  const attemptIdx = prev.examHistory.findIndex((item) => item.id === result.attemptId);
  if (attemptIdx < 0) {
    return {
      nextState: prev,
      nextTracker: tracker,
      updatedAttempt: null,
      newlyApplied: false,
      shouldRecordAttemptInCloud: false,
      allOpenTasksSettled: false,
      deltaXp: 0,
      newlyUnlockedRank: null,
    };
  }

  const attempt = prev.examHistory[attemptIdx];
  const nextPointsEarned = Math.min(attempt.pointsMax, attempt.pointsEarned + result.pointsEarned);
  const nextScorePercent =
    attempt.pointsMax > 0 ? Math.round((nextPointsEarned / attempt.pointsMax) * 100) : 0;
  const prevPending = attempt.pendingOpenCount ?? 0;
  const nextPendingOpenCount = Math.max(0, prevPending - 1);
  const deltaXp = tracker.isRepeatToday
    ? Math.round(result.xpEarned * 0.5)
    : result.xpEarned;

  const updatedAttempt: ExamAttemptRecord = {
    ...attempt,
    pointsEarned: nextPointsEarned,
    scorePercent: nextScorePercent,
    xpEarned: attempt.xpEarned + deltaXp,
  };
  if (nextPendingOpenCount > 0) {
    updatedAttempt.pendingOpenCount = nextPendingOpenCount;
  } else {
    delete updatedAttempt.pendingOpenCount;
  }

  const nextExamHistory = prev.examHistory.map((item, idx) =>
    idx === attemptIdx ? updatedAttempt : item
  );

  let nextMistakeBank = prev.mistakeBank;
  if (result.outcome === 'wrong') {
    const key = `${result.taskId}:${result.subjectId}`;
    const existingIdx = prev.mistakeBank.findIndex((entry) => entry.key === key);
    if (existingIdx >= 0) {
      nextMistakeBank = prev.mistakeBank.map((entry, idx) =>
        idx === existingIdx
          ? { ...entry, correctStreak: 0, lastMistakeAt: nowMs }
          : entry
      );
    } else {
      nextMistakeBank = [
        {
          key,
          taskId: result.taskId,
          subjectId: result.subjectId,
          correctStreak: 0,
          lastMistakeAt: nowMs,
        },
        ...prev.mistakeBank,
      ];
    }
    if (nextMistakeBank.length > MAX_VAULT_FIFO_SIZE) {
      nextMistakeBank = [...nextMistakeBank]
        .sort((a, b) => b.lastMistakeAt - a.lastMistakeAt)
        .slice(0, MAX_VAULT_FIFO_SIZE);
    }
  }

  let challengeOpenTaskAiCredited = tracker.challengeOpenTaskAiCredited;
  let challengeExam80Credited = tracker.challengeExam80Credited;
  const shouldCreditOpenTaskAi =
    !challengeOpenTaskAiCredited &&
    (result.outcome === 'correct' || result.outcome === 'partial');
  const shouldCreditExam80 = !challengeExam80Credited && nextScorePercent >= 80;

  if (shouldCreditOpenTaskAi) challengeOpenTaskAiCredited = true;
  if (shouldCreditExam80) challengeExam80Credited = true;

  const nextChallenges =
    shouldCreditOpenTaskAi || shouldCreditExam80
      ? prev.dailyChallenges.map((ch) => {
          if (ch.kind === 'open_task_ai' && shouldCreditOpenTaskAi) {
            return { ...ch, current: Math.min(ch.target, ch.current + 1) };
          }
          if (ch.kind === 'exam_80_percent' && shouldCreditExam80) {
            return { ...ch, current: Math.min(ch.target, ch.current + 1) };
          }
          return ch;
        })
      : prev.dailyChallenges;

  const nextXp = prev.xp + deltaXp;
  const rankCheck = detectNewRankUp(nextXp, prev.achievedRankIds);

  const allOpenTasksSettled = nextPendingOpenCount === 0;
  const shouldRecordAttemptInCloud = allOpenTasksSettled && !tracker.cloudRecorded;

  const nextGradedTaskIds = new Set(tracker.gradedTaskIds);
  nextGradedTaskIds.add(result.taskId);

  const nextTracker: ExamAsyncAttemptTracker = {
    gradedTaskIds: nextGradedTaskIds,
    challengeOpenTaskAiCredited,
    challengeExam80Credited,
    cloudRecorded: tracker.cloudRecorded || shouldRecordAttemptInCloud,
    isRepeatToday: tracker.isRepeatToday,
  };

  return {
    nextState: {
      ...prev,
      xp: nextXp,
      achievedRankIds: rankCheck.updatedAchievedRankIds,
      accuracyPointsEarned: prev.accuracyPointsEarned + result.pointsEarned,
      dailyChallenges: nextChallenges,
      mistakeBank: nextMistakeBank,
      examHistory: nextExamHistory,
    },
    nextTracker,
    updatedAttempt,
    newlyApplied: true,
    shouldRecordAttemptInCloud,
    allOpenTasksSettled,
    deltaXp,
    newlyUnlockedRank: rankCheck.newlyUnlockedRank,
  };
}
