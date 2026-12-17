// src/data/games/difficulty.ts
// Wspólny poziom trudności gier (Łatwy / Średni / Trudny) i parametry, które zmienia
// w każdym silniku. 'medium' = dotychczasowe ustawienia gier.

import type {
  GameDifficulty,
  LumiMathSurferConfig,
  MemoryMatchConfig,
  PairConnectConfig,
} from '../../types/games';

export type { GameDifficulty };
export const GAME_DIFFICULTIES: readonly GameDifficulty[] = ['easy', 'medium', 'hard'];
export const DEFAULT_GAME_DIFFICULTY: GameDifficulty = 'medium';

export const GAME_DIFFICULTY_LABELS: Record<GameDifficulty, string> = {
  easy: 'Łatwy',
  medium: 'Średni',
  hard: 'Trudny',
};

export function isGameDifficulty(value: unknown): value is GameDifficulty {
  return typeof value === 'string' && (GAME_DIFFICULTIES as readonly string[]).includes(value);
}

export interface GameDifficultyProfile {
  memoryPreset: MemoryMatchConfig['gridPreset'];
  /** Jak długo widać źle dobrane karty przed zakryciem. */
  memoryMismatchMs: number;
  blitzCards: number;
  blitzSeconds: number;
  pairsCount: number;
  pairsCheckMode: PairConnectConfig['checkMode'];
  /** Oś czasu: liczba pozycji w zagadce (filtr puli) i czy widać orientacyjne lata na osi. */
  timelineItems: (count: number) => boolean;
  timelineTicks: boolean;
  surfer: Pick<LumiMathSurferConfig, 'baseSpeed' | 'maxSpeed' | 'minReadTimeMs'>;
  /** Bramki Surfera do końca poziomu 1 i 2 pytań (potem tylko poziom 3). */
  surferTierBounds: readonly [number, number];
  /** Mnożnik nagrody Surfera (limity dzienne i górne pułapy XP/monet bez zmian). */
  surferRewardFactor: number;
}

export const GAME_DIFFICULTY_PROFILES: Record<GameDifficulty, GameDifficultyProfile> = {
  easy: {
    memoryPreset: '2x4',
    memoryMismatchMs: 1200,
    blitzCards: 8,
    blitzSeconds: 80,
    pairsCount: 4,
    pairsCheckMode: 'instant',
    timelineItems: (n) => n <= 4,
    timelineTicks: true,
    surfer: { baseSpeed: 6.5, maxSpeed: 15, minReadTimeMs: 3600 },
    surferTierBounds: [16, 32],
    surferRewardFactor: 0.8,
  },
  medium: {
    memoryPreset: '3x4',
    memoryMismatchMs: 750,
    blitzCards: 10,
    blitzSeconds: 60,
    pairsCount: 6,
    pairsCheckMode: 'instant',
    timelineItems: () => true,
    timelineTicks: true,
    surfer: { baseSpeed: 8, maxSpeed: 19, minReadTimeMs: 2800 },
    surferTierBounds: [10, 20],
    surferRewardFactor: 1,
  },
  hard: {
    memoryPreset: '4x4',
    memoryMismatchMs: 450,
    blitzCards: 12,
    blitzSeconds: 45,
    pairsCount: 8,
    pairsCheckMode: 'batch',
    timelineItems: (n) => n >= 5,
    timelineTicks: false,
    surfer: { baseSpeed: 9.5, maxSpeed: 22, minReadTimeMs: 2200 },
    surferTierBounds: [4, 10],
    surferRewardFactor: 1.25,
  },
};

const MEMORY_PRESET_PAIRS: Record<MemoryMatchConfig['gridPreset'], number> = {
  '2x4': 4,
  '3x4': 6,
  '4x4': 8,
};

/** Siatka Memory dla poziomu; mniejsza, gdy kategoria ma za mało par (np. 7 par → 3×4). */
export function memoryPresetFor(
  difficulty: GameDifficulty,
  availablePairs: number
): { gridPreset: MemoryMatchConfig['gridPreset']; pairCount: number } {
  const order: MemoryMatchConfig['gridPreset'][] = ['4x4', '3x4', '2x4'];
  const wanted = GAME_DIFFICULTY_PROFILES[difficulty].memoryPreset;
  const gridPreset =
    order.slice(order.indexOf(wanted)).find((p) => MEMORY_PRESET_PAIRS[p] <= availablePairs) ?? '2x4';
  return { gridPreset, pairCount: MEMORY_PRESET_PAIRS[gridPreset] };
}

/** Konfiguracja Surfera dla poziomu — ta sama funkcja po stronie klienta i w replayu serwera. */
export function surferConfigForDifficulty(
  config: LumiMathSurferConfig,
  difficulty: GameDifficulty
): LumiMathSurferConfig {
  return { ...config, ...GAME_DIFFICULTY_PROFILES[difficulty].surfer, difficulty };
}

const STORAGE_PREFIX = 'jasne:game-difficulty:';

/** Zapamiętany poziom dla gry (localStorage; tryb prywatny / SSR → domyślny). */
export function loadGameDifficulty(gameId: string): GameDifficulty {
  try {
    const stored = window.localStorage.getItem(STORAGE_PREFIX + gameId);
    return isGameDifficulty(stored) ? stored : DEFAULT_GAME_DIFFICULTY;
  } catch {
    return DEFAULT_GAME_DIFFICULTY;
  }
}

export function saveGameDifficulty(gameId: string, difficulty: GameDifficulty): void {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + gameId, difficulty);
  } catch {
    // Brak dostępu do pamięci przeglądarki — wybór działa tylko w tej sesji.
  }
}
