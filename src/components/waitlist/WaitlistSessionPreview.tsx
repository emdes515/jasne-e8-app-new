'use client';

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Lightbulb,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { LumiMood } from '../../types/domain';
import { SPRING_SNAPPY, SPRING_TACTILE } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { LumiMascot } from '../mascot/LumiMascot';
import { MathText } from '../ui/MathText';

type PreviewStageId = 'zasada' | 'zadanie' | 'pulapka';
type OptionId = 'A' | 'B' | 'C';

const PREVIEW_EASE = [0.16, 1, 0.3, 1] as const;

const STAGES: ReadonlyArray<{
  id: PreviewStageId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'zasada', label: 'Zasada', shortLabel: 'Zasada', icon: Lightbulb },
  { id: 'zadanie', label: 'Zadanie CKE', shortLabel: 'Zadanie CKE', icon: BookOpen },
  { id: 'pulapka', label: 'Pułapka CKE', shortLabel: 'Pułapka CKE', icon: ShieldAlert },
];

const QUIZ_OPTIONS: ReadonlyArray<{
  id: OptionId;
  math: string;
  isCorrect: boolean;
}> = [
  { id: 'A', math: '$2^6$', isCorrect: true },
  { id: 'B', math: '$2^{14}$', isCorrect: false },
  { id: 'C', math: '$1^6$', isCorrect: false },
];

const PRINCIPLE_STEPS: ReadonlyArray<{
  label: string;
  math: string;
  accent?: boolean;
}> = [
  {
    label: 'Ta sama podstawa zostaje:',
    math: '$2$',
  },
  {
    label: 'Wykładniki odejmujemy:',
    math: '$10 - 4 = 6$',
  },
  {
    label: 'Wynik po uproszczeniu:',
    math: '$2^{10} : 2^4 = 2^{10-4} = 2^6$',
    accent: true,
  },
];

