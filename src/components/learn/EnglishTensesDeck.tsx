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

type TimelineZone = 'past' | 'now' | 'future';

interface TimelineShape {
  /** Strefy osi podświetlone na etykietach pod paskiem. */
  zones: readonly TimelineZone[];
  /** Pasek zdarzenia (współrzędne w viewBox 0..300). */
  span?: readonly [number, number];
  /** Punktowe zdarzenia (kółka). */
  dots?: readonly number[];
  /** Linia przerywana łącząca dwa punkty (np. teraz i przyszłość). */
  link?: readonly [number, number];
  /** Zdarzenie powtarzalne na całej osi: seria znaczników zamiast jednego. */
  repeating?: boolean;
  /** Opis dla czytników ekranu. */
  label: string;
}

const NOW_X = 150;

const TIMELINE_BY_STEP: Readonly<Record<string, TimelineShape>> = {
  tenses_present_simple: {
    zones: [],
    repeating: true,
    label: 'Zdarzenie powtarza się zawsze: to nawyk, reguła albo fakt.',
  },
  tenses_present_continuous: {
    zones: ['now'],
    span: [122, 178],
    dots: [NOW_X],
    label: 'Zdarzenie trwa właśnie teraz, w chwili mówienia.',
  },
  tenses_past_simple: {
    zones: ['past'],
    dots: [64],
    label: 'Zdarzenie wydarzyło się w przeszłości i jest zakończone.',
  },
  tenses_past_continuous: {
    zones: ['past'],
    span: [28, 112],
    label: 'Zdarzenie trwało przez jakiś czas w przeszłości.',
  },
  tenses_present_perfect: {
    zones: ['past', 'now'],
    span: [52, NOW_X],
    dots: [NOW_X],
    label: 'Zdarzenie zaczęło się w przeszłości, a skutek lub czas sięga do teraz.',
  },
  tenses_future_will_going_to: {
    zones: ['future'],
    dots: [236],
    link: [NOW_X, 236],
    label: 'Zdarzenie dopiero się wydarzy, czyli leży w przyszłości.',
  },
  tenses_modals_first_conditional: {
    zones: ['now', 'future'],
    dots: [NOW_X, 244],
    link: [NOW_X, 244],
    label: 'Warunek jest spełniany teraz, a jego skutek wydarzy się w przyszłości.',
  },
};

const ZONE_LABELS: ReadonlyArray<{ zone: TimelineZone; text: string; align: string }> = [
  { zone: 'past', text: 'Przeszłość', align: 'text-left' },
  { zone: 'now', text: 'Teraz', align: 'text-center' },
  { zone: 'future', text: 'Przyszłość', align: 'text-right' },
];

const REPEAT_TICKS = [30, 82, 134, 186, 238, 270] as const;

/** Oś czasu szczebla: pokazuje, czy czas opisuje przeszłość, teraz, przyszłość czy regułę. */
function TenseTimeline({ stepId }: { stepId: string }) {
  const shape = TIMELINE_BY_STEP[stepId];
  if (!shape) return null;

  return (
    <div className="min-w-0 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 pb-2.5 pt-2">
      <h4 className="font-display text-sm font-extrabold text-[var(--accent-text)]">
        Na osi czasu
      </h4>
      <svg
        viewBox="0 0 300 44"
        role="img"
        aria-label={shape.label}
        className="mt-1 block h-auto w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Oś */}
        <line
          x1="10"
          y1="22"
          x2="290"
          y2="22"
          strokeWidth="4"
          strokeLinecap="round"
          className="stroke-[var(--border-subtle)]"
        />
        {/* Znacznik teraz */}
        <line
          x1={NOW_X}
          y1="8"
          x2={NOW_X}
          y2="36"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-[var(--text-secondary)]"
        />
        {shape.repeating && (
          <>
            <line
              x1="10"
              y1="22"
              x2="290"
              y2="22"
              strokeWidth="6"
              strokeLinecap="round"
              className="stroke-[var(--accent-primary)]/35"
            />
            {REPEAT_TICKS.map((x) => (
              <circle
                key={x}
                cx={x}
                cy="22"
                r="6"
                strokeWidth="2"
                className="fill-[var(--accent-primary)] stroke-[var(--accent-primary-edge)]"
              />
            ))}
          </>
        )}
        {shape.link && (
          <line
            x1={shape.link[0]}
            y1="22"
            x2={shape.link[1]}
            y2="22"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="2 7"
            className="stroke-[var(--accent-primary)]"
          />
        )}
        {shape.span && (
          <rect
            x={shape.span[0]}
            y="15"
            width={shape.span[1] - shape.span[0]}
            height="14"
            rx="7"
            strokeWidth="2"
            className="fill-[var(--accent-primary)] stroke-[var(--accent-primary-edge)]"
          />
        )}
        {shape.dots?.map((x) => (
          <circle
            key={x}
            cx={x}
            cy="22"
            r="8"
            strokeWidth="3"
            className="fill-[var(--bg-surface)] stroke-[var(--accent-primary-edge)]"
          />
        ))}
      </svg>
      {shape.repeating ? (
        <p className="mt-0.5 text-center text-xs font-extrabold text-[var(--accent-text)]">
          Zawsze / Reguła
        </p>
      ) : (
        <div className="mt-0.5 grid grid-cols-[2fr_1fr_2fr] gap-1" aria-hidden="true">
          {ZONE_LABELS.map(({ zone, text, align }) => (
            <span
              key={zone}
              className={`min-w-0 text-xs ${align} ${
                shape.zones.includes(zone)
                  ? 'font-extrabold text-[var(--accent-text)]'
                  : 'font-medium text-[var(--text-secondary)]'
              }`}
            >
              {text}
            </span>
          ))}
        </div>
      )}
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
      <TenseTimeline stepId={step.id} />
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
