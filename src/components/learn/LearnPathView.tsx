'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Circle,
  CircleDashed,
  Clock,
  Flag,
  Gamepad2,
  Grid3x3,
  Link2,
  ListOrdered,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Scale,
  Trophy,
  Zap,
} from 'lucide-react';
import { isLessonFreeToOpen, QA_UNLOCK_ALL_TASKS, useAppState } from '../../context/AppStateContext';
import { CHAPTER_DETAILS } from '../../data/chapterDetails';
import { getLessonAttempt, MATH_CKE_EXAMPLES, MATH_LESSON_1_1 } from '../../data/mathLessonMock';
import {
  contentRegistry,
  useSubjectContent,
} from '../../services/content/contentRegistry';
import type { GameEngineType } from '../../types/games';
import {
  computeChapterProgress,
  formatPolishGameCount,
  getChapterQuickRoundGames,
  getGamesForChapter,
  type ChapterProgressStatus,
  type GamesReturnContext,
  type OpenGamesHandler,
} from '../layout/gameNavigation';
import { useReturnFocus } from '../layout/useReturnFocus';
import { TactileButton } from '../ui/TactileButton';
import { GameArtwork, type GameArtworkVariant } from '../games/GameArtwork';

const SUBJECT_NAMES = {
  math: 'Matematyka',
  polish: 'Język polski',
  english: 'Język angielski',
} as const;

const ENGINE_META: Record<
  GameEngineType,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    minutes: number;
  }
> = {
  memory_match: { label: 'Memory', icon: Brain, minutes: 2 },
  speed_swipe: { label: 'Szybkie decyzje', icon: Zap, minutes: 1 },
  pair_connect: { label: 'Łączenie', icon: Link2, minutes: 2 },
  error_hunt: { label: 'Dyktando', icon: Zap, minutes: 3 },
  step_builder: { label: 'Ułóż kroki', icon: ListOrdered, minutes: 2 },
  scale_and_axis: { label: 'Waga i oś', icon: Scale, minutes: 2 },
  quick_calculation_grid: { label: 'Siatka obliczeń', icon: Grid3x3, minutes: 1 },
  lumi_math_surfer: { label: '3-torowy runner', icon: Zap, minutes: 2 },
};

function ChapterStatusBadge({
  status,
  label,
  loading,
}: {
  status: ChapterProgressStatus;
  label: string;
  loading: boolean;
}) {
  if (loading && status === 'no_data') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        <span>Ładowanie…</span>
      </span>
    );
  }

  switch (status) {
    case 'completed':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--success)]/40 bg-[var(--success)]/12 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--success-text)]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'in_progress':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-text)]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'not_started':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
          <Circle className="h-3 w-3" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'no_data':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
          <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
  }
}

export interface LearnPathViewProps {
  onOpenGames?: OpenGamesHandler;
  returnContext?: GamesReturnContext | null;
  onReturnContextRestored?: () => void;
}

export function LearnPathView({
  onOpenGames,
  returnContext,
  onReturnContextRestored,
}: LearnPathViewProps = {}) {
  const app = useAppState();
  return (
    <SubjectLearnPath
      key={app.state.activeSubject}
      app={app}
      onOpenGames={onOpenGames}
      returnContext={returnContext}
      onReturnContextRestored={onReturnContextRestored}
    />
  );
}

