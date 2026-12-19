'use client';

// src/components/games/engines/PairConnectEngine.tsx
// Silnik 3 (plan §3.2): dwie kolumny tap-to-link (zero drag&drop), warstwa SVG
// z linią łączącą dopasowane pary, obsługa MathText i pełna dostępność
// klawiaturowa. Bez poziomego overflowu na 320px (grid-cols-2, gap-2, px-3).

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, CircleDot, X } from 'lucide-react';
import type { GameTileContent, PairConnectConfig } from '../../../types/games';
import type { GameEngineRoundController } from './gameEngineTypes';
import { GameTile, getTileAriaText } from './GameTile';
import { mulberry32, shuffled } from './gameEngineRandom';
import { TactileButton } from '../../ui/TactileButton';
import { useHydrationSafeReducedMotion } from '../../../lib/useHydrationSafeReducedMotion';

// ---------------------------------------------------------------------------
// Czyste funkcje pomocnicze (testowalne bez Reacta)
// ---------------------------------------------------------------------------

export interface PairConnection {
  leftId: string;
  rightId: string;
}

/** Czy połączenie lewy→prawy jest poprawną parą. */
export function evaluatePairSelection(
  pairs: PairConnectConfig['pairs'],
  leftId: string,
  rightId: string
): boolean {
  return pairs.some((pair) => pair.id === leftId && pair.id === rightId);
}

/** Walidacja partii połączeń (tryb `batch`): rozdziela na poprawne i błędne. */
export function checkPairConnections(
  pairs: PairConnectConfig['pairs'],
  connections: PairConnection[]
): { correct: PairConnection[]; wrong: PairConnection[] } {
  const correct: PairConnection[] = [];
  const wrong: PairConnection[] = [];
  for (const connection of connections) {
    if (evaluatePairSelection(pairs, connection.leftId, connection.rightId)) {
      correct.push(connection);
    } else {
      wrong.push(connection);
    }
  }
  return { correct, wrong };
}

/** Identyfikatory już użytych kafelków (lewy/prawy) w zatwierdzonych parach. */
export function usedTileIds(connections: PairConnection[]): {
  leftIds: Set<string>;
  rightIds: Set<string>;
} {
  return {
    leftIds: new Set(connections.map((c) => c.leftId)),
    rightIds: new Set(connections.map((c) => c.rightId)),
  };
}

/**
 * Ewaluacja partii `batch` z ochroną przed podwójnym punktowaniem już
 * zaliczonych par oraz informacją o ukończeniu całej planszy.
 */
export function evaluateBatchCheck(
  pairs: PairConnectConfig['pairs'],
  connections: PairConnection[],
  alreadyScoredLeftIds: ReadonlySet<string>
): {
  correct: PairConnection[];
  wrong: PairConnection[];
  newlyScoredIds: string[];
  isComplete: boolean;
} {
  const { correct, wrong } = checkPairConnections(pairs, connections);
  const newlyScoredIds: string[] = [];
  const seenInBatch = new Set<string>();
  for (const conn of correct) {
    if (!alreadyScoredLeftIds.has(conn.leftId) && !seenInBatch.has(conn.leftId)) {
      seenInBatch.add(conn.leftId);
      newlyScoredIds.push(conn.leftId);
    }
  }
  const isComplete = wrong.length === 0 && correct.length >= pairs.length;
  return { correct, wrong, newlyScoredIds, isComplete };
}

// ---------------------------------------------------------------------------
// Komponent silnika
// ---------------------------------------------------------------------------

export interface PairConnectEngineProps {
  config: PairConnectConfig;
  controller: GameEngineRoundController;
  roundKey?: number;
}

