// src/lib/achievements.ts

import type { AppState, ExamAttemptRecord } from '../types/domain';

export type AchievementIconKey =
  | 'Award'
  | 'Flame'
  | 'Zap'
  | 'Shield'
  | 'Trophy'
  | 'Target'
  | 'Gamepad2';

export type AchievementId =
  | 'first_mission'
  | 'streak_3'
  | 'combo_5'
  | 'clean_vault'
  | 'surfer_ace'
  | 'mock_exam'
  | 'game_master';

export interface AchievementStatus {
  id: AchievementId;
  title: string;
  description: string;
  icon: AchievementIconKey;
  current: number;
  target: number;
  progressPercent: number;
  unlocked: boolean;
  progressLabel: string;
}

export interface AchievementsSummary {
  items: AchievementStatus[];
  unlockedCount: number;
  totalCount: number;
}

export interface NewlyUnlockedAchievementsResult {
  newlyUnlocked: AchievementStatus[];
  nextSeenIds: AchievementId[];
}

export const SEEN_ACHIEVEMENTS_STORAGE_KEY = 'jasne-e8-app:seen-achievements';

function collectUniqueIds(ids: Iterable<unknown>): AchievementId[] {
  const unique = new Set<AchievementId>();
  for (const item of ids) {
    if (typeof item === 'string' && item.trim().length > 0) {
      unique.add(item as AchievementId);
    }
  }
  return Array.from(unique);
}

