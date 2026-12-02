// src/components/exam/examFilters.ts

import { CKE_MATH_TASKS } from '../../data/ckeMathSheets';
import { MATH_MINI_EXAM_TASKS } from '../../data/mathExamMock';
import { applyTaskFilter, contentRegistry } from '../../services/content/contentRegistry';
import { resolveCkeOriginMeta } from '../../types/contentPacks';
import type {
  SubjectId,
  TaskDefinition,
  TaskEvalOutcome,
  TaskFilter,
  TaskType,
} from '../../types/domain';

export const MINI_EXAM_LENGTHS = [5, 8] as const;
export type MiniExamLength = (typeof MINI_EXAM_LENGTHS)[number];

export type MiniExamOrigin = 'all' | 'cke_official';

export interface MiniExamBuildOptions {
  chapterId: string;
  length: MiniExamLength;
  origin: MiniExamOrigin;
}

export interface MiniExamSelection {
  tasks: TaskDefinition[];
  availableCount: number;
}

export function dedupeTasks(tasks: readonly TaskDefinition[]): TaskDefinition[] {
  const seen = new Set<string>();
  const result: TaskDefinition[] = [];
  for (const task of tasks) {
    if (seen.has(task.id)) continue;
    seen.add(task.id);
    result.push(task);
  }
  return result;
}

/** Lokalne zadania dostępne bez oczekiwania na paczki z Firebase. */
export function getLocalTaskPool(subjectId: SubjectId): TaskDefinition[] {
  if (subjectId !== 'math') return [];
  return dedupeTasks([...CKE_MATH_TASKS, ...MATH_MINI_EXAM_TASKS]);
}

/**
 * Pula Bazy Zadań: zadania z załadowanych paczek oraz lokalny zestaw CKE.
 * Dzięki temu Baza Zadań działa od razu po wejściu w widok Egzaminu.
 */
export function buildSubjectTaskPool(subjectId: SubjectId): TaskDefinition[] {
  const remote = contentRegistry.getFilteredTasks(subjectId, {});
  return dedupeTasks([...getLocalTaskPool(subjectId), ...remote]);
}

/** Filtr Bazy Zadań — reużywa kanoniczny `applyTaskFilter` z rejestru treści. */
export function filterTaskBank(
  tasks: readonly TaskDefinition[],
  filter: TaskFilter
): TaskDefinition[] {
  return applyTaskFilter(tasks, filter);
}

/**
 * Deterministyczny wybór zadań do Mini-Arkusza: przy długości 5 lub 8
 * równomiernie rozkłada zadania zamknięte i — jeśli to możliwe — dokłada
 * jedno zadanie otwarte. Nie mutuje wejściowej tablicy.
 */
export function selectMiniExamTasks(
  tasks: readonly TaskDefinition[],
  length: MiniExamLength
): TaskDefinition[] {
  if (tasks.length <= length) return [...tasks];

  const selected: TaskDefinition[] = [];
  const openTasks = tasks.filter((task) => task.type === 'open');
  const closedTasks = tasks.filter((task) => task.type !== 'open');

  if (length >= 5 && openTasks.length > 0) {
    selected.push(openTasks[0]);
  }

  const neededClosed = length - selected.length;
  if (closedTasks.length > 0 && neededClosed > 0) {
    const step = closedTasks.length / neededClosed;
    for (let i = 0; i < neededClosed; i += 1) {
      const index = Math.min(closedTasks.length - 1, Math.floor(i * step));
      const task = closedTasks[index];
      if (!selected.some((picked) => picked.id === task.id)) {
        selected.push(task);
      }
    }
  }

  for (const task of tasks) {
    if (selected.length >= length) break;
    if (!selected.some((picked) => picked.id === task.id)) {
      selected.push(task);
    }
  }

  return selected.slice(0, length);
}

export function buildMiniExamSelection(
  tasks: readonly TaskDefinition[],
  options: MiniExamBuildOptions
): MiniExamSelection {
  const filter: TaskFilter = {
    chapterId: options.chapterId,
    origin: options.origin === 'cke_official' ? 'cke_official' : undefined,
  };
  const available = applyTaskFilter(tasks, filter);
  return {
    tasks: selectMiniExamTasks(available, options.length),
    availableCount: available.length,
  };
}

