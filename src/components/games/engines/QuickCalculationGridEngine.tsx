'use client';

// src/components/games/engines/QuickCalculationGridEngine.tsx
// Silnik 6 (plan §3.2, gry #18–#20): plansza 3×3 (9 kafli) lub 3×4 (12 kafli)
// z celem u góry (np. „Zaznacz wszystkie liczby podzielne przez 3”).
// Wielokrotny wybór z licznikiem „Znaleziono X z Y”. Tryb `instantFeedback`
// ocenia każde dotknięcie od razu; tryb zbiorczy czeka na `Sprawdź`.
// Stan zaznaczenia rozpoznawalny bez koloru: obramowanie + ikona (check/x).
// Podpowiedź (note) pochkazuje się po rundzie dla pomyłek i pominiętych celów.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type {
  GameRoundResult,
  QuickCalculationGridConfig,
} from '../../../types/games';
import { MathText } from '../../ui/MathText';
import { TactileButton } from '../../ui/TactileButton';
import type { GameEngineRoundController as EngineController } from './gameEngineTypes';
import { TileContentView } from './StepTileContent';

// ---------------------------------------------------------------------------
// Czyste funkcje pomocnicze (testowalne bez Reacta)
// ---------------------------------------------------------------------------

export interface GridTile {
  id: string;
  content: QuickCalculationGridConfig['tiles'][number]['content'];
  isTarget: boolean;
  note?: string;
}

/** Układ planszy: 9 kafli = 3×3, 12 kafli = 3×4, inne długości = 3 kolumny. */
export function gridLayoutFor(count: number): {
  cols: 3;
  rows: number;
  preset: '3x3' | '3x4' | 'custom';
} {
  if (count === 9) return { cols: 3, rows: 3, preset: '3x3' };
  if (count === 12) return { cols: 3, rows: 4, preset: '3x4' };
  return { cols: 3, rows: Math.max(1, Math.ceil(count / 3)), preset: 'custom' };
}

export interface ComboState {
  current: number;
  best: number;
}

/** Aktualizuje licznik aktualnego i najlepszego combo (pomyłka zeruje tylko `current`). */
export function recordComboMove(state: ComboState, isCorrect: boolean): ComboState {
  if (!isCorrect) {
    return { current: 0, best: state.best };
  }
  const current = state.current + 1;
  return { current, best: Math.max(state.best, current) };
}

/** Wylicza docelową liczbę celów do znalezienia (`min(targetCount, liczba celów)`). */
export function resolveExpectedTargetCount(
  tiles: ReadonlyArray<Pick<GridTile, 'isTarget'>>,
  targetCount?: number
): number {
  const totalTargets = tiles.filter((tile) => tile.isTarget).length;
  if (typeof targetCount !== 'number' || !Number.isFinite(targetCount)) {
    return totalTargets;
  }
  return Math.max(0, Math.min(targetCount, totalTargets));
}

export interface GridSelectionEvaluation {
  /** Zaznaczone kafle, które są celami. */
  correctIds: string[];
  /** Zaznaczone kafle, które celami nie są. */
  wrongIds: string[];
  /** Cele niezaznaczone. */
  missedIds: string[];
  /** Wszystkie wymagane cele znalezione i zero pomyłek. */
  isComplete: boolean;
}

/** Ocena zaznaczenia względem kafli-celów oraz opcjonalnego `targetCount`. */
export function evaluateGridSelection(
  tiles: ReadonlyArray<Pick<GridTile, 'id' | 'isTarget'>>,
  selectedIds: ReadonlySet<string>,
  targetCount?: number
): GridSelectionEvaluation {
  const correctIds: string[] = [];
  const wrongIds: string[] = [];
  const missedIds: string[] = [];
  for (const tile of tiles) {
    const selected = selectedIds.has(tile.id);
    if (selected && tile.isTarget) correctIds.push(tile.id);
    else if (selected && !tile.isTarget) wrongIds.push(tile.id);
    else if (!selected && tile.isTarget) missedIds.push(tile.id);
  }
  const expectedCount = resolveExpectedTargetCount(tiles, targetCount);
  return {
    correctIds,
    wrongIds,
    missedIds,
    isComplete:
      wrongIds.length === 0 &&
      correctIds.length >= expectedCount &&
      (expectedCount > 0 || correctIds.length > 0),
  };
}

