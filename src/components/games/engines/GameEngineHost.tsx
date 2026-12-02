'use client';

// src/components/games/engines/GameEngineHost.tsx
// Wspólna powłoka sesji gry (plan §3.1): etapy rundy, HUD (pasek postępu,
// wynik, combo), dźwięki, brak utraty serc oraz ekran podsumowania rundy.
// Zasady wspólne: 0 utraty serc (błąd resetuje wyłącznie combo), punktacja
// przez `getComboMultiplier`, treść kafelków przez `GameTile` (MathText/mini-SVG).

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { motion } from 'motion/react';
import type {
  GameEngineType,
  GameRoundResult,
  GameSessionStage,
  GameTileContent,
  MemoryMatchConfig,
  PairConnectConfig,
  SpeedSwipeConfig,
} from '../../../types/games';
import { getComboMultiplier } from '../../../lib/gamification';
import { soundEngine } from '../../../services/audio/soundEngine';
import { MathText } from '../../ui/MathText';
import { TactileButton } from '../../ui/TactileButton';
import { useHydrationSafeReducedMotion } from '../../../lib/useHydrationSafeReducedMotion';
import { MemoryMatchEngine } from './MemoryMatchEngine';
import { SpeedSwipeEngine } from './SpeedSwipeEngine';
import { PairConnectEngine } from './PairConnectEngine';

// ---------------------------------------------------------------------------
// Współdzielone czyste funkcje pomocnicze (używane też przez silniki i testy)
// ---------------------------------------------------------------------------

/** Deterministyczny generator liczb pseudolosowych (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tasowanie Fishera–Yatesa bez mutacji wejścia. */
export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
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
 * Minimalna sanitacja mini-SVG z paczek treści (zaufane źródło Storage,
 * ale obronnie usuwamy skrypty i procedury obsługi zdarzeń).
 */
