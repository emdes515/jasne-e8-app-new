import type { AppState, LessonDefinition } from '../types/domain';

export const MICRO_LESSON_LIMIT = 8;

/** Kolejność: błędy nierobione w tej rundzie, inne nierobione, potem tak samo zrobione. Dzięki temu każde zadanie kiedyś się pokaże. */
export function selectMicroLessonTaskIds(
  lesson: Pick<LessonDefinition, 'id' | 'tasks'>,
  state: Pick<AppState, 'mistakeBank' | 'lessonSeenTasks'>,
): string[] {
  const ids = lesson.tasks.map((task) => task.id);
  if (ids.length <= MICRO_LESSON_LIMIT) return ids;
  const mistakes = new Set(state.mistakeBank.map((entry) => entry.taskId));
  const seen = new Set(state.lessonSeenTasks?.[lesson.id]);
  const order = (id: string) => (seen.has(id) ? 2 : 0) + (mistakes.has(id) ? 0 : 1);
  return [...ids].sort((a, b) => order(a) - order(b)).slice(0, MICRO_LESSON_LIMIT);
}

/** Po obejrzeniu wszystkich zadań lekcji runda zaczyna się od nowa. */
export function markTasksSeen(lessonTaskIds: string[], seen: string[] | undefined, done: string[]): string[] {
  const all = new Set([...(seen ?? []), ...done]);
  return lessonTaskIds.length > 0 && lessonTaskIds.every((id) => all.has(id)) ? [] : [...all];
}