/** Wynik rundy przekazywany do hosta (host ubogaca go o gameId/XP). */
export type QuickCalculationGridRoundResult = Pick<
  GameRoundResult,
  'scorePercent' | 'correctMoves' | 'wrongMoves' | 'bestCombo' | 'durationMs' | 'completedAt'
>;

// ---------------------------------------------------------------------------
// Komponent silnika
// ---------------------------------------------------------------------------

export interface QuickCalculationGridEngineProps {
  config: QuickCalculationGridConfig;
  /** Kontroler powłoki sesji (`GameEngineHost`). */
  controller?: EngineController;
  /** Wywoływane raz, gdy wszystkie cele zostały znalezione bez pomyłek aktywnych (fallback bez hosta). */
  onComplete?: (result: QuickCalculationGridRoundResult) => void;
  /** Zmiana klucza remontuje silnik („Zagraj ponownie”). */
  roundKey?: number;
}

type TileVisualState = 'idle' | 'selected' | 'correct' | 'wrong';

export function QuickCalculationGridEngine(props: QuickCalculationGridEngineProps) {
  // Remont silnika przy nowej rundzie — czysty reset całego stanu.
  const { roundKey, ...innerProps } = props;
  return <QuickGridInner key={roundKey ?? 0} {...innerProps} />;
}

