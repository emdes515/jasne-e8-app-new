'use client';

// src/components/games/engines/MemoryMatchEngine.tsx
// Silnik 1 (plan §3.2): memory 3x4 (6 par) lub 4x4 (8 par). Rewers z subtelnym
// wzorem, awers w wysokim kontraście, dopasowana para podświetlona na
// --success i zablokowana, pudło odwraca się po 750 ms. Reduced motion:
// zamiast obrotu rotateY łagodne przejście krycia. Pełna obsługa klawiatury.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import type { GameTileContent, MemoryMatchConfig } from '../../../types/games';
import type { GameEngineRoundController } from './gameEngineTypes';
import { GameTile, getTileAriaText } from './GameTile';
import { mulberry32, shuffled } from './gameEngineRandom';
import { useHydrationSafeReducedMotion } from '../../../lib/useHydrationSafeReducedMotion';
import { MathText } from '../../ui/MathText';

// ---------------------------------------------------------------------------
// Czyste funkcje pomocnicze (testowalne bez Reacta)
// ---------------------------------------------------------------------------

export const MEMORY_GRID_PRESETS = {
  '2x4': { cols: 4, pairs: 4 },
  '3x4': { cols: 3, pairs: 6 },
  '4x4': { cols: 4, pairs: 8 },
} as const;

export interface MemoryCard {
  /** Unikalny, stabilny klucz karty (para + strona). */
  key: string;
  pairId: string;
  side: 'left' | 'right';
  content: GameTileContent;
}

export type MemoryFlipOutcome = 'pending' | 'match' | 'mismatch';

/** Buduje talię memory: dokładnie 2 karty na parę, bez duplikatów, tasowane bez mutacji. */
export function buildMemoryDeck(
  pairs: MemoryMatchConfig['pairs'],
  gridPreset: MemoryMatchConfig['gridPreset'],
  rng: () => number = Math.random
): MemoryCard[] {
  const expected = MEMORY_GRID_PRESETS[gridPreset].pairs;
  const selected = pairs.slice(0, expected);
  const cards: MemoryCard[] = [];
  for (const pair of selected) {
    cards.push({ key: `${pair.id}:left`, pairId: pair.id, side: 'left', content: pair.left });
    cards.push({ key: `${pair.id}:right`, pairId: pair.id, side: 'right', content: pair.right });
  }
  return shuffled(cards, rng);
}

/** Rezultat odkrycia drugiej karty. `null` jako druga karta = oczekiwanie. */
export function resolveMemoryFlip(
  first: MemoryCard | null,
  second: MemoryCard | null
): MemoryFlipOutcome {
  if (!first || !second) return 'pending';
  return first.pairId === second.pairId && first.key !== second.key
    ? 'match'
    : 'mismatch';
}

// ---------------------------------------------------------------------------
// Komponent silnika
// ---------------------------------------------------------------------------

export interface MemoryMatchEngineProps {
  config: MemoryMatchConfig;
  controller: GameEngineRoundController;
  /** Zmiana klucza remontuje silnik („Zagraj ponownie”). */
  roundKey?: number;
}

const MEMORY_PEEK_MS = 2000;

