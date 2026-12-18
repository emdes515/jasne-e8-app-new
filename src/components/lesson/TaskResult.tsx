'use client';

import type { Ref } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Coins,
  Flame,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { LumiLoadout, LumiMood, TaskDefinition, TaskEvalOutcome } from '../../types/domain';
import { hasVisualWork, type OpenWorkDraft } from '../../lib/openWork';
import { splitExplanationIntoSteps } from '../../lib/mathDelimiters';
import { LumiMascot } from '../mascot/LumiMascot';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';
import { OpenWorkPad } from './OpenWorkPad';
import { PhotoPreview } from './OpenWorkPhoto';

const OUTCOME_CONFIG = {
  correct: {
    title: 'Poprawna odpowiedź',
    subtitle: 'Dokładnie tak na egzaminie E8.',
    icon: CheckCircle2,
    color: 'var(--success)',
    cardClass:
      'border-[var(--success)]/50 bg-[var(--success)]/10 shadow-[0_3px_0_var(--success-edge)]',
    badgeClass: 'bg-[var(--success)] text-[var(--on-success)]',
  },
  wrong: {
    title: 'Odpowiedź do poprawy',
    subtitle: 'Zapisano w Banku Błędów, zobacz rozwiązanie krok po kroku.',
    icon: XCircle,
    color: 'var(--danger)',
    cardClass:
      'border-[var(--danger)]/45 bg-[var(--danger)]/10 shadow-[0_3px_0_var(--danger-edge)]',
    badgeClass: 'bg-[var(--danger)] text-[var(--on-danger)]',
  },
  partial: {
    title: 'Częściowe punkty',
    subtitle: 'Dobry kierunek, sprawdź brakujący element.',
    icon: AlertCircle,
    color: 'var(--accent-text)',
    cardClass:
      'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/10 shadow-[0_3px_0_var(--accent-primary-edge)]',
    badgeClass: 'bg-[var(--accent-primary)] text-[var(--on-accent)]',
  },
  ungraded: {
    title: 'Rozwiązanie porównane',
    subtitle: 'Sprawdź swój tok rozumowania z kluczem CKE.',
    icon: CheckCircle2,
    color: 'var(--accent-text)',
    cardClass: 'border-[var(--info)]/45 bg-[var(--info)]/10 shadow-[0_3px_0_var(--info-edge)]',
    badgeClass: 'bg-[var(--info)] text-[var(--on-info)]',
  },
} as const;

function splitPairSelection(task: TaskDefinition, value?: string): [string, string] {
  if (!value) return ['', ''];
  if (value.includes(':')) {
    const [a = '', b = ''] = value.split(':');
    return [a.trim(), b.trim()];
  }
  const sortedOpts = [...(task.options ?? [])].sort((a, b) => b.id.length - a.id.length);
  const opt = sortedOpts.find((o) => value.startsWith(o.id))?.id ?? '';
  const rest = opt ? value.slice(opt.length) : '';
  const reason = task.reasons?.find((r) => r.id === rest)?.id ?? '';
  return [opt, reason];
}

function formatOptionLabel(options: TaskDefinition['options'], id: string): string {
  if (!id) return '';
  const found = options?.find((o) => o.id === id);
  return found ? `${found.id} · ${found.label}` : id;
}

