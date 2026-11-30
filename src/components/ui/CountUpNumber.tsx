'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

interface CountUpNumberProps {
  value: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function CountUpNumber({
  value,
  durationMs = 600,
  prefix = '',
  suffix = '',
  className = '',
}: CountUpNumberProps) {
  const prefersReduced = useReducedMotion();

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {prefersReduced || durationMs <= 0 ? value : <AnimatedNumber value={value} durationMs={durationMs} />}
      {suffix}
    </span>
  );
}

function AnimatedNumber({ value, durationMs }: { value: number; durationMs: number }) {
  const [displayValue, setDisplayValue] = useState(value);
  const lastValue = useRef(value);

  useEffect(() => {
    let rafId: number;
    const startVal = lastValue.current;
    const diff = value - startVal;
    if (diff === 0) return;

    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = progress === 1 ? value : Math.round(startVal + diff * eased);
      lastValue.current = nextValue;
      setDisplayValue(nextValue);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return displayValue;
}
