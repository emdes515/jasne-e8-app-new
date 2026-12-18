'use client';

import { Check, Flame, Play, Shield } from 'lucide-react';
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

  const shields = state.streakShields;
  const milestoneStart = days < 3 ? 0 : Math.floor(days / 7) * 7;
  const milestoneSpan = Math.max(1, target - milestoneStart);
  const milestonePct = Math.min(
    100,
    Math.max(0, Math.round(((days - milestoneStart) / milestoneSpan) * 100)),
  );
  const daysToMilestone = Math.max(0, target - days);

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
            className={`grid size-10 shrink-0 place-items-center rounded-xl ${
              todayDone
                ? 'bg-[var(--combo-fire)]/15 text-[var(--combo-fire)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--combo-fire)_45%,transparent),0_2px_0_0_color-mix(in_srgb,var(--combo-fire)_55%,transparent)]'
                : 'bg-[var(--bg-elevated)] text-[var(--combo-fire)] shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_2px_0_0_var(--border-3d-edge)]'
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
        className="grid grid-cols-7 gap-1 pb-[3px] sm:gap-2"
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
              ? 'bg-[var(--success)] text-[var(--on-success)] shadow-[inset_0_0_0_2px_var(--success-edge),0_3px_0_0_var(--success-edge)]'
              : 'bg-[var(--accent-primary)]/18 text-[var(--accent-text)] shadow-[inset_0_0_0_2px_var(--accent-primary-edge),0_3px_0_0_var(--accent-primary-edge)]'
            : isPast && isCompleted
              ? 'bg-[var(--bg-elevated)] text-[var(--success-text)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_2px_0_0_var(--border-3d-edge)] opacity-90'
              : isPast
                ? 'bg-[var(--bg-canvas)]/70 text-[var(--text-secondary)] shadow-[inset_0_0_0_1px_var(--border-subtle)] opacity-60'
                : 'bg-[var(--bg-canvas)]/45 text-[var(--text-secondary)] shadow-[inset_0_0_0_1px_var(--border-subtle)] opacity-75';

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
              className={`flex flex-col items-center justify-center gap-1 min-w-0 select-none touch-manipulation rounded-xl py-1.5 sm:py-2 transition-[box-shadow,background-color,opacity] duration-150 ${tileClass}`}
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

      {/* Tarcza Serii + postęp do kolejnego kamienia milowego */}
      <div className="flex flex-col gap-2.5 min-[390px]:flex-row min-[390px]:items-center">
        <span
          className={`inline-flex min-h-[32px] w-fit max-w-full shrink-0 touch-manipulation select-none items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-extrabold font-display ${
            shields > 0
              ? 'bg-[var(--info)]/12 text-[var(--info)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--info)_50%,transparent),0_2px_0_0_color-mix(in_srgb,var(--info)_45%,transparent)]'
              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_2px_0_0_var(--border-3d-edge)]'
          }`}
          aria-label={`Tarcze Serii: ${shields} z 2`}
        >
          <Shield
            size={14}
            aria-hidden="true"
            className={shields > 0 ? 'fill-[var(--info)]/20' : undefined}
          />
          <span className="min-w-0 break-words">
            {shields > 0 ? `Tarcza Serii ${shields}/2` : 'Brak Tarczy Serii'}
          </span>
        </span>

        <div
          className="min-w-0 flex-1"
          role="progressbar"
          aria-label={`Postęp do celu serii: ${days} z ${target} dni`}
          aria-valuemin={0}
          aria-valuemax={target}
          aria-valuenow={Math.min(days, target)}
        >
          <div className="mb-1 flex items-baseline justify-between gap-2 text-[11px] font-bold text-[var(--text-secondary)]">
            <span className="min-w-0 break-words">
              {daysToMilestone > 0
                ? `Jeszcze ${daysToMilestone} ${dayLabel(daysToMilestone)} do celu`
                : 'Cel osiągnięty'}
            </span>
            <span className="shrink-0 tabular-nums">
              {days}/{target}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_1px_var(--border-subtle),inset_0_2px_3px_0_rgb(0_0_0/0.18)]">
            <div
              className="h-full rounded-full bg-[var(--combo-fire)] shadow-[inset_0_-2px_0_0_rgb(0_0_0/0.18),inset_0_1px_0_0_rgb(255_255_255/0.28)] transition-[width] duration-500"
              style={{ width: `${milestonePct}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
