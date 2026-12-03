'use client';

// src/components/lesson/GlobalLumiTutorHost.tsx
// Globalny punkt wejścia do czatu Lumi w trybie ogólnym (`stage="general"`).
// Zgodnie z twardą regułą anty-ściągawkową AC-X4 jest całkowicie ukryty i odmontowany,
// gdy `focusMode === true` (w trakcie egzaminu oraz aktywnej lekcji).

import React from 'react';
import { useAppState } from '../../context/AppStateContext';
import {
  getGeneralChatContext,
  getGeneralChatFreeHint,
  getLessonChatSubjectLabel,
  shouldShowGlobalLumiTutor,
} from '../../lib/lessonChat';
import { LumiMascot } from '../mascot/LumiMascot';
import { LessonTutorChatSheet } from './LessonTutorChatSheet';
import { useLessonChatAccess } from './useLessonChatAccess';

interface GlobalLumiTutorHostProps {
  focusMode: boolean;
  isDirectGameSession?: boolean;
  /** Na `>= 1440px` widoki Start i Nauka mają własny przycisk w `DesktopCompanionPanel`. */
  hasDesktopCompanionTrigger?: boolean;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

export function GlobalLumiTutorHost({
  focusMode,
  isDirectGameSession = false,
  hasDesktopCompanionTrigger = false,
  open,
  onOpen,
  onClose,
}: GlobalLumiTutorHostProps) {
  const { state, playSound } = useAppState();
  const tutorAccess = useLessonChatAccess();

  if (!shouldShowGlobalLumiTutor({ focusMode, isDirectGameSession })) {
    return null;
  }

  const subjectLabel = getLessonChatSubjectLabel(state.activeSubject);

  return (
    <>
      <div
        className={`pointer-events-none fixed right-[max(0.875rem,env(safe-area-inset-right))] sm:right-5 bottom-[calc(76px+env(safe-area-inset-bottom))] lg:bottom-6 z-20 ${
          hasDesktopCompanionTrigger ? 'min-[1440px]:hidden' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => {
            playSound('tap');
            onOpen();
          }}
          aria-haspopup="dialog"
          aria-label={`Zapytaj Lumi — tryb ogólny E8 (${subjectLabel})`}
          className="pointer-events-auto flex min-h-[48px] min-w-[48px] cursor-pointer items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 pl-1.5 pr-3.5 text-left shadow-[0_10px_24px_-12px_rgba(0,0,0,0.6)] ring-1 ring-[var(--accent-primary)]/25 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
          <LumiMascot size="xs" tutorScholarCap decorative mood="supportive" />
          <span className="flex min-w-0 flex-col">
            <span className="text-xs sm:text-sm font-extrabold font-display leading-tight text-[var(--text-primary)]">
              Zapytaj Lumi
            </span>
            <span className="hidden min-[360px]:block text-[10px] leading-tight text-[var(--text-secondary)]">
              {subjectLabel} · E8
            </span>
          </span>
        </button>
      </div>

      <LessonTutorChatSheet
        open={open}
        onClose={onClose}
        context={getGeneralChatContext(state.activeSubject)}
        subjectId={state.activeSubject}
        stage="general"
        {...tutorAccess}
        freeHint={getGeneralChatFreeHint(state.activeSubject)}
      />
    </>
  );
}
