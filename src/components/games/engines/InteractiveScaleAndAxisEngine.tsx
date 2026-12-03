'use client';

// src/components/games/engines/InteractiveScaleAndAxisEngine.tsx
// Silnik 5 (plan §3.2, gry #15–#17): wspólna rama narzędzi wizualnych w SVG.
// Tryb `balance` — waga szalkowa z obustronnymi operacjami (+5, -3, :2, -x)
// aktualizującymi na żywo wychylenie belki i wyrazy równania.
// Tryb `number_line` — oś liczbowa 1D z klikalnymi punktami i przyciskami
// precyzyjnego przesuwu ◀ / ▶.
// Tryb `xy_grid` — siatka kartezjańska z klikalnymi punktami kratowymi oraz
// kontrolkami krokowymi ◀ ▶ ▲ ▼, żeby trafienie palcem na 320px było zawsze
// bezbłędne. Pełna obsługa klawiatury, bez drag&drop.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type {
  GameRoundResult,
  ScaleAndAxisConfig,
} from '../../../types/games';
import { MathText } from '../../ui/MathText';
import { TactileButton } from '../../ui/TactileButton';
import type { EngineController } from './StepBuilderEngine';

// ---------------------------------------------------------------------------
// Tryb balance — czysta logika szalek (testowalna bez Reacta)
// ---------------------------------------------------------------------------

/** Jedna szalka: wyrażenie `x·? + c` (np. `2x + 3`). */
export interface BalanceSide {
  x: number;
  c: number;
}

export interface BalanceState {
  left: BalanceSide;
  right: BalanceSide;
}

export interface BalanceOperation {
  kind: 'add' | 'subtract' | 'multiply' | 'divide';
  x: number;
  c: number;
}

/**
 * Parsuje zapis operacji obustronnej: `+5`, `-3`, `+x`, `-2x`, `:2`, `*3`.
 * Zwraca `null` dla zapisów niepoprawnych, `:0` i `*0`.
 */
export function parseBalanceOperation(op: string): BalanceOperation | null {
  const trimmed = op.trim();
  const match = /^([+\-*/:])([+\-]?\d+(?:\.\d+)?)?(x)?$/i.exec(trimmed);
  if (!match) return null;
  const [, symbol, rawNum, hasX] = match;
  const num = rawNum === undefined || rawNum === '' || rawNum === '+' ? 1 : Number(rawNum);
  if (Number.isNaN(num)) return null;

  if (symbol === '+' || symbol === '-') {
    const kind = symbol === '+' ? 'add' : 'subtract';
    if (hasX) return { kind, x: num, c: 0 };
    return { kind, x: 0, c: num };
  }
  if (symbol === ':') {
    if (!hasX && num > 0) return { kind: 'divide', x: 0, c: num };
    return null;
  }
  if (symbol === '*') {
    if (!hasX && num > 0) return { kind: 'multiply', x: 0, c: num };
    return null;
  }
  return null;
}

/** Zapis kanoniczny operacji (do porównań z `allowedOperations`). */
export function formatBalanceOperation(op: BalanceOperation): string {
  const sign = op.kind === 'add' ? '+' : op.kind === 'subtract' ? '-' : op.kind === 'divide' ? ':' : '*';
  if (op.kind === 'add' || op.kind === 'subtract') {
    if (op.x !== 0) return `${sign}${op.x === 1 ? '' : trimNumber(op.x)}x`;
    return `${sign}${trimNumber(op.c)}`;
  }
  return `${sign}${trimNumber(op.c)}`;
}

/** Stosuje operację obustronnie — obie szalki zawsze przesuwane tak samo. */
export function applyBalanceOperation(
  state: BalanceState,
  op: BalanceOperation
): BalanceState {
  const applyToSide = (side: BalanceSide): BalanceSide => {
    if (op.kind === 'add') return { x: side.x + op.x, c: side.c + op.c };
    if (op.kind === 'subtract') return { x: side.x - op.x, c: side.c - op.c };
    if (op.kind === 'multiply') return { x: side.x * op.c, c: side.c * op.c };
    return { x: side.x / op.c, c: side.c / op.c };
  };
  return { left: applyToSide(state.left), right: applyToSide(state.right) };
}

/**
 * Wychylenie belki: dodatnie = lewa szalka cięższa.
 * Gdy podano `solutionX`, porównuje obie szalki dla tej wartości `x`.
 * Bez `solutionX`: dla równania z różnymi współczynnikami przy `x` istnieje
 * jednoznaczne rozwiązanie (belka w równowadze = `0`); przy równych
 * współczynnikach przy `x` porównuje wyrazy wolne (`left.c - right.c`).
 */
