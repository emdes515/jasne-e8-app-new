'use client';

// src/components/games/GamesHubView.tsx
// Sekcja „Gry” (PR-08):
// - Przestrzenny Hero flagowego Lumi Math Surfer z jednym głównym CTA „Zagraj”,
// - Zwarta Szybka Runda (3 krótkie mini-gry),
// - Skanowalne wiersze 20 mini-gier z filtrem działów bez powtarzanych gradientów/odznak,
// - Odczyt rekordów wyłącznie ze `state.gameStats` (PR-07) i zapis przez `recordGameResult`
//   oraz `applyVerifiedGameStats` (Surfer), bez zapisu do starego klucza localStorage,
// - Kontrakt wejścia `launch` + `onExitToSource` gotowy dla PR-09.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  ChevronRight,
  CloudOff,
  Gamepad2,
  Grid3x3,
  Link2,
  ListOrdered,
  Play,
  Scale,
  Shuffle,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  GameEngineHost,
  type GameEngineHostBaseProps,
  type GameRewardResult,
} from './engines/GameEngineHost';
import {
  LUMI_MATH_SURFER_GAME,
  MATH_GAMES_CATALOG,
  MINI_GAMES_CATALOG,
  getGameById,
  getQuickRoundMix,
} from '../../data/games';
import type {
  GameEngineType,
  GameRoundResult,
  GamesHubLaunchIntent,
  MathGameDefinition,
} from '../../types/games';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import { soundEngine } from '../../services/audio/soundEngine';

export type { GamesHubLaunchIntent };

export interface GamesHubViewProps {
  /** Opcjonalna intencja wejścia z innego widoku (Start, Nauka, Powtórki — PR-09). */
  launch?: GamesHubLaunchIntent | null;
  /** Powrót do widoku źródłowego po zamknięciu sesji otwartej z kontekstu. */
  onExitToSource?: () => void;
}

type MiniGameEngineType = Exclude<GameEngineType, 'lumi_math_surfer'>;

const ENGINE_META: Record<
  MiniGameEngineType,
  { label: string; icon: React.ComponentType<{ className?: string }>; minutes: number }
> = {
  memory_match: { label: 'Memory', icon: Brain, minutes: 2 },
  speed_swipe: { label: 'Szybkie decyzje', icon: Zap, minutes: 1 },
  pair_connect: { label: 'Łączenie', icon: Link2, minutes: 2 },
  step_builder: { label: 'Ułóż kroki', icon: ListOrdered, minutes: 2 },
  scale_and_axis: { label: 'Waga i oś', icon: Scale, minutes: 2 },
  quick_calculation_grid: { label: 'Siatka obliczeń', icon: Grid3x3, minutes: 1 },
};

const ENGINE_GROUP_ORDER: readonly MiniGameEngineType[] = [
  'speed_swipe',
  'memory_match',
  'pair_connect',
  'step_builder',
  'scale_and_axis',
  'quick_calculation_grid',
];

const CHAPTER_FILTERS: Array<{ id: string | null; label: string }> = [
  { id: null, label: 'Wszystkie działy' },
  { id: 'math_ch01', label: '1. Liczby i %' },
  { id: 'math_ch02', label: '2. Potęgi' },
  { id: 'math_ch03', label: '3. Algebra' },
  { id: 'math_ch04', label: '4. Kąty i trójkąty' },
  { id: 'math_ch05', label: '5. Czworokąty i XY' },
  { id: 'math_ch06', label: '6. Bryły' },
  { id: 'math_ch07', label: '7. Statystyka' },
];

interface QuickRoundEntrySummary {
  gameId: string;
  name: string;
  scorePercent: number;
  xpAwarded: number;
  coinsAwarded: number;
}

interface QuickRoundMixSummary {
  entries: QuickRoundEntrySummary[];
  averageScorePercent: number;
  totalXp: number;
  totalCoins: number;
  dailyRewardCount?: number;
  dailyRewardLimit?: number;
  isDailyLimitReached?: boolean;
}

interface ActiveGameSession {
  game: MathGameDefinition;
  queue: string[];
  totalInMix: number;
  playKey: number;
  isQuickRound: boolean;
  launchedFromSource: boolean;
  completedEntries: QuickRoundEntrySummary[];
  lastReward?: GameRewardResult | null;
}

