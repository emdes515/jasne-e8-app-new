'use client';

import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Brain,
  Check,
  Crown,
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
  X,
  Zap,
} from 'lucide-react';
import { isLessonFreeToOpen, QA_UNLOCK_ALL_TASKS, useAppState } from '../../context/AppStateContext';
import { CHAPTER_LOCK_MESSAGE, getChapterLockReason } from '../../context/appStateHelpers';
import { CHAPTER_DETAILS } from '../../data/chapterDetails';
import { getLessonAttempt, MATH_CKE_EXAMPLES, MATH_LESSON_1_1 } from '../../data/mathLessonMock';
import { triggerHaptic } from '../../lib/haptics';
import {
  contentRegistry,
  useSubjectContent,
} from '../../services/content/contentRegistry';
import type { GameEngineType } from '../../types/games';
import { SubjectBadgeSvg } from '../brand/SubjectBadgeSvg';
import { GameArtwork, type GameArtworkVariant } from '../games/GameArtwork';
import {
  computeChapterProgress,
  getGamesCatalogForSubject,
  getGamesForChapter,
  type ChapterProgressStatus,
  type GamesReturnContext,
  type OpenGamesHandler,
} from '../layout/gameNavigation';
import { useReturnFocus } from '../layout/useReturnFocus';
import { TactileButton } from '../ui/TactileButton';
import {
  resolveChapterLockGuide,
  type ChapterLockGuide,
  type LockGuideChapter,
} from './chapterLockGuide';
import { EnglishTensesDeck } from './EnglishTensesDeck';
import { PolishReadingsDeck } from './PolishReadingsDeck';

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
  memory_match: { label: 'Pary kart', icon: Brain, minutes: 2 },
  speed_swipe: { label: 'Szybkie decyzje', icon: Zap, minutes: 1 },
  pair_connect: { label: 'Łączenie', icon: Link2, minutes: 2 },
  error_hunt: { label: 'Korekta', icon: SpellCheck, minutes: 2 },
  step_builder: { label: 'Ułóż kroki', icon: ListOrdered, minutes: 2 },
  scale_and_axis: { label: 'Waga i oś', icon: Scale, minutes: 2 },
  quick_calculation_grid: { label: 'Siatka obliczeń', icon: Grid3x3, minutes: 1 },
  lumi_math_surfer: { label: 'Wyścig 3-torowy', icon: Zap, minutes: 2 },
};

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';

type PillTone = 'neutral' | 'accent' | 'success' | 'muted';

const PILL_TONES: Record<PillTone, string> = {
  neutral:
    'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]',
  accent:
    'border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/15 text-[var(--accent-text)]',
  success:
    'border-[var(--success)]/45 bg-[var(--success)]/15 text-[var(--success-text)]',
  muted:
    'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
};

