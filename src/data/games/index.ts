// src/data/games/index.ts
// Rejestr 20 gier matematycznych E8 (PR-04, plan §3.3) + generator szybkiej
// rundy mieszanej (3 losowe mini-gry) + walidacja spójności katalogu.

import type { MathGameDefinition } from '../../types/games';
import { LUMI_MATH_SURFER_GAME } from './surferGame';
import { MEMORY_GAMES } from './memoryGames';
import { SWIPE_PAIR_GAMES } from './swipePairGames';
import { BUILDER_SCALE_GRID_GAMES } from './builderScaleGridGames';

export type { MathGameDefinition } from '../../types/games';
export { LUMI_MATH_SURFER_GAME, SURFER_POOL_VERSION } from './surferGame';

/** 20 krótkich mini-gier w 6 silnikach (pula dla Szybkiej rundy). */
export const MINI_GAMES_CATALOG: MathGameDefinition[] = [
  ...MEMORY_GAMES,
  ...SWIPE_PAIR_GAMES,
  ...BUILDER_SCALE_GRID_GAMES,
];

/** Pełny katalog 21 gier — flagowy Lumi Math Surfer + 20 mini-gier E8. */
export const MATH_GAMES_CATALOG: MathGameDefinition[] = [
  LUMI_MATH_SURFER_GAME,
  ...MINI_GAMES_CATALOG,
];

const EXPECTED_GAME_COUNT = 21;

/**
 * Walidacja spójności katalogu: dokładnie 20 gier, unikalne ID, każdy silnik
 * z poprawną konfiguracją (pairs/steps/tiles nie mogą być puste). Zwraca
 * listę błędów — pusta lista oznacza katalog gotowy do gry.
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
      case 'pair_connect':
        if (game.config.pairs.length === 0) {
          errors.push(`${game.id}: pusta lista par (pair).`);
        }
        break;
      case 'step_builder':
        if (game.config.steps.length === 0) {
          errors.push(`${game.id}: pusta lista kroków.`);
        }
        break;
      case 'scale_and_axis':
        if (typeof game.config.targetCheck !== 'function') {
          errors.push(`${game.id}: brak targetCheck.`);
        }
        break;
      case 'quick_calculation_grid':
        if (game.config.tiles.length === 0) {
          errors.push(`${game.id}: pusta plansza kafelków.`);
        }
        break;
    }
  }
  return errors;
}

/** Tasowanie Fishera–Yatesa bez mutacji wejścia. */
function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Szybka runda (Miks E8): `count` losowych, unikalnych mini-gier z 20-gierkowej
 * puli (z wyłączeniem flagowego Lumi Math Surfera). Gdy podano `chapterId`,
 * priorytetowo dobiera mini-gry z tego działu i w razie potrzeby dopełnia.
 */
export function getQuickRoundMix(
  count: number = 3,
  rng: () => number = Math.random,
  chapterId?: string | null
): MathGameDefinition[] {
  const safeCount = Math.max(0, Math.min(count, MINI_GAMES_CATALOG.length));
  if (!chapterId) {
    return shuffled(MINI_GAMES_CATALOG, rng).slice(0, safeCount);
  }
  const inChapter = shuffled(
    MINI_GAMES_CATALOG.filter((game) => game.chapterIds.includes(chapterId)),
    rng
  );
  if (inChapter.length >= safeCount) {
    return inChapter.slice(0, safeCount);
  }
  const pickedIds = new Set(inChapter.map((game) => game.id));
  const rest = shuffled(
    MINI_GAMES_CATALOG.filter((game) => !pickedIds.has(game.id)),
    rng
  );
  return [...inChapter, ...rest].slice(0, safeCount);
}

/** Zwraca definicję gry po ID (dla mostka lekcyjnego i przywracania sesji). */
export function getGameById(gameId: string): MathGameDefinition | undefined {
  return MATH_GAMES_CATALOG.find((game) => game.id === gameId);
}
