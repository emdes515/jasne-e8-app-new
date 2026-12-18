'use client';

// src/components/games/GamesHubView.tsx
// Flagowy Arcade Hub Gier E8 w estetyce Tactile 3D Gaming:
// - Nagłówek z pigułką realnych statystyk i rekordów z `state.gameStats`,
// - Karta Spotlight dla Lumi Surfera (3D powierzchnia, ramka ilustracji SVG, odznaki rekordu, główne CTA),
// - Taktylna 2-kolumnowa siatka pozostałych gier (Memory, Błyskawica E8, Pary, Dyktando/Error Hunt, Oś czasu)
//   z głębią 3D (`box-shadow`), etykietami trybów, rekordami i płynnym wciśnięciem,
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
import { DeferredContent, retryableImport } from '../ui/DeferredContent';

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

  const openFlagshipGame = useCallback(
    (
      baseGame: MathGameDefinition,
      chapterId: string | null = null,
      launchedFromSource = false
    ) => {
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
    const wasFromSource = sessionRef.current?.launchedFromSource ?? false;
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

  const isMath = state.activeSubject === 'math';
  const language = isMath ? null : getLanguageGames(state.activeSubject as 'polish' | 'english');
  const surferGame = language?.surfer ?? LUMI_MATH_SURFER_GAME;
  const surferPlays =
    state.gameStats.records[surferGame.id]?.playsCount ?? 0;
  const secondaryFlagships = language
    ? [language.memory, language.blitz, language.pairs, ...(language.dictation ? [language.dictation] : []), ...(language.timeline ? [language.timeline] : [])]
    : [GAME_MEMORY_E8, GAME_BLITZ_E8];

  const subjectGames = [surferGame, ...secondaryFlagships];
  const totalSubjectPlays = subjectGames.reduce(
    (sum, game) => sum + (state.gameStats.records[game.id]?.playsCount ?? 0),
    0
  );
  const bestMiniGameScore = secondaryFlagships.reduce(
    (max, game) => Math.max(max, state.gameStats.records[game.id]?.bestScore ?? 0),
    0
  );

  return (
    <section
      aria-labelledby="games-hub-title"
      className="w-full max-w-full space-y-5 overflow-x-hidden"
    >
      {/* Nagłówek Arcade Launcher z szybkim dostępem do Sklepu Lumi */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1
            id="games-hub-title"
            className="page-heading font-display text-[var(--text-primary)]"
          >
            {isMath
              ? 'Gry matematyczne E8'
              : state.activeSubject === 'polish'
                ? 'Gry: język polski'
                : 'Gry: język angielski'}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--success-edge)]/35 bg-[var(--success)]/12 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--success-text)]">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>Serca bezpieczne</span>
            </span>
            <span
              aria-label="Podsumowanie wyników w grach"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--text-secondary)]"
            >
              <Trophy aria-hidden="true" className="h-3 w-3 shrink-0 text-[var(--accent-text)]" />
              {surferBestScore > 0 ? (
                <span>Surfer {surferBestScore} pkt</span>
              ) : bestMiniGameScore > 0 ? (
                <span>Rekord {bestMiniGameScore}%</span>
              ) : (
                <span>
                  {totalSubjectPlays}{' '}
                  {totalSubjectPlays === 1
                    ? 'runda'
                    : totalSubjectPlays >= 2 && totalSubjectPlays <= 4
                      ? 'rundy'
                      : 'rund'}
                </span>
              )}
            </span>
            {pendingGameRecords > 0 && (
              <span
                role="status"
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[var(--text-secondary)]"
              >
                <CloudOff aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span>Sync: {pendingGameRecords}</span>
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.play('tap');
            setActiveTab('profile', 'shop');
          }}
          aria-label={`Otwórz Sklep Lumi (${state.coins} monet)`}
          className="inline-flex min-h-[44px] w-full shrink-0 cursor-pointer touch-manipulation select-none items-center justify-between gap-2.5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-extrabold font-display tabular-nums text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-all duration-150 hover:border-[var(--accent-primary)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] sm:w-auto sm:justify-center"
        >
          <span className="inline-flex items-center gap-1.5">
            <ShoppingBag aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
            <span>Sklep Lumi</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)]/16 px-2 py-0.5 text-[11px] font-black text-[var(--accent-text)]">
            <Coins aria-hidden="true" className="h-3 w-3 shrink-0" />
            {state.coins}
          </span>
        </button>
      </header>

      {/* 1. Flagowy Baner Arcade: Lumi Surfer */}
      <article
        aria-labelledby="hub-surfer-title"
        className="group relative overflow-hidden rounded-3xl border-2 border-[var(--accent-primary-edge)]/65 bg-[var(--bg-surface)] shadow-[0_6px_0_0_var(--border-3d-edge)] transition-all duration-150 motion-reduce:transition-none hover:border-[var(--accent-primary)] active:translate-y-[3px] active:shadow-[0_3px_0_0_var(--border-3d-edge)] motion-reduce:active:translate-y-0"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[var(--accent-primary)]/12 blur-2xl"
        />
        <div className="relative grid w-full grid-cols-1 items-center gap-4 p-4 sm:gap-6 sm:p-6 md:grid-cols-[1.12fr_1fr] md:gap-8 md:p-7">
          <div className="order-2 min-w-0 md:order-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--on-accent)]">
                <Gamepad2 aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span>Gra główna</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--info-edge)]/40 bg-[var(--info)]/12 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--info-text)]">
                <Zap aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span>{hasStudentAccount ? 'XP do Ligi i monety' : 'Monety i trening'}</span>
              </span>
            </div>

            <h2
              id="hub-surfer-title"
              className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl md:text-4xl"
            >
              {surferGame.name}
            </h2>
            <p className="mt-1.5 max-w-prose text-sm leading-snug text-[var(--text-secondary)] sm:text-base">
              {surferGame.shortDescription}
            </p>

            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-2 shadow-[0_2px_0_0_var(--border-3d-edge)]">
                <dt className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                  <Trophy aria-hidden="true" className="h-3 w-3 shrink-0 text-[var(--accent-text)]" />
                  Rekord
                </dt>
                <dd className="mt-0.5 truncate font-display text-sm font-extrabold tabular-nums text-[var(--text-primary)] sm:text-base">
                  {surferBestScore} pkt
                </dd>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-2 shadow-[0_2px_0_0_var(--border-3d-edge)]">
                <dt className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                  <Flame aria-hidden="true" className="h-3 w-3 shrink-0 text-[var(--combo-fire)]" />
                  Seria
                </dt>
                <dd className="mt-0.5 truncate font-display text-sm font-extrabold tabular-nums text-[var(--text-primary)] sm:text-base">
                  {surferBestStreak}
                </dd>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-2 shadow-[0_2px_0_0_var(--border-3d-edge)]">
                <dt className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                  <Gamepad2 aria-hidden="true" className="h-3 w-3 shrink-0 text-[var(--info-text)]" />
                  Rundy
                </dt>
                <dd className="mt-0.5 truncate font-display text-sm font-extrabold tabular-nums text-[var(--text-primary)] sm:text-base">
                  {surferPlays}
                </dd>
              </div>
            </dl>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => openFlagshipGame(surferGame, null, false)}
                className="after:absolute after:inset-0 inline-flex min-h-[54px] w-full cursor-pointer touch-manipulation select-none items-center justify-center gap-2.5 rounded-2xl border-2 border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-6 py-3 font-display text-base font-extrabold tracking-tight text-[var(--on-accent)] shadow-[0_5px_0_0_var(--accent-primary-edge)] transition-all duration-150 motion-reduce:transition-none group-hover:brightness-[1.03] group-active:translate-y-[3px] group-active:shadow-[0_2px_0_0_var(--accent-primary-edge)] motion-reduce:group-active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] sm:w-auto sm:min-w-[230px]"
              >
                <Play aria-hidden="true" className="h-5 w-5 fill-current" />
                <span>Zagraj teraz</span>
              </button>
            </div>
          </div>

          <div className="order-1 overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-[0_4px_0_0_var(--border-3d-edge)] md:order-2">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[11px] font-extrabold">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                <Gamepad2 aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>Wyścig 3D</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <Coins aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>Tempo rośnie z rundą</span>
              </span>
            </div>
            <GameArtwork variant="surfer" subject={artworkSubject(state.activeSubject)} />
          </div>
        </div>
      </article>

      {/* 2. Karty trybów treningowych (Arcade Grid) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)] sm:text-xl">
            Wybierz grę
          </h2>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-text)]">
              <Coins aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span>XP i monety</span>
            </span>
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--text-secondary)]">
              {secondaryFlagships.length}{' '}
              {secondaryFlagships.length < 5 ? 'gry' : 'gier'}
            </span>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 gap-3.5 min-[540px]:grid-cols-2 sm:gap-4 ${
            secondaryFlagships.length >= 3 ? 'lg:grid-cols-3' : ''
          }`}
        >
          {secondaryFlagships.map((game) => {
            const record = state.gameStats.records[game.id];
            const hasRecord = Boolean(
              record && (record.bestScore > 0 || record.playsCount > 0)
            );
            const titleId = `hub-card-${game.id}`;
            const badge = ENGINE_BADGES[game.engineType];
            const BadgeIcon = badge.icon;

            return (
              <article
                key={game.id}
                aria-labelledby={titleId}
                className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)] transition-all duration-150 motion-reduce:transition-none hover:border-[var(--accent-primary)] active:translate-y-[2px] active:shadow-[0_2px_0_0_var(--border-3d-edge)] motion-reduce:active:translate-y-0 sm:p-4"
              >
                <div className="min-w-0 space-y-2.5">
                  <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-[0_2px_0_0_var(--border-3d-edge)]">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] font-extrabold">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-[var(--text-primary)]">
                        <BadgeIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--info-text)]" />
                        <span className="truncate">{badge.label}</span>
                      </span>
                      {hasRecord && record ? (
                        <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-[var(--accent-text)]">
                          <Trophy aria-hidden="true" className="h-3 w-3 shrink-0" />
                          <span>{record.bestScore}%</span>
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-[var(--text-secondary)]">
                          <Clock aria-hidden="true" className="h-3 w-3 shrink-0" />
                          <span>{badge.duration}</span>
                        </span>
                      )}
                    </div>
                    <GameArtwork
                      variant={artworkVariantForGame(game)}
                      subject={artworkSubject(game.subjectId)}
                    />
                  </div>

                  <div className="min-w-0">
                    <h3
                      id={titleId}
                      className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]"
                    >
                      {game.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-snug text-[var(--text-secondary)] sm:text-sm">
                      {game.shortDescription}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 tabular-nums text-[var(--text-secondary)]">
                      <Clock aria-hidden="true" className="h-3 w-3 shrink-0" />
                      <span>{badge.duration}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[var(--text-secondary)]">
                      <span>Wybierz tempo</span>
                    </span>
                    {hasRecord && record && record.playsCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/12 px-2 py-0.5 tabular-nums text-[var(--accent-text)]">
                        <span>{record.playsCount}x</span>
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openFlagshipGame(game, null, false)}
                  className="after:absolute after:inset-0 mt-3.5 inline-flex min-h-[46px] w-full cursor-pointer touch-manipulation select-none items-center justify-between gap-2 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 font-display text-sm font-extrabold tracking-tight text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-all duration-150 motion-reduce:transition-none group-hover:border-[var(--accent-primary-edge)] group-hover:bg-[var(--accent-primary)] group-hover:text-[var(--on-accent)] group-hover:shadow-[0_3px_0_0_var(--accent-primary-edge)] group-active:translate-y-[2px] group-active:shadow-[0_1px_0_0_var(--border-3d-edge)] motion-reduce:group-active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Play aria-hidden="true" className="h-4 w-4 fill-current" />
                    <span>Zagraj</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--accent-text)] transition-colors group-hover:bg-[var(--on-accent)]/15 group-hover:text-[var(--on-accent)]">
                    <Zap aria-hidden="true" className="h-3 w-3 shrink-0" />
                    <span>+XP</span>
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      </div>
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
