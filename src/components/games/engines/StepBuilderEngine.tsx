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
import { Check, X } from 'lucide-react';
import type {
  GameRoundResult,
  GameTileContent,
  StepBuilderConfig,
} from '../../../types/games';
import { MathText } from '../../ui/MathText';
import { TactileButton } from '../../ui/TactileButton';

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

/** Wynik rundy przekazywany do hosta (host ubogaca go o gameId/XP). */
export type StepBuilderRoundResult = Pick<
  GameRoundResult,
  'scorePercent' | 'correctMoves' | 'wrongMoves' | 'bestCombo' | 'durationMs' | 'completedAt'
>;

// ---------------------------------------------------------------------------
// Komponent silnika
// ---------------------------------------------------------------------------

/** Kontroler rundy zgodny strukturalnie z `GameEngineRoundController` z `GameEngineHost`. */
export interface EngineController {
  onMoveCorrect(): void;
  onMoveWrong(whyNote?: string): void;
  onProgress(completed: number, total: number): void;
  onFinish(): void;
}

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
  // Remont silnika przy nowej rundzie — czysty reset całego stanu.
  // Ziarno tasowania wyprowadzone z klucza rundy (czysto, podczas renderu).
  const { roundKey = 0, ...innerProps } = props;
  const poolSeed = roundKey * 2654435761 + 17;
  return <StepBuilderInner key={roundKey} poolSeed={poolSeed} {...innerProps} />;
}

