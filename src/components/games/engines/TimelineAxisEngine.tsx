'use client';

// src/components/games/engines/TimelineAxisEngine.tsx
// Oś czasu (wariant `step_builder` z `config.axis`): pionowa oś z orientacyjnymi latami,
// kafelki przeciąga się wskaźnikiem (mysz/dotyk) na węzły osi. Alternatywa bez przeciągania:
// stuknięcie kafelka wstawia go w pierwszy wolny węzeł, stuknięcie w węźle zwraca go do puli,
// strzałki ↑/↓ zamieniają sąsiednie węzły. Prawdziwe lata węzłów pokazują się po rozwiązaniu.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { StepBuilderConfig } from '../../../types/games';
import { TactileButton } from '../../ui/TactileButton';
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

type Placed = Array<StepTile | null>;
const DRAG_THRESHOLD_PX = 6;

/** Wstawia kafelek w węzeł `index`; zajęty węzeł oddaje swój kafelek do miejsca źródłowego (lub do puli). */
export function placeTileAt(placed: Placed, tile: StepTile, index: number): Placed {
  if (index < 0 || index >= placed.length) return placed;
  const from = placed.findIndex((s) => s?.id === tile.id);
  if (from === index) return placed;
  const next = [...placed];
  const displaced = next[index];
  next[index] = tile;
  if (from !== -1) next[from] = displaced;
  return next;
}

export function removeTileFromAxis(placed: Placed, index: number): Placed {
  if (!placed[index]) return placed;
  const next = [...placed];
  next[index] = null;
  return next;
}

function slotAtPoint(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest('[data-axis-slot]');
  return el ? Number((el as HTMLElement).dataset.axisSlot) : null;
}

interface DragState {
  tile: StepTile;
  fromSlot: number | null;
  x: number;
  y: number;
  over: number | null;
}

export interface TimelineAxisEngineProps {
  config: StepBuilderConfig;
  controller?: EngineController;
  roundKey?: number;
}

