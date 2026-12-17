'use client';

import { Check, Flame, Play } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { getLessonAttempt } from '../../data/mathLessonMock';
import { getRankForXp } from '../../lib/gamification';
import { diffPlayerDays } from '../../lib/playerDay';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { contentRegistry, useSubjectContent } from '../../services/content/contentRegistry';
import { TactileButton } from '../ui/TactileButton';
import { resumeOrOpenLesson } from './resumeOrOpenLesson';

const WEEKDAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'] as const;
const WEEKDAY_NAMES = [
  'Poniedziałek',
  'Wtorek',
  'Środa',
  'Czwartek',
  'Piątek',
  'Sobota',
  'Niedziela',
] as const;

const dayLabel = (count: number) => (count === 1 ? 'dzień' : 'dni');

function getWeekdayIndexMonFirst(playerDay: string): number {
  const [y, m, d] = playerDay.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (utcDay + 6) % 7;
}

export function StartStreakPanel() {
  const { state, openLessonTheory, startLessonTasks } = useAppState();
  useSubjectContent(state.activeSubject);
  const prefersReduced = useHydrationSafeReducedMotion();

  const days = state.streakDays;
  const todayDone = state.lastCompletedPlayerDay === state.currentPlayerDay;
  const target = days < 3 ? 3 : (Math.floor(days / 7) + 1) * 7;
  const todayIdx = getWeekdayIndexMonFirst(state.currentPlayerDay);
  const lastCompletedDiff = state.lastCompletedPlayerDay
    ? diffPlayerDays(state.currentPlayerDay, state.lastCompletedPlayerDay)
    : null;

  const lesson = contentRegistry.getRecommendedLesson(state, state.activeSubject);
  const hasPausedTasks = Boolean(getLessonAttempt(state, lesson.id));
  const hasPausedTheory = Boolean(state.theoryCards?.[lesson.id]);
  const lessonCompleted = state.completedLessonIds.includes(lesson.id);

  const handleDeepLinkLesson = () => {
    resumeOrOpenLesson({
      lessonId: lesson.id,
      hearts: state.hearts,
      hasPausedTasks,
      hasPausedTheory,
      lessonCompleted,
      openLessonTheory,
      startLessonTasks,
    });
  };

  const { nextRank, xpToNext } = getRankForXp(state.xp);
  const isStreakAtRisk = !todayDone && days > 0 && lastCompletedDiff === 1;
  const isRankClose = nextRank !== null && xpToNext > 0 && xpToNext <= 100;

  const completedInWeekCount = WEEKDAYS.reduce((acc, _, index) => {
    const daysAgo = todayIdx - index;
    const isCompleted =
      days > 0 &&
      (todayDone
        ? daysAgo >= 0 && daysAgo < days
        : lastCompletedDiff === 1 && daysAgo >= 1 && daysAgo <= days);
    return isCompleted ? acc + 1 : acc;
  }, 0);

  return (
    <section
      className="study-panel space-y-3.5 p-4 sm:px-5 sm:py-4"
      aria-labelledby="today-streak"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <motion.span
            animate={
              todayDone && !prefersReduced
                ? { scale: [1, 1.1, 1], opacity: [0.92, 1, 0.92] }
                : undefined
            }
            transition={
              todayDone && !prefersReduced
                ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
            className={`grid size-10 shrink-0 place-items-center rounded-xl border ${
              todayDone
                ? 'border-[var(--combo-fire)]/40 bg-[var(--combo-fire)]/15 text-[var(--combo-fire)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--combo-fire)]'
            }`}
            aria-hidden="true"
          >
            <Flame size={22} />
          </motion.span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 id="today-streak" className="text-base font-extrabold">
                Seria nauki · {days} {dayLabel(days)}
              </h2>
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Cel: {target} {dayLabel(target)}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              {todayDone
                ? 'Dziś zaliczone. Wróć jutro, żeby przedłużyć serię.'
                : 'Ukończ dziś lekcję lub miniarkusz, żeby zaliczyć dzień.'}
            </p>
            {isStreakAtRisk ? (
              <p className="mt-1 text-xs font-bold text-[var(--accent-text)]">
                Jeszcze 1 krok, żeby utrzymać serię {days} dni.
              </p>
            ) : isRankClose && nextRank ? (
              <p className="mt-1 text-xs font-bold text-[var(--accent-text)]">
                Następna ranga ({nextRank.name}) za {xpToNext} XP.
              </p>
            ) : null}
          </div>
        </div>

        {!todayDone && (
          <TactileButton
            variant="primary"
            size="sm"
            onClick={handleDeepLinkLesson}
            aria-label={`Zalicz dziś: ${lesson.title}`}
            className="w-full sm:w-auto shrink-0"
          >
            <Play size={15} aria-hidden="true" />
            <span>Zalicz dziś</span>
          </TactileButton>
        )}
      </div>

      {/* Tactile 3D 7-day calendar strip (Pn–Nd) */}
      <div
        className="grid grid-cols-7 gap-1 sm:gap-2"
        role="group"
        aria-label={`Kalendarz tygodnia: ukończono ${completedInWeekCount} z 7 dni`}
      >
        {WEEKDAYS.map((shortLabel, index) => {
          const isToday = index === todayIdx;
          const isPast = index < todayIdx;
          const daysAgo = todayIdx - index;
          const isCompleted =
            days > 0 &&
            (todayDone
              ? daysAgo >= 0 && daysAgo < days
              : lastCompletedDiff === 1 && daysAgo >= 1 && daysAgo <= days);

          const tileClass = isToday
            ? isCompleted
              ? 'border-2 border-[var(--success-edge)] bg-[var(--success)] text-[var(--on-success)] shadow-[0_3px_0_0_var(--success-edge)]'
              : 'border-2 border-[var(--accent-primary-edge)] bg-[var(--accent-primary)]/18 text-[var(--accent-text)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
            : isPast && isCompleted
              ? 'border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--success-text)] shadow-[0_2px_0_0_var(--border-3d-edge)] opacity-85'
              : isPast
                ? 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--text-secondary)] opacity-55'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 text-[var(--text-secondary)] opacity-70';

          const statusText = isToday
            ? isCompleted
              ? 'dziś zaliczone'
              : 'dziś do zaliczenia'
            : isPast
              ? isCompleted
                ? 'zaliczone'
                : 'pominięte'
              : 'nadchodzący dzień';

          return (
            <div
              key={shortLabel}
              aria-label={`${WEEKDAY_NAMES[index]}: ${statusText}`}
              aria-current={isToday ? 'date' : undefined}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 sm:py-2 transition-colors ${tileClass}`}
            >
              <span className="text-[10px] sm:text-xs font-extrabold font-display leading-none">
                {shortLabel}
              </span>
              <span className="grid size-5 place-items-center" aria-hidden="true">
                {isCompleted ? (
                  <Check size={13} strokeWidth={3} />
                ) : isToday ? (
                  <span className="size-2 rounded-full bg-[var(--accent-text)]" />
                ) : isPast ? (
                  <span className="text-[11px] font-bold leading-none">—</span>
                ) : (
                  <span className="size-1.5 rounded-full bg-current opacity-50" />
                )}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
