// src/lib/surfer/engine.ts
// Deterministyczny generator bramek E8 oraz symulacja 3 torów ze stałym krokiem
// (60 Hz) współdzielona 1:1 między klientem (<canvas>) i serwerem (replay weryfikacji).
// Zero zależności od DOM / Reacta.

import { getComboMultiplier } from '../gamification';
import type { LumiMathSurferConfig } from '../../types/games';
import { LUMI_MATH_SURFER_GAME } from '../../data/games/surferGame';
import {
  DEFAULT_GAME_DIFFICULTY,
  GAME_DIFFICULTY_PROFILES,
  surferConfigForDifficulty,
  type GameDifficulty,
} from '../../data/games/difficulty';
import {
  getSurferPoolByVersion,
  SURFER_POOL_VERSION,
  type SurferDifficultyTier,
  type SurferPoolItem,
} from './pool';

export const SURFER_FIXED_STEP_S = 1 / 60;
export const SURFER_VISIBLE_DEPTH_M = 52;
// Bieg jest „nieskończony” (do utraty tarcz), ale replay na serwerze ma twarde limity:
// `config.totalGates` bramek (200 ≈ 34 min bez pomijania licznika), tyle akcji i 40 min symulacji.
export const SURFER_MAX_ACTIONS = 4000;
export const SURFER_MAX_TICKS = 60 * 60 * 40;
export const SURFER_START_LIVES = 3;
export const SURFER_JUMP_INITIAL_VY = 5.4;
export const SURFER_GRAVITY = 17.5;
export const SURFER_OBSTACLE_CLEAR_HEIGHT = 0.32;
export const SURFER_JUMP_BUFFER_TICKS = 6; // ~100 ms bufora skoku przed lądowaniem
export const SURFER_BASE_GATE_POINTS = 100;
export const SURFER_OBSTACLE_JUMP_BONUS = 25;
export const SURFER_FINISH_TAIL_TICKS = 36; // 0.6 s po ostatniej bramce
export const SURFER_DUCK_TICKS = 42; // 0,7 s schylenia
export const SURFER_HOLD_DISTANCE_M = 10; // tyle przed bramką czas zwalnia i rusza licznik
export const SURFER_HOLD_SPEED = 0.5; // m/s — Lumi ledwo truchta, dopóki trwa licznik
const SPEED_CHANGE_MS2 = 30; // szybkie hamowanie i rozpęd wokół bramki
const RUN_BETWEEN_GATES_S = 7;
const REVEAL_LEAD_S = 2.5; // pytanie widać już chwilę przed zwolnieniem

export type SurferLane = 0 | 1 | 2;

export type SurferActionKind =
  | 'left'
  | 'right'
  | 'lane0'
  | 'lane1'
  | 'lane2'
  | 'jump'
  | 'duck';

export interface SurferRecordedAction {
  /** Numer stałego kroku symulacji (60 Hz), na którym wykonano akcję. */
  tick: number;
  action: SurferActionKind;
}

export interface SurferGate {
  index: number;
  itemId: string;
  chapterId: string;
  tier: SurferDifficultyTier;
  /** Pozycja bramki na torze w metrach. */
  z: number;
  /** Pozycja, od której pytanie pojawia się w warstwie DOM (gwarancja czasu odczytu). */
  revealZ: number;
  /** Docelowa prędkość na odcinku do tej bramki (m/s). */
  segmentSpeed: number;
  prompt: string;
  promptAria: string;
  /** Długość licznika czasu na odpowiedź (w krokach 60 Hz). */
  holdTicks: number;
  /** Trzy różne odpowiedzi przypisane do torów [0, 1, 2]. */
  options: [string, string, string];
  correctLane: SurferLane;
  hint: string;
  resolved: boolean;
  outcome?: 'hit' | 'miss';
}

