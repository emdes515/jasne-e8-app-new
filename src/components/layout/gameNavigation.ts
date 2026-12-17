// src/components/layout/gameNavigation.ts
// Kontrakt nawigacji kontekstowej gier (PR-09 ↔ PR-08), dobór najsłabszego
// działu matematycznego dla Powtórek, postęp działów i obsługa 6 zakładek mobile.

import { MATH_GAMES_CATALOG } from '../../data/games';
import { getLanguageGamesCatalog } from '../../data/games/languageGames';
import {
  contentRegistry,
  SUBJECT_CHAPTERS,
  type ChapterDescriptor,
} from '../../services/content/contentRegistry';
import type {
  LessonViewStage,
  MistakeBankEntry,
  NavTabId,
  SubjectId,
  TaskDefinition,
} from '../../types/domain';
import type { MathGameDefinition } from '../../types/games';

/** Dokładnie 6 zakładek w mobilnym pasku dolnym (bez `games`, który otwiera się kontekstowo). */
export const MOBILE_TAB_IDS = [
  'start',
  'learn',
  'vault',
  'exam',
  'ranking',
  'profile',
] as const;

export type MobileNavTabId = (typeof MOBILE_TAB_IDS)[number];

export type GamesLaunchMode = 'catalog' | 'game' | 'quickRound';

/**
 * Intencja otwarcia widoku gier przekazywana z AppShell do GamesHubView
 * (kontrakt z PR-08).
 */
export interface GamesLaunchIntent {
  mode?: GamesLaunchMode;
  gameId?: string;
  chapterId?: string;
  sourceTab?: NavTabId;
}

/**
 * Kontekst powrotu z gier do widoku źródłowego — umożliwia odtworzenie
 * wybranego działu, podwidoku „Lekcje / Gry” oraz fokusu klawiatury.
 */
export interface GamesReturnContext {
  sourceTab: NavTabId;
  chapterId?: string;
  learnMode?: 'lessons' | 'games';
  returnFocusId?: string;
}

/** Kontrakt propsów PR-08 dla `GamesHubView` (opcjonalny przed scaleniem PR-08). */
export interface GamesHubLaunchProps {
  launch?: GamesLaunchIntent | null;
  onExitToSource?: () => void;
}

export type OpenGamesHandler = (
  launch: GamesLaunchIntent,
  returnContext?: Omit<GamesReturnContext, 'sourceTab'>
) => void;

export type ChapterProgressStatus =
  | 'no_data'
  | 'not_started'
  | 'in_progress'
  | 'completed';

export interface ChapterProgressSummary {
  completedCount: number;
  totalCount: number;
  percent: number;
  status: ChapterProgressStatus;
  statusLabel: string;
}

export type ReviewGameReason =
  | 'weakest_chapter'
  | 'no_mistakes'
  | 'no_matching_chapter'
  | 'other_subject_filter';

export interface ReviewGameRecommendation {
  mode: 'chapter' | 'general';
  chapterId: string | null;
  chapterTitle: string | null;
  chapterNumber: number | null;
  mistakeCount: number;
  latestMistakeAt: number | null;
  /** Gry ściśle przypisane do rekomendowanego działu (puste dla treningu ogólnego). */
  chapterGames: MathGameDefinition[];
  reason: ReviewGameReason;
}

export function isMobileNavTab(
  tabId: NavTabId | null | undefined
): tabId is MobileNavTabId {
  if (!tabId) return false;
  return (MOBILE_TAB_IDS as readonly string[]).includes(tabId);
}

/**
 * Wyznacza zakładkę podświetloną w 6-kolumnowym dolnym pasku mobilnym.
 * Gdy użytkownik otworzył widok `games` z zakładki mobilnej (`start`, `learn`,
 * `vault`, itp.), podświetla zakładkę źródłową. `ranking` ma własną zakładkę.
 */
export function resolveMobileActiveTab(
  activeTab: NavTabId,
  gamesSourceTab?: NavTabId | null
): MobileNavTabId | null {
  if (isMobileNavTab(activeTab)) {
    return activeTab;
  }
  // Mobile nie ma osobnego przycisku dla wymagań — podświetlamy Egzamin.
  if (activeTab === 'requirements') return 'exam';
  if (activeTab === 'games' && isMobileNavTab(gamesSourceTab)) {
    return gamesSourceTab;
  }
  return null;
}

/**
 * Chroni trwającą lekcję lub egzamin przed porzuceniem przez wejścia
 * startowe, działowe i powtórkowe do gier.
 */
export function canLaunchGames(guard: {
  lessonViewStage: LessonViewStage;
  examInProgress: boolean;
}): boolean {
  return guard.lessonViewStage === 'none' && !guard.examInProgress;
}

/**
 * Zwraca `true`, gdy zapisany kontekst otwarcia gier jest nieaktualny
 * i należy go wyczyścić (np. po opuszczeniu gier albo wejściu w lekcję/egzamin).
 */
