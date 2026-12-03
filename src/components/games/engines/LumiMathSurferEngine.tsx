'use client';

// src/components/games/engines/LumiMathSurferEngine.tsx
// Flagowy 3-torowy runner matematyczny E8 (PR-08):
// - <canvas> 2D + requestAnimationFrame + stały krok symulacji (60 Hz) + limit DPR <= 2,
// - dostępna warstwa DOM z MathText (pytanie + 3 klikalne karty odpowiedzi dla torów 1–3),
// - sterowanie: swipe lewo/prawo/góra, tapnięcie toru, widoczne przyciski mobile,
//   klawiatura (strzałki / A-D / W / Spacja / 1-3 / P-Esc),
// - auto-pauza przy ukryciu karty i utracie fokusu, pełny cleanup pętli,
// - wsparcie prefers-reduced-motion, Nocturne Dark / Solar Light oraz
//   serwerowej sesji nagradzanej (/api/games/surfer) z fallbackiem do trybu treningowego.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { LumiMathSurferConfig } from '../../../types/games';
import { useAppState } from '../../../context/AppStateContext';
import { getComboMultiplier } from '../../../lib/gamification';
import { soundEngine } from '../../../services/audio/soundEngine';
import { useHydrationSafeReducedMotion } from '../../../lib/useHydrationSafeReducedMotion';
import { MathText } from '../../ui/MathText';
import { TactileButton } from '../../ui/TactileButton';
import {
  applySurferAction,
  createSurferSimulation,
  getActiveSurferGate,
  stepSurferSimulation,
  SURFER_FIXED_STEP_S,
  SURFER_MAX_ACTIONS,
  type SurferActionKind,
  type SurferGate,
  type SurferLane,
  type SurferRecordedAction,
  type SurferSimEvent,
  type SurferSimulationState,
} from '../../../lib/surfer/engine';
import {
  settleVerifiedSurferSession,
  startVerifiedSurferSession,
  type ActiveVerifiedSurferSession,
} from '../../../lib/surfer/client';
import type { SurferFinishResponse } from '../../../lib/surfer/server';
import {
  createSurferFxState,
  SurferCanvasRenderer,
  triggerSurferBurst,
  updateSurferFx,
  type SurferFxState,
} from './surferRenderer';
import type { GameEngineRoundController } from './GameEngineHost';

const MAX_FRAME_S = 0.25;
const SWIPE_THRESHOLD_PX = 34;

export interface SurferRunCompletionPayload {
  mode: 'verified' | 'practice';
  score: number;
  bestStreak: number;
  scorePercent: number;
  correctCount: number;
  wrongCount: number;
  gatesTotal: number;
  obstaclesCleared: number;
  verifiedSettlement?: SurferFinishResponse | null;
  verifiedUid?: string | null;
  pendingVerification?: Promise<{
    uid: string;
    settlement: SurferFinishResponse | null;
  }> | null;
}

export interface LumiMathSurferEngineProps {
  config: LumiMathSurferConfig;
  controller: GameEngineRoundController;
  roundKey?: number;
  onSurferComplete?: (payload: SurferRunCompletionPayload) => void;
  onRecordMistake?: (mistake: {
    prompt: string;
    chosenLabel: string;
    correctLabel: string;
    note: string;
  }) => void;
}

interface SurferHudSnapshot {
  score: number;
  streak: number;
  bestStreak: number;
  lane: SurferLane;
  gatesResolved: number;
  gatesTotal: number;
  activeGate: SurferGate | null;
  feedback: { kind: 'hit' | 'miss' | 'jump'; text: string } | null;
  mode: 'verified' | 'practice';
  dailyHint: string | null;
  ready: boolean;
}

function createLocalSeed(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return (arr[0] & 0x7fffffff) || 1337;
  }
  return Math.max(1, Math.floor(Date.now() % 0x7fffffff));
}

