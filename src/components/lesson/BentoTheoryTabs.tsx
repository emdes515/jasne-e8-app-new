'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Lightbulb,
  BookOpen,
  ListOrdered,
  ShieldAlert,
  Play,
  X,
  CheckCircle2,
  XCircle,
  Quote,
  MessageCircle,
  Calculator,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { BentoTheoryCard, LessonDefinition } from '../../types/domain';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import { buildLessonCardContext } from '../../lib/lessonChat';
import { formatHeartCountdown } from '../../lib/lumiCopy';
import { triggerHaptic } from '../../lib/haptics';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';
import { TactileHeartIcon } from '../ui/TactileHeartIcon';
import { EditorialText } from './EditorialText';
import { ProgressiveExampleSteps } from './ProgressiveExampleSteps';
import { InlineLessonMiniGame } from './InlineLessonMiniGame';
import { LessonTutorBubble } from './LessonTutorBubble';
import { LessonTutorChatSheet } from './LessonTutorChatSheet';
import {
  CheckableCapsules,
  ContrastDuel,
  RevealDeck,
  type StudioSubject,
} from './SubjectStudioCards';
import type { LessonChatAccessState } from './useLessonChatAccess';

interface BentoTheoryTabsProps {
  lesson: LessonDefinition;
  savedCard?: BentoTheoryCard['id'];
  review: boolean;
  tutorAccess: LessonChatAccessState;
  onCardChange: (id: BentoTheoryCard['id']) => void;
  onClose: (completed?: boolean) => void;
  onStartTasks: () => void;
}

const TAB_ICONS: Record<
  BentoTheoryCard['id'],
  React.ComponentType<{ className?: string }>
> = {
  essence: Lightbulb,
  formulas: BookOpen,
  example: ListOrdered,
  trap: ShieldAlert,
};

const TAB_LABELS: Record<
  'math' | 'polish_lektura' | 'polish' | 'english',
  Record<BentoTheoryCard['id'], string>
> = {
  math: {
    essence: 'Esencja',
    formulas: 'Wzory',
    example: 'Przykład',
    trap: 'Pułapka E8',
  },
  polish_lektura: {
    essence: 'Streszczenie',
    formulas: 'Bohaterowie i motywy',
    example: 'Argument na E8',
    trap: 'Pułapka CKE',
  },
  polish: {
    essence: 'Zasady',
    formulas: 'Ściąga',
    example: 'Wzorcowy przykład',
    trap: 'Pułapka CKE',
  },
  english: {
    essence: 'Zasady',
    formulas: 'Zwroty i struktury',
    example: 'Przykład',
    trap: 'Pułapka CKE',
  },
};

export function getTabLabel(lesson: LessonDefinition, cardId: BentoTheoryCard['id']): string {
  if (lesson.subjectId === 'polish') {
    const isLektura =
      lesson.id.startsWith('pol_lektura_') || lesson.title.startsWith('Paszport:');
    return (isLektura ? TAB_LABELS.polish_lektura : TAB_LABELS.polish)[cardId];
  }
  if (lesson.subjectId === 'english') {
    return TAB_LABELS.english[cardId];
  }
  return TAB_LABELS.math[cardId];
}

export function cardHasBody(card: BentoTheoryCard): boolean {
  return Boolean(
    card.bullets?.length ||
      card.formulas?.length ||
      card.steps?.length ||
      card.trap
  );
}

/** Karty bez treści są pomijane, żeby nigdy nie pokazać pustej zakładki. */
export function getRenderableCards(theory: BentoTheoryCard[]): BentoTheoryCard[] {
  const withBody = theory.filter(cardHasBody);
  return withBody.length > 0 ? withBody : theory;
}

const TAB_GRID_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
};

/** Lekka ramka mobilna: 1px obwódki i płytki cień 2px zamiast grubych krawędzi 3D. */
const SOFT_EDGE = 'border border-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)]';
const PRESSABLE =
  'min-h-[44px] cursor-pointer select-none touch-manipulation transition-[transform,box-shadow] duration-100 motion-reduce:transition-none motion-safe:active:translate-y-[1px] motion-safe:active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]';

