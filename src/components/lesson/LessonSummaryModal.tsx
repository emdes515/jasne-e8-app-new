'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Coins,
  Compass,
  Crown,
  Flame,
  Gamepad2,
  RotateCcw,
  Sprout,
  Swords,
  Target,
  Zap,
} from 'lucide-react';
import { type SessionCompletionSummary, useAppState } from '../../context/AppStateContext';
import { contentRegistry, SUBJECT_CHAPTERS } from '../../services/content/contentRegistry';
import { getRankForXp } from '../../lib/gamification';
import { requiresGuardianConsent } from '../../lib/legalAgeGate';
import { STAGGER_CONTAINER_VARIANTS, STAGGER_ITEM_VARIANTS } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import type { LumiMood } from '../../types/domain';
import {
  getGamesCatalogForSubject,
  getGamesForChapter,
  type OpenGamesHandler,
} from '../layout/gameNavigation';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';

interface LessonSummaryModalProps {
  summary: SessionCompletionSummary;
  onOpenGames?: OpenGamesHandler;
}

const RANK_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Sprout,
  Compass,
  Swords,
  Crown,
  Flame,
};

function dayLabel(count: number): string {
  return count === 1 ? 'dzień' : 'dni';
}

function SummaryMetricTile({
  icon,
  iconClassName,
  value,
  label,
}: {
  icon: React.ReactNode;
  iconClassName: string;
  value: React.ReactNode;
  label: string;
}) {
  return (
    <div className="rounded-2xl border-2 border-b-4 border-[var(--border-subtle)] border-b-[var(--border-3d-edge)] bg-[var(--bg-elevated)] px-2.5 py-3 text-center">
      <div className={`mb-1 flex justify-center ${iconClassName}`}>{icon}</div>
      <div className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)] leading-tight tabular-nums">
        {value}
      </div>
      <div className="mt-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">{label}</div>
    </div>
  );
}

function AnimatedSummaryNumber({
  value,
  durationMs = 600,
  prefix = '',
  suffix = '',
}: {
  value: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
}) {
  const prefersReduced = useHydrationSafeReducedMotion();
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (prefersReduced || durationMs <= 0 || value <= 0) return;

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(progress >= 1 ? value : Math.round(value * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, prefersReduced]);

  const shownValue = prefersReduced || value <= 0 ? value : displayValue;

  return (
    <span className="tabular-nums">
      {prefix}
      {shownValue}
      {suffix}
    </span>
  );
}

