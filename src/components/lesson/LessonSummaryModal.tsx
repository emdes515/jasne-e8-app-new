'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Check,
  Coins,
  Compass,
  Crown,
  Flame,
  Gamepad2,
  RotateCcw,
  Sprout,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { isLessonFreeToOpen, type SessionCompletionSummary, useAppState } from '../../context/AppStateContext';
import { contentRegistry, SUBJECT_CHAPTERS } from '../../services/content/contentRegistry';
import { getRankForXp } from '../../lib/gamification';
import { triggerHaptic } from '../../lib/haptics';
import { requiresGuardianConsent } from '../../lib/legalAgeGate';
import { STAGGER_CONTAINER_VARIANTS, STAGGER_ITEM_VARIANTS } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { getHapticsEnabled } from '../../services/storage/localStateRepo';
import type { LumiMood } from '../../types/domain';
import {
  getGamesCatalogForSubject,
  getGamesForChapter,
  type OpenGamesHandler,
} from '../layout/gameNavigation';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';

export interface NextMissionInfo {
  lessonId: string;
  nodeNumber: string;
  title: string;
  chapterTitle: string;
}

interface LessonSummaryModalProps {
  summary: SessionCompletionSummary;
  onOpenGames?: OpenGamesHandler;
  /** Następna lekcja w ścieżce przedmiotu (brak = ostatnia lekcja lub misja ratunkowa). */
  nextMission?: NextMissionInfo;
  onStartNextMission?: (lessonId: string) => void;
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

function tapHaptic(reducedMotion: boolean) {
  triggerHaptic('tap', { enabled: getHapticsEnabled(), reducedMotion });
}

function SummaryMetricTile({
  icon,
  iconClassName,
  value,
  label,
  highlight = false,
}: {
  icon: React.ReactNode;
  iconClassName: string;
  value: React.ReactNode;
  label: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex min-h-[104px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-3 text-center shadow-[0_4px_0_0_var(--border-3d-edge)] sm:min-h-[112px] sm:px-3 ${
        highlight
          ? 'border-[var(--accent-primary-edge)]/45 bg-[var(--accent-primary)]/10'
          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
      }`}
    >
      <span
        className={`grid size-8 shrink-0 place-items-center rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_2px_0_0_var(--border-3d-edge)] sm:size-9 ${iconClassName}`}
      >
        {icon}
      </span>
      <div className="w-full truncate font-display text-[15px] font-extrabold leading-tight tabular-nums text-[var(--text-primary)] min-[360px]:text-base sm:text-lg">
        {value}
      </div>
      <div className="w-full text-balance text-[11px] font-semibold leading-snug text-[var(--text-secondary)]">
        {label}
      </div>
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

type AccuracyTier = {
  key: 'gold' | 'solid' | 'start' | 'self';
  label: string;
  hint: string;
  Icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  badgeClass: string;
};

function getAccuracyTier(accuracyPercent: number, assessedCount: number): AccuracyTier {
  if (assessedCount <= 0) {
    return {
      key: 'self',
      label: 'Samoocena',
      hint: 'Porównałeś odpowiedzi z kluczem CKE.',
      Icon: Target,
      colorClass: 'text-[var(--accent-text)]',
      badgeClass: 'border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/14 text-[var(--accent-text)]',
    };
  }
  if (accuracyPercent >= 90) {
    return {
      key: 'gold',
      label: 'Mistrzowsko',
      hint: 'Prawie bezbłędnie, tak trzymaj!',
      Icon: Trophy,
      colorClass: 'text-[var(--success-text)]',
      badgeClass: 'border-[var(--success-text)]/40 bg-[var(--success-text)]/12 text-[var(--success-text)]',
    };
  }
  if (accuracyPercent >= 70) {
    return {
      key: 'solid',
      label: 'Świetny wynik',
      hint: 'Solidna podstawa, jeszcze kilka powtórek.',
      Icon: Award,
      colorClass: 'text-[var(--success-text)]',
      badgeClass: 'border-[var(--success-text)]/40 bg-[var(--success-text)]/12 text-[var(--success-text)]',
    };
  }
  return {
    key: 'start',
    label: 'Dobry początek',
    hint: 'Powtórz błędy, a wynik szybko wzrośnie.',
    Icon: TrendingUp,
    colorClass: 'text-[var(--accent-text)]',
    badgeClass: 'border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/14 text-[var(--accent-text)]',
  };
}

const RING_RADIUS = 42;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function AccuracyRing({
  percent,
  assessed,
  colorClass,
}: {
  percent: number;
  assessed: boolean;
  colorClass: string;
}) {
  const prefersReduced = useHydrationSafeReducedMotion();
  const clamped = assessed ? Math.min(100, Math.max(0, percent)) : 0;
  const targetOffset = RING_CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className={`relative size-24 shrink-0 sm:size-28 ${colorClass}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="9"
          className="stroke-[var(--border-subtle)]"
        />
        <motion.circle
          cx="50"
          cy="50"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          initial={{ strokeDashoffset: prefersReduced ? targetOffset : RING_CIRCUMFERENCE }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={prefersReduced ? { duration: 0 } : { duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center font-display text-xl font-extrabold tabular-nums text-[var(--text-primary)] sm:text-2xl">
        {assessed ? (
          <AnimatedSummaryNumber value={percent} suffix="%" durationMs={900} />
        ) : (
          <Check className="size-7 sm:size-8" strokeWidth={2.75} aria-hidden="true" />
        )}
      </div>
    </div>
  );
}

export function LessonSummaryModal({
  summary,
  onOpenGames,
  nextMission,
  onStartNextMission,
}: LessonSummaryModalProps) {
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
  const roundHapticFiredRef = useRef(false);

  useEffect(() => {
    if (roundHapticFiredRef.current) return;
    roundHapticFiredRef.current = true;
    triggerHaptic('roundComplete', {
      enabled: getHapticsEnabled(),
      reducedMotion: prefersReduced,
    });
  }, [prefersReduced]);

  const rank = getRankForXp(state.xp);
  const RankIcon = RANK_ICON_MAP[rank.currentRank.iconName] ?? Crown;

  const isLesson = summary.source === 'lesson';
  const isRescue = summary.source === 'rescue';
  const nextMissionLocked = nextMission
    ? !isLessonFreeToOpen(nextMission.lessonId) && !hasStudentAccount
    : false;
  const canStartNextMission = Boolean(nextMission && onStartNextMission);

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

  const accuracyTier = getAccuracyTier(summary.accuracyPercent, assessedCount);
  const AccuracyTierIcon = accuracyTier.Icon;

  const todayDone = state.lastCompletedPlayerDay === state.currentPlayerDay;

  const lumiMood: LumiMood =
    !hasReview && (summary.accuracyPercent >= 80 || assessedCount === 0)
      ? 'celebrate'
      : hasReview && summary.accuracyPercent < 60
        ? 'supportive'
        : 'happy';

  function leaveSummary(targetTab?: 'start' | 'learn' | 'vault') {
    tapHaptic(prefersReduced);
    clearSessionSummary();
    setActiveTab(targetTab ?? (isLesson ? 'start' : summary.reviewLessonId ? 'learn' : 'vault'));
  }

  function startNextMission() {
    if (!nextMission || !onStartNextMission) return;
    tapHaptic(prefersReduced);
    onStartNextMission(nextMission.lessonId);
  }

  function playChapterGame() {
    tapHaptic(prefersReduced);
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
      ? `${featuredChapterGame.name}, dział ${chapterMeta.chapterNumber}, bez utraty serc`
      : `${featuredChapterGame.name}, szybka runda z tego działu`
    : 'Szybka runda treningowa bez utraty serc';

  return (
    <motion.section
      variants={STAGGER_CONTAINER_VARIANTS}
      initial={prefersReduced ? false : 'hidden'}
      animate="visible"
      aria-labelledby="lesson-summary-title"
      className="w-full min-w-0 space-y-4 pb-[max(16px,env(safe-area-inset-bottom))] touch-manipulation sm:space-y-5 sm:pb-2"
    >
      {/* 1. Tactile 3D Hero Celebration */}
      <motion.div
        variants={STAGGER_ITEM_VARIANTS}
        className="min-w-0 rounded-2xl sm:rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-7 space-y-5 shadow-[0_5px_0_0_var(--border-3d-edge)]"
      >
        <header className="flex flex-col-reverse items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="min-w-0 flex-1 space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/14 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-text)]">
              {isLesson ? 'Lekcja ukończona' : isRescue ? 'Misja ratunkowa ukończona' : 'Powtórka ukończona'}
            </span>
            <h1
              id="lesson-summary-title"
              className="break-words text-balance font-display text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl"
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
            className="shrink-0 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 sm:p-3 shadow-[0_4px_0_0_var(--border-3d-edge)]"
          >
            <LumiMascot mood={lumiMood} loadout={state.loadout} size="md" />
          </div>
        </header>

        {/* Accuracy ring + 3-tier badge */}
        <div
          data-accuracy-tier={accuracyTier.key}
          className="flex flex-col items-center gap-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-center shadow-[0_4px_0_0_var(--border-3d-edge)] min-[400px]:flex-row min-[400px]:text-left sm:gap-5 sm:p-4"
        >
          <AccuracyRing
            percent={summary.accuracyPercent}
            assessed={assessedCount > 0}
            colorClass={accuracyTier.colorClass}
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide shadow-[0_2px_0_0_var(--border-3d-edge)] ${accuracyTier.badgeClass}`}
            >
              <AccuracyTierIcon className="h-4 w-4" aria-hidden="true" />
              {accuracyTier.label}
            </span>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {assessedCount > 0
                ? `Skuteczność: ${summary.accuracyPercent}%`
                : 'Wynik bez oceny punktowej'}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{accuracyTier.hint}</p>
          </div>
        </div>

        {/* Animated Metrics Strip (XP, Monety, Seria, Ranga) */}
        <div
          aria-labelledby="lesson-diagnosis"
          className="grid grid-cols-2 gap-2.5 min-[720px]:grid-cols-4 sm:gap-3"
        >
          <h2 id="lesson-diagnosis" className="sr-only">
            Podsumowanie wyników sesji
          </h2>

          <SummaryMetricTile
            icon={<Zap className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
            iconClassName="text-[var(--accent-text)]"
            value={<AnimatedSummaryNumber value={summary.xpEarned} prefix="+" suffix=" XP" durationMs={650} />}
            label="Zdobyte XP"
            highlight
          />

          <SummaryMetricTile
            icon={<Coins className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
            iconClassName="text-[var(--accent-text)]"
            value={<AnimatedSummaryNumber value={summary.coinsEarned} prefix="+" durationMs={650} />}
            label="Monety"
            highlight
          />

          <SummaryMetricTile
            icon={<Flame className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
            iconClassName="text-[var(--combo-fire)]"
            value={`${state.streakDays} ${dayLabel(state.streakDays)}`}
            label="Seria nauki"
          />

          <SummaryMetricTile
            icon={<RankIcon className="h-4 w-4 sm:h-5 sm:w-5" />}
            iconClassName="text-[var(--accent-text)]"
            value={rank.currentRank.name}
            label={rank.nextRank ? `${rank.xpToNext} XP do awansu` : 'Najwyższa ranga'}
          />
        </div>

        {/* Streak & Rank Progress */}
        <section
          aria-labelledby="lesson-rewards"
          className="space-y-2.5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)]/75 p-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:p-4"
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
                ? `, ${rank.xpToNext} XP do rangi ${rank.nextRank.name}`
                : ', najwyższa ranga'}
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
          <div className="space-y-3 rounded-2xl border-2 border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/8 p-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:p-4">
            <div>
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[var(--text-primary)]">
                Zadania do poprawy: {summary.reviewTaskIds.length}
              </h3>
              {reviewTopics.length > 0 && (
                <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
                  {reviewTopics.slice(0, 3).join(', ')}
                  {reviewTopics.length > 3 && `, +${reviewTopics.length - 3}`}
                </p>
              )}
            </div>
            <TactileButton
              variant="info"
              fullWidth
              onClick={() => {
                tapHaptic(prefersReduced);
                startPracticeSession('bank', 'all', summary.reviewTaskIds, summary.contentId);
              }}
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
        className="min-w-0 rounded-2xl sm:rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 space-y-3.5 shadow-[0_5px_0_0_var(--border-3d-edge)]"
      >
        <div className="space-y-0.5">
          <h2 id="lesson-next-steps" className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
            Co dalej?
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Jeszcze tylko 1 krok. Przejdź do następnej misji albo utrwal wiedzę w grze z tego działu.
          </p>
        </div>

        {/* Primary CTA: Następna misja (zostajemy w flow bez wracania do mapy) */}
        {nextMission && (
          <div
            data-next-mission={nextMission.lessonId}
            className="space-y-2.5 rounded-2xl border-2 border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 p-3 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:p-3.5"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-text)]">
                Następna misja
              </p>
              <p className="break-words font-display text-sm font-extrabold leading-snug text-[var(--text-primary)] sm:text-base">
                {nextMission.nodeNumber} {nextMission.title}
              </p>
              <p className="break-words text-xs text-[var(--text-secondary)]">{nextMission.chapterTitle}</p>
            </div>
            {nextMissionLocked && (
              <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
                {state.ageBracket && requiresGuardianConsent(state.ageBracket)
                  ? 'Kolejne lekcje odblokujesz po założeniu bezpłatnego konta przez rodzica lub opiekuna.'
                  : 'Kolejne lekcje odblokujesz po założeniu bezpłatnego konta ucznia.'}
              </p>
            )}
            <TactileButton
              variant="primary"
              size="lg"
              fullWidth
              disabled={!canStartNextMission}
              onClick={startNextMission}
              className="px-4 text-[15px] sm:px-6 sm:text-base touch-manipulation"
            >
              <span>{nextMissionLocked ? 'Odblokuj następną misję' : 'Następna misja'}</span>
              <ArrowRight size={17} className="shrink-0" aria-hidden="true" />
            </TactileButton>
          </div>
        )}

        {/* Gra z tego działu: główne CTA, gdy nie ma następnej misji */}
        <div
          className={`space-y-2 rounded-2xl border-2 p-3 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:p-3.5 ${
            nextMission
              ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
              : 'border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10'
          }`}
        >
          <TactileButton
            variant={nextMission ? 'success' : 'primary'}
            size={nextMission ? 'md' : 'lg'}
            fullWidth
            onClick={playChapterGame}
            className="px-4 text-[15px] sm:px-6 sm:text-base touch-manipulation"
          >
            <Gamepad2 size={19} className="shrink-0" aria-hidden="true" />
            <span>Zagraj w grę z tego działu</span>
            <ArrowRight size={17} className="shrink-0" aria-hidden="true" />
          </TactileButton>
          <p className="min-w-0 break-words rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-center text-xs font-semibold text-[var(--text-secondary)] shadow-[0_3px_0_0_var(--border-3d-edge)] sm:text-left">
            {chapterContextLine}
          </p>
        </div>

        {/* Secondary Actions */}
        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          {isLesson && (
            <TactileButton
              variant="secondary"
              fullWidth
              onClick={() => {
                tapHaptic(prefersReduced);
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
