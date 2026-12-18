'use client';

// src/components/lesson/GlobalLumiTutorHost.tsx
// Globalny punkt wejścia do czatu Lumi w trybie ogólnym (`stage="general"`).
// Zgodnie z twardą regułą anty-ściągawkową AC-X4 jest całkowicie ukryty i odmontowany,
// gdy `focusMode === true` (w trakcie egzaminu oraz aktywnej lekcji).

import React, { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useAppState } from '../../context/AppStateContext';
import {
  getGeneralChatContext,
  getGeneralChatFreeHint,
  getLessonChatSubjectLabel,
  shouldShowGlobalLumiTutor,
} from '../../lib/lessonChat';
import { LumiMascot } from '../mascot/LumiMascot';
import { DeferredCancelContext, DeferredContent, MountOnDemand, retryableImport } from '../ui/DeferredContent';
import { useLessonChatAccess } from './useLessonChatAccess';

const LessonTutorChatSheet = dynamic(() =>
  retryableImport(() => import('./LessonTutorChatSheet').then((module) => module.LessonTutorChatSheet))
);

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
  const { state, activeTab, playSound } = useAppState();
  const tutorAccess = useLessonChatAccess();

  if (
    !shouldShowGlobalLumiTutor({ focusMode, isDirectGameSession }) ||
    activeTab === 'games' ||
    activeTab === 'requirements' ||
    activeTab === 'exam' ||
    activeTab === 'vault' ||
    // `profile`: FAB nachodzi na kartę `Pass E8 Pro` (Wave 16B, 390x844).
    activeTab === 'profile'
  ) {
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
          aria-expanded={open}
          aria-label="Zapytaj Lumi"
          className="pointer-events-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.6)] ring-1 ring-[var(--accent-primary)]/25 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:h-auto lg:w-auto lg:min-h-[48px] lg:min-w-[48px] lg:justify-start lg:gap-2 lg:py-1 lg:pl-1.5 lg:pr-3.5 lg:text-left"
        >
          <LumiMascot
            size="xs"
            tutorScholarCap
            decorative
            mood="supportive"
            className="scale-90 lg:scale-100"
          />
          <span className="hidden lg:flex min-w-0 flex-col">
            <span className="text-sm font-extrabold font-display leading-tight text-[var(--text-primary)]">
              Zapytaj Lumi
            </span>
            <span className="text-[10px] leading-tight text-[var(--text-secondary)]">
              {subjectLabel} · E8
            </span>
          </span>
        </button>
      </div>

      <MountOnDemand open={open}>
        <div hidden={!open}>
          <DeferredCancelContext.Provider value={onClose}>
            <Suspense fallback={<DeferredContent label="Ładowanie czatu…" />}>
              <LessonTutorChatSheet
                open={open}
                onClose={onClose}
                context={getGeneralChatContext(state.activeSubject)}
                subjectId={state.activeSubject}
                stage="general"
                {...tutorAccess}
                freeHint={getGeneralChatFreeHint(state.activeSubject)}
              />
            </Suspense>
          </DeferredCancelContext.Provider>
        </div>
      </MountOnDemand>
    </>
  );
}