/** Stos książek omija się torem, niski ołówek przeskakuje, pod wysokim schyla. */
export type SurferObstacleKind = 'books' | 'low' | 'high';
const OBSTACLE_KINDS: SurferObstacleKind[] = ['books', 'low', 'high'];
const OBSTACLE_HINTS: Record<SurferObstacleKind, string> = {
  books: 'Stos książek! Zmień tor (← / →).',
  low: 'Ołówek! Przeskocz go (Spacja / ↑) lub zmień tor.',
  high: 'Ołówek nad głową! Schyl się (↓) lub zmień tor.',
};

export interface SurferObstacle {
  id: string;
  kind: SurferObstacleKind;
  z: number;
  /** Zablokowane tory (1 lub 2 tory — nigdy wszystkie 3; zawsze do przeskoczenia). */
  lanes: SurferLane[];
  resolved: boolean;
  outcome?: 'jumped' | 'dodged' | 'hit';
}

export type SurferSimEvent =
  | {
      type: 'gate_hit';
      gateIndex: number;
      pointsGained: number;
      streak: number;
      multiplier: number;
    }
  | {
      type: 'gate_miss';
      gateIndex: number;
      correctLane: SurferLane;
      correctAnswer: string;
      hint: string;
    }
  | {
      type: 'obstacle_jump';
      obstacleId: string;
      kind: SurferObstacleKind;
      bonus: number;
    }
  | {
      type: 'obstacle_hit';
      obstacleId: string;
      hint: string;
    }
  | {
      type: 'finished';
    };

export interface SurferSimulationState {
  seed: number;
  poolVersion: string;
  config: LumiMathSurferConfig;
  tick: number;
  playerZ: number;
  speed: number;
  lane: SurferLane;
  /** Płynnie interpolowana pozycja wizualna toru (0..2). */
  visualLane: number;
  jumpHeight: number;
  jumpVelocity: number;
  jumpBufferTicks: number;
  /** Pozostałe kroki schylenia. */
  duckTicks: number;
  score: number;
  streak: number;
  bestStreak: number;
  lives: number;
  maxLives: number;
  correctCount: number;
  wrongCount: number;
  obstaclesCleared: number;
  obstacleHits: number;
  gates: SurferGate[];
  obstacles: SurferObstacle[];
  /** Pozostałe kroki licznika przy bramce; > 0 oznacza zwolniony czas. */
  holdTicks: number;
  /** Indeks ostatniej bramki, przy której licznik już ruszył. */
  heldGateIndex: number;
  /** Indeks ostatnio rozwiązanej bramki lub -1 przed pierwszą. */
  lastResolvedGateIndex: number;
  finishedTick: number | null;
  finished: boolean;
}

export interface SurferReplaySummary {
  seed: number;
  poolVersion: string;
  score: number;
  bestStreak: number;
  scorePercent: number;
  correctCount: number;
  wrongCount: number;
  gatesTotal: number;
  obstaclesCleared: number;
  obstacleHits: number;
  finished: boolean;
  ticksElapsed: number;
}

