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
import type { GameEngineRoundController } from './GameEngineHost';
import { GameTile, getTileAriaText, mulberry32, shuffled } from './GameEngineHost';
import { useHydrationSafeReducedMotion } from '../../../lib/useHydrationSafeReducedMotion';

// ---------------------------------------------------------------------------
// Czyste funkcje pomocnicze (testowalne bez Reacta)
// ---------------------------------------------------------------------------

export const MEMORY_GRID_PRESETS = {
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

export function MemoryMatchEngine({
  config,
  controller,
  roundKey = 0,
}: MemoryMatchEngineProps) {
  const reducedMotion = useHydrationSafeReducedMotion();
  const [deckSeed, setDeckSeed] = useState(() => roundKey * 1013904223 + 1);
  const deck = useMemo(
    () => buildMemoryDeck(config.pairs, config.gridPreset, mulberry32(deckSeed)),
    [config.pairs, config.gridPreset, deckSeed]
  );
  const preset = MEMORY_GRID_PRESETS[config.gridPreset];

  const [flippedKeys, setFlippedKeys] = useState<string[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<Set<string>>(new Set());
  const [mismatchKeys, setMismatchKeys] = useState<string[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const lockRef = useRef(false);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    if (!config.showTimer) return;
    const startedAt = Date.now();
    const interval = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [config.showTimer, deckSeed]);

  const finishIfComplete = useCallback(
    (matched: Set<string>) => {
      if (matched.size >= preset.pairs) {
        controller.onProgress(preset.pairs, preset.pairs);
        controller.onFinish();
      }
    },
    [controller, preset.pairs]
  );

  const handleCardClick = useCallback(
    (card: MemoryCard) => {
      if (lockRef.current) return;
      if (matchedPairIds.has(card.pairId)) return;
      if (flippedKeys.includes(card.key)) return;
      if (flippedKeys.length >= 2) return;

      const nextFlipped = [...flippedKeys, card.key];
      setFlippedKeys(nextFlipped);
      controller.onProgress(
        matchedPairIds.size + Math.floor(nextFlipped.length / 2),
        preset.pairs
      );

      if (nextFlipped.length < 2) return;

      const first = deck.find((c) => c.key === nextFlipped[0]);
      const second = deck.find((c) => c.key === nextFlipped[1]);
      const outcome = resolveMemoryFlip(first ?? null, second ?? null);

      if (outcome === 'match') {
        const nextMatched = new Set(matchedPairIds);
        if (first) nextMatched.add(first.pairId);
        setMatchedPairIds(nextMatched);
        setFlippedKeys([]);
        controller.onMoveCorrect();
        controller.onProgress(nextMatched.size, preset.pairs);
        finishIfComplete(nextMatched);
      } else if (outcome === 'mismatch') {
        lockRef.current = true;
        setMismatchKeys(nextFlipped);
        controller.onMoveWrong('Pudło — zapamiętaj położenie kart i spróbuj ponownie.');
        timersRef.current.push(
          setTimeout(() => {
            setFlippedKeys([]);
            setMismatchKeys([]);
            lockRef.current = false;
          }, 750)
        );
      }
    },
    [
      controller,
      deck,
      finishIfComplete,
      flippedKeys,
      matchedPairIds,
      preset.pairs,
    ]
  );

  return (
    <div>
      {config.showTimer && (
        <p className="mb-2 text-right text-xs tabular-nums text-[var(--text-secondary)]">
          Czas: {elapsedSec}s
        </p>
      )}
      <ul
        className={`grid gap-2 ${
          preset.cols === 3 ? 'grid-cols-3' : 'grid-cols-4'
        }`}
        style={{ perspective: '800px' }}
      >
        {deck.map((card, index) => {
          const isMatched = matchedPairIds.has(card.pairId);
          const isFaceUp = isMatched || flippedKeys.includes(card.key);
          const isMismatch = mismatchKeys.includes(card.key);
          const cardAriaText = getTileAriaText(card.content);
          return (
            <li key={card.key}>
              <motion.button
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
                className={`relative block min-h-[78px] w-full rounded-xl border-2 font-display text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
                  reducedMotion ? 'transition-none' : 'transition-[transform,opacity] duration-200'
                } ${
                  isMatched
                    ? 'border-[var(--success)] bg-[var(--success)]/15 text-[var(--text-primary)]'
                    : isMismatch
                      ? 'border-[var(--danger)] bg-[var(--danger)]/12 text-[var(--text-primary)]'
                      : isFaceUp
                        ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'cursor-pointer border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge)] active:translate-y-0.5'
                }`}
                animate={
                  reducedMotion
                    ? { opacity: 1 }
                    : { rotateY: isFaceUp ? 180 : 0 }
                }
                transition={{ duration: reducedMotion ? 0 : 0.3, ease: 'easeOut' }}
                style={{
                  transformStyle: reducedMotion ? undefined : 'preserve-3d',
                }}
              >
                <span
                  className="absolute inset-0 flex items-center justify-center p-1"
                  style={{
                    backfaceVisibility: reducedMotion ? undefined : 'hidden',
                    opacity: reducedMotion && isFaceUp ? 0 : 1,
                    transition: reducedMotion ? 'none' : undefined,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="text-lg opacity-70 tabular-nums"
                  >
                    {index + 1}
                  </span>
                </span>
                <span
                  className="absolute inset-0 flex items-center justify-center overflow-x-auto break-words p-1.5 text-center"
                  style={{
                    backfaceVisibility: reducedMotion ? undefined : 'hidden',
                    transform: reducedMotion ? undefined : 'rotateY(180deg)',
                    opacity: reducedMotion && !isFaceUp ? 0 : 1,
                    transition: reducedMotion ? 'none' : undefined,
                  }}
                >
                  {isMatched && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--success)] text-[var(--on-success)]"
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                  {isMismatch && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--danger)] text-[var(--on-danger)]"
                    >
                      <X className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                  <GameTile
                    content={card.content}
                    className="max-w-full text-xs leading-tight [&_.katex]:text-[0.88em]"
                  />
                </span>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