export function balanceTilt(state: BalanceState, solutionX?: number): number {
  if (typeof solutionX === 'number' && Number.isFinite(solutionX)) {
    const leftVal = state.left.x * solutionX + state.left.c;
    const rightVal = state.right.x * solutionX + state.right.c;
    const diff = leftVal - rightVal;
    return Math.abs(diff) < 1e-9 ? 0 : Number(diff.toFixed(6));
  }
  if (state.left.x !== state.right.x) {
    return 0;
  }
  const diff = state.left.c - state.right.c;
  return Math.abs(diff) < 1e-9 ? 0 : Number(diff.toFixed(6));
}

export interface BalanceOperationCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Walidacja operacji: musi być na liście `allowedOperations` (gdy podana),
 * dzielenie wymaga podzielności obu stron, odejmowanie `kx` — obecności
 * `k` przy `x` na obu szalkach.
 */
export function isBalanceOperationAllowed(
  state: BalanceState,
  op: BalanceOperation,
  allowedOperations?: string[]
): BalanceOperationCheck {
  if (allowedOperations && !allowedOperations.includes(formatBalanceOperation(op))) {
    return { allowed: false, reason: 'Operacja niedostępna w tym zadaniu.' };
  }
  if (op.kind === 'divide') {
    const divisible =
      Number.isInteger(state.left.x / op.c) &&
      Number.isInteger(state.right.x / op.c) &&
      Number.isInteger(state.left.c / op.c) &&
      Number.isInteger(state.right.c / op.c);
    if (!divisible) {
      return { allowed: false, reason: `Obie strony muszą dzielić się równo przez ${trimNumber(op.c)}.` };
    }
  }
  if (op.kind === 'subtract' && op.x > 0) {
    if (state.left.x < op.x || state.right.x < op.x) {
      return { allowed: false, reason: `Na obu szalkach musi być co najmniej ${trimNumber(op.x)}x.` };
    }
  }
  return { allowed: true };
}

/** Zapis jednej szalki jako LaTeX, np. `2x + 3` albo `-x - 4`. */
export function formatBalanceSideLatex(side: BalanceSide): string {
  const parts: string[] = [];
  if (side.x !== 0) {
    if (side.x === 1) parts.push('x');
    else if (side.x === -1) parts.push('-x');
    else parts.push(`${trimNumber(side.x)}x`);
  }
  if (side.c !== 0 || parts.length === 0) {
    const sign = side.c > 0 && parts.length > 0 ? ' + ' : side.c < 0 && parts.length > 0 ? ' - ' : '';
    const abs = parts.length > 0 ? Math.abs(side.c) : side.c;
    parts.push(`${sign}${trimNumber(abs)}`);
  }
  return parts.join('');
}

function trimNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(2)));
}

// ---------------------------------------------------------------------------
// Tryby number_line / xy_grid — czysta logika trafień
// ---------------------------------------------------------------------------

/** Przyciąga wartość do kroku osi i trzyma w granicach [min, max]. */
export function snapAxisMarker(value: number, step: number, min: number, max: number): number {
  const safeStep = step > 0 ? step : 1;
  const snapped = Math.round(value / safeStep) * safeStep;
  const rounded = Number(snapped.toFixed(6));
  return Math.min(max, Math.max(min, rounded));
}

/** Czy marker trafił w cel z tolerancją (długość na osi 1D). */
export function isAxisHit(marker: number, target: number, tolerance: number): boolean {
  return Math.abs(marker - target) <= tolerance + 1e-9;
}

/** Czy punkt trafił w cel na siatce (odległość euklidesowa z tolerancją). */
export function isGridHit(
  selected: { x: number; y: number },
  target: { x: number; y: number },
  tolerance: number
): boolean {
  return Math.hypot(selected.x - target.x, selected.y - target.y) <= tolerance + 1e-9;
}

export function clampToGrid(
  x: number,
  y: number,
  bounds: { min: number; max: number }
): { x: number; y: number } {
  return {
    x: Math.min(bounds.max, Math.max(bounds.min, Math.round(x))),
    y: Math.min(bounds.max, Math.max(bounds.min, Math.round(y))),
  };
}

/** Wynik rundy przekazywany do hosta (host ubogaca go o gameId/XP). */
export type ScaleAndAxisRoundResult = Pick<
  GameRoundResult,
  'scorePercent' | 'correctMoves' | 'wrongMoves' | 'bestCombo' | 'durationMs' | 'completedAt'
