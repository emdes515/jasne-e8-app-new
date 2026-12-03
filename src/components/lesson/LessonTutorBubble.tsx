'use client';

// src/components/lesson/LessonTutorBubble.tsx
// Pływający przycisk „Zapytaj Lumi” umieszczony w przepływie tuż nad paskiem
// akcji lekcji. Nie jest `position: fixed`, więc nigdy nie zasłania przycisków
// „Dalej” ani „Sprawdź odpowiedź”.

import React from 'react';
import { LumiMascot } from '../mascot/LumiMascot';

interface LessonTutorBubbleProps {
  onOpen: () => void;
  subtitle?: string;
  ariaLabel?: string;
}

export function LessonTutorBubble({
  onOpen,
  subtitle = 'Wyjaśni ten krok',
  ariaLabel = 'Zapytaj Lumi o ten krok lekcji',
}: LessonTutorBubbleProps) {
  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        className="group flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 pl-1 pr-4 text-left shadow-[0_8px_20px_-12px_rgba(0,0,0,0.65)] ring-1 ring-[var(--accent-primary)]/25 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <LumiMascot size="xs" tutorScholarCap decorative mood="supportive" />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-extrabold font-display leading-tight text-[var(--text-primary)]">
            Zapytaj Lumi
          </span>
          <span className="text-[11px] leading-tight text-[var(--text-secondary)]">
            {subtitle}
          </span>
        </span>
      </button>
    </div>
  );
}
