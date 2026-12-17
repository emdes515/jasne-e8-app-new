// src/data/games/index.ts
// Rejestr 3 flagowych gier matematycznych E8 (PR-14A):
// - Lumi Math Surfer (`game_lumi_math_surfer`)
// - Memory Matematyczne (`game_memory_e8`)
// - Błyskawica E8 (`game_blitz_e8`)
// Zawiera dynamiczne budowanie konfiguracji pod wybrany dział (`math_ch01..math_ch07`
// lub `null` dla Miksu E8) oraz mapowanie historycznych ID z V1.

import {
  ALL_MATH_CHAPTER_IDS,
  type MathGameDefinition,
} from '../../types/games';
import { LUMI_MATH_SURFER_GAME, SURFER_POOL_VERSION } from './surferGame';
import { GAME_MEMORY_E8, buildMemoryConfigForChapter } from './memoryGames';
import { GAME_BLITZ_E8, buildBlitzConfigForChapter } from './blitzGames';
import {
  buildLanguageBlitzConfig,
  buildTimelineConfig,
  buildLanguageMemoryConfig,
  buildPairsConfig,
  getLanguageGames,
  type LanguageSubject,
} from './languageGames';
import { buildErrorHuntConfig } from './errorHuntTexts';
import {
  DEFAULT_GAME_DIFFICULTY,
  surferConfigForDifficulty,
  type GameDifficulty,
} from './difficulty';

export * from './difficulty';
export {
  getLanguageGames,
  LANGUAGE_MEMORY_CATEGORIES,
  isLanguageMemoryCategoryId,
  type LanguageSubject,
} from './languageGames';
export { ERROR_HUNT_CATEGORIES, isErrorHuntCategoryId } from './errorHuntTexts';

export type { MathGameDefinition } from '../../types/games';
export { LUMI_MATH_SURFER_GAME, SURFER_POOL_VERSION } from './surferGame';
export {
  GAME_MEMORY_E8,
  MEMORY_PAIRS_BY_CHAPTER,
  buildMemoryConfigForChapter,
} from './memoryGames';
export {
  GAME_BLITZ_E8,
  BLITZ_CARDS_BY_CHAPTER,
  buildBlitzConfigForChapter,
} from './blitzGames';

/** Kanoniczny katalog 3 flagowych gier matematycznych E8. */
export const MATH_GAMES_CATALOG: MathGameDefinition[] = [
  LUMI_MATH_SURFER_GAME,
  GAME_MEMORY_E8,
  GAME_BLITZ_E8,
];

const EXPECTED_GAME_COUNT = 3;
const VALID_CHAPTER_SET = new Set<string>(ALL_MATH_CHAPTER_IDS);

/**
 * Walidacja spójności katalogu 3 flagowych gier: dokładnie 3 gry, unikalne ID,
 * pokrycie 7 działów i poprawność konfiguracji startowych.
 */
export function validateCatalog(
  catalog: ReadonlyArray<MathGameDefinition> = MATH_GAMES_CATALOG
): string[] {
  const errors: string[] = [];
  if (catalog.length !== EXPECTED_GAME_COUNT) {
    errors.push(
      `Katalog ma ${catalog.length} gier, oczekiwano ${EXPECTED_GAME_COUNT}.`
    );
  }

  const seenIds = new Set<string>();
  for (const game of catalog) {
    if (seenIds.has(game.id)) {
      errors.push(`Zduplikowane ID gry: ${game.id}`);
    }
    seenIds.add(game.id);

    switch (game.engineType) {
      case 'lumi_math_surfer':
        if (!game.config.poolVersion.trim()) {
          errors.push(`${game.id}: pusta wersja puli Surfera.`);
        }
        if (game.config.laneCount !== 3 || game.config.totalGates < 6) {
          errors.push(`${game.id}: nieprawidłowa liczba torów lub bramek Surfera.`);
        }
        if (game.config.minReadTimeMs < 1500) {
          errors.push(`${game.id}: za krótki minimalny czas odczytu bramek.`);
        }
        break;
      case 'memory_match':
        if (game.config.pairs.length === 0) {
          errors.push(`${game.id}: pusta lista par (memory).`);
        }
        break;
      case 'speed_swipe':
        if (game.config.cards.length === 0) {
          errors.push(`${game.id}: pusta lista kart (swipe).`);
        }
        break;
      default:
        errors.push(`${game.id}: nieobsługiwany silnik flagowy ${game.engineType}.`);
    }
  }
  return errors;
}