>;

// ---------------------------------------------------------------------------
// Komponent silnika
// ---------------------------------------------------------------------------

export interface InteractiveScaleAndAxisEngineProps {
  config: ScaleAndAxisConfig;
  /** Kontroler powłoki sesji (`GameEngineHost`). */
  controller?: EngineController;
  /** Wywoływane raz, gdy `targetCheck` zwróci true dla aktualnego stanu (fallback bez hosta). */
  onComplete?: (result: ScaleAndAxisRoundResult) => void;
  /** Zmiana klucza remontuje silnik („Zagraj ponownie”). */
  roundKey?: number;
}

export function InteractiveScaleAndAxisEngine(props: InteractiveScaleAndAxisEngineProps) {
  // Remont silnika przy nowej rundzie — czysty reset całego stanu.
  const { roundKey, ...innerProps } = props;
  return <ScaleAndAxisInner key={roundKey ?? 0} {...innerProps} />;
}

function ScaleAndAxisInner({
  config,
  controller,
  onComplete,
}: InteractiveScaleAndAxisEngineProps) {
  const bounds = config.bounds ?? { min: -6, max: 6 };
  const [wrongMoves, setWrongMoves] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [finished, setFinished] = useState(false);
  const startedAtRef = useRef(0);
  const completedRef = useRef(false);
  const wrongMovesRef = useRef(0);

  useEffect(() => {
    startedAtRef.current = Date.now();
    controller?.onProgress(0, 1);
  }, [controller]);

  const handleWrongMove = useCallback(
    (whyNote?: string) => {
      if (completedRef.current) return;
      wrongMovesRef.current += 1;
      setWrongMoves(wrongMovesRef.current);
      controller?.onMoveWrong(whyNote);
    },
    [controller]
  );

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFinished(true);
    setFeedback('Cel osiągnięty!');
    const finalWrongMoves = wrongMovesRef.current;
    const total = 1 + finalWrongMoves;
    controller?.onMoveCorrect();
    controller?.onProgress(1, 1);
    controller?.onFinish();
    onComplete?.({
      scorePercent: Math.round((1 / total) * 100),
      correctMoves: 1,
      wrongMoves: finalWrongMoves,
      bestCombo: finalWrongMoves === 0 ? 1 : 0,
      durationMs: Date.now() - startedAtRef.current,
      completedAt: Date.now(),
    });
  }, [controller, onComplete]);

  if (config.mode === 'balance') {
    return (
      <BalanceMode
        config={config}
        wrongMoves={wrongMoves}
        finished={finished}
        onWrongMove={handleWrongMove}
        onFinish={finish}
        feedback={feedback}
      />
    );
  }
  if (config.mode === 'number_line') {
    return (
      <NumberLineMode
        config={config}
        bounds={bounds}
        finished={finished}
        onWrongMove={handleWrongMove}
        onFinish={finish}
        feedback={feedback}
      />
    );
  }
  return (
    <CoordinateGridMode
      config={config}
      bounds={bounds}
      finished={finished}
      onWrongMove={handleWrongMove}
      onFinish={finish}
      feedback={feedback}
    />
  );
}

// ---------------------------------------------------------------------------
// Tryb A: waga algebraiczna
// ---------------------------------------------------------------------------