function buildLaunchSignature(launch?: GamesHubLaunchIntent | null): string {
  if (!launch) return '';
  return `${launch.mode ?? 'catalog'}:${launch.gameId ?? ''}:${launch.chapterId ?? ''}`;
}

export function GamesHubView({ launch, onExitToSource }: GamesHubViewProps) {
  const {
    state,
    recordGameResult,
    applyVerifiedGameStats,
    pendingGameRecords,
    setSubject,
  } = useAppState();
  const [chapterFilter, setChapterFilter] = useState<string | null>(
    () => (launch?.mode === 'catalog' || !launch?.mode ? launch?.chapterId ?? null : null)
  );
  const [session, setSession] = useState<ActiveGameSession | null>(null);
  const [mixSummary, setMixSummary] = useState<QuickRoundMixSummary | null>(null);
  const sessionRef = useRef<ActiveGameSession | null>(null);
  const appliedLaunchSigRef = useRef<string>('');

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const startSingleGame = useCallback(
    (game: MathGameDefinition, launchedFromSource = false) => {
      soundEngine.play('tap');
      setMixSummary(null);
      setSession({
        game,
        queue: [game.id],
        totalInMix: 1,
        playKey: 0,
        isQuickRound: false,
        launchedFromSource,
        completedEntries: [],
      });
    },
    []
  );

  const startQuickRound = useCallback(
    (overrideChapterId?: string | null, launchedFromSource = false) => {
      soundEngine.play('tap');
      const targetChapter =
        overrideChapterId !== undefined ? overrideChapterId : chapterFilter;
      const mix = getQuickRoundMix(3, Math.random, targetChapter);
      if (mix.length === 0) return;
      setMixSummary(null);
      setSession({
        game: mix[0],
        queue: mix.map((game) => game.id),
        totalInMix: mix.length,
        playKey: 0,
        isQuickRound: true,
        launchedFromSource,
        completedEntries: [],
      });
    },
    [chapterFilter]
  );

  // Obsługa intencji wejścia z PR-09 (`catalog` | `game` | `quickRound`)
  useEffect(() => {
    const sig = buildLaunchSignature(launch);
    if (!sig || sig === appliedLaunchSigRef.current) return;
    if (state.activeSubject !== 'math') return;
    appliedLaunchSigRef.current = sig;

    queueMicrotask(() => {
      if (launch?.mode === 'game' && launch.gameId) {
        const target = getGameById(launch.gameId);
        if (target) {
          startSingleGame(target, true);
          return;
        }
      }
      if (launch?.mode === 'quickRound') {
        startQuickRound(launch.chapterId ?? null, true);
        return;
      }
      if (launch?.chapterId !== undefined) {
        setChapterFilter(launch.chapterId ?? null);
      }
    });
  }, [launch, startQuickRound, startSingleGame, state.activeSubject]);

  const filteredMiniGames = useMemo(() => {
    if (!chapterFilter) return MINI_GAMES_CATALOG;
    return MINI_GAMES_CATALOG.filter((game) =>
      game.chapterIds.includes(chapterFilter)
    );
  }, [chapterFilter]);

  const groupedMiniGames = useMemo(() => {
    if (chapterFilter) return null;
    return ENGINE_GROUP_ORDER.map((engineType) => ({
      engineType,
      meta: ENGINE_META[engineType],
      games: MINI_GAMES_CATALOG.filter((g) => g.engineType === engineType),
    })).filter((group) => group.games.length > 0);
  }, [chapterFilter]);

  const activeChapterLabel = useMemo(
    () => CHAPTER_FILTERS.find((f) => f.id === chapterFilter)?.label ?? null,
    [chapterFilter]
  );

  const exitSession = useCallback(() => {
    soundEngine.play('tap');
    const wasFromSource = sessionRef.current?.launchedFromSource ?? false;
    setSession(null);
    setMixSummary(null);
    if (wasFromSource && onExitToSource) {
      onExitToSource();
    }
  }, [onExitToSource]);

  const handleRecordGameResult = useCallback(
    (
      result: GameRoundResult,
      options?: { surferPractice?: { score: number; streak: number } }
    ): GameRewardResult => {
      const current = sessionRef.current;
      const isQuickRoundComplete = Boolean(
        current?.isQuickRound &&
          current.totalInMix >= 3 &&
          current.queue.length === 1
      );
      return recordGameResult(result, {
        isQuickRoundComplete,
        surferPractice: options?.surferPractice,
      });
    },
    [recordGameResult]
  );

  const handleComplete = useCallback(
    (result: GameRoundResult, reward?: GameRewardResult | null) => {
      const current = sessionRef.current;
      if (!current || !current.isQuickRound) return;

      const entry: QuickRoundEntrySummary = {
        gameId: current.game.id,
        name: current.game.name,
        scorePercent: result.scorePercent,
        xpAwarded: reward ? reward.xpAwarded : result.xpEarned,
        coinsAwarded: reward?.coinsAwarded ?? result.coinsEarned,
      };
      setSession((prev) =>
        prev
          ? {
              ...prev,
              completedEntries: [...prev.completedEntries, entry],
              lastReward: reward ?? null,
            }
          : prev
      );
    },
    []
  );

  const advanceQuickRound = useCallback(() => {
    const current = sessionRef.current;
    if (!current) return;
    const remaining = current.queue.slice(1);
    if (remaining.length === 0) {
      const entries = current.completedEntries;
      const averageScorePercent =
        entries.length > 0
          ? Math.round(
              entries.reduce((acc, e) => acc + e.scorePercent, 0) / entries.length
            )
          : 0;
      const totalXp = entries.reduce((acc, e) => acc + e.xpAwarded, 0);
      const totalCoins = entries.reduce((acc, e) => acc + e.coinsAwarded, 0);
      setSession(null);
      setMixSummary({
        entries,
        averageScorePercent,
        totalXp,
        totalCoins,
        dailyRewardCount: current.lastReward?.dailyRewardCount,
        dailyRewardLimit: current.lastReward?.dailyRewardLimit,
        isDailyLimitReached: current.lastReward?.isDailyLimitReached,
      });
      return;
    }
    const nextGame = MATH_GAMES_CATALOG.find((game) => game.id === remaining[0]);
    if (!nextGame) {
      setSession(null);
      return;
    }
    setSession({
      game: nextGame,
      queue: remaining,
      totalInMix: current.totalInMix,
      playKey: current.playKey + 1,
      isQuickRound: true,
      launchedFromSource: current.launchedFromSource,
      completedEntries: current.completedEntries,
      lastReward: current.lastReward,
    });
  }, []);

  if (state.activeSubject !== 'math') {
    return (
      <section
        aria-labelledby="games-subject-gate"
        className="w-full max-w-full overflow-x-hidden"
      >
        <div className="study-panel p-6 text-center">
          <Gamepad2
            aria-hidden="true"
            className="mx-auto h-10 w-10 text-[var(--accent-text)]"
          />
          <h1
            id="games-subject-gate"
            className="mt-3 font-display text-xl font-extrabold leading-tight text-[var(--text-primary)] sm:text-2xl"
          >
            Gry matematyczne są gotowe
          </h1>
          <p className="mx-auto mt-2 max-w-prose text-sm leading-relaxed text-[var(--text-secondary)]">
            Gry z języka polskiego i angielskiego dołączą w kolejnym etapie —
            przełącz przedmiot na Matematykę jednym kliknięciem.
          </p>
          <div className="mt-5 flex justify-center">
            <TactileButton onClick={() => setSubject('math')} size="lg">
              Przełącz na Matematykę
            </TactileButton>
          </div>
        </div>
      </section>
    );
  }

  if (session) {
    const { game } = session;
    const stepIndex = session.totalInMix - session.queue.length + 1;
    const hasNextInMix = session.isQuickRound && session.queue.length > 1;
    const nextActionLabel = session.isQuickRound
      ? hasNextInMix
        ? `Następna gra (${stepIndex + 1}/${session.totalInMix})`
        : 'Zobacz podsumowanie miksu'
      : undefined;

    return (
      <div className="w-full max-w-full overflow-x-hidden">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-bold text-[var(--text-secondary)]">
            {session.isQuickRound
              ? `Szybka runda · gra ${stepIndex} z ${session.totalInMix}`
              : game.name}
          </p>
          <button
            type="button"
            onClick={exitSession}
            className="min-h-[44px] shrink-0 cursor-pointer rounded-xl px-3 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-text)]"
          >
            Zakończ
          </button>
        </div>
        <GameHostForDefinition
          key={`${game.id}-${session.playKey}`}
          game={game}
          gameId={game.id}
          chapterId={game.chapterIds[0]}
          name={game.name}
          onComplete={handleComplete}
          recordGameResult={handleRecordGameResult}
          onVerifiedGameStats={applyVerifiedGameStats}
          onExit={exitSession}
          nextActionLabel={nextActionLabel}
          onNextAction={session.isQuickRound ? advanceQuickRound : undefined}
        />
      </div>
    );
  }

  if (mixSummary) {
    return (
      <section
        aria-labelledby="quick-round-summary-title"
        className="mx-auto w-full max-w-md px-3 py-4 sm:px-4"
      >
        <div className="study-panel p-6 text-center">
          <Trophy
            aria-hidden="true"
            className="mx-auto h-10 w-10 text-[var(--accent-text)]"
          />
          <h1
            id="quick-round-summary-title"
            className="mt-2 font-display text-2xl font-extrabold text-[var(--text-primary)]"
          >
            Szybka runda ukończona
          </h1>
          <p className="mt-2 font-display text-5xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {mixSummary.averageScorePercent}%
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Średni wynik z {mixSummary.entries.length} mini-gier
          </p>
          <p className="mt-3 text-sm font-bold text-[var(--accent-text)]">
            +{mixSummary.totalXp} XP · +{mixSummary.totalCoins} monet
          </p>
          {mixSummary.dailyRewardLimit ? (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {mixSummary.isDailyLimitReached
                ? `Limit dzienny (${mixSummary.dailyRewardLimit}/${mixSummary.dailyRewardLimit}) osiągnięty — tryb treningowy`
                : `Nagradzane rundy dziś: ${mixSummary.dailyRewardCount}/${mixSummary.dailyRewardLimit}`}
            </p>
          ) : null}

          <ul
            className="mt-4 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-left"
            aria-label="Wyniki poszczególnych gier"
          >
            {mixSummary.entries.map((entry, idx) => (
              <li
                key={`${entry.gameId}-${idx}`}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
              >
                <span className="min-w-0 truncate font-semibold text-[var(--text-primary)]">
                  {idx + 1}. {entry.name}
                </span>
                <span className="shrink-0 font-display font-extrabold tabular-nums text-[var(--accent-text)]">
                  {entry.scorePercent}%
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-col gap-2">
            <TactileButton size="lg" fullWidth onClick={() => startQuickRound()}>
              Nowa szybka runda
            </TactileButton>
            <TactileButton
              variant="secondary"
              size="lg"
              fullWidth
              onClick={() => {
                setMixSummary(null);
                if (onExitToSource) onExitToSource();
              }}
            >
              {onExitToSource ? 'Wróć' : 'Wróć do katalogu gier'}
            </TactileButton>
          </div>
        </div>
      </section>
    );
  }

  const surferBestScore = state.gameStats.surferBestScore;
  const surferBestStreak = state.gameStats.surferBestStreak;
  const surferPlays =
    state.gameStats.records[LUMI_MATH_SURFER_GAME.id]?.playsCount ?? 0;

  const renderGameRow = (game: MathGameDefinition) => {
    if (game.engineType === 'lumi_math_surfer') return null;
    const meta = ENGINE_META[game.engineType];
    const Icon = meta.icon;
    const record = state.gameStats.records[game.id];
    const hasBest = record && (record.playsCount > 0 || record.bestScore > 0);

    return (
      <li key={game.id} className="min-w-0">
        <button
          type="button"
          onClick={() => startSingleGame(game)}
          className="flex min-h-[60px] w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition-colors motion-reduce:transition-none hover:bg-[var(--bg-elevated)] active:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-text)] sm:px-4"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-text)]"
          >
            <Icon className="h-4.5 w-4.5" />
          </span>

          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-sm font-extrabold text-[var(--text-primary)] sm:text-base">
              {game.name}
            </span>
            <span className="mt-0.5 block truncate text-xs text-[var(--text-secondary)] sm:text-sm">
              {game.shortDescription}
            </span>
          </span>

          <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
            {hasBest ? (
              <span className="inline-flex items-center gap-1 font-display text-xs font-extrabold tabular-nums text-[var(--accent-text)]">
                <Trophy aria-hidden="true" className="h-3.5 w-3.5" />
                {record.bestScore}%
              </span>
            ) : null}
            <span className="text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
              ~{meta.minutes} min
            </span>
          </span>

          <ChevronRight
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
          />
        </button>
      </li>
    );
  };

  return (
    <section
      aria-labelledby="games-hub-title"
      className="w-full max-w-full space-y-5 overflow-x-hidden"
    >
      {/* Nagłówek strony (bez kickera nad nagłówkiem) */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h1
            id="games-hub-title"
            className="page-heading font-display text-[var(--text-primary)]"
          >
            Gry matematyczne E8
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Bez utraty serc — pomyłka resetuje wyłącznie serię.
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

      {/* 1. Przestrzenny Hero: Lumi Math Surfer z jednym głównym CTA „Zagraj” */}
      <article
        aria-labelledby="surfer-hero-title"
        className="study-feature overflow-hidden p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <h2
              id="surfer-hero-title"
              className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl"
            >
              Lumi Math Surfer
            </h2>
            <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-[var(--text-secondary)]">
              3 tory, szybkie bramki E8 i przeskoki nad przeszkodami. Wybierz
              poprawną odpowiedź przed bramką i zbuduj mnożnik serii.
            </p>
            {(surferBestScore > 0 || surferPlays > 0) && (
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1 text-[var(--accent-text)]">
                  <Trophy aria-hidden="true" className="h-3.5 w-3.5" />
                  Rekord: {surferBestScore} pkt
                </span>
                <span>Najdłuższa seria: {surferBestStreak}</span>
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <TactileButton
                size="lg"
                onClick={() => startSingleGame(LUMI_MATH_SURFER_GAME)}
                className="w-full sm:w-auto sm:min-w-[180px]"
              >
                <Play aria-hidden="true" className="h-4 w-4 fill-current" />
                Zagraj
              </TactileButton>
            </div>
          </div>

          <div
            className="hidden justify-center sm:flex"
            aria-hidden="true"
          >
            <LumiMascot
              mood="cool"
              loadout={state.loadout}
              size="lg"
              decorative
            />
          </div>
        </div>
      </article>

      {/* 2. Zwarta Szybka Runda (3 krótkie mini-gry) */}
      <div className="study-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-text)]"
          >
            <Shuffle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
              Szybka runda
            </h2>
            <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
              {activeChapterLabel
                ? `3 mini-gry (dział: ${activeChapterLabel}) · ok. 3 min`
                : '3 losowe mini-gry ze wszystkich działów · ok. 3 min'}
            </p>
          </div>
        </div>
        <TactileButton
          variant="secondary"
          size="md"
          onClick={() => startQuickRound()}
          className="w-full shrink-0 sm:w-auto"
        >
          Start miksu
        </TactileButton>
      </div>

      {/* 3. Filtr działów */}
      <div
        role="group"
        aria-label="Filtruj mini-gry po dziale"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      >
        {CHAPTER_FILTERS.map(({ id, label }) => {
          const isActive = chapterFilter === id;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                soundEngine.play('tap');
                setChapterFilter(id);
              }}
              className={`min-h-[44px] shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 text-sm font-bold transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
                isActive
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--on-accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* 4. Katalog 20 mini-gier w skanowalnych wierszach pogrupowanych wg kategorii */}
      {groupedMiniGames ? (
        <div className="space-y-4">
          {groupedMiniGames.map(({ engineType, meta, games }) => (
            <section
              key={engineType}
              aria-labelledby={`games-group-${engineType}`}
              className="space-y-2"
            >
              <div className="flex items-baseline justify-between gap-2 px-1">
                <h2
                  id={`games-group-${engineType}`}
                  className="font-display text-sm font-extrabold text-[var(--text-primary)] sm:text-base"
                >
                  {meta.label}
                </h2>
                <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                  {games.length} {games.length === 1 ? 'gra' : games.length < 5 ? 'gry' : 'gier'}
                </span>
              </div>
              <ul
                className="study-panel divide-y divide-[var(--border-subtle)] overflow-hidden"
                aria-label={`Kategoria ${meta.label}`}
              >
                {games.map(renderGameRow)}
              </ul>
            </section>
          ))}
        </div>
      ) : filteredMiniGames.length > 0 ? (
        <ul
          className="study-panel divide-y divide-[var(--border-subtle)] overflow-hidden"
          aria-label={`Mini-gry dla działu ${activeChapterLabel ?? ''}`}
        >
          {filteredMiniGames.map(renderGameRow)}
        </ul>
      ) : (
        <p
          role="status"
          className="study-panel px-4 py-6 text-center text-sm text-[var(--text-secondary)]"
        >
          Brak gier dla wybranego filtra — wróć do „Wszystkie działy”.
        </p>
      )}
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
  }
}
