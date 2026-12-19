'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Check, Coins, Trophy } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  getSubjectAwareChallengeCopy,
  getWeeklyExamGoals,
} from '../../data/dailyChallengesPool';
import { triggerHaptic } from '../../lib/haptics';
import type { DailyChallengeKind, NavTabId } from '../../types/domain';
import { TactileButton } from '../ui/TactileButton';
import { STAGGER_ITEM_VARIANTS } from '../../lib/motionPresets';

export type ChallengeDestination = Extract<NavTabId, 'learn' | 'games' | 'exam' | 'vault'>;

export interface DailyChallengesCardProps {
  /** Przenosi ucznia do zakładki powiązanej z wyzwaniem (jedno dotknięcie). */
  onNavigate?: (destination: ChallengeDestination) => void;
}

const CHALLENGE_DESTINATION: Record<
  DailyChallengeKind,
  { tab: ChallengeDestination; label: string }
> = {
  complete_lesson: { tab: 'learn', label: 'Nauka' },
  sprint_5_in_row: { tab: 'learn', label: 'Nauka' },
  save_task: { tab: 'learn', label: 'Nauka' },
  open_task_ai: { tab: 'learn', label: 'Nauka' },
  complete_mini_exam: { tab: 'exam', label: 'Egzamin' },
  exam_80_percent: { tab: 'exam', label: 'Egzamin' },
  practice_3_tasks: { tab: 'vault', label: 'Powtórki' },
  complete_game_round: { tab: 'games', label: 'Gry' },
};

/** Ten sam panel Tactile 3D co pozostałe sekcje ekranu Start. */
const PANEL =
  'rounded-[22px] bg-[var(--bg-surface)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_5px_0_0_var(--start-edge,var(--border-3d-edge)),0_18px_30px_-20px_var(--start-ambient,rgb(0_0_0/0.45))]';

const START_BUTTON =
  'inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-extrabold font-display text-[var(--on-accent)] touch-manipulation select-none cursor-pointer shadow-[inset_0_2px_0_0_rgb(255_255_255/0.3),0_4px_0_0_var(--accent-primary-edge)] transition-[box-shadow,translate] duration-100 active:translate-y-[3px] active:shadow-[inset_0_2px_0_0_rgb(255_255_255/0.3),0_1px_0_0_var(--accent-primary-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] motion-reduce:transition-none motion-reduce:active:translate-y-0';

const TILE_SHADOW =
  'shadow-[inset_0_0_0_2px_var(--tile-ring),0_4px_0_0_var(--tile-edge)]';

function getTileTone(claimed: boolean, completed: boolean) {
  if (claimed) {
    return 'bg-[var(--success)]/10 [--tile-ring:color-mix(in_srgb,var(--success)_70%,transparent)] [--tile-edge:var(--success-edge)]';
  }
  if (completed) {
    return 'bg-[var(--accent-primary)]/12 [--tile-ring:var(--accent-primary)] [--tile-edge:var(--accent-primary-edge)]';
  }
  return 'bg-[var(--bg-elevated)] [--tile-ring:var(--border-subtle)] [--tile-edge:var(--start-edge,var(--border-3d-edge))]';
}

const REWARD_BADGE =
  'inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)]/16 px-2 py-0.5 font-display text-xs font-extrabold tabular-nums text-[var(--accent-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--accent-primary)_55%,transparent)]';

const CHUNKY_TRACK =
  'h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_1px_var(--border-subtle),inset_0_2px_3px_rgb(0_0_0/0.22)]';
const CHUNKY_FILL =
  'h-full rounded-full shadow-[inset_0_-2px_0_0_rgb(0_0_0/0.16),inset_0_2px_0_0_rgb(255_255_255/0.3)] transition-[width] duration-300 motion-reduce:transition-none';

