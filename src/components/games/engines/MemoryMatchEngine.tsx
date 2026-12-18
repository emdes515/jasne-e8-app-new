'use client';

// src/components/games/engines/MemoryMatchEngine.tsx
// Silnik 1 (plan §3.2): memory 3×4 (6 par) lub 4×4 (8 par). Rewers z subtelnym
// symbolem, awers w wysokim kontraście, dopasowana para podświetlona na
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
      <div className="mb-3 shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold tabular-nums">
          <span className="text-[var(--text-primary)]">{matchedPairIds.size}/{totalPairs} par</span>
          <span className="text-[var(--text-secondary)]">Ruchy: {moves}</span>
          {config.showTimer && (
            <span className="text-[var(--text-secondary)]" aria-live="off">Czas: {elapsedSec} s</span>
          )}
        </div>
        <div className="mt-2 flex gap-1.5" aria-hidden="true">
          {Array.from({ length: totalPairs }, (_, index) => (
            <span
              key={index}
              className={`h-2 flex-1 rounded-full border motion-safe:transition-colors ${
                index < matchedPairIds.size
                  ? 'border-[var(--success)] bg-[var(--success)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
              }`}
            />
          ))}
        </div>
      </div>
      {peeking && (
        <p role="status" className="mb-2 shrink-0 text-center text-sm font-bold text-[var(--accent-text)]">
          Zapamiętaj karty, za chwilę zostaną zakryte.
        </p>
      )}
      <ul
        className={`grid min-h-0 flex-1 content-center gap-2.5 sm:gap-3 ${
          preset.cols === 3 ? 'grid-cols-3' : 'grid-cols-4'
        }`}
      >
        {deck.map((card, index) => {
          const isMatched = matchedPairIds.has(card.pairId);
          const isFaceUp = peeking || isMatched || flippedKeys.includes(card.key);
          const isMismatch = mismatchKeys.includes(card.key);
          const cardAriaText = getTileAriaText(card.content);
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
                className={`relative block min-h-[76px] w-full min-w-0 touch-manipulation select-none rounded-xl pb-1 font-display font-extrabold enabled:cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] sm:min-h-[104px] lg:min-h-[116px] ${
                  reducedMotion ? 'transition-none' : 'transition-transform duration-100'
                } enabled:active:translate-y-[2px]`}
                style={{ perspective: '1000px', WebkitTapHighlightColor: 'transparent' }}
              >
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 bottom-1 block"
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
                    className="absolute inset-0 overflow-hidden rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-[color,border-color] hover:border-[var(--accent-primary)] hover:text-[var(--accent-text)] [backface-visibility:hidden]"
                    style={{ opacity: reducedMotion && isFaceUp ? 0 : 1 }}
                  >
                    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 96 76" preserveAspectRatio="xMidYMid slice" fill="none">
                      <path d="M0 19h96M0 38h96M0 57h96M16 0v76M32 0v76M48 0v76M64 0v76M80 0v76" stroke="currentColor" opacity=".10" />
                      <path d="M48 17 70 38 48 59 26 38Z M48 24 63 38 48 52 33 38Z" stroke="currentColor" opacity=".26" />
                      <path d="M48 28q1.5 8.5 10 10-8.5 1.5-10 10-1.5-8.5-10-10 8.5-1.5 10-10Z" fill="var(--accent-primary)" opacity=".82" />
                    </svg>
                    <span className="absolute bottom-1.5 left-2 text-[11px] font-bold tabular-nums opacity-75">{index + 1}</span>
                  </span>
                  <span
                    className={`absolute inset-0 flex items-center justify-center overflow-hidden rounded-xl border-2 px-1.5 pt-1.5 pb-2 text-center text-[var(--text-primary)] [backface-visibility:hidden] ${
                      isMatched
                        ? 'border-[var(--success)] bg-[var(--success)]/12 shadow-[0_3px_0_0_var(--success)]'
                        : isMismatch
                          ? 'border-[var(--danger)] bg-[var(--danger)]/10 shadow-[0_3px_0_0_var(--danger)]'
                          : 'border-[var(--accent-primary)] bg-[var(--bg-surface)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                    }`}
                    style={{
                      transform: reducedMotion ? undefined : 'rotateY(180deg)',
                      opacity: reducedMotion && !isFaceUp ? 0 : 1,
                    }}
                  >
                    {isMatched && (
                      <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-[var(--success)] text-[var(--on-success)]">
                        <Check className="size-3 stroke-[3]" />
                      </span>
                    )}
                    {isMismatch && (
                      <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-[var(--danger)] text-[var(--on-danger)]">
                        <X className="size-3 stroke-[3]" />
                      </span>
                    )}
                    <GameTile
                      content={card.content}
                      className="block max-w-full overflow-hidden whitespace-normal break-words text-center text-xs leading-tight sm:text-sm [&_.katex]:mx-[0.06em] [&_.katex]:text-[0.88em] [&_.katex-display]:my-0 [&_.katex-display]:overflow-hidden [&_.katex-display]:py-0"
                    />
                  </span>
                </motion.span>
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="mt-3 min-h-5 shrink-0 text-sm text-[var(--text-secondary)]">
        {hint && <MathText text={`Pudło. ${hint}`} />}
      </p>
    </div>
  );
}