export function sanitizeGameSvg(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script\s*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

/** Renderuje ustrukturyzowaną treść kafelka: `math` (KaTeX), `text` lub `svg`. */
export function GameTile({
  content,
  className = '',
}: {
  content: GameTileContent;
  className?: string;
}) {
  if (content.kind === 'math') {
    return <MathText text={content.value} className={className} />;
  }
  if (content.kind === 'svg') {
    return (
      <span
        role="img"
        aria-label={content.ariaLabel ?? 'Ilustracja matematyczna'}
        className={`inline-flex max-w-full items-center justify-center overflow-hidden ${className}`}
        dangerouslySetInnerHTML={{ __html: sanitizeGameSvg(content.value) }}
      />
    );
  }
  return (
    <span aria-label={content.ariaLabel} className={`inline-block ${className}`}>
      {content.value}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Punktacja rundy (czysta funkcja — testowalna bez Reacta)
// ---------------------------------------------------------------------------

export const GAME_XP_PER_CORRECT_MOVE = 4;
export const GAME_COINS_PER_CORRECT_MOVE = 1;

export function computeRoundResult(params: {
  gameId: string;
  engineType: GameEngineType;
  chapterId?: string;
  correctMoves: number;
  wrongMoves: number;
  bestCombo: number;
  startedAt: number;
  completedAt: number;
}): GameRoundResult {
  const totalMoves = params.correctMoves + params.wrongMoves;
  const scorePercent =
    totalMoves === 0
      ? 100
      : Math.round((params.correctMoves / totalMoves) * 100);
  const xpEarned = Math.round(
    params.correctMoves *
      GAME_XP_PER_CORRECT_MOVE *
      getComboMultiplier(params.bestCombo)
  );
  return {
    gameId: params.gameId,
    engineType: params.engineType,
    chapterId: params.chapterId,
    scorePercent,
    correctMoves: params.correctMoves,
    wrongMoves: params.wrongMoves,
    bestCombo: params.bestCombo,
    durationMs: Math.max(0, params.completedAt - params.startedAt),
    completedAt: params.completedAt,
    xpEarned,
    coinsEarned: params.correctMoves * GAME_COINS_PER_CORRECT_MOVE,
  };
}

// ---------------------------------------------------------------------------
// Kontrakt powłoki ⇄ silnik
// ---------------------------------------------------------------------------

/** Zdarzenia, które silnik raportuje do hosta podczas rundy. */
export interface GameEngineRoundController {
  /** Poprawny ruch (dopasowana para / poprawna decyzja). */
  onMoveCorrect(): void;
  /** Błąd — resetuje combo, nie zabiera serc. `whyNote` to 1-zdaniowe wyjaśnienie. */
  onMoveWrong(whyNote?: string): void;
  /** Aktualizacja paska postępu (ukończone / docelowe ruchy). */
  onProgress(completed: number, total: number): void;
  /** Koniec rundy — host przechodzi do podsumowania i liczy wynik. */
  onFinish(): void;
}

export interface GameEngineHostBaseProps {
  gameId: string;
  chapterId?: string;
  /** Nazwa gry wyświetlana na intro i podsumowaniu (np. „Memory: Ułamki”). */
  name?: string;
  /** Wywoływane raz, gdy runda się kończy (przed wejściem w podsumowanie). */
  onComplete: (result: GameRoundResult) => void;
  /** Opcjonalny zapis wyniku (typowo `recordGameResult` z AppStateContext). */
  recordGameResult?: (result: GameRoundResult) => { xpAwarded: number };
  /** Opcjonalny powrót do katalogu gier z podsumowania. */
  onExit?: () => void;
}

/**
 * Dyskryminowany związek silnika z jego konfiguracją — PR-03 dokłada tu
 * kolejne warianty (step_builder, scale_and_axis, quick_calculation_grid).
 */
export type GameEngineHostProps = GameEngineHostBaseProps &
  (
    | { engineType: 'memory_match'; config: MemoryMatchConfig }
    | { engineType: 'speed_swipe'; config: SpeedSwipeConfig }
    | { engineType: 'pair_connect'; config: PairConnectConfig }
  );

const ENGINE_LABELS: Record<GameEngineType, string> = {
  memory_match: 'Dopasuj pary',
  speed_swipe: 'Szybkie decyzje',
  pair_connect: 'Połącz pary',
  // PR-03: StepBuilderEngine, InteractiveScaleAndAxisEngine, QuickCalculationGridEngine
  step_builder: 'Ułóż kroki',
  scale_and_axis: 'Waga i oś',
  quick_calculation_grid: 'Siatka obliczeń',
};

function moveDoneSound(comboAfter: number): void {
  if (comboAfter === 3 || comboAfter === 5 || comboAfter === 8) {
    soundEngine.play('comboUp', { comboCount: comboAfter });
  } else {
    soundEngine.play('correct');
  }
}

export function GameEngineHost(props: GameEngineHostProps) {
  const {
    gameId,
    engineType,
    chapterId,
    name,
    onComplete,
    recordGameResult,
    onExit,
  } = props;
  const reducedMotion = useHydrationSafeReducedMotion();
  const [stage, setStage] = useState<GameSessionStage>('intro');
  const [roundKey, setRoundKey] = useState(0);
  const [correctMoves, setCorrectMoves] = useState(0);
  const [wrongMoves, setWrongMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [whyNote, setWhyNote] = useState<string | null>(null);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [lastResult, setLastResult] = useState<GameRoundResult | null>(null);
  const startedAtRef = useRef(0);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const handleMoveCorrect = useCallback(() => {
    setCorrectMoves((c) => c + 1);
    setCombo((prev) => {
      const next = prev + 1;
      setBestCombo((b) => Math.max(b, next));
      moveDoneSound(next);
      return next;
    });
    setWhyNote(null);
  }, []);

  const handleMoveWrong = useCallback((whyNote?: string) => {
    setWrongMoves((w) => w + 1);
    setCombo(0);
    setWhyNote(whyNote ?? 'Pudło — combo startuje od nowa, serca zostają.');
    soundEngine.play('wrong');
  }, []);

  const handleProgress = useCallback((completed: number, total: number) => {
    setProgress({ completed, total });
  }, []);

  const handleFinish = useCallback(() => {
    const completedAt = Date.now();
    const result = computeRoundResult({
      gameId,
      engineType,
      chapterId,
      correctMoves,
      wrongMoves,
      bestCombo,
      startedAt: startedAtRef.current,
      completedAt,
    });
    setLastResult(result);
    soundEngine.play('coin');
    onComplete(result);
    recordGameResult?.(result);
    setStage('round_feedback');
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(
      () => setStage('summary'),
      reducedMotion ? 0 : 550
    );
  }, [
    bestCombo,
    chapterId,
    correctMoves,
    engineType,
    gameId,
    onComplete,
    recordGameResult,
    reducedMotion,
    wrongMoves,
  ]);

  const startRound = useCallback(() => {
    startedAtRef.current = Date.now();
    setCorrectMoves(0);
    setWrongMoves(0);
    setCombo(0);
    setBestCombo(0);
    setWhyNote(null);
    setProgress({ completed: 0, total: 0 });
    setLastResult(null);
    setStage('playing');
    soundEngine.play('tap');
  }, []);

  const controller = useMemo<GameEngineRoundController>(
    () => ({
      onMoveCorrect: handleMoveCorrect,
      onMoveWrong: handleMoveWrong,
      onProgress: handleProgress,
      onFinish: handleFinish,
    }),
    [handleFinish, handleMoveCorrect, handleMoveWrong, handleProgress]
  );

  const comboMultiplier = getComboMultiplier(combo);
  const progressFraction =
    progress.total > 0 ? progress.completed / progress.total : 0;
  const liveScorePercent =
    correctMoves + wrongMoves === 0
      ? 100
      : Math.round((correctMoves / (correctMoves + wrongMoves)) * 100);

  const renderEngine = () => {
    switch (props.engineType) {
      case 'memory_match':
        return (
          <MemoryMatchEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      case 'speed_swipe':
        return (
          <SpeedSwipeEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      case 'pair_connect':
        return (
          <PairConnectEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      // PR-03: tu wejdą StepBuilderEngine, InteractiveScaleAndAxisEngine
      // oraz QuickCalculationGridEngine — spodziewany ten sam kontrakt
      // (`config` + `controller` + `roundKey`).
      default:
        return (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-secondary)]">
            Ten silnik będzie dostępny w kolejnej aktualizacji.
          </div>
        );
    }
  };

  return (
    <section
      aria-label={name ? `Gra: ${name}` : 'Gra matematyczna'}
      className="mx-auto w-full max-w-md px-3 py-4 sm:px-4"
    >
      {stage === 'intro' && (
        <div className="rounded-3xl border border-[var(--border-3d-edge)] bg-[var(--bg-surface)] p-6 text-center shadow-[0_2px_0_var(--border-3d-edge)]">
          <h2 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
            {name ?? 'Gra matematyczna'}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {ENGINE_LABELS[engineType]} · bez utraty serc — błąd resetuje
            wyłącznie combo.
          </p>
          <div className="mt-5">
            <TactileButton size="lg" fullWidth onClick={startRound}>
              Start
            </TactileButton>
          </div>
        </div>
      )}

      {stage !== 'intro' && (
        <>
          {/* HUD rundy */}
          <div className="mb-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span
                className="font-display text-lg font-extrabold tabular-nums text-[var(--text-primary)]"
                aria-label={`Wynik rundy: ${liveScorePercent} procent`}
              >
                {liveScorePercent}%
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                  combo >= 2
                    ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                Combo ×{comboMultiplier.toFixed(1)} ({combo})
              </span>
            </div>
            <div
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progressFraction * 100)}
              aria-label="Postęp rundy"
            >
              <div
                className="h-full rounded-full bg-[var(--success)] transition-[width] duration-300"
                style={{ width: `${Math.round(progressFraction * 100)}%` }}
              />
            </div>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 min-h-[1.25rem] text-xs text-[var(--text-secondary)]"
            >
              {whyNote}
            </p>
          </div>

          {stage === 'playing' && renderEngine()}

          {stage === 'round_feedback' && (
            <p className="py-8 text-center font-display text-lg font-extrabold text-[var(--text-primary)]">
              Runda zakończona!
            </p>
          )}

          {stage === 'summary' && lastResult && (
            <div className="rounded-3xl border border-[var(--border-3d-edge)] bg-[var(--bg-surface)] p-6 text-center shadow-[0_2px_0_var(--border-3d-edge)]">
              <motion.p
                initial={reducedMotion ? false : { scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="font-display text-5xl font-extrabold tabular-nums text-[var(--text-primary)]"
              >
                {lastResult.scorePercent}%
              </motion.p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {lastResult.correctMoves} poprawnych ·{' '}
                {lastResult.wrongMoves} błędów · najlepsze combo{' '}
                {lastResult.bestCombo}
              </p>
              <p className="mt-3 text-sm font-bold text-[var(--accent-primary)]">
                +{lastResult.xpEarned} XP · +{lastResult.coinsEarned} monet
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <TactileButton size="lg" fullWidth onClick={startRound}>
                  Zagraj ponownie
                </TactileButton>
                {onExit && (
                  <TactileButton
                    variant="secondary"
                    size="lg"
                    fullWidth
                    onClick={() => {
                      soundEngine.play('tap');
                      onExit();
                    }}
                  >
                    Wróć do gier
                  </TactileButton>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
