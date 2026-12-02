'use client';

// src/components/games/engines/StepBuilderEngine.tsx
// Silnik 4 (plan §3.2, gry #12–#14): układanie kolejności działań, kroków
// dowodu i rozkładu na czynniki. Dwie strefy w pionie: u góry ponumerowane
// sloty `Krok 1..N`, na dole wymieszane kafelki. Kliknięcie kafelka przenosi
// go na pierwszy wolny slot; kliknięcie w slocie zwraca go do puli; `↑ / ↓`
// zmieniają kolejność. `Sprawdź kolejność` podświetla błędne miejsca na
// `--danger` bez kasowania całej układanki. Zero gestów przeciągania —
// pełna obsługa klawiatury (Enter/Space + strzałki w slocie).

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  GameRoundResult,
  GameTileContent,
  StepBuilderConfig,
} from '../../../types/games';
import { MathText } from '../../ui/MathText';

// ---------------------------------------------------------------------------
// Czyste funkcje pomocnicze (testowalne bez Reacta)
// ---------------------------------------------------------------------------

export interface StepTile {
  id: string;
  content: GameTileContent;
}

/** Tasowanie bez mutacji wejścia (Fisher–Yates na kopii). */
export function shuffled<T>(items: readonly T[], rng: () => number = Math.random): T[] {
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

/** Wstawia kafelek na pierwszy wolny slot; pełna plansza zwraca stan bez zmian. */
export function placeStepInFirstFreeSlot(
  placed: Array<StepTile | null>,
  tile: StepTile
): Array<StepTile | null> {
  const freeIndex = placed.findIndex((slot) => slot === null);
  if (freeIndex === -1) return placed;
  const next = [...placed];
  next[freeIndex] = tile;
  return next;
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

/** Wynik rundy przekazywany do hosta (host ubogaca go o gameId/XP). */
export type StepBuilderRoundResult = Pick<
  GameRoundResult,
  'scorePercent' | 'correctMoves' | 'wrongMoves' | 'bestCombo' | 'durationMs' | 'completedAt'
>;

// ---------------------------------------------------------------------------
// Komponent silnika
// ---------------------------------------------------------------------------

export interface StepBuilderEngineProps {
  config: StepBuilderConfig;
  /** Wywoływane raz, gdy cała kolejność jest poprawna. */
  onComplete?: (result: StepBuilderRoundResult) => void;
  /** Zmiana klucza remontuje silnik („Zagraj ponownie”). */
  roundKey?: number;
}

export function StepBuilderEngine(props: StepBuilderEngineProps) {
  // Remont silnika przy nowej rundzie — czysty reset całego stanu.
  // Ziarno tasowania wyprowadzone z klucza rundy (czysto, podczas renderu).
  const { roundKey = 0, ...innerProps } = props;
  const poolSeed = roundKey * 2654435761 + 17;
  return <StepBuilderInner key={roundKey} poolSeed={poolSeed} {...innerProps} />;
}

function StepBuilderInner({
  config,
  onComplete,
  poolSeed,
}: StepBuilderEngineProps & { poolSeed: number }) {
  const slotCount = config.steps.length;

  const pool = useMemo(
    () => buildStepPool(config.steps, config.distractorSteps, mulberry32(poolSeed)),
    [config.steps, config.distractorSteps, poolSeed]
  );

  const [placed, setPlaced] = useState<Array<StepTile | null>>(() =>
    Array.from({ length: slotCount }, () => null)
  );
  const [wrongSlots, setWrongSlots] = useState<Set<number>>(new Set());
  const [wrongMoves, setWrongMoves] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [finished, setFinished] = useState(false);
  const startedAtRef = useRef(0);
  const completedRef = useRef(false);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  const placedIds = new Set(
    placed.filter((slot): slot is StepTile => slot !== null).map((slot) => slot.id)
  );
  const remaining = pool.filter((tile) => !placedIds.has(tile.id));
  const filledCount = placed.filter(Boolean).length;
  const canCheck = filledCount === slotCount && !finished;

  const handleTileClick = useCallback(
    (tile: StepTile) => {
      if (finished) return;
      setWrongSlots(new Set());
      setFeedback('');
      setPlaced((prev) => placeStepInFirstFreeSlot(prev, tile));
    },
    [finished]
  );

  const handleSlotReturn = useCallback(
    (index: number) => {
      if (finished) return;
      setWrongSlots(new Set());
      setFeedback('');
      setPlaced((prev) => {
        if (!prev[index]) return prev;
        const next = [...prev];
        next[index] = null;
        return next;
      });
    },
    [finished]
  );

  const handleMove = useCallback(
    (index: number, delta: -1 | 1) => {
      if (finished) return;
      setWrongSlots(new Set());
      setFeedback('');
      setPlaced((prev) => movePlacedStep(prev, index, delta));
    },
    [finished]
  );

  const handleCheck = useCallback(() => {
    const evaluation = evaluateStepOrder(placed, config.steps);
    if (evaluation.allCorrect) {
      const correctMoves = config.steps.length;
      const scorePercent =
        correctMoves + wrongMoves === 0
          ? 100
          : Math.round((correctMoves / (correctMoves + wrongMoves)) * 100);
      setFeedback('Kolejność poprawna!');
      setFinished(true);
      if (onComplete && !completedRef.current) {
        completedRef.current = true;
        onComplete({
          scorePercent,
          correctMoves,
          wrongMoves,
          bestCombo: wrongMoves === 0 ? correctMoves : 1,
          durationMs: Date.now() - startedAtRef.current,
          completedAt: Date.now(),
        });
      }
      return;
    }
    const nextWrong = new Set<number>();
    evaluation.slotCorrect.forEach((ok, i) => {
      if (!ok) nextWrong.add(i);
    });
    setWrongSlots(nextWrong);
    setWrongMoves((prev) => prev + evaluation.misplacedCount);
    setFeedback(
      `${evaluation.misplacedCount} ${evaluation.misplacedCount === 1 ? 'krok na złym miejscu' : 'kroki na złych miejscach'} — popraw zaznaczone sloty.`
    );
  }, [placed, config.steps, wrongMoves, onComplete]);

  return (
    <section
      aria-label="Układanka kolejności kroków"
      className="flex w-full min-w-0 flex-col gap-4"
    >
      <MathText
        text={config.prompt}
        className="text-sm font-semibold text-[var(--text-primary)] sm:text-base"
      />

      {/* Sloty wyniku */}
      <ol className="flex w-full min-w-0 flex-col gap-2" aria-label="Sloty kroków">
        {placed.map((slot, i) => {
          const isWrong = wrongSlots.has(i);
          return (
            <li key={`slot-${i}`} className="min-w-0">
              <div
                className={`flex w-full min-w-0 items-stretch gap-2 rounded-xl border-2 p-2 transition-colors motion-reduce:transition-none ${
                  isWrong
                    ? 'border-[var(--danger)] bg-[var(--danger)]/10'
                    : slot
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                      : 'border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex w-14 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--text-secondary)]"
                >
                  Krok {i + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleSlotReturn(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      handleMove(i, -1);
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      handleMove(i, 1);
                    }
                  }}
                  disabled={!slot || finished}
                  className={`flex min-w-0 flex-1 cursor-pointer items-center rounded-lg px-2 text-left text-sm sm:text-base ${
                    slot
                      ? 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]'
                      : 'cursor-default text-[var(--text-secondary)]'
                  }`}
                  aria-label={
                    slot
                      ? `Krok ${i + 1}: usuń kafelek do puli`
                      : `Krok ${i + 1}: pusty slot`
                  }
                >
                  {slot ? <MathText text={slot.content.value} /> : <span>—</span>}
                </button>
                {slot ? (
                  <span className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => handleMove(i, -1)}
                      disabled={i === 0 || finished}
                      aria-label={`Przenieś krok ${i + 1} wyżej`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(i, 1)}
                      disabled={i === slotCount - 1 || finished}
                      aria-label={`Przenieś krok ${i + 1} niżej`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ↓
                    </button>
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      {/* Pula wymieszanych kafelków */}
      <div>
        <p className="mb-2 text-xs font-bold text-[var(--text-secondary)]">
          Kafelki do ułożenia ({remaining.length})
        </p>
        <div className="flex w-full min-w-0 flex-wrap gap-2">
          {remaining.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => handleTileClick(tile)}
              disabled={finished}
              className="min-h-11 min-w-11 max-w-full cursor-pointer rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed sm:text-base"
            >
              <MathText text={tile.content.value} />
            </button>
          ))}
          {remaining.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Wszystkie kafelki rozłożone.
            </p>
          ) : null}
        </div>
      </div>

      {/* Sterowanie i feedback */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleCheck}
          disabled={!canCheck}
          className="min-h-11 cursor-pointer rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-extrabold text-[var(--on-accent)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40 sm:text-base"
        >
          Sprawdź kolejność
        </button>
        <p aria-live="polite" role="status" className="min-w-0 flex-1 text-sm font-semibold text-[var(--text-primary)]">
          {finished
            ? 'Kolejność poprawna!'
            : feedback || `Ułożono ${filledCount} z ${slotCount}.`}
        </p>
      </div>
    </section>
  );
}

/** Deterministyczny PRNG (mulberry32) — te same ziarno, ten sam układ kafelków. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
