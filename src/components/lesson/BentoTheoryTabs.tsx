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
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { BentoTheoryCard, LessonDefinition } from '../../types/domain';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import { buildLessonCardContext } from '../../lib/lessonChat';
import { formatHeartCountdown } from '../../lib/lumiCopy';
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
  STUDIO_META,
  StudioKicker,
  StudioSectionHeading,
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
  // Indeks jest zawsze w zakresie 0..cards.length-1 (1–4 karty teorii).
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

  const selectCard = (index: number, moveFocus = false) => {
    if (index === safeIndex || !cards[index]) return;
    focusNextHeading.current = moveFocus;
    playSound('tabSwitch');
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

  if (!currentCard) {
    return (
      <div className="space-y-3.5 sm:space-y-4 pb-5">
        <div className="study-panel space-y-3 p-4">
          <h1 className="text-base sm:text-lg font-extrabold font-display text-[var(--text-primary)] break-words">
            {lesson.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Ta lekcja nie ma jeszcze kart teorii. Przejdź od razu do zadań.
          </p>
          <div className="flex gap-3">
            <TactileButton variant="secondary" onClick={() => onClose()}>
              <ArrowLeft className="size-4 shrink-0" />
              <span>Wróć</span>
            </TactileButton>
            {!review && (
              <TactileButton variant="primary" fullWidth disabled={isZeroHearts} onClick={onStartTasks}>
                <Play className="size-4 shrink-0" />
                <span>Przejdź do zadań</span>
              </TactileButton>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 sm:space-y-4 pb-5">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 study-panel">
        <div className="flex items-center justify-between gap-2 sm:contents">
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="Wróć z lekcji"
            className="sm:order-1 min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 touch-manipulation shadow-[0_3px_0_0_var(--border-3d-edge)] transition-[transform,box-shadow] duration-100 motion-safe:active:translate-y-[2px] motion-safe:active:shadow-[0_1px_0_0_var(--border-3d-edge)]"
          >
            <X className="w-5 h-5" />
          </button>

          {/* "Wzory E8" strictly only when activeSubject === 'math' */}
          {state.activeSubject === 'math' && (
            <TactileButton
              variant="secondary"
              size="sm"
              className="sm:order-3 shrink-0"
              onClick={() => {
                playSound('tap');
                setFormulasOpen(true);
              }}
            >
              <BookOpen className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Wzory E8</span>
            </TactileButton>
          )}
        </div>

        <div className="min-w-0 sm:order-2 sm:flex-1 sm:px-2">
          <div className="text-xs font-extrabold font-display text-[var(--accent-text)]">
            Lekcja {lesson.nodeNumber}
          </div>
          <h1 className="text-base sm:text-lg font-extrabold font-display text-[var(--text-primary)] break-words">
            {lesson.title}
          </h1>
        </div>
      </div>

      {/* 4 Pill Tabs with Shared layoutId Capsule */}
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
        className={`grid min-w-0 ${TAB_GRID_COLS[Math.min(Math.max(cards.length, 1), 4)]} gap-1 p-1 rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] sm:gap-1.5 sm:p-1.5`}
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
              className={`relative min-h-[48px] min-w-0 px-2 sm:px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold font-display cursor-pointer select-none touch-manipulation transition-[transform,background-color] duration-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-text)] motion-safe:active:scale-[0.97] ${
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

      {/* Active Bento Card Content */}
      <motion.div
        key={currentCard.id}
        id={`bento-panel-${currentCard.id}`}
        role="tabpanel"
        aria-labelledby={`bento-tab-${currentCard.id}`}
        initial={reducedMotion ? false : { opacity: 0, x: 14, scale: 0.99 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={reducedMotion ? { duration: 0.1 } : SPRING_SNAPPY}
        className="study-panel min-w-0 max-w-full touch-manipulation p-4 sm:p-5 space-y-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)]"
      >
        <div>
          {studio && (
            <div className="mb-2">
              <StudioKicker subject={studio} />
            </div>
          )}
          <h2 ref={headingRef} tabIndex={-1} className="text-lg sm:text-xl font-extrabold font-display text-[var(--text-primary)]">
            <MathText text={currentCard.title} />
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            <MathText text={currentCard.subtitle} />
          </p>
        </div>

        {/* 1. Essence — kapsuły do zaznaczania (PL/EN) lub klasyczne punkty (matematyka) */}
        {studio && currentCard.bullets && currentCard.bullets.length > 0 && (
          <CheckableCapsules
            subject={studio}
            items={currentCard.bullets}
            onToggle={() => playSound('tap')}
          />
        )}
        {!studio && currentCard.bullets && (
          <div className="space-y-3">
            {currentCard.bullets.map((b, i) => (
              <div
                key={i}
                className="min-w-0 p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-start gap-3 text-sm sm:text-base text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)]"
              >
                <span className="w-6 h-6 rounded-lg bg-[var(--accent-primary)] text-[var(--on-accent)] font-extrabold font-display text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 break-words leading-relaxed">
                  <MathText text={b} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 2. Formulas Cassetons / Editorial Note Cards */}
        {studio && currentCard.formulas && currentCard.formulas.length > 0 && (
          <RevealDeck
            subject={studio}
            items={currentCard.formulas}
            onReveal={() => playSound('tap')}
          />
        )}
        {!studio && currentCard.formulas && (
          <div className="space-y-3">
            {currentCard.formulas.map((f, i) =>
              isHumanities ? (
                <div
                  key={i}
                  className="min-w-0 p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2.5 shadow-[0_3px_0_0_var(--border-3d-edge)]"
                >
                  <div className="flex items-center gap-2 text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)]">
                    <span className="w-6 h-6 rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-text)] flex items-center justify-center shrink-0">
                      <Quote className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span>{f.name}</span>
                  </div>
                  <div className="px-3.5 py-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] border-l-4 border-l-[var(--accent-primary)] text-sm sm:text-[15px] leading-relaxed text-[var(--text-primary)]">
                    <EditorialText text={f.latex} />
                  </div>
                  <div className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    <strong className="text-[var(--accent-text)]">
                      Kiedy użyć:
                    </strong>{' '}
                    <EditorialText text={f.whenToUse} />
                  </div>
                </div>
              ) : (
                <div
                  key={i}
                  className="min-w-0 p-4 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] space-y-2 shadow-[0_3px_0_0_var(--border-3d-edge)]"
                >
                  <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                    {f.name}
                  </div>
                  <div className="max-w-full overflow-x-auto p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
                    <MathText text={f.latex} block />
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    <strong className="text-[var(--accent-text)]">
                      Kiedy użyć:
                    </strong>{' '}
                    <MathText text={f.whenToUse} />
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* 3. Example — progresywne odsłanianie kroków + mikro-checkpoint */}
        {currentCard.steps && studio && (
          <StudioSectionHeading>
            {STUDIO_META[studio].exampleHeading}
          </StudioSectionHeading>
        )}
        {currentCard.steps && (
          <ProgressiveExampleSteps
            steps={currentCard.steps}
            checkpoint={currentCard.checkpoint}
            isHumanities={isHumanities}
            onReveal={() => playSound('tap')}
          />
        )}

        {/* 4. Trap E8 (ŹLE vs DOBRZE) */}
        {currentCard.trap && studio && (
          <ContrastDuel subject={studio} trap={currentCard.trap} />
        )}
        {currentCard.trap && !studio && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* WRONG */}
            <div className="min-w-0 p-4 rounded-2xl bg-[var(--danger)]/10 border-2 border-[var(--danger)] space-y-2.5 shadow-[0_3px_0_0_var(--danger)]">
              <div className="flex items-center gap-2 text-sm font-extrabold font-display">
                <XCircle className="w-5 h-5 shrink-0 text-[var(--danger)]" />
                <span className="text-[var(--text-primary)]">{currentCard.trap.wrongTitle}</span>
              </div>
              {isHumanities ? (
                <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] border-l-4 border-l-[var(--danger)] text-left text-sm leading-relaxed text-[var(--text-primary)]">
                  <EditorialText text={currentCard.trap.wrongMath} />
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
                  <MathText text={currentCard.trap.wrongMath} block />
                </div>
              )}
              <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                <MathText text={currentCard.trap.wrongNote} />
              </p>
            </div>

            {/* RIGHT */}
            <div className="min-w-0 p-4 rounded-2xl bg-[var(--success)]/10 border-2 border-[var(--success)] space-y-2.5 shadow-[0_3px_0_0_var(--success)]">
              <div className="flex items-center gap-2 text-sm font-extrabold font-display text-[var(--success)]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{currentCard.trap.rightTitle}</span>
              </div>
              {isHumanities ? (
                <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] border-l-4 border-l-[var(--success)] text-left text-sm leading-relaxed text-[var(--text-primary)]">
                  <EditorialText text={currentCard.trap.rightMath} />
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
                  <MathText text={currentCard.trap.rightMath} block />
                </div>
              )}
              <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                <MathText text={currentCard.trap.rightNote} />
              </p>
            </div>
          </div>
        )}
      </motion.div>

      {/* Rozgrzewka wplecona w lekcję — zamiast pustego przejścia do zadań */}
      {isLastCard && !review && (
        <InlineLessonMiniGame lesson={lesson} />
      )}

      {/* Pływający czat Lumi tuż nad paskiem akcji (poza warstwą `fixed`) */}
      <LessonTutorBubble
        onOpen={() => {
          playSound('tap');
          setTutorOpen(true);
        }}
      />

      {/* Bottom Sticky Action Area (Respects AC-H2 & AC-H3 when 0 hearts!) */}
      <div className="sticky bottom-2 z-10 space-y-3 touch-manipulation p-3.5 sm:p-4 study-panel !bg-[color-mix(in_srgb,var(--bg-surface)_96%,transparent)] backdrop-blur-md shadow-[0_3px_0_0_var(--border-3d-edge),0_10px_0_0_var(--bg-canvas)] sm:static sm:shadow-[0_4px_0_0_var(--border-3d-edge)] sm:backdrop-blur-none">
        {isLastCard && isZeroHearts && !review && (
          <div className="p-3.5 rounded-2xl bg-[var(--danger)]/12 border border-[var(--danger)]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              <TactileHeartIcon size={20} variant="cracked" className="mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-[var(--text-primary)]">
                  Masz 0 serc. Odzyskaj serce, żeby rozwiązywać zadania
                </div>
                {secondsToNextHeart !== null && (
                  <div className="font-extrabold tabular-nums text-[var(--danger)]">
                    Kolejne darmowe serce za {formatHeartCountdown(secondsToNextHeart)}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <TactileButton
                variant="info"
                size="sm"
                onClick={() => setRescueModalOpen(true)}
              >
                Misja Ratunkowa
              </TactileButton>
              <TactileButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  onClose();
                  setActiveTab('profile', 'shop');
                }}
              >
                Sklep (80 monet)
              </TactileButton>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <p className="shrink-0 text-xs font-extrabold tabular-nums text-[var(--text-secondary)] sm:text-sm">
            Karta {safeIndex + 1} z {cards.length}
          </p>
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
        </div>
        <div className="flex gap-3 sm:justify-end">
          {safeIndex > 0 && (
            <TactileButton variant="secondary" onClick={() => selectCard(safeIndex - 1, true)}>
              <ArrowLeft className="size-4 shrink-0" />
              <span>Wstecz</span>
            </TactileButton>
          )}
          {isLastCard && review ? (
            <TactileButton fullWidth className="sm:!w-auto sm:min-w-[260px]" onClick={() => onClose(true)}>
              Zakończ powtórkę materiału
            </TactileButton>
          ) : isLastCard ? (
            <TactileButton variant="primary" fullWidth disabled={isZeroHearts} className="sm:!w-auto sm:min-w-[260px]" onClick={onStartTasks}>
              <Play className="size-4 shrink-0" />
              <span>{state.completedLessonIds.includes(lesson.id) ? 'Rozwiąż zadania ponownie' : 'Przejdź do zadań'}</span>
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
