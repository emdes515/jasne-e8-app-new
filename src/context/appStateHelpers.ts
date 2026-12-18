import { MATH_LESSON_1_1 } from '../data/mathLessonMock';
import { generateDailyChallengesForDay, reconcileStreakOnVisit } from '../lib/gamification';
import type { AppState } from '../types/domain';
import { getBaseXp } from '../types/gameRecords';

// QA_UNLOCK_ALL_TASKS — tymczasowy tryb testowy. Wartość „false” przywraca zwykłe zasady.
export const QA_UNLOCK_ALL_TASKS = process.env.NEXT_PUBLIC_QA_UNLOCK_ALL_TASKS !== 'false';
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

export function isSessionBlockedByHearts(hearts: number): boolean {
  return !QA_UNLOCK_ALL_TASKS && hearts <= 0;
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
