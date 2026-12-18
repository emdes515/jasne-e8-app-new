'use client';

import React, { useId, useState } from 'react';
import { ChevronDown, Lock, Play } from 'lucide-react';
import { CHAPTER_LOCK_MESSAGE } from '../../context/appStateHelpers';
import {
  ENGLISH_TENSES_LADDER,
  type EnglishTensesStep,
} from '../../data/englishTensesLadder';
import { triggerHaptic } from '../../lib/haptics';
import { TactileButton } from '../ui/TactileButton';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';

export interface TensesChapter {
  chapterId: string;
  chapterNumber: number;
  title: string;
  locked: boolean;
}

export interface EnglishTensesDeckProps {
  chapters: readonly TensesChapter[];
  onPracticeChapter: (chapterId: string) => void;
  onToggleSound?: () => void;
}

function StudySection({
  title,
  className = '',
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <h4 className="font-display text-sm font-extrabold text-[var(--accent-text)]">
        {title}
      </h4>
      <div className="mt-1.5 break-words text-base leading-relaxed text-[var(--text-primary)]">
        {children}
      </div>
    </div>
  );
}

function StudyCard({
  step,
  chapter,
  lockId,
  onPractice,
}: {
  step: EnglishTensesStep;
  chapter: TensesChapter | undefined;
  lockId: string;
  onPractice: (chapterId: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StudySection title="Wzór">
          <p className="font-display font-extrabold">{step.formula}</p>
        </StudySection>
        <StudySection title="Kiedy użyć">
          <p>{step.whenToUse}</p>
        </StudySection>
        <StudySection title="Przykłady">
          <ul lang="en" className="space-y-1">
            {step.examples.map((example) => (
              <li key={example}>{example}</li>
            ))}
          </ul>
        </StudySection>
        <StudySection
          title="Pułapka E8"
          className="rounded-xl border-2 border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 p-3"
        >
          <p>{step.ckeTrap}</p>
        </StudySection>
      </div>

      {chapter && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-sm text-[var(--text-secondary)]">
            <p className="break-words font-bold">
              Dział {chapter.chapterNumber}: {chapter.title}
            </p>
            {chapter.locked && (
              <p id={lockId} className="mt-0.5">
                {CHAPTER_LOCK_MESSAGE}
              </p>
            )}
          </div>
          <TactileButton
            variant="primary"
            size="md"
            disabled={chapter.locked}
            aria-describedby={chapter.locked ? lockId : undefined}
            onClick={() => onPractice(chapter.chapterId)}
            className="w-full shrink-0 sm:w-auto"
          >
            {chapter.locked ? (
              <Lock size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            Ćwicz ten dział
          </TactileButton>
        </div>
      )}
    </div>
  );
}

/** Drabinka czasów E8: 7 kolejnych szczebli z kartą nauki i skrótem do działu na ścieżce. */
export function EnglishTensesDeck({
  chapters,
  onPracticeChapter,
  onToggleSound,
}: EnglishTensesDeckProps) {
  const baseId = useId();
  // Kilka kart może być otwartych naraz: zamykanie poprzedniej przesuwałoby kliknięty szczebel.
  const [openIds, setOpenIds] = useState<readonly string[]>([]);

  const toggleStep = (id: string) => {
    triggerHaptic('tap');
    onToggleSound?.();
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((openId) => openId !== id) : [...prev, id]
    );
  };

  const practiceChapter = (chapterId: string) => {
    triggerHaptic('tap');
    onPracticeChapter(chapterId);
  };

  return (
    <section aria-labelledby={`${baseId}-title`} className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2
          id={`${baseId}-title`}
          className="min-w-0 font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]"
        >
          Drabinka czasów E8
        </h2>
        <span className="shrink-0 text-xs font-extrabold tabular-nums text-[var(--text-secondary)]">
          {ENGLISH_TENSES_LADDER.length} kroków
        </span>
      </div>

      <ol className="min-w-0">
        {ENGLISH_TENSES_LADDER.map((step, index) => {
          const isOpen = openIds.includes(step.id);
          const isLast = index === ENGLISH_TENSES_LADDER.length - 1;
          const buttonId = `${baseId}-${step.id}`;
          const panelId = `${buttonId}-card`;
          const chapter = chapters.find((ch) => ch.chapterId === step.chapterId);

          return (
            <li key={step.id} className={`relative min-w-0 ${isLast ? '' : 'pb-5'}`}>
              {/* Łącznik szczebli na osi numerów, schowany pod kartą. */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-9 h-5 w-1 bg-[var(--border-subtle)]"
                />
              )}
              <div
                className={`relative min-w-0 rounded-2xl border-2 transition-[background-color,border-color,box-shadow,translate] duration-100 has-[h3>button:active]:translate-y-[2px] ${
                  isOpen
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)] shadow-[0_4px_0_0_var(--accent-primary-edge)] has-[h3>button:active]:shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_4px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]/70 has-[h3>button:active]:shadow-[0_2px_0_0_var(--border-3d-edge)]'
                }`}
              >
                <h3 className="min-w-0">
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? panelId : undefined}
                    onClick={() => toggleStep(step.id)}
                    className={`flex min-h-[44px] w-full min-w-0 cursor-pointer touch-manipulation items-center gap-3 rounded-2xl p-3.5 text-left ${FOCUS_RING}`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 font-display text-base font-black tabular-nums ${
                        isOpen
                          ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      {step.order}
                    </span>
                    <span className="min-w-0 flex-1 break-words font-display text-base font-extrabold leading-snug text-[var(--text-primary)]">
                      {step.title}
                    </span>
                    {chapter?.locked && (
                      <>
                        <Lock
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                        />
                        <span className="sr-only">Dział zablokowany</span>
                      </>
                    )}
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 text-[var(--accent-text)] transition-transform duration-200 motion-reduce:transition-none ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </h3>

                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="min-w-0 px-3.5 pb-4 pt-1 sm:px-5 sm:pb-5"
                  >
                    <StudyCard
                      step={step}
                      chapter={chapter}
                      lockId={`${panelId}-lock`}
                      onPractice={practiceChapter}
                    />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
