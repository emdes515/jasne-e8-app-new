import type { GameTileContent, StepBuilderConfig } from '../../../types/games';
import { shuffled } from './gameEngineRandom';

export interface StepTile {
  id: string;
  content: GameTileContent;
}

/**
 * Pula kafelków do ułożenia: kroki + opcjonalne dystraktory, wymieszane.
 * Dystraktory trafiają na sloty ponad liczbę właściwych kroków — układanka
 * ma zawsze tyle slotów, ile wynosi `steps.length`.
 */
export function buildStepPool(
  steps: StepBuilderConfig['steps'],
  distractorSteps: StepBuilderConfig['distractorSteps'],
  rng: () => number = Math.random
): StepTile[] {
  return shuffled([...steps, ...(distractorSteps ?? [])], rng);
}

/** Wstawia kafelek na pierwszy wolny slot; duplikat lub pełna plansza zwraca stan bez zmian. */
export function placeStepInFirstFreeSlot(
  placed: Array<StepTile | null>,
  tile: StepTile
): Array<StepTile | null> {
  if (placed.some((slot) => slot?.id === tile.id)) return placed;
  const freeIndex = placed.findIndex((slot) => slot === null);
  if (freeIndex === -1) return placed;
  const next = [...placed];
  next[freeIndex] = tile;
  return next;
}

/** Sygnatura aktualnego ułożenia slotów (do wykrywania powtórnego sprawdzenia bez zmian). */
export function getStepPlacementSignature(placed: Array<StepTile | null>): string {
  return placed.map((slot) => slot?.id ?? '_').join('|');
}

/**
 * Zamienia miejscami slot `index` z sąsiadem w kierunku `delta` (-1 w górę,
 * +1 w dół). Wejście poza granicami zwraca stan bez zmian.
 */
export function movePlacedStep(
  placed: Array<StepTile | null>,
  index: number,
  delta: -1 | 1
): Array<StepTile | null> {
  const target = index + delta;
  if (index < 0 || index >= placed.length) return placed;
  if (target < 0 || target >= placed.length) return placed;
  const next = [...placed];
  const tmp = next[index];
  next[index] = next[target];
  next[target] = tmp;
  return next;
}

export interface StepOrderEvaluation {
  /** `slotCorrect[i]` — czy slot `i` ma właściwy krok (pusty slot = fałsz). */
  slotCorrect: boolean[];
  misplacedCount: number;
  allCorrect: boolean;
}

/** Ocena ułożonej kolejności względem właściwych kroków. */
export function evaluateStepOrder(
  placed: Array<StepTile | null>,
  steps: StepBuilderConfig['steps']
): StepOrderEvaluation {
  const slotCorrect = placed.map((slot, i) => slot?.id === steps[i]?.id);
  const misplacedCount = slotCorrect.filter((ok) => !ok).length;
  return {
    slotCorrect,
    misplacedCount,
    allCorrect: misplacedCount === 0 && placed.length === steps.length,
  };
}
