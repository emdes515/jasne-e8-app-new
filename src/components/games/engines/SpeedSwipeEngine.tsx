'use client';

// src/components/games/engines/SpeedSwipeEngine.tsx
// Silnik 2 (plan §3.2): jedna wyrazista karta pytania + 2 lub 3 duże przyciski
// decyzji (min-h 56px). Opcjonalny gest swipe lewo/prawo (próg 72px; swipe w
// górę dla opcji środkowej), klawisze strzałek, combo i natychmiastowe
// wyjaśnienie pułapki CKE po błędzie (1.4s). Bez presji czasu gdy brak limitu.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, Flame, XCircle } from 'lucide-react';
import type { SpeedSwipeConfig } from '../../../types/games';
import { getComboMultiplier } from '../../../lib/gamification';
import { soundEngine } from '../../../services/audio/soundEngine';
import type { GameEngineRoundController } from './gameEngineTypes';
import { GameTile } from './GameTile';
import { MathText } from '../../ui/MathText';
import { useHydrationSafeReducedMotion } from '../../../lib/useHydrationSafeReducedMotion';

// ---------------------------------------------------------------------------
// Czyste funkcje pomocnicze (testowalne bez Reacta)
// ---------------------------------------------------------------------------

export type SwipeSide = 'left' | 'right' | 'middle';

/** Czy wybrana strona jest poprawną odpowiedzią dla karty. */
export function evaluateSwipeChoice(
  card: SpeedSwipeConfig['cards'][number],
  side: SwipeSide
): boolean {
  return card.correctSide === side;
}

/** Etykietowane przyciski decyzji w kolejności: lewa, [środkowa], prawa. */
export function getSwipeChoices(
  card: SpeedSwipeConfig['cards'][number]
): Array<{ side: SwipeSide; label: string }> {
  const choices: Array<{ side: SwipeSide; label: string }> = [
    { side: 'left', label: card.leftChoice },
  ];
  if (card.middleChoice !== undefined) {
    choices.push({ side: 'middle', label: card.middleChoice });
  }
  choices.push({ side: 'right', label: card.rightChoice });
  return choices;
}

/** Decyzja z gestu: swipe w bok przy |dx| >= 72px, w górę dla opcji środkowej. */
export function swipeGestureToSide(
  dx: number,
  dy: number,
  thresholdPx = 72
): SwipeSide | null {
  if (Math.abs(dx) >= thresholdPx && Math.abs(dx) > Math.abs(dy)) {
    return dx < 0 ? 'left' : 'right';
  }
  if (dy <= -thresholdPx && Math.abs(dy) > Math.abs(dx)) {
    return 'middle';
  }
  return null;
}

/** Zapewnia poprawne znaczniki `$` dla formuł LaTeX przekazywanych do `MathText`. */
export function ensureMathDelimiters(raw: string, forceWrap = false): string {
  if (!raw || raw.includes('$')) return raw;
  if (forceWrap || /\\[a-zA-Z]+/.test(raw)) {
    return `$${raw}$`;
  }
  return raw;
}

// ---------------------------------------------------------------------------
// Komponent silnika
// ---------------------------------------------------------------------------

export interface SpeedSwipeMistake {
  prompt: string;
  chosenLabel: string;
  correctLabel: string;
  note: string;
}

export interface SpeedSwipeEngineProps {
  config: SpeedSwipeConfig;
  controller: GameEngineRoundController;
  roundKey?: number;
  onRecordMistake?: (mistake: SpeedSwipeMistake) => void;
}

const WRONG_FEEDBACK_MS = 1400;
const CORRECT_FEEDBACK_MS = 350;
/** Próg niskiego czasu rundy: poniżej niego (raz na rundę) gra dźwięk `timerWarning`. */
const TIMER_WARNING_SEC = 15;
const CARD_DEPARTURE = {
  left: { x: -110, y: 0, rotate: -9, opacity: 0 },
  right: { x: 110, y: 0, rotate: 9, opacity: 0 },
  middle: { x: 0, y: -80, rotate: 0, opacity: 0 },
};
const CARD_REST = { x: 0, y: 0, rotate: 0, opacity: 1 };