export function shouldClearGamesLaunch(params: {
  activeTab: NavTabId;
  lessonViewStage: LessonViewStage;
  examInProgress: boolean;
}): boolean {
  return (
    params.activeTab !== 'games' ||
    params.lessonViewStage !== 'none' ||
    params.examInProgress
  );
}

const gameChapters = Object.values(SUBJECT_CHAPTERS).flat();

/** Katalog i skróty bez działu zachowują przedmiot wybrany przez ucznia. */
export function getGamesLaunchChapter(launch: GamesLaunchIntent | null) {
  if (!launch?.chapterId || launch.mode === 'catalog') return undefined;
  return gameChapters.find((chapter) => chapter.chapterId === launch.chapterId);
}

const subjectCatalogs = {
  math: MATH_GAMES_CATALOG,
  polish: getLanguageGamesCatalog('polish'),
  english: getLanguageGamesCatalog('english'),
};

/** Zwraca pełny katalog gier przypisanych do danego przedmiotu. */
export function getGamesCatalogForSubject(
  subjectId: SubjectId
): MathGameDefinition[] {
  return subjectCatalogs[subjectId];
}

export const ALL_GAMES_CATALOG: readonly MathGameDefinition[] = Object.values(subjectCatalogs).flat();

/**
 * Zwraca wyłącznie gry przypisane do danego działu przez `chapterIds`.
 * Nigdy nie podmienia ani nie dopisuje gier z innych działów.
 */
export function getGamesForChapter(
  chapterId: string,
  catalog: readonly MathGameDefinition[] = ALL_GAMES_CATALOG
): MathGameDefinition[] {
  return catalog.filter((game) => game.chapterIds.includes(chapterId));
}

/**
 * Pula do szybkiej gry działowej — przy krótszej puli zachowuje wyłącznie gry
 * z tego samego działu, bez podmieniania tematu grami spoza `chapterId`.
 */
export function getChapterQuickRoundGames(
  chapterId: string,
  maxCount = 3,
  catalog: readonly MathGameDefinition[] = ALL_GAMES_CATALOG
): MathGameDefinition[] {
  const limit = Math.max(0, maxCount);
  return getGamesForChapter(chapterId, catalog).slice(0, limit);
}

/**
 * Wylicza postęp działu wyłącznie na podstawie listy lekcji z `contentRegistry`
 * oraz `completedLessonIds`. Rozróżnia 4 stany: brak danych, do rozpoczęcia,
 * w trakcie i ukończono.
 */
export function computeChapterProgress(
  lessonIds: readonly string[],
  completedLessonIds: readonly string[]
): ChapterProgressSummary {
  const uniqueLessonIds = Array.from(new Set(lessonIds));
  const totalCount = uniqueLessonIds.length;
  if (totalCount === 0) {
    return {
      completedCount: 0,
      totalCount: 0,
      percent: 0,
      status: 'no_data',
      statusLabel: 'Brak danych',
    };
  }

  const completedSet = new Set(completedLessonIds);
  const completedCount = uniqueLessonIds.filter((id) =>
    completedSet.has(id)
  ).length;

  if (completedCount === 0) {
    return {
      completedCount: 0,
      totalCount,
      percent: 0,
      status: 'not_started',
      statusLabel: 'Do rozpoczęcia',
    };
  }

  if (completedCount >= totalCount) {
    return {
      completedCount: totalCount,
      totalCount,
      percent: 100,
      status: 'completed',
      statusLabel: 'Ukończono',
    };
  }

  return {
    completedCount,
    totalCount,
    percent: Math.round((completedCount / totalCount) * 100),
    status: 'in_progress',
    statusLabel: 'W trakcie',
  };
}

/**
 * Wybiera najsłabszy dział matematyczny do szybkiej gry powtórkowej w `VaultView`:
 * - bierze pod uwagę wyłącznie otwarte błędy matematyczne (`subjectId === 'math'`,
 *   `correctStreak < 2`),
 * - mapuje `taskId` na `getTaskById(taskId)?.chapterId`,
 * - pomija nieznane ID zadań, zadania bez `chapterId` i działy bez dopasowanych gier,
 * - wybiera dział z największą liczbą unikalnych nieopanowanych zadań,
 * - remis rozstrzyga najświeższym błędem (`lastMistakeAt`),
 * - przy braku sygnału lub filtrze innego przedmiotu zwraca trening ogólny.
 */