function StatusPill({
  tone,
  icon,
  children,
}: {
  tone: PillTone;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums ${PILL_TONES[tone]}`}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}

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
      <StatusPill
        tone="muted"
        icon={<Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
      >
        Wczytuję
      </StatusPill>
    );
  }

  switch (status) {
    case 'completed':
      return (
        <StatusPill
          tone="success"
          icon={<Trophy className="h-3 w-3" aria-hidden="true" />}
        >
          Gotowe
        </StatusPill>
      );
    case 'in_progress':
      return (
        <StatusPill
          tone="accent"
          icon={<Flag className="h-3 w-3" aria-hidden="true" />}
        >
          {percent}%
        </StatusPill>
      );
    case 'not_started':
      return (
        <StatusPill
          tone="neutral"
          icon={
            <Play className="h-3 w-3 text-[var(--accent-text)]" aria-hidden="true" />
          }
        >
          Start
        </StatusPill>
      );
    case 'no_data':
      return <StatusPill tone="muted">{hasDetails ? 'Plan' : 'Wkrótce'}</StatusPill>;
  }
}

/**
 * Jeden krok szlaku: węzeł z numerem + łącznik do następnego kroku.
 * Łącznik rozciąga się na wysokość karty obok (flex stretch).
 */
function TrailStep({
  node,
  connector,
  connectorDone,
  children,
}: {
  node: React.ReactNode;
  connector: boolean;
  connectorDone?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="flex min-w-0 gap-3">
      <div className="flex w-11 shrink-0 flex-col items-center sm:w-12">
        {node}
        {connector && (
          <span
            aria-hidden="true"
            className={`mt-1 min-h-3 w-1 flex-1 rounded-full ${
              connectorDone ? 'bg-[var(--success)]/70' : 'bg-[var(--border-subtle)]'
            }`}
          />
        )}
      </div>
      <div className={`min-w-0 flex-1 ${connector ? 'pb-3.5' : ''}`}>{children}</div>
    </li>
  );
}

function ProgressBar({
  ratio,
  done,
  thick,
}: {
  ratio: number;
  done: boolean;
  thick?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 ${
        thick ? 'h-3.5' : 'h-3'
      }`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${
          done ? 'bg-[var(--success)]' : 'bg-[var(--accent-primary)]'
        }`}
        style={{ width: `${ratio}%` }}
      />
    </div>
  );
}

function ChapterLockGuideCard({
  id,
  lockedChapterTitle,
  guide,
  onOpenMissingLesson,
  onDismiss,
}: {
  id: string;
  lockedChapterTitle: string;
  guide: ChapterLockGuide;
  onOpenMissingLesson: (lessonId: string) => void;
  onDismiss?: () => void;
}) {
  return (
    <div
      id={id}
      role="region"
      aria-label={`Jak odblokować dział: ${lockedChapterTitle}`}
      aria-live="polite"
      className="mt-3 min-w-0 rounded-2xl border border-[var(--accent-primary)]/55 bg-[var(--bg-elevated)] p-3.5 shadow-[0_2px_0_0_var(--border-3d-edge)] sm:p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 text-[var(--accent-text)]"
          >
            <Lock className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold leading-snug text-[var(--text-primary)] text-pretty break-words sm:text-base">
              {guide.summaryText}
            </p>
            {guide.canOpenMissingLesson && guide.targetLesson ? (
              <p className="mt-0.5 text-xs font-semibold leading-snug text-[var(--text-secondary)] text-pretty break-words sm:text-sm">
                Brakująca lekcja: {guide.targetLesson.title}
              </p>
            ) : (
              <div className="mt-1.5">
                <StatusPill tone="muted">
                  {guide.unavailableLabel ?? 'W przygotowaniu'}
                </StatusPill>
              </div>
            )}
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Zamknij wskazówkę odblokowania"
            className={`inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-transparent text-[var(--text-secondary)] transition-colors touch-manipulation hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {guide.canOpenMissingLesson && guide.targetLesson && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <TactileButton
            variant="primary"
            size="sm"
            onClick={() => onOpenMissingLesson(guide.targetLesson!.id)}
            className="w-full sm:w-auto"
          >
            <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Otwórz brakującą lekcję</span>
          </TactileButton>
        </div>
      )}
    </div>
  );
}

export interface LearnPathViewProps {
  onOpenGames?: OpenGamesHandler;
  onOpenLesson?: (lessonId: string) => void;
  returnContext?: GamesReturnContext | null;
  onReturnContextRestored?: () => void;
}

export function LearnPathView({
  onOpenGames,
  onOpenLesson,
  returnContext,
  onReturnContextRestored,
}: LearnPathViewProps = {}) {
  const app = useAppState();
  return (
    <SubjectLearnPath
      key={app.state.activeSubject}
      app={app}
      onOpenGames={onOpenGames}
      onOpenLesson={onOpenLesson}
      returnContext={returnContext}
      onReturnContextRestored={onReturnContextRestored}
    />
  );
}

