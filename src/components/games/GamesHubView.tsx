'use client';

// src/components/games/GamesHubView.tsx
// Flagowy Arcade Hub Gier E8 w języku biletów Tactile 3D (ten sam co ekran Start):
// - Nagłówek z tytułem i szybkim wejściem do Sklepu Lumi,
// - Bilet Lumi Surfera w kolorze aktywnego przedmiotu: ekran z ilustracją, żetony rekordów,
//   linia perforacji i jedyny główny przycisk „Zagraj teraz”,
// - Taktylne karty pozostałych gier z głębią 3D (`box-shadow`, obrys 2 px, miękki cień otoczenia),
// - Powrót fokusu na kartę gry po zamknięciu sesji (`data-games-return-id`),
// - Pełna zgodność z kontraktami `GamesHubLaunchIntent` i `state.gameStats`.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Brain,
  Clock,
  CloudOff,
  Coins,
  Flame,
  Gamepad2,
  Link2,
  Play,
  ShieldCheck,
  ShoppingBag,
  SpellCheck,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type {
  GameChapterOption,
  GameEngineHostBaseProps,
  GameRewardResult,
} from './engines/GameEngineHost';
import {
  GAME_BLITZ_E8,
  GAME_MEMORY_E8,
  LUMI_MATH_SURFER_GAME,
  getGameConfigForChapter,
  getLanguageGames,
  ERROR_HUNT_CATEGORIES,
  isErrorHuntCategoryId,
  isLanguageMemoryCategoryId,
  LANGUAGE_MEMORY_CATEGORIES,
  loadGameDifficulty,
  pickFlagshipGameForChapter,
  resolveGameByIdOrLegacy,
  saveGameDifficulty,
  type GameDifficulty,
} from '../../data/games';
import { resolveLanguageGameCategoryForChapter } from '../../data/games/languageGames';
import {
  getGamesCatalogForSubject,
  getGamesForChapter,
} from '../layout/gameNavigation';
import {
  ALL_MATH_CHAPTER_IDS,
  type GameEngineType,
  type GameRoundResult,
  type GamesHubLaunchIntent,
  type MathGameDefinition,
} from '../../types/games';
import type { GameStats } from '../../types/gameRecords';
import { GameArtwork, type GameArtworkVariant } from './GameArtwork';
import { soundEngine } from '../../services/audio/soundEngine';
import { triggerHaptic } from '../../lib/haptics';
import { DeferredContent, retryableImport } from '../ui/DeferredContent';
import { focusGamesReturnTarget } from '../layout/useReturnFocus';

export type { GamesHubLaunchIntent };

const GameEngineHost = dynamic(
  () => retryableImport(() => import('./engines/GameEngineHost').then((module) => module.GameEngineHost)),
  { loading: () => <DeferredContent label="Ładowanie gry…" /> },
);

export interface GamesHubViewProps {
  /** Opcjonalna intencja wejścia z innego widoku (Start, Nauka, Powtórki). */
  launch?: (GamesHubLaunchIntent & { sourceTab?: string }) | null;
  /** Powrót do widoku źródłowego po zamknięciu sesji otwartej z kontekstu. */
  onExitToSource?: () => void;
  onPlayingChange?: (playing: boolean) => void;
}

const VALID_CHAPTER_SET = new Set<string>(ALL_MATH_CHAPTER_IDS);

export const GAME_CHAPTER_OPTIONS: readonly GameChapterOption[] = [
  { id: null, label: 'Miks E8 (wszystkie działy)' },
  { id: 'math_ch01', label: '1. Liczby i %' },
  { id: 'math_ch02', label: '2. Potęgi' },
  { id: 'math_ch03', label: '3. Algebra' },
  { id: 'math_ch04', label: '4. Kąty i trójkąty' },
  { id: 'math_ch05', label: '5. Czworokąty i XY' },
  { id: 'math_ch06', label: '6. Bryły' },
  { id: 'math_ch07', label: '7. Statystyka' },
];

