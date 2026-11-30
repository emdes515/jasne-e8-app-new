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
import { formatHeartCountdown } from '../../lib/lumiCopy';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';
import { TactileHeartIcon } from '../ui/TactileHeartIcon';

interface BentoTheoryTabsProps {
  lesson: LessonDefinition;
  savedCard?: string;
  review: boolean;
  onCardChange: (id: string) => void;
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

function getTabLabel(lesson: LessonDefinition, cardId: BentoTheoryCard['id']): string {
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

/**
 * Strips `\text{...}` LaTeX wrappers and common math spacing tokens
 * so Polish/English editorial notes render as clean prose.
 */
function stripTextWrappers(segment: string): string {
  let result = '';
  let i = 0;

  while (i < segment.length) {
    if (segment.startsWith('\\text{', i)) {
      i += 6;
      let depth = 1;
      let inner = '';
      while (i < segment.length && depth > 0) {
        if (segment[i] === '{') depth += 1;
        else if (segment[i] === '}') depth -= 1;
        if (depth > 0) inner += segment[i];
        i += 1;
      }
      result += stripTextWrappers(inner);
      continue;
    }
    result += segment[i];
    i += 1;
  }

  return result
    .replace(/\\qquad/g, '  ')
    .replace(/\\quad/g, ' ')
    .replace(/\\[,;:]/g, ' ')
    .replace(/\\(?:implies|Rightarrow|rightarrow|to)\b/g, '→')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\\\(?![a-zA-Z])/g, '\n')
    .replace(/[ \t]{2,}/g, ' ');
}

/**
 * Strips `\text{...}` LaTeX wrappers and common math spacing tokens outside `$...$`
 * so Polish/English editorial notes render as clean prose while preserving inline math.
 */
function cleanEditorialText(raw: string): string {
  if (!raw) return '';
  return raw
    .split(/(\$[^$]+\$)/g)
    .map((part) => (part.startsWith('$') && part.endsWith('$') ? part : stripTextWrappers(part)))
    .join('')
    .trim();
}

function EditorialText({ text }: { text: string }) {
  const cleaned = cleanEditorialText(text);
  return <MathText text={cleaned} className="leading-relaxed whitespace-pre-line" />;
}

export function BentoTheoryTabs({
  lesson,
  savedCard,
  review,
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

  const [cardIndex, setCardIndex] = useState(() =>
    Math.max(0, lesson.theory.findIndex((card) => card.id === savedCard))
  );
  const reducedMotion = useReducedMotion();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusNextHeading = useRef(false);
  const currentCard = lesson.theory[cardIndex];
  const isLastCard = cardIndex === lesson.theory.length - 1;

  const selectCard = (index: number, moveFocus = false) => {
    if (index === cardIndex) return;
    focusNextHeading.current = moveFocus;
    playSound('tabSwitch');
    setCardIndex(index);
    onCardChange(lesson.theory[index].id);
  };

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (focusNextHeading.current) {
      focusNextHeading.current = false;
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [cardIndex]);

  const isZeroHearts = state.hearts <= 0;
  const isHumanities =
    lesson.subjectId === 'polish' || lesson.subjectId === 'english';

  return (
    <div className="space-y-3.5 sm:space-y-4 pb-5">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 study-panel">
        <div className="flex items-center justify-between gap-2 sm:contents">
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="Wróć z lekcji"
            className="sm:order-1 min-w-[44px] min-h-[44px] rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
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
          <h1 className="text-base sm:text-lg font-extrabold font-display text-[var(--text-primary)] break-words">
            {lesson.title}
          </h1>
          <div className="text-xs font-bold tabular-nums text-[var(--text-secondary)]">
            {lesson.nodeNumber ? `Lekcja ${lesson.nodeNumber}` : lesson.chapterTitle}
          </div>
        </div>
      </div>

      {/* 4 Pill Tabs with Shared layoutId Capsule */}
      <div
        role="tablist"
        aria-label="Karty teorii"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-md bg-[var(--bg-inset)] shadow-[var(--shadow-well)]"
      >
        {lesson.theory.map((card, index) => {
          const IconComp = TAB_ICONS[card.id];
          const label = getTabLabel(lesson, card.id);
          const isSelected = index === cardIndex;
          return (
            <button
              key={card.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => selectCard(index)}
              className="relative min-h-[46px] px-2.5 sm:px-3 py-2 rounded-md flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold font-display cursor-pointer select-none"
            >
              {isSelected && (
                <motion.span
                  layoutId="bento-theory-capsule"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-sm bg-[var(--bg-raised)] shadow-[var(--shadow-card)]"
                />
              )}
              <IconComp
                className={`relative z-10 w-4 h-4 shrink-0 ${
                  isSelected
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              />
              <span
                className={`relative z-10 text-center leading-tight ${
                  isSelected
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
        initial={reducedMotion ? false : { opacity: 0, x: 14, scale: 0.99 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={reducedMotion ? { duration: 0.1 } : SPRING_SNAPPY}
        className="study-panel p-4 sm:p-5 space-y-3.5"
      >
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="text-lg sm:text-xl font-extrabold font-display text-[var(--text-primary)]">
            <MathText text={currentCard.title} />
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            <MathText text={currentCard.subtitle} />
          </p>
        </div>

        {/* 1. Essence Bullets */}
        {currentCard.bullets && (
          <div className="space-y-3">
            {currentCard.bullets.map((b, i) => (
              <div
                key={i}
                className="p-4 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-start gap-3 text-sm sm:text-base text-[var(--text-primary)]"
              >
                <span className="w-6 h-6 rounded-sm bg-[var(--subject)] text-white font-extrabold font-display text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {i + 1}
                </span>
                <div className="leading-relaxed">
                  <MathText text={b} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 2. Formulas Cassetons / Editorial Note Cards */}
        {currentCard.formulas && (
          <div className="space-y-3">
            {currentCard.formulas.map((f, i) =>
              isHumanities ? (
                <div
                  key={i}
                  className="p-4 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2.5"
                >
                  <div className="flex items-center gap-2 text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)]">
                    <span className="w-6 h-6 rounded-md bg-[var(--accent-primary)]/15 text-[var(--accent-text)] flex items-center justify-center shrink-0">
                      <Quote className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span>{f.name}</span>
                  </div>
                  <div className="px-3.5 py-3 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] border-l-4 border-l-[var(--accent-primary)] text-sm sm:text-[15px] leading-relaxed text-[var(--text-primary)]">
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
                  className="p-4 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2"
                >
                  <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                    {f.name}
                  </div>
                  <div className="p-3 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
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

        {/* 3. Example 3 Steps */}
        {currentCard.steps && (
          <ol className="worked-example" aria-label="Rozwiązanie krok po kroku">
            {currentCard.steps.map((step, index, steps) => (
              <li key={step.stepNumber} className="worked-example-step">
                <span className="worked-example-number" aria-hidden="true">{step.stepNumber}</span>
                <div className="min-w-0">
                  <h3 className="font-extrabold">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                    <MathText text={step.content} />
                  </p>
                  {step.equations?.map((equation) =>
                    isHumanities ? (
                      <div
                        key={equation}
                        className={
                          index === steps.length - 1
                            ? 'mt-2 rounded-xl bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/40 px-3.5 py-2.5 text-sm leading-relaxed font-semibold text-[var(--text-primary)]'
                            : 'mt-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] border-l-2 border-l-[var(--accent-primary)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)]'
                        }
                      >
                        <EditorialText text={equation} />
                      </div>
                    ) : (
                      <MathText key={equation} text={equation} block className={index === steps.length - 1 ? 'worked-equation worked-equation-result' : 'worked-equation'} />
                    )
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        {/* 4. Trap E8 (ŹLE vs DOBRZE) */}
        {currentCard.trap && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* WRONG */}
            <div className="p-4 rounded-md bg-[var(--danger)]/10 border border-[var(--danger)] space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-extrabold font-display">
                <XCircle className="w-5 h-5 shrink-0 text-[var(--danger-text)]" />
                <span className="text-[var(--text-primary)]">{currentCard.trap.wrongTitle}</span>
              </div>
              {isHumanities ? (
                <div className="p-3 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] border-l-4 border-l-[var(--danger)] text-left text-sm leading-relaxed text-[var(--text-primary)]">
                  <EditorialText text={currentCard.trap.wrongMath} />
                </div>
              ) : (
                <div className="p-3 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
                  <MathText text={currentCard.trap.wrongMath} block />
                </div>
              )}
              <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                {currentCard.trap.wrongNote}
              </p>
            </div>

            {/* RIGHT */}
            <div className="p-4 rounded-md bg-[var(--success)]/10 border border-[var(--success)] space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-extrabold font-display text-[var(--success)]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{currentCard.trap.rightTitle}</span>
              </div>
              {isHumanities ? (
                <div className="p-3 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] border-l-4 border-l-[var(--success)] text-left text-sm leading-relaxed text-[var(--text-primary)]">
                  <EditorialText text={currentCard.trap.rightMath} />
                </div>
              ) : (
                <div className="p-3 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
                  <MathText text={currentCard.trap.rightMath} block />
                </div>
              )}
              <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                {currentCard.trap.rightNote}
              </p>
            </div>
          </div>
        )}
      </motion.div>

      {/* Bottom Sticky Action Area (Respects AC-H2 & AC-H3 when 0 hearts!) */}
      <div className="p-4 study-panel space-y-3">
        {isLastCard && isZeroHearts && !review && (
          <div className="p-3.5 rounded-md bg-[var(--danger)]/12 border border-[var(--danger)]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              <TactileHeartIcon size={20} variant="cracked" className="mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-[var(--text-primary)]">
                  Masz 0 serc — odzyskaj serce, żeby rozwiązywać zadania
                </div>
                {secondsToNextHeart !== null && (
                  <div className="font-extrabold tabular-nums text-[var(--danger-text)]">
                    Kolejne darmowe serce za {formatHeartCountdown(secondsToNextHeart)}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <TactileButton
                variant="secondary"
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

        <p className="text-sm tabular-nums text-[var(--text-secondary)]">
          Karta {cardIndex + 1} z {lesson.theory.length}
        </p>
        <div className="flex gap-3">
          {cardIndex > 0 && (
            <TactileButton variant="secondary" onClick={() => selectCard(cardIndex - 1, true)}>
              <ArrowLeft className="size-4 shrink-0" />
              <span>Wstecz</span>
            </TactileButton>
          )}
          {isLastCard && review ? (
            <TactileButton fullWidth onClick={() => onClose(true)}>Zakończ powtórkę materiału</TactileButton>
          ) : isLastCard ? (
            <TactileButton variant="primary" fullWidth disabled={isZeroHearts} onClick={onStartTasks}>
              <Play className="size-4 shrink-0" />
              <span>{state.completedLessonIds.includes(lesson.id) ? 'Rozwiąż zadania ponownie' : 'Przejdź do zadań'}</span>
            </TactileButton>
          ) : (
            <TactileButton variant="primary" fullWidth onClick={() => selectCard(cardIndex + 1, true)}>
              <span>Dalej</span>
              <ArrowRight className="size-4 shrink-0" />
            </TactileButton>
          )}
        </div>
      </div>
    </div>
  );
}
