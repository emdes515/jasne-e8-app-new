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
  Home,
  Map as MapIcon,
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

/**
 * Bilet nagrody: złoty obrys 2 px, twarda dolna krawędź i miękki cień otoczenia
 * (krawędź z cienia, nie z obramowania). Te same tokeny działają w Nocturne Dark i Solar Light.
 */
const TICKET_TONE = '[--tkt:var(--accent-primary)] [--tkt-edge:var(--accent-primary-edge)]';
const TICKET_SHELL =
  'relative overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--tkt)_16%,var(--bg-surface))_0%,var(--bg-surface)_56%)] shadow-[inset_0_0_0_2px_var(--tkt),inset_0_4px_0_0_rgb(255_255_255/0.07),0_8px_0_0_var(--tkt-edge),0_26px_40px_-22px_color-mix(in_srgb,var(--tkt)_60%,transparent)]';
const INSET_PANEL =
  'rounded-2xl bg-[var(--bg-canvas)]/55 shadow-[inset_0_0_0_1.5px_var(--border-subtle)]';
const PERFORATION_NOTCH =
  'pointer-events-none absolute -top-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--tkt)]';

function dayLabel(count: number): string {
  return count === 1 ? 'dzień' : 'dni';
}

function tapHaptic(reducedMotion: boolean) {
  triggerHaptic('tap', { enabled: getHapticsEnabled(), reducedMotion });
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
      badgeClass:
        'bg-[var(--accent-primary)]/14 text-[var(--accent-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--accent-primary)_55%,transparent)]',
    };
  }
  if (accuracyPercent >= 90) {
    return {
      key: 'gold',
      label: 'Mistrzowsko',
      hint: 'Prawie bezbłędnie, tak trzymaj!',
      Icon: Trophy,
      colorClass: 'text-[var(--success-text)]',
      badgeClass:
        'bg-[var(--success)]/15 text-[var(--success-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--success)_55%,transparent)]',
    };
  }
  if (accuracyPercent >= 70) {
    return {
      key: 'solid',
      label: 'Świetny wynik',
      hint: 'Solidna podstawa, jeszcze kilka powtórek.',
      Icon: Award,
      colorClass: 'text-[var(--success-text)]',
      badgeClass:
        'bg-[var(--success)]/15 text-[var(--success-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--success)_55%,transparent)]',
    };
  }
  return {
    key: 'start',
    label: 'Dobry początek',
    hint: 'Powtórz błędy, a wynik szybko wzrośnie.',
    Icon: TrendingUp,
    colorClass: 'text-[var(--accent-text)]',
    badgeClass:
      'bg-[var(--accent-primary)]/14 text-[var(--accent-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--accent-primary)_55%,transparent)]',
  };
}