function BalanceMode({
  config,
  wrongMoves,
  finished,
  onWrongMove,
  onFinish,
  feedback,
}: {
  config: ScaleAndAxisConfig;
  wrongMoves: number;
  finished: boolean;
  onWrongMove: (whyNote?: string) => void;
  onFinish: () => void;
  feedback: string;
}) {
  const initial = useMemo(() => readBalanceState(config.initialState), [config.initialState]);
  const initialSolutionX = useMemo(() => {
    if (initial.left.x !== initial.right.x) {
      return (initial.right.c - initial.left.c) / (initial.left.x - initial.right.x);
    }
    return undefined;
  }, [initial]);
  const [state, setState] = useState<BalanceState>(initial);
  const [note, setNote] = useState('');
  const [lastOp, setLastOp] = useState<string | null>(null);

  const tilt = balanceTilt(state, initialSolutionX);
  const beamDeg = Math.max(-8, Math.min(8, tilt * 4));

  const operations = useMemo(() => {
    const list = config.allowedOperations ?? [];
    return list
      .map((op) => ({ raw: op, parsed: parseBalanceOperation(op) }))
      .filter((entry): entry is { raw: string; parsed: BalanceOperation } => entry.parsed !== null);
  }, [config.allowedOperations]);

  const handleOperation = useCallback(
    (raw: string, parsed: BalanceOperation) => {
      if (finished) return;
      const check = isBalanceOperationAllowed(state, parsed, config.allowedOperations);
      if (!check.allowed) {
        const reason = check.reason ?? 'Operacja niedozwolona.';
        onWrongMove(reason);
        setNote(reason);
        return;
      }
      const next = applyBalanceOperation(state, parsed);
      setNote('');
      setLastOp(raw);
      setState(next);
      if (config.targetCheck(next as unknown as Record<string, unknown>)) {
        onFinish();
      }
    },
    [finished, state, config, onFinish, onWrongMove]
  );

  const leftLatex = formatBalanceSideLatex(state.left);
  const rightLatex = formatBalanceSideLatex(state.right);

  return (
    <section aria-label="Waga algebraiczna" className="flex w-full min-w-0 flex-col gap-4">
      {config.prompt ? (
        <MathText
          text={config.prompt}
          className="text-sm font-semibold text-[var(--text-primary)] sm:text-base"
        />
      ) : null}
      <div
        className={`flex w-full min-w-0 flex-col items-center gap-1 rounded-2xl border-2 bg-[var(--bg-surface)] p-4 transition-colors motion-reduce:transition-none ${
          finished
            ? 'border-[var(--success)] bg-[var(--success)]/8'
            : note
              ? 'border-[var(--danger)] bg-[var(--danger)]/6'
              : 'border-[var(--border-subtle)]'
        }`}
      >
        <div className="relative h-28 w-full max-w-md" aria-hidden="true">
          {/* Belka z szalkami */}
          <div
            className="absolute left-1/2 top-1/2 flex w-full -translate-x-1/2 -translate-y-1/2 items-start justify-between transition-transform duration-300 motion-reduce:transition-none"
            style={{ transform: `translate(-50%, -50%) rotate(${beamDeg}deg)` }}
          >
            <ScalePan latex={leftLatex} label="Lewa szalka" highlighted={Boolean(lastOp)} solved={finished} />
            <div className="mx-1 h-2 w-8 shrink-0 self-center rounded bg-[var(--border-subtle)]" />
            <ScalePan latex={rightLatex} label="Prawa szalka" highlighted={Boolean(lastOp)} solved={finished} />
          </div>
          <div className="absolute bottom-0 left-1/2 h-10 w-1 -translate-x-1/2 rounded bg-[var(--border-subtle)]" />
          <div className="absolute bottom-0 left-1/2 h-4 w-10 -translate-x-1/2 rounded-full bg-[var(--accent-primary)]" />
        </div>
        <MathText
          text={`$${leftLatex} = ${rightLatex}$`}
          className="text-lg font-bold text-[var(--text-primary)]"
        />
        {lastOp && (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)]/15 px-2.5 py-0.5 text-xs font-extrabold text-[var(--accent-text)]">
            Zastosowano obustronnie: {lastOp}
          </span>
        )}
        <p className="text-xs font-semibold text-[var(--text-secondary)]">
          {tilt === 0
            ? 'Waga w równowadze — obie strony się równają.'
            : 'Belka wychylona — sprawdź wyrazy po obu stronach.'}
        </p>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold text-[var(--text-secondary)]">
          Operacje obustronne (wykonaj na obu szalkach naraz)
        </p>
        <div className="flex w-full min-w-0 flex-wrap gap-2">
          {operations.map(({ raw, parsed }) => {
            const check = isBalanceOperationAllowed(state, parsed, config.allowedOperations);
            return (
              <button
                key={raw}
                type="button"
                onClick={() => handleOperation(raw, parsed)}
                disabled={!check.allowed || finished}
                title={check.reason}
                aria-label={`Wykonaj obustronnie: ${raw}`}
                className="min-h-11 min-w-11 cursor-pointer rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-base font-extrabold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {raw}
              </button>
            );
          })}
          {operations.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">Brak zdefiniowanych operacji.</p>
          ) : null}
        </div>
      </div>

      <p
        aria-live="polite"
        role="status"
        className={`flex min-h-6 items-center gap-1.5 text-sm font-semibold ${
          finished
            ? 'text-[var(--success-text)]'
            : note
              ? 'text-[var(--danger-text)]'
              : 'text-[var(--text-primary)]'
        }`}
      >
        {finished ? (
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
        ) : note ? (
          <XCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
        ) : null}
        <span>{feedback || note || `Pomyłki: ${wrongMoves}`}</span>
      </p>
    </section>
  );
}

