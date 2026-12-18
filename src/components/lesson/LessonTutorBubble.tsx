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
    <div className="flex min-w-0 max-w-full justify-end">
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        className="group flex min-h-[52px] min-w-0 max-w-full cursor-pointer touch-manipulation items-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 pl-1 pr-4 text-left shadow-[0_3px_0_0_var(--border-3d-edge),0_8px_20px_-12px_rgba(0,0,0,0.65)] ring-1 ring-[var(--accent-primary)]/25 transition-[translate,box-shadow] duration-150 ease-out hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] motion-safe:active:translate-y-[1px] motion-safe:active:shadow-[0_2px_0_0_var(--border-3d-edge),0_6px_14px_-10px_rgba(0,0,0,0.6)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <LumiMascot size="xs" tutorScholarCap decorative mood="supportive" />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-extrabold font-display leading-tight text-[var(--text-primary)]">
            Zapytaj Lumi
          </span>
          <span className="text-[11px] leading-tight text-[var(--text-secondary)] [overflow-wrap:anywhere]">
            {subtitle}
          </span>
        </span>
      </button>
    </div>
  );
}
