'use client';

// src/components/games/engines/StepBuilderEngine.tsx
// Silnik 4 (plan §3.2, gry #12-#14): układanie kolejności działań, kroków
// dowodu i rozkładu na czynniki. Dwie strefy w pionie: u góry ponumerowane
// sloty `Krok 1..N`, na dole wymieszane kafelki. Kliknięcie kafelka przenosi
// go na pierwszy wolny slot; kliknięcie w slocie zwraca go do puli; strzałki
// zmieniają kolejność. `Sprawdź kolejność` podświetla błędne miejsca na
// `--danger` bez kasowania całej układanki. Zero gestów przeciągania:
// pełna obsługa klawiatury (Enter/Space + strzałki w slocie).

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react';
import type {
  GameRoundResult,
  StepBuilderConfig,
} from '../../../types/games';
import { MathText } from '../../ui/MathText';
import { TactileButton } from '../../ui/TactileButton';

import { TileContentView } from './StepTileContent';
import { mulberry32 } from './gameEngineRandom';
import type { GameEngineRoundController as EngineController } from './gameEngineTypes';
import {
  buildStepPool,
  evaluateStepOrder,
  getStepPlacementSignature,
  movePlacedStep,
  placeStepInFirstFreeSlot,
  type StepTile,
} from './stepBuilderLogic';

export type { GameEngineRoundController as EngineController } from './gameEngineTypes';
export { shuffled } from './gameEngineRandom';
export { TileContentView, parseSafeSvgMarkup } from './StepTileContent';
export {
  buildStepPool,
  evaluateStepOrder,
  getStepPlacementSignature,
  movePlacedStep,
  placeStepInFirstFreeSlot,
  type StepOrderEvaluation,
  type StepTile,
} from './stepBuilderLogic';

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
  /** Kontroler powłoki sesji (`GameEngineHost`). */
  controller?: EngineController;
  /** Wywoływane raz, gdy cała kolejność jest poprawna (fallback bez hosta). */
  onComplete?: (result: StepBuilderRoundResult) => void;
  /** Zmiana klucza remontuje silnik („Zagraj ponownie”). */
  roundKey?: number;
}

export function StepBuilderEngine(props: StepBuilderEngineProps) {
  // Remont silnika przy nowej rundzie daje czysty reset całego stanu.
  // Ziarno tasowania wyprowadzone z klucza rundy (czysto, podczas renderu).
  const { roundKey = 0, ...innerProps } = props;
  const poolSeed = roundKey * 2654435761 + 17;
  return <StepBuilderInner key={roundKey} poolSeed={poolSeed} {...innerProps} />;
}