function QuickGridInner({
  config,
  controller,
  onComplete,
}: QuickCalculationGridEngineProps) {
  const layout = useMemo(() => gridLayoutFor(config.tiles.length), [config.tiles.length]);
  const expectedCount = useMemo(
    () => resolveExpectedTargetCount(config.tiles, config.targetCount),
    [config.tiles, config.targetCount]
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [wrongFlashId, setWrongFlashId] = useState<string | null>(null);
  const [wrongMoves, setWrongMoves] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState<'neutral' | 'correct' | 'wrong'>('neutral');
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const startedAtRef = useRef(0);
  const completedRef = useRef(false);
  const comboRef = useRef<ComboState>({ current: 0, best: 0 });
  const wrongMovesRef = useRef(0);
  const scoredTargetIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  const foundCount = useMemo(
    () => config.tiles.filter((tile) => tile.isTarget && selectedIds.has(tile.id)).length,
    [config.tiles, selectedIds]
  );

  useEffect(() => {
    controller?.onProgress(Math.min(foundCount, expectedCount), expectedCount);
  }, [controller, foundCount, expectedCount]);

  const finish = useCallback(
    (finalCorrect: number, finalWrong: number, bestCombo: number) => {
      if (completedRef.current) return;
      completedRef.current = true;
      setFinished(true);
      setWrongFlashId(null);
      setFeedbackTone('correct');
      setFeedback(`Wszystkie cele znalezione: ${Math.min(finalCorrect, expectedCount)} z ${expectedCount}.`);
      const total = finalCorrect + finalWrong;
      controller?.onProgress(expectedCount, expectedCount);
      controller?.onFinish();
      onComplete?.({
        scorePercent: total === 0 ? 100 : Math.round((finalCorrect / total) * 100),
        correctMoves: finalCorrect,
        wrongMoves: finalWrong,
        bestCombo,
        durationMs: Date.now() - startedAtRef.current,
        completedAt: Date.now(),
      });
    },
    [controller, onComplete, expectedCount]
  );

  const handleToggle = useCallback(
    (tile: GridTile) => {
      if (finished) return;
      const isLocked = config.instantFeedback && tile.isTarget && selectedIds.has(tile.id);
      if (isLocked) return;

      setChecked(false);
      setFeedback('');
      setFeedbackTone('neutral');
      setWrongFlashId(null);

      if (config.instantFeedback) {
        const next = new Set(selectedIds);
        if (next.has(tile.id)) {
          next.delete(tile.id);
          setSelectedIds(next);
          return;
        }
        next.add(tile.id);
        setSelectedIds(next);
        if (tile.isTarget) {
          comboRef.current = recordComboMove(comboRef.current, true);
          controller?.onMoveCorrect();
          const found = config.tiles.filter((t) => t.isTarget && next.has(t.id)).length;
          if (found >= expectedCount) {
            finish(found, wrongMovesRef.current, comboRef.current.best);
          } else {
            setFeedbackTone('correct');
            setFeedback(
              tile.note
                ? `Dobrze! ${tile.note} (${found}/${expectedCount})`
                : `Dobrze! Znaleziono ${found} z ${expectedCount}.`
            );
          }
        } else {
          comboRef.current = recordComboMove(comboRef.current, false);
          wrongMovesRef.current += 1;
          setWrongMoves(wrongMovesRef.current);
          setWrongFlashId(tile.id);
          const whyNote = tile.note ?? 'To nie jest ten rodzaj. Poszukaj dalej.';
          setFeedbackTone('wrong');
          setFeedback(whyNote);
          controller?.onMoveWrong(whyNote);
        }
        return;
      }

      // Tryb zbiorczy: zwykłe przełączanie.
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(tile.id)) next.delete(tile.id);
        else next.add(tile.id);
        return next;
      });
    },
    [finished, config.instantFeedback, config.tiles, expectedCount, selectedIds, controller, finish]
  );

  const handleCheck = useCallback(() => {
    const evaluation = evaluateGridSelection(config.tiles, selectedIds, expectedCount);
    setChecked(true);

    const newCorrectIds = evaluation.correctIds.filter(
      (id) => !scoredTargetIdsRef.current.has(id)
    );
    const hasWrong = evaluation.wrongIds.length > 0;
    for (let i = 0; i < newCorrectIds.length; i += 1) {
      const id = newCorrectIds[i];
      scoredTargetIdsRef.current.add(id);
      comboRef.current = recordComboMove(comboRef.current, true);
      controller?.onMoveCorrect(
        hasWrong || i < newCorrectIds.length - 1 ? { skipHaptic: true } : undefined
      );
    }

    if (hasWrong) {
      comboRef.current = recordComboMove(comboRef.current, false);
      wrongMovesRef.current += evaluation.wrongIds.length;
      setWrongMoves(wrongMovesRef.current);
      const wrongMessage = `${evaluation.wrongIds.length} ${evaluation.wrongIds.length === 1 ? 'pomyłka' : 'pomyłki'}, poprawione. Znaleziono ${Math.min(evaluation.correctIds.length, expectedCount)} z ${expectedCount}.`;
      // Host liczy jeden błąd na każde wywołanie — raportuj każdą pomyłkę, jak `wrongMovesRef` wyżej.
      for (let i = 0; i < evaluation.wrongIds.length; i += 1) {
        controller?.onMoveWrong(wrongMessage, i > 0 ? { skipHaptic: true } : undefined);
      }
      // W trybie zbiorczym pomyłki zostają odznaczone, trafienia zablokowane.
      setSelectedIds((prev) => {
        const next = new Set(prev);
        evaluation.wrongIds.forEach((id) => next.delete(id));
        return next;
      });
      setFeedbackTone('wrong');
      setFeedback(wrongMessage);
      return;
    }

    if (evaluation.isComplete) {
      finish(
        Math.min(evaluation.correctIds.length, expectedCount),
        wrongMovesRef.current,
        comboRef.current.best
      );
      return;
    }

    const remainingNeeded = Math.max(0, expectedCount - evaluation.correctIds.length);
    setFeedback(
      `Brakuje jeszcze ${remainingNeeded} ${remainingNeeded === 1 ? 'celu' : 'celów'}.`
    );
  }, [config.tiles, selectedIds, expectedCount, controller, finish]);

  const visualState = (tile: GridTile): TileVisualState => {
    if (config.instantFeedback || checked || finished) {
      if (tile.isTarget && selectedIds.has(tile.id)) return 'correct';
      if ((checked || tile.id === wrongFlashId) && !tile.isTarget && selectedIds.has(tile.id)) {
        return 'wrong';
      }
    }
    return selectedIds.has(tile.id) ? 'selected' : 'idle';
  };

  return (
    <section
      aria-label="Siatka szybkiego liczenia"
      className="flex w-full min-w-0 flex-col [overflow-wrap:anywhere] gap-3"
    >
      <MathText
        text={config.instruction}
        className="text-sm font-semibold text-[var(--text-primary)] sm:text-base"
      />
      <p className="self-start rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-bold tabular-nums shadow-[0_2px_0_var(--border-3d-edge)] text-[var(--text-secondary)]">
        Znaleziono {Math.min(foundCount, expectedCount)} z {expectedCount}
      </p>

      {/* Stała wysokość kafelków (h-[78px]) gwarantuje brak przesunięcia planszy po odpowiedzi */}
      <div
        className="grid w-full min-w-0 gap-x-1.5 gap-y-3 pb-1 sm:gap-x-3"
        style={{ gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))` }}
        role="group"
        aria-label={`Kafle, ${layout.cols} kolumny`}
      >
        {config.tiles.map((tile) => {
          const state = visualState(tile);
          const isLocked =
            finished || (config.instantFeedback && tile.isTarget && selectedIds.has(tile.id));
          return (
            <button
              key={tile.id}
              type="button"
              role="checkbox"
              aria-checked={selectedIds.has(tile.id)}
              onClick={() => handleToggle(tile)}
              disabled={isLocked}
              aria-label={
                `${tile.content.ariaLabel ?? tile.content.value}` +
                (state === 'correct' ? ': trafienie' : '') +
                (state === 'wrong' ? ': pomyłka' : '')
              }
              className={`flex h-[78px] w-full min-w-0 cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border-2 px-1 text-center tabular-nums shadow-[0_3px_0_var(--cell-edge)] transition-transform duration-100 enabled:active:shadow-[0_1px_0_var(--cell-edge)] motion-safe:enabled:active:translate-y-0.5 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] disabled:cursor-not-allowed ${
                state === 'correct'
                  ? '[--cell-edge:var(--success-edge)] border-[var(--success)] bg-[var(--success)]/12'
                  : state === 'wrong'
                    ? '[--cell-edge:var(--danger-edge)] border-[var(--danger)] bg-[var(--danger)]/12'
                    : state === 'selected'
                      ? '[--cell-edge:var(--accent-primary-edge)] border-[var(--accent-primary)] bg-[var(--accent-primary)]/14'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] [--cell-edge:var(--border-3d-edge)] hover:border-[var(--accent-primary)]'
              }`}
            >
              <SelectionMark state={state} />
              <TileContentView
                content={tile.content}
                className="min-w-0 max-w-full overflow-auto text-xs min-[390px]:text-sm font-bold text-[var(--text-primary)] sm:text-base"
              />
            </button>
          );
        })}
      </div>

      {/* Wydzielony, stały obszar komentarza pod siatką — nie przesuwa kafli */}
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        {!config.instantFeedback ? (
          <TactileButton
            size="md" className="w-full min-w-0 touch-manipulation sm:w-auto"
            onClick={handleCheck}
            disabled={finished || selectedIds.size === 0}
          >
            Sprawdź zaznaczenie
          </TactileButton>
        ) : null}
        <p
          aria-live="polite"
          role="status"
          className={`flex min-h-[2.5rem] min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold ${
            feedbackTone === 'correct'
              ? 'text-[var(--success-text)]'
              : feedbackTone === 'wrong'
                ? 'text-[var(--danger-text)]'
                : 'text-[var(--text-primary)]'
          }`}
        >
          {feedbackTone === 'correct' && (
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          )}
          {feedbackTone === 'wrong' && (
            <XCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback || `Pomyłki: ${wrongMoves}`}</span>
        </p>
      </div>
    </section>
  );
}

/** Ikona stanu — stan rozpoznawalny bez koloru (kształt + kontrast). */
function SelectionMark({ state }: { state: TileVisualState }) {
  if (state === 'correct') {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
        <path d="M3 8.5 6.5 12 13 4.5" stroke="var(--success)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (state === 'wrong') {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
        <path d="M4 4l8 8M12 4l-8 8" stroke="var(--danger)" strokeWidth={2.5} strokeLinecap="round" />
      </svg>
    );
  }
  if (state === 'selected') {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
        <circle cx={8} cy={8} r={5.5} stroke="var(--accent-primary)" strokeWidth={2.5} />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
      <circle cx={8} cy={8} r={5.5} stroke="var(--border-control)" strokeWidth={2} />
    </svg>
  );
}
