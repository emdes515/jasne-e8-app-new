// src/types/games.ts
// Kontrakt typów dla 6 silników gier matematycznych E8 i 20-gierkowego katalogu
// (SSOT: specs/002-math-games-cke-learning/ux-games-and-learning-plan.md §3).
// PR-01 dostarcza wyłącznie typy — silniki (PR-02/03) i katalog danych (PR-04)
// implementują ten kontrakt w kolejnych etapach.

import type { SubjectId } from './domain';

export const ALL_MATH_CHAPTER_IDS = [
  'math_ch01',
  'math_ch02',
  'math_ch03',
  'math_ch04',
  'math_ch05',
  'math_ch06',
  'math_ch07',
] as const;

export type MathChapterId = (typeof ALL_MATH_CHAPTER_IDS)[number];

/** Poziom trudności gry (parametry: `src/data/games/difficulty.ts`). */
export type GameDifficulty = 'easy' | 'medium' | 'hard';

export type FlagshipGameId =
  | 'game_lumi_math_surfer'
  | 'game_memory_e8'
  | 'game_blitz_e8';

/** Identyfikator jednego z 7 silników (flagowy Lumi Math Surfer + 6 mini-silników). */
export type GameEngineType =
  | 'lumi_math_surfer' // Gra flagowa (21. pozycja w katalogu)
  | 'memory_match' // Gry #01–#04
  | 'speed_swipe' // Gry #05–#07
  | 'pair_connect' // Gry #08–#11
  | 'step_builder' // Gry #12–#14
  | 'scale_and_axis' // Gry #15–#17
  | 'quick_calculation_grid' // Gry #18–#20
  | 'error_hunt'; // Dyktando błędów (język polski)

/** Kontrakt wejścia do widoku gier dla PR-09 (Start, Nauka, Powtórki). */
export interface GamesHubLaunchIntent {
  mode?: 'catalog' | 'game' | 'quickRound';
  gameId?: string;
  chapterId?: string;
}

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
  /** Dodatkowe pola dla Lumi Math Surfer (punkty i najdłuższa seria bramek). */
  surferScore?: number;
  surferBestStreak?: number;
  surferGatesCleared?: number;
  /** Bramki, do których gracz dobiegł (bieg nie ma mety). */
  surferGatesTotal?: number;
  surferMode?: 'verified' | 'practice';
  /** Poziom trudności rundy (brak = średni). */
  difficulty?: GameDifficulty;
}

/** Konfiguracja flagowego 3-torowego runnera matematycznego E8 (Lumi Math Surfer). */
export interface LumiMathSurferConfig {
  poolVersion: string;
  /** Twardy limit bramek biegu bez końca (zwykle kończy go wcześniej utrata 3 tarcz). */
  totalGates: number;
  laneCount: 3;
  baseSpeed: number;
  maxSpeed: number;
  minReadTimeMs: number;
  /** Poziom trudności; zmienia też rozkład poziomów pytań i nagrodę (replay na serwerze). */
  difficulty?: GameDifficulty;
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
    /** Pary o tym samym kluczu mają karty pasujące do siebie nawzajem — nie trafiają do jednej rundy. */
    conflictKey?: string;
  }>;
  gridPreset: '2x4' | '3x4' | '4x4';
  showTimer: boolean;
  /** Czas (ms) pokazania źle dobranych kart przed zakryciem; domyślnie 750. */
  mismatchDelayMs?: number;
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
  /** Polecenie nad kolumnami, np. „Połącz autora z lekturą”. */
  prompt?: string;
  /** Zmyłki: kafelki, które do niczego nie pasują (nie wchodzą do `pairs`). */
  decoys?: Array<{ id: string; side: 'left' | 'right'; content: GameTileContent }>;
}

/** Silnik 4: Step Builder — ponumerowane sloty + wymieszane kafelki kroków. */
export interface StepBuilderConfig {
  prompt: string;
  steps: Array<{ id: string; content: GameTileContent; /** Rok/epoka pokazywane na osi po rozwiązaniu. */ year?: string }>;
  /** Tryb osi czasu: pionowa oś z orientacyjnymi latami (od najstarszych do najnowszych). */
  axis?: { ticks: string[] };
  distractorSteps?: Array<{ id: string; content: GameTileContent }>;
  /** Opcjonalne podsumowanie poprawnej kolejności (np. lata) pokazywane po rundzie. */
  explanation?: string;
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

/** Silnik 7: Error Hunt — tekst z błędami ortograficznymi; uczeń klika błędne wyrazy. */
export interface ErrorHuntConfig {
  /**
   * `spelling` (domyślnie): uczeń dotyka błędnie napisanego wyrazu.
   * `punctuation`: uczeń dotyka wyrazu, PO którym brakuje znaku interpunkcyjnego albo stoi on niepotrzebnie.
   */
  mode?: 'spelling' | 'punctuation';
  /** Język tekstów (atrybut `lang` czytnika ekranu); domyślnie polski. */
  lang?: 'pl' | 'en';
  texts: Array<{
    id: string;
    /** Tekst pocięty na wyrazy; `error` mają tylko wyrazy napisane błędnie. */
    tokens: Array<{
      id: string;
      /** Wyraz tak, jak widzi go uczeń (z błędem, ze znakami interpunkcyjnymi). */
      text: string;
      error?: { correct: string; rule: string };
    }>;
  }>;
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
  /** Oznaczenie gry flagowej wyróżnianej w Hero katalogu (Lumi Math Surfer). */
  featured?: boolean;
}

/** Dyskryminowany związek definicji gry z jej konfiguracją silnika. */
export type GameDefinition = GameDefinitionBase &
  (
    | { engineType: 'lumi_math_surfer'; config: LumiMathSurferConfig }
    | { engineType: 'memory_match'; config: MemoryMatchConfig }
    | { engineType: 'speed_swipe'; config: SpeedSwipeConfig }
    | { engineType: 'pair_connect'; config: PairConnectConfig }
    | { engineType: 'step_builder'; config: StepBuilderConfig }
    | { engineType: 'scale_and_axis'; config: ScaleAndAxisConfig }
    | { engineType: 'quick_calculation_grid'; config: QuickCalculationGridConfig }
    | { engineType: 'error_hunt'; config: ErrorHuntConfig }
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
