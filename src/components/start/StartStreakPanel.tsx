'use client';

import { Check, Flame, Shield, Target } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { getRankForXp } from '../../lib/gamification';
import { diffPlayerDays } from '../../lib/playerDay';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';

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

/** Krawędź 3D panelu dziedziczona z korzenia ekranu Start (fallback poza nim). */
const PANEL =
  'rounded-[22px] bg-[var(--bg-surface)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_5px_0_0_var(--start-edge,var(--border-3d-edge)),0_18px_30px_-20px_var(--start-ambient,rgb(0_0_0/0.45))]';

/** Ciemniejszy odcień ognia serii na twardą krawędź liczby (efekt bloku 3D). */
const FIRE_EDGE = 'color-mix(in srgb, var(--combo-fire) 58%, #000)';

function getWeekdayIndexMonFirst(playerDay: string): number {
  const [y, m, d] = playerDay.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (utcDay + 6) % 7;
}

export function StartStreakPanel() {
  const { state } = useAppState();
  const prefersReduced = useHydrationSafeReducedMotion();

  const days = state.streakDays;
  const todayDone = state.lastCompletedPlayerDay === state.currentPlayerDay;
  const target = days < 3 ? 3 : (Math.floor(days / 7) + 1) * 7;
  const todayIdx = getWeekdayIndexMonFirst(state.currentPlayerDay);
  const lastCompletedDiff = state.lastCompletedPlayerDay
    ? diffPlayerDays(state.currentPlayerDay, state.lastCompletedPlayerDay)
    : null;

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

  const isLit = days > 0;

  return (
    <section className={`${PANEL} space-y-4 p-4 sm:p-5`} aria-labelledby="today-streak">
      <div className="flex min-w-0 items-center gap-3.5">
        <motion.span
          animate={
            todayDone && !prefersReduced
              ? { scale: [1, 1.06, 1], rotate: [0, -3, 0] }
              : undefined
          }
          transition={
            todayDone && !prefersReduced
              ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
              : undefined
          }
          className={`grid size-14 shrink-0 place-items-center rounded-2xl ${
            todayDone
              ? 'bg-[var(--combo-fire)] text-white shadow-[inset_0_3px_0_0_rgb(255_255_255/0.28),0_4px_0_0_color-mix(in_srgb,var(--combo-fire)_58%,#000)]'
              : 'bg-[var(--bg-elevated)] text-[var(--combo-fire)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_4px_0_0_var(--start-edge,var(--border-3d-edge))]'
          }`}
          aria-hidden="true"
        >
          <Flame size={28} strokeWidth={2.4} className={todayDone ? 'fill-current/30' : undefined} />
        </motion.span>

        <div className="min-w-0 flex-1">
          <h2 id="today-streak" className="min-w-0">
            <span className="block text-xs font-bold text-[var(--text-secondary)]">Seria nauki</span>
            <span className="mt-0.5 flex items-baseline gap-1.5">
              <span
                className={`font-display text-[2rem] font-extrabold leading-none tracking-[-0.04em] tabular-nums ${
                  isLit ? 'text-[var(--combo-fire)]' : 'text-[var(--text-primary)]'
                }`}
                style={
                  isLit
                    ? { textShadow: `0 2px 0 ${FIRE_EDGE}, 0 3px 0 ${FIRE_EDGE}` }
                    : undefined
                }
              >
                {days}
              </span>
              <span className="font-display text-base font-extrabold text-[var(--text-primary)]">
                {dayLabel(days)}
              </span>
            </span>
          </h2>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-xl bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-extrabold font-display tabular-nums text-[var(--text-primary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
          <Target size={13} className="text-[var(--accent-text)]" aria-hidden="true" />
          Cel: {target} {dayLabel(target)}
        </span>
      </div>

      <div>
        <p className="text-sm leading-snug text-[var(--text-secondary)]">
          {todayDone
            ? 'Dziś zaliczone. Wróć jutro, żeby przedłużyć serię.'
            : 'Ukończ lekcję lub miniarkusz dziś, żeby zaliczyć dzień.'}
        </p>
        {isStreakAtRisk ? (
          <p className="mt-1 text-sm font-bold text-[var(--accent-text)]">
            Jeszcze 1 krok, żeby utrzymać serię {days} dni.
          </p>
        ) : isRankClose && nextRank ? (
          <p className="mt-1 text-sm font-bold text-[var(--accent-text)]">
            Następna ranga ({nextRank.name}) za {xpToNext} XP.
          </p>
        ) : null}
      </div>

      {/* Tydzień jako klawisze 3D: zaliczone wypukłe, dziś podświetlone, pominięte wklęsłe. */}
      <div
        className="grid grid-cols-7 gap-1.5 pb-1 sm:gap-2"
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

          const tileClass = isCompleted
            ? 'bg-[var(--success)] text-[var(--on-success)] shadow-[inset_0_2px_0_0_rgb(255_255_255/0.22),0_3px_0_0_var(--success-edge)]'
            : isToday
              ? 'bg-[var(--accent-primary)]/16 text-[var(--accent-text)] shadow-[inset_0_0_0_2px_var(--accent-primary),0_3px_0_0_var(--accent-primary-edge)]'
              : isPast
                ? 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] shadow-[inset_0_2px_3px_rgb(0_0_0/0.22),inset_0_0_0_1px_var(--border-subtle)] opacity-70'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_2px_0_0_var(--start-edge,var(--border-3d-edge))]';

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
              className={`flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl py-1.5 select-none touch-manipulation transition-[box-shadow,background-color,opacity] duration-150 ${tileClass}`}
            >
              <span className="font-display text-[11px] font-extrabold leading-none sm:text-xs">
                {shortLabel}
              </span>
              <span className="grid size-5 place-items-center" aria-hidden="true">
                {isCompleted ? (
                  <Check size={15} strokeWidth={3.25} />
                ) : isToday ? (
                  <Flame size={15} strokeWidth={2.5} />
                ) : isPast ? (
                  <span className="block h-0.5 w-2.5 rounded-full bg-current opacity-60" />
                ) : null}
              </span>
            </div>
          );
        })}
      </div>

      {/* Tarcza Serii + postęp do kolejnego kamienia milowego */}
      <div className="flex flex-col gap-3 min-[390px]:flex-row min-[390px]:items-center">
        <span
          className={`inline-flex min-h-[36px] w-fit max-w-full shrink-0 select-none touch-manipulation items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-extrabold font-display ${
            shields > 0
              ? 'bg-[var(--info)]/14 text-[var(--info-text)] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--info)_55%,transparent),0_3px_0_0_color-mix(in_srgb,var(--info)_45%,transparent)]'
              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_3px_0_0_var(--start-edge,var(--border-3d-edge))]'
          }`}
          aria-label={`Tarcze Serii: ${shields} z 2`}
        >
          <Shield
            size={15}
            aria-hidden="true"
            className={shields > 0 ? 'fill-[var(--info)]/25' : undefined}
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
          <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-bold text-[var(--text-secondary)]">
            <span className="min-w-0 break-words">
              {daysToMilestone > 0
                ? `Jeszcze ${daysToMilestone} ${dayLabel(daysToMilestone)} do celu`
                : 'Cel osiągnięty'}
            </span>
            <span className="shrink-0 font-display font-extrabold tabular-nums text-[var(--text-primary)]">
              {days}/{target}
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_1.5px_var(--border-subtle),inset_0_2px_3px_rgb(0_0_0/0.22)]">
            <div
              className="h-full rounded-full bg-[var(--combo-fire)] shadow-[inset_0_-3px_0_0_rgb(0_0_0/0.18),inset_0_2px_0_0_rgb(255_255_255/0.3)] transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${milestonePct}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