interface LineCoords {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface PairTile {
  id: string;
  content: GameTileContent;
}

function formatWrongPairsMessage(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (count === 1) return '1 połączenie nie pasuje. Popraw je.';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} połączenia nie pasują. Popraw je.`;
  }
  return `${count} połączeń nie pasuje. Popraw je.`;
}

const WRONG_FLASH_MS = 900;

export function PairConnectEngine({
  config,
  controller,
  roundKey = 0,
}: PairConnectEngineProps) {
  const reducedMotion = useHydrationSafeReducedMotion();
  const decoys = useMemo(() => config.decoys ?? [], [config.decoys]);
  // Zmyłki trafiają do kolumn wymieszane z parami; bez nich lewa kolumna zachowuje kolejność.
  const leftTiles = useMemo(() => {
    const base: PairTile[] = config.pairs.map((p) => ({ id: p.id, content: p.left }));
    const extra: PairTile[] = (config.decoys ?? []).filter((d) => d.side === 'left');
    return extra.length
      ? shuffled([...base, ...extra], mulberry32(roundKey * 374761393 + 3))
      : base;
  }, [config.pairs, config.decoys, roundKey]);
  const rightTiles = useMemo(
    () =>
      shuffled(
        [
          ...config.pairs.map((p): PairTile => ({ id: p.id, content: p.right })),
          ...(config.decoys ?? []).filter((d) => d.side === 'right'),
        ],
        mulberry32(roundKey * 689287499 + 7)
      ),
    [config.pairs, config.decoys, roundKey]
  );

  const [connections, setConnections] = useState<PairConnection[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [selectedRightId, setSelectedRightId] = useState<string | null>(null);
  const [wrongFlashKeys, setWrongFlashKeys] = useState<string[]>([]);
  const [lines, setLines] = useState<LineCoords[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const leftTileRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const rightTileRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scoredPairIdsRef = useRef<Set<string>>(new Set());
  const finishedRef = useRef(false);

  const used = useMemo(() => usedTileIds(connections), [connections]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  // Przeliczenie końców linii SVG względem kontenera.
  const recomputeLines = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const box = container.getBoundingClientRect();
    const next: LineCoords[] = [];
    for (const connection of connections) {
      const leftEl = leftTileRefs.current.get(connection.leftId);
      const rightEl = rightTileRefs.current.get(connection.rightId);
      if (!leftEl || !rightEl) continue;
      const l = leftEl.getBoundingClientRect();
      const r = rightEl.getBoundingClientRect();
      next.push({
        x1: l.right - box.left,
        y1: l.top + l.height / 2 - box.top,
        x2: r.left - box.left,
        y2: r.top + r.height / 2 - box.top,
      });
    }
    setLines(next);
  }, [connections]);

  useLayoutEffect(() => {
    recomputeLines();
  }, [recomputeLines]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => recomputeLines());
    observer.observe(container);
    return () => observer.disconnect();
  }, [recomputeLines]);

  const finishIfComplete = useCallback(
    (lockedConnections: PairConnection[]) => {
      if (
        !finishedRef.current &&
        lockedConnections.length >= config.pairs.length
      ) {
        finishedRef.current = true;
        controller.onProgress(config.pairs.length, config.pairs.length);
        controller.onFinish();
      }
    },
    [config.pairs.length, controller]
  );

  const lockConnection = useCallback(
    (connection: PairConnection, nextConnections: PairConnection[]) => {
      controller.onMoveCorrect();
      controller.onProgress(nextConnections.length, config.pairs.length);
      finishIfComplete(nextConnections);
    },
    [config.pairs.length, controller, finishIfComplete]
  );

  const flashWrong = useCallback(
    (tileKeys: string[], whyNote: string, onExpire: () => void) => {
      setWrongFlashKeys(tileKeys);
      controller.onMoveWrong(whyNote);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        setWrongFlashKeys([]);
        onExpire();
      }, reducedMotion ? 0 : WRONG_FLASH_MS);
    },
    [controller, reducedMotion]
  );

  const attemptConnection = useCallback(
    (leftId: string, rightId: string) => {
      const isMatch = evaluatePairSelection(config.pairs, leftId, rightId);
      if (config.checkMode === 'instant') {
        if (isMatch) {
          const next = [...connections, { leftId, rightId }];
          setConnections(next);
          lockConnection({ leftId, rightId }, next);
        } else {
          const leftPair = config.pairs.find((p) => p.id === leftId);
          const hitDecoy = decoys.some((d) => d.id === leftId || d.id === rightId);
          flashWrong(
            [`left:${leftId}`, `right:${rightId}`],
            hitDecoy
              ? 'To zmyłka. Jeden z wybranych kafelków do niczego tu nie pasuje.'
              : (leftPair?.explanation ?? 'To nie jest pasująca para.'),
            () => undefined
          );
        }
        setSelectedLeftId(null);
        setSelectedRightId(null);
        return;
      }
      // Tryb `batch`: połączenie czeka na „Sprawdź odpowiedzi”.
      setConnections((prev) => [...prev, { leftId, rightId }]);
      setSelectedLeftId(null);
      setSelectedRightId(null);
    },
    [config.checkMode, config.pairs, connections, decoys, flashWrong, lockConnection]
  );

  const handleTileClick = useCallback(
    (tileId: string, column: 'left' | 'right') => {
      const isTileUsed =
        column === 'left' ? used.leftIds.has(tileId) : used.rightIds.has(tileId);
      if (isTileUsed || wrongFlashKeys.length > 0) {
        return;
      }
      if (column === 'left') {
        if (selectedLeftId === tileId) {
          setSelectedLeftId(null);
          return;
        }
        if (selectedRightId) {
          attemptConnection(tileId, selectedRightId);
        } else {
          setSelectedLeftId(tileId);
        }
        return;
      }
      if (selectedRightId === tileId) {
        setSelectedRightId(null);
        return;
      }
      if (selectedLeftId) {
        attemptConnection(selectedLeftId, tileId);
      } else {
        setSelectedRightId(tileId);
      }
    },
    [
      attemptConnection,
      selectedLeftId,
      selectedRightId,
      used.leftIds,
      used.rightIds,
      wrongFlashKeys.length,
    ]
  );

  const handleBatchCheck = useCallback(() => {
    const { correct, wrong, newlyScoredIds, isComplete } = evaluateBatchCheck(
      config.pairs,
      connections,
      scoredPairIdsRef.current
    );

    const hasWrong = wrong.length > 0;
    for (let i = 0; i < newlyScoredIds.length; i += 1) {
      const pairId = newlyScoredIds[i];
      scoredPairIdsRef.current.add(pairId);
      controller.onMoveCorrect(
        hasWrong || i < newlyScoredIds.length - 1 ? { skipHaptic: true } : undefined
      );
    }
    controller.onProgress(correct.length, config.pairs.length);

    if (wrong.length === 0) {
      if (isComplete) {
        finishIfComplete(correct);
      }
      return;
    }

    const wrongTileKeys = wrong.flatMap((c) => [
      `left:${c.leftId}`,
      `right:${c.rightId}`,
    ]);
    flashWrong(
      wrongTileKeys,
      formatWrongPairsMessage(wrong.length),
      () => setConnections(correct)
    );
    finishIfComplete(correct);
  }, [config.pairs, connections, controller, finishIfComplete, flashWrong]);

  const renderTile = (
    pair: PairTile,
    column: 'left' | 'right',
    position: number,
    connectionIndex: number | null
  ) => {
    const isUsed = column === 'left' ? used.leftIds.has(pair.id) : used.rightIds.has(pair.id);
    const isSelected =
      column === 'left' ? selectedLeftId === pair.id : selectedRightId === pair.id;
    const tileKey = `${column}:${pair.id}`;
    const isWrong = wrongFlashKeys.includes(tileKey);
    const refs =
      column === 'left'
        ? leftTileRefs.current
        : rightTileRefs.current;
    const tileContent = pair.content;
    const tileAriaText = getTileAriaText(tileContent);

    return (
      <li key={tileKey} className="min-w-0">
        <button
          type="button"
          ref={(el) => {
            if (el) refs.set(pair.id, el);
            else refs.delete(pair.id);
          }}
          onClick={() => handleTileClick(pair.id, column)}
          disabled={isUsed || isWrong}
          aria-pressed={isSelected || isUsed}
          aria-label={`${
            column === 'left' ? 'Lewa' : 'Prawa'
          } ${position + 1}: ${tileAriaText}${
            isUsed ? ' (połączony)' : isWrong ? ' (błędne połączenie)' : isSelected ? ' (zaznaczony)' : ''
          }`}
          className={`flex min-h-[50px] w-full min-w-0 touch-manipulation select-none items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-center text-sm font-bold [overflow-wrap:anywhere] ${
            reducedMotion
              ? 'transition-none'
              : 'transition-[transform,box-shadow,border-color,background-color] duration-100'
          } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
            isUsed
              ? 'translate-y-px cursor-default border-[var(--success)] bg-[var(--success)]/15 text-[var(--text-primary)] shadow-[0_2px_0_0_var(--success-edge)]'
              : isWrong
                ? 'cursor-not-allowed border-[var(--danger)] bg-[var(--danger)]/12 text-[var(--text-primary)] shadow-[0_2px_0_0_var(--danger-edge)]'
                : isSelected
                  ? 'translate-y-px cursor-pointer border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                  : 'cursor-pointer border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)] motion-safe:active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
          }`}
        >
          {connectionIndex !== null ? (
            <span
              aria-hidden="true"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--success)] text-[0.65rem] font-extrabold text-[var(--on-success)] tabular-nums"
            >
              <Check className="h-3 w-3 stroke-[3]" />
            </span>
          ) : isWrong ? (
            <X aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--danger-text)]" />
          ) : isSelected ? (
            <CircleDot aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
          ) : null}
          <GameTile
            content={tileContent}
            className="max-w-full overflow-x-auto text-xs leading-tight [&_.katex]:text-[0.88em]"
          />
        </button>
      </li>
    );
  };

  const connectionIndexFor = (pairId: string, column: 'left' | 'right') => {
    const idx = connections.findIndex((c) =>
      column === 'left' ? c.leftId === pairId : c.rightId === pairId
    );
    return idx === -1 ? null : idx;
  };

  const hasPendingCheck = config.checkMode === 'batch' && connections.length > 0;

  return (
    <div className="min-w-0 px-0.5 pb-1">
      {config.prompt && (
        <p className="mb-3 text-sm font-bold text-[var(--text-primary)]">{config.prompt}</p>
      )}
      <div ref={containerRef} className="relative">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {lines.map((line, i) => (
            <line
              key={i}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke="var(--success)"
              strokeWidth="3"
              strokeLinecap="round"
              opacity={reducedMotion ? 1 : 0.85}
            />
          ))}
        </svg>
        <div className="grid grid-cols-2 gap-x-2.5 gap-y-0 sm:gap-x-3">
          <ul className="flex min-w-0 flex-col gap-2.5" aria-label="Kolumna lewa">
            {leftTiles.map((pair, idx) =>
              renderTile(pair, 'left', idx, connectionIndexFor(pair.id, 'left'))
            )}
          </ul>
          <ul className="flex min-w-0 flex-col gap-2.5" aria-label="Kolumna prawa">
            {rightTiles.map((pair, idx) =>
              renderTile(pair, 'right', idx, connectionIndexFor(pair.id, 'right'))
            )}
          </ul>
        </div>
      </div>

      {config.checkMode === 'instant' ? (
        <p className="mt-3 text-center text-xs leading-relaxed text-[var(--text-secondary)]">
          Wybierz kafelek z lewej i pasujący z prawej (albo odwrotnie).
          {decoys.length > 0 && ' Uwaga: część kafelków to zmyłki i do niczego nie pasuje.'}
        </p>
      ) : (
        <div className="mt-3 flex justify-center">
          <TactileButton
            size="md"
            className="touch-manipulation"
            onClick={handleBatchCheck}
            disabled={!hasPendingCheck || wrongFlashKeys.length > 0}
          >
            Sprawdź odpowiedzi
          </TactileButton>
        </div>
      )}
      {wrongFlashKeys.length > 0 && (
        <p role="status" className="sr-only">
          Niepoprawne połączenie.
        </p>
      )}
    </div>
  );
}
