'use client';

// src/components/games/GamesHubView.tsx
// Sekcja „Gry” (PR-04, plan §4.2): katalog 20 gier matematycznych E8,
// filtr po dziale, szybka runda (3 losowe mini-gry) i uruchamianie gier
// w GameEngineHost z zapisem wyniku przez recordGameResult — bez utraty serc.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Zap,
  Link2,
  ListOrdered,
  Scale,
  Grid3x3,
  Gamepad2,
  Trophy,
  Shuffle,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { GameEngineHost, type GameEngineHostBaseProps, type GameRewardResult } from './engines/GameEngineHost';
import { MATH_GAMES_CATALOG, getQuickRoundMix } from '../../data/games';
import type {
  GameEngineType,
  GameRoundResult,
  MathGameDefinition,
} from '../../types/games';
import { TactileButton } from '../ui/TactileButton';
import { soundEngine } from '../../services/audio/soundEngine';

const ENGINE_META: Record<
  GameEngineType,
  { label: string; icon: React.ComponentType<{ className?: string }>; minutes: number }
> = {
  memory_match: { label: 'Memory', icon: Brain, minutes: 2 },
  speed_swipe: { label: 'Szybkie decyzje', icon: Zap, minutes: 1 },
  pair_connect: { label: 'Łączenie', icon: Link2, minutes: 2 },
  step_builder: { label: 'Ułóż kroki', icon: ListOrdered, minutes: 2 },
  scale_and_axis: { label: 'Waga i oś', icon: Scale, minutes: 2 },
  quick_calculation_grid: { label: 'Siatka obliczeń', icon: Grid3x3, minutes: 1 },
};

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

const BEST_SCORES_KEY = 'jasne-e8:game-best-scores';

function readBestScores(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(BEST_SCORES_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    const scores: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && value >= 0 && value <= 100) {
        scores[key] = value;
      }
    }
    return scores;
  } catch {
    return {};
  }
}

function persistBestScores(scores: Record<string, number>): void {
  try {
    window.localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(scores));
  } catch {
    /* localStorage jest opcjonalny */
  }
}

/** Zapisany wynik pojedynczej gry w ramach Szybkiej rundy. */
interface QuickRoundEntrySummary {
  gameId: string;
  name: string;
  scorePercent: number;
  xpAwarded: number;
  coinsAwarded: number;
}

/** Końcowy ekran podsumowania po ukończeniu 3-growego miksu. */
interface QuickRoundMixSummary {
  entries: QuickRoundEntrySummary[];
  averageScorePercent: number;
  totalXp: number;
  totalCoins: number;
  dailyRewardCount?: number;
  dailyRewardLimit?: number;
  isDailyLimitReached?: boolean;
}

/** Aktywna sesja gry: bieżąca gra + kolejka szybkiej rundy. */
interface ActiveGameSession {
  game: MathGameDefinition;
  /** Pozostałe ID gier do zagrania (pierwsze = bieżąca gra). */
  queue: string[];
  totalInMix: number;
  /** Klucz remontu hosta przy przejściu do następnej gry. */
  playKey: number;
  isQuickRound: boolean;
  completedEntries: QuickRoundEntrySummary[];
  lastReward?: GameRewardResult | null;
}

