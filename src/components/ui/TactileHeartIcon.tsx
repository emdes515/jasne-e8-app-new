'use client';

import { Heart, HeartCrack } from 'lucide-react';

interface TactileHeartIconProps {
  variant?: 'full' | 'empty' | 'cracked';
  size?: number;
  className?: string;
}

/** Serce z tego samego zestawu ikon co płomień i monety (lucide): full = wypełnione, empty = kontur, cracked = pęknięte. */
export function TactileHeartIcon({ variant = 'full', size = 18, className = '' }: TactileHeartIconProps) {
  if (variant === 'cracked') {
    return <HeartCrack size={size} aria-hidden="true" className={`shrink-0 text-[var(--danger-text)] ${className}`} />;
  }
  return (
    <Heart
      size={size}
      aria-hidden="true"
      className={`shrink-0 ${variant === 'full' ? 'text-[var(--danger-text)] fill-[var(--danger)]' : 'text-[var(--text-secondary)]'} ${className}`}
    />
  );
}