export function LumiMathSurferEngine({
  config,
  controller,
  roundKey = 0,
  onSurferComplete,
  onRecordMistake,
}: LumiMathSurferEngineProps) {
  const { state, hasStudentAccount } = useAppState();
  const reducedMotion = useHydrationSafeReducedMotion();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gateProgressRef = useRef<HTMLProgressElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<SurferCanvasRenderer | null>(null);
  const simRef = useRef<SurferSimulationState | null>(null);
  const fxRef = useRef<SurferFxState | null>(null);
  const actionsRef = useRef<SurferRecordedAction[]>([]);
  const pendingInputRef = useRef<SurferActionKind[]>([]);
  const verifiedSessionRef = useRef<ActiveVerifiedSurferSession | null>(null);
  const pausedRef = useRef(false);
  const finishedRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const themeRef = useRef(state.theme);
  const colorSchemeRef = useRef(state.loadout.colorScheme);
  const loadoutRef = useRef(state.loadout);
  const reducedMotionRef = useRef(reducedMotion);
  const onRecordMistakeRef = useRef(onRecordMistake);

  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<SurferHudSnapshot>({
    score: 0,
    streak: 0,
    bestStreak: 0,
    lane: 1,
    gatesResolved: 0,
    gatesTotal: config.totalGates,
    activeGate: null,
    feedback: null,
    mode: hasStudentAccount ? 'verified' : 'practice',
    dailyHint: null,
    ready: false,
  });

  useEffect(() => {
    themeRef.current = state.theme;
  }, [state.theme]);

  useEffect(() => {
    colorSchemeRef.current = state.loadout.colorScheme;
    loadoutRef.current = state.loadout;
  }, [state.loadout]);

  useEffect(() => {
    onRecordMistakeRef.current = onRecordMistake;
  }, [onRecordMistake]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  const setTransientFeedback = useCallback(
    (kind: 'hit' | 'miss' | 'jump', text: string, durationMs = 1500) => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      setHud((prev) => ({ ...prev, feedback: { kind, text } }));
      feedbackTimerRef.current = setTimeout(() => {
        setHud((prev) => ({ ...prev, feedback: null }));
      }, durationMs);
    },
    []
  );

  const enqueueAction = useCallback((action: SurferActionKind) => {
    if (pausedRef.current || finishedRef.current || !simRef.current) return;
    pendingInputRef.current.push(action);
    soundEngine.play('tap');
  }, []);

  const togglePause = useCallback((nextPaused?: boolean) => {
    if (finishedRef.current) return;
    const target = typeof nextPaused === 'boolean' ? nextPaused : !pausedRef.current;
    pausedRef.current = target;
    setPaused(target);
  }, []);

  // Inicjalizacja sesji (weryfikowana dla zalogowanego online lub treningowa dla gościa/offline)
  useEffect(() => {
    let cancelled = false;
    finishedRef.current = false;
    pausedRef.current = false;
    actionsRef.current = [];
    pendingInputRef.current = [];
    fxRef.current = createSurferFxState();
    rendererRef.current = new SurferCanvasRenderer();
    verifiedSessionRef.current = null;

    const init = async () => {
      const verified = hasStudentAccount ? await startVerifiedSurferSession() : null;
      if (cancelled) return;
      setPaused(false);

      verifiedSessionRef.current = verified;
      const seed = verified ? verified.seed : createLocalSeed();
      const simConfig: LumiMathSurferConfig = verified
        ? { ...config, poolVersion: verified.poolVersion }
        : config;
      const sim = createSurferSimulation(seed, simConfig);
      simRef.current = sim;
      controller.onProgress(0, sim.gates.length);

      const dailyHint = verified
        ? verified.isDailyLimitReached
          ? `Limit dzienny (${verified.dailyRewardLimit}/${verified.dailyRewardLimit}) osiągnięty — tryb treningowy`
          : `Nagradzane biegi dziś: ${verified.dailyRewardCount}/${verified.dailyRewardLimit}`
        : 'Tryb treningowy (zaloguj się online, aby zbierać XP i monety)';

      setHud({
        score: 0,
        streak: 0,
        bestStreak: 0,
        lane: sim.lane,
        gatesResolved: 0,
        gatesTotal: sim.gates.length,
        activeGate: getActiveSurferGate(sim),
        feedback: null,
        mode: verified ? 'verified' : 'practice',
        dailyHint,
        ready: true,
      });
    };

    void init();

    return () => {
      cancelled = true;
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
    };
  }, [config, controller, hasStudentAccount, roundKey]);

  // Auto-pauza przy ukryciu karty lub utracie fokusu okna
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && !finishedRef.current) {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    const onBlur = () => {
      if (!finishedRef.current) {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Klawiatura ograniczona wyłącznie do aktywnej planszy
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (finishedRef.current) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'Escape' || event.key === 'p' || event.key === 'P') {
        event.preventDefault();
        togglePause();
        return;
      }

      if (pausedRef.current) return;

      switch (event.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          event.preventDefault();
          enqueueAction('left');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          event.preventDefault();
          enqueueAction('right');
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
        case ' ':
          event.preventDefault();
          enqueueAction('jump');
          break;
        case '1':
          event.preventDefault();
          enqueueAction('lane0');
          break;
        case '2':
          event.preventDefault();
          enqueueAction('lane1');
          break;
        case '3':
          event.preventDefault();
          enqueueAction('lane2');
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enqueueAction, togglePause]);

  // Główna pętla 60 FPS ze stałym krokiem symulacji (FIXED_STEP_S = 1/60) + limit DPR <= 2
  useEffect(() => {
    if (!hud.ready) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 360;
    let height = 270;
    const renderOptions = {
      theme: themeRef.current,
      colorScheme: colorSchemeRef.current,
      loadout: loadoutRef.current,
      reducedMotion: reducedMotionRef.current,
      dpr: 1,
    };
    const events: SurferSimEvent[] = [];

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderOptions.dpr = dpr;
      width = rect.width;
      height = rect.height;
      const pixelW = Math.round(width * dpr);
      const pixelH = Math.round(height * dpr);
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(syncCanvasSize)
        : null;
    resizeObserver?.observe(canvas);

    let rafId = 0;
    let accumulator = 0;
    let lastMs = performance.now();
    let lastHudLane: SurferLane = simRef.current?.lane ?? 1;
    let lastHudGateId: string | null = null;

    const frame = (nowMs: number) => {
      const dt = Math.min(MAX_FRAME_S, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const sim = simRef.current;
      const renderer = rendererRef.current;
      const fx = fxRef.current;
      if (!sim || !renderer || !fx) return;

      if (!pausedRef.current && !sim.finished) {
        accumulator += dt;
        while (accumulator >= SURFER_FIXED_STEP_S && !sim.finished) {
          const previousJumpHeight = sim.jumpHeight;
          // Przetworzenie zatrzaskowych wejść przed krokiem (identyczna kolejność jak replay)
          while (pendingInputRef.current.length > 0) {
            const act = pendingInputRef.current.shift()!;
            applySurferAction(sim, act);
            if (actionsRef.current.length < SURFER_MAX_ACTIONS) {
              actionsRef.current.push({ tick: sim.tick, action: act });
            }
          }

          stepSurferSimulation(sim, events);
          updateSurferFx(fx, SURFER_FIXED_STEP_S);

          if (previousJumpHeight === 0 && sim.jumpHeight > 0 && !reducedMotionRef.current) {
            const pos = renderer.getPlayerScreenPosition(sim.visualLane, width, height);
            triggerSurferBurst(fx, 'jump', pos.x, pos.y, '#F2CA24', false);
          }

          let hudChanged = false;
          for (const ev of events) {
            const playerPos = renderer.getPlayerScreenPosition(
              sim.visualLane,
              width,
              height
            );
            if (ev.type === 'gate_hit') {
              controller.onMoveCorrect();
              controller.onProgress(sim.lastResolvedGateIndex + 1, sim.gates.length);
              triggerSurferBurst(
                fx,
                'hit',
                playerPos.x,
                playerPos.y - 18,
                '#10B981',
                reducedMotionRef.current
              );
              setTransientFeedback(
                'hit',
                `+${ev.pointsGained} pkt · seria ${ev.streak} (×${ev.multiplier.toFixed(1)})`,
                1100
              );
              hudChanged = true;
            } else if (ev.type === 'gate_miss') {
              const failedGate = sim.gates[sim.lastResolvedGateIndex];
              if (failedGate) {
                onRecordMistakeRef.current?.({
                  prompt: failedGate.prompt,
                  chosenLabel: failedGate.options[sim.lane] ?? '—',
                  correctLabel: failedGate.options[failedGate.correctLane] ?? '—',
                  note: failedGate.hint,
                });
              }
              controller.onMoveWrong(ev.hint);
              controller.onProgress(sim.lastResolvedGateIndex + 1, sim.gates.length);
              triggerSurferBurst(
                fx,
                'miss',
                playerPos.x,
                playerPos.y - 18,
                '#F43F5E',
                reducedMotionRef.current
              );
              setTransientFeedback('miss', ev.hint, 2100);
              hudChanged = true;
            } else if (ev.type === 'obstacle_jump') {
              soundEngine.play('tap');
              triggerSurferBurst(
                fx,
                'jump',
                playerPos.x,
                playerPos.y - 10,
                '#F2CA24',
                reducedMotionRef.current
              );
              setTransientFeedback('jump', `Przeskok! +${ev.bonus} pkt`, 900);
              hudChanged = true;
            } else if (ev.type === 'obstacle_hit') {
              soundEngine.play('wrong');
              triggerSurferBurst(
                fx,
                'miss',
                playerPos.x,
                playerPos.y - 10,
                '#F43F5E',
                reducedMotionRef.current
              );
              setTransientFeedback('miss', ev.hint, 1700);
              hudChanged = true;
            } else if (ev.type === 'finished' && !finishedRef.current) {
              finishedRef.current = true;
              const scorePercent =
                sim.gates.length === 0
                  ? 0
                  : Math.round((sim.correctCount / sim.gates.length) * 100);
              const verified = verifiedSessionRef.current;
              const recordedActions = [...actionsRef.current];

              if (verified) {
                const pendingVerification = settleVerifiedSurferSession(
                  verified,
                  recordedActions
                ).then((settlement) => ({ uid: verified.uid, settlement }));
                onSurferComplete?.({
                  mode: 'verified',
                  score: sim.score,
                  bestStreak: sim.bestStreak,
                  scorePercent,
                  correctCount: sim.correctCount,
                  wrongCount: sim.wrongCount,
                  gatesTotal: sim.gates.length,
                  obstaclesCleared: sim.obstaclesCleared,
                  verifiedUid: verified.uid,
                  pendingVerification,
                });
              } else {
                onSurferComplete?.({
                  mode: 'practice',
                  score: sim.score,
                  bestStreak: sim.bestStreak,
                  scorePercent,
                  correctCount: sim.correctCount,
                  wrongCount: sim.wrongCount,
                  gatesTotal: sim.gates.length,
                  obstaclesCleared: sim.obstaclesCleared,
                });
              }
              controller.onFinish();
              hudChanged = true;
            }
          }

          const activeGate = getActiveSurferGate(sim);
          const activeGateId = activeGate?.itemId ?? null;
          if (hudChanged || sim.lane !== lastHudLane || activeGateId !== lastHudGateId) {
            lastHudLane = sim.lane;
            lastHudGateId = activeGateId;
            setHud((prev) => ({
              ...prev,
              score: sim.score,
              streak: sim.streak,
              bestStreak: sim.bestStreak,
              lane: sim.lane,
              gatesResolved: Math.max(0, sim.lastResolvedGateIndex + 1),
              activeGate,
            }));
          }

          accumulator -= SURFER_FIXED_STEP_S;
        }
      }

      const progress = gateProgressRef.current;
      if (progress) {
        const nextGate = sim.gates[sim.lastResolvedGateIndex + 1];
        const previousGateZ = sim.gates[sim.lastResolvedGateIndex]?.z ?? 0;
        const value = nextGate
          ? Math.round(100 * Math.max(0, Math.min(1, (sim.playerZ - previousGateZ) / (nextGate.z - previousGateZ))))
          : 100;
        if (progress.value !== value) progress.value = value;
      }

      renderOptions.theme = themeRef.current;
      renderOptions.colorScheme = colorSchemeRef.current;
      renderOptions.loadout = loadoutRef.current;
      renderOptions.reducedMotion = reducedMotionRef.current;
      renderer.render(ctx, width, height, sim, fx, renderOptions);

      if (!finishedRef.current) {
        rafId = requestAnimationFrame(frame);
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    };
  }, [controller, hud.ready, onSurferComplete, setTransientFeedback]);

  // Obsługa gestów Pointer Events (swipe + tapnięcie toru) wyłącznie na aktywnej planszy
  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (pausedRef.current || finishedRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || pausedRef.current || finishedRef.current) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      enqueueAction(dx < 0 ? 'left' : 'right');
      return;
    }
    if (dy <= -SWIPE_THRESHOLD_PX && Math.abs(dy) > Math.abs(dx)) {
      enqueueAction('jump');
      return;
    }

    // Tapnięcie bezpośrednio w lewy / środkowy / prawy tor
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width > 0) {
      const ratio = (event.clientX - rect.left) / rect.width;
      const laneAction: SurferActionKind =
        ratio < 1 / 3 ? 'lane0' : ratio < 2 / 3 ? 'lane1' : 'lane2';
      enqueueAction(laneAction);
    }
  };

  const multiplier = getComboMultiplier(hud.streak);
  const activeGate = hud.activeGate;

  return (
    <div
      ref={boardRef}
      className="flex w-full min-w-0 flex-col gap-2.5"
      aria-label="Plansza Lumi Surfer"
    >
      {/* Górny pasek stanu Surfera (punkty, seria, bramka, pauza) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2">
        <div className="flex items-center gap-3">
          <div>
            <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Punkty
            </span>
            <span className="font-display text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
              {hud.score}
            </span>
          </div>
          <div className="h-7 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
          <div>
            <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Seria
            </span>
            <span className="font-display text-lg font-extrabold tabular-nums text-[var(--accent-text)]">
              {hud.streak >= 3 ? '🔥 ' : ''}
              {hud.streak}
              <span className={`ml-1 rounded-md px-1.5 py-0.5 text-xs font-bold ${
                multiplier > 1
                  ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}>
                ×{multiplier.toFixed(1)}
              </span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
            Bramka {Math.min(hud.gatesResolved + 1, hud.gatesTotal)}/{hud.gatesTotal}
          </span>
          <button
            type="button"
            onClick={() => togglePause()}
            aria-label={paused ? 'Wznów grę' : 'Wstrzymaj grę'}
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
          >
            {paused ? (
              <Play aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Pause aria-hidden="true" className="h-4 w-4" />
            )}
          </button>
        </div>
        <div className="flex w-full items-center gap-2">
          <label htmlFor="surfer-gate-distance" className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Do bramki
          </label>
          <progress
            ref={gateProgressRef}
            id="surfer-gate-distance"
            max={100}
            value={0}
            className="h-1.5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full bg-[var(--bg-elevated)] [&::-moz-progress-bar]:bg-[var(--accent-primary)] [&::-webkit-progress-bar]:bg-[var(--bg-elevated)] [&::-webkit-progress-value]:bg-[var(--accent-primary)]"
          />
        </div>
      </div>

      {/* Zintegrowana arena: pytanie + 3 tory odpowiedzi bezpośrednio nad torem */}
      <div className="overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div
          className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-3.5"
          aria-live="polite"
        >
          {activeGate ? (
            <>
              <p
                className="text-center font-display text-sm font-extrabold leading-snug text-[var(--text-primary)] sm:text-base"
                aria-label={activeGate.promptAria}
              >
                <MathText text={activeGate.prompt} />
              </p>
              <div
                className="mt-2.5 grid grid-cols-3 gap-1.5 sm:gap-2"
                role="group"
                aria-label="Odpowiedzi na 3 torach — wybierz tor"
              >
                {activeGate.options.map((option, laneIdx) => {
                  const isSelected = hud.lane === laneIdx;
                  return (
                    <button
                      key={`${activeGate.itemId}-${laneIdx}`}
                      type="button"
                      onClick={() =>
                        enqueueAction(`lane${laneIdx}` as SurferActionKind)
                      }
                      aria-pressed={isSelected}
                      aria-label={`Tor ${laneIdx + 1}: ${option.replace(/\$/g, '')}${isSelected ? ' (wybrany)' : ''}`}
                      className={`flex min-h-[50px] min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border-2 px-1.5 py-1.5 text-center transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
                        isSelected
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/18 text-[var(--text-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                      }`}
                    >
                      <span
                        className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-extrabold tabular-nums ${
                          isSelected
                            ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {laneIdx + 1}
                      </span>
                      <span className="mt-0.5 max-w-full overflow-x-auto text-xs font-extrabold leading-tight sm:text-sm [&_.katex]:text-[0.95em]">
                        <MathText text={option} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex min-h-[78px] flex-col items-center justify-center text-center">
              <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                {hud.ready
                  ? 'Kolejna bramka przed Tobą — wypatruj barier!'
                  : 'Rozgrzewam tor dla Lumi…'}
              </p>
              {hud.dailyHint && (
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {hud.dailyHint}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Plansza 60fps <canvas> 2D z obsługą dotyku i pauzy */}
        <div className="relative w-full overflow-hidden bg-[var(--bg-canvas)]">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            aria-label="Tor 3-pasmowy Lumi Surfer. Dotknij toru albo przesuń palcem w lewo, w prawo lub w górę, aby skoczyć."
            className="block h-[clamp(200px,35dvh,290px)] w-full touch-none select-none sm:h-[clamp(260px,42dvh,360px)]"
          />

        {/* Dyskretny komunikat trafienia / błędu / przeskoku (tekst + ikona obok koloru) */}
        {hud.feedback && !paused && (
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold shadow-md ${
              hud.feedback.kind === 'miss'
                ? 'border-[var(--danger)] bg-[var(--bg-surface)]/95 text-[var(--danger-text)]'
                : hud.feedback.kind === 'hit'
                  ? 'border-[var(--success)] bg-[var(--bg-surface)]/95 text-[var(--success-text)]'
                  : 'border-[var(--accent-primary)] bg-[var(--bg-surface)]/95 text-[var(--accent-text)]'
            }`}
          >
            {hud.feedback.kind === 'miss' ? (
              <XCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
            ) : hud.feedback.kind === 'hit' ? (
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
            ) : (
              <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0" />
            )}
            <span className="min-w-0 leading-snug">
              <MathText text={hud.feedback.text} />
            </span>
          </div>
        )}

        {/* Nakładka pauzy (po ukryciu karty, utracie fokusu lub kliknięciu pauzy) */}
        {paused && (
          <div
            role="dialog"
            aria-modal="false"
            aria-label="Gra wstrzymana"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)]/88 p-4 text-center backdrop-blur-[2px]"
          >
            <p className="font-display text-xl font-extrabold text-[var(--text-primary)]">
              Pauza
            </p>
            <p className="max-w-xs text-xs text-[var(--text-secondary)]">
              Tor został zatrzymany. Wróć do biegu, gdy będziesz gotowy — serca są bezpieczne.
            </p>
            <TactileButton size="md" onClick={() => togglePause(false)}>
              <Play aria-hidden="true" className="h-4 w-4" />
              Wznów bieg
            </TactileButton>
          </div>
        )}
        </div>
      </div>

      {/* Widoczne przyciski sterowania na mobile (min-h 52px, zero overflowu na 320px) */}
      <div
        className="grid grid-cols-3 gap-2"
        role="group"
        aria-label="Sterowanie Lumi"
      >
        <TactileButton
          variant="secondary"
          size="md"
          disabled={paused || !hud.ready}
          onClick={() => enqueueAction('left')}
          aria-label="Przesuń w lewo"
          className="px-2"
        >
          <ArrowLeft aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span>Lewo</span>
        </TactileButton>
        <TactileButton
          variant="primary"
          size="md"
          disabled={paused || !hud.ready}
          onClick={() => enqueueAction('jump')}
          aria-label="Skok nad przeszkodą"
          className="px-2"
        >
          <ArrowUp aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span>Skok</span>
        </TactileButton>
        <TactileButton
          variant="secondary"
          size="md"
          disabled={paused || !hud.ready}
          onClick={() => enqueueAction('right')}
          aria-label="Przesuń w prawo"
          className="px-2"
        >
          <span>Prawo</span>
          <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />
        </TactileButton>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text)]" />
          {hud.mode === 'verified' ? 'Sesja nagradzana (serwer)' : 'Tryb treningowy'}
        </span>
        <span>Klawiatura: ← / → / A / D · Spacja (skok) · 1–3 (tor)</span>
      </div>
    </div>
  );
}