/** Lata CKE dostępne w danej puli — najnowsze pierwsze. */
export function collectAvailableYears(tasks: readonly TaskDefinition[]): number[] {
  const years = new Set<number>();
  for (const task of tasks) {
    if (typeof task.year === 'number') years.add(task.year);
    if (task.origin?.kind === 'cke_official') {
      for (const year of resolveCkeOriginMeta(task.origin).occurrenceYears) {
        years.add(year);
      }
    }
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function getTaskOriginLabel(task: TaskDefinition): string {
  if (task.origin?.kind === 'cke_official') {
    return task.examBadge?.label ?? 'CKE';
  }
  if (task.origin?.kind === 'jasne_cke_variant') return 'Wariant JASNE';
  if (task.origin?.kind === 'jasne_original') return 'Autorskie JASNE';
  return 'Trening';
}

const TASK_TYPE_LABELS: Record<TaskType, string> = {
  abcd: 'Wyboru A–D',
  true_false: 'Prawda / fałsz',
  true_false_multi: 'Prawda / fałsz',
  dual_choice: 'Dwie luki',
  choice_with_reason: 'Odpowiedź i uzasadnienie',
  numeric: 'Wpis liczbowy',
  open: 'Otwarte',
};

export function getTaskTypeLabel(type: TaskType): string {
  return TASK_TYPE_LABELS[type];
}

export function getTaskPoints(task: TaskDefinition): number {
  return task.maxPoints ?? (task.type === 'open' ? 2 : 1);
}

/**
 * Przelicza wynik oceny AI (skala 0–2) na skalę punktową zadania otwartego (np. 2 lub 3 pkt).
 */
export function scoreOpenTaskEvaluation(
  aiScore: 0 | 1 | 2,
  pointsMax: number
): { pointsEarned: number; outcome: TaskEvalOutcome } {
  if (aiScore === 2) {
    return { pointsEarned: pointsMax, outcome: 'correct' };
  }
  if (aiScore === 1) {
    return {
      pointsEarned: Math.min(pointsMax, Math.max(1, Math.floor(pointsMax / 2))),
      outcome: 'partial',
    };
  }
  return { pointsEarned: 0, outcome: 'wrong' };
}

/**
 * Łączy lokalne zestawy CKE ze zdalnymi arkuszami z chmury.
 * Gdy istnieje zdalny arkusz o tym samym `id` z większą liczbą zadań,
 * ma on pierwszeństwo nad krótszym zestawem lokalnym.
 */
export function mergeCkeSheets<
  TLocal extends { id: string; taskCount: number },
  TRemote extends { id: string; taskCount: number; taskIds: readonly string[] },
>(
  localSheets: readonly TLocal[],
  remoteSheets: readonly TRemote[]
): { localSheets: TLocal[]; remoteSheets: TRemote[] } {
  const remoteById = new Map<string, TRemote>();
  for (const remote of remoteSheets) {
    const existing = remoteById.get(remote.id);
    const remoteSize = Math.max(remote.taskCount, remote.taskIds.length);
    const existingSize = existing
      ? Math.max(existing.taskCount, existing.taskIds.length)
      : -1;
    if (!existing || remoteSize > existingSize) {
      remoteById.set(remote.id, remote);
    }
  }

  const localById = new Map(localSheets.map((sheet) => [sheet.id, sheet]));

  const visibleLocal = localSheets.filter((local) => {
    const remote = remoteById.get(local.id);
    if (!remote) return true;
    const remoteSize = Math.max(remote.taskCount, remote.taskIds.length);
    return remoteSize <= local.taskCount;
  });

  const visibleRemote = Array.from(remoteById.values()).filter((remote) => {
    const local = localById.get(remote.id);
    if (!local) return true;
    const remoteSize = Math.max(remote.taskCount, remote.taskIds.length);
    return remoteSize > local.taskCount;
  });

  return { localSheets: visibleLocal, remoteSheets: visibleRemote };
}