function WeeklyMomentum({ compact }: { compact?: boolean }) {
  const { state } = useAppState();
  const goals = getWeeklyExamGoals(state.currentPlayerDay, state.examHistory);
  const current = goals.reduce((sum, g) => sum + g.current, 0);
  const target = goals.reduce((sum, g) => sum + g.target, 0);
  const allDone = current >= target;

  return (
    <div
      data-testid="weekly-momentum"
      role="group"
      aria-label={`Cele tygodnia: ${current} z ${target}`}
      className={`min-w-0 rounded-2xl bg-[var(--bg-canvas)]/60 shadow-[inset_0_0_0_1.5px_var(--border-subtle)] ${
        compact ? 'px-3 py-2.5' : 'px-3.5 py-3'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className="font-display font-extrabold text-[var(--text-primary)]">Cele tygodnia</span>
        <span
          className={`font-display tabular-nums font-extrabold ${
            allDone ? 'text-[var(--success-text)]' : 'text-[var(--accent-text)]'
          }`}
        >
          {current}/{target}
        </span>
      </div>
      <div className="mt-2 flex gap-1.5" aria-hidden="true">
        {goals.flatMap((goal) =>
          Array.from({ length: goal.target }, (_, i) => (
            <span
              key={`${goal.title}-${i}`}
              className={`h-2.5 min-w-0 flex-1 rounded-full ${
                i < goal.current
                  ? allDone
                    ? 'bg-[var(--success)] shadow-[inset_0_-2px_0_0_rgb(0_0_0/0.16)]'
                    : 'bg-[var(--accent-primary)] shadow-[inset_0_-2px_0_0_rgb(0_0_0/0.16)]'
                  : 'bg-[var(--bg-elevated)] shadow-[inset_0_1px_2px_rgb(0_0_0/0.25),inset_0_0_0_1px_var(--border-subtle)]'
              }`}
            />
          ))
        )}
      </div>
      {!compact && (
        <ul className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]">
          {goals.map((goal) => (
            <li key={goal.title} className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 [overflow-wrap:anywhere]">{goal.title}</span>
              <span className="shrink-0 font-display font-extrabold tabular-nums text-[var(--text-primary)]">
                {goal.current}/{goal.target}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChallengesHeading({ claimedCount, totalCount }: { claimedCount: number; totalCount: number }) {
  const allClaimed = totalCount > 0 && claimedCount >= totalCount;
  return (
    <div className="flex items-center gap-3 min-w-0">
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${
          allClaimed
            ? 'bg-[var(--success)] text-[var(--on-success)] shadow-[inset_0_2px_0_0_rgb(255_255_255/0.22),0_3px_0_0_var(--success-edge)]'
            : 'bg-[var(--accent-primary)]/16 text-[var(--accent-text)] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--accent-primary)_60%,transparent),0_3px_0_0_var(--accent-primary-edge)]'
        }`}
        aria-hidden="true"
      >
        <Trophy size={18} strokeWidth={2.5} />
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-base sm:text-lg font-extrabold tracking-[-0.015em] text-[var(--text-primary)]">
          Wyzwania na dziś
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">Nowe wyzwania o północy.</p>
      </div>
    </div>
  );
}

