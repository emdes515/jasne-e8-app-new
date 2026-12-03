'use client';

import React, { useId, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronsDown,
  Lightbulb,
  LockKeyhole,
  XCircle,
} from 'lucide-react';
import { BentoTheoryCard } from '../../types/domain';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';
import { EditorialText } from './EditorialText';

interface ProgressiveExampleStepsProps {
  steps: NonNullable<BentoTheoryCard['steps']>;
  checkpoint?: BentoTheoryCard['checkpoint'];
  isHumanities: boolean;
  onReveal?: () => void;
}

function CheckpointCard({
  checkpoint,
}: {
  checkpoint: NonNullable<BentoTheoryCard['checkpoint']>;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const questionId = useId();
  const feedbackId = useId();
  const isCorrect = selectedId === checkpoint.correctOptionId;
  const feedback = selectedId
    ? checkpoint.feedbackByOptionId?.[selectedId] ??
      (isCorrect
        ? 'Dobrze — możesz odsłonić wynik i porównać go ze swoją odpowiedzią.'
        : 'Jeszcze nie — sprawdź wzór i spróbuj ponownie.')
    : null;

  return (
    <section
      aria-labelledby={questionId}
      className="rounded-2xl border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/8 p-4"
    >
      <div className="flex items-center gap-2 text-xs font-extrabold font-display text-[var(--accent-text)]">
        <Lightbulb className="size-4 shrink-0" aria-hidden="true" />
        <span>Mikro-checkpoint</span>
      </div>
      <h3 id={questionId} className="mt-1.5 text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)]">
        <MathText text={checkpoint.question} />
      </h3>
      <div className="mt-3 grid gap-2" role="group" aria-labelledby={questionId}>
        {checkpoint.options.map((option) => {
          const isSelected = selectedId === option.id;
          const isCorrectOption = option.id === checkpoint.correctOptionId;
          const stateClass = !isSelected
            ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]'
            : isCorrectOption
              ? 'border-[var(--success)] bg-[var(--success)]/12'
              : 'border-[var(--danger)] bg-[var(--danger)]/12';
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              aria-describedby={isSelected ? feedbackId : undefined}
              disabled={isCorrect}
              onClick={() => setSelectedId(option.id)}
              className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left text-sm font-bold text-[var(--text-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] disabled:cursor-default ${stateClass}`}
            >
              <span
                aria-hidden="true"
                className="grid size-6 shrink-0 place-items-center rounded-lg bg-[var(--bg-elevated)] text-xs font-extrabold text-[var(--accent-text)]"
              >
                {option.id.toUpperCase()}
              </span>
              <span className="min-w-0 leading-snug">
                <MathText text={option.label} />
              </span>
            </button>
          );
        })}
      </div>
      <p
        id={feedbackId}
        role="status"
        aria-live="polite"
        className={`mt-2.5 flex items-start gap-2 text-xs sm:text-sm leading-relaxed ${
          !selectedId
            ? 'text-[var(--text-secondary)]'
            : isCorrect
              ? 'text-[var(--success)]'
              : 'text-[var(--danger)]'
        }`}
      >
        {selectedId &&
          (isCorrect ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ))}
        <span>
          {feedback ?? 'Wybierz odpowiedź, żeby sprawdzić swoje rozumienie kroku.'}
        </span>
      </p>
    </section>
  );
}

/**
 * Przykład z progresywnym odsłanianiem kroków. Uczeń najpierw próbuje sam,
 * a dopiero potem odkrywa kolejny krok lub całe rozwiązanie.
 */
export function ProgressiveExampleSteps({
  steps,
  checkpoint,
  isHumanities,
  onReveal,
}: ProgressiveExampleStepsProps) {
  const [visibleCount, setVisibleCount] = useState(() =>
    checkpoint && steps.length === 1 ? 0 : Math.min(1, steps.length)
  );
  const reducedMotion = useHydrationSafeReducedMotion();
  const allRevealed = visibleCount >= steps.length;
  const beforeResult = steps.length - 1;
  const showCheckpoint = checkpoint && visibleCount >= beforeResult;
  const countId = useId();

  const revealNext = () => {
    setVisibleCount((count) => Math.min(count + 1, steps.length));
    onReveal?.();
  };

  const revealAll = () => {
    setVisibleCount(checkpoint ? beforeResult : steps.length);
    onReveal?.();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-bold text-[var(--text-secondary)]">
          Rozwiązanie krok po kroku
        </p>
        <p
          id={countId}
          aria-live="polite"
          className="text-xs font-extrabold tabular-nums text-[var(--accent-text)]"
        >
          {visibleCount} z {steps.length}
        </p>
      </div>

      <ol className="space-y-2.5" aria-labelledby={countId}>
        {steps.map((step, index) => {
          const isResultStep = index === beforeResult;
          return (
            <React.Fragment key={step.stepNumber}>
              {isResultStep && showCheckpoint && checkpoint && (
                <li className="list-none">
                  <CheckpointCard checkpoint={checkpoint} />
                </li>
              )}
              {index < visibleCount && (
                <motion.li
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY}
                className={`rounded-2xl border p-3.5 sm:p-4 ${
                  isResultStep
                    ? 'border-[var(--success)]/55 bg-[var(--success)]/8'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg text-xs font-extrabold font-display tabular-nums ${
                      isResultStep
                        ? 'bg-[var(--success)] text-[var(--on-success)]'
                        : 'bg-[var(--accent-primary)]/14 text-[var(--accent-text)]'
                    }`}
                  >
                    {step.stepNumber}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)]">
                      <MathText text={step.title} />
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      <MathText text={step.content} />
                    </p>
                    {step.equations?.map((equation) =>
                      isHumanities ? (
                        <div
                          key={equation}
                          className={`mt-2 rounded-xl border px-3 py-2 text-sm leading-relaxed ${
                            isResultStep
                              ? 'border-[var(--success)]/45 bg-[var(--success)]/10 font-semibold text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] border-l-2 border-l-[var(--accent-primary)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                          }`}
                        >
                          <EditorialText text={equation} />
                        </div>
                      ) : (
                        <div
                          key={equation}
                          className="mt-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
                        >
                          <MathText text={equation} block />
                        </div>
                      )
                    )}
                  </div>
                </div>
                </motion.li>
              )}
            </React.Fragment>
          );
        })}
      </ol>

      {!allRevealed && (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
            <LockKeyhole className="size-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <span>
              Najpierw spróbuj samodzielnie. Kolejny krok odsłonisz, kiedy będziesz gotowy.
            </span>
          </div>
          <div className="mt-3 flex flex-col sm:flex-row gap-2">
            <TactileButton variant="secondary" size="sm" fullWidth onClick={revealNext}>
              <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
              <span>{showCheckpoint ? 'Pokaż wynik' : 'Pokaż kolejny krok'}</span>
            </TactileButton>
            {!showCheckpoint && (
              <TactileButton variant="secondary" size="sm" fullWidth onClick={revealAll}>
                <ChevronsDown className="size-4 shrink-0" aria-hidden="true" />
                <span>{checkpoint ? 'Przejdź do checkpointu' : 'Pokaż wszystkie kroki'}</span>
              </TactileButton>
            )}
          </div>
        </div>
      )}

      {allRevealed && !checkpoint && (
        <p className="flex items-center gap-2 text-xs font-bold text-[var(--success)]">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Wszystkie kroki odsłonięte — czas sprawdzić je w zadaniu.</span>
        </p>
      )}
    </div>
  );
}