function ScalePan({
  latex,
  label,
  highlighted = false,
  solved = false,
}: {
  latex: string;
  label: string;
  highlighted?: boolean;
  solved?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
      <div className="flex h-2 w-px self-center bg-[var(--border-subtle)]" style={{ height: 24 }} />
      <div
        role="img"
        aria-label={label}
        className={`flex min-h-11 w-full max-w-36 items-center justify-center rounded-xl border-2 px-2 py-1 transition-colors motion-reduce:transition-none ${
          solved
            ? 'border-[var(--success)] bg-[var(--success)]/15'
            : highlighted
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14'
              : 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
        }`}
      >
        <MathText text={`$${latex}$`} className="text-base font-bold text-[var(--text-primary)]" />
      </div>
    </div>
  );
}

function readBalanceState(raw: Record<string, unknown>): BalanceState {
  const readSide = (value: unknown): BalanceSide => {
    const obj = (value ?? {}) as Record<string, unknown>;
    return {
      x: typeof obj.x === 'number' ? obj.x : Number(obj.x) || 0,
      c: typeof obj.c === 'number' ? obj.c : Number(obj.c) || 0,
    };
  };
  return { left: readSide(raw.left), right: readSide(raw.right) };
}

// ---------------------------------------------------------------------------
// Tryb B: oś liczbowa
// ---------------------------------------------------------------------------

const AXIS_VIEW_WIDTH = 320;
const AXIS_VIEW_HEIGHT = 96;
const AXIS_PAD_X = 24;

