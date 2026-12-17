import { MATH_GAMES_CATALOG } from '../data/games';
import { getLanguageGames, LANGUAGE_SURFER_GAME_ID } from '../data/games/languageGames';
import { LESSON_MINI_GAMES } from '../data/lessonMiniGames';

export const SURFER_GAME_ID = 'game_lumi_math_surfer';
/** Wszystkie identyfikatory Surfera: matematyka oraz osobne warianty językowe. */
export const SURFER_GAME_IDS: readonly string[] = [
  SURFER_GAME_ID,
  ...Object.values(LANGUAGE_SURFER_GAME_ID),
];

export function isSurferGameId(gameId: string): boolean {
  return SURFER_GAME_IDS.includes(gameId);
}
export const MAX_GAME_RECORD_BATCH = 10;
const MAX_PLAYS = 1_000_000;
const MAX_SURFER_SCORE = 10_000_000;
const MAX_SURFER_STREAK = 10_000;

/**
 * Wycofane identyfikatory gier z katalogu V1 — zachowane dla pełnej zgodności
 * wstecznej rekordów Firestore, migracji `localStorage` i walidacji zdarzeń.
 */
export const LEGACY_CATALOG_GAME_IDS = [
  'game_memory_fractions',
  'game_memory_powers',
  'game_memory_geometry',
  'game_memory_algebra',
  'game_swipe_cke_myths',
  'game_swipe_percents',
  'game_swipe_triangles',
  'game_pair_angles_quads',
  'game_pair_word_to_eq',
  'game_pair_units_scale',
  'game_pair_solids_3d',
  'game_step_order_ops',
  'game_step_proof_builder',
  'game_step_gcd_lcm',
  'game_scale_algebra',
  'game_axis_sniper',
  'game_xy_hunter',
  'game_grid_divisors',
  'game_grid_scientific',
  'game_grid_prob_stat',
] as const;

const languageGameIds = [getLanguageGames('polish'), getLanguageGames('english')].flatMap((games) =>
  [
    games.surfer.id,
    games.memory.id,
    games.blitz.id,
    games.pairs.id,
    games.dictation?.id,
    games.timeline?.id,
  ].filter((id): id is string => Boolean(id))
);
const catalogIds = new Set([
  ...MATH_GAMES_CATALOG.map(({ id }) => id).filter((id) => id !== SURFER_GAME_ID),
  ...LEGACY_CATALOG_GAME_IDS,
]);
const gameIds = new Set([
  ...catalogIds,
  ...Object.values(LESSON_MINI_GAMES).map(({ id }) => id),
  ...languageGameIds,
]);
const surferGameIds = new Set([SURFER_GAME_ID, ...Object.values(LANGUAGE_SURFER_GAME_ID)]);

export interface GameRecord {
  bestScore: number;
  playsCount: number;
  lastPlayedAt: number | null;
}

export interface SurferRewardAggregate {
  /** Suma XP potwierdzonych przez serwer w nagradzanych rundach Surfera. */
  xp: number;
}

export interface GameStats {
  records: Record<string, GameRecord>;
  surferBestScore: number;
  surferBestStreak: number;
  surferVerifiedXp: SurferRewardAggregate;
  revision: number;
}

interface GameRecordEventBase {
  roundId: string;
  gameId: string;
  scorePercent: number;
}

export type GameRecordEvent = GameRecordEventBase & (
  | { kind: 'legacy_best' }
  | { kind: 'round'; completedAt: number }
  | { kind: 'surfer_practice'; completedAt: number; surferScore: number; surferStreak: number }
);

export interface GameRecordsConfirmation {
  acknowledgedRoundIds: string[];
  gameStats: GameStats;
}

export function createGameStats(): GameStats {
  return { records: {}, surferBestScore: 0, surferBestStreak: 0, surferVerifiedXp: { xp: 0 }, revision: 0 };
}

