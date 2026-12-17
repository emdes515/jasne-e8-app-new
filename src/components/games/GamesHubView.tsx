'use client';

// src/components/games/GamesHubView.tsx
// Modernistyczny Hub 3 Flagowych Gier E8 (PR-14A):
// - Zero paska filtrów działów i zero listy 21 wierszy,
// - 3 flagowe karty gier z ilustracjami SVG `GameArtwork.tsx` (Spotlight Lumi Math Surfer
//   + 2-kolumnowa siatka Memory Matematyczne i Błyskawica E8),
// - Kliknięcie karty wchodzi bezpośrednio do `intro` gry z domyślnym `Miks E8`
//   i wyborem dowolnego z 7 działów w środku,
// - Pełna zgodność z kontraktami `GamesHubLaunchIntent` i `state.gameStats`.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CloudOff, Gamepad2, Play, Trophy } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  GameEngineHost,
  type GameChapterOption,
  type GameEngineHostBaseProps,
  type GameRewardResult,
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
import {
  ALL_MATH_CHAPTER_IDS,
  type GameRoundResult,
  type GamesHubLaunchIntent,
  type MathGameDefinition,
} from '../../types/games';
import type { GameStats } from '../../types/gameRecords';
import { GameArtwork, type GameArtworkVariant } from './GameArtwork';
import { TactileButton } from '../ui/TactileButton';
import { soundEngine } from '../../services/audio/soundEngine';

export type { GamesHubLaunchIntent };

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
    recordGameResult,
    applyVerifiedGameStats,
    creditGameRoundChallenge,
    pendingGameRecords,
    setSubject,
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
      // Memory z polskiego/angielskiego nie ma miksu: zawsze startuje z pierwszą kategorią.
      const normalizedChapter =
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
    if (!sig || sig === appliedLaunchSigRef.current) return;
    if (state.activeSubject !== 'math') return;
    appliedLaunchSigRef.current = sig;

    queueMicrotask(() => {
      const targetChapter = normalizeChapterId(launch?.chapterId);
      if (launch?.mode === 'game' && launch.gameId) {
        const target = resolveGameByIdOrLegacy(launch.gameId);
        if (target) {
          openFlagshipGame(target, targetChapter, true);
          return;
        }
      }
      if (launch?.mode === 'quickRound') {
        const chosen = pickFlagshipGameForChapter(targetChapter);
        const base =
          resolveGameByIdOrLegacy(chosen.id) ?? LUMI_MATH_SURFER_GAME;
        openFlagshipGame(base, targetChapter, true);
      }
    });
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
            className="min-h-[44px] shrink-0 cursor-pointer rounded-xl px-3 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-text)]"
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

  return (
    <section
      aria-labelledby="games-hub-title"
      className="w-full max-w-full space-y-5 overflow-x-hidden"
    >
      {/* Nagłówek strony */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h1
            id="games-hub-title"
            className="page-heading font-display text-[var(--text-primary)]"
          >
            {isMath ? 'Gry matematyczne E8' : state.activeSubject === 'polish' ? 'Gry: język polski' : 'Gry: język angielski'}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Bez utraty serc: pomyłka resetuje wyłącznie serię.
          </p>
        </div>
        {pendingGameRecords > 0 && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-[var(--text-secondary)]"
          >
            <CloudOff aria-hidden="true" className="h-3.5 w-3.5" />
            Do synchronizacji: {pendingGameRecords}
          </span>
        )}
      </div>

      {/* 1. Karta Spotlight: Lumi Math Surfer */}
      <article
        aria-labelledby="hub-surfer-title"
        className="overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_4px_0_0_var(--border-3d-edge)] transition-colors hover:border-[var(--accent-primary)]"
      >
        <button
          type="button"
          onClick={() => openFlagshipGame(surferGame, null, false)}
          className="grid w-full cursor-pointer grid-cols-1 items-center gap-4 p-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-text)] sm:gap-6 sm:p-6 md:grid-cols-[1.2fr_1fr]"
        >
          <div className="order-2 min-w-0 md:order-1">
            <h2
              id="hub-surfer-title"
              className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl"
            >
              {surferGame.name}
            </h2>
            <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-[var(--text-secondary)]">
              {surferGame.shortDescription}
            </p>
            {(surferBestScore > 0 || surferBestStreak > 0 || surferPlays > 0) && (
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1 text-[var(--accent-text)]">
                  <Trophy aria-hidden="true" className="h-3.5 w-3.5" />
                  Rekord: {surferBestScore} pkt
                </span>
                <span>Seria: {surferBestStreak}</span>
              </p>
            )}
            <span className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-6 py-3 font-display text-base font-extrabold tracking-tight text-[var(--on-accent)] shadow-[0_4px_0_0_var(--accent-primary-edge)] sm:w-auto sm:min-w-[180px]">
              <Play aria-hidden="true" className="h-4 w-4 fill-current" />
              Graj
            </span>
          </div>

          <div className="order-1 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:order-2">
            <GameArtwork variant="surfer" subject={artworkSubject(state.activeSubject)} />
          </div>
        </button>
      </article>

      {/* 2. Karty 2 i 3: Memory Matematyczne & Błyskawica E8 */}
      <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${secondaryFlagships.length > 2 ? 'lg:grid-cols-3' : ''}`}>
        {secondaryFlagships.map((game) => {
          const record = state.gameStats.records[game.id];
          const hasRecord = Boolean(
            record && (record.bestScore > 0 || record.playsCount > 0)
          );
          const titleId = `hub-card-${game.id}`;

          return (
            <article
              key={game.id}
              aria-labelledby={titleId}
              className="flex overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_4px_0_0_var(--border-3d-edge)] transition-colors hover:border-[var(--accent-primary)]"
            >
              <button
                type="button"
                onClick={() => openFlagshipGame(game, null, false)}
                className="flex w-full cursor-pointer flex-col justify-between gap-4 p-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-text)] sm:p-5"
              >
                <div className="space-y-3.5">
                  <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                    <GameArtwork variant={artworkVariantForGame(game)} subject={artworkSubject(game.subjectId)} />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id={titleId}
                      className="font-display text-xl font-extrabold tracking-tight text-[var(--text-primary)]"
                    >
                      {game.name}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {game.shortDescription}
                    </p>
                    {hasRecord && record && (
                      <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold tabular-nums text-[var(--accent-text)]">
                        <Trophy aria-hidden="true" className="h-3.5 w-3.5" />
                        Rekord: {record.bestScore}%
                      </p>
                    )}
                  </div>
                </div>

                <span className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-5 py-2.5 font-display text-sm font-extrabold tracking-tight text-[var(--on-accent)] shadow-[0_4px_0_0_var(--accent-primary-edge)]">
                  <Play aria-hidden="true" className="h-4 w-4 fill-current" />
                  Graj
                </span>
              </button>
            </article>
          );
        })}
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