function subscribeVisibility(onChange: () => void): () => void {
  if (typeof document === 'undefined') return () => {};
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

function getVisibilitySnapshot(): boolean {
  if (typeof document === 'undefined') return true;
  return document.visibilityState === 'visible';
}

export function WaitlistSessionPreview() {
  const uid = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useHydrationSafeReducedMotion();
  const isInView = useInView(containerRef, { amount: 0.3 });
  const isPageVisible = useSyncExternalStore(
    subscribeVisibility,
    getVisibilitySnapshot,
    () => true,
  );

  const [stage, setStage] = useState<PreviewStageId>('zasada');
  const [selectedOption, setSelectedOption] = useState<OptionId | null>(null);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedWithin, setIsFocusedWithin] = useState(false);

  const stageIndex = STAGES.findIndex((item) => item.id === stage);
  const progressFraction = (stageIndex + 1) / STAGES.length;

  const isAutoPlaying =
    !prefersReduced &&
    !hasUserInteracted &&
    !isHovered &&
    !isFocusedWithin &&
    isInView &&
    isPageVisible;

  useEffect(() => {
    if (!isAutoPlaying) return;

    let timer: ReturnType<typeof setTimeout>;
    if (stage === 'zasada') {
      timer = setTimeout(() => {
        setStage('zadanie');
      }, 3000);
    } else if (stage === 'zadanie' && selectedOption === null) {
      timer = setTimeout(() => {
        setSelectedOption('A');
      }, 1000);
    } else if (stage === 'zadanie' && selectedOption !== null) {
      timer = setTimeout(() => {
        setStage('pulapka');
      }, 2200);
    } else {
      timer = setTimeout(() => {
        setSelectedOption(null);
        setStage('zasada');
      }, 3200);
    }

    return () => clearTimeout(timer);
  }, [isAutoPlaying, stage, selectedOption]);

  const handleSelectStage = (nextStage: PreviewStageId) => {
    setHasUserInteracted(true);
    setStage(nextStage);
  };

  const handleSelectOption = (optionId: OptionId) => {
    setHasUserInteracted(true);
    setSelectedOption(optionId);
  };

  const getLumiMood = (): LumiMood => {
    if (stage === 'zadanie') {
      if (selectedOption === 'A') return 'celebrate';
      if (selectedOption !== null) return 'supportive';
      return 'happy';
    }
    if (stage === 'pulapka') return 'thinking';
    return 'focused';
  };

  const lumiMood = getLumiMood();
  const isCorrectSelected = selectedOption === 'A';
  const isWrongSelected = selectedOption !== null && selectedOption !== 'A';

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocusedWithin(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusedWithin(false);
        }
      }}
      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden min-w-0"
    >
      {/* Nagłówek podglądu sesji */}
      <div className="px-4 sm:px-5 pt-4 pb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <LumiMascot mood={lumiMood} size="xs" />
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold font-display tracking-tight text-[var(--text-primary)] leading-snug">
              Zobacz, jak działa 10&nbsp;minut z&nbsp;Jasne.
            </h3>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              Matematyka E8 — potęgi o&nbsp;tej samej podstawie
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-mono font-bold tabular-nums text-[var(--text-secondary)]">
          Etap {stageIndex + 1}/3
        </span>
      </div>

      {/* Pasek postępu na GPU (scaleX) */}
      <div
        className="h-1 w-full bg-[var(--bg-elevated)] overflow-hidden"
        aria-hidden="true"
      >
        <motion.div
          className="h-full w-full bg-[var(--accent-primary)]"
          style={{ transformOrigin: 'left center' }}
          initial={false}
          animate={{ scaleX: progressFraction }}
          transition={
            prefersReduced
              ? { duration: 0.14, ease: PREVIEW_EASE }
              : { duration: 0.28, ease: PREVIEW_EASE }
          }
        />
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Zakładki 3 etapów z layoutId */}
        <div
          role="tablist"
          aria-label="Etapy krótkiej sesji w Jasne."
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]/80"
        >
          {STAGES.map((item) => {
            const active = stage === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                id={`${uid}-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`${uid}-panel-${item.id}`}
                onClick={() => handleSelectStage(item.id)}
                className={`relative min-h-[40px] px-1.5 sm:px-2.5 py-1.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-display font-bold transition-colors cursor-pointer select-none ${
                  active
                    ? 'text-[var(--on-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`${uid}-tab-indicator`}
                    transition={prefersReduced ? { duration: 0.12 } : SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg bg-[var(--accent-primary)]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className="relative z-10 w-3.5 h-3.5 shrink-0 hidden min-[380px]:inline-block"
                  aria-hidden="true"
                />
                <span className="relative z-10 truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Treść aktywnego etapu */}
        <div className="min-h-[238px] sm:min-h-[224px] flex flex-col">
          <AnimatePresence mode="wait">
            {stage === 'zasada' && (
              <motion.div
                key="stage-zasada"
                id={`${uid}-panel-zasada`}
                role="tabpanel"
                aria-labelledby={`${uid}-tab-zasada`}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0.01, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -5 }}
                transition={{ duration: 0.2, ease: PREVIEW_EASE }}
                className="space-y-3"
              >
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3.5 space-y-2">
                  <div className="text-xs font-bold font-display text-[var(--accent-text)]">
                    Krótka pigułka CKE
                  </div>
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                    Dzielenie potęg o&nbsp;tej samej podstawie:
                  </p>
                  <div className="inline-flex items-center rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-base sm:text-lg font-bold text-[var(--text-primary)]">
                    <MathText text="$a^m : a^n = a^{m-n}$" />
                  </div>
                </div>

                <div className="space-y-2">
                  {PRINCIPLE_STEPS.map((step, idx) => (
                    <motion.div
                      key={step.label}
                      initial={
                        prefersReduced ? { opacity: 0 } : { opacity: 0.01, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        prefersReduced
                          ? { duration: 0.14 }
                          : {
                              duration: 0.22,
                              delay: 0.06 + idx * 0.055,
                              ease: PREVIEW_EASE,
                            }
                      }
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm ${
                        step.accent
                          ? 'bg-[var(--accent-primary)]/10 border-[var(--accent-primary)]/40 text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-elevated)]/65 border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <span>{step.label}</span>
                      <MathText
                        text={step.math}
                        className="font-bold text-[var(--text-primary)]"
                      />
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {stage === 'zadanie' && (
              <motion.div
                key="stage-zadanie"
                id={`${uid}-panel-zadanie`}
                role="tabpanel"
                aria-labelledby={`${uid}-tab-zadanie`}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0.01, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -5 }}
                transition={{ duration: 0.2, ease: PREVIEW_EASE }}
                className="space-y-3"
              >
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3.5">
                  <div className="text-xs font-bold font-display text-[var(--accent-text)]">
                    Zadanie zamknięte CKE
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-extrabold font-display text-[var(--text-primary)]">
                    <MathText text="Ile wynosi $2^{10} : 2^4$?" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {QUIZ_OPTIONS.map((option) => {
                    const isSelected = selectedOption === option.id;
                    const showCorrect = isSelected && option.isCorrect;
                    const showWrong = isSelected && !option.isCorrect;

                    return (
                      <motion.button
                        key={option.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleSelectOption(option.id)}
                        whileTap={prefersReduced ? undefined : { scale: 0.97 }}
                        transition={SPRING_TACTILE}
                        className={`min-h-[48px] px-2.5 py-2 rounded-xl border flex items-center justify-center gap-2 text-sm font-bold transition-colors cursor-pointer select-none ${
                          showCorrect
                            ? 'bg-[var(--success)]/15 border-[var(--success)] text-[var(--text-primary)]'
                            : showWrong
                              ? 'bg-[var(--danger)]/15 border-[var(--danger)] text-[var(--text-primary)]'
                              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--text-secondary)]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-md border flex items-center justify-center text-xs font-extrabold font-display shrink-0 transition-colors ${
                            showCorrect
                              ? 'bg-[var(--success)] text-[var(--on-success)] border-[var(--success-edge)]'
                              : showWrong
                                ? 'bg-[var(--danger)] text-[var(--on-danger)] border-[var(--danger-edge)]'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {showCorrect ? (
                            <svg
                              viewBox="0 0 24 24"
                              className="w-3.5 h-3.5 stroke-current"
                              fill="none"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <motion.path
                                d="M5 13l4 4L19 7"
                                initial={{ pathLength: prefersReduced ? 1 : 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 0.22, ease: PREVIEW_EASE }}
                              />
                            </svg>
                          ) : showWrong ? (
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            option.id
                          )}
                        </span>
                        <MathText text={option.math} className="font-bold" />
                      </motion.button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  {isCorrectSelected ? (
                    <motion.div
                      key="feedback-correct"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0.01, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18, ease: PREVIEW_EASE }}
                      className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/45 px-3 py-2 text-xs font-semibold text-[var(--success-text)] flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <MathText text="Świetnie! Odejmujesz wykładniki: $10 - 4 = 6$." />
                    </motion.div>
                  ) : isWrongSelected ? (
                    <motion.div
                      key="feedback-wrong"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0.01, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18, ease: PREVIEW_EASE }}
                      className="rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/40 px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
                    >
                      <MathText text="To częsty błąd — przy dzieleniu podstawa $2$ zostaje, a wykładniki odejmujemy." />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="feedback-idle"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="rounded-xl bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]"
                    >
                      Kliknij odpowiedź A, B lub C albo poczekaj na&nbsp;podpowiedź Lumi.
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {stage === 'pulapka' && (
              <motion.div
                key="stage-pulapka"
                id={`${uid}-panel-pulapka`}
                role="tabpanel"
                aria-labelledby={`${uid}-tab-pulapka`}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0.01, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -5 }}
                transition={{ duration: 0.2, ease: PREVIEW_EASE }}
                className="space-y-3"
              >
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold font-display text-[var(--accent-text)]">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Pułapka CKE</span>
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                    <MathText text="Uwaga na pułapkę: wykładniki odejmujemy, nie dzielimy ($10 - 4 = 6$, nie $10 : 4$)." />
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <motion.div
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0.01, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      prefersReduced
                        ? { duration: 0.14 }
                        : { duration: 0.22, delay: 0.05, ease: PREVIEW_EASE }
                    }
                    className="rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/35 px-3 py-2.5 text-xs space-y-1"
                  >
                    <div className="inline-flex items-center gap-1 font-bold text-[var(--danger)]">
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Zmyłka</span>
                    </div>
                    <div className="text-[var(--text-primary)] font-semibold">
                      <MathText text="$2^{10} : 2^4 \neq 2^{14}$ ani $1^6$" />
                    </div>
                  </motion.div>

                  <motion.div
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0.01, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      prefersReduced
                        ? { duration: 0.14 }
                        : { duration: 0.22, delay: 0.1, ease: PREVIEW_EASE }
                    }
                    className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/45 px-3 py-2.5 text-xs space-y-1"
                  >
                    <div className="inline-flex items-center gap-1 font-bold text-[var(--success-text)]">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>AI Tutor · 2/2 pkt</span>
                    </div>
                    <div className="text-[var(--text-primary)] font-semibold">
                      <MathText text="Poprawny zapis krok po kroku: $2^{10} : 2^4 = 2^{10-4} = 2^6$." />
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Stopka podglądu */}
        <div className="pt-2.5 border-t border-[var(--border-subtle)]/70 flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <span>
            {hasUserInteracted
              ? 'Tryb ręczny — sprawdź dowolny etap lub odpowiedź'
              : prefersReduced
                ? 'Kliknij zakładkę albo odpowiedź, aby sprawdzić'
                : 'Kliknij etap lub odpowiedź, aby przejąć sterowanie'}
          </span>
        </div>
      </div>
    </div>
  );
}