function formatMisplacedStepsMessage(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (count === 1) return '1 krok na złym miejscu. Popraw zaznaczony slot.';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} kroki na złych miejscach. Popraw zaznaczone sloty.`;
  }
  return `${count} kroków na złych miejscach. Popraw zaznaczone sloty.`;
}

const moveButtonClass =
  'flex size-11 font-bold cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40 touch-manipulation shadow-[0_2px_0_0_var(--border-3d-edge)] transition-transform duration-100 enabled:active:shadow-[0_1px_0_0_var(--border-3d-edge)] motion-safe:enabled:active:translate-y-[1px] motion-reduce:transition-none';

function StepBuilderInner({
  config,
  controller,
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
  const lastCheckedWrongSigRef = useRef<string | null>(null);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  const placedIds = new Set(
    placed.filter((slot): slot is StepTile => slot !== null).map((slot) => slot.id)
  );
  const remaining = pool.filter((tile) => !placedIds.has(tile.id));
  const filledCount = placed.filter(Boolean).length;
  const canCheck = filledCount === slotCount && !finished;

  useEffect(() => {
    controller?.onProgress(filledCount, slotCount);
  }, [controller, filledCount, slotCount]);

  const handleTileClick = useCallback(
    (tile: StepTile) => {
      if (finished) return;
      lastCheckedWrongSigRef.current = null;
      setWrongSlots(new Set());
      setFeedback('');
      setPlaced((prev) => placeStepInFirstFreeSlot(prev, tile));
    },
    [finished]
  );

  const handleSlotReturn = useCallback(
    (index: number) => {
      if (finished) return;
      lastCheckedWrongSigRef.current = null;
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
      lastCheckedWrongSigRef.current = null;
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
      if (!completedRef.current) {
        completedRef.current = true;
        controller?.onProgress(slotCount, slotCount);
        controller?.onMoveCorrect();
        controller?.onFinish();
        onComplete?.({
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

    const signature = getStepPlacementSignature(placed);
    if (signature === lastCheckedWrongSigRef.current) {
      return;
    }
    lastCheckedWrongSigRef.current = signature;

    const nextWrong = new Set<number>();
    evaluation.slotCorrect.forEach((ok, i) => {
      if (!ok) nextWrong.add(i);
    });
    const message = formatMisplacedStepsMessage(evaluation.misplacedCount);
    setWrongSlots(nextWrong);
    setWrongMoves((prev) => prev + evaluation.misplacedCount);
    setFeedback(message);
    // Host liczy jeden błąd na każde wywołanie: raportuj każdą złą pozycję, jak `wrongMoves` wyżej.
    for (let i = 0; i < evaluation.misplacedCount; i += 1) {
      controller?.onMoveWrong(message, i > 0 ? { skipHaptic: true } : undefined);
    }
  }, [placed, config.steps, wrongMoves, slotCount, controller, onComplete]);

  return (
    <section
      aria-label="Układanka kolejności kroków"
      className="flex w-full min-w-0 flex-col [overflow-wrap:anywhere] gap-4"
    >
      <MathText
        text={config.prompt}
        className="text-sm font-semibold text-[var(--text-primary)] sm:text-base"
      />

      {/* Sloty wyniku */}
      <ol className="flex w-full min-w-0 flex-col gap-3" aria-label="Sloty kroków">
        {placed.map((slot, i) => {
          const isWrong = wrongSlots.has(i);
          return (
            <li key={`slot-${i}`} className="min-w-0">
              <div
                className={`flex w-full min-w-0 items-stretch gap-1 rounded-2xl border p-1.5 sm:gap-2 sm:p-2 transition-colors motion-reduce:transition-none ${
                  finished
                    ? 'shadow-[0_2px_0_0_var(--success-edge)] border-[var(--success)] bg-[var(--success)]/12'
                    : isWrong
                      ? 'shadow-[0_2px_0_0_var(--danger-edge)] border-[var(--danger)] bg-[var(--danger)]/10'
                      : slot
                        ? 'shadow-[0_2px_0_0_var(--accent-primary-edge)] border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                        : 'shadow-[inset_0_2px_0_var(--border-3d-edge)] border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex w-11 shrink-0 flex-col sm:w-16 sm:flex-row items-center justify-center gap-1 rounded-lg px-1 text-xs font-extrabold ${
                    finished
                      ? 'bg-[var(--success)] text-[var(--on-success)]'
                      : isWrong
                        ? 'bg-[var(--danger)] text-[var(--on-danger)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {finished ? (
                    <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" />
                  ) : isWrong ? (
                    <X className="h-3.5 w-3.5 shrink-0 stroke-[3]" />
                  ) : null}
                  <span className="text-center">Krok {i + 1}</span>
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
                  className={`flex min-h-11 min-w-0 flex-1 touch-manipulation cursor-pointer items-center whitespace-normal break-words rounded-lg px-1 text-left sm:px-2 text-sm sm:text-base ${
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
                  {slot ? <TileContentView content={slot.content} className="min-w-0 max-w-full overflow-x-auto" /> : <span className="text-xs text-[var(--text-secondary)]">Pusty slot</span>}
                </button>
                {slot ? (
                  <span className="flex shrink-0 flex-col gap-2 pb-0.5">
                    <button
                      type="button"
                      onClick={() => handleMove(i, -1)}
                      disabled={i === 0 || finished}
                      aria-label={`Przenieś krok ${i + 1} wyżej`}
                      className={moveButtonClass}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(i, 1)}
                      disabled={i === slotCount - 1 || finished}
                      aria-label={`Przenieś krok ${i + 1} niżej`}
                      className={moveButtonClass}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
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
        <div className="flex w-full min-w-0 flex-wrap gap-3">
          {remaining.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => handleTileClick(tile)}
              disabled={finished}
              className="touch-manipulation shadow-[0_2px_0_0_var(--border-3d-edge)] transition-transform duration-100 enabled:active:shadow-[0_1px_0_0_var(--border-3d-edge)] motion-safe:enabled:active:translate-y-[1px] motion-reduce:transition-none min-h-[44px] min-w-[44px] max-w-full font-semibold cursor-pointer whitespace-normal break-words rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed sm:text-base"
            >
              <TileContentView content={tile.content} className="inline-block max-w-full overflow-x-auto align-middle" />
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
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        <TactileButton
          size="md" className="w-full min-w-0 touch-manipulation sm:w-auto"
          onClick={handleCheck}
          disabled={!canCheck}
        >
          Sprawdź kolejność
        </TactileButton>
        <p aria-live="polite" role="status" className="min-w-0 flex-1 text-sm font-semibold text-[var(--text-primary)]">
          {finished
            ? 'Kolejność poprawna!'
            : feedback || `Ułożono ${filledCount} z ${slotCount}.`}
        </p>
      </div>
    </section>
  );
}