const ENGINE_BADGES: Record<
  GameEngineType,
  { label: string; duration: string; icon: React.ComponentType<{ className?: string }> }
> = {
  lumi_math_surfer: { label: 'Wyścig 3D', duration: 'Bez limitu czasu', icon: Gamepad2 },
  memory_match: { label: 'Pary kart', duration: '~2 min', icon: Brain },
  speed_swipe: { label: 'Na czas', duration: '~1 min', icon: Zap },
  pair_connect: { label: 'Łączenie', duration: '~2 min', icon: Link2 },
  error_hunt: { label: 'Korekta', duration: '~2 min', icon: SpellCheck },
  step_builder: { label: 'Chronologia', duration: '~2 min', icon: Clock },
  scale_and_axis: { label: 'Waga i oś', duration: '~2 min', icon: Gamepad2 },
  quick_calculation_grid: { label: 'Siatka', duration: '~1 min', icon: Gamepad2 },
};

/**
 * Akcent przedmiotu dla biletu gry głównej (konwencja ekranu Start:
 * matematyka żółta, polski różowa, angielski zielona).
 */
const HUB_SUBJECT_TONE: Record<string, string> = {
  math: '[--subj:var(--accent-primary)] [--subj-edge:var(--accent-primary-edge)] [--subj-text:var(--accent-text)] [--subj-on:var(--on-accent)]',
  polish: '[--subj:var(--danger)] [--subj-edge:var(--danger-edge)] [--subj-text:var(--danger-text)] [--subj-on:var(--on-danger)]',
  english: '[--subj:var(--success)] [--subj-edge:var(--success-edge)] [--subj-text:var(--success-text)] [--subj-on:var(--on-success)]',
};

/** Kolor twardej krawędzi i miękkiego cienia otoczenia zależny od motywu (Solar / Nocturne). */
const HUB_THEME_VARS =
  '[--hub-edge:var(--border-3d-edge)] [--hub-ambient:rgb(92_74_24/0.2)] dark:[--hub-edge:color-mix(in_srgb,var(--border-subtle)_72%,var(--bg-canvas))] dark:[--hub-ambient:rgb(0_0_0/0.6)]';

/** Wspólne wciśnięcie taktylne przycisków huba. */
const HUB_PRESS =
  'transition-[background-color,box-shadow,translate,filter] duration-100 active:translate-y-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:active:translate-y-0';

interface ActiveGameSession {
  baseGame: MathGameDefinition;
  configuredGame: MathGameDefinition;
  chapterId: string | null;
  difficulty: GameDifficulty;
  playKey: number;
  launchedFromSource: boolean;
}

function normalizeChapterId(chapterId?: string | null): string | null {
  return chapterId &&
    (VALID_CHAPTER_SET.has(chapterId) || isLanguageMemoryCategoryId(chapterId) || isErrorHuntCategoryId(chapterId))
    ? chapterId
    : null;
}

function buildLaunchSignature(launch?: GamesHubLaunchIntent | null): string {
  if (!launch) return '';
  return `${launch.mode ?? 'catalog'}:${launch.gameId ?? ''}:${launch.chapterId ?? ''}`;
}

/**
 * Opis gry w hubie bez separatorów typograficznych: myślnik i kropka rozdzielająca
 * człony zdania zamieniają się w przecinek. Znak mnożenia w zapisie (`2 · 3`, `a · b`) zostaje.
 */
function formatGameCopy(text: string): string {
  return text
    .replace(/\s*[\u2014\u2013]\s*/g, ', ')
    .replace(/(?<=[A-Za-zÀ-ž]{2})\s\u00b7\s(?=[A-Za-zÀ-ž]{2})/g, ', ');
}

function artworkSubject(subject: string): 'polish' | 'english' | undefined {
  return subject === 'polish' || subject === 'english' ? subject : undefined;
}