export function selectWeakestMathChapterForReview(params: {
  mistakeBank: readonly MistakeBankEntry[];
  subjectFilter?: SubjectId | 'all';
  getTaskById?: (taskId: string) => TaskDefinition | undefined;
  catalog?: readonly MathGameDefinition[];
  chapters?: readonly ChapterDescriptor[];
}): ReviewGameRecommendation {
  const {
    mistakeBank,
    subjectFilter = 'all',
    getTaskById = (taskId) => contentRegistry.getTaskById(taskId),
    catalog = MATH_GAMES_CATALOG,
    chapters = SUBJECT_CHAPTERS.math,
  } = params;

  if (subjectFilter !== 'all' && subjectFilter !== 'math') {
    return {
      mode: 'general',
      chapterId: null,
      chapterTitle: null,
      chapterNumber: null,
      mistakeCount: 0,
      latestMistakeAt: null,
      chapterGames: [],
      reason: 'other_subject_filter',
    };
  }

  const openMathMistakes = mistakeBank.filter(
    (entry) => entry.subjectId === 'math' && entry.correctStreak < 2
  );

  if (openMathMistakes.length === 0) {
    return {
      mode: 'general',
      chapterId: null,
      chapterTitle: null,
      chapterNumber: null,
      mistakeCount: 0,
      latestMistakeAt: null,
      chapterGames: [],
      reason: 'no_mistakes',
    };
  }

  const dedupedByTaskId = new Map<string, MistakeBankEntry>();
  for (const entry of openMathMistakes) {
    const existing = dedupedByTaskId.get(entry.taskId);
    if (!existing || entry.lastMistakeAt > existing.lastMistakeAt) {
      dedupedByTaskId.set(entry.taskId, entry);
    }
  }

  const chapterStats = new Map<
    string,
    {
      chapterId: string;
      count: number;
      latestMistakeAt: number;
      games: MathGameDefinition[];
    }
  >();

  for (const entry of dedupedByTaskId.values()) {
    const task = getTaskById(entry.taskId);
    if (!task || task.subjectId !== 'math' || !task.chapterId) {
      continue;
    }

    const matchedGames = getGamesForChapter(task.chapterId, catalog);
    if (matchedGames.length === 0) {
      continue;
    }

    const prev = chapterStats.get(task.chapterId);
    if (prev) {
      prev.count += 1;
      prev.latestMistakeAt = Math.max(prev.latestMistakeAt, entry.lastMistakeAt);
    } else {
      chapterStats.set(task.chapterId, {
        chapterId: task.chapterId,
        count: 1,
        latestMistakeAt: entry.lastMistakeAt,
        games: matchedGames,
      });
    }
  }

  if (chapterStats.size === 0) {
    return {
      mode: 'general',
      chapterId: null,
      chapterTitle: null,
      chapterNumber: null,
      mistakeCount: 0,
      latestMistakeAt: null,
      chapterGames: [],
      reason: 'no_matching_chapter',
    };
  }

  const ranked = Array.from(chapterStats.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (b.latestMistakeAt !== a.latestMistakeAt) {
      return b.latestMistakeAt - a.latestMistakeAt;
    }
    return a.chapterId.localeCompare(b.chapterId);
  });

  const winner = ranked[0];
  const chapterMeta = chapters.find((ch) => ch.chapterId === winner.chapterId);

  return {
    mode: 'chapter',
    chapterId: winner.chapterId,
    chapterTitle: chapterMeta?.title ?? winner.chapterId,
    chapterNumber: chapterMeta?.chapterNumber ?? null,
    mistakeCount: winner.count,
    latestMistakeAt: winner.latestMistakeAt,
    chapterGames: winner.games,
    reason: 'weakest_chapter',
  };
}

/**
 * Buduje intencję uruchomienia szybkiej gry powtórkowej z `VaultView`.
 */
export function buildGamesLaunchForWeakestChapter(
  recommendation: ReviewGameRecommendation
): GamesLaunchIntent {
  if (recommendation.mode === 'chapter' && recommendation.chapterId) {
    return {
      mode: 'quickRound',
      chapterId: recommendation.chapterId,
      sourceTab: 'vault',
    };
  }
  return {
    mode: 'quickRound',
    sourceTab: 'vault',
  };
}

/** Etykieta przycisku powrotu z widoku gier do zakładki źródłowej. */
export function getSourceTabReturnLabel(sourceTab?: NavTabId): string {
  switch (sourceTab) {
    case 'start':
      return 'Wróć do Startu';
    case 'learn':
      return 'Wróć do Nauki';
    case 'vault':
      return 'Wróć do Powtórek';
    case 'exam':
      return 'Wróć do Egzaminu';
    case 'profile':
      return 'Wróć do Profilu';
    case 'ranking':
      return 'Wróć do Rankingu';
    default:
      return 'Wróć';
  }
}

/** Odmiana słowa „błąd” w języku polskim. */
export function formatPolishMistakeCount(count: number): string {
  const abs = Math.abs(count);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (abs === 1) return '1 otwarty błąd';
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return `${count} otwarte błędy`;
  }
  return `${count} otwartych błędów`;
}

/** Odmiana słowa „gra” w języku polskim. */
export function formatPolishGameCount(count: number): string {
  const abs = Math.abs(count);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (abs === 1) return '1 gra';
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return `${count} gry`;
  }
  return `${count} gier`;
}

/** Etykieta dostępnościowa licznika zadań do poprawy w zakładce Powtórki. */
export function formatPolishTasksToReview(count: number): string {
  const abs = Math.abs(count);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (abs === 1) return '1 zadanie do poprawy';
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return `${count} zadania do poprawy`;
  }
  return `${count} zadań do poprawy`;
}