type LeadSubject = 'math' | StudioSubject;

/**
 * Krótkie, naturalne podpisy bloku przewodniego karty przykładu. Matematyka
 * pokazuje treść zadania, polski tezę albo cytat, angielski zwrot w użyciu.
 */
const LEAD_LABEL: Record<LeadSubject, string> = {
  math: 'Zadanie',
  polish: 'Cytat',
  english: 'Tak to brzmi',
};

const THESIS_PREFIX = /^\s*teza\s*:\s*/i;

function SubjectLead({ subject, text }: { subject: LeadSubject; text: string }) {
  if (subject === 'math') {
    return (
      <div className="min-w-0 rounded-2xl border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/8 p-4 shadow-[0_2px_0_0_var(--accent-primary-edge)]">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--accent-text)]">
          <Calculator className="size-4 shrink-0" aria-hidden="true" />
          <span>{LEAD_LABEL.math}</span>
        </div>
        <div className="min-w-0 break-words text-[15px] leading-relaxed text-[var(--text-primary)] sm:text-base">
          <MathText text={text} />
        </div>
      </div>
    );
  }

  const isThesis = subject === 'polish' && THESIS_PREFIX.test(text);
  const body = isThesis ? text.replace(THESIS_PREFIX, '') : text;
  const label = isThesis ? 'Twoja teza' : LEAD_LABEL[subject];
  const Icon = subject === 'polish' ? Quote : MessageCircle;

  return (
    <figure className="min-w-0 rounded-2xl border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/8 p-4 shadow-[0_2px_0_0_var(--accent-primary-edge)]">
      <figcaption className="mb-2 flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--accent-text)]">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </figcaption>
      <blockquote
        className={`min-w-0 break-words text-base leading-relaxed text-[var(--text-primary)] sm:text-lg ${
          subject === 'polish' ? 'font-display font-bold' : 'font-semibold'
        }`}
      >
        <EditorialText text={body} />
      </blockquote>
    </figure>
  );
}

/** Krótki haczyk CKE na karcie pułapki z polskiego: jedno zdanie, o co łapie egzaminator. */
function PolishHook({ text }: { text: string }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5 rounded-2xl border border-[var(--danger)]/45 bg-[var(--danger)]/8 p-3.5 shadow-[0_2px_0_0_var(--border-3d-edge)]">
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-[var(--danger-text)]" aria-hidden="true" />
      <p className="min-w-0 break-words text-sm leading-relaxed text-[var(--text-primary)]">
        <strong className="font-extrabold font-display">Haczyk CKE: </strong>
        <EditorialText text={text} />
      </p>
    </div>
  );
}

/**
 * Płynne odsłanianie przykładu, mikro-checkpoint i osadzona rozgrzewka
 * składają się na aktywną naukę zamiast biernego czytania kart.
 */