/** Deterministyczny PRNG (mulberry32). */
export function createSurferRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledCopy<T>(items: readonly T[], rng: () => number): T[] {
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
 * Poziom pytania bramki: na średnim 10 bramek wprowadzenia, 10 średnich, potem już tylko
 * trudne; łatwy i trudny przesuwają te granice (GAME_DIFFICULTY_PROFILES).
 */
export function tierForGateIndex(
  gateIndex: number,
  difficulty: GameDifficulty = DEFAULT_GAME_DIFFICULTY
): SurferDifficultyTier {
  const [tier1End, tier2End] = GAME_DIFFICULTY_PROFILES[difficulty].surferTierBounds;
  if (gateIndex < tier1End) return 1;
  if (gateIndex < tier2End) return 2;
  return 3;
}

/** Zwraca docelową prędkość biegu (m/s) na odcinku do bramki `gateIndex`. */
export function speedForGateIndex(
  gateIndex: number,
  totalGates: number,
  baseSpeed: number,
  maxSpeed: number
): number {
  if (totalGates <= 1) return baseSpeed;
  const progress = Math.min(1, Math.max(0, gateIndex / Math.max(1, Math.min(totalGates - 1, 24))));
  const eased = Math.pow(progress, 0.85);
  return Number((baseSpeed + (maxSpeed - baseSpeed) * eased).toFixed(2));
}

const INTRO_TIMER_SECONDS = [10.0, 8.4, 7.0, 5.8, 4.8] as const;

/**
 * Generuje deterministyczny tor bramek E8 oraz bezpiecznie rozstawionych
 * przeszkód pomiędzy bramkami. Gwarantuje:
 * - każda bramka ma 3 unikalne odpowiedzi i dokładnie 1 poprawny tor,
 * - czas na odczyt i zmianę toru jest zawsze >= `config.minReadTimeMs`,
 * - żadna przeszkoda nie nachodzi na strefę wyboru przed bramką.
 */
export function generateSurferCourse(
  seed: number,
  config: LumiMathSurferConfig = LUMI_MATH_SURFER_GAME.config,
  poolOverride?: readonly SurferPoolItem[]
): { gates: SurferGate[]; obstacles: SurferObstacle[] } {
  const pool = poolOverride ?? getSurferPoolByVersion(config.poolVersion);
  if (!pool || pool.length === 0) {
    throw new Error(`Nieznana wersja puli Surfera: ${config.poolVersion}`);
  }

  const rng = createSurferRng(seed);
  const byTier: Record<SurferDifficultyTier, SurferPoolItem[]> = {
    1: shuffledCopy(pool.filter((item) => item.tier === 1), rng),
    2: shuffledCopy(pool.filter((item) => item.tier === 2), rng),
    3: shuffledCopy(pool.filter((item) => item.tier === 3), rng),
  };
  const tierCursor: Record<SurferDifficultyTier, number> = { 1: 0, 2: 0, 3: 0 };
  const usedIds = new Set<string>();
  let lastId = '';

  const take = (item: SurferPoolItem): SurferPoolItem => {
    usedIds.add(item.id);
    lastId = item.id;
    return item;
  };

  const pickItem = (tier: SurferDifficultyTier): SurferPoolItem => {
    for (let pass = 0; pass < 2; pass += 1) {
      const bucket = byTier[tier];
      while (tierCursor[tier] < bucket.length) {
        const candidate = bucket[tierCursor[tier]];
        tierCursor[tier] += 1;
        if (!usedIds.has(candidate.id) && candidate.id !== lastId) return take(candidate);
      }
      const fallback = pool.find((item) => !usedIds.has(item.id) && item.id !== lastId);
      if (fallback) return take(fallback);
      // Pula wyczerpana (np. dział ma ~12 pytań na 30 bramek): nowy, deterministycznie
      // przetasowany cykl — bez powtórzenia pytania z poprzedniej bramki.
      usedIds.clear();
      for (const t of [1, 2, 3] as const) {
        byTier[t] = shuffledCopy(byTier[t], rng);
        tierCursor[t] = 0;
      }
    }
    return take(pool[0]); // tylko pula 1-elementowa
  };

  const gates: SurferGate[] = [];
  const obstacles: SurferObstacle[] = [];
  const minReadSec = Math.max(2.0, config.minReadTimeMs / 1000);

  let cursorZ = 0;

  for (let i = 0; i < config.totalGates; i += 1) {
    const tier = tierForGateIndex(i, config.difficulty);
    const segmentSpeed = speedForGateIndex(
      i,
      config.totalGates,
      config.baseSpeed,
      config.maxSpeed
    );
    const item = pickItem(tier);

    // Licznik przy bramce: na początku ~10 s na zastanowienie, potem coraz krócej
    const timerSec =
      i < INTRO_TIMER_SECONDS.length
        ? Math.max(minReadSec + 0.25, INTRO_TIMER_SECONDS[i])
        : Math.max(minReadSec + 0.25, 4.4 - (i - INTRO_TIMER_SECONDS.length) * 0.12);
    const obstacleBufferBeforeGate = Math.ceil(segmentSpeed * (minReadSec * 0.88));
    const postPreviousBuffer = i === 0 ? 10 : Math.ceil(segmentSpeed * 1.15);

    // Odstęp od poprzedniej bramki: dłuższy bieg i bezpieczna luka na przeszkodę
    const gap =
      i === 0
        ? Math.max(46, Math.ceil(segmentSpeed * 5))
        : Math.max(
            Math.ceil(segmentSpeed * RUN_BETWEEN_GATES_S),
            postPreviousBuffer + obstacleBufferBeforeGate + 6
          );

    const prevGateZ = cursorZ;
    const gateZ = prevGateZ + gap;
    const revealZ = Math.max(
      prevGateZ + 3,
      gateZ - SURFER_HOLD_DISTANCE_M - Math.ceil(segmentSpeed * REVEAL_LEAD_S)
    );

    // Losowanie 3 unikalnych odpowiedzi na 3 tory
    const optionEntries = shuffledCopy(
      [
        { text: item.correctAnswer, isCorrect: true },
        { text: item.distractors[0], isCorrect: false },
        { text: item.distractors[1], isCorrect: false },
      ],
      rng
    );
    const correctLane = optionEntries.findIndex((e) => e.isCorrect) as SurferLane;
    const options: [string, string, string] = [
      optionEntries[0].text,
      optionEntries[1].text,
      optionEntries[2].text,
    ];

    gates.push({
      index: i,
      itemId: item.id,
      chapterId: item.chapterId,
      tier,
      z: gateZ,
      revealZ,
      segmentSpeed,
      holdTicks: Math.round(timerSec / SURFER_FIXED_STEP_S),
      prompt: item.prompt,
      promptAria: item.promptAria,
      options,
      correctLane,
      hint: item.hint,
      resolved: false,
    });

    // Przeszkody pojawiają się między bramkami (od odcinka po 1. bramce),
    // ściśle poza strefą wyboru kolejnej bramki (zawsze >= minReadSec * 0.88 przed bramką).
    if (i >= 1) {
      const first = prevGateZ + postPreviousBuffer;
      // Druga przeszkoda po ~2,2 s, jeśli nadal zostaje czysta strefa przed bramką.
      [first, first + Math.ceil(segmentSpeed * 2.2)].forEach((obstacleZ, n) => {
        if (gateZ - obstacleZ < obstacleBufferBeforeGate) return;
        // Na poziomie 1–2 blokujemy 1 tor, na poziomie 3 czasem 2 tory (nigdy wszystkie 3)
        const blockCount = tier === 3 && rng() < 0.45 ? 2 : 1;
        const allLanes: SurferLane[] = shuffledCopy([0, 1, 2] as const, rng);
        const blockedLanes = allLanes.slice(0, blockCount).sort() as SurferLane[];
        obstacles.push({
          id: `obs_${i}_${n}`,
          kind: OBSTACLE_KINDS[Math.floor(rng() * OBSTACLE_KINDS.length)],
          z: obstacleZ,
          lanes: blockedLanes,
          resolved: false,
        });
      });
    }

    cursorZ = gateZ;
  }

  return { gates, obstacles };
}

/** Tworzy świeży stan symulacji dla zadanego ziarna i konfiguracji. */
export function createSurferSimulation(
  seed: number,
  config: LumiMathSurferConfig = LUMI_MATH_SURFER_GAME.config,
  poolOverride?: readonly SurferPoolItem[]
): SurferSimulationState {
  const { gates, obstacles } = generateSurferCourse(seed, config, poolOverride);
  return {
    seed: (seed >>> 0) || 1,
    poolVersion: config.poolVersion,
    config,
    tick: 0,
    playerZ: 0,
    speed: config.baseSpeed,
    lane: 1,
    visualLane: 1,
    jumpHeight: 0,
    jumpVelocity: 0,
    jumpBufferTicks: 0,
    duckTicks: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: SURFER_START_LIVES,
    maxLives: SURFER_START_LIVES,
    correctCount: 0,
    wrongCount: 0,
    obstaclesCleared: 0,
    obstacleHits: 0,
    gates,
    obstacles,
    holdTicks: 0,
    heldGateIndex: -1,
    lastResolvedGateIndex: -1,
    finishedTick: null,
    finished: false,
  };
}

/** Zastosowuje pojedynczą akcję sterowania (lewo/prawo/tor/skok) do stanu. */
export function applySurferAction(
  state: SurferSimulationState,
  action: SurferActionKind
): void {
  if (state.finished) return;
  switch (action) {
    case 'left':
      if (state.lane > 0) state.lane = (state.lane - 1) as SurferLane;
      break;
    case 'right':
      if (state.lane < 2) state.lane = (state.lane + 1) as SurferLane;
      break;
    case 'lane0':
      state.lane = 0;
      break;
    case 'lane1':
      state.lane = 1;
      break;
    case 'lane2':
      state.lane = 2;
      break;
    case 'duck':
      if (state.holdTicks > 0) break;
      // W locie: szybkie opadnięcie i od razu schylenie.
      if (state.jumpHeight > 0) state.jumpVelocity = -2 * SURFER_JUMP_INITIAL_VY;
      state.jumpBufferTicks = 0;
      state.duckTicks = SURFER_DUCK_TICKS;
      break;
    case 'jump':
      // Podczas licznika „skok” znaczy: odpowiedź gotowa, biegnij dalej.
      if (state.holdTicks > 0) {
        state.holdTicks = 0;
        break;
      }
      state.duckTicks = 0;
      if (state.jumpHeight <= 0.001) {
        state.jumpVelocity = SURFER_JUMP_INITIAL_VY;
        state.jumpHeight = 0.002;
        state.jumpBufferTicks = 0;
      } else {
        state.jumpBufferTicks = SURFER_JUMP_BUFFER_TICKS;
      }
      break;
  }
}

/** Zwraca aktualnie aktywną bramkę do wyświetlenia w HUD (pierwszą nierozwiązaną w zasięgu). */
export function getActiveSurferGate(
  state: SurferSimulationState
): SurferGate | null {
  const gate = getNextUnresolvedGate(state);
  return gate && state.playerZ >= gate.revealZ ? gate : null;
}

/** Zwraca następną nierozwiązaną bramkę (nawet jeśli jeszcze przed `revealZ`). */
export function getNextUnresolvedGate(
  state: SurferSimulationState
): SurferGate | null {
  // Bramki rozstrzygają się po kolei, więc następna leży tuż za ostatnio rozwiązaną.
  return state.gates[state.lastResolvedGateIndex + 1] ?? null;
}

/**
 * Wykonuje jeden deterministyczny krok symulacji (`SURFER_FIXED_STEP_S = 1/60 s`).
 * Zwraca zdarzenia z tego kroku. Przekazany bufor jest czyszczony przed zapisem.
 */
export function stepSurferSimulation(
  state: SurferSimulationState,
  events: SurferSimEvent[] = []
): SurferSimEvent[] {
  events.length = 0;
  if (state.finished) return events;
  const dt = SURFER_FIXED_STEP_S;

  state.tick += 1;

  // Prędkość płynnie dąży do docelowej prędkości bieżącego odcinka
  const nextGate = getNextUnresolvedGate(state);
  const targetSpeed = nextGate ? nextGate.segmentSpeed : state.config.maxSpeed;
  if (
    nextGate &&
    state.heldGateIndex < nextGate.index &&
    state.playerZ >= nextGate.z - SURFER_HOLD_DISTANCE_M
  ) {
    state.heldGateIndex = nextGate.index;
    state.holdTicks = nextGate.holdTicks;
  }
  const goalSpeed = state.holdTicks > 0 ? SURFER_HOLD_SPEED : targetSpeed;
  if (state.holdTicks > 0) state.holdTicks -= 1;
  if (state.speed < goalSpeed) {
    state.speed = Math.min(goalSpeed, state.speed + SPEED_CHANGE_MS2 * dt);
  } else if (state.speed > goalSpeed) {
    state.speed = Math.max(goalSpeed, state.speed - SPEED_CHANGE_MS2 * dt);
  }

  // Przesunięcie do przodu
  state.playerZ += state.speed * dt;

  // Interpolacja wizualna pozycji toru (nie wpływa na deterministyczne kolizje)
  const laneDelta = state.lane - state.visualLane;
  if (Math.abs(laneDelta) < 0.01) {
    state.visualLane = state.lane;
  } else {
    state.visualLane += laneDelta * Math.min(1, 14 * dt);
  }

  // Fizyka skoku z buforowaniem wejścia
  if (state.jumpHeight > 0 || state.jumpVelocity > 0) {
    state.jumpHeight += state.jumpVelocity * dt;
    state.jumpVelocity -= SURFER_GRAVITY * dt;
    if (state.jumpHeight <= 0) {
      state.jumpHeight = 0;
      state.jumpVelocity = 0;
      if (state.jumpBufferTicks > 0) {
        state.jumpVelocity = SURFER_JUMP_INITIAL_VY;
        state.jumpHeight = 0.002;
        state.jumpBufferTicks = 0;
      }
    }
  }
  if (state.jumpBufferTicks > 0) {
    state.jumpBufferTicks -= 1;
  }

  // Rozstrzygnięcie przeszkód (jednorazowo — brak podwójnego zaliczenia)
  for (const obs of state.obstacles) {
    if (obs.resolved) continue;
    if (state.playerZ < obs.z) break; // przeszkody są posortowane po z
    obs.resolved = true;
    if (obs.lanes.includes(state.lane)) {
      const airborne = state.jumpHeight >= SURFER_OBSTACLE_CLEAR_HEIGHT;
      const cleared =
        (obs.kind === 'low' && airborne) ||
        (obs.kind === 'high' && state.duckTicks > 0 && !airborne);
      if (cleared) {
        obs.outcome = 'jumped';
        state.obstaclesCleared += 1;
        state.score += SURFER_OBSTACLE_JUMP_BONUS;
        events.push({
          type: 'obstacle_jump',
          obstacleId: obs.id,
          kind: obs.kind,
          bonus: SURFER_OBSTACLE_JUMP_BONUS,
        });
      } else {
        obs.outcome = 'hit';
        state.obstacleHits += 1;
        state.streak = 0;
        state.lives = Math.max(0, state.lives - 1);
        events.push({
          type: 'obstacle_hit',
          obstacleId: obs.id,
          hint: OBSTACLE_HINTS[obs.kind],
        });
      }
    } else {
      obs.outcome = 'dodged';
    }
  }

  if (state.duckTicks > 0) state.duckTicks -= 1;

  // Rozstrzygnięcie bramek E8 (jednorazowo — brak podwójnego zaliczenia)
  for (let g = state.lastResolvedGateIndex + 1; g < state.gates.length; g += 1) {
    const gate = state.gates[g];
    if (state.playerZ < gate.z) break;
    gate.resolved = true;
    state.lastResolvedGateIndex = gate.index;
    if (state.lane === gate.correctLane) {
      gate.outcome = 'hit';
      state.correctCount += 1;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      if (state.streak % 5 === 0 && state.lives < state.maxLives) {
        state.lives += 1;
      }
      const multiplier = getComboMultiplier(state.streak);
      const pointsGained = Math.round(SURFER_BASE_GATE_POINTS * multiplier);
      state.score += pointsGained;
      events.push({
        type: 'gate_hit',
        gateIndex: gate.index,
        pointsGained,
        streak: state.streak,
        multiplier,
      });
    } else {
      gate.outcome = 'miss';
      state.wrongCount += 1;
      state.streak = 0;
      state.lives = Math.max(0, state.lives - 1);
      events.push({
        type: 'gate_miss',
        gateIndex: gate.index,
        correctLane: gate.correctLane,
        correctAnswer: gate.options[gate.correctLane],
        hint: gate.hint,
      });
    }
  }

  // Zakończenie sesji po utracie tarcz biegu lub przejściu wszystkich bramek
  const allResolved =
    state.gates.length > 0 &&
    state.lastResolvedGateIndex >= state.gates.length - 1;
  if ((allResolved || state.lives <= 0) && state.finishedTick === null) {
    state.finishedTick =
      state.lives <= 0 ? state.tick + 18 : state.tick + SURFER_FINISH_TAIL_TICKS;
  }
  if (
    (state.finishedTick !== null && state.tick >= state.finishedTick) ||
    state.tick >= SURFER_MAX_TICKS
  ) {
    state.finished = true;
    events.push({ type: 'finished' });
  }

  return events;
}

const VALID_ACTIONS = new Set<SurferActionKind>([
  'left',
  'right',
  'lane0',
  'lane1',
  'lane2',
  'jump',
  'duck',
]);

/** Waliduje tablicę zapisanych akcji gracza (używane przez endpoint serwerowy). */
export function isValidSurferActionLog(
  raw: unknown
): raw is SurferRecordedAction[] {
  if (!Array.isArray(raw) || raw.length > SURFER_MAX_ACTIONS) return false;
  let lastTick = 0;
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return false;
    }
    const keys = Object.keys(entry);
    if (keys.length !== 2) return false;
    const { tick, action } = entry as Record<string, unknown>;
    if (
      typeof tick !== 'number' ||
      !Number.isSafeInteger(tick) ||
      tick < lastTick ||
      tick > SURFER_MAX_TICKS
    ) {
      return false;
    }
    if (typeof action !== 'string' || !VALID_ACTIONS.has(action as SurferActionKind)) {
      return false;
    }
    lastTick = tick;
  }
  return true;
}

