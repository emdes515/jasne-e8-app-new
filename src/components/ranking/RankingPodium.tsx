'use client';

import React from 'react';
import { Crown, Medal, Shield } from 'lucide-react';
import { triggerHaptic } from '../../lib/haptics';
import type { LumiLoadout } from '../../types/domain';
import { LumiMascot } from '../mascot/LumiMascot';
import type { PodiumSlot, PodiumTier } from './rankingBoard';

export interface PodiumDisplayItem {
  id: string;
  rank: number;
  isTied?: boolean;
  nickname: string;
  loadout: LumiLoadout;
  isMe?: boolean;
  isMasked?: boolean;
  scoreValue: number | string;
  scoreLabel: string;
  metaPrimary: string;
  onSelect?: () => void;
}

interface RankingPodiumProps {
  slots: Array<PodiumSlot<PodiumDisplayItem>>;
  ariaLabel: string;
}

const TIER_COLORS: Record<PodiumTier, string> = {
  gold: 'var(--medal-gold)',
  silver: 'var(--medal-silver)',
  bronze: 'var(--medal-bronze)',
};

const TIER_RANK_TEXT: Record<PodiumTier, string> = {
  gold: 'Złote podium',
  silver: 'Srebrne podium',
  bronze: 'Brązowe podium',
};

const TIER_PEDESTAL_LABEL: Record<PodiumTier, string> = {
  gold: 'Lider',
  silver: '2. stopień',
  bronze: '3. stopień',
};

function sanitizeSeparator(text: string): string {
  return text.replace(/\s*[\u00b7\u2022\u2014\u2013]\s*/g, ', ').trim();
}

function podiumCssVars(
  tier: PodiumTier,
  isMe?: boolean
): React.CSSProperties {
  const medalColor = TIER_COLORS[tier];
  const ring = isMe
    ? 'var(--accent-primary)'
    : `color-mix(in srgb, ${medalColor} 64%, var(--border-subtle))`;
  const edge = isMe
    ? 'var(--accent-primary-edge)'
    : `color-mix(in srgb, ${medalColor} 58%, var(--rank-edge, var(--border-3d-edge)))`;
  const tintStrength = tier === 'gold' ? 22 : tier === 'silver' ? 14 : 15;
  const background = isMe
    ? `linear-gradient(165deg, color-mix(in srgb, var(--accent-primary) 20%, var(--bg-surface)) 0%, color-mix(in srgb, ${medalColor} 10%, var(--bg-surface)) 46%, var(--bg-surface) 88%)`
    : `linear-gradient(165deg, color-mix(in srgb, ${medalColor} ${tintStrength}%, var(--bg-surface)) 0%, var(--bg-surface) 68%)`;

  return {
    ['--pod-ring' as string]: ring,
    ['--pod-edge' as string]: edge,
    ['--pod-medal' as string]: medalColor,
    background,
  };
}

function getGridClass(count: number): string {
  if (count === 1) {
    return 'grid grid-cols-1 gap-3 sm:max-w-xs sm:mx-auto pb-2';
  }
  if (count === 2) {
    return 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end sm:gap-3.5 sm:max-w-xl sm:mx-auto pb-2';
  }
  return 'grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end sm:gap-3.5 pb-2';
}

function getPedestalHeightClass(domIndex: number, isElevated: boolean): string {
  if (isElevated) return 'sm:min-h-[268px]';
  if (domIndex === 1) return 'sm:min-h-[228px]';
  return 'sm:min-h-[204px]';
}