function isMap(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isInteger(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function normalizeGameStats(raw: unknown): GameStats {
  const stats = createGameStats();
  if (!isMap(raw)) return stats;
  if (isMap(raw.records)) {
    for (const id of [...gameIds, ...surferGameIds]) {
      const record = raw.records[id];
      if (!isMap(record) || !isInteger(record.bestScore, 0, 100)) continue;
      stats.records[id] = {
        bestScore: record.bestScore,
        playsCount: isInteger(record.playsCount, 0, MAX_PLAYS) ? record.playsCount : 0,
        lastPlayedAt: isInteger(record.lastPlayedAt, 1, Number.MAX_SAFE_INTEGER) ? record.lastPlayedAt : null,
      };
    }
  }
  if (isInteger(raw.surferBestScore, 0, MAX_SURFER_SCORE)) stats.surferBestScore = raw.surferBestScore;
  if (isInteger(raw.surferBestStreak, 0, MAX_SURFER_STREAK)) stats.surferBestStreak = raw.surferBestStreak;
  if (isInteger(raw.revision, 0, Number.MAX_SAFE_INTEGER)) stats.revision = raw.revision;
  if (isMap(raw.surferVerifiedXp) && isInteger(raw.surferVerifiedXp.xp, 0, Number.MAX_SAFE_INTEGER)) {
    stats.surferVerifiedXp = { xp: raw.surferVerifiedXp.xp };
  }
  return stats;
}

type StateWithGameStats = { xp: number; gameStats: GameStats };

export function getBaseXp(state: StateWithGameStats): number {
  return Math.max(0, state.xp - state.gameStats.surferVerifiedXp.xp);
}

export function withGameStats<T extends StateWithGameStats>(state: T, gameStats: GameStats): T {
  return { ...state, xp: getBaseXp(state) + gameStats.surferVerifiedXp.xp, gameStats };
}

function legacyRoundId(gameId: string, scorePercent: number): string {
  return `legacy-v1:${gameId}:${scorePercent}`;
}

export function migrateLegacyGameScores(raw: unknown): GameRecordEvent[] {
  if (!isMap(raw)) return [];
  return Array.from(catalogIds).flatMap((gameId) => {
    const scorePercent = raw[gameId];
    if (!isInteger(scorePercent, 0, 100)) return [];
    return [{ kind: 'legacy_best', gameId, scorePercent, roundId: legacyRoundId(gameId, scorePercent) }];
  });
}

export function isGameRecordEvent(value: unknown): value is GameRecordEvent {
  if (!isMap(value)) return false;
  const { kind, roundId, gameId, scorePercent, completedAt } = value;
  if (typeof gameId !== 'string' || typeof roundId !== 'string' || !isInteger(scorePercent, 0, 100)) {
    return false;
  }
  const fieldCount = Object.keys(value).length;
  if (kind === 'legacy_best') {
    return fieldCount === 4 && catalogIds.has(gameId) &&
      roundId === legacyRoundId(gameId, scorePercent);
  }
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(roundId) || !isInteger(completedAt, 1, Number.MAX_SAFE_INTEGER)) {
    return false;
  }
  if (kind === 'round') return fieldCount === 5 && gameIds.has(gameId);
  return kind === 'surfer_practice' && fieldCount === 7 && isSurferGameId(gameId) &&
    isInteger(value.surferScore, 0, MAX_SURFER_SCORE) && isInteger(value.surferStreak, 0, MAX_SURFER_STREAK);
}

/** Wspólne scalanie statystyk treningowych i zweryfikowanych rund Surfera. */
export function applyGameRecordEvent(
  stats: GameStats,
  event: GameRecordEvent,
  now: number,
  verifiedReward?: SurferRewardAggregate,
): GameStats {
  const previous = stats.records[event.gameId];
  if (event.kind === 'legacy_best' && previous && previous.bestScore >= event.scorePercent) return stats;

  const record: GameRecord = {
    bestScore: Math.max(previous?.bestScore ?? 0, event.scorePercent),
    playsCount: previous?.playsCount ?? 0,
    lastPlayedAt: previous?.lastPlayedAt ?? null,
  };
  if (event.kind !== 'legacy_best') {
    record.playsCount = Math.min(MAX_PLAYS, record.playsCount + 1);
    record.lastPlayedAt = Math.max(record.lastPlayedAt ?? 0, Math.min(event.completedAt, now));
  }

  return {
    ...stats,
    records: { ...stats.records, [event.gameId]: record },
    revision: stats.revision + 1,
    ...(event.kind === 'surfer_practice' && {
      surferBestScore: Math.max(stats.surferBestScore, event.surferScore),
      surferBestStreak: Math.max(stats.surferBestStreak, event.surferStreak),
      surferVerifiedXp: verifiedReward
        ? { xp: stats.surferVerifiedXp.xp + verifiedReward.xp }
        : stats.surferVerifiedXp,
    }),
  };
}