function SubjectLearnPath({
  app,
  onOpenGames,
  returnContext,
  onReturnContextRestored,
}: {
  app: ReturnType<typeof useAppState>;
  onOpenGames?: OpenGamesHandler;
  returnContext?: GamesReturnContext | null;
  onReturnContextRestored?: () => void;
}) {
  const {
    state,
    hasStudentAccount,
    openLessonTheory,
    startLessonTasks,
    startPracticeSession,
    setFormulasOpen,
    setActiveTab,
    playSound,
  } = app;
  const isMath = state.activeSubject === 'math';
  const { chapters, loading, error } = useSubjectContent(state.activeSubject);
  const storageKey = `jasne-e8:selected-chapter:${state.activeSubject}`;

  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(() => {
    if (isMath && returnContext?.chapterId) {
      return returnContext.chapterId;
    }
    try {
      return window.localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  });

  const [mathViewMode, setMathViewMode] = useState<'lessons' | 'games'>(() => {
    if (isMath && returnContext?.learnMode) {
      return returnContext.learnMode;
    }
    return 'lessons';
  });

  useEffect(() => {
    if (!isMath || !returnContext?.chapterId) return;
    try {
      window.localStorage.setItem(storageKey, returnContext.chapterId);
    } catch {
      // localStorage jest opcjonalny
    }
  }, [isMath, returnContext, storageKey]);

  useReturnFocus(returnContext, onReturnContextRestored);

  const handleSelectChapter = (
    chapterId: string,
    nextMode?: 'lessons' | 'games'
  ) => {
    setSelectedChapterId(chapterId);
    if (isMath && nextMode) {
      setMathViewMode(nextMode);
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, chapterId);
      } catch {
        // optional
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const launchChapterQuickGame = (
    chapterId: string,
    returnFocusId: string,
    learnMode: 'lessons' | 'games'
  ) => {
    playSound('tap');
    if (onOpenGames) {
      onOpenGames(
        { mode: 'quickRound', chapterId, sourceTab: 'learn' },
        { chapterId, learnMode, returnFocusId }
      );
      return;
    }
    setActiveTab('games');
  };

  const launchSpecificGame = (
    gameId: string,
    chapterId: string,
    returnFocusId: string,
    learnMode: 'lessons' | 'games'
  ) => {
    playSound('tap');
    if (onOpenGames) {
      onOpenGames(
        { mode: 'game', gameId, chapterId, sourceTab: 'learn' },
        { chapterId, learnMode, returnFocusId }
      );
      return;
    }
    setActiveTab('games');
  };

  const activeChapter =
    chapters.find((ch) => ch.chapterId === selectedChapterId) ?? chapters[0];
  const chapterLessons = activeChapter
    ? contentRegistry.getLessonsForChapter(
        state.activeSubject,
        activeChapter.chapterId
      )
    : [];
  const activeProgress = computeChapterProgress(
    chapterLessons.map((lesson) => lesson.id),
    state.completedLessonIds
  );

  const activeChapterGames =
    isMath && activeChapter
      ? getGamesForChapter(activeChapter.chapterId)
      : [];
  const activeChapterQuickGames =
    isMath && activeChapter
      ? getChapterQuickRoundGames(activeChapter.chapterId, 3)
      : [];

  const recommendedId = contentRegistry.getRecommendedLesson(
    state,
    state.activeSubject
  ).id;

  const handleModeTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    current: 'lessons' | 'games'
  ) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = current === 'lessons' ? 'games' : 'lessons';
      playSound('tabSwitch');
      setMathViewMode(next);
      const nextEl = document.getElementById(`learn-mode-tab-${next}`);
      nextEl?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      playSound('tabSwitch');
      setMathViewMode('lessons');
      document.getElementById('learn-mode-tab-lessons')?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      playSound('tabSwitch');
      setMathViewMode('games');
      document.getElementById('learn-mode-tab-games')?.focus();
    }
  };

  return (
    <div className="space-y-7">
      <header className="learn-map-header study-feature relative overflow-hidden p-4 sm:p-6">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--accent-text)]">
              {SUBJECT_NAMES[state.activeSubject]} · Dział{' '}
              {activeChapter?.chapterNumber ?? 1} z {chapters.length}
            </p>
            {chapters.length > 1 && (
              <a
                href="#learn-all-chapters"
                className="inline-flex min-h-[36px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
              >
                Zmień dział
              </a>
            )}
          </div>
          <h1 className="page-heading">
            {activeChapter?.title ?? 'Ścieżka nauki'}
          </h1>
          {isMath && (
            <div className="mt-2.5 sm:hidden">
              <TactileButton
                variant="secondary"
                size="sm"
                onClick={() => setFormulasOpen(true)}
              >
                <BookOpen size={16} />
                Wzory E8
              </TactileButton>
            </div>
          )}
        </div>

        <progress
          className="study-progress my-3"
          aria-label="Ukończone lekcje działu"
          value={activeProgress.completedCount}
          max={Math.max(1, activeProgress.totalCount)}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--text-secondary)]">
          <p className="tabular-nums">
            {loading && activeProgress.totalCount === 0
              ? 'Pobieram lekcje i zadania z Firebase…'
              : activeProgress.totalCount === 0
              ? 'Brak danych o lekcjach w tym dziale'
              : `Ukończono ${activeProgress.completedCount} / ${activeProgress.totalCount} lekcji`}
          </p>
          <ChapterStatusBadge
            status={activeProgress.status}
            label={activeProgress.statusLabel}
            loading={loading}
          />
        </div>

        {isMath && (
          <div
            role="tablist"
            aria-label="Widok działu Matematyki"
            className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5"
          >
            <button
              id="learn-mode-tab-lessons"
              type="button"
              role="tab"
              aria-selected={mathViewMode === 'lessons'}
              aria-controls={
                mathViewMode === 'lessons' ? 'learn-panel-lessons' : undefined
              }
              tabIndex={mathViewMode === 'lessons' ? 0 : -1}
              onClick={() => {
                playSound('tabSwitch');
                setMathViewMode('lessons');
              }}
              onKeyDown={(e) => handleModeTabKeyDown(e, 'lessons')}
              className={`min-h-[44px] rounded-xl px-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold font-display transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                mathViewMode === 'lessons'
                  ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                Lekcje{activeProgress.totalCount > 0 ? ` (${activeProgress.totalCount})` : ''}
              </span>
            </button>

            <button
              id="learn-mode-tab-games"
              type="button"
              role="tab"
              aria-selected={mathViewMode === 'games'}
              aria-controls={
                mathViewMode === 'games' ? 'learn-panel-games' : undefined
              }
              tabIndex={mathViewMode === 'games' ? 0 : -1}
              onClick={() => {
                playSound('tabSwitch');
                setMathViewMode('games');
              }}
              onKeyDown={(e) => handleModeTabKeyDown(e, 'games')}
              className={`min-h-[44px] rounded-xl px-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold font-display transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                mathViewMode === 'games'
                  ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                Gry ({activeChapterGames.length})
              </span>
            </button>
          </div>
        )}
      </header>

      {error && chapterLessons.length === 0 && (
        <div className="study-panel p-4 text-sm text-[var(--danger)]">
          Nie udało się pobrać paczki zadań ({error}). Sprawdź połączenie i
          odśwież stronę.
        </div>
      )}

      {/* Widok lekcji (zawsze dla humanistyki, oraz gdy Matematyka ma wybrany widok „Lekcje”) */}
      {(!isMath || mathViewMode === 'lessons') && (
        <div
          id={isMath ? 'learn-panel-lessons' : undefined}
          role={isMath ? 'tabpanel' : undefined}
          aria-labelledby={isMath ? 'learn-mode-tab-lessons' : undefined}
        >
          {loading && chapterLessons.length === 0 ? (
            <div className="study-panel flex items-center gap-3 p-5 text-sm text-[var(--text-secondary)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-text)]" />
              <span>Ładowanie lekcji działu z Firebase…</span>
            </div>
          ) : chapterLessons.length === 0 ? (
            <div
              role="status"
              className="study-panel p-5 text-sm text-[var(--text-secondary)]"
            >
              Brak danych o lekcjach dla tego działu. Wybierz inny dział poniżej
              albo odśwież zawartość.
            </div>
          ) : (
            <ol
              aria-label={`Lekcje — ${SUBJECT_NAMES[state.activeSubject]}`}
              className="learn-route"
            >
              {chapterLessons.map((lesson) => {
                const done = state.completedLessonIds.includes(lesson.id);
                const attempt = getLessonAttempt(state, lesson.id);
                const theoryCard = state.theoryCards?.[lesson.id];
                const theoryIndex = theoryCard
                  ? lesson.theory.findIndex((card) => card.id === theoryCard)
                  : -1;
                const reviewIds =
                  state.lessonReviewTasks?.[lesson.id] ??
                  lesson.tasks
                    .filter((task) =>
                      state.mistakeBank.some((entry) => entry.taskId === task.id)
                    )
                    .map((task) => task.id);
                // QA_UNLOCK_ALL_TASKS — ścieżka i sesja stosują tę samą regułę dostępu.
                const lockedByGuest = !isLessonFreeToOpen(lesson.id) && !hasStudentAccount;
                const current =
                  !done && !lockedByGuest && lesson.id === recommendedId;

                return (
                  <li
                    key={lesson.id}
                    className="learn-stop"
                    data-state={
                      lockedByGuest
                        ? 'locked'
                        : done
                        ? 'done'
                        : current
                        ? 'current'
                        : 'ready'
                    }
                  >
                    <span className="learn-marker" aria-hidden="true">
                      {lockedByGuest ? (
                        <Lock size={17} />
                      ) : done ? (
                        <Check size={21} />
                      ) : current ? (
                        <Flag size={19} />
                      ) : (
                        <span className="learn-marker-dot" />
                      )}
                    </span>
                    <article className="learn-lesson study-panel min-w-0 p-3.5 sm:p-5">
                      <p className="mb-1 text-xs font-bold text-[var(--accent-text)]">
                        Lekcja {lesson.nodeNumber}
                        {lockedByGuest
                          ? ' · Wymagane konto ucznia'
                          : done
                          ? ' · Ukończona'
                          : current
                          ? ' · Następna na ścieżce'
                          : ''}
                      </p>
                      <h2 className="text-base font-extrabold text-pretty sm:text-xl">
                        {lesson.title}
                      </h2>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        {lesson.subtitle}
                      </p>
                      {lockedByGuest ? (
                        <div className="mt-3">
                          <TactileButton
                            variant="info"
                            size="sm"
                            onClick={() => openLessonTheory(lesson.id)}
                          >
                            <Lock size={15} /> Odblokuj lekcję
                          </TactileButton>
                        </div>
                      ) : (
                        <>
                          {(attempt || theoryIndex >= 0) && (
                            <p className="mt-2 text-xs font-bold text-[var(--text-secondary)]">
                              {theoryIndex >= 0
                                ? 'Karta ' +
                                  (theoryIndex + 1) +
                                  ' z ' +
                                  lesson.theory.length
                                : attempt &&
                                  'Zapisano ' +
                                    Object.keys(attempt.answers).length +
                                    ' z ' +
                                    attempt.taskIds.length +
                                    ' odpowiedzi'}
                            </p>
                          )}
                          <div className="mt-3 flex flex-wrap gap-2">
                            {attempt && (
                              <TactileButton
                                size="sm"
                                onClick={() => startLessonTasks(lesson.id)}
                              >
                                <Play size={16} /> Wznów zadania
                              </TactileButton>
                            )}
                            <TactileButton
                              variant={
                                current && !attempt ? 'primary' : 'secondary'
                              }
                              size="sm"
                              onClick={() => openLessonTheory(lesson.id, done)}
                            >
                              <BookOpen size={16} />{' '}
                              {theoryIndex >= 0
                                ? 'Wznów teorię'
                                : done
                                ? 'Powtórz materiał'
                                : attempt
                                ? 'Przeczytaj teorię'
                                : 'Otwórz lekcję'}
                            </TactileButton>
                            {!attempt && (
                              <TactileButton
                                variant="secondary"
                                size="sm"
                                onClick={() => startLessonTasks(lesson.id)}
                              >
                                <Play size={16} />{' '}
                                {done ? 'Rozwiąż ponownie' : 'Rozwiąż zadania'}
                              </TactileButton>
                            )}
                            {QA_UNLOCK_ALL_TASKS && lesson.id === MATH_LESSON_1_1.id && (
                              <TactileButton
                                variant="secondary"
                                size="sm"
                                onClick={() => startPracticeSession(
                                  'bank', 'math', MATH_CKE_EXAMPLES.map((task) => task.id)
                                )}
                              >
                                <Play size={16} /> Przećwicz 7 typów zadań
                              </TactileButton>
                            )}
                            {done && reviewIds.length > 0 && (
                              <TactileButton
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  startPracticeSession(
                                    'bank',
                                    'all',
                                    reviewIds,
                                    lesson.id
                                  )
                                }
                              >
                                <RotateCcw size={16} /> Powtórz błędy (
                                {reviewIds.length})
                              </TactileButton>
                            )}
                          </div>
                        </>
                      )}
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}

      {/* Widok gier działu (wyłącznie dla Matematyki po przełączeniu na „Gry”) */}
      {isMath && mathViewMode === 'games' && activeChapter && (
        <section
          id="learn-panel-games"
          role="tabpanel"
          aria-labelledby="learn-mode-tab-games"
          className="space-y-4"
        >
          {activeChapterGames.length > 0 ? (
            <>
              <div className="study-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold text-[var(--text-primary)] sm:text-lg">
                    Gry dla działu {activeChapter.chapterNumber}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                    Wybierz jedną z{' '}
                    {formatPolishGameCount(activeChapterQuickGames.length)}{' '}
                    flagowych gier ustawioną na ten dział albo wylosuj grę — bez
                    utraty serc.
                  </p>
                </div>
                <TactileButton
                  variant="primary"
                  size="md"
                  data-games-return-id={`learn-active-quick:${activeChapter.chapterId}`}
                  onClick={() =>
                    launchChapterQuickGame(
                      activeChapter.chapterId,
                      `learn-active-quick:${activeChapter.chapterId}`,
                      'games'
                    )
                  }
                  className="shrink-0"
                >
                  <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                  <span>Zagraj w dziale</span>
                </TactileButton>
              </div>

              <ul
                aria-label={`Gry działu ${activeChapter.title}`}
                className="grid grid-cols-1 gap-3 sm:grid-cols-3"
              >
                {activeChapterGames.map((game) => {
                  const meta = ENGINE_META[game.engineType];
                  const Icon = meta.icon;
                  const artworkVariant: GameArtworkVariant =
                    game.engineType === 'lumi_math_surfer'
                      ? 'surfer'
                      : game.engineType === 'memory_match'
                        ? 'memory'
                        : 'blitz';
                  const record = state.gameStats?.records?.[game.id];
                  const triggerId = `learn-game:${activeChapter.chapterId}:${game.id}`;

                  return (
                    <li key={game.id} className="min-w-0">
                      <button
                        type="button"
                        data-games-return-id={triggerId}
                        onClick={() =>
                          launchSpecificGame(
                            game.id,
                            activeChapter.chapterId,
                            triggerId,
                            'games'
                          )
                        }
                        className="flex h-full min-h-[44px] w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-left transition-colors hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        <div className="mb-2.5 h-20 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                          <GameArtwork variant={artworkVariant} />
                        </div>
                        <span className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                            <Icon
                              aria-hidden="true"
                              className="h-4 w-4 shrink-0 text-[var(--accent-text)]"
                            />
                            <span>{meta.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              ~{meta.minutes} min
                            </span>
                          </span>
                          {record && record.playsCount > 0 && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-primary)]/12 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--accent-text)]">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              {record.bestScore}%
                            </span>
                          )}
                        </span>
                        <span className="mt-1.5 font-display text-base font-extrabold leading-snug text-[var(--text-primary)]">
                          {game.name}
                        </span>
                        <span className="mt-1 text-sm leading-snug text-[var(--text-secondary)]">
                          {game.shortDescription}
                        </span>
                        <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--accent-text)]">
                          <span>Zagraj w tym dziale</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div
              role="status"
              className="study-panel p-5 text-sm text-[var(--text-secondary)]"
            >
              Brak dopasowanych gier dla tego działu. Przełącz na zakładkę
              „Lekcje” lub wybierz inny dział poniżej.
            </div>
          )}
        </section>
      )}

      {/* Lista wszystkich działów */}
      <section id="learn-all-chapters" aria-labelledby="all-chapters" className="scroll-mt-4 space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="all-chapters"
            className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]"
          >
            Wszystkie działy ({chapters.length})
          </h2>
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            {isMath
              ? 'Wybierz dział albo uruchom dopasowaną grę'
              : 'Wybierz dział, aby zobaczyć lekcje'}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {chapters.map((chapter) => {
            const isSelected = chapter.chapterId === activeChapter?.chapterId;
            const chLessons = contentRegistry.getLessonsForChapter(
              state.activeSubject,
              chapter.chapterId
            );
            const chTasks = contentRegistry.getChapterTaskCount(
              chapter.chapterId
            );
            const chProgress = computeChapterProgress(
              chLessons.map((lesson) => lesson.id),
              state.completedLessonIds
            );

            if (!isMath) {
              const details = CHAPTER_DETAILS[chapter.chapterId];
              return (
                <button
                  key={chapter.chapterId}
                  type="button"
                  onClick={() => handleSelectChapter(chapter.chapterId)}
                  aria-pressed={isSelected}
                  className={`study-panel flex min-h-[26rem] items-start justify-between gap-3 p-5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                      : 'hover:border-[var(--accent-primary)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[var(--accent-text)]">
                      Dział {chapter.chapterNumber}
                      {chTasks > 0 ? ` · ${chTasks} zadań` : ''}
                    </p>
                    <h3 className="mt-1 text-base font-extrabold text-[var(--text-primary)]">
                      {chapter.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {chapter.subtitle}
                    </p>
                    {details && (
                      <div className="mt-4 space-y-3.5">
                        <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                          {details.about}
                        </p>
                        <div>
                          <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--text-secondary)]">
                            Czego się nauczysz
                          </p>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-[var(--text-primary)]">
                            {details.topics.map((topic) => (
                              <li key={topic}>{topic}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                          <p className="text-xs font-extrabold text-[var(--accent-text)]">Na egzaminie</p>
                          <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                            {details.onExam}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 rounded-xl bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-extrabold tabular-nums text-[var(--text-secondary)]">
                    {chProgress.totalCount > 0
                      ? `${chProgress.completedCount} / ${chProgress.totalCount}`
                      : loading
                      ? '…'
                      : 'Brak danych'}
                  </span>
                </button>
              );
            }

            const chGames = getGamesForChapter(chapter.chapterId);
            const previewGames = chGames.slice(0, 3);
            const extraGamesCount = Math.max(0, chGames.length - previewGames.length);
            const chapterQuickTriggerId = `learn-chapter-quick:${chapter.chapterId}`;

            return (
              <article
                key={chapter.chapterId}
                className={`study-panel flex flex-col justify-between p-4 transition-colors ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                    : 'hover:border-[var(--accent-primary)]/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectChapter(chapter.chapterId)}
                  aria-pressed={isSelected}
                  className="w-full min-h-[44px] rounded-xl text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-[var(--accent-text)]">
                      Dział {chapter.chapterNumber}
                      {chTasks > 0 ? ` · ${chTasks} zadań` : ''}
                    </p>
                    <ChapterStatusBadge
                      status={chProgress.status}
                      label={chProgress.statusLabel}
                      loading={loading}
                    />
                  </div>
                  <h3 className="mt-1.5 text-base font-extrabold leading-snug text-[var(--text-primary)]">
                    {chapter.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {chapter.subtitle}
                  </p>

                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                      <span>
                        {chProgress.totalCount > 0
                          ? `Lekcje: ${chProgress.completedCount} / ${chProgress.totalCount}`
                          : loading
                          ? 'Ładowanie lekcji…'
                          : 'Brak danych'}
                      </span>
                      {chProgress.totalCount > 0 && (
                        <span className="text-[var(--text-primary)]">
                          {chProgress.percent}%
                        </span>
                      )}
                    </div>
                    <progress
                      className="study-progress"
                      aria-label={`Postęp działu ${chapter.title}`}
                      value={chProgress.completedCount}
                      max={Math.max(1, chProgress.totalCount)}
                    />
                  </div>
                </button>

                {chGames.length > 0 && (
                  <div className="mt-3.5 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                        <Gamepad2
                          className="h-3.5 w-3.5 text-[var(--accent-text)]"
                          aria-hidden="true"
                        />
                        <span>
                          Dopasowane ({formatPolishGameCount(chGames.length)})
                        </span>
                      </span>
                      <button
                        type="button"
                        data-games-return-id={chapterQuickTriggerId}
                        onClick={() =>
                          launchChapterQuickGame(
                            chapter.chapterId,
                            chapterQuickTriggerId,
                            mathViewMode
                          )
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 px-3 text-xs font-extrabold font-display text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-primary)]/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Zagraj w dziale</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {previewGames.map((game) => {
                        const gameTriggerId = `learn-card-game:${chapter.chapterId}:${game.id}`;
                        return (
                          <button
                            key={game.id}
                            type="button"
                            data-games-return-id={gameTriggerId}
                            onClick={() =>
                              launchSpecificGame(
                                game.id,
                                chapter.chapterId,
                                gameTriggerId,
                                mathViewMode
                              )
                            }
                            className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                          >
                            <span className="truncate">{game.name}</span>
                            <ArrowRight
                              className="h-3 w-3 shrink-0 text-[var(--text-secondary)]"
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                      {extraGamesCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectChapter(chapter.chapterId, 'games')
                          }
                          className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-bold text-[var(--accent-text)] transition-colors hover:border-[var(--accent-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                        >
                          +{extraGamesCount} więcej
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
