'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Check, Coins } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { TactileButton } from '../ui/TactileButton';
import { STAGGER_ITEM_VARIANTS } from '../../lib/motionPresets';

export function DailyChallengesCard() {
  const { state, claimDailyChallenge } = useAppState();
  const claimedCount = state.dailyChallenges.filter((c) => c.claimed).length;

  return (
    <motion.section
      variants={STAGGER_ITEM_VARIANTS}
      aria-label="Wyzwania na dziś"
      className="study-panel p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">

          <div>
            <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
              Wyzwania na dziś
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Nowe wyzwania o północy.
            </p>
          </div>
        </div>
        <span className="text-xs font-extrabold font-display tabular-nums text-[var(--accent-text)]">
          {claimedCount}/3 odebrane
        </span>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {state.dailyChallenges.map((ch) => {
          const isCompleted = ch.current >= ch.target;
          const pct = Math.min(100, Math.round((ch.current / ch.target) * 100));

          return (
            <div
              key={ch.challengeId}
              className="py-3 first:pt-0 last:pb-0 space-y-2"
            >
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <h3 className="text-sm font-bold font-display text-[var(--text-primary)]">
                    {ch.title}
                  </h3>
                  <div className="shrink-0 flex items-center gap-2 text-xs font-bold tabular-nums">
                    <span className="text-[var(--text-secondary)]">
                      {ch.current}/{ch.target}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--accent-text)]">
                      <Coins className="w-3.5 h-3.5" />
                      +{ch.rewardCoins}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mb-2 leading-relaxed">
                  {ch.description}
                </p>

                {/* Progress bar */}
                <div className="h-2 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden">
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
                    <div className="min-h-[36px] px-3 rounded-xl bg-[var(--success)]/15 border border-[var(--success)] text-[var(--success-text)] text-xs font-bold font-display inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4" />
                      <span>Odebrane</span>
                    </div>
                  ) : (
                    <TactileButton
                      variant="primary"
                      size="sm"
                      onClick={() => claimDailyChallenge(ch.challengeId)}
                    >
                      <Coins className="w-4 h-4" />
                      <span>Odbierz +{ch.rewardCoins}</span>
                    </TactileButton>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}