export function SpeedSwipeEngine({
  config,
  controller,
  roundKey = 0,
  onRecordMistake,
}: SpeedSwipeEngineProps) {
  const reducedMotion = useHydrationSafeReducedMotion();
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'answering' | 'correct' | 'wrong'>('answering');
  const [chosenSide, setChosenSide] = useState<SwipeSide | null>(null);
  const [streak, setStreak] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number | null>(
    config.secondsLimit ?? null
  );
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endAtRef = useRef<number | null>(null);
  const indexRef = useRef(0);
  const inputLockedRef = useRef(false);
  const finishedRef = useRef(false);
  const timerWarningPlayedRef = useRef(false);

  const card = config.cards[index];

  const advance = useCallback(
    (nextIndex: number) => {
      if (nextIndex >= config.cards.length) {
        if (!finishedRef.current) {
          finishedRef.current = true;
          inputLockedRef.current = true;
          controller.onProgress(config.cards.length, config.cards.length);
          controller.onFinish();
        }
        return;
      }
      indexRef.current = nextIndex;
      setIndex(nextIndex);
      setPhase('answering');
      setChosenSide(null);
      inputLockedRef.current = false;
    },
    [config.cards.length, controller]
  );

  const handleChoice = useCallback(
    (side: SwipeSide) => {
      if (
        !card ||
        phase !== 'answering' ||
        inputLockedRef.current ||
        finishedRef.current
      ) {
        return;
      }
      inputLockedRef.current = true;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      setChosenSide(side);
      const isCorrect = evaluateSwipeChoice(card, side);
      controller.onProgress(index + 1, config.cards.length);
      if (isCorrect) {
        controller.onMoveCorrect();
        setStreak((prev) => prev + 1);
        setPhase('correct');
        timerRef.current = setTimeout(
          () => advance(index + 1),
          reducedMotion ? 0 : CORRECT_FEEDBACK_MS
        );
      } else {
        const chosenLabel =
          side === 'left'
            ? card.leftChoice
            : side === 'right'
              ? card.rightChoice
              : (card.middleChoice ?? '');
        const correctLabel =
          card.correctSide === 'left'
            ? card.leftChoice
            : card.correctSide === 'right'
              ? card.rightChoice
              : (card.middleChoice ?? '');
        onRecordMistake?.({
          prompt: card.formula
            ? `${card.prompt} (${ensureMathDelimiters(card.formula, true)})`
            : card.prompt,
          chosenLabel: ensureMathDelimiters(chosenLabel),
          correctLabel: ensureMathDelimiters(correctLabel),
          note: ensureMathDelimiters(card.trapNote),
        });
        controller.onMoveWrong(card.trapNote);
        setStreak(0);
        setPhase('wrong');
        timerRef.current = setTimeout(
          () => advance(index + 1),
          WRONG_FEEDBACK_MS
        );
      }
    },
    [advance, card, config.cards.length, controller, index, onRecordMistake, phase, reducedMotion]
  );

  // Klawiatura: strzałki w bok, strzałka w górę dla opcji środkowej.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (phase !== 'answering' || inputLockedRef.current || finishedRef.current) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handleChoice('left');
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleChoice('right');
      } else if (event.key === 'ArrowUp' && card?.middleChoice !== undefined) {
        event.preventDefault();
        handleChoice('middle');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [card?.middleChoice, handleChoice, phase]);

  // Opcjonalny limit czasu rundy: stały timestamp końca (`endAtRef`), bez restartu na zmianę karty.
  useEffect(() => {
    if (config.secondsLimit === undefined) {
      endAtRef.current = null;
      return;
    }
    const endAt = Date.now() + config.secondsLimit * 1000;
    endAtRef.current = endAt;
    timerWarningPlayedRef.current = false;

    const interval = setInterval(() => {
      if (endAtRef.current === null || finishedRef.current) return;
      const msLeft = endAtRef.current - Date.now();
      const secLeft = Math.max(0, Math.ceil(msLeft / 1000));
      setRemainingSec(secLeft);
      if (
        !timerWarningPlayedRef.current &&
        secLeft <= TIMER_WARNING_SEC &&
        secLeft > 0
      ) {
        timerWarningPlayedRef.current = true;
        soundEngine.play('timerWarning');
      }
      if (msLeft <= 0) {
        clearInterval(interval);
        if (!finishedRef.current) {
          finishedRef.current = true;
          inputLockedRef.current = true;
          if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
          }
          controller.onProgress(indexRef.current, config.cards.length);
          controller.onFinish();
        }
      }
    }, 250);

    return () => clearInterval(interval);
  }, [config.cards.length, config.secondsLimit, controller, roundKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!card) return null;

  const choices = getSwipeChoices(card);
  const multiplier = getComboMultiplier(streak);
  const timeFraction = remainingSec === null
    ? 0
    : Math.max(0, Math.min(1, remainingSec / Math.max(1, config.secondsLimit ?? 0)));
  const urgent = remainingSec !== null && remainingSec < 15;

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-col">
      <div className="mb-3 flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold tabular-nums text-[var(--text-secondary)] sm:text-sm">
          Karta {index + 1}/{config.cards.length}
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums shadow-[0_2px_0_0_var(--border-3d-edge)] ${
              multiplier > 1
                ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Flame aria-hidden="true" className="size-3.5" />
            Seria {streak} <span>×{multiplier.toFixed(1)}</span>
          </span>
          {remainingSec !== null && (
            <span
              role="timer"
              aria-live="off"
              aria-label={`Pozostały czas: ${remainingSec} s`}
              className={`relative grid size-10 shrink-0 place-items-center text-[11px] font-extrabold tabular-nums sm:size-11 sm:text-xs ${
                urgent ? 'text-[var(--danger-text)]' : 'text-[var(--accent-text)]'
              }`}
            >
              <svg aria-hidden="true" className="absolute inset-0 size-full -rotate-90" viewBox="0 0 44 44" fill="none">
                <circle cx="22" cy="22" r="19" stroke="var(--border-subtle)" strokeWidth="2.5" />
                <circle
                  cx="22" cy="22" r="19" pathLength="100" strokeWidth="2.5" strokeDasharray="100 100"
                  stroke={urgent ? 'var(--danger)' : 'currentColor'}
                  strokeDashoffset={(1 - timeFraction) * 100}
                  className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-300"
                />
              </svg>
              <span aria-hidden="true">{remainingSec}s</span>
            </span>
          )}
        </div>
      </div>
      {/* Elastyczny środek: jedna czysta, centralna karta zadania, przyciski w strefie kciuka. */}
      <div className="flex min-h-0 flex-1 items-center justify-center py-2">
        <div
          className="relative w-full touch-none"
          onTouchStart={(event) => {
            const touch = event.touches.length === 1 ? event.touches[0] : null;
            touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
          }}
          onTouchCancel={() => { touchStartRef.current = null; }}
          onTouchEnd={(event) => {
            const start = touchStartRef.current;
            touchStartRef.current = null;
            if (
              !start ||
              phase !== 'answering' ||
              inputLockedRef.current ||
              finishedRef.current
            ) {
              return;
            }
            const touch = event.changedTouches[0];
            if (!touch) return;
            const side = swipeGestureToSide(
              touch.clientX - start.x,
              touch.clientY - start.y
            );
            if (side === 'middle' && card.middleChoice === undefined) return;
            if (side) handleChoice(side);
          }}
        >
          <motion.div
            key={`${index}:${card.id}`}
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={!reducedMotion && chosenSide ? CARD_DEPARTURE[chosenSide] : CARD_REST}
            transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.2, 0.75, 0.25, 1] }}
            className={`flex min-h-[164px] w-full max-w-full min-w-0 flex-col justify-center rounded-2xl border bg-[var(--bg-surface)] px-4 py-6 text-center transition-[box-shadow,border-color,background-color] duration-200 sm:min-h-[196px] sm:px-7 sm:py-8 ${
              phase === 'correct'
                ? 'border-[var(--success)] bg-[var(--success)]/6 shadow-[0_3px_0_0_var(--success-edge),0_12px_28px_-14px_rgba(16,185,129,0.24)]'
                : phase === 'wrong'
                  ? 'border-[var(--danger)] bg-[var(--danger)]/6 shadow-[0_3px_0_0_var(--danger-edge),0_12px_28px_-14px_rgba(244,63,94,0.22)]'
                  : 'border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge),0_12px_28px_-14px_rgba(8,12,22,0.26)]'
            }`}
          >
            <p className="text-base font-bold leading-relaxed text-[var(--text-primary)] sm:text-lg">
              <MathText text={card.prompt} />
            </p>
            {card.formula && (
              <div className="mt-4 overflow-x-auto no-scrollbar font-display text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                <GameTile
                  content={{
                    kind: 'math',
                    value: ensureMathDelimiters(card.formula, true),
                  }}
                  className="m-auto block max-w-full overflow-x-auto no-scrollbar"
                />
              </div>
            )}
          </motion.div>
        </div>
      </div>
      <div
        className={`mt-4 grid shrink-0 gap-2 pb-1 sm:gap-2.5 ${
          choices.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {choices.map((choice) => {
          const isChosen = chosenSide === choice.side;
          const isCorrectChoice = phase !== 'answering' && card.correctSide === choice.side;
          const isWrongChoice = phase === 'wrong' && isChosen;
          const DirIcon =
            choice.side === 'left'
              ? ArrowLeft
              : choice.side === 'right'
                ? ArrowRight
                : ArrowUp;
          return (
            <button
              key={choice.side}
              type="button"
              disabled={phase !== 'answering'}
              onClick={() => handleChoice(choice.side)}
              aria-label={`Decyzja ${choice.side === 'left' ? 'w lewo' : choice.side === 'right' ? 'w prawo' : 'środek'}: ${choice.label}`}
              className={`flex min-h-[56px] min-w-0 cursor-pointer touch-manipulation select-none flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 font-display text-xs font-extrabold [-webkit-tap-highlight-color:transparent] min-[390px]:text-sm sm:px-3 sm:py-2.5 sm:text-base ${
                reducedMotion ? 'transition-none' : 'transition-[transform,opacity,box-shadow,border-color,background-color] duration-100'
              } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
                isCorrectChoice
                  ? 'border-[var(--success)] bg-[var(--success)]/12 text-[var(--success-text)] shadow-[0_2px_0_0_var(--success-edge)]'
                  : isWrongChoice
                    ? 'border-[var(--danger)] bg-[var(--danger)]/12 text-[var(--danger-text)] shadow-[0_2px_0_0_var(--danger-edge)]'
                    : phase === 'answering'
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge),0_6px_14px_-10px_rgba(8,12,22,0.2)] hover:border-[var(--accent-primary)]/80 hover:bg-[var(--bg-surface)] motion-safe:active:translate-y-[1px] motion-safe:active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] opacity-50'
              }`}
            >
              <DirIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <span className="flex w-full min-w-0 items-center overflow-x-auto overflow-y-hidden no-scrollbar">
                <GameTile
                  content={{
                    kind: 'math',
                    value: ensureMathDelimiters(choice.label),
                  }}
                  className="m-auto block max-w-full overflow-x-auto no-scrollbar whitespace-normal break-words text-center leading-tight"
                />
              </span>
            </button>
          );
        })}
      </div>
      <div
        role="status"
        className={`mt-3 flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm ${
          phase === 'wrong'
            ? 'border-[var(--danger)]/50 bg-[var(--danger)]/10 font-semibold text-[var(--danger-text)]'
            : phase === 'correct'
              ? 'border-[var(--success)]/50 bg-[var(--success)]/10 font-bold text-[var(--success-text)]'
              : 'border-transparent'
        }`}
      >
        {phase === 'correct' ? (
          <>
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
            <span>Trafienie!</span>
          </>
        ) : phase === 'wrong' ? (
          <>
            <XCircle aria-hidden="true" className="size-4 shrink-0" />
            <span><strong>Wyjaśnienie:</strong> <MathText text={card.trapNote} /></span>
          </>
        ) : null}
      </div>
      <p className="mt-1 shrink-0 text-center text-xs text-[var(--text-secondary)]">
        Przesuń kartę lub użyj strzałek ← / →{choices.length === 3 ? ' / ↑' : ''}.
      </p>
    </div>
  );
}
