'use client';

// src/components/games/engines/LumiMathSurferEngine.tsx
// Flagowy 3-torowy runner matematyczny E8 (PR-08):
// - <canvas> 2D + requestAnimationFrame + stały krok symulacji (60 Hz) + limit DPR <= 2,
// - dostępna warstwa DOM z MathText (pytanie + 3 klikalne karty odpowiedzi dla torów 1–3),
// - sterowanie: swipe lewo/prawo/góra/dół, tapnięcie toru, widoczne przyciski mobile,
//   klawiatura (strzałki / A-D / W / Spacja / 1-3 / P-Esc),
// - auto-pauza przy ukryciu karty i utracie fokusu, pełny cleanup pętli,
// - wsparcie prefers-reduced-motion, Nocturne Dark / Solar Light oraz
//   serwerowej sesji nagradzanej (/api/games/surfer) z fallbackiem do trybu treningowego.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Flame,
  Pause,
  Play,
  ShieldCheck,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type { LumiMathSurferConfig } from '../../../types/games';
import { useAppState } from '../../../context/AppStateContext';
import { getComboMultiplier } from '../../../lib/gamification';
import { soundEngine } from '../../../services/audio/soundEngine';
import { triggerHaptic } from '../../../lib/haptics';
import { useHydrationSafeReducedMotion } from '../../../lib/useHydrationSafeReducedMotion';
import { MathText } from '../../ui/MathText';
import { TactileButton } from '../../ui/TactileButton';
import {
  applySurferAction,
  createSurferSimulation,
  getActiveSurferGate,
  getNextUnresolvedGate,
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
import type { GameEngineRoundController } from './gameEngineTypes';

const MAX_FRAME_S = 0.25;
const TILE_EXIT_MS = 260;
const MAX_TILES = 3;

/** Poprawna polska odmiana: 1 bramka, 2–4 bramki (ale 12–14 bramek), 0 / 5+ bramek. */
function formatGatesCount(count: number): string {
  const abs = Math.abs(count);
  if (abs === 1) return '1 bramka';
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} bramki`;
  }
  return `${count} bramek`;
}

interface FeedbackTile {
  id: number;
  kind: 'hit' | 'miss' | 'jump';
  text: string;
  leaving: boolean;
}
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
  onExit?: () => void;
  onSurferComplete?: (payload: SurferRunCompletionPayload) => void;
  onRecordMistake?: (mistake: {
    prompt: string;
    chosenLabel: string;
    correctLabel: string;
    note: string;
  }) => void;
}

interface SurferHudSnapshot {
  holding: boolean;
  score: number;
  streak: number;
  bestStreak: number;
  lives: number;
  maxLives: number;
  speed: number;
  lane: SurferLane;
  gatesResolved: number;
  activeGate: SurferGate | null;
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
  onExit,
  onSurferComplete,
  onRecordMistake,
}: LumiMathSurferEngineProps) {
  const { state, hasStudentAccount } = useAppState();
  const reducedMotion = useHydrationSafeReducedMotion();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gateProgressRef = useRef<HTMLProgressElement | null>(null);
  const gateTimerRef = useRef<HTMLSpanElement | null>(null);
  const answerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<SurferCanvasRenderer | null>(null);
  const simRef = useRef<SurferSimulationState | null>(null);
  const fxRef = useRef<SurferFxState | null>(null);
  const actionsRef = useRef<SurferRecordedAction[]>([]);
  const pendingInputRef = useRef<SurferActionKind[]>([]);
  const verifiedSessionRef = useRef<ActiveVerifiedSurferSession | null>(null);
  const pausedRef = useRef(false);
  const finishedRef = useRef(false);
  const lastHapticGateIndexRef = useRef(-1);
  const triggeredObstacleHapticIdsRef = useRef<Set<string>>(new Set());
  const roundCompleteHapticFiredRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  /** Swipe zaczęty na przycisku odpowiedzi — następujący po nim „click” nie wybiera toru. */
  const swipedOnAnswerRef = useRef(false);
  const tileTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const tileIdRef = useRef(0);
  const gateTimerBarRef = useRef<HTMLDivElement | null>(null);
  const subjectRef = useRef(state.activeSubject);
  const themeRef = useRef(state.theme);
  const colorSchemeRef = useRef(state.loadout.colorScheme);
  const loadoutRef = useRef(state.loadout);
  const reducedMotionRef = useRef(reducedMotion);
  const onRecordMistakeRef = useRef(onRecordMistake);

  const [paused, setPaused] = useState(false);
  const [tiles, setTiles] = useState<FeedbackTile[]>([]);
  const [hud, setHud] = useState<SurferHudSnapshot>({
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: 3,
    maxLives: 3,
    speed: config.baseSpeed,
    lane: 1,
    holding: false,
    gatesResolved: 0,
    activeGate: null,
    mode: hasStudentAccount ? 'verified' : 'practice',
    dailyHint: null,
    ready: false,
  });

  useEffect(() => {
    subjectRef.current = state.activeSubject;
  }, [state.activeSubject]);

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
      const id = ++tileIdRef.current;
      const timers = tileTimersRef.current;
      const later = (fn: () => void, ms: number) => {
        const t = setTimeout(() => {
          timers.delete(t);
          fn();
        }, ms);
        timers.add(t);
      };
      // Każdy kafelek żyje własnym cyklem: ease-out wejście, pobyt, ease-in wyjście.
      setTiles((prev) => [...prev, { id, kind, text, leaving: false }].slice(-MAX_TILES));
      later(() => {
        setTiles((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
        later(() => setTiles((prev) => prev.filter((t) => t.id !== id)), TILE_EXIT_MS);
      }, durationMs);
    },
    []
  );

  const enqueueAction = useCallback((action: SurferActionKind) => {
    if (pausedRef.current || finishedRef.current || !simRef.current) return;
    pendingInputRef.current.push(action);
    soundEngine.play('tap');
    triggerHaptic('tap', { reducedMotion: reducedMotionRef.current });
  }, []);

  const togglePause = useCallback((nextPaused?: boolean) => {
    if (finishedRef.current) return;
    const target = typeof nextPaused === 'boolean' ? nextPaused : !pausedRef.current;
    pausedRef.current = target;
    setPaused(target);
  }, []);

  const handleExitRun = useCallback(() => {
    if (onExit) {
      finishedRef.current = true;
      onExit();
      return;
    }
    if (finishedRef.current) return;
    finishedRef.current = true;
    const sim = simRef.current;
    const resolvedCount = sim ? sim.correctCount + sim.wrongCount : 0;
    const scorePercent =
      !sim || resolvedCount === 0
        ? 0
        : Math.round((sim.correctCount / resolvedCount) * 100);
    onSurferComplete?.({
      mode: 'practice',
      score: sim?.score ?? 0,
      bestStreak: sim?.bestStreak ?? 0,
      scorePercent,
      correctCount: sim?.correctCount ?? 0,
      wrongCount: sim?.wrongCount ?? 0,
      gatesTotal: resolvedCount,
      obstaclesCleared: sim?.obstaclesCleared ?? 0,
    });
    controller.onFinish();
  }, [controller, onExit, onSurferComplete]);

  // Inicjalizacja sesji (weryfikowana dla zalogowanego online lub treningowa dla gościa/offline)
  useEffect(() => {
    let cancelled = false;
    finishedRef.current = false;
    pausedRef.current = false;
    lastHapticGateIndexRef.current = -1;
    triggeredObstacleHapticIdsRef.current.clear();
    roundCompleteHapticFiredRef.current = false;
    actionsRef.current = [];
    pendingInputRef.current = [];
    fxRef.current = createSurferFxState();
    rendererRef.current = new SurferCanvasRenderer();
    verifiedSessionRef.current = null;

    const init = async () => {
      const subject = subjectRef.current;
      // Tryb „Jeden dział” ma pulę `e8-surfer-v1:math_chXX` — serwer musi grać tą samą pulą.
      const chapterId = /:(math_ch\d{2})$/.exec(config.poolVersion)?.[1];
      const verified = hasStudentAccount
        ? await startVerifiedSurferSession(
            subject !== 'math' ? { subject } : chapterId ? { chapterId } : undefined,
            config.difficulty
          )
        : null;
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
          ? `Limit dzienny (${verified.dailyRewardLimit}/${verified.dailyRewardLimit}) osiągnięty. Tryb treningowy`
          : `Nagradzane biegi dziś: ${verified.dailyRewardCount}/${verified.dailyRewardLimit}`
        : 'Tryb treningowy (zaloguj się online, aby zbierać XP i monety)';

      setHud({
        score: 0,
        streak: 0,
        bestStreak: 0,
        lives: sim.lives,
        maxLives: sim.maxLives,
        speed: sim.speed,
        lane: sim.lane,
        holding: false,
        gatesResolved: 0,
        activeGate: getActiveSurferGate(sim),
        mode: verified ? 'verified' : 'practice',
        dailyHint,
        ready: true,
      });
    };

    void init();

    const tileTimers = tileTimersRef.current;
    return () => {
      cancelled = true;
      tileTimers.forEach(clearTimeout);
      tileTimers.clear();
      setTiles([]);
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
        case 'ArrowDown':
        case 's':
        case 'S':
          event.preventDefault();
          enqueueAction('duck');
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
      subject: subjectRef.current,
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
    let lastHudHolding = false;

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
            // Past the action cap the server can't replay inputs, so ignore them to stay in sync.
            if (actionsRef.current.length >= SURFER_MAX_ACTIONS) continue;
            applySurferAction(sim, act);
            actionsRef.current.push({ tick: sim.tick, action: act });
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
              const gateIndex = sim.lastResolvedGateIndex;
              if (gateIndex > lastHapticGateIndexRef.current) {
                lastHapticGateIndexRef.current = gateIndex;
                const isComboMilestone =
                  ev.streak === 3 || ev.streak === 5 || ev.streak === 8;
                triggerHaptic(isComboMilestone ? 'combo' : 'correct', {
                  reducedMotion: reducedMotionRef.current,
                });
              }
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
              const gateIndex = sim.lastResolvedGateIndex;
              if (gateIndex > lastHapticGateIndexRef.current) {
                lastHapticGateIndexRef.current = gateIndex;
                triggerHaptic('wrong', {
                  reducedMotion: reducedMotionRef.current,
                });
              }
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
              setTransientFeedback('jump', `${ev.kind === 'high' ? 'Unik' : 'Przeskok'}! +${ev.bonus} pkt`, 900);
              hudChanged = true;
            } else if (ev.type === 'obstacle_hit') {
              soundEngine.play('wrong');
              if (!triggeredObstacleHapticIdsRef.current.has(ev.obstacleId)) {
                triggeredObstacleHapticIdsRef.current.add(ev.obstacleId);
                triggerHaptic('wrong', {
                  reducedMotion: reducedMotionRef.current,
                });
              }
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
              if (!roundCompleteHapticFiredRef.current) {
                roundCompleteHapticFiredRef.current = true;
                triggerHaptic('roundComplete', {
                  reducedMotion: reducedMotionRef.current,
                });
              }
              const resolvedCount = sim.correctCount + sim.wrongCount;
              const scorePercent =
                resolvedCount === 0
                  ? 0
                  : Math.round((sim.correctCount / resolvedCount) * 100);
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
                  gatesTotal: resolvedCount,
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
                  gatesTotal: resolvedCount,
                  obstaclesCleared: sim.obstaclesCleared,
                });
              }
              controller.onFinish();
              hudChanged = true;
            }
          }

          const activeGate = getActiveSurferGate(sim);
          const activeGateId = activeGate?.itemId ?? null;
          const holding = sim.holdTicks > 0;
          if (
            hudChanged ||
            sim.lane !== lastHudLane ||
            activeGateId !== lastHudGateId ||
            holding !== lastHudHolding
          ) {
            lastHudHolding = holding;
            lastHudLane = sim.lane;
            lastHudGateId = activeGateId;
            setHud((prev) => ({
              ...prev,
              score: sim.score,
              streak: sim.streak,
              bestStreak: sim.bestStreak,
              lives: sim.lives,
              maxLives: sim.maxLives,
              // Podczas licznika pokazujemy tempo biegu, nie zwolnione.
              speed: holding ? (getNextUnresolvedGate(sim)?.segmentSpeed ?? sim.speed) : sim.speed,
              holding,
              lane: sim.lane,
              gatesResolved: Math.max(0, sim.lastResolvedGateIndex + 1),
              activeGate,
            }));
          }

          accumulator -= SURFER_FIXED_STEP_S;
        }
      }

      const timer = gateTimerRef.current;
      if (timer) {
        const seconds = String(Math.ceil(sim.holdTicks * SURFER_FIXED_STEP_S));
        if (timer.textContent !== seconds) timer.textContent = seconds;
      }

      const timerBar = gateTimerBarRef.current;
      if (timerBar) {
        const gate = getActiveSurferGate(sim);
        const total = gate?.holdTicks ?? 0;
        const ratio = total > 0 ? Math.max(0, Math.min(1, sim.holdTicks / total)) : 0;
        timerBar.style.transform = `scaleX(${ratio})`;
        timerBar.dataset.urgent = ratio < 0.25 ? 'true' : 'false';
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

      renderOptions.subject = subjectRef.current;
      renderOptions.theme = themeRef.current;
      renderOptions.colorScheme = colorSchemeRef.current;
      renderOptions.loadout = loadoutRef.current;
      renderOptions.reducedMotion = reducedMotionRef.current;
      renderer.render(ctx, width, height, sim, fx, renderOptions);

      const layout = renderer.gateLayout;
      const canvasHeight = height;
      const canvasWidth = width;
      const laneSpacing =
        layout.visible && layout.lanes[1].x > layout.lanes[0].x
          ? Math.min(
              layout.lanes[1].x - layout.lanes[0].x,
              layout.lanes[2].x - layout.lanes[1].x
            ) - 2
          : canvasWidth;
      answerRefs.current.forEach((el, laneIdx) => {
        if (!el) return;
        const panel = layout.lanes[laneIdx];
        // Większe pole dotyku niż sama kapsuła bramki, ale bez nachodzenia na sąsiednie tory.
        const hitW = Math.max(16, Math.min(canvasWidth, laneSpacing, panel.w + 6));
        const hitH = Math.max(40, Math.min(canvasHeight, panel.h + 14));
        const left = Math.max(0, Math.min(canvasWidth - hitW, panel.x - hitW / 2));
        const top = Math.max(0, Math.min(canvasHeight - hitH, panel.y - hitH / 2));
        el.style.visibility = layout.visible ? 'visible' : 'hidden';
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.style.width = `${hitW}px`;
        el.style.height = `${hitH}px`;
      });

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

  // Obsługa gestów Pointer Events (swipe + tapnięcie toru) na płótnie i na przyciskach odpowiedzi
  const handlePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (pausedRef.current || finishedRef.current) return;
    // Bez przechwytu na przyciskach — inaczej tapnięcie (click) nie trafiłoby do przycisku.
    if (event.target === canvasRef.current) event.currentTarget.setPointerCapture(event.pointerId);
    swipedOnAnswerRef.current = false;
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || pausedRef.current || finishedRef.current) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const onCanvas = event.target === canvasRef.current;

    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      swipedOnAnswerRef.current = !onCanvas;
      enqueueAction(dx < 0 ? 'left' : 'right');
      return;
    }
    if (Math.abs(dy) >= SWIPE_THRESHOLD_PX && Math.abs(dy) > Math.abs(dx)) {
      swipedOnAnswerRef.current = !onCanvas;
      enqueueAction(dy < 0 ? 'jump' : 'duck');
      return;
    }

    // Tapnięcie w przycisk odpowiedzi obsługuje jego onClick (działa też z klawiatury)
    if (!onCanvas) return;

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
      aria-label="Plansza Lumi Surfer"
      className="fixed inset-0 z-40 h-[100dvh] w-full min-w-0 overflow-hidden overscroll-none bg-[var(--bg-canvas)] md:relative md:inset-auto md:z-auto md:mx-auto md:h-auto md:max-w-4xl md:rounded-[28px] md:border-2 md:border-b-[5px] md:border-[var(--border-subtle)] md:border-b-[var(--border-3d-edge)] md:shadow-[0_6px_0_0_var(--border-3d-edge)]"
    >
      {/* Pełnoekranowa scena 3D (100dvh na mobile, zintegrowana arena na desktopie) z nakładanym HUD i sterowaniem */}
      <div className="relative h-full w-full overflow-hidden md:h-[min(80dvh,760px)]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          aria-label="Tor 3-pasmowy Lumi Surfer. Dotknij toru albo przesuń palcem w lewo, w prawo lub w górę, aby skoczyć."
          className="block h-full w-full touch-none select-none"
        />

        {/* Odpowiedzi leżą na tablicach bramek: pozycję co klatkę ustawia pętla renderu */}
        <div
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          role="group"
          aria-label="Odpowiedzi na bramkach: wybierz tor"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          {activeGate?.options.map((option, laneIdx) => (
            <button
              key={`${activeGate.itemId}-${laneIdx}`}
              ref={(el) => {
                answerRefs.current[laneIdx] = el;
              }}
              type="button"
              onClick={(event) => {
                // Click po swipie z tego przycisku pomijamy; klawiatura (detail 0) zawsze wybiera tor.
                const afterSwipe = swipedOnAnswerRef.current && event.detail > 0;
                swipedOnAnswerRef.current = false;
                if (!afterSwipe) enqueueAction(`lane${laneIdx}` as SurferActionKind);
              }}
              aria-pressed={hud.lane === laneIdx}
              aria-label={`Tor ${laneIdx + 1}: ${option.replace(/\$/g, '')}${hud.lane === laneIdx ? ' (wybrany)' : ''}`}
              className="pointer-events-auto invisible absolute cursor-pointer touch-none select-none focus-visible:outline-2 focus-visible:outline-[var(--accent-text)]"
            />
          ))}
        </div>

        {/* Pływający górny HUD arcade + kapsuła pytania w strefie nieba */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex min-w-0 max-w-full flex-col gap-1.5 pl-[max(8px,env(safe-area-inset-left))] pr-[max(8px,env(safe-area-inset-right))] pt-[max(10px,env(safe-area-inset-top))] sm:gap-2 md:px-3.5 md:pt-3">
          <div className="pointer-events-auto flex w-full min-w-0 flex-nowrap items-center justify-between gap-1 min-[360px]:gap-1.5">
            <div className="flex min-w-0 shrink items-center gap-1 min-[360px]:gap-1.5">
              <button
                type="button"
                onClick={handleExitRun}
                aria-label="Zakończ grę"
                className="inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] items-center justify-center gap-1.5 rounded-full border border-[var(--border-control)]/70 bg-[var(--bg-surface)]/80 px-2.5 text-xs font-extrabold text-[var(--text-primary)] shadow-md backdrop-blur-md transition-colors hover:border-[var(--danger)] hover:text-[var(--danger-text)] motion-safe:active:scale-95 min-[440px]:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
              >
                <X aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="hidden whitespace-nowrap min-[440px]:inline">Zakończ</span>
              </button>

              <div className="flex min-w-0 shrink items-center gap-1 rounded-full border border-[var(--border-control)]/70 bg-[var(--bg-surface)]/80 px-2 py-1.5 shadow-md backdrop-blur-md min-[360px]:gap-1.5 min-[360px]:px-2.5 sm:gap-2.5 sm:px-3.5">
                <div className="flex shrink-0 items-center gap-0.5 sm:gap-1" aria-label={`Tarcze biegu: ${hud.lives} z ${hud.maxLives}`}>
                  {Array.from({ length: hud.maxLives }, (_, idx) => (
                    <ShieldCheck
                      key={idx}
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 transition-all sm:h-[18px] sm:w-[18px] ${
                        idx < hud.lives
                          ? hud.lives === 1
                            ? 'scale-105 text-[var(--danger-text)]'
                            : 'scale-100 text-[var(--accent-text)]'
                          : 'scale-90 text-[var(--text-secondary)]/30'
                      }`}
                    />
                  ))}
                </div>
                <span className="h-3.5 w-px shrink-0 bg-[var(--border-subtle)] sm:h-4" aria-hidden="true" />
                <span className="font-display shrink-0 text-[13px] font-extrabold tabular-nums leading-none text-[var(--text-primary)] min-[360px]:text-sm sm:text-base">
                  {hud.score}
                  <span className="hidden text-[10px] font-bold text-[var(--text-secondary)] min-[380px]:inline sm:text-xs"> pkt</span>
                </span>
              </div>
            </div>

            <div className="flex min-w-0 shrink-0 items-center gap-1 min-[360px]:gap-1.5">
              <span
                aria-label={`${formatGatesCount(hud.gatesResolved)}, mnożnik combo ${multiplier.toFixed(1)}`}
                className="inline-flex min-w-0 shrink items-center gap-1 rounded-full border border-[var(--border-control)]/70 bg-[var(--bg-surface)]/80 px-2 py-1.5 text-[11px] font-extrabold leading-none tabular-nums text-[var(--text-primary)] shadow-md backdrop-blur-md sm:gap-1.5 sm:px-3 sm:text-xs"
              >
                <span className="truncate min-[380px]:hidden">{hud.gatesResolved} br.</span>
                <span className="hidden truncate min-[380px]:inline">{formatGatesCount(hud.gatesResolved)}</span>
                <span aria-hidden="true" className="shrink-0 text-[var(--border-control)]/60">·</span>
                <span
                  className={`font-display inline-flex shrink-0 items-center gap-0.5 rounded-full text-[11px] font-extrabold tabular-nums leading-none sm:text-xs ${
                    hud.streak > 0 && multiplier > 1
                      ? 'bg-[var(--accent-primary)] px-1.5 py-0.5 text-[var(--on-accent)] shadow-[0_1px_0_0_var(--accent-primary-edge)] sm:px-2'
                      : hud.streak > 0
                        ? 'text-[var(--accent-text)]'
                        : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {hud.streak >= 3 && (
                    <Flame aria-hidden="true" className="hidden h-3 w-3 shrink-0 min-[380px]:inline" />
                  )}
                  ×{multiplier.toFixed(1)}
                </span>
                {state.gameStats.surferBestScore > 0 && (
                  <span className="hidden shrink-0 text-[var(--text-secondary)] md:inline">
                    · rekord {state.gameStats.surferBestScore}
                  </span>
                )}
              </span>

              <button
                type="button"
                onClick={() => togglePause()}
                aria-label={paused ? 'Wznów grę' : 'Wstrzymaj grę'}
                className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] items-center justify-center rounded-full border border-[var(--border-control)]/70 bg-[var(--bg-surface)]/80 text-[var(--text-primary)] shadow-md backdrop-blur-md transition-colors hover:border-[var(--accent-primary)] motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
              >
                {paused ? (
                  <Play aria-hidden="true" className="h-5 w-5" />
                ) : (
                  <Pause aria-hidden="true" className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          <div className="pointer-events-auto mx-auto w-full min-w-0 max-w-2xl" aria-live="polite">
            <div
              className={`relative flex min-h-[68px] w-full min-w-0 flex-col items-center justify-center overflow-hidden rounded-2xl border bg-[var(--bg-surface)]/82 px-3 py-2 shadow-lg backdrop-blur-md transition-colors sm:min-h-[76px] sm:px-4 sm:py-2.5 ${
                hud.holding
                  ? 'border-[var(--accent-primary)]/85'
                  : 'border-[var(--border-control)]/65'
              }`}
            >
              {activeGate ? (
                <div className="flex w-full min-w-0 flex-col items-center justify-center">
                  <div className="flex min-h-[38px] w-full min-w-0 items-center justify-center sm:min-h-[42px]">
                    <p
                      className="min-w-0 max-w-full break-words text-center font-display text-[13px] font-extrabold leading-snug text-[var(--text-primary)] [overflow-wrap:anywhere] min-[360px]:text-sm sm:text-base lg:text-lg [&_.katex]:max-w-full [&_.katex]:whitespace-normal [&_.katex-display]:my-0"
                      aria-label={activeGate.promptAria}
                    >
                      <MathText text={activeGate.prompt} />
                    </p>
                  </div>
                  <p
                    role="timer"
                    aria-hidden={!hud.holding}
                    className={`mt-0.5 flex h-4 items-center justify-center text-center text-[11px] font-bold leading-none tabular-nums text-[var(--accent-text)] transition-opacity min-[360px]:text-xs ${
                      hud.holding ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                  >
                    Czas:&nbsp;<span ref={gateTimerRef} className="text-xs font-extrabold min-[360px]:text-sm" />&nbsp;s · „Biegnij” pomija czekanie
                  </p>
                  <div
                    role="presentation"
                    aria-hidden={!hud.holding}
                    className={`pointer-events-none absolute inset-x-0 bottom-0 h-1.5 w-full overflow-hidden bg-[var(--border-subtle)] transition-opacity ${
                      hud.holding ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    <div
                      ref={gateTimerBarRef}
                      className="h-full w-full origin-left bg-[var(--accent-primary)] data-[urgent=true]:bg-[var(--danger)]"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex w-full min-w-0 flex-col items-center justify-center text-center">
                  <p className="max-w-full font-display text-[13px] font-bold text-[var(--text-primary)] [overflow-wrap:anywhere] min-[360px]:text-sm sm:text-base">
                    {hud.ready
                      ? 'Rozpędzamy się. Następna bramka tuż przed Tobą!'
                      : 'Rozgrzewam tor dla Lumi…'}
                  </p>
                  {hud.dailyHint && (
                    <p className="mt-0.5 max-w-full text-[11px] text-[var(--text-secondary)] [overflow-wrap:anywhere] min-[360px]:text-xs sm:text-sm">
                      {hud.dailyHint}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dolna nakładka na torze: powiadomienia + pływające przyciski sterowania arcade (zero dolnego paska) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 bg-gradient-to-t from-[var(--bg-canvas)]/70 via-[var(--bg-canvas)]/20 to-transparent pl-[max(8px,env(safe-area-inset-left))] pr-[max(8px,env(safe-area-inset-right))] pb-[max(14px,env(safe-area-inset-bottom))] pt-5 md:px-4 md:pb-3.5">
          {/* Kafelki powiadomień: każdy wjeżdża (ease-out) i wyjeżdża (ease-in) osobno */}
          {!paused && tiles.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="mx-auto flex w-full max-w-xl flex-col gap-1.5 overflow-hidden"
            >
              {tiles.map((tile) => (
                <div
                  key={tile.id}
                  className={`${tile.leaving ? 'surfer-tile-out' : 'surfer-tile-in'} flex min-w-0 max-w-full items-center gap-2 rounded-2xl border-2 px-2.5 py-2 text-xs font-bold shadow-xl backdrop-blur-md min-[360px]:px-3 sm:px-3.5 sm:py-2.5 sm:text-sm ${
                    tile.kind === 'miss'
                      ? 'border-[var(--danger)] bg-[var(--bg-surface)]/90 text-[var(--danger-text)]'
                      : tile.kind === 'hit'
                        ? 'border-[var(--success)] bg-[var(--bg-surface)]/90 text-[var(--success-text)]'
                        : 'border-[var(--accent-primary)] bg-[var(--bg-surface)]/90 text-[var(--accent-text)]'
                  }`}
                >
                  {tile.kind === 'miss' ? (
                    <XCircle aria-hidden="true" className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                  ) : tile.kind === 'hit' ? (
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                  ) : (
                    <Zap aria-hidden="true" className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                  )}
                  <span className="min-w-0 leading-snug [overflow-wrap:anywhere]">
                    <MathText text={tile.text} />
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Sterowanie 3D nałożone bezpośrednio na dół drogi */}
          <div
            className="pointer-events-auto mx-auto flex w-full min-w-0 max-w-xl items-center justify-between gap-1.5 min-[360px]:gap-2 sm:gap-3"
            role="group"
            aria-label="Sterowanie Lumi"
          >
            <div className="flex shrink-0 items-center gap-0.5 rounded-2xl border border-[var(--border-control)]/60 bg-[var(--bg-surface)]/70 p-0.5 shadow-lg backdrop-blur-md min-[360px]:gap-1 min-[360px]:p-1">
              <button
                type="button"
                disabled={paused || !hud.ready}
                onClick={() => enqueueAction('left')}
                aria-label="Przesuń w lewo"
                className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] items-center justify-center rounded-xl border border-[var(--border-control)]/65 bg-[var(--bg-elevated)]/82 text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge),0_8px_18px_-4px_rgba(0,0,0,0.28)] backdrop-blur-md hover:border-[var(--text-secondary)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-100 motion-safe:ease-out motion-safe:active:translate-y-[2px] motion-safe:active:shadow-[0_1px_0_0_var(--border-3d-edge)] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 sm:h-12 sm:w-13 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
              >
                <ArrowLeft aria-hidden="true" className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
              </button>

              <div className="flex items-center gap-0.5 px-0.5 sm:gap-1 sm:px-1" aria-hidden="true">
                {([0, 1, 2] as const).map((laneIdx) => (
                  <span
                    key={laneIdx}
                    className={`h-2 rounded-full transition-all ${
                      hud.lane === laneIdx
                        ? 'w-2.5 bg-[var(--accent-primary)]'
                        : 'w-1.5 bg-[var(--border-control)]/55'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                disabled={paused || !hud.ready}
                onClick={() => enqueueAction('right')}
                aria-label="Przesuń w prawo"
                className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] items-center justify-center rounded-xl border border-[var(--border-control)]/65 bg-[var(--bg-elevated)]/82 text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge),0_8px_18px_-4px_rgba(0,0,0,0.28)] backdrop-blur-md hover:border-[var(--text-secondary)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-100 motion-safe:ease-out motion-safe:active:translate-y-[2px] motion-safe:active:shadow-[0_1px_0_0_var(--border-3d-edge)] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 sm:h-12 sm:w-13 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
              >
                <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
              </button>
            </div>

            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                disabled={paused || !hud.ready || hud.holding}
                onClick={() => enqueueAction('duck')}
                aria-label="Schyl się pod przeszkodą"
                className="inline-flex h-11 min-h-[44px] min-w-0 flex-1 cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[var(--border-control)]/65 bg-[var(--bg-elevated)]/82 px-2 font-display text-xs font-extrabold tracking-tight text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge),0_8px_18px_-4px_rgba(0,0,0,0.28)] backdrop-blur-md hover:border-[var(--text-secondary)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-100 motion-safe:ease-out motion-safe:active:translate-y-[2px] motion-safe:active:shadow-[0_1px_0_0_var(--border-3d-edge)] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 min-[360px]:gap-1.5 min-[360px]:px-2.5 min-[360px]:text-sm sm:h-12 sm:rounded-2xl sm:px-3.5 sm:text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
              >
                <ArrowDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0 min-[360px]:h-4 min-[360px]:w-4 sm:h-5 sm:w-5" />
                <span className="whitespace-nowrap">Schyl</span>
              </button>
              <button
                type="button"
                disabled={paused || !hud.ready}
                onClick={() => enqueueAction('jump')}
                aria-label={hud.holding ? 'Biegnij dalej' : 'Skok nad przeszkodą'}
                className="inline-flex h-11 min-h-[44px] min-w-0 flex-1 cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)]/90 px-2 font-display text-xs font-extrabold tracking-tight text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge),0_8px_18px_-4px_rgba(0,0,0,0.28)] backdrop-blur-md motion-safe:transition-[transform,box-shadow] motion-safe:duration-100 motion-safe:ease-out motion-safe:active:translate-y-[2px] motion-safe:active:shadow-[0_1px_0_0_var(--accent-primary-edge)] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 min-[360px]:gap-1.5 min-[360px]:px-2.5 min-[360px]:text-sm sm:h-12 sm:rounded-2xl sm:px-3.5 sm:text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
              >
                <ArrowUp aria-hidden="true" className="h-3.5 w-3.5 shrink-0 min-[360px]:h-4 min-[360px]:w-4 sm:h-5 sm:w-5" />
                <span className="whitespace-nowrap">{hud.holding ? 'Biegnij' : 'Skok'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Cienka świetlista linia zbliżania się bramki na dole areny */}
        <progress
          ref={gateProgressRef}
          id="surfer-gate-distance"
          aria-label="Zbliżanie do bramki"
          max={100}
          value={0}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1 w-full appearance-none overflow-hidden bg-transparent [&::-moz-progress-bar]:bg-[var(--accent-primary)] [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-[var(--accent-primary)]"
        />

        <style>{`
          @keyframes surfer-tile-in { from { opacity: 0; transform: translateY(16px) scale(0.94); } to { opacity: 1; transform: none; } }
          @keyframes surfer-tile-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(10px) scale(0.96); } }
          .surfer-tile-in { animation: surfer-tile-in 320ms ease-out both; }
          .surfer-tile-out { animation: surfer-tile-out ${TILE_EXIT_MS}ms ease-in both; }
          @media (prefers-reduced-motion: reduce) {
            .surfer-tile-in, .surfer-tile-out { animation-duration: 1ms; }
          }
        `}</style>

        {/* Nakładka pauzy (po ukryciu karty, utracie fokusu lub kliknięciu pauzy) */}
        {paused && (
          <div
            role="dialog"
            aria-modal="false"
            aria-label="Gra wstrzymana"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)]/88 p-4 text-center backdrop-blur-md"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-control)]/55 bg-[var(--bg-surface)]/80 px-3 py-1 text-xs font-bold text-[var(--text-secondary)]">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              {hud.mode === 'verified' ? 'Sesja nagradzana (serwer)' : 'Tryb treningowy'}
            </span>
            <p className="font-display text-xl font-extrabold text-[var(--text-primary)]">
              Pauza
            </p>
            <p className="max-w-xs text-xs text-[var(--text-secondary)]">
              Tor został zatrzymany. Wróć do biegu, gdy będziesz gotowy. Serca nauki są bezpieczne.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <TactileButton size="md" onClick={() => togglePause(false)}>
                <Play aria-hidden="true" className="h-4 w-4" />
                Wznów bieg
              </TactileButton>
              <button
                type="button"
                onClick={handleExitRun}
                className="inline-flex min-h-[44px] cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-control)]/70 bg-[var(--bg-surface)] px-4 py-2 text-sm font-bold text-[var(--text-secondary)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
              >
                <X aria-hidden="true" className="h-4 w-4" />
                Zakończ bieg
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pasek podpowiedzi klawiatury i trybu sesji poniżej areny na desktopie (nie zasłania linijki toru) */}
      <div className="hidden md:flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-[11px] font-medium text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
          {hud.mode === 'verified' ? 'Sesja nagradzana (serwer)' : 'Tryb treningowy'}
        </span>
        <span>
          Klawiatura: ← / → / A / D · Spacja (skok) · ↓ / S (schyl) · 1–3 (tor)
        </span>
      </div>
    </div>
  );
}