export function LessonSummaryModal({ summary, onOpenGames }: LessonSummaryModalProps) {
  const {
    state,
    hasStudentAccount,
    clearSessionSummary,
    setActiveTab,
    openLessonTheory,
    startPracticeSession,
    playSound,
  } = useAppState();
  const prefersReduced = useHydrationSafeReducedMotion();

  const rank = getRankForXp(state.xp);
  const RankIcon = RANK_ICON_MAP[rank.currentRank.iconName] ?? Crown;

  const isLesson = summary.source === 'lesson';
  const isRescue = summary.source === 'rescue';
  const subjectLessons = contentRegistry.getLessonsForSubject(state.activeSubject);
  const lessonIndex = subjectLessons.findIndex((lesson) => lesson.id === summary.contentId);
  const nextLesson = isLesson && lessonIndex >= 0 ? subjectLessons[lessonIndex + 1] : undefined;

  const hasReview = isLesson && summary.reviewTaskIds.length > 0;
  const assessedCount = summary.totalCount - summary.ungradedCount;
  const reviewTopics = [
    ...new Set(summary.reviewTaskIds.map((id) => contentRegistry.getTaskById(id)?.topicTag).filter(Boolean)),
  ];

  // Rozwiązanie działu i polecanej gry pod deep-link „Zagraj w grę z tego działu”
  const completedLessonId = isLesson ? summary.contentId : summary.reviewLessonId;
  const completedLesson = completedLessonId ? contentRegistry.getLessonById(completedLessonId) : undefined;
  const lessonSubject = completedLesson?.subjectId ?? state.activeSubject;
  const chapterMeta = completedLesson
    ? SUBJECT_CHAPTERS[lessonSubject]?.find((ch) => ch.chapterNumber === completedLesson.chapterNumber)
    : undefined;
  const fallbackTaskChapterId = summary.reviewTaskIds[0]
    ? contentRegistry.getTaskById(summary.reviewTaskIds[0])?.chapterId
    : undefined;
  const resolvedChapterId =
    completedLesson?.tasks[0]?.chapterId ?? chapterMeta?.chapterId ?? fallbackTaskChapterId;
  const subjectGames = getGamesCatalogForSubject(lessonSubject);
  const chapterGames = resolvedChapterId
    ? getGamesForChapter(resolvedChapterId, subjectGames)
    : subjectGames;
  const featuredChapterGame = chapterGames[0] ?? subjectGames[0];

  const todayDone = state.lastCompletedPlayerDay === state.currentPlayerDay;

  const lumiMood: LumiMood =
    !hasReview && (summary.accuracyPercent >= 80 || assessedCount === 0)
      ? 'celebrate'
      : hasReview && summary.accuracyPercent < 60
        ? 'supportive'
        : 'happy';

  function leaveSummary(targetTab?: 'start' | 'learn' | 'vault') {
    clearSessionSummary();
    setActiveTab(targetTab ?? (isLesson ? 'start' : summary.reviewLessonId ? 'learn' : 'vault'));
  }

  function playChapterGame() {
    playSound('tap');
    clearSessionSummary();
    if (onOpenGames) {
      onOpenGames(
        featuredChapterGame
          ? {
              mode: 'game',
              gameId: featuredChapterGame.id,
              chapterId: resolvedChapterId,
              sourceTab: isLesson ? 'learn' : 'vault',
            }
          : {
              mode: 'quickRound',
              chapterId: resolvedChapterId,
              sourceTab: isLesson ? 'learn' : 'vault',
            },
        resolvedChapterId ? { chapterId: resolvedChapterId } : undefined
      );
      return;
    }
    setActiveTab('games');
  }

  const chapterContextLine = featuredChapterGame
    ? chapterMeta
      ? `${featuredChapterGame.name} · Dział ${chapterMeta.chapterNumber} · Bez utraty serc`
      : `${featuredChapterGame.name} · Szybka runda z tego działu`
    : 'Szybka runda treningowa bez utraty serc';

  return (
    <motion.section
      variants={STAGGER_CONTAINER_VARIANTS}
      initial={prefersReduced ? false : 'hidden'}
      animate="visible"
      aria-labelledby="lesson-summary-title"
      className="w-full min-w-0 space-y-4 sm:space-y-5"
    >
      {/* 1. Tactile 3D Hero Celebration */}
      <motion.div
        variants={STAGGER_ITEM_VARIANTS}
        className="rounded-2xl sm:rounded-3xl border-2 border-b-[5px] border-[var(--border-subtle)] border-b-[var(--border-3d-edge)] bg-[var(--bg-surface)] p-4 sm:p-7 space-y-5"
      >
        <header className="flex flex-col-reverse items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="min-w-0 flex-1 space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/14 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-text)]">
              {isLesson ? 'Lekcja ukończona' : isRescue ? 'Misja ratunkowa ukończona' : 'Powtórka ukończona'}
            </span>
            <h1
              id="lesson-summary-title"
              className="text-balance font-display text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl"
            >
              {summary.title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {assessedCount > 0
                ? `${summary.correctCount} z ${assessedCount} ocenionych zadań w pełni poprawnie`
                : 'Rozwiązania porównane samodzielnie z kluczem CKE.'}
            </p>
            {summary.ungradedCount > 0 && assessedCount > 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                Samodzielnie porównane zadania ({summary.ungradedCount}) są poza wynikiem punktowym.
              </p>
            )}
          </div>

          <div
            aria-hidden="true"
            className="shrink-0 rounded-2xl border-2 border-b-4 border-[var(--border-subtle)] border-b-[var(--border-3d-edge)] bg-[var(--bg-elevated)] px-3.5 py-2.5 sm:p-3"
          >
            <LumiMascot mood={lumiMood} loadout={state.loadout} size="md" />
          </div>
        </header>

        {/* Animated Metrics Strip (XP, Monety, Skuteczność, Seria) */}
        <div
          aria-labelledby="lesson-diagnosis"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3"
        >
          <h2 id="lesson-diagnosis" className="sr-only">
            Podsumowanie wyników sesji
          </h2>

          <SummaryMetricTile
            icon={<Zap className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
            iconClassName="text-[var(--accent-text)]"
            value={<AnimatedSummaryNumber value={summary.xpEarned} prefix="+" suffix=" XP" durationMs={650} />}
            label="Zdobyte XP"
          />

          <SummaryMetricTile
            icon={<Coins className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
            iconClassName="text-[var(--accent-text)]"
            value={<AnimatedSummaryNumber value={summary.coinsEarned} prefix="+" durationMs={650} />}
            label="Monety"
          />

          <SummaryMetricTile
            icon={<Target className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
            iconClassName={
              assessedCount > 0 && summary.accuracyPercent >= 70
                ? 'text-[var(--success-text)]'
                : 'text-[var(--accent-text)]'
            }
            value={
              assessedCount > 0 ? (
                <AnimatedSummaryNumber value={summary.accuracyPercent} suffix="%" durationMs={650} />
              ) : (
                '—'
              )
            }
            label="Skuteczność"
          />

          <SummaryMetricTile
            icon={<Flame className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
            iconClassName="text-[var(--combo-fire)]"
            value={`${state.streakDays} ${dayLabel(state.streakDays)}`}
            label="Seria nauki"
          />
        </div>

        {/* Streak & Rank Progress */}
        <section
          aria-labelledby="lesson-rewards"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/75 p-3.5 sm:p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 min-w-0">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/16 text-[var(--accent-text)]">
                <RankIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 id="lesson-rewards" className="text-xs sm:text-sm font-extrabold font-display text-[var(--text-primary)] truncate">
                Ranga: {rank.currentRank.name}
              </h2>
            </div>
            <span className="text-xs font-bold tabular-nums text-[var(--text-secondary)]">
              {state.xp} XP
              {rank.nextRank
                ? ` · ${rank.xpToNext} XP do ${rank.nextRank.name}`
                : ' · Najwyższa ranga'}
            </span>
          </div>

          <progress
            className="study-progress"
            aria-label="Postęp rangi E8"
            max={100}
            value={rank.progressPercent}
          />

          <div className="space-y-1 text-xs text-[var(--text-secondary)]">
            {todayDone && state.streakDays > 0 && (
              <p className="font-semibold text-[var(--text-primary)]">
                Dzisiejszy dzień serii zaliczony ({state.streakDays} {dayLabel(state.streakDays)} z rzędu).
              </p>
            )}
            {summary.streakMilestoneCoins > 0 && (
              <p className="font-bold text-[var(--accent-text)]">
                Bonus za serię: +{summary.streakMilestoneCoins} monet.
              </p>
            )}
            {isRescue && summary.rescueHeartEarned && (
              <p className="font-bold text-[var(--success-text)]">Odzyskano serce.</p>
            )}
            {!isLesson && summary.masteredMistakesCount > 0 && (
              <p className="font-semibold text-[var(--success-text)]">
                Opanowane zadania z powtórki: {summary.masteredMistakesCount}.
              </p>
            )}
            {isLesson && summary.isRepeatToday && (
              <p>
                Przy powtórce tej samej lekcji dziś zdobywasz 30% XP. Monety są przyznawane raz dziennie.
              </p>
            )}
            {!isLesson && <p>W trybie powtórkowym zdobywasz 50% bazowego XP zadań.</p>}
          </div>
        </section>

        {/* Mistake Review Callout when errors occurred */}
        {hasReview && (
          <div className="rounded-2xl border-2 border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/8 p-3.5 sm:p-4 space-y-3">
            <div>
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[var(--text-primary)]">
                Zadania do poprawy · {summary.reviewTaskIds.length}
              </h3>
              {reviewTopics.length > 0 && (
                <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
                  {reviewTopics.slice(0, 3).join(' · ')}
                  {reviewTopics.length > 3 && ` · +${reviewTopics.length - 3}`}
                </p>
              )}
            </div>
            <TactileButton
              variant="info"
              fullWidth
              onClick={() => startPracticeSession('bank', 'all', summary.reviewTaskIds, summary.contentId)}
            >
              <RotateCcw size={17} aria-hidden="true" />
              <span>Powtórz błędy</span>
            </TactileButton>
          </div>
        )}
      </motion.div>

      {/* 2. Retention Action Strip: „Co dalej?” */}
      <motion.section
        variants={STAGGER_ITEM_VARIANTS}
        aria-labelledby="lesson-next-steps"
        className="rounded-2xl sm:rounded-3xl border-2 border-b-[5px] border-[var(--border-subtle)] border-b-[var(--border-3d-edge)] bg-[var(--bg-surface)] p-4 sm:p-6 space-y-3.5"
      >
        <div className="space-y-0.5">
          <h2 id="lesson-next-steps" className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
            Co dalej?
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Jeszcze tylko 1 krok — utrwal wiedzę w grze z tego działu albo przejdź dalej.
          </p>
        </div>

        {/* Primary CTA: Zagraj w grę z tego działu */}
        <div className="space-y-1.5">
          <TactileButton variant="primary" size="lg" fullWidth onClick={playChapterGame}>
            <Gamepad2 size={19} aria-hidden="true" />
            <span>Zagraj w grę z tego działu</span>
            <ArrowRight size={17} aria-hidden="true" />
          </TactileButton>
          <p className="px-1 text-center sm:text-left text-xs font-semibold text-[var(--text-secondary)]">
            {chapterContextLine}
          </p>
        </div>

        {/* Next Lesson CTA (if available) */}
        {nextLesson && (
          <div className="space-y-2 pt-1">
            {!hasStudentAccount && (
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {state.ageBracket && requiresGuardianConsent(state.ageBracket)
                  ? 'Kolejne lekcje odblokujesz po założeniu bezpłatnego konta przez rodzica lub opiekuna.'
                  : 'Kolejne lekcje odblokujesz po założeniu bezpłatnego konta ucznia.'}
              </p>
            )}
            <TactileButton
              variant="success"
              size="md"
              fullWidth
              onClick={() => openLessonTheory(nextLesson.id)}
            >
              <span>{hasStudentAccount ? 'Następna lekcja' : 'Odblokuj kolejną lekcję'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </TactileButton>
          </div>
        )}

        {/* Secondary Actions */}
        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          {isLesson && (
            <TactileButton
              variant="secondary"
              fullWidth
              onClick={() => {
                clearSessionSummary();
                openLessonTheory(summary.contentId, true);
              }}
            >
              <RotateCcw size={16} aria-hidden="true" />
              <span>Powtórz materiał</span>
            </TactileButton>
          )}

          {!isLesson && (
            <TactileButton variant="secondary" fullWidth onClick={() => leaveSummary()}>
              <span>{summary.reviewLessonId ? 'Wróć do ścieżki nauki' : 'Wróć do powtórek'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </TactileButton>
          )}

          <TactileButton variant="secondary" fullWidth onClick={() => leaveSummary('start')}>
            <span>Wróć na Start</span>
            <ArrowRight size={17} aria-hidden="true" />
          </TactileButton>
        </div>
      </motion.section>
    </motion.section>
  );
}