function NumberLineMode({
  config,
  bounds,
  finished,
  onWrongMove,
  onFinish,
  feedback,
}: {
  config: ScaleAndAxisConfig;
  bounds: { min: number; max: number };
  finished: boolean;
  onWrongMove: (whyNote?: string) => void;
  onFinish: () => void;
  feedback: string;
}) {
  const step = readNumber(config.initialState.step, 0.5);
  const [marker, setMarker] = useState(() =>
    snapAxisMarker(readNumber(config.initialState.marker, bounds.min), step, bounds.min, bounds.max)
  );
  const [localFeedback, setLocalFeedback] = useState('');

  const tickCount = Math.round((bounds.max - bounds.min) / step);
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => bounds.min + i * step);
  const markerPercent = ((marker - bounds.min) / (bounds.max - bounds.min)) * 100;

  const handleTickClick = useCallback(
    (value: number) => {
      if (finished) return;
      setMarker(value);
      if (config.targetCheck({ marker: value })) {
        setLocalFeedback('');
        onFinish();
      } else {
        const msg = 'To jeszcze nie ta pozycja — przesuń znacznik i spróbuj ponownie.';
        setLocalFeedback(msg);
        onWrongMove(msg);
      }
    },
    [finished, config, onFinish, onWrongMove]
  );

  const nudge = useCallback(
    (delta: number) => {
      if (finished) return;
      setLocalFeedback('');
      setMarker((prev) => snapAxisMarker(prev + delta, step, bounds.min, bounds.max));
    },
    [finished, step, bounds.min, bounds.max]
  );

  const handleCheckPosition = useCallback(() => {
    if (finished) return;
    if (config.targetCheck({ marker })) {
      setLocalFeedback('');
      onFinish();
    } else {
      const msg = 'To jeszcze nie ta pozycja — przesuń znacznik i spróbuj ponownie.';
      setLocalFeedback(msg);
      onWrongMove(msg);
    }
  }, [finished, config, marker, onFinish, onWrongMove]);

  const labelFor = (value: number) => (Number.isInteger(value) ? String(value) : trimNumber(value));

  return (
    <section aria-label="Oś liczbowa" className="flex w-full min-w-0 flex-col gap-4">
      {config.prompt ? (
        <MathText
          text={config.prompt}
          className="text-sm font-semibold text-[var(--text-primary)] sm:text-base"
        />
      ) : null}
      <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
        <svg
          viewBox={`0 0 ${AXIS_VIEW_WIDTH} ${AXIS_VIEW_HEIGHT}`}
          className="h-auto min-h-[96px] w-full"
          role="img"
          aria-label={`Oś liczbowa od ${bounds.min} do ${bounds.max}, znacznik na ${labelFor(marker)}`}
        >
          <line
            x1={AXIS_PAD_X}
            y1={48}
            x2={AXIS_VIEW_WIDTH - AXIS_PAD_X}
            y2={48}
            stroke="var(--border-subtle)"
            strokeWidth={2}
          />
          {ticks.map((tick) => {
            const x = AXIS_PAD_X + ((tick - bounds.min) / (bounds.max - bounds.min)) * (AXIS_VIEW_WIDTH - 2 * AXIS_PAD_X);
            const isHit = tick === marker;
            return (
              <g key={tick}>
                <line
                  x1={x}
                  y1={isHit ? 38 : 42}
                  x2={x}
                  y2={54}
                  stroke={isHit ? 'var(--accent-primary)' : 'var(--border-subtle)'}
                  strokeWidth={isHit ? 3 : 2}
                />
                <text
                  x={x}
                  y={74}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="var(--text-secondary)"
                >
                  {labelFor(tick)}
                </text>
                {/* Hitbox dotykowy >= 44×44 px */}
                <circle
                  cx={x}
                  cy={48}
                  r={24}
                  fill="transparent"
                  className={finished ? 'cursor-default' : 'cursor-pointer'}
                  onClick={() => handleTickClick(tick)}
                >
                  <title>Ustaw znacznik na {labelFor(tick)}</title>
                </circle>
              </g>
            );
          })}
          <circle
            cx={AXIS_PAD_X + (markerPercent / 100) * (AXIS_VIEW_WIDTH - 2 * AXIS_PAD_X)}
            cy={48}
            r={7}
            fill="var(--accent-primary)"
            stroke="var(--bg-surface)"
            strokeWidth={2}
          />
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => nudge(-step)}
          disabled={finished || marker <= bounds.min}
          aria-label={`Przesuń znacznik w lewo o ${labelFor(step)}`}
          className="min-h-11 min-w-11 cursor-pointer rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-base font-extrabold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ◀
        </button>
        <span
          aria-live="polite"
          className="min-w-16 rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-center text-base font-extrabold text-[var(--text-primary)]"
        >
          {labelFor(marker)}
        </span>
        <button
          type="button"
          onClick={() => nudge(step)}
          disabled={finished || marker >= bounds.max}
          aria-label={`Przesuń znacznik w prawo o ${labelFor(step)}`}
          className="min-h-11 min-w-11 cursor-pointer rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-base font-extrabold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ▶
        </button>
        <TactileButton
          size="md"
          onClick={handleCheckPosition}
          disabled={finished}
        >
          Sprawdź pozycję
        </TactileButton>
        <p
          aria-live="polite"
          role="status"
          className={`flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold ${
            finished
              ? 'text-[var(--success-text)]'
              : localFeedback
                ? 'text-[var(--danger-text)]'
                : 'text-[var(--text-primary)]'
          }`}
        >
          {finished ? (
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          ) : localFeedback ? (
            <XCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          ) : null}
          <span>
            {feedback || localFeedback || 'Kliknij punkt na osi albo przesuwaj znacznik strzałkami i zatwierdź.'}
          </span>
        </p>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Tryb C: siatka kartezjańska
// ---------------------------------------------------------------------------

export const GRID_VIEW_SIZE = 320;
export const GRID_PAD = 28;

/** Przelicza współrzędną `x` układu kartezjańskiego na pozycję SVG (dodatnie `x` w prawo). */
export function gridXToSvg(
  x: number,
  bounds: { min: number; max: number },
  viewSize = GRID_VIEW_SIZE,
  pad = GRID_PAD
): number {
  const span = bounds.max - bounds.min || 1;
  const cell = (viewSize - 2 * pad) / span;
  return pad + (x - bounds.min) * cell;
}

/** Przelicza współrzędną `y` układu kartezjańskiego na pozycję SVG (dodatnie `y` w górę). */
export function gridYToSvg(
  y: number,
  bounds: { min: number; max: number },
  viewSize = GRID_VIEW_SIZE,
  pad = GRID_PAD
): number {
  const span = bounds.max - bounds.min || 1;
  const cell = (viewSize - 2 * pad) / span;
  return pad + (bounds.max - y) * cell;
}