export function MemoryMatchEngine({
  config,
  controller,
  roundKey = 0,
}: MemoryMatchEngineProps) {
  const reducedMotion = useHydrationSafeReducedMotion();
  const deckSeed = roundKey * 1013904223 + 1;
  const deck = useMemo(
    () => buildMemoryDeck(config.pairs, config.gridPreset, mulberry32(deckSeed)),
    [config.pairs, config.gridPreset, deckSeed]
  );
  const preset = MEMORY_GRID_PRESETS[config.gridPreset];
  const totalPairs = deck.length / 2;

  const [flippedKeys, setFlippedKeys] = useState<string[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<Set<string>>(new Set());
  const [mismatchKeys, setMismatchKeys] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  // Na starcie wszystkie karty są odkryte przez PEEK_MS, potem się zakrywają i zaczyna gra.
  const [peeking, setPeeking] = useState(true);
  const [prevDeckSeed, setPrevDeckSeed] = useState(deckSeed);
  const lockRef = useRef(true);
  const mismatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Lustrzane kopie stanu do synchronicznej obsługi szybkich kliknięć.
  const flippedKeysRef = useRef<string[]>([]);
  const matchedPairIdsRef = useRef<Set<string>>(new Set());

  if (prevDeckSeed !== deckSeed) {
    setPrevDeckSeed(deckSeed);
    setPeeking(true);
  }

  useEffect(() => () => {
    if (mismatchTimerRef.current !== null) clearTimeout(mismatchTimerRef.current);
  }, []);

  useEffect(() => {
    lockRef.current = true;
    const timer = setTimeout(() => {
      lockRef.current = false;
      setPeeking(false);
    }, MEMORY_PEEK_MS);
    return () => clearTimeout(timer);
  }, [deckSeed]);

  useEffect(() => {
    if (!config.showTimer || peeking) return;
    const startedAt = Date.now();
    const interval = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [config.showTimer, deckSeed, peeking]);

  const handleCardClick = useCallback(
    (card: MemoryCard) => {
      if (lockRef.current) return;
      if (matchedPairIdsRef.current.has(card.pairId)) return;
      const currentFlipped = flippedKeysRef.current;
      if (currentFlipped.includes(card.key)) return;
      if (currentFlipped.length >= 2) return;

      const nextFlipped = [...currentFlipped, card.key];
      flippedKeysRef.current = nextFlipped;
      setFlippedKeys(nextFlipped);
      setHint(null);

      if (nextFlipped.length < 2) return;

      setMoves((prev) => prev + 1);
      const first = deck.find((c) => c.key === nextFlipped[0]) ?? null;
      const outcome = resolveMemoryFlip(first, card);

      if (outcome === 'match') {
        const nextMatched = new Set(matchedPairIdsRef.current);
        nextMatched.add(card.pairId);
        matchedPairIdsRef.current = nextMatched;
        setMatchedPairIds(nextMatched);
        flippedKeysRef.current = [];
        setFlippedKeys([]);
        controller.onMoveCorrect();
        controller.onProgress(nextMatched.size, totalPairs);
        if (nextMatched.size === totalPairs) controller.onFinish();
      } else if (outcome === 'mismatch') {
        lockRef.current = true;
        setMismatchKeys(nextFlipped);
        // Neutralna podpowiedź: nie zdradzamy poprawnej pary, bo karty zaraz się zakryją.
        const note = 'Zapamiętaj położenie kart i spróbuj ponownie.';
        setHint(note);
        controller.onMoveWrong(note);
        mismatchTimerRef.current = setTimeout(() => {
          flippedKeysRef.current = [];
          setFlippedKeys([]);
          setMismatchKeys([]);
          lockRef.current = false;
          mismatchTimerRef.current = null;
        }, config.mismatchDelayMs ?? 750);
      }
    },
    [config.mismatchDelayMs, controller, deck, totalPairs]
  );

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-col">
      <div className="mb-3 shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 shadow-[0_2px_0_0_var(--border-3d-edge),0_8px_20px_-14px_rgba(8,12,22,0.2)] sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums sm:text-sm">
          <span className="text-[var(--text-primary)]">{matchedPairIds.size}/{totalPairs} par</span>
          <span className="text-[var(--text-secondary)]">Ruchy: {moves}</span>
          {config.showTimer && (
            <span className="text-[var(--text-secondary)]" aria-live="off">Czas: {elapsedSec} s</span>
          )}
        </div>
        <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
          {Array.from({ length: totalPairs }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 flex-1 rounded-full motion-safe:transition-colors ${
                index < matchedPairIds.size
                  ? 'bg-[var(--success)]'
                  : 'bg-[var(--bg-elevated)]'
              }`}
            />
          ))}
        </div>
      </div>
      {peeking && (
        <p role="status" className="mb-2.5 shrink-0 text-center text-xs font-bold text-[var(--accent-text)] sm:text-sm">
          Zapamiętaj karty, za chwilę zostaną zakryte.
        </p>
      )}
      <ul
        className={`grid min-h-0 flex-1 content-center gap-2 sm:gap-2.5 lg:gap-3 ${
          preset.cols === 3 ? 'grid-cols-3' : 'grid-cols-4'
        }`}
      >
        {deck.map((card, index) => {
          const isMatched = matchedPairIds.has(card.pairId);
          const isFaceUp = peeking || isMatched || flippedKeys.includes(card.key);
          const isMismatch = mismatchKeys.includes(card.key);
          const cardAriaText = getTileAriaText(card.content);
          const tileAspectClass =
            preset.cols === 3
              ? 'min-h-[82px] aspect-[10/9] sm:aspect-[4/3] lg:aspect-[16/10]'
              : 'min-h-[78px] aspect-[5/6] min-[390px]:aspect-square sm:aspect-[5/4] lg:aspect-[3/2]';
          return (
            <li key={card.key} className="min-w-0">
              <button
                type="button"
                onClick={() => handleCardClick(card)}
                disabled={isMatched}
                aria-pressed={isFaceUp}
                aria-label={
                  isMatched
                    ? `Karta ${index + 1}: ${cardAriaText} (dopasowana)`
                    : isFaceUp
                      ? `Karta ${index + 1}: ${cardAriaText} (odkryta)`
                      : `Karta ${index + 1}: zakryta`
                }
                className={`relative block w-full min-w-0 touch-manipulation select-none rounded-xl pb-[3px] font-display font-extrabold enabled:cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${tileAspectClass} ${
                  reducedMotion ? 'transition-none' : 'transition-transform duration-100'
                } enabled:active:translate-y-[1px]`}
                style={{ perspective: '1000px', WebkitTapHighlightColor: 'transparent' }}
              >
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 bottom-[3px] block"
                  style={{ transformStyle: 'preserve-3d' }}
                  initial={false}
                  animate={{
                    rotateY: isFaceUp && !reducedMotion ? 180 : 0,
                    x: isMismatch && !reducedMotion ? [0, -4, 4, -2, 0] : 0,
                  }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : {
                          rotateY: { type: 'spring', visualDuration: 0.32, bounce: 0.13 },
                          x: { duration: 0.24, delay: 0.22, ease: 'easeInOut' },
                        }
                  }
                >
                  <span
                    className="absolute inset-0 overflow-hidden rounded-xl border border-[var(--border-control)]/55 bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge),0_6px_14px_-10px_rgba(8,12,22,0.26)] transition-[color,border-color,box-shadow] hover:border-[var(--accent-primary)]/80 hover:text-[var(--accent-text)] [backface-visibility:hidden]"
                    style={{ opacity: reducedMotion && isFaceUp ? 0 : 1 }}
                  >
                    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 96 76" preserveAspectRatio="xMidYMid slice" fill="none">
                      <path d="M0 19h96M0 38h96M0 57h96M16 0v76M32 0v76M48 0v76M64 0v76M80 0v76" stroke="currentColor" opacity=".08" />
                      <path d="M48 18 68 38 48 58 28 38Z" stroke="currentColor" opacity=".22" />
                      <path d="M48 28q1.5 8.5 10 10-8.5 1.5-10 10-1.5-8.5-10-10 8.5-1.5 10-10Z" fill="var(--accent-primary)" opacity=".85" />
                    </svg>
                    <span className="absolute bottom-1.5 left-2 text-[11px] font-bold tabular-nums opacity-65">{index + 1}</span>
                  </span>
                  <span
                    className={`absolute inset-0 flex flex-col items-center justify-center rounded-xl border px-1.5 pt-3 pb-1.5 text-center text-[var(--text-primary)] [backface-visibility:hidden] sm:px-2.5 sm:pt-3.5 sm:pb-2 ${
                      isMatched
                        ? 'border-[var(--success)]/85 bg-[var(--success)]/12 shadow-[0_2px_0_0_var(--success-edge)]'
                        : isMismatch
                          ? 'border-[var(--danger)]/85 bg-[var(--danger)]/10 shadow-[0_2px_0_0_var(--danger-edge)]'
                          : 'border-[var(--accent-primary)]/90 bg-[var(--bg-surface)] shadow-[0_2px_0_0_var(--accent-primary-edge),0_8px_18px_-12px_rgba(8,12,22,0.24)]'
                    }`}
                    style={{
                      transform: reducedMotion ? undefined : 'rotateY(180deg)',
                      opacity: reducedMotion && !isFaceUp ? 0 : 1,
                    }}
                  >
                    {isMatched && (
                      <span className="absolute right-1 top-1 flex size-3.5 items-center justify-center rounded-full bg-[var(--success)] text-[var(--on-success)] sm:right-1.5 sm:top-1.5 sm:size-4">
                        <Check className="size-2.5 stroke-[3] sm:size-3" />
                      </span>
                    )}
                    {isMismatch && (
                      <span className="absolute right-1 top-1 flex size-3.5 items-center justify-center rounded-full bg-[var(--danger)] text-[var(--on-danger)] sm:right-1.5 sm:top-1.5 sm:size-4">
                        <X className="size-2.5 stroke-[3] sm:size-3" />
                      </span>
                    )}
                    <span className="flex max-h-full w-full min-w-0 items-center overflow-x-auto overflow-y-hidden no-scrollbar">
                      <GameTile
                        content={card.content}
                        className="m-auto block max-w-full overflow-x-auto no-scrollbar whitespace-normal break-words text-center text-[11px] leading-snug min-[390px]:text-xs sm:text-sm [&_.katex]:text-[0.86em] sm:[&_.katex]:text-[0.95em] [&_.katex-display]:my-0"
                      />
                    </span>
                  </span>
                </motion.span>
              </button>
            </li>
          );
        })}
      </ul>
      <div
        role="status"
        className={`mt-3 flex min-h-9 shrink-0 items-center rounded-xl border px-3 py-1.5 text-xs sm:text-sm ${
          hint
            ? 'border-[var(--danger)]/40 bg-[var(--danger)]/10 font-semibold text-[var(--danger-text)]'
            : 'border-transparent text-[var(--text-secondary)]'
        }`}
      >
        {hint && <MathText text={`Pudło. ${hint}`} />}
      </div>
    </div>
  );
}
