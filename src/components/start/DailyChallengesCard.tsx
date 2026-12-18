'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Check, Coins, Trophy } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { getSubjectAwareChallengeCopy } from '../../data/dailyChallengesPool';
import { TactileButton } from '../ui/TactileButton';
import { STAGGER_ITEM_VARIANTS } from '../../lib/motionPresets';

const TILE_SHADOW =
  'shadow-[inset_0_0_0_1.5px_var(--tile-ring),0_2px_0_0_var(--tile-edge)]';

function getTileTone(claimed: boolean, completed: boolean) {
  if (claimed) {
    return 'bg-[var(--success)]/10 [--tile-ring:var(--success)] [--tile-edge:var(--success-edge)]';
  }
  if (completed) {
    return 'bg-[var(--accent-primary)]/10 [--tile-ring:var(--accent-primary)] [--tile-edge:var(--accent-primary-edge)]';
  }
  return 'bg-[var(--bg-elevated)]/85 [--tile-ring:var(--border-subtle)] [--tile-edge:var(--border-3d-edge)]';
}

const REWARD_BADGE =
  'inline-flex items-center gap-1 rounded-lg bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-extrabold tabular-nums text-[var(--accent-text)] shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_2px_0_0_var(--border-3d-edge)]';

export function DailyChallengesCard() {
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

  return (
    <motion.section
      variants={STAGGER_ITEM_VARIANTS}
      aria-label="Wyzwania na dziś"
      className="min-w-0 rounded-2xl border border-[var(--border-subtle)]/75 bg-[var(--bg-surface)]/70 p-3.5 sm:p-4"
    >
      {/* Mobile & Tablet (< 1440px): podporządkowane karty wyzwań */}
      <div className="min-[1440px]:hidden min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="grid size-8 sm:size-9 shrink-0 place-items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-text)]"
              aria-hidden="true"
            >
              <Trophy className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)]">
                Wyzwania na dziś
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Nowe wyzwania o północy.
              </p>
            </div>
          </div>
          <span className="shrink-0 text-xs font-extrabold font-display tabular-nums text-[var(--accent-text)]">
            {claimedCount}/{totalCount} odebrane
          </span>
        </div>

        <div className="flex flex-col gap-2.5 pb-[2px] min-w-0">
          {state.dailyChallenges.map((ch) => {
            const isCompleted = ch.current >= ch.target;
            const pct = Math.min(100, Math.round((ch.current / ch.target) * 100));
            const copy = getSubjectAwareChallengeCopy(ch, state.activeSubject);

            return (
              <div
                key={ch.challengeId}
                data-state={ch.claimed ? 'claimed' : isCompleted ? 'completed' : 'active'}
                className={`min-w-0 rounded-xl p-3 space-y-2 ${TILE_SHADOW} ${getTileTone(ch.claimed, isCompleted)}`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1 mb-1">
                    <h3 className="min-w-0 flex-1 basis-[8.5rem] text-sm font-bold font-display text-[var(--text-primary)] [overflow-wrap:anywhere]">
                      {copy.title}
                    </h3>
                    <div className="shrink-0 flex items-center gap-2 text-xs font-bold tabular-nums">
                      <span className="text-[var(--text-secondary)]">
                        {ch.current}/{ch.target}
                      </span>
                      <span className={REWARD_BADGE}>
                        <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                        +{ch.rewardCoins}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mb-2 leading-relaxed">
                    {copy.description}
                  </p>

                  {/* Progress bar */}
                  <div className="h-2 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden shadow-[inset_0_1px_2px_rgb(0_0_0/0.25)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCompleted
                          ? 'bg-[var(--success)]'
                          : 'bg-[var(--accent-primary)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {(ch.claimed || isCompleted) && (
                  <div className="flex items-center justify-end">
                    {ch.claimed ? (
                      <div className="min-h-[36px] px-3 rounded-xl bg-[var(--success)]/15 shadow-[inset_0_0_0_1.5px_var(--success)] text-[var(--success-text)] text-xs font-bold font-display inline-flex items-center gap-1.5">
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Odebrane</span>
                      </div>
                    ) : (
                      <TactileButton
                        variant="primary"
                        size="sm"
                        onClick={() => claimDailyChallenge(ch.challengeId)}
                      >
                        <Coins className="w-4 h-4" aria-hidden="true" />
                        <span>Odbierz +{ch.rewardCoins}</span>
                      </TactileButton>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Desktop (>= 1440px): kompaktowe podsumowanie uzupełniające panel boczny */}
      <div className="hidden min-[1440px]:block space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="grid size-8 shrink-0 place-items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-text)]"
              aria-hidden="true"
            >
              <Trophy className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                Wyzwania na dziś
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-bold tabular-nums shrink-0">
            <span className="text-[var(--text-secondary)]">
              Ukończone: <strong className="text-[var(--text-primary)]">{completedCount}/{totalCount}</strong>
            </span>
            <span className="text-[var(--accent-text)]">
              {claimedCount}/{totalCount} odebrane
            </span>
            <span className={REWARD_BADGE}>
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              {claimedCoins}/{totalCoins}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pb-[3px]">
          {state.dailyChallenges.map((ch) => {
            const isCompleted = ch.current >= ch.target;
            const copy = getSubjectAwareChallengeCopy(ch, state.activeSubject);

            return (
              <div
                key={ch.challengeId}
                data-state={ch.claimed ? 'claimed' : isCompleted ? 'completed' : 'active'}
                className={`flex flex-col justify-between gap-2 rounded-xl px-3 py-2.5 ${TILE_SHADOW} ${getTileTone(ch.claimed, isCompleted)}`}
              >
                <p className="text-xs font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                  {copy.title}
                </p>

                <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                  <span className="text-[var(--text-secondary)]">
                    {ch.current}/{ch.target}
                  </span>

                  {ch.claimed ? (
                    <span className="inline-flex items-center gap-1 text-[var(--success-text)]">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Odebrane
                    </span>
                  ) : isCompleted ? (
                    <TactileButton
                      variant="primary"
                      size="sm"
                      onClick={() => claimDailyChallenge(ch.challengeId)}
                      aria-label={`Odbierz ${ch.rewardCoins} monet`}
                      className="shrink-0"
                    >
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      +{ch.rewardCoins}
                    </TactileButton>
                  ) : (
                    <span className={REWARD_BADGE}>
                      <Coins className="w-3 h-3" aria-hidden="true" />
                      +{ch.rewardCoins}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.section>
  );
}
