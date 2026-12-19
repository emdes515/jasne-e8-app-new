import { getLessonAttempt, MATH_LESSON_1_1 } from '../data/mathLessonMock';
import { applyHeartLoss, generateDailyChallengesForDay, reconcileStreakOnVisit } from '../lib/gamification';
import type { AppState } from '../types/domain';
import { getBaseXp } from '../types/gameRecords';

// QA_UNLOCK_ALL_TASKS: tryb testowy, domyślnie wyłączony. Włącza go wyłącznie wartość „true”.
export const QA_UNLOCK_ALL_TASKS = process.env.NEXT_PUBLIC_QA_UNLOCK_ALL_TASKS === 'true';
export const CHAPTER_LOCK_MESSAGE = 'Ukończ poprzedni dział, aby odblokować';
const MICRO_LESSON_LIMIT = 6;

export function selectMicroLessonTaskIds(
  tasks: Array<{ id: string }>,
  state: AppState
): string[] {
  if (QA_UNLOCK_ALL_TASKS || tasks.length <= MICRO_LESSON_LIMIT) {
    return tasks.map((t) => t.id);
  }
  const mistakeIds = new Set(state.mistakeBank.map((m) => m.taskId));
  const prioritized = tasks.filter((t) => mistakeIds.has(t.id));
  const rest = tasks.filter((t) => !mistakeIds.has(t.id));
  return [...prioritized, ...rest].slice(0, MICRO_LESSON_LIMIT).map((t) => t.id);
}

export function buildCloudSyncSignature(state: AppState): string {
  return JSON.stringify([
    state.nickname,
    state.activeSubject,
    state.dailyGoalMinutes,
    state.theme,
    state.sfxEnabled,
    getBaseXp(state),
    state.streakDays,
    state.bestCombo,
    state.totalTasksSolved,
    state.completedLessonIds,
    state.mistakeBank.map((m) => `${m.key}:${m.correctStreak}:${m.lastMistakeAt}`),
    state.savedTasks.map((s) => s.key),
    state.loadout,
  ]);
}

export function isLessonFreeToOpen(lessonId: string): boolean {
  return (
    QA_UNLOCK_ALL_TASKS ||
    lessonId === MATH_LESSON_1_1.id ||
    lessonId === 'lesson:p1.1' ||
    lessonId === 'lesson:e1.1'
  );
}

export interface ChapterSequence {
  chapterIndex: number;
  /** Identyfikatory lekcji kolejnych działów przedmiotu, w kolejności ścieżki. */
  chapterLessonIds: readonly (readonly string[])[];
  hasPro: boolean;
}

/**
 * Dział otwiera ukończenie wszystkich lekcji poprzedniego działu albo Pass E8 Pro.
 * Dział bez lekcji (brak paczki treści) nie da się ukończyć, więc o dostępie
 * decyduje wtedy najbliższy wcześniejszy dział z lekcjami.
 */
export function isChapterUnlocked({
  chapterIndex,
  chapterLessonIds,
  completedLessonIds,
  hasPro,
}: ChapterSequence & { completedLessonIds: readonly string[] }): boolean {
  if (QA_UNLOCK_ALL_TASKS || hasPro || chapterIndex <= 0) return true;
  const previousLessonIds = chapterLessonIds
    .slice(0, chapterIndex)
    .findLast((lessonIds) => lessonIds.length > 0);
  return previousLessonIds?.every((id) => completedLessonIds.includes(id)) ?? true;
}

export function getChapterLockReason(
  input: Parameters<typeof isChapterUnlocked>[0]
): string | null {
  return isChapterUnlocked(input) ? null : CHAPTER_LOCK_MESSAGE;
}

/** Lekcje ukończone lub rozpoczęte przed blokadą pozostają dostępne, by nie odbierać postępu. */
export function isLessonLockedBySequence(
  state: AppState,
  { lessonId, ...sequence }: ChapterSequence & { lessonId: string }
): boolean {
  if (isChapterUnlocked({ ...sequence, completedLessonIds: state.completedLessonIds })) return false;
  return !(
    state.completedLessonIds.includes(lessonId) ||
    getLessonAttempt(state, lessonId) ||
    state.theoryCards?.[lessonId]
  );
}

/** Pass E8 Pro ma nielimitowane serca, więc zero serc nigdy nie blokuje sesji. */
export function isSessionBlockedByHearts(hearts: number, hasPro = false): boolean {
  return !QA_UNLOCK_ALL_TASKS && !hasPro && hearts <= 0;
}

/** Odejmuje serce po błędnej odpowiedzi. Konto Pass E8 Pro zachowuje stan serc bez zmian. */
export function spendHeart(
  hearts: number,
  heartRefillAnchorAt: number | null,
  nowMs: number,
  hasPro: boolean
): { hearts: number; heartRefillAnchorAt: number | null } {
  if (hasPro) return { hearts, heartRefillAnchorAt };
  return applyHeartLoss(hearts, heartRefillAnchorAt, nowMs);
}

export function parkActiveLesson(state: AppState, resumedId?: string) {
  const parked = { ...state.pausedLessons };
  const legacy = state.pausedLessonSession;
  const active = state.activeSession;
  if (legacy && !parked[legacy.contentId]) parked[legacy.contentId] = legacy;
  if (active?.source === 'lesson') parked[active.contentId] = active;
  if (resumedId) delete parked[resumedId];
  return parked;
}

export function creditGameRoundChallengeState(prev: AppState): AppState {
  return {
    ...prev,
    dailyChallenges: prev.dailyChallenges.map((ch) =>
      ch.kind === 'complete_game_round'
        ? { ...ch, current: Math.min(ch.target, ch.current + 1) }
        : ch
    ),
  };
}

export function updateStudyDay(state: AppState, today: string) {
  const streak = reconcileStreakOnVisit({
    today,
    lastCompletedPlayerDay: state.lastCompletedPlayerDay,
    streakDays: state.streakDays,
    streakShields: state.streakShields,
  });

  return {
    shieldsConsumed: streak.shieldsConsumed,
    state: {
      ...state,
      ...(state.currentPlayerDay !== today ? {
        currentPlayerDay: today,
        dailyLessonsCompleted: 0,
        dailyTasksChecked: 0,
        dailyChallenges: generateDailyChallengesForDay(today),
        rescueMissionsCompletedToday: 0,
        rescueMissionCurrentProgress: 0,
        rescueMissionCountedTaskIds: [],
      } : {}),
      streakDays: streak.streakDays,
      streakShields: streak.streakShields,
      lastCompletedPlayerDay: streak.lastCompletedPlayerDay,
    },
  };
}