function safeNonNegativeInt(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

function isMockExamAttempt(attempt: ExamAttemptRecord): boolean {
  return attempt.mode !== 'task_bank_single' && attempt.mode !== 'single_task';
}

function buildAchievement(params: {
  id: AchievementId;
  title: string;
  description: string;
  icon: AchievementIconKey;
  rawCurrent: number;
  target: number;
  unlocked?: boolean;
}): AchievementStatus {
  const safeTarget = Math.max(1, safeNonNegativeInt(params.target));
  const clamped = Math.min(safeTarget, safeNonNegativeInt(params.rawCurrent));
  const unlocked = params.unlocked ?? clamped >= safeTarget;
  const current = unlocked ? safeTarget : clamped;
  const progressPercent = Math.min(100, Math.round((current / safeTarget) * 100));

  return {
    id: params.id,
    title: params.title,
    description: params.description,
    icon: params.icon,
    current,
    target: safeTarget,
    progressPercent,
    unlocked,
    progressLabel: `${current}/${safeTarget}`,
  };
}

/**
 * Czysty ewaluator 7 odznak E8 obliczanych lokalnie z AppState bez zapytań do backendu.
 */
export function evaluateAchievements(state: AppState): AchievementStatus[] {
  const uniqueCompletedLessons = new Set(
    state.completedLessonIds.filter(
      (id) => typeof id === 'string' && id.trim().length > 0,
    ),
  ).size;

  const solvedTasks = safeNonNegativeInt(state.totalTasksSolved);
  const rescueCompleted = safeNonNegativeInt(state.rescueMissionsCompletedToday) >= 1;
  const hasCleanMistakeBank = state.mistakeBank.length === 0;
  const vaultUnlocked = rescueCompleted || (hasCleanMistakeBank && solvedTasks >= 5);
  const vaultRawCurrent = vaultUnlocked
    ? 5
    : hasCleanMistakeBank
      ? solvedTasks
      : Math.min(4, solvedTasks);

  const surferBestScore = safeNonNegativeInt(state.gameStats?.surferBestScore ?? 0);
  const mockExamsCompleted = state.examHistory.filter(isMockExamAttempt).length;
  const totalGameRounds = Object.values(state.gameStats?.records ?? {}).reduce(
    (sum, record) => sum + safeNonNegativeInt(record.playsCount),
    0,
  );

  return [
    buildAchievement({
      id: 'first_mission',
      title: 'Pierwsza Misja',
      description: 'Ukończ pierwszą lekcję z dowolnego przedmiotu.',
      icon: 'Award',
      rawCurrent: uniqueCompletedLessons,
      target: 1,
    }),
    buildAchievement({
      id: 'streak_3',
      title: 'Seria 3 Dni',
      description: 'Utrzymuj codzienną serię nauki przez 3 dni.',
      icon: 'Flame',
      rawCurrent: state.streakDays,
      target: 3,
    }),
    buildAchievement({
      id: 'combo_5',
      title: 'Combo x5',
      description: 'Zdobądź serię 5 poprawnych odpowiedzi z rzędu.',
      icon: 'Zap',
      rawCurrent: state.bestCombo,
      target: 5,
    }),
    buildAchievement({
      id: 'clean_vault',
      title: 'Pogromca Błędów',
      description: 'Rozwiąż 5 zadań z czystym Bankiem Błędów lub ukończ misję ratunkową.',
      icon: 'Shield',
      rawCurrent: vaultRawCurrent,
      target: 5,
      unlocked: vaultUnlocked,
    }),
    buildAchievement({
      id: 'surfer_ace',
      title: 'As Surfera',
      description: 'Zdobądź co najmniej 1000 punktów w grze Lumi Surfer.',
      icon: 'Trophy',
      rawCurrent: surferBestScore,
      target: 1000,
    }),
    buildAchievement({
      id: 'mock_exam',
      title: 'Próbny E8',
      description: 'Ukończ pierwszy arkusz lub mini-arkusz próbny E8.',
      icon: 'Target',
      rawCurrent: mockExamsCompleted,
      target: 1,
    }),
    buildAchievement({
      id: 'game_master',
      title: 'Mistrz Gier',
      description: 'Rozegraj łącznie 5 rund w grach edukacyjnych E8.',
      icon: 'Gamepad2',
      rawCurrent: totalGameRounds,
      target: 5,
    }),
  ];
}

export function summarizeAchievements(state: AppState): AchievementsSummary {
  const items = evaluateAchievements(state);
  const unlockedCount = items.filter((item) => item.unlocked).length;
  return {
    items,
    unlockedCount,
    totalCount: items.length,
  };
}

/**
 * Porównuje bieżące odznaki z dotychczas widzianymi ID i zwraca nowo odblokowane pozycje
 * oraz zaktualizowaną listę widzianych ID bez mutacji wejścia.
 */
export function detectNewlyUnlockedAchievements(
  currentBadges: readonly AchievementStatus[],
  seenIds: Iterable<AchievementId | string>,
): NewlyUnlockedAchievementsResult {
  const nextSeenSet = new Set<AchievementId>(collectUniqueIds(seenIds));
  const newlyUnlocked: AchievementStatus[] = [];

  for (const badge of currentBadges) {
    if (!badge.unlocked) continue;
    if (!nextSeenSet.has(badge.id)) {
      newlyUnlocked.push(badge);
    }
    nextSeenSet.add(badge.id);
  }

  return {
    newlyUnlocked,
    nextSeenIds: Array.from(nextSeenSet),
  };
}

/**
 * Odczytuje listę wcześniej ogłoszonych odznak E8 z `localStorage`.
 * Bezpieczne w SSR, przy uszkodzonym JSON i w trybie prywatnym.
 */
export function getSeenAchievementIds(): AchievementId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEEN_ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return collectUniqueIds(parsed);
  } catch {
    return [];
  }
}

/**
 * Zapisuje listę ogłoszonych odznak E8 w `localStorage`.
 * Bezpieczne w SSR i w trybie prywatnym.
 */
export function saveSeenAchievementIds(seenIds: Iterable<AchievementId | string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SEEN_ACHIEVEMENTS_STORAGE_KEY,
      JSON.stringify(collectUniqueIds(seenIds)),
    );
  } catch {
    // Brak dostępu do pamięci przeglądarki (tryb prywatny / limit pamięci)
  }
}
