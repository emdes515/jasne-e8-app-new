// src/types/games.ts
// Kontrakt typów dla 6 silników gier matematycznych E8 i 20-gierkowego katalogu
// (SSOT: specs/002-math-games-cke-learning/ux-games-and-learning-plan.md §3).
// PR-01 dostarcza wyłącznie typy — silniki (PR-02/03) i katalog danych (PR-04)
// implementują ten kontrakt w kolejnych etapach.

import type { SubjectId } from './domain';

/** Identyfikator jednego z 6 wyspecjalizowanych, parametryzowanych silników. */
export type GameEngineType =
  | 'memory_match' // Gry #01–#04
  | 'speed_swipe' // Gry #05–#07
  | 'pair_connect' // Gry #08–#11
  | 'step_builder' // Gry #12–#14
  | 'scale_and_axis' // Gry #15–#17
  | 'quick_calculation_grid'; // Gry #18–#20

/**
 * Ustrukturyzowana treść kafelka gry — każdy silnik renderuje ją przez
 * wspólny `GameTileRenderer` (MathText dla `math`, mini-SVG dla `svg`).
 */
export interface GameTileContent {
  kind: 'math' | 'text' | 'svg';
  value: string;
  ariaLabel?: string;
}

/** Stan wspólnej powłoki sesji gry (`GameEngineHost`). */
export type GameSessionStage = 'intro' | 'playing' | 'round_feedback' | 'summary';

/** Filtr katalogu gier (działy + silnik) w `GamesHubView`. */
export interface GameTopicFilter {
  /** Puste = „Wszystkie działy”. */
  chapterIds?: string[];
  /** Puste = „Wszystkie silniki”. */
  engineType?: GameEngineType;
}

/** Wynik zakończonej rundy gry — bez utraty serc (błąd resetuje wyłącznie combo). */
export interface GameRoundResult {
  gameId: string;
  engineType: GameEngineType;
  chapterId?: string;
  /** 0–100, ułamek poprawnych ruchów. */
  scorePercent: number;
  correctMoves: number;
  wrongMoves: number;
  bestCombo: number;
  durationMs: number;
  completedAt: number;
  xpEarned: number;
  coinsEarned: number;
}

// ---------------------------------------------------------------------------
// Konfiguracje 6 silników (parametry z planu §3.2)
// ---------------------------------------------------------------------------

/** Silnik 1: Memory Match — siatka 3×4 (6 par) lub 4×4 (8 par). */
export interface MemoryMatchConfig {
  pairs: Array<{
    id: string;
    left: GameTileContent;
    right: GameTileContent;
    hint?: string;
  }>;
  gridPreset: '3x4' | '4x4';
  showTimer: boolean;
}

/** Silnik 2: Speed Swipe — karta pytania + 2 lub 3 duże przyciski decyzji. */
export interface SpeedSwipeConfig {
  cards: Array<{
    id: string;
    prompt: string;
    formula?: string;
    leftChoice: string;
    rightChoice: string;
    middleChoice?: string;
    correctSide: 'left' | 'right' | 'middle';
    trapNote: string;
  }>;
  /** Opcjonalny limit czasu rundy; brak = tryb „Bez presji czasu”. */
  secondsLimit?: number;
}

/** Silnik 3: Pair Connect — dwie kolumny, 100% tap + klawiatura, zero drag&drop. */
export interface PairConnectConfig {
  pairs: Array<{
    id: string;
    left: GameTileContent;
    right: GameTileContent;
    explanation: string;
  }>;
  checkMode: 'instant' | 'batch';
}

/** Silnik 4: Step Builder — ponumerowane sloty + wymieszane kafelki kroków. */
export interface StepBuilderConfig {
  prompt: string;
  steps: Array<{ id: string; content: GameTileContent }>;
  distractorSteps?: Array<{ id: string; content: GameTileContent }>;
}

/** Silnik 5: Interactive Scale & Axis — waga, oś liczbowa lub siatka XY. */
export interface ScaleAndAxisConfig {
  mode: 'balance' | 'number_line' | 'xy_grid';
  /** Krótkie polecenie widoczne w trakcie rundy (np. cel na osi lub punkty ABC). */
  prompt?: string;
  /** Punkty referencyjne nanoszone na siatkę XY (np. A, B, C prostokąta). */
  referencePoints?: Array<{ label: string; x: number; y: number }>;
  initialState: Record<string, unknown>;
  allowedOperations?: string[];
  bounds?: { min: number; max: number };
  /** Zwraca true, gdy aktualny stan spełnia cel zadania. */
  targetCheck: (state: Record<string, unknown>) => boolean;
  explanation: string;
}

/** Silnik 6: Quick Calculation Grid — plansza 3×4 / 3×3, wielokrotny wybór celów. */
export interface QuickCalculationGridConfig {
  instruction: string;
  targetCount: number;
  tiles: Array<{
    id: string;
    content: GameTileContent;
    isTarget: boolean;
    note?: string;
  }>;
  instantFeedback: boolean;
}

// ---------------------------------------------------------------------------
// Definicja gry w katalogu 20 gierek
// ---------------------------------------------------------------------------

interface GameDefinitionBase {
  /** Stabilny identyfikator, np. `game_memory_fractions`. */
  id: string;
  subjectId: SubjectId;
  name: string;
  /** Krótkie, 1-linijkowe wyjaśnienie mechaniki (bez tagów-zapychaczy). */
  shortDescription: string;
  /** Działy E8 (`math_ch01`..`math_ch07`); wielodziałowe gry mają 2 ID. */
  chapterIds: string[];
}

/** Dyskryminowany związek definicji gry z jej konfiguracją silnika. */
export type GameDefinition = GameDefinitionBase &
  (
    | { engineType: 'memory_match'; config: MemoryMatchConfig }
    | { engineType: 'speed_swipe'; config: SpeedSwipeConfig }
    | { engineType: 'pair_connect'; config: PairConnectConfig }
    | { engineType: 'step_builder'; config: StepBuilderConfig }
    | { engineType: 'scale_and_axis'; config: ScaleAndAxisConfig }
    | { engineType: 'quick_calculation_grid'; config: QuickCalculationGridConfig }
  );

/** Alias planistyczny — katalog obejmuje wyłącznie gry matematyczne. */
export type MathGameDefinition = GameDefinition;

/**
 * Lekka mikro-wersja gry wpleciona w lekcję (~30–45 s) — mostek
 * `lessonGameBridge` (PR-06A) wskazuje preset po dziale/lekcji.
 */
export interface LessonMiniGamePreset {
  gameId: string;
  chapterId: string;
  lessonId?: string;
  trigger: 'after_formulas' | 'after_trap' | 'after_task_2';
  durationHintSec: number;
}