const RING_RADIUS = 40;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Mini pierścień skuteczności: ikona żetonu „Skuteczność”. */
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
  const clamped = assessed ? Math.min(100, Math.max(0, percent)) : 100;
  const targetOffset = RING_CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <span className={`relative grid size-8 shrink-0 place-items-center sm:size-9 ${colorClass}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="14"
          className="stroke-[var(--border-subtle)]"
        />
        <motion.circle
          cx="50"
          cy="50"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          initial={{ strokeDashoffset: prefersReduced ? targetOffset : RING_CIRCUMFERENCE }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={prefersReduced ? { duration: 0 } : { duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        />
      </svg>
      {!assessed && <Check className="relative size-4" strokeWidth={3} />}
    </span>
  );
}

/** Żeton nagrody na bilecie: ikona, duża wartość, etykieta. */
function RewardToken({
  icon,
  value,
  label,
  highlight = false,
}: {
  icon: React.ReactNode;
  value: React.ReactNode;
  label: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl px-1.5 py-2.5 text-center min-[390px]:px-2 sm:py-3 ${
        highlight
          ? 'bg-[color-mix(in_srgb,var(--tkt)_14%,var(--bg-canvas))] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--tkt)_55%,transparent),0_3px_0_0_var(--tkt-edge)]'
          : 'bg-[var(--bg-canvas)]/60 shadow-[inset_0_0_0_2px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)]'
      }`}
    >
      <span className="order-1 grid place-items-center" aria-hidden="true">
        {icon}
      </span>
      <dt className="order-3 w-full truncate text-[11px] font-bold text-[var(--text-secondary)]">{label}</dt>
      <dd className="order-2 w-full truncate font-display text-base font-extrabold leading-tight tabular-nums text-[var(--text-primary)] min-[390px]:text-lg sm:text-xl">
        {value}
      </dd>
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

  // Ścieżka powrotu: lekcja wraca do mapy nauki, powtórka do lekcji źródłowej lub do Powtórek.
  const pathLabel = isLesson || summary.reviewLessonId ? 'Wróć do ścieżki' : 'Wróć do powtórek';
  const leavePath = () => leaveSummary(isLesson ? 'learn' : undefined);

  const completionLabel = isLesson
    ? 'Lekcja ukończona'
    : isRescue
      ? 'Misja ratunkowa ukończona'
      : 'Powtórka ukończona';

  return (
    <motion.section
      variants={STAGGER_CONTAINER_VARIANTS}
      initial={prefersReduced ? false : 'hidden'}
      animate="visible"
      aria-labelledby="lesson-summary-title"
      className="mx-auto w-full min-w-0 max-w-2xl pb-[max(16px,env(safe-area-inset-bottom))] touch-manipulation sm:pb-2"
    >
      {/* Bilet nagrody: górny odcinek z nagrodami, perforacja, dolny odcinek z akcją. */}
      <motion.article
        variants={STAGGER_ITEM_VARIANTS}
        data-reward-ticket={accuracyTier.key}
        className={`${TICKET_TONE} ${TICKET_SHELL}`}
      >
        {/* 1. Odcinek nagrody */}
        <div className="space-y-4 p-3.5 min-[390px]:p-4 sm:space-y-5 sm:p-6">
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:gap-5">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[color-mix(in_srgb,var(--tkt)_20%,transparent)] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--tkt)_60%,transparent)]">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                  {completionLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider ${accuracyTier.badgeClass}`}
                >
                  <AccuracyTierIcon className="size-3.5" aria-hidden="true" />
                  {accuracyTier.label}
                </span>
              </div>
              <h1
                id="lesson-summary-title"
                className="font-display text-[1.3125rem] font-extrabold leading-[1.18] tracking-[-0.025em] text-balance text-[var(--text-primary)] [overflow-wrap:anywhere] min-[390px]:text-[1.4375rem] sm:text-[1.75rem]"
              >
                {summary.title}
              </h1>
              <p className="text-sm leading-snug text-[var(--text-secondary)]">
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

            <span
              aria-hidden="true"
              className="grid size-[76px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--tkt)_60%,transparent),0_4px_0_0_var(--tkt-edge)] min-[390px]:size-[88px] sm:size-[120px]"
            >
              <span className="sm:hidden">
                <LumiMascot mood={lumiMood} loadout={state.loadout} size="sm" />
              </span>
              <span className="hidden sm:block">
                <LumiMascot mood={lumiMood} loadout={state.loadout} size="md" />
              </span>
            </span>
          </header>

          {/* Żetony nagrody: XP, Monety, Skuteczność */}
          <dl aria-label="Nagrody za sesję" className="grid grid-cols-3 gap-2 min-[390px]:gap-2.5 sm:gap-3">
            <RewardToken
              highlight
              icon={<Zap className="size-6 text-[var(--accent-text)] sm:size-7" strokeWidth={2.5} aria-hidden="true" />}
              value={<AnimatedSummaryNumber value={summary.xpEarned} prefix="+" durationMs={650} />}
              label="XP"
            />
            <RewardToken
              highlight
              icon={<Coins className="size-6 text-[var(--accent-text)] sm:size-7" strokeWidth={2.5} aria-hidden="true" />}
              value={<AnimatedSummaryNumber value={summary.coinsEarned} prefix="+" durationMs={650} />}
              label="Monety"
            />
            <RewardToken
              icon={
                <AccuracyRing
                  percent={summary.accuracyPercent}
                  assessed={assessedCount > 0}
                  colorClass={accuracyTier.colorClass}
                />
              }
              value={
                assessedCount > 0 ? (
                  <AnimatedSummaryNumber value={summary.accuracyPercent} suffix="%" durationMs={900} />
                ) : (
                  'Własna'
                )
              }
              label="Skuteczność"
            />
          </dl>

          {/* Lumi komentuje wynik jak postać z dialogu gry */}
          <p className="rounded-2xl bg-[var(--bg-elevated)] px-3 py-2 text-[13px] font-bold leading-snug text-[var(--text-primary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)] [overflow-wrap:anywhere]">
            <span className="sr-only">Lumi: </span>
            {accuracyTier.hint}
          </p>

          {/* Ranga i seria */}
          <section aria-labelledby="lesson-rewards" className={`space-y-2.5 p-3 sm:p-3.5 ${INSET_PANEL}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex min-w-0 items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--accent-primary)]/16 text-[var(--accent-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--accent-primary)_45%,transparent)]">
                  <RankIcon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2
                  id="lesson-rewards"
                  className="truncate font-display text-xs font-extrabold text-[var(--text-primary)] sm:text-sm"
                >
                  Ranga: {rank.currentRank.name}
                </h2>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-extrabold tabular-nums text-[var(--text-primary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                <Flame className="size-3.5 text-[var(--combo-fire)]" aria-hidden="true" />
                Seria: {state.streakDays} {dayLabel(state.streakDays)}
              </span>
            </div>

            <progress
              className="study-progress"
              aria-label="Postęp rangi E8"
              max={100}
              value={rank.progressPercent}
            />

            <div className="space-y-1 text-xs text-[var(--text-secondary)]">
              <p className="font-bold tabular-nums">
                {state.xp} XP
                {rank.nextRank
                  ? `, ${rank.xpToNext} XP do rangi ${rank.nextRank.name}`
                  : ', najwyższa ranga'}
              </p>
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

          {/* Zadania do poprawy, gdy pojawiły się błędy */}
          {hasReview && (
            <div className="space-y-3 rounded-2xl bg-[var(--info)]/8 p-3 shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--info)_40%,transparent)] sm:p-3.5">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)] sm:text-base">
                  Zadania do poprawy: {summary.reviewTaskIds.length}
                </h3>
                {reviewTopics.length > 0 && (
                  <p className="mt-1 text-xs text-[var(--text-secondary)] sm:text-sm">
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
                className="touch-manipulation"
              >
                <RotateCcw size={17} aria-hidden="true" />
                <span>Powtórz błędy</span>
              </TactileButton>
            </div>
          )}
        </div>

        {/* 2. Perforacja z wycięciami oddziela nagrody od akcji */}
        <section
          aria-labelledby="lesson-next-steps"
          className="relative space-y-3 border-t-2 border-dashed border-[color-mix(in_srgb,var(--tkt)_45%,transparent)] px-3.5 pt-4 pb-4 min-[390px]:px-4 min-[390px]:pb-5 sm:px-6 sm:pb-6"
        >
          <span aria-hidden="true" className={`${PERFORATION_NOTCH} -left-3`} />
          <span aria-hidden="true" className={`${PERFORATION_NOTCH} -right-3`} />

          <h2 id="lesson-next-steps" className="sr-only">
            Co dalej?
          </h2>

          {nextMission ? (
            <div data-next-mission={nextMission.lessonId} className="space-y-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--bg-canvas)] font-display text-sm font-extrabold tabular-nums text-[var(--accent-text)] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--tkt)_60%,transparent),0_3px_0_0_var(--tkt-edge)]"
                >
                  {nextMission.nodeNumber}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-text)]">
                    Następna misja
                  </p>
                  <p className="font-display text-sm font-extrabold leading-snug text-[var(--text-primary)] [overflow-wrap:anywhere] sm:text-base">
                    <span className="sr-only">{nextMission.nodeNumber} </span>
                    {nextMission.title}
                  </p>
                  <p className="truncate text-xs text-[var(--text-secondary)]">{nextMission.chapterTitle}</p>
                </div>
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
                className="min-h-[56px] px-4 text-base touch-manipulation sm:px-6 sm:text-lg"
              >
                <span>{nextMissionLocked ? 'Odblokuj następną misję' : 'Następna misja'}</span>
                <ArrowRight size={19} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
              </TactileButton>
            </div>
          ) : (
            <TactileButton
              variant="primary"
              size="lg"
              fullWidth
              onClick={playChapterGame}
              className="min-h-[56px] px-4 text-base touch-manipulation sm:px-6 sm:text-lg"
            >
              <Gamepad2 size={20} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
              <span>Zagraj w grę z tego działu</span>
            </TactileButton>
          )}

          {/* Akcje wtórne: gra z działu i powrót do ścieżki */}
          <div className={`grid gap-2 ${nextMission ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {nextMission && (
              <TactileButton
                variant="secondary"
                fullWidth
                onClick={playChapterGame}
                className="px-2 touch-manipulation min-[390px]:px-3"
              >
                <Gamepad2 size={17} className="hidden shrink-0 min-[360px]:block" aria-hidden="true" />
                <span className="truncate">Zagraj w grę</span>
              </TactileButton>
            )}
            <TactileButton
              variant="secondary"
              fullWidth
              onClick={leavePath}
              className="px-2 touch-manipulation min-[390px]:px-3"
            >
              <MapIcon size={17} className="hidden shrink-0 min-[360px]:block" aria-hidden="true" />
              <span className="truncate">{pathLabel}</span>
            </TactileButton>
          </div>

          <p className="min-w-0 text-center text-xs font-semibold text-[var(--text-secondary)] [overflow-wrap:anywhere]">
            <span className="sr-only">Gra z tego działu: </span>
            {chapterContextLine}
          </p>

          {/* Akcje trzeciorzędne */}
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            {isLesson && (
              <TactileButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  tapHaptic(prefersReduced);
                  clearSessionSummary();
                  openLessonTheory(summary.contentId, true);
                }}
                className="touch-manipulation"
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Powtórz materiał</span>
              </TactileButton>
            )}
            <TactileButton
              variant="ghost"
              size="sm"
              onClick={() => leaveSummary('start')}
              className="touch-manipulation"
            >
              <Home size={15} aria-hidden="true" />
              <span>Wróć na Start</span>
            </TactileButton>
          </div>
        </section>
      </motion.article>
    </motion.section>
  );
}