export function RankingPodium({ slots, ariaLabel }: RankingPodiumProps) {
  if (slots.length === 0) return null;

  return (
    <section aria-label={ariaLabel} className="space-y-2.5">
      <ol className={getGridClass(slots.length)}>
        {slots.map((slot) => {
          const { entry, rank, tier, smOrderClass, isElevated, domIndex } = slot;
          const medalColor = TIER_COLORS[tier];
          const cardVars = podiumCssVars(tier, entry.isMe);
          const heightClass = getPedestalHeightClass(domIndex, isElevated);
          const cleanMeta = sanitizeSeparator(entry.metaPrimary);
          const rankSrLabel = `${rank}. miejsce${entry.isTied ? ', remis' : ''}${
            entry.isMe ? ', Twoje miejsce' : ''
          }`;

          const content = (
            <>
              <span className="sr-only">{rankSrLabel}</span>

              <div className="flex items-center gap-2.5 sm:flex-col sm:gap-2 min-w-0 flex-1 sm:flex-initial sm:w-full">
                {/* Rank Crest */}
                <div className="flex items-center gap-1.5 sm:justify-center shrink-0">
                  <span
                    className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-extrabold font-display tabular-nums"
                    style={{
                      color: medalColor,
                      background: `color-mix(in srgb, ${medalColor} 16%, var(--bg-canvas))`,
                      boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${medalColor} 58%, var(--border-subtle)), 0 2px 0 0 color-mix(in srgb, ${medalColor} 45%, var(--rank-edge, var(--border-3d-edge)))`,
                    }}
                    title={TIER_RANK_TEXT[tier]}
                  >
                    {rank === 1 ? (
                      <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Medal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>#{rank}</span>
                  </span>

                  {entry.isTied && (
                    <span className="hidden sm:inline-flex rounded-lg bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                      Remis
                    </span>
                  )}
                </div>

                {/* Mascot Pedestal Frame */}
                <div
                  className={`shrink-0 grid place-items-center rounded-2xl bg-[var(--bg-canvas)]/75 p-0.5 ${
                    isElevated
                      ? 'sm:size-[68px] sm:my-1'
                      : 'sm:size-[56px] sm:my-0.5'
                  }`}
                  style={{
                    boxShadow: `inset 0 0 0 2px color-mix(in srgb, ${
                      entry.isMe ? 'var(--accent-primary)' : medalColor
                    } 52%, var(--border-subtle)), 0 3px 0 0 color-mix(in srgb, ${
                      entry.isMe ? 'var(--accent-primary)' : medalColor
                    } 38%, var(--rank-edge, var(--border-3d-edge)))`,
                  }}
                >
                  <div className={isElevated ? 'sm:scale-110' : undefined}>
                    <LumiMascot
                      mood={rank === 1 ? 'celebrate' : 'happy'}
                      loadout={entry.loadout}
                      size="xs"
                      decorative
                    />
                  </div>
                </div>

                {/* Nickname & Meta */}
                <div className="min-w-0 flex-1 sm:w-full sm:flex-initial">
                  <div className="flex flex-wrap items-center gap-1 min-w-0 sm:justify-center">
                    <span
                      className={`font-extrabold font-display text-[var(--text-primary)] truncate [overflow-wrap:anywhere] ${
                        isElevated ? 'text-sm sm:text-[1.0625rem] leading-tight' : 'text-sm sm:text-base leading-tight'
                      }`}
                      title={entry.nickname}
                    >
                      {entry.nickname}
                    </span>
                    {entry.isMe && (
                      <span className="rounded-lg bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-extrabold font-display text-[var(--on-accent)] shrink-0 shadow-[0_1.5px_0_0_var(--accent-primary-edge)]">
                        TY
                      </span>
                    )}
                    {entry.isTied && (
                      <span className="sm:hidden rounded-lg bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] shrink-0 shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                        Remis
                      </span>
                    )}
                  </div>

                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-[var(--text-secondary)] tabular-nums sm:justify-center">
                    <span className="truncate max-w-full">{cleanMeta}</span>
                    {entry.isMasked && (
                      <span
                        className="inline-flex items-center gap-0.5 text-[10px] text-[var(--text-secondary)] shrink-0"
                        title="Profil chroniony"
                      >
                        <Shield className="w-3 h-3" aria-hidden="true" />
                        <span className="sr-only">Profil chroniony</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Recessed Score Plinth */}
              <div
                className={`shrink-0 rounded-2xl bg-[var(--bg-canvas)]/80 px-2.5 py-1.5 text-right sm:w-full sm:text-center sm:px-3 ${
                  isElevated ? 'sm:py-2.5' : 'sm:py-2'
                }`}
                style={{
                  boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${medalColor} 36%, var(--border-subtle)), inset 0 2px 3px rgb(0 0 0 / 0.16)`,
                }}
              >
                <div
                  className={`font-extrabold font-display tabular-nums leading-none whitespace-nowrap ${
                    isElevated ? 'text-base sm:text-xl' : 'text-base sm:text-lg'
                  }`}
                  style={{ color: medalColor }}
                >
                  {entry.scoreValue}
                </div>
                <div className="mt-0.5 text-[10px] font-bold text-[var(--text-secondary)] whitespace-nowrap">
                  {entry.scoreLabel}
                </div>
                <div
                  className="hidden sm:block mt-1 pt-1 border-t border-dashed border-[var(--border-subtle)] text-[10px] font-extrabold font-display text-[var(--text-secondary)]"
                  aria-hidden="true"
                >
                  {TIER_PEDESTAL_LABEL[tier]}
                </div>
              </div>
            </>
          );

          const elevatedRestShadow =
            'shadow-[inset_0_0_0_2px_var(--pod-ring),inset_0_3px_0_0_rgb(255_255_255/0.09),0_7px_0_0_var(--pod-edge),0_22px_34px_-18px_color-mix(in_srgb,var(--pod-medal)_38%,transparent),0_16px_26px_-18px_var(--rank-ambient,rgb(0_0_0/0.48))]';
          const baseRestShadow =
            'shadow-[inset_0_0_0_2px_var(--pod-ring),inset_0_3px_0_0_rgb(255_255_255/0.07),0_5px_0_0_var(--pod-edge),0_16px_26px_-18px_var(--rank-ambient,rgb(0_0_0/0.42))]';
          const restShadow = isElevated ? elevatedRestShadow : baseRestShadow;
          const activeShadow = isElevated
            ? 'active:shadow-[inset_0_0_0_2px_var(--pod-ring),inset_0_2px_0_0_rgb(255_255_255/0.05),0_2px_0_0_var(--pod-edge),0_8px_16px_-12px_var(--rank-ambient,rgb(0_0_0/0.35))]'
            : 'active:shadow-[inset_0_0_0_2px_var(--pod-ring),inset_0_2px_0_0_rgb(255_255_255/0.05),0_1px_0_0_var(--pod-edge),0_8px_14px_-12px_var(--rank-ambient,rgb(0_0_0/0.32))]';

          const interactiveClassName = `min-h-[44px] touch-manipulation select-none text-left cursor-pointer ${restShadow} transition-[transform,box-shadow] duration-100 hover:-translate-y-0.5 active:translate-y-[2px] ${activeShadow} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:translate-y-0`;

          const staticClassName = restShadow;

          const sharedClassName = `w-full min-w-0 rounded-[22px] px-3 py-2.5 sm:px-3.5 sm:pt-4 sm:pb-3.5 flex items-center justify-between gap-2 sm:flex-col sm:justify-between sm:text-center ${heightClass}`;

          return (
            <li key={entry.id} className={`min-w-0 ${smOrderClass}`}>
              {entry.onSelect ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    entry.onSelect?.();
                  }}
                  style={cardVars}
                  className={`${sharedClassName} ${interactiveClassName}`}
                >
                  {content}
                </button>
              ) : (
                <article style={cardVars} className={`${sharedClassName} ${staticClassName}`}>
                  {content}
                </article>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