function artworkVariantForGame(game: MathGameDefinition): GameArtworkVariant {
  switch (game.engineType) {
    case 'lumi_math_surfer':
      return 'surfer';
    case 'memory_match':
      return 'memory';
    case 'error_hunt':
      return 'dictation';
    case 'step_builder':
      return 'timeline';
    case 'pair_connect':
      return 'pairs';
    default:
      return 'blitz';
  }
}

export function GamesHubView({ launch, onExitToSource, onPlayingChange }: GamesHubViewProps) {
  const {
    state,
    hasStudentAccount,
    setActiveTab,
    recordGameResult,
    applyVerifiedGameStats,
    creditGameRoundChallenge,
    pendingGameRecords,
  } = useAppState();
  const [session, setSession] = useState<ActiveGameSession | null>(null);
  const [sessionStage, setSessionStage] = useState<'intro' | 'playing' | 'summary' | 'round_feedback'>('intro');
  const sessionRef = useRef<ActiveGameSession | null>(null);
  const appliedLaunchSigRef = useRef<string>('');
  // Id karty, na którą wraca fokus klawiatury po zamknięciu sesji otwartej z katalogu.
  const pendingReturnFocusRef = useRef<string | null>(null);
  // Sesja z innego przedmiotu jest ukryta, dopóki uczeń nie wróci do jego widoku.
  const visibleSession =
    session && session.baseGame.subjectId === state.activeSubject ? session : null;
  const playing = Boolean(visibleSession);

  useEffect(() => {
    onPlayingChange?.(playing);
  }, [onPlayingChange, playing]);

  useEffect(() => () => onPlayingChange?.(false), [onPlayingChange]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    if (playing) return;
    const focusId = pendingReturnFocusRef.current;
    if (!focusId) return;
    pendingReturnFocusRef.current = null;
    const rafId = window.requestAnimationFrame(() => focusGamesReturnTarget(focusId));
    return () => window.cancelAnimationFrame(rafId);
  }, [playing]);

  const openFlagshipGame = useCallback(
    (
      baseGame: MathGameDefinition,
      chapterId: string | null = null,
      launchedFromSource = false
    ) => {
      triggerHaptic('tap');
      soundEngine.play('tap');
      const mappedLanguageCategory =
        baseGame.subjectId !== 'math'
          ? resolveLanguageGameCategoryForChapter(baseGame.engineType, chapterId)
          : null;
      // Memory i Dyktando błędów z polskiego/angielskiego nie mają miksu: startują z kategorią działu lub pierwszą.
      const normalizedChapter =
        mappedLanguageCategory ??
        normalizeChapterId(chapterId) ??
        (baseGame.engineType === 'memory_match' && baseGame.subjectId !== 'math'
          ? LANGUAGE_MEMORY_CATEGORIES[baseGame.subjectId as 'polish' | 'english'][0].id
          : baseGame.engineType === 'error_hunt' && baseGame.subjectId !== 'math'
            ? ERROR_HUNT_CATEGORIES[baseGame.subjectId as 'polish' | 'english'][0].id
            : null);
      const difficulty = loadGameDifficulty(baseGame.id);
      setSession({
        baseGame,
        configuredGame: getGameConfigForChapter(baseGame, normalizedChapter, Math.random, difficulty),
        chapterId: normalizedChapter,
        difficulty,
        playKey: 0,
        launchedFromSource,
      });
    },
    []
  );

  const handleSelectChapter = useCallback((nextChapterId: string | null) => {
    soundEngine.play('tap');
    const normalized = normalizeChapterId(nextChapterId);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        chapterId: normalized,
        configuredGame: getGameConfigForChapter(prev.baseGame, normalized, Math.random, prev.difficulty),
      };
    });
  }, []);

  const handleSelectDifficulty = useCallback((difficulty: GameDifficulty) => {
    soundEngine.play('tap');
    setSession((prev) => {
      if (!prev) return prev;
      saveGameDifficulty(prev.baseGame.id, difficulty);
      return {
        ...prev,
        difficulty,
        configuredGame: getGameConfigForChapter(prev.baseGame, prev.chapterId, Math.random, difficulty),
      };
    });
  }, []);

  const handlePrepareRound = useCallback(() => {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        configuredGame: getGameConfigForChapter(prev.baseGame, prev.chapterId, Math.random, prev.difficulty),
      };
    });
  }, []);

  // Obsługa intencji wejścia ze Startu / Nauki / Powtórek (`catalog` | `game` | `quickRound`)
  useEffect(() => {
    const sig = buildLaunchSignature(launch);
    if (!sig) {
      appliedLaunchSigRef.current = '';
      return;
    }
    if (sig === appliedLaunchSigRef.current) return;

    const subjectCatalog = getGamesCatalogForSubject(state.activeSubject);
    if (launch?.mode === 'game' && launch.gameId) {
      const target =
        subjectCatalog.find((game) => game.id === launch.gameId) ??
        (state.activeSubject === 'math'
          ? resolveGameByIdOrLegacy(launch.gameId)
          : undefined);
      if (!target) return;
      appliedLaunchSigRef.current = sig;
      queueMicrotask(() => {
        openFlagshipGame(target, launch.chapterId ?? null, true);
      });
      return;
    }

    if (launch?.mode === 'quickRound') {
      appliedLaunchSigRef.current = sig;
      queueMicrotask(() => {
        if (state.activeSubject === 'math') {
          const targetChapter = normalizeChapterId(launch.chapterId);
          const chosen = pickFlagshipGameForChapter(targetChapter);
          const base =
            resolveGameByIdOrLegacy(chosen.id) ?? LUMI_MATH_SURFER_GAME;
          openFlagshipGame(base, targetChapter, true);
          return;
        }
        const chapterPool = launch.chapterId
          ? getGamesForChapter(launch.chapterId, subjectCatalog)
          : subjectCatalog;
        const candidates = chapterPool.length > 0 ? chapterPool : subjectCatalog;
        const chosen =
          candidates[Math.floor(Math.random() * candidates.length)] ??
          candidates[0];
        if (chosen) {
          openFlagshipGame(chosen, launch.chapterId ?? null, true);
        }
      });
    }
  }, [launch, openFlagshipGame, state.activeSubject]);

  const exitSession = useCallback(() => {
    soundEngine.play('tap');
    const current = sessionRef.current;
    const wasFromSource = current?.launchedFromSource ?? false;
    pendingReturnFocusRef.current =
      current && !wasFromSource ? `games-hub:${current.baseGame.id}` : null;
    setSession(null);
    if (wasFromSource && onExitToSource) {
      onExitToSource();
    }
  }, [onExitToSource]);

  const handleRecordGameResult = useCallback(
    (
      result: GameRoundResult,
      options?: { surferPractice?: { score: number; streak: number } }
    ): GameRewardResult => {
      return recordGameResult(result, {
        surferPractice: options?.surferPractice,
      });
    },
    [recordGameResult]
  );

  // Zweryfikowana runda Surfera omija recordGameResult, więc wyzwanie dnia zaliczamy tutaj
  // (raz na rozliczony bieg; applyVerifiedGameStats woła też synchronizacja chmury).
  const handleVerifiedGameStats = useCallback(
    async (uid: string, stats: GameStats) => {
      await applyVerifiedGameStats(uid, stats);
      creditGameRoundChallenge();
    },
    [applyVerifiedGameStats, creditGameRoundChallenge]
  );

  const handleComplete = useCallback(() => {
    // Pojedyncza sesja flagowej gry zapisuje wynik przez `recordGameResult` / `/api/games/surfer`.
  }, []);

  if (visibleSession) {
    const { configuredGame, chapterId, launchedFromSource } = visibleSession;
    const exitTargetLabel = launchedFromSource && onExitToSource
      ? launch?.sourceTab === 'vault'
        ? 'Wróć do powtórek'
        : launch?.sourceTab === 'learn'
          ? 'Wróć do nauki'
          : launch?.sourceTab === 'start'
            ? 'Wróć na Start'
            : 'Wróć'
      : 'Wróć do gier';
    const headerExitLabel =
      sessionStage === 'playing' ? 'Zakończ rundę' : exitTargetLabel;
    return (
      <div className="w-full max-w-full overflow-x-hidden">
        <div className="mb-2 flex items-center justify-between gap-3 px-1">
          <p className="min-w-0 truncate text-sm font-bold text-[var(--text-secondary)]">
            {configuredGame.name}
          </p>
          <button
            type="button"
            onClick={exitSession}
            className="min-h-[44px] shrink-0 cursor-pointer touch-manipulation rounded-xl px-3 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-text)]"
          >
            {headerExitLabel}
          </button>
        </div>
        <GameHostForDefinition
          key={`${configuredGame.id}-${visibleSession.playKey}`}
          game={configuredGame}
          gameId={configuredGame.id}
          chapterId={chapterId ?? undefined}
          name={configuredGame.name}
          onComplete={handleComplete}
          recordGameResult={handleRecordGameResult}
          onVerifiedGameStats={handleVerifiedGameStats}
          onExit={exitSession}
          exitLabel={exitTargetLabel}
          onStageChange={setSessionStage}
          onPrepareRound={handlePrepareRound}
          difficultySelector={{ value: visibleSession.difficulty, onChange: handleSelectDifficulty }}
          chapterSelector={
            state.activeSubject === 'math'
              ? {
                  selectedChapterId: chapterId,
                  onSelectChapter: handleSelectChapter,
                  options: GAME_CHAPTER_OPTIONS,
                }
              : configuredGame.engineType === 'memory_match'
                ? {
                    selectedChapterId: chapterId,
                    onSelectChapter: handleSelectChapter,
                    options: LANGUAGE_MEMORY_CATEGORIES[state.activeSubject as 'polish' | 'english'].map(
                      ({ id, label }) => ({ id, label })
                    ),
                    allowMix: false,
                    groupLabel: 'Kategoria',
                  }
                : configuredGame.engineType === 'error_hunt'
                  ? {
                      selectedChapterId: chapterId,
                      onSelectChapter: handleSelectChapter,
                      options: ERROR_HUNT_CATEGORIES[state.activeSubject as 'polish' | 'english'].map(
                        ({ id, label }) => ({ id, label })
                      ),
                      allowMix: false,
                      groupLabel: 'Tryb',
                    }
                  : undefined
          }
        />
      </div>
    );
  }

  const surferBestScore = state.gameStats.surferBestScore;
  const surferBestStreak = state.gameStats.surferBestStreak;

  const activeSubject = state.activeSubject;
  const isMath = activeSubject === 'math';
  const language = isMath ? null : getLanguageGames(activeSubject as 'polish' | 'english');
  const surferGame = language?.surfer ?? LUMI_MATH_SURFER_GAME;
  const surferPlays =
    state.gameStats.records[surferGame.id]?.playsCount ?? 0;
  const secondaryFlagships = language
    ? [language.memory, language.blitz, language.pairs, ...(language.dictation ? [language.dictation] : []), ...(language.timeline ? [language.timeline] : [])]
    : [GAME_MEMORY_E8, GAME_BLITZ_E8];
  const subjectTone = HUB_SUBJECT_TONE[activeSubject] ?? HUB_SUBJECT_TONE.math;

  const surferStats: ReadonlyArray<{
    label: string;
    value: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
  }> = [
    { label: 'Rekord', value: `${surferBestScore} pkt`, icon: Trophy, iconClass: 'text-[var(--accent-text)]' },
    { label: 'Seria', value: String(surferBestStreak), icon: Flame, iconClass: 'text-[var(--combo-fire)]' },
    { label: 'Rundy', value: String(surferPlays), icon: Gamepad2, iconClass: 'text-[var(--info-text)]' },
  ];

  return (
    <section
      aria-labelledby="games-hub-title"
      data-subject={activeSubject}
      className={`w-full max-w-full space-y-5 overflow-x-hidden px-0.5 pb-2 sm:space-y-6 ${HUB_THEME_VARS} ${subjectTone}`}
    >
      {/* Nagłówek: tytuł działu gier i szybkie wejście do Sklepu Lumi. */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1
            id="games-hub-title"
            className="page-heading font-display text-[var(--text-primary)] [overflow-wrap:anywhere]"
          >
            {isMath
              ? 'Gry matematyczne'
              : activeSubject === 'polish'
                ? 'Gry: polski'
                : 'Gry: angielski'}
          </h1>
          {pendingGameRecords > 0 && (
            <p
              role="status"
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]"
            >
              <CloudOff aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>Wyniki do wysłania: {pendingGameRecords}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            soundEngine.play('tap');
            setActiveTab('profile', 'shop');
          }}
          aria-label={`Otwórz Sklep Lumi (${state.coins} monet)`}
          className={`inline-flex min-h-[44px] shrink-0 cursor-pointer touch-manipulation select-none items-center gap-2 rounded-2xl bg-[var(--bg-surface)] py-1.5 pl-3 pr-1.5 font-display text-sm font-extrabold text-[var(--text-primary)] ${HUB_PRESS} shadow-[inset_0_0_0_2px_var(--border-subtle),0_4px_0_0_var(--hub-edge)] hover:bg-[var(--bg-elevated)] active:shadow-[inset_0_0_0_2px_var(--border-subtle),0_1px_0_0_var(--hub-edge)]`}
        >
          <ShoppingBag aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
          <span className="hidden min-[390px]:inline">Sklep</span>
          <span className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)]/16 px-2 py-1 text-xs font-black tabular-nums text-[var(--accent-text)]">
            <Coins aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {state.coins}
          </span>
        </button>
      </header>

      {/* Tier 1: bilet Lumi Surfera w kolorze przedmiotu. Jedyny dominujący element i jedyny główny CTA. */}
      <article
        aria-labelledby="hub-surfer-title"
        className="relative overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--subj)_14%,var(--bg-surface))_0%,var(--bg-surface)_64%)] shadow-[inset_0_0_0_2px_var(--subj),inset_0_4px_0_0_rgb(255_255_255/0.07),0_8px_0_0_var(--subj-edge),0_26px_40px_-22px_color-mix(in_srgb,var(--subj)_60%,transparent)]"
      >
        <div className="grid gap-4 p-3.5 min-[390px]:p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,44%)] md:items-center md:gap-7">
          {/* Ekran automatu: ilustracja gry w ramce. */}
          <div className="relative overflow-hidden rounded-2xl bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--subj)_55%,transparent),0_4px_0_0_var(--subj-edge)] md:order-2">
            <GameArtwork
              variant="surfer"
              subject={artworkSubject(activeSubject)}
              className="max-[389px]:max-h-[150px]"
            />
          </div>

          <div className="min-w-0 md:order-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[color-mix(in_srgb,var(--subj)_20%,transparent)] px-2.5 py-1 font-display text-xs font-extrabold text-[var(--subj-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--subj)_60%,transparent)]">
                <Gamepad2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>Gra główna</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs font-bold text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--success-text)]" />
                <span>Serca bezpieczne</span>
              </span>
            </div>

            <h2
              id="hub-surfer-title"
              className="mt-3 font-display text-[1.5rem] leading-[1.12] font-extrabold tracking-[-0.025em] text-balance text-[var(--text-primary)] min-[390px]:text-[1.75rem] sm:text-[2.125rem] [overflow-wrap:anywhere]"
            >
              {surferGame.name}
            </h2>
            <p className="mt-1 line-clamp-2 max-w-prose text-sm leading-snug text-[var(--text-secondary)]">
              {formatGameCopy(surferGame.shortDescription)}
            </p>

            {/* Żetony rekordów: wartość na pierwszym planie, etykieta drugim. */}
            <dl className="mt-3.5 grid grid-cols-3 gap-2">
              {surferStats.map(({ label, value, icon: StatIcon, iconClass }) => (
                <div
                  key={label}
                  className="flex min-w-0 flex-col-reverse items-center gap-0.5 rounded-2xl bg-[var(--bg-surface)] px-1.5 py-2 text-center shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_3px_0_0_var(--hub-edge)]"
                >
                  <dt className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                    <StatIcon aria-hidden="true" className={`h-3 w-3 shrink-0 ${iconClass}`} />
                    {label}
                  </dt>
                  <dd className="max-w-full truncate font-display text-base font-extrabold leading-tight tabular-nums text-[var(--text-primary)] sm:text-lg">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Odcinek biletu: linia perforacji oddziela informację od akcji. */}
        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 border-t-2 border-dashed border-[color-mix(in_srgb,var(--subj)_45%,transparent)] px-3.5 pt-3.5 pb-4 min-[390px]:px-4 min-[390px]:pt-4 min-[390px]:pb-5 sm:px-6 sm:pb-6">
          <span
            aria-hidden="true"
            className="absolute -top-3 -left-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--subj)]"
          />
          <span
            aria-hidden="true"
            className="absolute -top-3 -right-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--subj)]"
          />
          <button
            type="button"
            data-games-return-id={`games-hub:${surferGame.id}`}
            onClick={() => openFlagshipGame(surferGame, null, false)}
            className={`inline-flex min-h-[56px] w-full cursor-pointer touch-manipulation select-none items-center justify-center gap-2.5 rounded-2xl bg-[var(--subj)] px-6 font-display text-base font-extrabold tracking-tight text-[var(--subj-on)] ${HUB_PRESS} shadow-[inset_0_0_0_2px_var(--subj-edge),inset_0_3px_0_0_rgb(255_255_255/0.22),0_5px_0_0_var(--subj-edge)] hover:brightness-[1.04] active:shadow-[inset_0_0_0_2px_var(--subj-edge),0_1px_0_0_var(--subj-edge)] sm:w-auto sm:min-w-[16rem]`}
          >
            <Play aria-hidden="true" className="h-5 w-5 shrink-0 fill-current" />
            <span>Zagraj teraz</span>
          </button>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
            <Coins aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
            <span>{hasStudentAccount ? 'XP do Ligi i monety za każdy bieg' : 'Monety za każdy bieg'}</span>
          </p>
        </div>
      </article>

      {/* Tier 2: pozostałe gry jako taktylne karty. */}
      <section aria-labelledby="hub-more-games" className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="hub-more-games"
            className="font-display text-lg font-extrabold tracking-[-0.015em] text-[var(--text-primary)] sm:text-xl"
          >
            Szybkie gry
          </h2>
          <span className="text-xs font-bold tabular-nums text-[var(--text-secondary)]">
            {secondaryFlagships.length} {secondaryFlagships.length < 5 ? 'gry' : 'gier'}
          </span>
        </div>

        <div
          className={`grid grid-cols-1 gap-3.5 min-[540px]:grid-cols-2 sm:gap-4 ${
            secondaryFlagships.length >= 3 ? 'lg:grid-cols-3' : ''
          }`}
        >
          {secondaryFlagships.map((game) => {
            const record = state.gameStats.records[game.id];
            const bestScore = record?.bestScore ?? 0;
            const titleId = `hub-card-${game.id}`;
            const badge = ENGINE_BADGES[game.engineType];
            const BadgeIcon = badge.icon;

            return (
              <article
                key={game.id}
                aria-labelledby={titleId}
                className="group relative grid min-w-0 grid-cols-[minmax(0,42%)_minmax(0,1fr)] items-center gap-3 rounded-[22px] bg-[var(--bg-surface)] p-3 shadow-[inset_0_0_0_2px_var(--border-subtle),0_5px_0_0_var(--hub-edge),0_18px_30px_-20px_var(--hub-ambient)] transition-[box-shadow,translate] duration-100 has-[button:active]:translate-y-[3px] has-[button:active]:shadow-[inset_0_0_0_2px_var(--subj),0_2px_0_0_var(--hub-edge)] hover:shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--subj)_70%,var(--border-subtle)),0_5px_0_0_var(--hub-edge),0_18px_30px_-20px_var(--hub-ambient)] motion-reduce:transition-none motion-reduce:has-[button:active]:translate-y-0 min-[540px]:grid-cols-1 min-[540px]:items-stretch min-[540px]:p-3.5"
              >
                <div className="overflow-hidden rounded-2xl bg-[var(--bg-canvas)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                  <GameArtwork
                    variant={artworkVariantForGame(game)}
                    subject={artworkSubject(game.subjectId)}
                  />
                </div>

                <div className="flex min-w-0 flex-col gap-2 min-[540px]:gap-2.5">
                  <div className="min-w-0">
                    <h3
                      id={titleId}
                      className="font-display text-base leading-tight font-extrabold tracking-tight text-[var(--text-primary)] min-[540px]:text-lg [overflow-wrap:anywhere]"
                    >
                      {game.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm leading-snug text-[var(--text-secondary)] max-[539px]:hidden">
                      {formatGameCopy(game.shortDescription)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                      <BadgeIcon aria-hidden="true" className="h-3 w-3 shrink-0 text-[var(--info-text)]" />
                      <span>{badge.label}</span>
                    </span>
                    {bestScore > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)]/14 px-1.5 py-0.5 tabular-nums text-[var(--accent-text)]">
                        <Trophy aria-hidden="true" className="h-3 w-3 shrink-0" />
                        <span>{bestScore}%</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 tabular-nums text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                        <Clock aria-hidden="true" className="h-3 w-3 shrink-0" />
                        <span>{badge.duration}</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    data-games-return-id={`games-hub:${game.id}`}
                    aria-describedby={titleId}
                    onClick={() => openFlagshipGame(game, null, false)}
                    className="inline-flex min-h-[44px] w-full cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-xl bg-[var(--bg-elevated)] px-3 font-display text-sm font-extrabold tracking-tight text-[var(--text-primary)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_3px_0_0_var(--hub-edge)] transition-[background-color,color,box-shadow] duration-100 after:absolute after:inset-0 after:rounded-[22px] group-hover:bg-[var(--subj)] group-hover:text-[var(--subj-on)] group-hover:shadow-[inset_0_0_0_2px_var(--subj-edge),0_3px_0_0_var(--subj-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none min-[540px]:mt-auto min-[540px]:min-h-[46px]"
                  >
                    <Play aria-hidden="true" className="h-4 w-4 shrink-0 fill-current" />
                    <span>Zagraj</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </section>
  );
}

interface GameHostForDefinitionProps extends GameEngineHostBaseProps {
  game: MathGameDefinition;
}

function GameHostForDefinition({ game, ...hostProps }: GameHostForDefinitionProps) {
  switch (game.engineType) {
    case 'lumi_math_surfer':
      return (
        <GameEngineHost
          {...hostProps}
          engineType="lumi_math_surfer"
          config={game.config}
        />
      );
    case 'memory_match':
      return (
        <GameEngineHost {...hostProps} engineType="memory_match" config={game.config} />
      );
    case 'speed_swipe':
      return (
        <GameEngineHost {...hostProps} engineType="speed_swipe" config={game.config} />
      );
    case 'pair_connect':
      return (
        <GameEngineHost {...hostProps} engineType="pair_connect" config={game.config} />
      );
    case 'step_builder':
      return (
        <GameEngineHost {...hostProps} engineType="step_builder" config={game.config} />
      );
    case 'scale_and_axis':
      return (
        <GameEngineHost {...hostProps} engineType="scale_and_axis" config={game.config} />
      );
    case 'quick_calculation_grid':
      return (
        <GameEngineHost
          {...hostProps}
          engineType="quick_calculation_grid"
          config={game.config}
        />
      );
    case 'error_hunt':
      return (
        <GameEngineHost {...hostProps} engineType="error_hunt" config={game.config} />
      );
  }
}
