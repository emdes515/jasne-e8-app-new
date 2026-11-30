import type { TaskDefinition, TaskEvalOutcome } from '../types/domain';

export function getTaskMaxPoints(task: Pick<TaskDefinition, 'type' | 'maxPoints'>): number {
  return task.maxPoints ?? (task.type === 'open' ? 2 : 1);
}

/** Ocena symulowana zadania otwartego ma skalę 0–2: 2 to komplet punktów, 1 to jeden punkt. */
export function scoreOpenTask(score: 0 | 1 | 2, maxPoints: number): { points: number; outcome: TaskEvalOutcome } {
  const points = score === 2 ? maxPoints : Math.min(score, maxPoints);
  return { points, outcome: points === 0 ? 'wrong' : points === maxPoints ? 'correct' : 'partial' };
}