function SubjectLearnPath({
  app,
  onOpenGames,
  onOpenLesson,
  returnContext,
  onReturnContextRestored,
}: {
  app: ReturnType<typeof useAppState>;
  onOpenGames?: OpenGamesHandler;
  onOpenLesson?: (lessonId: string) => void;
  returnContext?: GamesReturnContext | null;
  onReturnContextRestored?: () => void;
}) {
  const {
    state,
    hasStudentAccount,
    hasPro,
    isLessonSequenceLocked,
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
  const [lockedGuideTarget, setLockedGuideTarget] = useState<{
    chapterId: string;
    source: 'switcher' | 'trail';
  } | null>(null);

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
    setLockedGuideTarget(null);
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

  const handleLockedChapterClick = (
    chapterId: string,
    source: 'switcher' | 'trail'
  ) => {
    playSound('tap');
    triggerHaptic('tap');
    setLockedGuideTarget((prev) =>
      prev && prev.chapterId === chapterId && prev.source === source
        ? null
        : { chapterId, source }
    );
  };

  const handleOpenMissingLesson = (lessonId: string) => {
    triggerHaptic('tap');
    setLockedGuideTarget(null);
    if (onOpenLesson) {
      playSound('tap');
      onOpenLesson(lessonId);
      return;
    }
    const attempt = getLessonAttempt(state, lessonId);
    if (attempt) {
      startLessonTasks(lessonId);
      return;
    }
    openLessonTheory(lessonId);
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

  const activeIndex = activeChapter
    ? chapters.findIndex((ch) => ch.chapterId === activeChapter.chapterId)
    : -1;
  const nextChapter = activeIndex >= 0 ? chapters[activeIndex + 1] : undefined;

  const chapterLessonsByIndex = chapters.map((chapter) =>
    contentRegistry.getLessonsForChapter(state.activeSubject, chapter.chapterId)
  );
  const chapterLessonIds = chapterLessonsByIndex.map((lessons) =>
    lessons.map((lesson) => lesson.id)
  );
  const lockGuideChapters: LockGuideChapter[] = chapters.map(
    (chapter, chapterIndex) => ({
      chapterId: chapter.chapterId,
      chapterNumber: chapter.chapterNumber,
      title: chapter.title,
      lessons: chapterLessonsByIndex[chapterIndex].map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
      })),
    })
  );
  const chapterRows = chapters.map((chapter, chapterIndex) => {
    const lessonIds = chapterLessonIds[chapterIndex];
    const lockReason = getChapterLockReason({
      chapterIndex,
      chapterLessonIds,
      completedLessonIds: state.completedLessonIds,
      hasPro,
    });
    return {
      chapter,
      // Dział z lekcją rozpoczętą przed blokadą da się otworzyć, by ją dokończyć.
      locked: lockReason !== null && lessonIds.every(isLessonSequenceLocked),
      progress: computeChapterProgress(lessonIds, state.completedLessonIds),
    };
  });
  const getLockGuideForIndex = (chapterIndex: number): ChapterLockGuide | null =>
    resolveChapterLockGuide({
      lockedChapterIndex: chapterIndex,
      chapters: lockGuideChapters,
      completedLessonIds: state.completedLessonIds,
      isLessonOpen: (lessonId) => !isLessonSequenceLocked(lessonId),
    });
  const switcherLockedIndex =
    lockedGuideTarget?.source === 'switcher'
      ? chapterRows.findIndex(
          (row) =>
            row.chapter.chapterId === lockedGuideTarget.chapterId && row.locked
        )
      : -1;
  const switcherLockedRow =
    switcherLockedIndex >= 0 ? chapterRows[switcherLockedIndex] : null;
  const switcherLockGuide =
    switcherLockedIndex >= 0 ? getLockGuideForIndex(switcherLockedIndex) : null;
  const activeLockedGuide =
    activeIndex >= 0 && chapterRows[activeIndex]?.locked
      ? getLockGuideForIndex(activeIndex)
      : null;
  const hasLockedChapter = chapterRows.some((row) => row.locked);
  const doneChaptersCount = chapterRows.filter(
    (row) => row.progress.status === 'completed'
  ).length;

  const deckChapters = chapterRows.map(({ chapter, locked }) => ({
    chapterId: chapter.chapterId,
    chapterNumber: chapter.chapterNumber,
    title: chapter.title,
    locked,
  }));
  const practiceChapterFromDeck = (chapterId: string) => {
    handleSelectChapter(chapterId, 'lessons');
    // Widok przewija się na górę, więc fokus klawiatury idzie za nim.
    document
      .getElementById('learn-mode-tab-lessons')
      ?.focus({ preventScroll: true });
  };

  const modeTabClass = (active: boolean) =>
    `min-h-[44px] rounded-xl px-3 flex items-center justify-center gap-2 text-sm font-extrabold font-display transition-all cursor-pointer touch-manipulation ${FOCUS_RING} ${
      active
        ? 'border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
        : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      {/* Nagłówek działu */}
      <header className="min-w-0 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_2px_0_0_var(--border-3d-edge),0_8px_18px_-12px_rgba(0,0,0,0.3)] sm:p-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <SubjectBadgeSvg
            subject={state.activeSubject}
            size={52}
            className="h-12 w-12 shrink-0 sm:h-14 sm:w-14"
          />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <p className="text-xs font-extrabold text-[var(--accent-text)] tabular-nums">
                {SUBJECT_NAMES[state.activeSubject]} / dział{' '}
                {activeChapter?.chapterNumber ?? 1} z {chapters.length}
              </p>
              {chapterRows[activeIndex]?.locked ? (
                <StatusPill
                  tone="muted"
                  icon={<Lock className="h-3 w-3" aria-hidden="true" />}
                >
                  Zablokowany
                </StatusPill>
              ) : (
                <QuestProgressPill
                  status={activeProgress.status}
                  percent={activeProgress.percent}
                  loading={loading}
                  hasDetails={!isMath && Boolean(activeChapter && CHAPTER_DETAILS[activeChapter.chapterId])}
                />
              )}
            </div>

            <h1 className="mt-0.5 font-display text-lg font-extrabold leading-tight tracking-tight text-[var(--text-primary)] text-pretty break-words sm:text-2xl lg:text-3xl">
              {activeChapter?.title ?? 'Ścieżka nauki'}
            </h1>
          </div>
        </div>

        {/* Pasek postępu działu */}
        <div className="mt-3.5 flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="Ukończone lekcje działu"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, activeProgress.totalCount)}
            aria-valuenow={activeProgress.completedCount}
            className="min-w-0 flex-1"
          >
            <ProgressBar
              ratio={progressRatio}
              done={activeProgress.status === 'completed'}
              thick
            />
          </div>
          <span className="shrink-0 font-display text-sm font-extrabold tabular-nums text-[var(--text-primary)]">
            {activeProgress.totalCount > 0
              ? `${activeProgress.completedCount}/${activeProgress.totalCount}`
              : loading
              ? '...'
              : '0/0'}
          </span>
        </div>

        {isMath && (
          <div className="mt-3 sm:hidden">
            <TactileButton
              variant="secondary"
              size="sm"
              onClick={() => setFormulasOpen(true)}
            >
              <BookOpen size={16} aria-hidden="true" />
              Wzory E8
            </TactileButton>
          </div>
        )}

        {/* Przełącznik działów */}
        {chapters.length > 1 && (
          <div
            role="navigation"
            aria-label="Wybór działu"
            className="no-scrollbar -mx-1 mt-3.5 flex max-w-full gap-2 overflow-x-auto px-1 pb-1.5 sm:flex-wrap sm:overflow-visible"
          >
            {chapterRows.map(({ chapter: ch, progress: chProgress, locked }) => {
              const isActive = ch.chapterId === activeChapter?.chapterId;
              const isDone = chProgress.status === 'completed';
              const isSwitcherGuideOpen =
                locked &&
                switcherLockedRow?.chapter.chapterId === ch.chapterId;

              return (
                <button
                  key={ch.chapterId}
                  type="button"
                  onClick={() =>
                    locked
                      ? handleLockedChapterClick(ch.chapterId, 'switcher')
                      : handleSelectChapter(ch.chapterId)
                  }
                  aria-describedby={locked ? 'learn-chapter-lock' : undefined}
                  aria-current={!locked && isActive ? 'true' : undefined}
                  aria-expanded={locked ? isSwitcherGuideOpen : undefined}
                  aria-controls={
                    locked && isSwitcherGuideOpen
                      ? 'learn-switcher-lock-guide'
                      : undefined
                  }
                  className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-extrabold font-display transition-all touch-manipulation active:translate-y-[1px] ${FOCUS_RING} ${
                    locked
                      ? isSwitcherGuideOpen
                        ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
                        : isActive
                        ? 'border-[var(--accent-primary)]/70 bg-[var(--bg-canvas)] text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]/60'
                      : isActive
                      ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                      : isDone
                      ? 'border-[var(--success)]/55 bg-[var(--bg-elevated)] text-[var(--success-text)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--success)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]'
                  }`}
                >
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-black tabular-nums ${
                      locked
                        ? isSwitcherGuideOpen
                          ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-text)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        : isActive
                        ? 'bg-[var(--on-accent)]/15 text-[var(--on-accent)]'
                        : isDone
                        ? 'bg-[var(--success)] text-[var(--on-success)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {locked ? (
                      <Lock className="h-3 w-3" aria-hidden="true" />
                    ) : isDone ? (
                      <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                    ) : (
                      ch.chapterNumber
                    )}
                  </span>
                  <span className="max-w-[130px] truncate sm:max-w-[180px]">
                    {ch.title}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {switcherLockedRow && switcherLockGuide && (
          <ChapterLockGuideCard
            id="learn-switcher-lock-guide"
            lockedChapterTitle={switcherLockedRow.chapter.title}
            guide={switcherLockGuide}
            onOpenMissingLesson={handleOpenMissingLesson}
            onDismiss={() => setLockedGuideTarget(null)}
          />
        )}

        {hasLockedChapter && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p
              id="learn-chapter-lock"
              className="flex min-w-0 items-center gap-2 text-xs font-bold text-[var(--text-secondary)] sm:text-sm"
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              {CHAPTER_LOCK_MESSAGE}
            </p>
            <Link
              href="/pro"
              onClick={() => playSound('tap')}
              className={`inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/15 px-3 py-1.5 text-xs font-extrabold font-display text-[var(--accent-text)] transition-colors touch-manipulation hover:border-[var(--accent-primary)] ${FOCUS_RING}`}
            >
              <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
              Odblokuj wszystkie działy w Pass E8 Pro
            </Link>
          </div>
        )}

        {/* Przełącznik Lekcje / Gry */}
        <div
          role="tablist"
          aria-label={`Widok działu: ${SUBJECT_NAMES[state.activeSubject]}`}
          className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5"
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
            className={modeTabClass(viewMode === 'lessons')}
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Lekcje</span>
            {activeProgress.totalCount > 0 && (
              <span className="tabular-nums opacity-80">{activeProgress.totalCount}</span>
            )}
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
            className={modeTabClass(viewMode === 'games')}
          >
            <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Gry</span>
            <span className="tabular-nums opacity-80">{activeChapterGames.length}</span>
          </button>
        </div>
      </header>

      {error && chapterLessons.length === 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--danger)]/50 bg-[var(--bg-surface)] p-4 text-sm font-semibold text-[var(--danger-text)] shadow-[0_2px_0_0_var(--border-3d-edge)]"
        >
          Nie udało się pobrać zadań ({error}). Sprawdź połączenie i odśwież.
        </div>
      )}

      {/* Szlak misji (Lekcje) */}
      {viewMode === 'lessons' && (
        <div
          id="learn-panel-lessons"
          role="tabpanel"
          aria-labelledby="learn-mode-tab-lessons"
          className="min-w-0"
        >
          {activeChapter && activeLockedGuide && (
            <div className="mb-4">
              <ChapterLockGuideCard
                id="learn-active-chapter-lock-guide"
                lockedChapterTitle={activeChapter.title}
                guide={activeLockedGuide}
                onOpenMissingLesson={handleOpenMissingLesson}
              />
            </div>
          )}
          {loading && chapterLessons.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm font-semibold text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge)]">
              <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--accent-text)]" aria-hidden="true" />
              <span>Wczytuję misje</span>
            </div>
          ) : chapterLessons.length === 0 ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm font-semibold text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge)]"
            >
              <span>Brak lekcji w tym dziale.</span>
              {activeChapterGames.length > 0 && (
                <TactileButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    playSound('tabSwitch');
                    setViewMode('games');
                  }}
                >
                  <Gamepad2 size={16} aria-hidden="true" />
                  Gry
                </TactileButton>
              )}
            </div>
          ) : (
            <ol
              aria-label={`Misje: ${SUBJECT_NAMES[state.activeSubject]}`}
              className="min-w-0"
            >
              {chapterLessons.map((lesson, lessonIndex) => {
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
                const lockedBySequence = isLessonSequenceLocked(lesson.id);
                const lockedByGuest =
                  !lockedBySequence && !isLessonFreeToOpen(lesson.id) && !hasStudentAccount;
                const locked = lockedBySequence || lockedByGuest;
                const current =
                  !done && !locked && lesson.id === recommendedId;

                const answered = attempt ? Object.keys(attempt.answers).length : 0;
                const taskTotal = attempt ? attempt.taskIds.length : lesson.tasks.length;
                const resumeTasks = Boolean(attempt);
                const resumeTheory = !attempt && theoryIndex >= 0;
                const ctaLabel = resumeTasks || resumeTheory
                  ? 'Kontynuuj'
                  : done
                  ? 'Powtórz'
                  : 'Zacznij lekcję';
                const emphasised = current || resumeTasks;

                const cardFrameClass = locked
                  ? 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 shadow-[0_2px_0_0_var(--border-3d-edge)]'
                  : done
                  ? 'border-[var(--success)]/65 bg-[var(--bg-surface)] shadow-[0_2px_0_0_var(--border-3d-edge)]'
                  : current
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-[0_2px_0_0_var(--accent-primary-edge),0_8px_18px_-12px_rgba(0,0,0,0.3)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_2px_0_0_var(--border-3d-edge)]';

                const medallionClass = locked
                  ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  : done
                  ? 'border-[var(--success-edge)] bg-[var(--success)] text-[var(--on-success)] shadow-[0_2px_0_0_var(--success-edge)]'
                  : current
                  ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge)]';

                return (
                  <TrailStep
                    key={lesson.id}
                    connector
                    connectorDone={done}
                    node={
                      <div
                        aria-hidden="true"
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border font-display text-base font-black tabular-nums sm:h-12 sm:w-12 sm:text-lg ${medallionClass}`}
                      >
                        {locked ? (
                          <Lock className="h-5 w-5" />
                        ) : done ? (
                          <Check className="h-6 w-6 stroke-[3]" />
                        ) : (
                          lesson.nodeNumber ?? lessonIndex + 1
                        )}
                      </div>
                    }
                  >
                    <article
                      data-state={
                        locked
                          ? 'locked'
                          : done
                          ? 'done'
                          : current
                          ? 'current'
                          : 'ready'
                      }
                      className={`min-w-0 rounded-2xl border p-3.5 transition-colors touch-manipulation sm:p-4 ${cardFrameClass}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <span className="text-xs font-extrabold text-[var(--text-secondary)] tabular-nums">
                          Misja {lesson.nodeNumber ?? lessonIndex + 1}
                        </span>

                        {locked ? (
                          <StatusPill
                            tone="muted"
                            icon={<Lock className="h-3 w-3" aria-hidden="true" />}
                          >
                            {lockedBySequence ? 'Zablokowana' : 'Konto'}
                          </StatusPill>
                        ) : done ? (
                          <StatusPill
                            tone="success"
                            icon={<Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />}
                          >
                            Gotowe
                          </StatusPill>
                        ) : current ? (
                          <StatusPill
                            tone="accent"
                            icon={<Flag className="h-3 w-3" aria-hidden="true" />}
                          >
                            {attempt ? `${answered}/${taskTotal}` : 'Następny krok'}
                          </StatusPill>
                        ) : taskTotal > 0 ? (
                          <StatusPill tone="muted">{`${answered}/${taskTotal}`}</StatusPill>
                        ) : null}
                      </div>

                      <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--text-primary)] text-pretty break-words sm:text-lg">
                        {lesson.title}
                      </h2>
                      {lesson.subtitle && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)] sm:text-sm">
                          {lesson.subtitle}
                        </p>
                      )}

                      {lockedBySequence ? null : lockedByGuest ? (
                        <div className="mt-3">
                          <TactileButton
                            variant="info"
                            size="sm"
                            onClick={() => openLessonTheory(lesson.id)}
                            className="w-full sm:w-auto"
                          >
                            <Lock size={15} aria-hidden="true" /> Odblokuj
                          </TactileButton>
                        </div>
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <TactileButton
                            variant={emphasised ? 'primary' : 'secondary'}
                            size={emphasised ? 'md' : 'sm'}
                            onClick={() =>
                              resumeTasks
                                ? startLessonTasks(lesson.id)
                                : openLessonTheory(lesson.id, done)
                            }
                            className={emphasised ? 'w-full sm:w-auto' : 'flex-1 sm:flex-none'}
                          >
                            {done && !resumeTasks && !resumeTheory ? (
                              <RotateCcw size={16} aria-hidden="true" />
                            ) : (
                              <Play size={16} aria-hidden="true" />
                            )}
                            {ctaLabel}
                          </TactileButton>

                          {attempt ? (
                            <TactileButton
                              variant="secondary"
                              size="sm"
                              onClick={() => openLessonTheory(lesson.id, done)}
                              className="flex-1 sm:flex-none"
                            >
                              <BookOpen size={16} aria-hidden="true" /> Teoria
                            </TactileButton>
                          ) : (
                            <TactileButton
                              variant="secondary"
                              size="sm"
                              onClick={() => startLessonTasks(lesson.id)}
                              className="flex-1 sm:flex-none"
                            >
                              <Check size={16} aria-hidden="true" /> Zadania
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
                              className="flex-1 sm:flex-none"
                            >
                              <Play size={16} aria-hidden="true" /> 7 typów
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
                              className="flex-1 sm:flex-none"
                            >
                              <RotateCcw size={16} aria-hidden="true" /> Błędy {reviewIds.length}
                            </TactileButton>
                          )}
                        </div>
                      )}
                    </article>
                  </TrailStep>
                );
              })}

              {/* Meta działu */}
              <TrailStep
                connector={false}
                node={
                  <div
                    aria-hidden="true"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border sm:h-12 sm:w-12 ${
                      activeProgress.status === 'completed'
                        ? 'border-[var(--success-edge)] bg-[var(--success)] text-[var(--on-success)] shadow-[0_2px_0_0_var(--success-edge)]'
                        : 'border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Trophy className="h-5 w-5" />
                  </div>
                }
              >
                <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 sm:min-h-12">
                  <span
                    className={`font-display text-sm font-extrabold ${
                      activeProgress.status === 'completed'
                        ? 'text-[var(--success-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {activeProgress.status === 'completed' ? 'Dział zaliczony' : 'Meta działu'}
                  </span>
                  {activeProgress.status === 'completed' && nextChapter && (
                    <TactileButton
                      variant="primary"
                      size="sm"
                      onClick={() => handleSelectChapter(nextChapter.chapterId)}
                    >
                      Następny dział
                    </TactileButton>
                  )}
                </div>
              </TrailStep>
            </ol>
          )}
        </div>
      )}

      {/* Gry */}
      {viewMode === 'games' && activeChapter && (
        <section
          id="learn-panel-games"
          role="tabpanel"
          aria-labelledby="learn-mode-tab-games"
          className="min-w-0 space-y-4"
        >
          {activeChapterGames.length > 0 ? (
            <>
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-[0_2px_0_0_var(--border-3d-edge)] sm:p-4">
                <h2 className="min-w-0 font-display text-base font-extrabold text-[var(--text-primary)] sm:text-lg">
                  Gry z działu
                </h2>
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
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Szybka gra</span>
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
                        className={`group flex h-full min-h-[44px] w-full cursor-pointer touch-manipulation flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left shadow-[0_2px_0_0_var(--border-3d-edge)] transition-all hover:border-[var(--accent-primary)] hover:-translate-y-0.5 active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] ${FOCUS_RING}`}
                      >
                        <div className="mb-2.5 h-22 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                          <GameArtwork variant={artworkVariant} subject={artworkSubject} />
                        </div>

                        <span className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]">
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            <Icon
                              aria-hidden="true"
                              className="h-4 w-4 shrink-0 text-[var(--accent-text)]"
                            />
                            <span className="truncate">{meta.label}</span>
                          </span>
                          <span className="shrink-0 tabular-nums">~{meta.minutes} min</span>
                        </span>

                        <span className="mt-1 flex items-start justify-between gap-2">
                          <span className="font-display text-base font-extrabold leading-snug text-[var(--text-primary)]">
                            {game.name}
                          </span>
                          {record && record.playsCount > 0 && (
                            <StatusPill
                              tone="accent"
                              icon={<Trophy className="h-3 w-3" aria-hidden="true" />}
                            >
                              {record.bestScore}%
                            </StatusPill>
                          )}
                        </span>
                        <span className="mt-0.5 line-clamp-2 flex-1 text-sm leading-snug text-[var(--text-secondary)]">
                          {game.shortDescription}
                        </span>

                        <span className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-3 text-xs font-extrabold font-display text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)] transition-all group-active:translate-y-[1px] group-active:shadow-[0_1px_0_0_var(--accent-primary-edge)]">
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Zagraj</span>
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
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm font-semibold text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge)]"
            >
              <span>Brak gier w tym dziale.</span>
              <TactileButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  playSound('tabSwitch');
                  setViewMode('lessons');
                }}
              >
                <BookOpen size={16} aria-hidden="true" />
                Lekcje
              </TactileButton>
            </div>
          )}
        </section>
      )}

      {state.activeSubject === 'polish' && (
        <PolishReadingsDeck
          chapters={deckChapters}
          onPracticeChapter={practiceChapterFromDeck}
          onToggleSound={() => playSound('tap')}
        />
      )}

      {state.activeSubject === 'english' && (
        <EnglishTensesDeck
          chapters={deckChapters}
          onPracticeChapter={practiceChapterFromDeck}
          onToggleSound={() => playSound('tap')}
        />
      )}

      {/* Szlak E8: wszystkie działy */}
      <section
        id="learn-all-chapters"
        aria-labelledby="all-chapters"
        className="min-w-0 scroll-mt-4"
      >
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2
            id="all-chapters"
            className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]"
          >
            Szlak E8
          </h2>
          <span className="text-xs font-extrabold tabular-nums text-[var(--text-secondary)]">
            {doneChaptersCount}/{chapters.length}
          </span>
        </div>

        <ol className="min-w-0">
          {chapterRows.map(({ chapter, progress: chProgress, locked }, chapterIndex) => {
            const isSelected = chapter.chapterId === activeChapter?.chapterId;
            const isDone = chProgress.status === 'completed';
            const details = !isMath ? CHAPTER_DETAILS[chapter.chapterId] : undefined;
            const chGames = getGamesForChapter(chapter.chapterId, subjectGamesCatalog);
            const chapterQuickTriggerId = `learn-chapter-quick:${chapter.chapterId}`;
            const chRatio =
              chProgress.totalCount > 0
                ? Math.min(100, Math.round((chProgress.completedCount / chProgress.totalCount) * 100))
                : 0;
            const isTrailGuideOpen =
              locked &&
              lockedGuideTarget?.source === 'trail' &&
              lockedGuideTarget.chapterId === chapter.chapterId;
            const trailGuideId = `learn-trail-lock-guide-${chapter.chapterId}`;
            const trailLockGuide = isTrailGuideOpen
              ? getLockGuideForIndex(chapterIndex)
              : null;

            return (
              <TrailStep
                key={chapter.chapterId}
                connector={chapterIndex < chapterRows.length - 1}
                connectorDone={isDone}
                node={
                  <div
                    aria-hidden="true"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border font-display text-base font-black tabular-nums ${
                      isDone
                        ? 'border-[var(--success-edge)] bg-[var(--success)] text-[var(--on-success)] shadow-[0_2px_0_0_var(--success-edge)]'
                        : locked
                        ? isTrailGuideOpen
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        : isSelected
                        ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge)]'
                    }`}
                  >
                    {isDone ? (
                      <Check className="h-5 w-5 stroke-[3]" />
                    ) : locked ? (
                      <Lock className="h-5 w-5" />
                    ) : (
                      chapter.chapterNumber
                    )}
                  </div>
                }
              >
                <article
                  className={`min-w-0 rounded-2xl border p-3.5 transition-colors touch-manipulation ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-[0_2px_0_0_var(--accent-primary-edge),0_8px_18px_-12px_rgba(0,0,0,0.3)]'
                      : locked
                      ? isTrailGuideOpen
                        ? 'border-[var(--accent-primary)]/75 bg-[var(--bg-elevated)] shadow-[0_2px_0_0_var(--border-3d-edge)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 shadow-[0_2px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]/60'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_2px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      locked
                        ? handleLockedChapterClick(chapter.chapterId, 'trail')
                        : handleSelectChapter(chapter.chapterId)
                    }
                    aria-describedby={locked ? 'learn-chapter-lock' : undefined}
                    aria-pressed={!locked ? isSelected : undefined}
                    aria-expanded={locked ? isTrailGuideOpen : undefined}
                    aria-controls={
                      locked && isTrailGuideOpen ? trailGuideId : undefined
                    }
                    className={`block min-h-[44px] w-full min-w-0 cursor-pointer touch-manipulation rounded-xl text-left ${FOCUS_RING}`}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="min-w-0 font-display text-base font-extrabold leading-snug text-[var(--text-primary)] text-pretty break-words">
                        {chapter.title}
                      </span>
                      {locked ? (
                        <StatusPill
                          tone="muted"
                          icon={<Lock className="h-3 w-3" aria-hidden="true" />}
                        >
                          Zablokowany
                        </StatusPill>
                      ) : (
                        <QuestProgressPill
                          status={chProgress.status}
                          percent={chProgress.percent}
                          loading={loading}
                          hasDetails={Boolean(details)}
                        />
                      )}
                    </span>
                    {chProgress.totalCount > 0 && (
                      <span className="mt-2 flex items-center gap-2.5">
                        <span className="min-w-0 flex-1">
                          <ProgressBar ratio={chRatio} done={isDone} />
                        </span>
                        <span className="shrink-0 text-xs font-extrabold tabular-nums text-[var(--text-secondary)]">
                          {chProgress.completedCount}/{chProgress.totalCount}
                        </span>
                      </span>
                    )}
                  </button>

                  {isTrailGuideOpen && trailLockGuide && (
                    <ChapterLockGuideCard
                      id={trailGuideId}
                      lockedChapterTitle={chapter.title}
                      guide={trailLockGuide}
                      onOpenMissingLesson={handleOpenMissingLesson}
                      onDismiss={() => setLockedGuideTarget(null)}
                    />
                  )}

                  {details && (
                    <details className="group/details mt-1.5">
                      <summary
                        className={`flex min-h-[44px] cursor-pointer list-none items-center rounded-xl text-xs font-extrabold text-[var(--accent-text)] touch-manipulation [&::-webkit-details-marker]:hidden ${FOCUS_RING}`}
                      >
                        <span className="group-open/details:hidden">O dziale</span>
                        <span className="hidden group-open/details:inline">Zwiń</span>
                      </summary>
                      <div className="space-y-2.5 pb-1">
                        <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                          {details.about}
                        </p>
                        <ul className="list-disc space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                          {details.topics.map((topic) => (
                            <li key={topic}>{topic}</li>
                          ))}
                        </ul>
                        <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          <span className="font-extrabold text-[var(--accent-text)]">
                            Na egzaminie:{' '}
                          </span>
                          {details.onExam}
                        </p>
                      </div>
                    </details>
                  )}

                  {chGames.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <TactileButton
                        variant="primary"
                        size="sm"
                        data-games-return-id={chapterQuickTriggerId}
                        onClick={() =>
                          launchChapterQuickGame(
                            chapter.chapterId,
                            chapterQuickTriggerId,
                            viewMode
                          )
                        }
                        className="flex-1 sm:flex-none"
                      >
                        <Play size={16} aria-hidden="true" /> Szybka gra
                      </TactileButton>
                      <TactileButton
                        variant="secondary"
                        size="sm"
                        onClick={() => handleSelectChapter(chapter.chapterId, 'games')}
                        className="flex-1 sm:flex-none"
                      >
                        <Gamepad2 size={16} aria-hidden="true" /> Gry {chGames.length}
                      </TactileButton>
                    </div>
                  )}
                </article>
              </TrailStep>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