export function GamesHubView() {
  const { state, recordGameResult, setSubject } = useAppState();
  const [chapterFilter, setChapterFilter] = useState<string | null>(null);
  const [session, setSession] = useState<ActiveGameSession | null>(null);
  const [mixSummary, setMixSummary] = useState<QuickRoundMixSummary | null>(null);
  const [bestScores, setBestScores] = useState<Record<string, number>>(readBestScores);
  const sessionRef = useRef<ActiveGameSession | null>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const filteredGames = useMemo(() => {
    if (!chapterFilter) return MATH_GAMES_CATALOG;
    return MATH_GAMES_CATALOG.filter((game) =>
      game.chapterIds.includes(chapterFilter)
    );
  }, [chapterFilter]);

  const activeChapterLabel = useMemo(
    () => CHAPTER_FILTERS.find((f) => f.id === chapterFilter)?.label ?? null,
    [chapterFilter]
  );

  const startSingleGame = useCallback((game: MathGameDefinition) => {
    soundEngine.play('tap');
    setMixSummary(null);
    setSession({
      game,
      queue: [game.id],
      totalInMix: 1,
      playKey: 0,
      isQuickRound: false,
      completedEntries: [],
    });
  }, []);

  const startQuickRound = useCallback(() => {
    soundEngine.play('tap');
    const mix = getQuickRoundMix(3, Math.random, chapterFilter);
    if (mix.length === 0) return;
    setMixSummary(null);
    setSession({
      game: mix[0],
      queue: mix.map((game) => game.id),
      totalInMix: mix.length,
      playKey: 0,
      isQuickRound: true,
      completedEntries: [],
    });
  }, [chapterFilter]);

  const exitSession = useCallback(() => {
    soundEngine.play('tap');
    setSession(null);
    setMixSummary(null);
  }, []);

  const handleRecordGameResult = useCallback(
    (result: GameRoundResult): GameRewardResult => {
      const current = sessionRef.current;
      const isQuickRoundComplete = Boolean(
        current?.isQuickRound &&
        current.totalInMix >= 3 &&
        current.queue.length === 1
      );
      return recordGameResult(result, { isQuickRoundComplete });
    },
    [recordGameResult]
  );

  const handleComplete = useCallback(
    (result: GameRoundResult, reward?: GameRewardResult | null) => {
      setBestScores((prev) => {
        if ((prev[result.gameId] ?? -1) >= result.scorePercent) return prev;
        const next = { ...prev, [result.gameId]: result.scorePercent };
        persistBestScores(next);
        return next;
      });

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
          ? Math.round(entries.reduce((acc, e) => acc + e.scorePercent, 0) / entries.length)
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
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
          <Gamepad2
            aria-hidden="true"
            className="mx-auto h-10 w-10 text-[var(--accent-text)]"
          />
          <h1
            id="games-subject-gate"
            className="mt-3 font-display text-xl font-extrabold leading-tight text-[var(--text-primary)] sm:text-2xl"
          >
            Gry matematyczne są gotowe!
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
            className="min-h-[44px] shrink-0 cursor-pointer rounded-xl px-3 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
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
        <div className="rounded-3xl border border-[var(--border-3d-edge)] bg-[var(--bg-surface)] p-6 text-center shadow-[0_2px_0_var(--border-3d-edge)]">
          <Trophy
            aria-hidden="true"
            className="mx-auto h-10 w-10 text-[var(--accent-text)]"
          />
          <h1
            id="quick-round-summary-title"
            className="mt-2 font-display text-2xl font-extrabold text-[var(--text-primary)]"
          >
            Szybka runda ukończona!
          </h1>
          <p className="mt-2 font-display text-5xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {mixSummary.averageScorePercent}%
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Średni wynik z {mixSummary.entries.length} mini-gier
          </p>
          <p className="mt-3 text-sm font-bold text-[var(--accent-primary)]">
            +{mixSummary.totalXp} XP · +{mixSummary.totalCoins} monet
          </p>
          {mixSummary.dailyRewardLimit ? (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {mixSummary.isDailyLimitReached
                ? `Limit dzienny (${mixSummary.dailyRewardLimit}/${mixSummary.dailyRewardLimit}) osiągnięty — tryb treningowy`
                : `Nagradzane rundy dziś: ${mixSummary.dailyRewardCount}/${mixSummary.dailyRewardLimit}`}
            </p>
          ) : null}

          <ul className="mt-4 space-y-2 text-left" aria-label="Wyniki poszczególnych gier">
            {mixSummary.entries.map((entry, idx) => (
              <li
                key={`${entry.gameId}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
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
            <TactileButton size="lg" fullWidth onClick={startQuickRound}>
              Nowa szybka runda
            </TactileButton>
            <TactileButton
              variant="secondary"
              size="lg"
              fullWidth
              onClick={() => setMixSummary(null)}
            >
              Wróć do katalogu gier
            </TactileButton>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="games-hub-title"
      className="w-full max-w-full space-y-4 overflow-x-hidden"
    >
      {/* Nagłówek */}
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-primary)]/12"
        >
          <Gamepad2 className="h-6 w-6 text-[var(--accent-text)]" />
        </span>
        <div className="min-w-0">
          <h1
            id="games-hub-title"
            className="font-display text-xl font-extrabold leading-tight text-[var(--text-primary)] sm:text-2xl"
          >
            Gry matematyczne E8
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
            20 gierek w 6 silnikach. Bez utraty serc — błąd resetuje wyłącznie
            combo.
          </p>
        </div>
      </div>

      {/* Szybka runda (Miks E8) */}
      <div className="rounded-3xl border border-[var(--border-3d-edge)] bg-[var(--bg-elevated)] p-5 shadow-[0_2px_0_var(--border-3d-edge)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
              Szybka runda (Miks E8)
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {activeChapterLabel
                ? `3 losowe mini-gry (priorytet: ${activeChapterLabel}) — ok. 3 minuty.`
                : '3 losowe mini-gry ze wszystkich działów — ok. 3 minuty.'}
            </p>
          </div>
          <Shuffle
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-[var(--accent-text)]"
          />
        </div>
        <div className="mt-4">
          <TactileButton size="lg" fullWidth onClick={startQuickRound}>
            Szybka runda (3 losowe mini-gry)
          </TactileButton>
        </div>
      </div>

      {/* Filtr działów */}
      <div
        role="group"
        aria-label="Filtruj gry po dziale"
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
              className={`min-h-[44px] shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-4 text-sm font-bold transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                isActive
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--on-accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Katalog gier */}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Katalog 20 gier matematycznych">
        {filteredGames.map((game) => {
          const meta = ENGINE_META[game.engineType];
          const Icon = meta.icon;
          const best = bestScores[game.id];
          return (
            <li key={game.id} className="min-w-0">
              <button
                type="button"
                onClick={() => startSingleGame(game)}
                className="flex h-full w-full cursor-pointer flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              >
                <span className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  {meta.label}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">~{meta.minutes} min</span>
                </span>
                <span className="mt-1.5 font-display text-base font-extrabold leading-snug text-[var(--text-primary)]">
                  {game.name}
                </span>
                <span className="mt-1 text-sm leading-snug text-[var(--text-secondary)]">
                  {game.shortDescription}
                </span>
                <span className="mt-3 flex flex-wrap items-center gap-1.5">
                  {game.chapterIds.map((chapterId) => {
                    const filter = CHAPTER_FILTERS.find((f) => f.id === chapterId);
                    return (
                      <span
                        key={chapterId}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]"
                      >
                        {filter?.label ?? chapterId}
                      </span>
                    );
                  })}
                  {typeof best === 'number' && (
                    <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)]/12 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--accent-text)]">
                      <Trophy aria-hidden="true" className="h-3 w-3" />
                      Najlepszy: {best}%
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {filteredGames.length === 0 && (
        <p
          role="status"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 text-center text-sm text-[var(--text-secondary)]"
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

/**
 * Renderuje `GameEngineHost` z konfiguracją konkretnej definicji gry —
 * przełącznik po `engineType` zachowuje zwężenie typu `{ config }`.
 */
function GameHostForDefinition({ game, ...hostProps }: GameHostForDefinitionProps) {
  switch (game.engineType) {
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