export function DailyChallengesCard({ onNavigate }: DailyChallengesCardProps = {}) {
  const { state, claimDailyChallenge } = useAppState();
  const totalCount = state.dailyChallenges.length;
  const claimedCount = state.dailyChallenges.filter((c) => c.claimed).length;
  const completedCount = state.dailyChallenges.filter(
    (c) => c.current >= c.target || c.claimed
  ).length;
  const totalCoins = state.dailyChallenges.reduce((sum, c) => sum + c.rewardCoins, 0);
  const claimedCoins = state.dailyChallenges.reduce(
    (sum, c) => (c.claimed ? sum + c.rewardCoins : sum),
    0
  );

  const handleClaim = (challengeId: string) => {
    triggerHaptic('tap');
    claimDailyChallenge(challengeId);
  };

  return (
    <motion.section
      variants={STAGGER_ITEM_VARIANTS}
      aria-label="Wyzwania na dziś"
      className={`min-w-0 p-4 sm:p-5 ${PANEL}`}
    >
      {/* Mobile & Tablet (< 1440px): podporządkowane karty wyzwań */}
      <div className="min-[1440px]:hidden min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
          <ChallengesHeading claimedCount={claimedCount} totalCount={totalCount} />
          <span className="shrink-0 rounded-xl bg-[var(--bg-elevated)] px-2.5 py-1 font-display text-xs font-extrabold tabular-nums text-[var(--accent-text)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
            {claimedCount}/{totalCount} odebrane
          </span>
        </div>

        <div className="flex min-w-0 flex-col gap-3 pb-1">
          {state.dailyChallenges.map((ch) => {
            const isCompleted = ch.current >= ch.target;
            const pct = Math.min(100, Math.round((ch.current / ch.target) * 100));
            const copy = getSubjectAwareChallengeCopy(ch, state.activeSubject);
            const destination = CHALLENGE_DESTINATION[ch.kind];

            return (
              <div
                key={ch.challengeId}
                data-state={ch.claimed ? 'claimed' : isCompleted ? 'completed' : 'active'}
                className={`min-w-0 space-y-2.5 rounded-2xl p-3.5 ${TILE_SHADOW} ${getTileTone(ch.claimed, isCompleted)}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 flex-1 font-display text-sm font-extrabold leading-snug text-[var(--text-primary)] [overflow-wrap:anywhere]">
                    {copy.title}
                  </h3>
                  <span className={`shrink-0 ${REWARD_BADGE}`}>
                    <Coins className="size-3.5" aria-hidden="true" />+{ch.rewardCoins}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                  {copy.description}
                </p>

                <div className="flex items-center gap-2.5">
                  <div className={CHUNKY_TRACK}>
                    <div
                      className={`${CHUNKY_FILL} ${
                        isCompleted ? 'bg-[var(--success)]' : 'bg-[var(--accent-primary)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="shrink-0 font-display text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                    {ch.current}/{ch.target}
                  </span>
                </div>

                {!ch.claimed && !isCompleted && onNavigate && (
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="min-w-0 text-xs font-bold text-[var(--text-secondary)]">
                      {destination.label}
                    </span>
                    <button
                      type="button"
                      className={START_BUTTON}
                      aria-label={`Zacznij: ${copy.title}. Przejdź do zakładki ${destination.label}`}
                      onClick={() => onNavigate(destination.tab)}
                    >
                      Zacznij
                    </button>
                  </div>
                )}

                {(ch.claimed || isCompleted) && (
                  <div className="flex items-center justify-end pt-0.5">
                    {ch.claimed ? (
                      <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--success)]/15 px-3 font-display text-xs font-extrabold text-[var(--success-text)] shadow-[inset_0_0_0_1.5px_var(--success)]">
                        <Check className="size-4" strokeWidth={3} aria-hidden="true" />
                        <span>Odebrane</span>
                      </div>
                    ) : (
                      <TactileButton
                        variant="primary"
                        size="sm"
                        onClick={() => handleClaim(ch.challengeId)}
                      >
                        <Coins className="size-4" aria-hidden="true" />
                        <span>Odbierz +{ch.rewardCoins}</span>
                      </TactileButton>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <WeeklyMomentum />
        </div>
      </div>

      {/* Desktop (>= 1440px): kompaktowe podsumowanie uzupełniające panel boczny */}
      <div className="hidden min-[1440px]:block space-y-4">
        <div className="flex items-center justify-between gap-3">
          <ChallengesHeading claimedCount={claimedCount} totalCount={totalCount} />

          <div className="flex shrink-0 items-center gap-3 text-xs font-bold tabular-nums">
            <span className="text-[var(--text-secondary)]">
              Ukończone:{' '}
              <strong className="font-display font-extrabold text-[var(--text-primary)]">
                {completedCount}/{totalCount}
              </strong>
            </span>
            <span className="font-display font-extrabold text-[var(--accent-text)]">
              {claimedCount}/{totalCount} odebrane
            </span>
            <span className={REWARD_BADGE}>
              <Coins className="size-3.5" aria-hidden="true" />
              {claimedCoins}/{totalCoins}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 pb-1">
          {state.dailyChallenges.map((ch) => {
            const isCompleted = ch.current >= ch.target;
            const pct = Math.min(100, Math.round((ch.current / ch.target) * 100));
            const copy = getSubjectAwareChallengeCopy(ch, state.activeSubject);
            const destination = CHALLENGE_DESTINATION[ch.kind];

            return (
              <div
                key={ch.challengeId}
                data-state={ch.claimed ? 'claimed' : isCompleted ? 'completed' : 'active'}
                className={`flex flex-col justify-between gap-2.5 rounded-2xl p-3 ${TILE_SHADOW} ${getTileTone(ch.claimed, isCompleted)}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 font-display text-xs font-extrabold leading-snug text-[var(--text-primary)] line-clamp-2">
                    {copy.title}
                  </p>
                  {!ch.claimed && !isCompleted && (
                    <span className={`shrink-0 ${REWARD_BADGE}`}>
                      <Coins className="size-3" aria-hidden="true" />+{ch.rewardCoins}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className={CHUNKY_TRACK}>
                    <div
                      className={`${CHUNKY_FILL} ${
                        isCompleted ? 'bg-[var(--success)]' : 'bg-[var(--accent-primary)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="shrink-0 font-display text-[11px] font-extrabold tabular-nums text-[var(--text-secondary)]">
                    {ch.current}/{ch.target}
                  </span>
                </div>

                {ch.claimed ? (
                  <span className="inline-flex min-h-[44px] items-center justify-center gap-1 font-display text-xs font-extrabold text-[var(--success-text)]">
                    <Check className="size-4" strokeWidth={3} aria-hidden="true" />
                    Odebrane
                  </span>
                ) : isCompleted ? (
                  <TactileButton
                    variant="primary"
                    size="sm"
                    onClick={() => handleClaim(ch.challengeId)}
                    aria-label={`Odbierz ${ch.rewardCoins} monet`}
                    className="w-full"
                  >
                    <Coins className="size-4" aria-hidden="true" />+{ch.rewardCoins}
                  </TactileButton>
                ) : onNavigate ? (
                  <button
                    type="button"
                    className={`${START_BUTTON} w-full`}
                    aria-label={`Zacznij: ${copy.title}. Przejdź do zakładki ${destination.label}`}
                    onClick={() => onNavigate(destination.tab)}
                  >
                    Zacznij
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
        <WeeklyMomentum compact />
      </div>
    </motion.section>
  );
}
