'use client';

import React from 'react';
import { Crown, Medal, Shield } from 'lucide-react';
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

function podiumCardStyle(tier: PodiumTier, isElevated: boolean, isMe?: boolean) {
  const medalColor = TIER_COLORS[tier];
  const borderColor = isMe
    ? 'var(--accent-primary)'
    : `color-mix(in srgb, ${medalColor} 58%, var(--border-subtle))`;
  const edgeColor = isMe
    ? 'var(--accent-primary-edge)'
    : `color-mix(in srgb, ${medalColor} 62%, var(--border-3d-edge))`;
  const lipHeight = isElevated ? 5 : 4;
  const ambient = isElevated ? '0 12px 22px rgb(0 0 0 / 12%)' : '0 8px 14px rgb(0 0 0 / 8%)';

  return {
    borderColor,
    background: `linear-gradient(155deg, color-mix(in srgb, ${medalColor} ${
      tier === 'gold' ? 20 : 12
    }%, var(--bg-surface)), var(--bg-surface) 74%)`,
    boxShadow: `0 ${lipHeight}px 0 ${edgeColor}, ${ambient}`,
  };
}

function getGridClass(count: number): string {
  if (count === 1) {
    return 'grid grid-cols-1 gap-2.5 sm:max-w-xs sm:mx-auto';
  }
  if (count === 2) {
    return 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:items-end sm:gap-3 sm:max-w-xl sm:mx-auto';
  }
  return 'grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:items-end sm:gap-3';
}

function getPedestalHeightClass(domIndex: number, isElevated: boolean): string {
  if (isElevated) return 'sm:min-h-[244px]';
  if (domIndex === 1) return 'sm:min-h-[212px]';
  return 'sm:min-h-[192px]';
}

export function RankingPodium({ slots, ariaLabel }: RankingPodiumProps) {
  if (slots.length === 0) return null;

  return (
    <section aria-label={ariaLabel} className="space-y-2">
      <ol className={getGridClass(slots.length)}>
        {slots.map((slot) => {
          const { entry, rank, tier, smOrderClass, isElevated, domIndex } = slot;
          const medalColor = TIER_COLORS[tier];
          const cardStyle = podiumCardStyle(tier, isElevated, entry.isMe);
          const heightClass = getPedestalHeightClass(domIndex, isElevated);
          const rankSrLabel = `${rank}. miejsce${entry.isTied ? ', remis' : ''}${
            entry.isMe ? ', Twoje miejsce' : ''
          }`;

          const content = (
            <>
              <span className="sr-only">{rankSrLabel}</span>

              <div className="flex items-center gap-2 sm:flex-col sm:gap-1.5 min-w-0 flex-1 sm:flex-initial sm:w-full">
                <div className="flex items-center gap-1.5 sm:justify-center shrink-0">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold font-display tabular-nums border"
                    style={{
                      color: medalColor,
                      borderColor: `color-mix(in srgb, ${medalColor} 45%, var(--border-subtle))`,
                      background: `color-mix(in srgb, ${medalColor} 14%, var(--bg-canvas))`,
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
                    <span className="hidden sm:inline-flex rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                      Remis
                    </span>
                  )}
                </div>

                <div
                  className={`shrink-0 ${
                    isElevated ? 'sm:scale-110 sm:my-1' : 'sm:my-0.5'
                  }`}
                >
                  <LumiMascot
                    mood={rank === 1 ? 'celebrate' : 'happy'}
                    loadout={entry.loadout}
                    size="xs"
                    decorative
                  />
                </div>

                <div className="min-w-0 flex-1 sm:w-full sm:flex-initial">
                  <div className="flex items-center gap-1.5 min-w-0 sm:justify-center">
                    <span
                      className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)] truncate"
                      title={entry.nickname}
                    >
                      {entry.nickname}
                    </span>
                    {entry.isMe && (
                      <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-extrabold font-display text-[var(--on-accent)] shrink-0">
                        TY
                      </span>
                    )}
                    {entry.isTied && (
                      <span className="sm:hidden rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] shrink-0">
                        Remis
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-secondary)] tabular-nums sm:justify-center">
                    <span className="truncate max-w-full">{entry.metaPrimary}</span>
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

              <div className="shrink-0 text-right sm:w-full sm:text-center sm:rounded-xl sm:border sm:border-[var(--border-subtle)] sm:bg-[var(--bg-canvas)]/75 sm:px-2.5 sm:py-1.5">
                <div
                  className="text-base sm:text-lg font-extrabold font-display tabular-nums leading-tight"
                  style={{ color: medalColor }}
                >
                  {entry.scoreValue}
                </div>
                <div className="text-[10px] font-bold text-[var(--text-secondary)]">
                  {entry.scoreLabel}
                </div>
              </div>
            </>
          );

          const sharedClassName = `w-full min-w-0 rounded-2xl border-2 px-3 py-2.5 sm:px-3.5 sm:pt-3.5 sm:pb-3 flex items-center justify-between gap-2.5 sm:flex-col sm:justify-between sm:text-center ${heightClass}`;

          return (
            <li key={entry.id} className={`min-w-0 ${smOrderClass}`}>
              {entry.onSelect ? (
                <button
                  type="button"
                  onClick={entry.onSelect}
                  style={cardStyle}
                  className={`${sharedClassName} text-left cursor-pointer motion-safe:transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-y-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]`}
                >
                  {content}
                </button>
              ) : (
                <article style={cardStyle} className={sharedClassName}>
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