/**
 * Zwraca konfigurację wybranej gry flagowej przygotowaną pod konkretny dział
 * (`math_ch01..math_ch07`) lub pod Miks E8 (`null`/`undefined`).
 */
export function getGameConfigForChapter(
  game: MathGameDefinition,
  chapterId?: string | null,
  rng: () => number = Math.random,
  difficulty: GameDifficulty = DEFAULT_GAME_DIFFICULTY
): MathGameDefinition {
  const validChapter =
    chapterId && VALID_CHAPTER_SET.has(chapterId) ? chapterId : null;

  switch (game.engineType) {
    case 'lumi_math_surfer': {
      // Gry polska i angielska mają własną pulę ustawioną w definicji — bez działów matematyki.
      const isMath = game.subjectId === 'math';
      const poolVersion = !isMath
        ? game.config.poolVersion
        : validChapter
          ? `${SURFER_POOL_VERSION}:${validChapter}`
          : SURFER_POOL_VERSION;
      return {
        ...game,
        chapterIds: !isMath ? game.chapterIds : validChapter ? [validChapter] : [...ALL_MATH_CHAPTER_IDS],
        config: surferConfigForDifficulty({ ...game.config, poolVersion }, difficulty),
      };
    }
    case 'memory_match':
      return {
        ...game,
        config:
          game.subjectId === 'math'
            ? buildMemoryConfigForChapter(validChapter, rng, difficulty)
            : buildLanguageMemoryConfig(game.subjectId as LanguageSubject, chapterId, rng, difficulty),
      };
    case 'speed_swipe':
      return {
        ...game,
        config:
          game.subjectId === 'math'
            ? buildBlitzConfigForChapter(validChapter, rng, difficulty)
            : buildLanguageBlitzConfig(game.subjectId as LanguageSubject, rng, difficulty),
      };
    case 'error_hunt':
      // `chapterId` to tryb gry (id kategorii z ERROR_HUNT_CATEGORIES); `difficulty` wybiera poziomy długości tekstów.
      return {
        ...game,
        config: buildErrorHuntConfig(game.subjectId as LanguageSubject, chapterId, rng, difficulty),
      };
    case 'pair_connect':
      return game.subjectId === 'math'
        ? game
        : { ...game, config: buildPairsConfig(game.subjectId as LanguageSubject, rng, difficulty) };
    case 'step_builder':
      return game.subjectId === 'math'
        ? game
        : { ...game, config: buildTimelineConfig(rng, difficulty) };
    default:
      return game;
  }
}

/**
 * Rozwiązuje zarówno nowe kanoniczne ID 3 flagowych gier, jak i wycofane ID
 * z katalogu V1 (aby głębokie linki i historyczne odwołania działały bez błędów).
 */
export function resolveGameByIdOrLegacy(
  gameId: string
): MathGameDefinition | undefined {
  const direct = MATH_GAMES_CATALOG.find((game) => game.id === gameId);
  if (direct) return direct;

  if (
    gameId.startsWith('game_memory_') ||
    gameId.startsWith('game_pair_') ||
    gameId.startsWith('game_step_')
  ) {
    return GAME_MEMORY_E8;
  }

  if (
    gameId.startsWith('game_swipe_') ||
    gameId.startsWith('game_grid_') ||
    gameId.startsWith('game_scale_') ||
    gameId.startsWith('game_xy_') ||
    gameId.startsWith('game_axis_')
  ) {
    return GAME_BLITZ_E8;
  }

  return undefined;
}

/** Zwraca definicję gry po ID z obsługą mapowania historycznych ID V1. */
export function getGameById(gameId: string): MathGameDefinition | undefined {
  return resolveGameByIdOrLegacy(gameId);
}

/**
 * Wybiera jedną z 3 flagowych gier dla wejść `mode: 'quickRound'` z `LearnPathView`
 * lub `VaultView` i konfiguruje ją pod wskazany dział (lub Miks E8).
 */
export function pickFlagshipGameForChapter(
  chapterId?: string | null,
  rng: () => number = Math.random
): MathGameDefinition {
  const index = Math.floor(rng() * MATH_GAMES_CATALOG.length) % MATH_GAMES_CATALOG.length;
  const chosen = MATH_GAMES_CATALOG[index] ?? LUMI_MATH_SURFER_GAME;
  return getGameConfigForChapter(chosen, chapterId, rng);
}