export function BentoTheoryTabs({
  lesson,
  savedCard,
  review,
  tutorAccess,
  onCardChange,
  onClose,
  onStartTasks,
}: BentoTheoryTabsProps) {
  const {
    state,
    secondsToNextHeart,
    setFormulasOpen,
    setRescueModalOpen,
    setActiveTab,
    playSound,
  } = useAppState();

  const cards = getRenderableCards(lesson.theory);
  const [cardIndex, setCardIndex] = useState(() =>
    Math.max(0, cards.findIndex((card) => card.id === savedCard))
  );
  const reducedMotion = useReducedMotion();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusNextHeading = useRef(false);
  // Indeks jest zawsze w zakresie 0..cards.length-1 (od 1 do 4 kart teorii).
  const safeIndex = Math.min(Math.max(cardIndex, 0), Math.max(cards.length - 1, 0));
  const currentCard: BentoTheoryCard | undefined = cards[safeIndex];
  const isLastCard = safeIndex === cards.length - 1;

  const [tutorOpen, setTutorOpen] = useState(false);
  const activeTabTitle = currentCard ? getTabLabel(lesson, currentCard.id) : lesson.title;
  const freeHint = currentCard
    ? currentCard.trap?.rightNote ||
      currentCard.bullets?.[0] ||
      currentCard.formulas?.[0]?.whenToUse ||
      currentCard.steps?.[0]?.content ||
      currentCard.subtitle
    : lesson.subtitle;

  const tapFeedback = () => {
    playSound('tap');
    triggerHaptic('tap');
  };

  const selectCard = (index: number, moveFocus = false) => {
    if (index === safeIndex || !cards[index]) return;
    focusNextHeading.current = moveFocus;
    playSound('tabSwitch');
    triggerHaptic('tap');
    setCardIndex(index);
    onCardChange(cards[index].id);
  };

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (focusNextHeading.current) {
      focusNextHeading.current = false;
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [safeIndex]);

  const isZeroHearts = state.hearts <= 0;
  const isHumanities =
    lesson.subjectId === 'polish' || lesson.subjectId === 'english';
  const studio: StudioSubject | null =
    lesson.subjectId === 'polish' || lesson.subjectId === 'english'
      ? lesson.subjectId
      : null;
  const leadSubject: LeadSubject = studio ?? 'math';
  const startTasksLabel = state.completedLessonIds.includes(lesson.id)
    ? 'Zadania jeszcze raz'
    : 'Do zadań';

  const closeLesson = (completed?: boolean) => {
    triggerHaptic('tap');
    onClose(completed);
  };
  const startTasks = () => {
    triggerHaptic('tap');
    onStartTasks();
  };

  if (!currentCard) {
    return (
      <div className="space-y-3.5 sm:space-y-4 pb-5">
        <div className="study-panel space-y-3 p-4">
          <h1 className="text-base sm:text-lg font-extrabold font-display text-[var(--text-primary)] break-words">
            {lesson.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Tu jeszcze nie ma teorii. Możesz od razu robić zadania.
          </p>
          <div className="flex gap-3">
            <TactileButton variant="secondary" onClick={() => closeLesson()}>
              <ArrowLeft className="size-4 shrink-0" />
              <span>Wróć</span>
            </TactileButton>
            {!review && (
              <TactileButton variant="primary" fullWidth disabled={isZeroHearts} onClick={startTasks}>
                <Play className="size-4 shrink-0" />
                <span>Do zadań</span>
              </TactileButton>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isExampleCard = currentCard.id === 'example';
  const subtitle = currentCard.subtitle?.trim() ?? '';
  // Na karcie przykładu podtytuł to treść zadania, teza albo zwrot: pokazujemy go jako blok przewodni.
  const showLead = isExampleCard && subtitle.length > 0;
  // Na pułapce z polskiego podtytuł staje się krótkim haczykiem CKE.
  const showPolishHook = studio === 'polish' && Boolean(currentCard.trap) && subtitle.length > 0;
  const showPlainSubtitle = subtitle.length > 0 && !showLead && !showPolishHook;

  return (
    <div className="space-y-3.5 sm:space-y-4 pb-5">
      {/* Pasek górny: zamknięcie, tytuł lekcji i karta wzorów (tylko matematyka) */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 p-3 sm:flex-nowrap sm:p-4 study-panel">
        <button
          type="button"
          onClick={() => closeLesson()}
          aria-label="Zamknij lekcję"
          className={`${PRESSABLE} min-w-[44px] rounded-xl bg-[var(--bg-elevated)] ${SOFT_EDGE} flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0`}
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <h1 className="order-last min-w-0 basis-full text-base sm:order-none sm:basis-auto sm:flex-1 sm:text-lg font-extrabold font-display leading-tight text-[var(--text-primary)] break-words">
          {lesson.title}
        </h1>

        {state.activeSubject === 'math' && (
          <button
            type="button"
            onClick={() => {
              tapFeedback();
              setFormulasOpen(true);
            }}
            aria-label="Otwórz kartę wzorów"
            className={`${PRESSABLE} shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] px-3 ${SOFT_EDGE} text-xs sm:text-sm font-extrabold font-display text-[var(--text-primary)]`}
          >
            <BookOpen className="size-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <span>Wzory E8</span>
          </button>
        )}
      </div>

      {/* Zakładki kart teorii ze wspólną kapsułą layoutId */}
      <div
        role="tablist"
        aria-label="Karty teorii"
        onKeyDown={(event) => {
          const total = cards.length;
          if (total === 0) return;
          let nextIdx: number | null = null;
          if (event.key === 'ArrowRight') nextIdx = (safeIndex + 1) % total;
          else if (event.key === 'ArrowLeft')
            nextIdx = (safeIndex - 1 + total) % total;
          else if (event.key === 'Home') nextIdx = 0;
          else if (event.key === 'End') nextIdx = total - 1;
          if (nextIdx !== null) {
            event.preventDefault();
            selectCard(nextIdx);
          }
        }}
        className={`grid min-w-0 ${TAB_GRID_COLS[Math.min(Math.max(cards.length, 1), 4)]} gap-1 p-1 rounded-2xl bg-[var(--bg-surface)] ${SOFT_EDGE} sm:gap-1.5 sm:p-1.5`}
      >
        {cards.map((card, index) => {
          const IconComp = TAB_ICONS[card.id];
          const label = getTabLabel(lesson, card.id);
          const isSelected = index === safeIndex;
          return (
            <button
              key={card.id}
              id={`bento-tab-${card.id}`}
              type="button"
              role="tab"
              tabIndex={isSelected ? 0 : -1}
              aria-selected={isSelected}
              aria-controls={`bento-panel-${card.id}`}
              onClick={() => selectCard(index)}
              className={`relative min-h-[44px] min-w-0 px-2 sm:px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold font-display cursor-pointer select-none touch-manipulation transition-[transform,background-color] duration-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-text)] motion-safe:active:scale-[0.97] ${
                isSelected ? '' : 'hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="bento-theory-capsule"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] shadow-[0_2px_0_0_var(--accent-primary-edge)]"
                />
              )}
              <IconComp
                className={`relative z-10 w-4 h-4 shrink-0 ${
                  isSelected
                    ? 'text-[var(--on-accent)]'
                    : 'text-[var(--accent-text)]'
                }`}
              />
              <span
                className={`relative z-10 text-center leading-tight ${
                  isSelected
                    ? 'text-[var(--on-accent)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Aktywna karta teorii */}
      <motion.div
        key={currentCard.id}
        id={`bento-panel-${currentCard.id}`}
        role="tabpanel"
        aria-labelledby={`bento-tab-${currentCard.id}`}
        initial={reducedMotion ? false : { opacity: 0, x: 14, scale: 0.99 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={reducedMotion ? { duration: 0.1 } : SPRING_SNAPPY}
        className="study-panel min-w-0 max-w-full touch-manipulation p-4 sm:p-5 space-y-3.5 shadow-[0_2px_0_0_var(--border-3d-edge)]"
      >
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="text-lg sm:text-xl font-extrabold font-display leading-snug text-[var(--text-primary)]">
            <MathText text={currentCard.title} />
          </h2>
          {showPlainSubtitle && (
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              <MathText text={subtitle} />
            </p>
          )}
        </div>

        {/* Blok przewodni karty przykładu: zadanie (matematyka), teza lub cytat (polski), zwrot (angielski) */}
        {showLead && <SubjectLead subject={leadSubject} text={subtitle} />}

        {/* 1. Najważniejsze punkty: kapsuły do zaznaczania (PL/EN) lub numerowane punkty (matematyka) */}
        {studio && currentCard.bullets && currentCard.bullets.length > 0 && (
          <CheckableCapsules
            subject={studio}
            items={currentCard.bullets}
            onToggle={tapFeedback}
          />
        )}
        {!studio && currentCard.bullets && (
          <ol className="space-y-2.5">
            {currentCard.bullets.map((b, i) => (
              <li
                key={i}
                className={`min-w-0 p-3.5 sm:p-4 rounded-2xl bg-[var(--bg-elevated)] ${SOFT_EDGE} flex items-start gap-3 text-sm sm:text-base text-[var(--text-primary)]`}
              >
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-lg bg-[var(--accent-primary)] text-[var(--on-accent)] font-extrabold font-display text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 break-words leading-relaxed">
                  <MathText text={b} />
                </div>
              </li>
            ))}
          </ol>
        )}

        {/* 2. Wzory (matematyka) lub zwroty i motywy w talii do odsłaniania (PL/EN) */}
        {studio && currentCard.formulas && currentCard.formulas.length > 0 && (
          <RevealDeck
            subject={studio}
            items={currentCard.formulas}
            onReveal={tapFeedback}
          />
        )}
        {!studio && currentCard.formulas && (
          <div className="space-y-3">
            {currentCard.formulas.map((f, i) => (
              <div
                key={i}
                className={`min-w-0 rounded-2xl bg-[var(--bg-elevated)] ${SOFT_EDGE} p-3.5 sm:p-4 space-y-2.5`}
              >
                <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                  {f.name}
                </div>
                <div className="max-w-full overflow-x-auto rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--bg-canvas)] px-3 py-3.5 text-center text-base shadow-[0_2px_0_0_var(--accent-primary-edge)] sm:text-lg">
                  <MathText text={f.latex} block />
                </div>
                {f.whenToUse && (
                  <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                    <strong className="font-extrabold text-[var(--accent-text)]">Kiedy: </strong>
                    <MathText text={f.whenToUse} />
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 3. Przykład: kroki odsłaniane po kolei z mini-sprawdzianem */}
        {currentCard.steps && (
          <ProgressiveExampleSteps
            steps={currentCard.steps}
            checkpoint={currentCard.checkpoint}
            isHumanities={isHumanities}
            onReveal={tapFeedback}
          />
        )}

        {/* 4. Pułapka: źle kontra dobrze */}
        {showPolishHook && <PolishHook text={subtitle} />}
        {currentCard.trap && studio && (
          <ContrastDuel subject={studio} trap={currentCard.trap} />
        )}
        {currentCard.trap && !studio && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0 p-3.5 sm:p-4 rounded-2xl bg-[var(--danger)]/8 border border-[var(--danger)]/60 space-y-2.5 shadow-[0_2px_0_0_var(--danger-edge)]">
              <div className="flex items-center gap-2 text-sm font-extrabold font-display">
                <XCircle className="w-5 h-5 shrink-0 text-[var(--danger-text)]" aria-hidden="true" />
                <span className="text-[var(--text-primary)]">{currentCard.trap.wrongTitle}</span>
              </div>
              <div className="max-w-full overflow-x-auto p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
                <MathText text={currentCard.trap.wrongMath} block />
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                <MathText text={currentCard.trap.wrongNote} />
              </p>
            </div>

            <div className="min-w-0 p-3.5 sm:p-4 rounded-2xl bg-[var(--success)]/8 border border-[var(--success)]/60 space-y-2.5 shadow-[0_2px_0_0_var(--success-edge)]">
              <div className="flex items-center gap-2 text-sm font-extrabold font-display text-[var(--success-text)]">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{currentCard.trap.rightTitle}</span>
              </div>
              <div className="max-w-full overflow-x-auto p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
                <MathText text={currentCard.trap.rightMath} block />
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                <MathText text={currentCard.trap.rightNote} />
              </p>
            </div>
          </div>
        )}
      </motion.div>

      {/* Rozgrzewka wpleciona w lekcję zamiast pustego przejścia do zadań */}
      {isLastCard && !review && (
        <InlineLessonMiniGame lesson={lesson} />
      )}

      {/* Pływający czat Lumi tuż nad paskiem akcji (poza warstwą `fixed`) */}
      <LessonTutorBubble
        subtitle="Nie łapiesz? Wytłumaczy inaczej"
        onOpen={() => {
          tapFeedback();
          setTutorOpen(true);
        }}
      />

      {/* Dolny pasek akcji (przy 0 serc blokuje start zadań, AC-H2 i AC-H3) */}
      <div className="sticky bottom-2 z-10 space-y-3 touch-manipulation p-3 sm:p-4 study-panel !bg-[color-mix(in_srgb,var(--bg-surface)_96%,transparent)] backdrop-blur-md shadow-[0_2px_0_0_var(--border-3d-edge),0_10px_0_0_var(--bg-canvas)] sm:static sm:shadow-[0_2px_0_0_var(--border-3d-edge)] sm:backdrop-blur-none">
        {isLastCard && isZeroHearts && !review && (
          <div className="p-3.5 rounded-2xl bg-[var(--danger)]/10 border border-[var(--danger)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              <TactileHeartIcon size={20} variant="cracked" className="mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-[var(--text-primary)]">
                  Brak serc. Odzyskaj jedno i wracasz do zadań.
                </div>
                {secondsToNextHeart !== null && (
                  <div className="font-extrabold tabular-nums text-[var(--danger-text)]">
                    Nowe serce za {formatHeartCountdown(secondsToNextHeart)}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <TactileButton
                variant="info"
                size="sm"
                onClick={() => {
                  triggerHaptic('tap');
                  setRescueModalOpen(true);
                }}
              >
                Misja Ratunkowa
              </TactileButton>
              <TactileButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  closeLesson();
                  setActiveTab('profile', 'shop');
                }}
              >
                Kup za 80 monet
              </TactileButton>
            </div>
          </div>
        )}

        <div
          role="progressbar"
          aria-label="Postęp teorii"
          aria-valuemin={1}
          aria-valuemax={cards.length}
          aria-valuenow={safeIndex + 1}
          aria-valuetext={`Karta ${safeIndex + 1} z ${cards.length}`}
          className="flex items-center gap-2.5"
        >
          <div aria-hidden="true" className="flex min-w-0 flex-1 gap-1">
            {cards.map((card, index) => (
              <span
                key={card.id}
                className={`h-1.5 min-w-0 flex-1 rounded-full transition-colors duration-150 motion-reduce:transition-none ${
                  index <= safeIndex ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-elevated)]'
                }`}
              />
            ))}
          </div>
          <span aria-hidden="true" className="shrink-0 text-xs font-extrabold tabular-nums text-[var(--text-secondary)]">
            {safeIndex + 1}/{cards.length}
          </span>
        </div>
        <div className="flex gap-3 sm:justify-end">
          {safeIndex > 0 && (
            <TactileButton variant="secondary" aria-label="Poprzednia karta" onClick={() => selectCard(safeIndex - 1, true)}>
              <ArrowLeft className="size-4 shrink-0" />
              <span>Wstecz</span>
            </TactileButton>
          )}
          {isLastCard && review ? (
            <TactileButton fullWidth className="sm:!w-auto sm:min-w-[220px]" onClick={() => closeLesson(true)}>
              Koniec powtórki
            </TactileButton>
          ) : isLastCard ? (
            <TactileButton variant="primary" fullWidth disabled={isZeroHearts} className="whitespace-nowrap sm:!w-auto sm:min-w-[220px]" onClick={startTasks}>
              <Play className="size-4 shrink-0" />
              <span>{startTasksLabel}</span>
            </TactileButton>
          ) : (
            <TactileButton variant="primary" fullWidth className="sm:!w-auto sm:min-w-[220px]" onClick={() => selectCard(safeIndex + 1, true)}>
              <span>Dalej</span>
              <ArrowRight className="size-4 shrink-0" />
            </TactileButton>
          )}
        </div>
      </div>

      <LessonTutorChatSheet
        open={tutorOpen}
        onClose={() => setTutorOpen(false)}
        context={{
          lessonId: lesson.id,
          chapterTitle: lesson.chapterTitle,
          activeTabTitle,
        }}
        subjectId={lesson.subjectId}
        stage="theory"
        cardId={currentCard.id}
        cardContext={buildLessonCardContext(currentCard)}
        {...tutorAccess}
        freeHint={freeHint}
      />
    </div>
  );
}