/**
 * Odtwarza deterministycznie pełną sesję Lumi Math Surfer z ziarna, wersji puli
 * oraz zapisu akcji (tick → akcja). Zwraca wiarygodne statystyki rundy.
 */
export function replaySurferRun(params: {
  seed: number;
  poolVersion?: string;
  actions: readonly SurferRecordedAction[];
  config?: LumiMathSurferConfig;
  difficulty?: GameDifficulty;
}): SurferReplaySummary {
  const poolVersion = params.poolVersion ?? SURFER_POOL_VERSION;
  const config: LumiMathSurferConfig =
    params.config ??
    surferConfigForDifficulty(
      { ...LUMI_MATH_SURFER_GAME.config, poolVersion },
      params.difficulty ?? DEFAULT_GAME_DIFFICULTY
    );
  const state = createSurferSimulation(params.seed, config);

  let actionIdx = 0;
  while (!state.finished && state.tick < SURFER_MAX_TICKS) {
    while (
      actionIdx < params.actions.length &&
      params.actions[actionIdx].tick === state.tick
    ) {
      applySurferAction(state, params.actions[actionIdx].action);
      actionIdx += 1;
    }
    stepSurferSimulation(state);
  }

  const gatesResolvedCount = state.correctCount + state.wrongCount;
  const scorePercent =
    gatesResolvedCount === 0
      ? 0
      : Math.round((state.correctCount / gatesResolvedCount) * 100);

  return {
    seed: state.seed,
    poolVersion: state.poolVersion,
    score: state.score,
    bestStreak: state.bestStreak,
    scorePercent,
    correctCount: state.correctCount,
    wrongCount: state.wrongCount,
    // Bieg bez mety: „bramki” to liczba bramek, do których gracz dobiegł.
    gatesTotal: gatesResolvedCount,
    obstaclesCleared: state.obstaclesCleared,
    obstacleHits: state.obstacleHits,
    // Koniec = utrata tarcz, limit bramek albo limit czasu (SURFER_MAX_TICKS).
    finished: state.finished,
    ticksElapsed: state.tick,
  };
}