function CompositeAnswerComparison({
  task,
  userAnswer,
}: {
  task: TaskDefinition;
  userAnswer?: string;
}) {
  if (task.type === 'true_false_multi' && task.statements && task.statements.length > 0) {
    return (
      <div className="space-y-2" aria-label="Porównanie odpowiedzi dla stwierdzeń">
        {task.statements.map((stmt, idx) => {
          const rawUser = userAnswer?.[idx];
          const picked = rawUser && rawUser !== '_' ? rawUser : '';
          const correct = task.correctAnswer?.[idx] ?? '';
          const isMatch = Boolean(picked && correct && picked === correct);

          return (
            <div
              key={stmt.id}
              className={`rounded-xl border p-2.5 sm:p-3 space-y-1.5 ${
                isMatch
                  ? 'border-[var(--success)]/45 bg-[var(--success)]/8'
                  : 'border-[var(--danger)]/40 bg-[var(--danger)]/8'
              }`}
            >
              <div className="flex items-start gap-2 text-xs sm:text-sm text-[var(--text-primary)]">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-extrabold font-display text-[var(--accent-text)] tabular-nums">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1 break-words leading-snug">
                  <MathText text={stmt.text} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 pl-7 text-xs font-bold">
                <span className={isMatch ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                  Twoja: {picked || 'brak'}
                </span>
                {!isMatch && (
                  <span className="text-[var(--success)]">
                    Poprawna: {correct || 'brak'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (task.type === 'dual_choice' || task.type === 'choice_with_reason') {
    const [userFirst, userSecond] = splitPairSelection(task, userAnswer);
    const [correctFirst, correctSecond] = splitPairSelection(task, task.correctAnswer);

    const parts = [
      {
        title: task.type === 'choice_with_reason' ? 'Część 1 · Odpowiedź' : 'Część 1 · Pierwsza luka',
        userLabel: formatOptionLabel(task.options, userFirst),
        correctLabel: formatOptionLabel(task.options, correctFirst),
        isMatch: Boolean(userFirst && correctFirst && userFirst === correctFirst),
      },
      {
        title: task.type === 'choice_with_reason' ? 'Część 2 · Uzasadnienie' : 'Część 2 · Druga luka',
        userLabel: formatOptionLabel(task.reasons, userSecond),
        correctLabel: formatOptionLabel(task.reasons, correctSecond),
        isMatch: Boolean(userSecond && correctSecond && userSecond === correctSecond),
      },
    ];

    return (
      <div className="space-y-2" aria-label="Porównanie odpowiedzi dla części zadania">
        {parts.map((part) => (
          <div
            key={part.title}
            className={`rounded-xl border p-2.5 sm:p-3 space-y-1.5 ${
              part.isMatch
                ? 'border-[var(--success)]/45 bg-[var(--success)]/8'
                : 'border-[var(--danger)]/40 bg-[var(--danger)]/8'
            }`}
          >
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
              {part.title}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
              <div>
                <span className="block text-[11px] font-bold text-[var(--text-secondary)]">
                  Twoja odpowiedź
                </span>
                <span
                  className={`font-bold break-words ${
                    part.isMatch ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {part.userLabel ? <MathText text={part.userLabel} /> : 'Brak odpowiedzi'}
                </span>
              </div>
              {!part.isMatch && (
                <div>
                  <span className="block text-[11px] font-bold text-[var(--text-secondary)]">
                    Poprawna odpowiedź
                  </span>
                  <span className="font-bold text-[var(--success)] break-words">
                    <MathText text={part.correctLabel} />
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return null;
}

export function TaskResult({
  task,
  headingRef,
  outcome,
  xpAwarded,
  coinsEarned = 0,
  comboMultiplier = 1,
  loadout,
  userAnswer,
  tutorScore,
  tutorFeedback,
  tutorLabel,
  isSaved,
  onToggleSaved,
  onContinue,
  continueLabel,
  visualWork,
}: {
  task: TaskDefinition;
  headingRef: Ref<HTMLHeadingElement>;
  outcome: TaskEvalOutcome;
  xpAwarded: number;
  /** Opcjonalnie: monety zdobyte za to zadanie (brak lub 0 ukrywa plakietkę). */
  coinsEarned?: number;
  comboMultiplier?: number;
  loadout?: LumiLoadout;
  userAnswer?: string;
  tutorScore?: number;
  tutorFeedback?: string;
  tutorLabel?: string;
  isSaved: boolean;
  onToggleSaved: () => void;
  onContinue: () => void;
  continueLabel: string;
  visualWork: OpenWorkDraft;
}) {
  const prefersReduced = useReducedMotion();
  const cfg = OUTCOME_CONFIG[outcome];
  const Icon = cfg.icon;
  const expectedAnswer = task.options?.find((option) => option.id === task.correctAnswer)?.label ?? task.correctAnswer;
  const submittedAnswer = task.options?.find((option) => option.id === userAnswer)?.label ?? userAnswer;

  const lumiMood: LumiMood = outcome === 'wrong' ? 'supportive' : outcome === 'correct' ? 'happy' : 'thinking';

  const steps =
    task.explanationSteps && task.explanationSteps.length > 0
      ? task.explanationSteps
      : splitExplanationIntoSteps(task.explanation);

  const trapNote =
    task.ckeTrapNote?.trim() ||
    (outcome === 'wrong'
      ? 'Na egzaminie E8 dystraktory często powstają przez pominięcie znaku, zamianę kolejności działań lub złe zaokrąglenie. Sprawdź krok po kroku, gdzie rozeszły się wyniki.'
      : '');

  const goldenHabit = task.goldenHabit?.trim() || task.hints[0];

  return (
    <section
      className="study-panel task-result overflow-hidden"
      aria-labelledby="task-result-heading"
    >
      <div className="task-result-content">
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-3 py-3 sm:gap-3 sm:px-4 ${cfg.cardClass}`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
              <h2
                ref={headingRef}
                tabIndex={-1}
                id="task-result-heading"
                className="flex items-center gap-2 text-lg font-extrabold leading-tight focus-visible:outline-none sm:text-xl"
              >
                <Icon size={20} className="shrink-0" style={{ color: cfg.color }} aria-hidden="true" />
                <span>{cfg.title}</span>
              </h2>

              <div className="flex flex-wrap items-center gap-1.5">
                {comboMultiplier > 1.0 && outcome === 'correct' && (
                  <span
                    className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--combo-fire)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-extrabold font-display text-[var(--combo-fire)] tabular-nums"
                  >
                    <Flame size={12} className="fill-current" aria-hidden="true" />
                    x{comboMultiplier.toFixed(1)}
                  </span>
                )}
                {xpAwarded > 0 && (
                  <span
                    className="inline-flex min-h-7 items-center gap-1 rounded-full bg-[var(--accent-primary)] px-2.5 py-0.5 text-xs font-extrabold font-display text-[var(--on-accent)] tabular-nums shadow-[0_2px_0_var(--accent-primary-edge)]"
                    aria-label={`Zdobyto ${xpAwarded} punktów doświadczenia`}
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    +{xpAwarded} XP
                  </span>
                )}
                {coinsEarned > 0 && (
                  <span
                    className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--accent-primary)]/60 bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-extrabold font-display text-[var(--accent-text)] tabular-nums shadow-[0_2px_0_var(--accent-primary-edge)]"
                    aria-label={`Zdobyto ${coinsEarned} monet`}
                  >
                    <Coins size={12} aria-hidden="true" />
                    +{coinsEarned}
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs font-medium text-[var(--text-secondary)]">
              {tutorScore !== undefined
                ? `${tutorScore}/2 pkt · ${tutorLabel ?? 'Ocena symulowana'} · ${cfg.subtitle}`
                : cfg.subtitle}
            </p>
          </div>
          <div aria-hidden="true" className="shrink-0">
            <LumiMascot mood={lumiMood} loadout={loadout} size="xs" />
          </div>
        </div>

        {/* 2. Answer comparison on wrong/partial closed/numeric tasks */}
        {(outcome === 'wrong' || outcome === 'partial') && task.type !== 'open' && (
          task.type === 'true_false_multi' ||
          task.type === 'dual_choice' ||
          task.type === 'choice_with_reason' ? (
            <CompositeAnswerComparison task={task} userAnswer={userAnswer} />
          ) : (
            <dl className="task-result-answers">
              {submittedAnswer && (
                <div className="border-[var(--danger)]/40 bg-[var(--danger)]/8">
                  <dt>Twoja odpowiedź</dt>
                  <dd className="text-[var(--danger)]">
                    <MathText text={submittedAnswer} />
                  </dd>
                </div>
              )}
              <div className="border-[var(--success)]/45 bg-[var(--success)]/10">
                <dt>Poprawna odpowiedź</dt>
                <dd className="text-[var(--success)]">
                  <MathText text={expectedAnswer} />
                </dd>
              </div>
            </dl>
          )
        )}

        {/* 3. Structured 3-Section Explanation */}
        <div className="space-y-2.5">
          {/* Section A: Step-by-step solution */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 sm:p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
              1. Rozwiązanie krok po kroku
            </h3>
            <ol className="space-y-2">
              {steps.map((step, index) => (
                <li
                  key={index}
                  className="relative isolate flex items-start gap-2.5 rounded-md text-sm leading-relaxed text-[var(--text-primary)] sm:text-[15px]"
                >
                  {index === 0 && outcome !== 'ungraded' && (
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-1.5 -inset-y-1 -z-10 rounded-md bg-[var(--accent-primary)]"
                      initial={prefersReduced ? false : { opacity: 0 }}
                      animate={prefersReduced ? { opacity: 0 } : { opacity: [0, 0.16, 0] }}
                      transition={{ duration: prefersReduced ? 0 : 0.56, times: [0, 0.32, 1] }}
                    />
                  )}
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-extrabold font-display text-[var(--accent-text)] tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1 break-words">
                    <MathText text={step} />
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Section B: E8 Trap / Why other options tempt */}
          {trapNote && (
            <div className="rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger)]/6 p-3 sm:p-3.5 flex items-start gap-2.5">
              <ShieldAlert size={17} className="mt-0.5 shrink-0 text-[var(--danger)]" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--danger)]">
                  2. Pułapka E8: na co uważać
                </h4>
                <div className="text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]">
                  <MathText text={trapNote} />
                </div>
              </div>
            </div>
          )}

          {/* Section C: Golden Exam Habit */}
          {goldenHabit && (
            <div className="rounded-2xl border border-[var(--info)]/35 bg-[var(--info)]/8 p-3 sm:p-3.5 flex items-start gap-2.5">
              <Lightbulb size={17} className="mt-0.5 shrink-0 text-[var(--info)]" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--info)]">
                  {trapNote ? '3. Złoty odruch egzaminacyjny' : '2. Złoty odruch egzaminacyjny'}
                </h4>
                <div className="text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]">
                  <MathText text={goldenHabit} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4. Collapsible Task & User Work Details */}
        <details className="task-result-details">
          <summary className="flex min-h-11 cursor-pointer touch-manipulation items-center justify-between gap-2 text-sm font-semibold text-[var(--text-secondary)]">
            Pokaż zadanie i szczegóły
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <div className="space-y-3 pb-2 text-sm">
            <p className="break-words"><MathText text={task.prompt} /></p>
            {task.type === 'open' && userAnswer && (
              <p className="whitespace-pre-wrap break-words">
                <strong>Twój zapis: </strong>{userAnswer}
              </p>
            )}
            {tutorFeedback && <p className="text-[var(--text-secondary)]">{tutorFeedback}</p>}
            {hasVisualWork(visualWork) && visualWork.mode === 'draw' && (
              <OpenWorkPad strokes={visualWork.strokes} disabled onChange={() => {}} />
            )}
            {visualWork.mode === 'photo' && visualWork.photo && <PhotoPreview file={visualWork.photo} />}
            <TactileButton size="sm" variant="secondary" aria-pressed={isSaved} onClick={onToggleSaved}>
              <Bookmark size={16} aria-hidden="true" />
              {isSaved ? 'Zapisane do powtórki' : 'Zapisz do powtórki'}
            </TactileButton>
          </div>
        </details>
      </div>

      <div className="task-result-action">
        <TactileButton fullWidth onClick={onContinue}>
          {continueLabel}
          <ArrowRight size={18} aria-hidden="true" />
        </TactileButton>
      </div>
    </section>
  );
}