export function TimelineAxisEngine({ config, controller, roundKey = 0 }: TimelineAxisEngineProps) {
  const slotCount = config.steps.length;
  const ticks = config.axis?.ticks ?? [];
  const pool = useMemo(
    () => buildStepPool(config.steps, config.distractorSteps, mulberry32(roundKey * 2654435761 + 17)),
    [config.steps, config.distractorSteps, roundKey]
  );
  const yearOf = useMemo(
    () => new Map(config.steps.map((s) => [s.id, s.year])),
    [config.steps]
  );

  const [placed, setPlaced] = useState<Placed>(() => Array.from({ length: slotCount }, () => null));
  const [wrongSlots, setWrongSlots] = useState<Set<number>>(new Set());
  const [feedback, setFeedback] = useState('');
  const [finished, setFinished] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const wrongMovesRef = useRef(0);
  const completedRef = useRef(false);
  const lastWrongSigRef = useRef<string | null>(null);
  const suppressClickRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const placedIds = new Set(placed.filter((s): s is StepTile => s !== null).map((s) => s.id));
  const remaining = pool.filter((t) => !placedIds.has(t.id));
  const filledCount = placed.filter(Boolean).length;

  useEffect(() => {
    controller?.onProgress(filledCount, slotCount);
  }, [controller, filledCount, slotCount]);

  const change = useCallback((fn: (prev: Placed) => Placed) => {
    lastWrongSigRef.current = null;
    setWrongSlots(new Set());
    setFeedback('');
    setPlaced(fn);
  }, []);

  const startDrag = useCallback(
    (e: React.PointerEvent, tile: StepTile, fromSlot: number | null) => {
      if (finished || e.button !== 0) return;
      const start = { x: e.clientX, y: e.clientY };
      let active = false;
      const onMove = (ev: PointerEvent) => {
        if (!active && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < DRAG_THRESHOLD_PX) return;
        active = true;
        setDrag({ tile, fromSlot, x: ev.clientX, y: ev.clientY, over: slotAtPoint(ev.clientX, ev.clientY) });
      };
      const onUp = (ev: PointerEvent) => {
        cleanup();
        if (!active) return;
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
        const target = slotAtPoint(ev.clientX, ev.clientY);
        if (target !== null) change((prev) => placeTileAt(prev, tile, target));
        else if (fromSlot !== null) change((prev) => removeTileFromAxis(prev, fromSlot));
        setDrag(null);
      };
      const onCancel = () => {
        cleanup();
        setDrag(null);
      };
      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        cleanupRef.current = null;
      };
      cleanupRef.current = cleanup;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    },
    [change, finished]
  );

  const handleCheck = useCallback(() => {
    const evaluation = evaluateStepOrder(placed, config.steps);
    if (evaluation.allCorrect) {
      setFeedback('Kolejność poprawna!');
      setFinished(true);
      if (!completedRef.current) {
        completedRef.current = true;
        controller?.onProgress(slotCount, slotCount);
        controller?.onMoveCorrect();
        controller?.onFinish();
      }
      return;
    }
    const signature = getStepPlacementSignature(placed);
    if (signature === lastWrongSigRef.current) return;
    lastWrongSigRef.current = signature;
    const wrong = new Set<number>();
    evaluation.slotCorrect.forEach((ok, i) => {
      if (!ok) wrong.add(i);
    });
    wrongMovesRef.current += evaluation.misplacedCount;
    const message = `${evaluation.misplacedCount} ${evaluation.misplacedCount === 1 ? 'kafelek na złym miejscu' : 'kafelki na złych miejscach'}. Popraw zaznaczone węzły osi.`;
    setWrongSlots(wrong);
    setFeedback(message);
    controller?.onMoveWrong(message);
  }, [placed, config.steps, slotCount, controller]);

  const tileClass =
    'min-h-11 min-w-0 touch-none select-none cursor-grab active:cursor-grabbing rounded-xl border px-2 py-2 text-left text-sm font-semibold sm:px-3 sm:text-base focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]';

  return (
    <section aria-label="Oś czasu" className="flex w-full min-w-0 flex-col [overflow-wrap:anywhere] gap-4">
      <p className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">{config.prompt}</p>
      <p className="text-xs text-[var(--text-secondary)]">
        Przeciągnij kafelek na oś albo stuknij go, żeby trafił na pierwszy wolny węzeł. Lata przy osi są
        tylko orientacyjne.
      </p>

      <div className="relative ml-14 min-w-0">
        {/* Oś z orientacyjnymi latami */}
        <div aria-hidden="true" className="absolute inset-y-0 -left-14 flex w-12 flex-col items-end justify-between py-1 text-[10px] font-bold text-[var(--text-secondary)]">
          <span>▲ starsze</span>
          {ticks.map((tick) => (
            <span key={tick} className="rounded bg-[var(--bg-elevated)] px-1 py-0.5 tabular-nums text-[var(--text-primary)]">
              {tick}
            </span>
          ))}
          <span>nowsze ▼</span>
        </div>
        <ol aria-label="Węzły osi czasu, od najstarszego do najnowszego" className="flex flex-col gap-3 border-l-4 border-[var(--accent-primary)] pl-3 sm:pl-5">
          {placed.map((slot, i) => {
            const wrong = wrongSlots.has(i);
            const isOver = drag?.over === i;
            return (
              <li key={i} data-axis-slot={i} className="relative min-w-0">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[22px] sm:-left-[30px] top-1/2 size-4 -translate-y-1/2 rounded-full border-4 border-[var(--accent-primary)] ${
                    slot ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-canvas)]'
                  }`}
                />
                <div
                  className={`flex min-h-14 min-w-0 flex-wrap items-center gap-1 rounded-xl border p-1.5 transition-colors motion-reduce:transition-none ${
                    finished
                      ? 'shadow-[0_2px_0_var(--success-edge)] border-[var(--success)] bg-[var(--success)]/12'
                      : wrong
                        ? 'shadow-[0_2px_0_var(--danger-edge)] border-[var(--danger)] bg-[var(--danger)]/10'
                        : isOver
                          ? 'shadow-[0_2px_0_var(--accent-primary-edge)] border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                          : slot
                            ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_2px_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]'
                            : 'shadow-[inset_0_2px_0_var(--border-3d-edge)] border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  {slot ? (
                    <button
                      type="button"
                      disabled={finished}
                      onPointerDown={(e) => startDrag(e, slot, i)}
                      onClick={() => {
                        if (suppressClickRef.current) return;
                        change((prev) => removeTileFromAxis(prev, i));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          change((prev) => movePlacedStep(prev, i, e.key === 'ArrowUp' ? -1 : 1));
                        }
                      }}
                      aria-label={`Węzeł ${i + 1}: ${slot.content.value}. Stuknij, żeby zwrócić do puli, strzałki zmieniają miejsce`}
                      className={`${tileClass} flex-auto basis-28 border-transparent bg-transparent text-[var(--text-primary)] ${drag?.tile.id === slot.id ? 'opacity-40' : ''}`}
                    >
                      {slot.content.value}
                    </button>
                  ) : (
                    <span className="min-w-0 flex-1 px-2 text-sm text-[var(--text-secondary)]">
                      <span className="sr-only">Węzeł {i + 1}: </span>Upuść tu kafelek
                    </span>
                  )}
                  {finished && yearOf.get(slot?.id ?? '') ? (
                    <span className="flex shrink-0 items-center gap-1 rounded-lg bg-[var(--success)] px-2 py-1 text-xs font-extrabold text-[var(--on-success)]">
                      <Check aria-hidden="true" className="size-3.5 stroke-[3]" />
                      {yearOf.get(slot?.id ?? '')}
                    </span>
                  ) : wrong ? (
                    <X aria-hidden="true" className="mr-1 size-4 shrink-0 text-[var(--danger-text)]" />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold text-[var(--text-secondary)]">Kafelki do ułożenia ({remaining.length})</p>
        <div className="flex w-full min-w-0 flex-wrap gap-3">
          {remaining.map((tile) => (
            <button
              key={tile.id}
              type="button"
              disabled={finished}
              onPointerDown={(e) => startDrag(e, tile, null)}
              onClick={() => {
                if (suppressClickRef.current) return;
                change((prev) => placeStepInFirstFreeSlot(prev, tile));
              }}
              className={`${tileClass} max-w-full shadow-[0_2px_0_var(--border-3d-edge)] active:shadow-[0_1px_0_var(--border-3d-edge)] border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] ${drag?.tile.id === tile.id ? 'opacity-40' : ''}`}
            >
              {tile.content.value}
            </button>
          ))}
          {remaining.length === 0 && <p className="text-xs text-[var(--text-secondary)]">Wszystkie kafelki leżą na osi.</p>}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        <TactileButton size="md" className="w-full min-w-0 touch-manipulation sm:w-auto" onClick={handleCheck} disabled={filledCount !== slotCount || finished}>
          Sprawdź kolejność
        </TactileButton>
        <p aria-live="polite" role="status" className="min-w-0 flex-1 text-sm font-semibold text-[var(--text-primary)]">
          {finished ? 'Kolejność poprawna!' : feedback || `Na osi: ${filledCount} z ${slotCount}.`}
        </p>
      </div>

      {drag && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 max-w-[min(16rem,90vw)] rounded-xl border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] shadow-[0_2px_0_var(--accent-primary-edge),0_8px_20px_-8px_rgba(0,0,0,0.28)]"
          style={{ left: drag.x, top: drag.y, transform: 'translate(-50%, -50%)' }}
        >
          {drag.tile.content.value}
        </div>
      )}
    </section>
  );
}
