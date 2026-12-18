'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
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
  SpellCheck,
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
import { SubjectBadgeSvg } from '../brand/SubjectBadgeSvg';
import { GameArtwork, type GameArtworkVariant } from '../games/GameArtwork';
import {
  computeChapterProgress,
  formatPolishGameCount,
  getGamesCatalogForSubject,
  getGamesForChapter,
  type ChapterProgressStatus,
  type GamesReturnContext,
  type OpenGamesHandler,
} from '../layout/gameNavigation';
import { useReturnFocus } from '../layout/useReturnFocus';
import { TactileButton } from '../ui/TactileButton';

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
  error_hunt: { label: 'Korekta', icon: SpellCheck, minutes: 2 },
  step_builder: { label: 'Ułóż kroki', icon: ListOrdered, minutes: 2 },
  scale_and_axis: { label: 'Waga i oś', icon: Scale, minutes: 2 },
  quick_calculation_grid: { label: 'Siatka obliczeń', icon: Grid3x3, minutes: 1 },
  lumi_math_surfer: { label: '3-torowy runner', icon: Zap, minutes: 2 },
};

function QuestProgressPill({
  status,
  percent,
  loading,
  hasDetails,
}: {
  status: ChapterProgressStatus;
  percent: number;
  loading: boolean;
  hasDetails?: boolean;
}) {
  if (loading && status === 'no_data') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        <span>Wczytywanie…</span>
      </span>
    );
  }

  switch (status) {
    case 'completed':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--success)]/45 bg-[var(--success)]/15 px-2.5 py-1 text-[11px] font-extrabold text-[var(--success-text)]">
          <Trophy className="h-3 w-3" aria-hidden="true" />
          <span>Ukończono</span>
        </span>
      );
    case 'in_progress':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/15 px-2.5 py-1 text-[11px] font-extrabold tabular-nums text-[var(--accent-text)]">
          <Flag className="h-3 w-3" aria-hidden="true" />
          <span>{percent}%</span>
        </span>
      );
    case 'not_started':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--text-primary)]">
          <Play className="h-3 w-3 text-[var(--accent-text)]" aria-hidden="true" />
          <span>Start</span>
        </span>
      );
    case 'no_data':
      return (
        <span className="inline-flex shrink-0 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
          {hasDetails ? 'Plan działu' : 'Wkrótce'}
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
    if (
      returnContext?.chapterId &&
      chapters.some((ch) => ch.chapterId === returnContext.chapterId)
    ) {
      return returnContext.chapterId;
    }
    try {
      return window.localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  });

  const [viewMode, setViewMode] = useState<'lessons' | 'games'>(
    () => returnContext?.learnMode ?? 'lessons'
  );

  useEffect(() => {
    if (!returnContext?.chapterId) return;
    if (!chapters.some((ch) => ch.chapterId === returnContext.chapterId)) return;
    try {
      window.localStorage.setItem(storageKey, returnContext.chapterId);
    } catch {
      // localStorage jest opcjonalny
    }
  }, [chapters, returnContext, storageKey]);

  useReturnFocus(returnContext, onReturnContextRestored);

  const handleSelectChapter = (
    chapterId: string,
    nextMode?: 'lessons' | 'games'
  ) => {
    playSound('tap');
    setSelectedChapterId(chapterId);
    if (nextMode) {
      setViewMode(nextMode);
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

  const subjectGamesCatalog = getGamesCatalogForSubject(state.activeSubject);
  const activeChapterGames = activeChapter
    ? getGamesForChapter(activeChapter.chapterId, subjectGamesCatalog)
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
      setViewMode(next);
      const nextEl = document.getElementById(`learn-mode-tab-${next}`);
      nextEl?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      playSound('tabSwitch');
      setViewMode('lessons');
      document.getElementById('learn-mode-tab-lessons')?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      playSound('tabSwitch');
      setViewMode('games');
      document.getElementById('learn-mode-tab-games')?.focus();
    }
  };

  const progressRatio =
    activeProgress.totalCount > 0
      ? Math.min(100, Math.round((activeProgress.completedCount / activeProgress.totalCount) * 100))
      : 0;

  return (
    <div className="min-w-0 space-y-6 sm:space-y-7">
      {/* Chapter Hero Header */}
      <header className="min-w-0 rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 shadow-[0_5px_0_0_var(--border-3d-edge)]">
        <div className="flex items-start gap-3 sm:gap-4 min-w-0">
          <SubjectBadgeSvg
            subject={state.activeSubject}
            size={52}
            className="h-13 w-13 sm:h-16 sm:w-16 mt-0.5"
          />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[var(--accent-text)]">
                {SUBJECT_NAMES[state.activeSubject]} · Dział{' '}
                {activeChapter?.chapterNumber ?? 1} z {chapters.length}
              </p>
              <QuestProgressPill
                status={activeProgress.status}
                percent={activeProgress.percent}
                loading={loading}
                hasDetails={!isMath && Boolean(activeChapter && CHAPTER_DETAILS[activeChapter.chapterId])}
              />
            </div>

            <h1 className="mt-1 font-display text-xl sm:text-2xl lg:text-3xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] text-pretty break-words">
              {activeChapter?.title ?? 'Ścieżka nauki'}
            </h1>
            {activeChapter?.subtitle && (
              <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed text-pretty">
                {activeChapter.subtitle}
              </p>
            )}
          </div>
        </div>

        {isMath && (
          <div className="mt-3 sm:hidden">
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

        {/* Tactile 3D XP Progress Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]">
            <span className="tabular-nums">
              {loading && activeProgress.totalCount === 0
                ? 'Pobieram lekcje działu…'
                : activeProgress.totalCount === 0
                ? 'Materiał w przygotowaniu'
                : activeProgress.status === 'completed'
                ? `Wszystkie ${activeProgress.totalCount} lekcji ukończone`
                : `Ukończono ${activeProgress.completedCount} z ${activeProgress.totalCount} lekcji`}
            </span>
            {activeProgress.totalCount > 0 && (
              <span className="font-display font-extrabold tabular-nums text-[var(--text-primary)]">
                {progressRatio}%
              </span>
            )}
          </div>

          <div
            role="progressbar"
            aria-label="Ukończone lekcje działu"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, activeProgress.totalCount)}
            aria-valuenow={activeProgress.completedCount}
            className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                activeProgress.status === 'completed'
                  ? 'bg-[var(--success)]'
                  : 'bg-[var(--accent-primary)]'
              }`}
              style={{ width: `${progressRatio}%` }}
            />
          </div>
        </div>

        {/* Crisp Horizontal Chapter Switcher */}
        {chapters.length > 1 && (
          <div className="mt-4 min-w-0">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                Przełącz dział
              </span>
              <a
                href="#learn-all-chapters"
                className="text-xs font-extrabold text-[var(--accent-text)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] rounded touch-manipulation"
              >
                Wszystkie ({chapters.length})
              </a>
            </div>
            <div
              role="navigation"
              aria-label="Szybki wybór działu"
              className="flex max-w-full gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible"
            >
              {chapters.map((ch) => {
                const isActive = ch.chapterId === activeChapter?.chapterId;
                const chLessons = contentRegistry.getLessonsForChapter(
                  state.activeSubject,
                  ch.chapterId
                );
                const chProgress = computeChapterProgress(
                  chLessons.map((lesson) => lesson.id),
                  state.completedLessonIds
                );
                const isDone = chProgress.status === 'completed';

                return (
                  <button
                    key={ch.chapterId}
                    type="button"
                    onClick={() => handleSelectChapter(ch.chapterId)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold font-display transition-all cursor-pointer touch-manipulation active:translate-y-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                      isActive
                        ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                        : isDone
                        ? 'border-[var(--success)]/55 bg-[var(--bg-elevated)] text-[var(--success-text)] shadow-[0_3px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--success)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-black tabular-nums ${
                        isActive
                          ? 'bg-[var(--on-accent)]/15 text-[var(--on-accent)]'
                          : isDone
                          ? 'bg-[var(--success)] text-[var(--on-success)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" /> : ch.chapterNumber}
                    </span>
                    <span className="max-w-[130px] truncate sm:max-w-[180px]">
                      {ch.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tactile Mode Switcher (Lekcje / Gry) */}
        <div
          role="tablist"
          aria-label={`Widok działu: ${SUBJECT_NAMES[state.activeSubject]}`}
          className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5"
        >
          <button
            id="learn-mode-tab-lessons"
            type="button"
            role="tab"
            aria-selected={viewMode === 'lessons'}
            aria-controls={
              viewMode === 'lessons' ? 'learn-panel-lessons' : undefined
            }
            tabIndex={viewMode === 'lessons' ? 0 : -1}
            onClick={() => {
              playSound('tabSwitch');
              setViewMode('lessons');
            }}
            onKeyDown={(e) => handleModeTabKeyDown(e, 'lessons')}
            className={`min-h-[44px] rounded-xl px-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold font-display transition-all cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
              viewMode === 'lessons'
                ? 'border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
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
            aria-selected={viewMode === 'games'}
            aria-controls={
              viewMode === 'games' ? 'learn-panel-games' : undefined
            }
            tabIndex={viewMode === 'games' ? 0 : -1}
            onClick={() => {
              playSound('tabSwitch');
              setViewMode('games');
            }}
            onKeyDown={(e) => handleModeTabKeyDown(e, 'games')}
            className={`min-h-[44px] rounded-xl px-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold font-display transition-all cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
              viewMode === 'games'
                ? 'border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              Gry ({activeChapterGames.length})
            </span>
          </button>
        </div>
      </header>

      {error && chapterLessons.length === 0 && (
        <div className="rounded-2xl border-2 border-[var(--danger)]/50 bg-[var(--bg-surface)] p-4 text-sm font-semibold text-[var(--danger-text)] shadow-[0_4px_0_0_var(--border-3d-edge)]">
          Nie udało się pobrać paczki zadań ({error}). Sprawdź połączenie i
          odśwież stronę.
        </div>
      )}

      {/* Playful Tactile 3D Quest Path (Lessons) */}
      {viewMode === 'lessons' && (
        <div
          id="learn-panel-lessons"
          role="tabpanel"
          aria-labelledby="learn-mode-tab-lessons"
          className="min-w-0"
        >
          {loading && chapterLessons.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm font-semibold text-[var(--text-secondary)] shadow-[0_4px_0_0_var(--border-3d-edge)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-text)] shrink-0" />
              <span>Ładowanie misji działu…</span>
            </div>
          ) : chapterLessons.length === 0 ? (
            <div
              role="status"
              className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)] shadow-[0_4px_0_0_var(--border-3d-edge)]"
            >
              Ten dział nie ma jeszcze lekcji. Wybierz inny dział powyżej albo
              przełącz na zakładkę „Gry”.
            </div>
          ) : (
            <ol
              aria-label={`Lekcje: ${SUBJECT_NAMES[state.activeSubject]}`}
              className="space-y-4"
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
                // QA_UNLOCK_ALL_TASKS: ścieżka i sesja stosują tę samą regułę dostępu.
                const lockedByGuest = !isLessonFreeToOpen(lesson.id) && !hasStudentAccount;
                const current =
                  !done && !lockedByGuest && lesson.id === recommendedId;

                const cardFrameClass = lockedByGuest
                  ? 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 opacity-90 shadow-[0_3px_0_0_var(--border-3d-edge)]'
                  : done
                  ? 'border-[var(--success)]/65 bg-[var(--bg-surface)] shadow-[0_4px_0_0_var(--border-3d-edge)]'
                  : current
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-[0_5px_0_0_var(--accent-primary-edge)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_4px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]/70';

                const medallionClass = lockedByGuest
                  ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  : done
                  ? 'border-[var(--success-edge)] bg-[var(--success)] text-[var(--on-success)] shadow-[0_3px_0_0_var(--success-edge)]'
                  : current
                  ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)]';

                return (
                  <li
                    key={lesson.id}
                    data-state={
                      lockedByGuest
                        ? 'locked'
                        : done
                        ? 'done'
                        : current
                        ? 'current'
                        : 'ready'
                    }
                    className="min-w-0"
                  >
                    <article
                      className={`min-w-0 rounded-2xl border-2 p-4 sm:p-5 transition-colors touch-manipulation ${cardFrameClass}`}
                    >
                      <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                        {/* Tactile 3D Stage Medallion */}
                        <div
                          aria-hidden="true"
                          className={`flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl border-2 font-display text-base sm:text-lg font-black tabular-nums ${medallionClass}`}
                        >
                          {lockedByGuest ? (
                            <Lock className="h-5 w-5" />
                          ) : done ? (
                            <Check className="h-6 w-6 stroke-[3]" />
                          ) : (
                            lesson.nodeNumber
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-wide text-[var(--text-secondary)]">
                              Etap {lesson.nodeNumber}
                              {lesson.tasks.length > 0 ? ` · ${lesson.tasks.length} zadań` : ''}
                            </span>

                            {lockedByGuest ? (
                              <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                <span>Konto ucznia</span>
                              </span>
                            ) : done ? (
                              <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--success)]/45 bg-[var(--success)]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--success-text)]">
                                <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                                <span>Ukończono</span>
                              </span>
                            ) : current ? (
                              <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/18 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-text)]">
                                <Flag className="h-3 w-3" aria-hidden="true" />
                                <span>Następna misja</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--text-secondary)]">
                                <Play className="h-3 w-3 text-[var(--accent-text)]" aria-hidden="true" />
                                <span>Start</span>
                              </span>
                            )}
                          </div>

                          <h2 className="mt-1 font-display text-base sm:text-xl font-extrabold leading-snug text-[var(--text-primary)] text-pretty break-words">
                            {lesson.title}
                          </h2>
                          <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)] text-pretty">
                            {lesson.subtitle}
                          </p>

                          {lockedByGuest ? (
                            <div className="mt-3.5">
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
                                <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-canvas)]/70 px-2.5 py-1 text-xs font-bold text-[var(--accent-text)]">
                                  {theoryIndex >= 0
                                    ? `Postęp teorii: karta ${theoryIndex + 1} z ${lesson.theory.length}`
                                    : attempt &&
                                      `W trakcie: ${Object.keys(attempt.answers).length} z ${attempt.taskIds.length} odpowiedzi`}
                                </p>
                              )}

                              <div className="mt-3.5 flex flex-wrap gap-2">
                                {attempt && (
                                  <TactileButton
                                    variant="primary"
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
                                  size={current && !attempt ? 'md' : 'sm'}
                                  onClick={() => openLessonTheory(lesson.id, done)}
                                >
                                  {current && !attempt ? (
                                    <Play size={16} />
                                  ) : (
                                    <BookOpen size={16} />
                                  )}{' '}
                                  {theoryIndex >= 0
                                    ? 'Wznów teorię'
                                    : done
                                    ? 'Powtórz materiał'
                                    : attempt
                                    ? 'Przeczytaj teorię'
                                    : current
                                    ? 'Start'
                                    : 'Otwórz lekcję'}
                                </TactileButton>

                                {!attempt && (
                                  <TactileButton
                                    variant="secondary"
                                    size={current ? 'md' : 'sm'}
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
                                    onClick={() =>
                                      startPracticeSession(
                                        'bank',
                                        'math',
                                        MATH_CKE_EXAMPLES.map((task) => task.id)
                                      )
                                    }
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
                                    <RotateCcw size={16} /> Powtórz błędy ({reviewIds.length})
                                  </TactileButton>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}

      {/* Quest Games View */}
      {viewMode === 'games' && activeChapter && (
        <section
          id="learn-panel-games"
          role="tabpanel"
          aria-labelledby="learn-mode-tab-games"
          className="min-w-0 space-y-4"
        >
          {activeChapterGames.length > 0 ? (
            <>
              <div className="flex flex-col gap-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold text-[var(--text-primary)] sm:text-lg">
                    Gry dla działu {activeChapter.chapterNumber}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                    Do wyboru masz {formatPolishGameCount(activeChapterGames.length)}.
                    Wybierz grę lub wylosuj szybką rundę bez utraty serc.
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
                className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {activeChapterGames.map((game) => {
                  const meta = ENGINE_META[game.engineType];
                  const Icon = meta.icon;
                  const artworkVariant: GameArtworkVariant =
                    game.engineType === 'lumi_math_surfer'
                      ? 'surfer'
                      : game.engineType === 'memory_match'
                        ? 'memory'
                        : game.engineType === 'error_hunt'
                          ? 'dictation'
                          : game.engineType === 'step_builder'
                            ? 'timeline'
                            : game.engineType === 'pair_connect'
                              ? 'pairs'
                              : 'blitz';
                  const artworkSubject =
                    state.activeSubject === 'polish' || state.activeSubject === 'english'
                      ? state.activeSubject
                      : undefined;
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
                        className="group flex h-full min-h-[44px] w-full cursor-pointer touch-manipulation flex-col overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-left shadow-[0_4px_0_0_var(--border-3d-edge)] transition-all hover:border-[var(--accent-primary)] hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        <div className="mb-3 h-22 w-full overflow-hidden rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                          <GameArtwork variant={artworkVariant} subject={artworkSubject} />
                        </div>

                        <span className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]">
                          <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                            <Icon
                              aria-hidden="true"
                              className="h-4 w-4 shrink-0 text-[var(--accent-text)]"
                            />
                            <span className="truncate">{meta.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums shrink-0">
                              ~{meta.minutes} min
                            </span>
                          </span>
                          {record && record.playsCount > 0 && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--accent-text)]">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              {record.bestScore}%
                            </span>
                          )}
                        </span>

                        <span className="mt-1.5 font-display text-base font-extrabold leading-snug text-[var(--text-primary)]">
                          {game.name}
                        </span>
                        <span className="mt-1 flex-1 text-sm leading-snug text-[var(--text-secondary)]">
                          {game.shortDescription}
                        </span>

                        <span className="mt-3.5 inline-flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-extrabold font-display text-[var(--accent-text)] transition-colors group-hover:border-[var(--accent-primary)] group-hover:bg-[var(--accent-primary)] group-hover:text-[var(--on-accent)]">
                          <span>Start</span>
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
              className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)] shadow-[0_4px_0_0_var(--border-3d-edge)]"
            >
              Brak dopasowanych gier dla tego działu. Przełącz na zakładkę
              „Lekcje” lub wybierz inny dział poniżej.
            </div>
          )}
        </section>
      )}

      {/* All Chapters Quest Map */}
      <section
        id="learn-all-chapters"
        aria-labelledby="all-chapters"
        className="min-w-0 scroll-mt-4 space-y-3.5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="all-chapters"
            className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]"
          >
            Wszystkie działy ({chapters.length})
          </h2>
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            Wybierz dział lub uruchom szybką grę
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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

            const details = !isMath ? CHAPTER_DETAILS[chapter.chapterId] : undefined;
            const chGames = getGamesForChapter(chapter.chapterId, subjectGamesCatalog);
            const previewGames = chGames.slice(0, 3);
            const extraGamesCount = Math.max(0, chGames.length - previewGames.length);
            const chapterQuickTriggerId = `learn-chapter-quick:${chapter.chapterId}`;

            return (
              <article
                key={chapter.chapterId}
                className={`min-w-0 flex flex-col justify-between rounded-2xl border-2 p-4 sm:p-5 transition-colors touch-manipulation ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-[0_5px_0_0_var(--accent-primary-edge)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_4px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectChapter(chapter.chapterId)}
                  aria-pressed={isSelected}
                  className="w-full min-h-[44px] min-w-0 rounded-xl text-left cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-black font-display tabular-nums ${
                          isSelected
                            ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)]'
                            : chProgress.status === 'completed'
                            ? 'border-[var(--success-edge)] bg-[var(--success)] text-[var(--on-success)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        }`}
                      >
                        {chProgress.status === 'completed' ? (
                          <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                        ) : (
                          chapter.chapterNumber
                        )}
                      </span>
                      <p className="text-xs font-extrabold text-[var(--accent-text)] truncate">
                        Dział {chapter.chapterNumber}
                        {chTasks > 0 ? ` · ${chTasks} zadań` : ''}
                      </p>
                    </div>
                    <QuestProgressPill
                      status={chProgress.status}
                      percent={chProgress.percent}
                      loading={loading}
                      hasDetails={Boolean(details)}
                    />
                  </div>

                  <h3 className="mt-2 font-display text-base font-extrabold leading-snug text-[var(--text-primary)] text-pretty break-words">
                    {chapter.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] text-pretty">
                    {chapter.subtitle}
                  </p>

                  {details && (
                    <div className="mt-3 space-y-2.5">
                      <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]">
                        {details.about}
                      </p>
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-secondary)]">
                          Czego się nauczysz
                        </p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs sm:text-sm text-[var(--text-primary)]">
                          {details.topics.map((topic) => (
                            <li key={topic}>{topic}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-2.5">
                        <p className="text-[11px] font-extrabold text-[var(--accent-text)]">
                          Na egzaminie
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {details.onExam}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                      <span>
                        {chProgress.totalCount > 0
                          ? `Lekcje: ${chProgress.completedCount} / ${chProgress.totalCount}`
                          : loading
                          ? 'Ładowanie lekcji…'
                          : 'Plan w przygotowaniu'}
                      </span>
                      {chProgress.totalCount > 0 && (
                        <span className="text-[var(--text-primary)]">
                          {chProgress.percent}%
                        </span>
                      )}
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          chProgress.status === 'completed'
                            ? 'bg-[var(--success)]'
                            : 'bg-[var(--accent-primary)]'
                        }`}
                        style={{
                          width: `${
                            chProgress.totalCount > 0
                              ? Math.min(100, Math.round((chProgress.completedCount / chProgress.totalCount) * 100))
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </button>

                {chGames.length > 0 && (
                  <div className="mt-3.5 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                        <Gamepad2
                          className="h-3.5 w-3.5 text-[var(--accent-text)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Gry działu ({chGames.length})
                        </span>
                      </span>
                      <button
                        type="button"
                        data-games-return-id={chapterQuickTriggerId}
                        onClick={() =>
                          launchChapterQuickGame(
                            chapter.chapterId,
                            chapterQuickTriggerId,
                            viewMode
                          )
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-3 text-xs font-extrabold font-display text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge)] transition-all hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--accent-primary-edge)] cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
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
                                viewMode
                              )
                            }
                            className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-bold text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-all hover:border-[var(--accent-primary)] active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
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
                          className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-extrabold text-[var(--accent-text)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-all hover:border-[var(--accent-primary)] active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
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
