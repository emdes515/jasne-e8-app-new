'use client';

import React, { useId, useState } from 'react';
import { motion } from 'motion/react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import {
  JASNE_YELLOW,
  MARK_ARC,
  MARK_BODY,
  MARK_STROKE,
  MARK_THREADS,
  MARK_TIP,
  MARK_VIEWBOX,
  WORD_PATH,
  WORD_VIEWBOX,
} from './jasneLogoPaths';

export type BulbAnimationMode = 'none' | 'subtle' | 'ignition' | 'loading';

export interface JasneBulbMarkProps {
  /** Wysokość znaku w px (szerokość wynika z proporcji logo). */
  size?: number;
  animated?: BulbAnimationMode;
  /** Każda zmiana wartości rysuje łuk od nowa (kliknięcie / najechanie). */
  sparkTrigger?: number;
  className?: string;
}

/** Żarówka z logo „Jasne.”. Jedyny ruch: rysowanie wewnętrznego łuku. */
export function JasneBulbMark({
  size = 36,
  animated = 'subtle',
  sparkTrigger = 0,
  className = '',
}: JasneBulbMarkProps) {
  const gradientId = `jasne-arc-${useId().replace(/:/g, '')}`;
  const prefersReduced = useHydrationSafeReducedMotion();
  const mode: BulbAnimationMode = prefersReduced ? 'none' : animated;
  const drawsArc = mode === 'loading' || mode === 'ignition' || (mode !== 'none' && sparkTrigger > 0);
  const { x, y, w, h } = MARK_VIEWBOX;

  return (
    <svg
      width={Math.round((size * w) / h)}
      height={size}
      viewBox={`${x} ${y} ${w} ${h}`}
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="400" y1="0" x2="760" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E1B43F" />
          <stop offset="0.5" stopColor="#F7E28F" />
          <stop offset="1" stopColor="#F6DC6F" />
        </linearGradient>
      </defs>
      <g strokeWidth={MARK_STROKE} strokeLinecap="round" strokeLinejoin="round">
        <path d={MARK_BODY} stroke={JASNE_YELLOW} />
        <motion.path
          key={sparkTrigger}
          d={MARK_ARC}
          stroke={`url(#${gradientId})`}
          initial={drawsArc ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={
            mode === 'loading'
              ? { duration: 0.9, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', repeatDelay: 0.25 }
              : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
          }
        />
        <path d={MARK_THREADS} stroke={JASNE_YELLOW} />
        <path d={MARK_TIP} fill={JASNE_YELLOW} />
      </g>
    </svg>
  );
}

export interface JasneWordmarkProps {
  /** Wysokość napisu w px. */
  height?: number;
  className?: string;
}

/** Napis „Jasne.” z logo. */
export function JasneWordmark({ height = 22, className = '' }: JasneWordmarkProps) {
  const { x, y, w, h } = WORD_VIEWBOX;
  return (
    <svg
      width={Math.round((height * w) / h)}
      height={height}
      viewBox={`${x} ${y} ${w} ${h}`}
      role="img"
      aria-label="Jasne."
      className={`block shrink-0 ${className}`}
    >
      <path d={WORD_PATH} fill={JASNE_YELLOW} fillRule="evenodd" />
    </svg>
  );
}

export interface JasneLogoProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: 'none' | 'subtle' | 'ignition';
  showSubtitle?: boolean;
  interactive?: boolean;
  onClick?: () => void;
  className?: string;
}

const LOGO_SIZE_MAP = {
  sm: { mark: 36, word: 22, subtitleClass: 'text-[10px]', gapClass: 'gap-2' },
  md: { mark: 46, word: 26, subtitleClass: 'text-[11px]', gapClass: 'gap-2.5' },
  lg: { mark: 56, word: 34, subtitleClass: 'text-xs', gapClass: 'gap-3' },
} as const;

/** Poziomy układ logo „Jasne.”: żarówka + napis. */
export function JasneLogo({
  size = 'md',
  animated = 'subtle',
  showSubtitle = false,
  interactive = false,
  onClick,
  className = '',
}: JasneLogoProps) {
  const [sparkTrigger, setSparkTrigger] = useState(0);
  const cfg = LOGO_SIZE_MAP[size];
  const triggerSpark = () => setSparkTrigger((t) => t + 1);

  const content = (
    <span className={`inline-flex items-center ${cfg.gapClass}`}>
      <JasneBulbMark size={cfg.mark} animated={animated} sparkTrigger={sparkTrigger} />
      <span className="flex flex-col items-start text-left">
        <JasneWordmark height={cfg.word} />
        {showSubtitle && (
          <span className={`font-medium text-[var(--text-secondary)] mt-1 ${cfg.subtitleClass}`}>
            Egzamin ósmoklasisty
          </span>
        )}
      </span>
    </span>
  );

  if (!interactive) {
    return <div className={`inline-flex items-center ${className}`}>{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={() => {
        triggerSpark();
        onClick?.();
      }}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') triggerSpark(); }}
      aria-label="Jasne."
      className={`inline-flex items-center min-h-[44px] rounded-md cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${className}`}
    >
      {content}
    </button>
  );
}