const moveButtonClass =
  'flex size-11 font-bold cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40 touch-manipulation shadow-[0_3px_0_var(--border-3d-edge)] transition-transform duration-100 enabled:active:shadow-[0_1px_0_var(--border-3d-edge)] motion-safe:enabled:active:translate-y-0.5 motion-reduce:transition-none';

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
    const message = `${evaluation.misplacedCount} ${evaluation.misplacedCount === 1 ? 'krok na złym miejscu' : 'kroki na złych miejscach'} — popraw zaznaczone sloty.`;
    setWrongSlots(nextWrong);
    setWrongMoves((prev) => prev + evaluation.misplacedCount);
    setFeedback(message);
    // Host liczy jeden błąd na każde wywołanie — raportuj każdą złą pozycję, jak `wrongMoves` wyżej.
    for (let i = 0; i < evaluation.misplacedCount; i += 1) controller?.onMoveWrong(message);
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
                className={`flex w-full min-w-0 items-stretch gap-1 rounded-2xl border-2 p-1.5 sm:gap-2 sm:p-2 transition-colors motion-reduce:transition-none ${
                  finished
                    ? 'shadow-[0_3px_0_var(--success-edge)] border-[var(--success)] bg-[var(--success)]/12'
                    : isWrong
                      ? 'shadow-[0_3px_0_var(--danger-edge)] border-[var(--danger)] bg-[var(--danger)]/10'
                      : slot
                        ? 'shadow-[0_3px_0_var(--accent-primary-edge)] border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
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
                  {slot ? <TileContentView content={slot.content} className="min-w-0 max-w-full overflow-x-auto" /> : <span>—</span>}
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
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(i, 1)}
                      disabled={i === slotCount - 1 || finished}
                      aria-label={`Przenieś krok ${i + 1} niżej`}
                      className={moveButtonClass}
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
        <div className="flex w-full min-w-0 flex-wrap gap-3">
          {remaining.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => handleTileClick(tile)}
              disabled={finished}
              className="touch-manipulation shadow-[0_3px_0_var(--border-3d-edge)] transition-transform duration-100 enabled:active:shadow-[0_1px_0_var(--border-3d-edge)] motion-safe:enabled:active:translate-y-0.5 motion-reduce:transition-none min-h-11 min-w-11 max-w-full font-semibold cursor-pointer whitespace-normal break-words rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed sm:text-base"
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

// ---------------------------------------------------------------------------
// Bezpieczny renderer treści kafelka (`math`, `text`, `svg` bez dangerouslySetInnerHTML)
// ---------------------------------------------------------------------------

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'g',
  'text',
]);

const SVG_ATTR_MAP: Record<string, string> = {
  viewbox: 'viewBox',
  width: 'width',
  height: 'height',
  x: 'x',
  y: 'y',
  x1: 'x1',
  y1: 'y1',
  x2: 'x2',
  y2: 'y2',
  cx: 'cx',
  cy: 'cy',
  r: 'r',
  rx: 'rx',
  ry: 'ry',
  d: 'd',
  points: 'points',
  fill: 'fill',
  stroke: 'stroke',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  opacity: 'opacity',
  'fill-opacity': 'fillOpacity',
  'stroke-opacity': 'strokeOpacity',
  transform: 'transform',
  'text-anchor': 'textAnchor',
  'dominant-baseline': 'dominantBaseline',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'font-family': 'fontFamily',
  xmlns: 'xmlns',
  class: 'className',
  'aria-hidden': 'aria-hidden',
};

interface SafeSvgNode {
  tag: string;
  attrs: Record<string, string>;
  children: Array<SafeSvgNode | string>;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function isSafeSvgAttrValue(value: string): boolean {
  const normalized = value.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  return !(
    normalized.includes('javascript:') ||
    normalized.includes('vbscript:') ||
    normalized.includes('data:') ||
    normalized.includes('expression(') ||
    normalized.includes('url(')
  );
}

function parseSvgAttributes(rawAttrs: string): Record<string, string> | null {
  const attrs: Record<string, string> = {};
  const attrRegex = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    if (rawAttrs.slice(lastIndex, match.index).trim().length > 0) return null;
    lastIndex = attrRegex.lastIndex;

    const rawName = match[1].toLowerCase();
    if (rawName.startsWith('on') || rawName === 'style' || rawName === 'href' || rawName.endsWith(':href')) {
      return null;
    }
    const mappedName = SVG_ATTR_MAP[rawName];
    if (!mappedName) return null;

    const rawValue = decodeXmlEntities(match[2] ?? match[3] ?? '');
    if (!isSafeSvgAttrValue(rawValue)) return null;

    attrs[mappedName] = rawValue;
  }

  if (rawAttrs.slice(lastIndex).trim().length > 0) return null;
  return attrs;
}

export function parseSafeSvgMarkup(svg: string): SafeSvgNode | null {
  const trimmed = svg.trim();
  if (!trimmed || trimmed.includes('<!') || trimmed.includes('<?')) {
    return null;
  }

  const tokenRegex = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*?)(\/?)>/g;
  const stack: SafeSvgNode[] = [];
  let root: SafeSvgNode | null = null;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(trimmed)) !== null) {
    const textBetween = trimmed.slice(cursor, match.index);
    cursor = tokenRegex.lastIndex;

    if (textBetween.length > 0) {
      if (stack.length === 0) {
        if (textBetween.trim().length > 0) return null;
      } else {
        const current = stack[stack.length - 1];
        if (current.tag === 'text') {
          current.children.push(decodeXmlEntities(textBetween));
        } else if (textBetween.trim().length > 0) {
          return null;
        }
      }
    }

    const isClosing = match[1] === '/';
    const tag = match[2].toLowerCase();
    const rawAttrs = match[3] ?? '';
    const isSelfClosing = match[4] === '/';

    if (!ALLOWED_SVG_TAGS.has(tag)) return null;

    if (isClosing) {
      if (isSelfClosing || rawAttrs.trim().length > 0) return null;
      const top = stack.pop();
      if (!top || top.tag !== tag) return null;
      continue;
    }

    const attrs = parseSvgAttributes(rawAttrs);
    if (!attrs) return null;

    const node: SafeSvgNode = { tag, attrs, children: [] };
    if (stack.length === 0) {
      if (root !== null || tag !== 'svg') return null;
      root = node;
    } else {
      stack[stack.length - 1].children.push(node);
    }

    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  if (trimmed.slice(cursor).trim().length > 0) return null;
  if (stack.length !== 0) return null;
  return root;
}

function renderSafeSvgNode(node: SafeSvgNode, key: number): React.ReactElement {
  const children = node.children.map((child, idx) =>
    typeof child === 'string' ? child : renderSafeSvgNode(child, idx)
  );
  return React.createElement(node.tag, { ...node.attrs, key }, ...children);
}

/** Renderuje ustrukturyzowaną treść kafelka (`math`, `text`, `svg`). */
export function TileContentView({
  content,
  className = '',
}: {
  content: GameTileContent;
  className?: string;
}) {
  if (content.kind === 'math' || content.value.includes('$')) {
    return <MathText text={content.value} className={className} />;
  }
  if (content.kind === 'svg') {
    const parsed = parseSafeSvgMarkup(content.value);
    if (!parsed) return null;
    return (
      <span
        role="img"
        aria-label={content.ariaLabel ?? 'Ilustracja matematyczna'}
        className={`inline-flex max-w-full items-center justify-center overflow-hidden ${className}`}
      >
        {renderSafeSvgNode(parsed, 0)}
      </span>
    );
  }
  return (
    <span aria-label={content.ariaLabel} className={`inline-block ${className}`}>
      {content.value}
    </span>
  );
}