function CoordinateGridMode({
  config,
  bounds,
  finished,
  onWrongMove,
  onFinish,
  feedback,
}: {
  config: ScaleAndAxisConfig;
  bounds: { min: number; max: number };
  finished: boolean;
  onWrongMove: (whyNote?: string) => void;
  onFinish: () => void;
  feedback: string;
}) {
  const [point, setPoint] = useState(() => ({
    x: readNumber(config.initialState.x, 0),
    y: readNumber(config.initialState.y, 0),
  }));
  const [localFeedback, setLocalFeedback] = useState('');
  const span = bounds.max - bounds.min;

  const latticePoints = useMemo(() => {
    const pts: Array<{ x: number; y: number }> = [];
    for (let x = bounds.min; x <= bounds.max; x += 1) {
      for (let y = bounds.min; y <= bounds.max; y += 1) {
        pts.push({ x, y });
      }
    }
    return pts;
  }, [bounds.min, bounds.max]);

  const handlePointSelect = useCallback(
    (x: number, y: number) => {
      if (finished) return;
      setPoint({ x, y });
      if (config.targetCheck({ x, y })) {
        setLocalFeedback('');
        onFinish();
      } else {
        const msg = 'To jeszcze nie ten punkt — przesuń znacznik i spróbuj ponownie.';
        setLocalFeedback(msg);
        onWrongMove(msg);
      }
    },
    [finished, config, onFinish, onWrongMove]
  );

  const nudge = useCallback(
    (dx: number, dy: number) => {
      if (finished) return;
      setLocalFeedback('');
      setPoint((prev) => clampToGrid(prev.x + dx, prev.y + dy, bounds));
    },
    [finished, bounds]
  );

  const handleCheckPosition = useCallback(() => {
    if (finished) return;
    if (config.targetCheck({ x: point.x, y: point.y })) {
      setLocalFeedback('');
      onFinish();
    } else {
      const msg = 'To jeszcze nie ten punkt — przesuń znacznik i spróbuj ponownie.';
      setLocalFeedback(msg);
      onWrongMove(msg);
    }
  }, [finished, config, point, onFinish, onWrongMove]);

  const referencePoints = config.referencePoints ?? [];
  const referenceDescription =
    referencePoints.length > 0
      ? ` Punkty odniesienia: ${referencePoints.map((pt) => `${pt.label}(${pt.x}, ${pt.y})`).join(', ')}.`
      : '';

  return (
    <section aria-label="Układ współrzędnych" className="flex w-full min-w-0 flex-col gap-4">
      {config.prompt ? (
        <MathText
          text={config.prompt}
          className="text-sm font-semibold text-[var(--text-primary)] sm:text-base"
        />
      ) : null}
      <div className="mx-auto w-full max-w-sm min-w-0">
        <svg
          viewBox={`0 0 ${GRID_VIEW_SIZE} ${GRID_VIEW_SIZE}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Siatka współrzędnych od ${bounds.min} do ${bounds.max}.${referenceDescription} Zaznaczony punkt: (${point.x}, ${point.y}).`}
        >
          {/* Kratka */}
          {Array.from({ length: span + 1 }, (_, i) => bounds.min + i).map((v) => (
            <g key={`grid-${v}`}>
              <line
                x1={gridXToSvg(v, bounds)}
                y1={GRID_PAD}
                x2={gridXToSvg(v, bounds)}
                y2={GRID_VIEW_SIZE - GRID_PAD}
                stroke="var(--border-subtle)"
                strokeWidth={1}
              />
              <line
                x1={GRID_PAD}
                y1={gridYToSvg(v, bounds)}
                x2={GRID_VIEW_SIZE - GRID_PAD}
                y2={gridYToSvg(v, bounds)}
                stroke="var(--border-subtle)"
                strokeWidth={1}
              />
            </g>
          ))}
          {/* Osie */}
          <line
            x1={GRID_PAD}
            y1={gridYToSvg(0, bounds)}
            x2={GRID_VIEW_SIZE - GRID_PAD}
            y2={gridYToSvg(0, bounds)}
            stroke="var(--text-secondary)"
            strokeWidth={2}
          />
          <line
            x1={gridXToSvg(0, bounds)}
            y1={GRID_PAD}
            x2={gridXToSvg(0, bounds)}
            y2={GRID_VIEW_SIZE - GRID_PAD}
            stroke="var(--text-secondary)"
            strokeWidth={2}
          />
          {/* Etykiety osi X i Y co 2 jednostki */}
          {Array.from({ length: span + 1 }, (_, i) => bounds.min + i)
            .filter((v) => v !== 0 && v % 2 === 0)
            .map((v) => (
              <g key={`tick-label-${v}`}>
                <text
                  x={gridXToSvg(v, bounds)}
                  y={gridYToSvg(0, bounds) + 12}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={600}
                  fill="var(--text-secondary)"
                >
                  {v}
                </text>
                <text
                  x={gridXToSvg(0, bounds) - 7}
                  y={gridYToSvg(v, bounds) + 3}
                  textAnchor="end"
                  fontSize={9}
                  fontWeight={600}
                  fill="var(--text-secondary)"
                >
                  {v}
                </text>
              </g>
            ))}
          {/* Łamana łącząca punkty referencyjne (np. A-B-C) */}
          {referencePoints.length >= 2 ? (
            <polyline
              points={referencePoints
                .map((pt) => `${gridXToSvg(pt.x, bounds)},${gridYToSvg(pt.y, bounds)}`)
                .join(' ')}
              fill="none"
              stroke="var(--accent-text)"
              strokeWidth={2}
              strokeDasharray="4 3"
              opacity={0.7}
            />
          ) : null}
          {/* Punkty referencyjne (np. A, B, C) */}
          {referencePoints.map((pt) => {
            const cx = gridXToSvg(pt.x, bounds);
            const cy = gridYToSvg(pt.y, bounds);
            const labelY = cy - 9 < GRID_PAD ? cy + 15 : cy - 9;
            return (
              <g key={`ref-${pt.label}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={5.5}
                  fill="var(--text-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                />
                <text
                  x={cx}
                  y={labelY}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={800}
                  fill="var(--text-primary)"
                >
                  {`${pt.label}(${pt.x},${pt.y})`}
                </text>
              </g>
            );
          })}
          {/* Klikalne punkty kratowe (hitbox >= 44×44 px) */}
          {latticePoints.map(({ x, y }) => (
            <circle
              key={`hit-${x},${y}`}
              cx={gridXToSvg(x, bounds)}
              cy={gridYToSvg(y, bounds)}
              r={24}
              fill="transparent"
              className={finished ? 'cursor-default' : 'cursor-pointer'}
              onClick={() => handlePointSelect(x, y)}
            >
              <title>{`(${x}, ${y})`}</title>
            </circle>
          ))}
          {/* Zaznaczony punkt */}
          <circle
            cx={gridXToSvg(point.x, bounds)}
            cy={gridYToSvg(point.y, bounds)}
            r={7}
            fill="var(--accent-primary)"
            stroke="var(--bg-surface)"
            strokeWidth={2}
          />
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="sr-only" aria-live="polite">
          Zaznaczony punkt: x równy {point.x}, y równy {point.y}. {feedback || localFeedback}
        </span>
        <span className="rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-base font-extrabold text-[var(--text-primary)]">
          ({point.x}, {point.y})
        </span>
        <button
          type="button"
          onClick={() => nudge(-1, 0)}
          disabled={finished || point.x <= bounds.min}
          aria-label="Przesuń punkt w lewo"
          className="min-h-11 min-w-11 cursor-pointer rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base font-extrabold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ◀
        </button>
        <button
          type="button"
          onClick={() => nudge(1, 0)}
          disabled={finished || point.x >= bounds.max}
          aria-label="Przesuń punkt w prawo"
          className="min-h-11 min-w-11 cursor-pointer rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base font-extrabold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ▶
        </button>
        <button
          type="button"
          onClick={() => nudge(0, 1)}
          disabled={finished || point.y >= bounds.max}
          aria-label="Przesuń punkt w górę"
          className="min-h-11 min-w-11 cursor-pointer rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base font-extrabold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ▲
        </button>
        <button
          type="button"
          onClick={() => nudge(0, -1)}
          disabled={finished || point.y <= bounds.min}
          aria-label="Przesuń punkt w dół"
          className="min-h-11 min-w-11 cursor-pointer rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base font-extrabold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ▼
        </button>
        <TactileButton
          size="md"
          onClick={handleCheckPosition}
          disabled={finished}
        >
          Sprawdź pozycję
        </TactileButton>
      </div>
      <p
        aria-live="polite"
        role="status"
        className={`flex min-h-6 items-center justify-center gap-1.5 text-center text-sm font-semibold ${
          finished
            ? 'text-[var(--success-text)]'
            : localFeedback
              ? 'text-[var(--danger-text)]'
              : 'text-[var(--text-primary)]'
        }`}
      >
        {finished ? (
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
        ) : localFeedback ? (
          <XCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
        ) : null}
        <span>
          {feedback || localFeedback || 'Kliknij punkt kratowy albo przesuwaj znacznik strzałkami i zatwierdź.'}
        </span>
      </p>
    </section>
  );
}

function readNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
