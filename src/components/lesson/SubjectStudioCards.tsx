'use client';

import React, { useId, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  MessageCircle,
  Quote,
  Target,
  XCircle,
} from 'lucide-react';
import type { BentoTheoryCard } from '../../types/domain';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { MathText } from '../ui/MathText';
import { EditorialText } from './EditorialText';

/** Przedmioty humanistyczne z dedykowanym studiem lekcji. */
export type StudioSubject = 'polish' | 'english';

const LIP =
  'shadow-[0_2px_0_0_var(--border-3d-edge)] motion-safe:active:translate-y-[1px] motion-safe:active:shadow-[0_1px_0_0_var(--border-3d-edge)]';
const PRESS =
  'cursor-pointer select-none touch-manipulation transition-[transform,box-shadow,border-color,background-color] duration-100 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]';

export const STUDIO_META: Record<
  StudioSubject,
  { kicker: string; exampleHeading: string }
> = {
  polish: {
    kicker: 'Studio Lektury i Klucza CKE',
    exampleHeading: 'Budowa argumentu krok po kroku',
  },
  english: {
    kicker: 'Studio Dialogu i Zwrotów',
    exampleHeading: 'Model w praktyce',
  },
};

export function StudioKicker({ subject }: { subject: StudioSubject }) {
  const Icon = subject === 'polish' ? Target : MessageCircle;
  return (
    <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 px-2.5 py-1 text-[11px] font-extrabold font-display text-[var(--accent-text)]">
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {STUDIO_META[subject].kicker}
      </span>
    </div>
  );
}

export function StudioSectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-sm font-extrabold font-display text-[var(--text-primary)] sm:text-base">
      {children}
    </h3>
  );
}

function ProgressPill({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  const complete = total > 0 && done >= total;
  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={`${label}: ${done} z ${total}`}
      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-extrabold tabular-nums transition-colors motion-reduce:transition-none ${
        complete
          ? 'border-[var(--success)] bg-[var(--success)]/12 text-[var(--success)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-text)]'
      }`}
    >
      {done}/{total}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* essence: zaznaczane kapsuły motywów / zasad (PL) lub dialogu (EN)    */
/* ------------------------------------------------------------------ */

export function CheckableCapsules({
  subject,
  items,
  onToggle,
}: {
  subject: StudioSubject;
  items: string[];
  onToggle?: () => void;
}) {
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  const isEnglish = subject === 'english';
  const done = checked.size;

  const toggle = (index: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
    onToggle?.();
  };

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs font-bold text-[var(--text-secondary)] [overflow-wrap:anywhere]">
          {isEnglish
            ? 'Stuknij wypowiedź, którą już rozumiesz.'
            : 'Zaznacz motyw lub zasadę, którą już rozumiesz.'}
        </p>
        <ProgressPill
          done={done}
          total={items.length}
          label={isEnglish ? 'Zrozumiane wypowiedzi' : 'Zrozumiane zasady'}
        />
      </div>

      <ul className="min-w-0 space-y-2.5" role="group" aria-label="Lista do zaznaczenia">
        {items.map((text, index) => {
          const isChecked = checked.has(index);
          const alignRight = isEnglish && index % 2 === 1;
          return (
            <li
              key={index}
              className={`flex min-w-0 ${alignRight ? 'justify-end' : 'justify-start'}`}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={isChecked}
                onClick={() => toggle(index)}
                className={`flex min-h-[48px] min-w-0 items-start gap-3 border p-3.5 text-left text-sm text-[var(--text-primary)] sm:text-base ${PRESS} ${LIP} ${
                  isEnglish
                    ? `max-w-[94%] ${
                        alignRight
                          ? 'rounded-2xl rounded-br-md'
                          : 'rounded-2xl rounded-bl-md'
                      }`
                    : 'w-full rounded-2xl'
                } ${
                  isChecked
                    ? 'border-[var(--success)] bg-[var(--success)]/10 !shadow-[0_2px_0_0_var(--success-edge)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-primary)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg text-xs font-extrabold font-display tabular-nums ${
                    isChecked
                      ? 'bg-[var(--success)] text-[var(--on-success)]'
                      : 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                  }`}
                >
                  {isChecked ? <Check className="size-3.5" /> : index + 1}
                </span>
                <span className="min-w-0 flex-1 break-words leading-relaxed">
                  <MathText text={text} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {items.length > 0 && done === items.length && (
        <p className="flex items-center gap-2 text-xs font-bold text-[var(--success)]">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>
            {isEnglish
              ? 'Cały dialog rozumiesz. Sprawdź zwroty.'
              : 'Wszystko zaznaczone. Sprawdź klucz CKE.'}
          </span>
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* formulas: Tap-to-Reveal Klucz CKE (PL) / Phrasebook (EN)             */
/* ------------------------------------------------------------------ */

type FormulaItem = NonNullable<BentoTheoryCard['formulas']>[number];

function RevealCard({
  subject,
  item,
  index,
  open,
  onToggle,
}: {
  subject: StudioSubject;
  item: FormulaItem;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  const reducedMotion = useHydrationSafeReducedMotion();
  const panelId = useId();
  const isEnglish = subject === 'english';

  const reveal = open && (
    <motion.div
      id={panelId}
      initial={reducedMotion ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY}
      className="min-w-0 space-y-2 border-t border-dashed border-[var(--border-subtle)] px-3.5 pb-3.5 pt-3"
    >
      {!isEnglish && item.latex && (
        <div className="rounded-xl border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--accent-primary)] bg-[var(--bg-canvas)] px-3.5 py-3 text-sm leading-relaxed text-[var(--text-primary)] sm:text-[15px]">
          <EditorialText text={item.latex} />
        </div>
      )}
      {item.whenToUse && (
        <div className="text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
          <strong className="text-[var(--accent-text)]">
            {isEnglish ? 'Kiedy użyć (po polsku): ' : 'Za co CKE daje punkt: '}
          </strong>
          <EditorialText text={item.whenToUse} />
        </div>
      )}
    </motion.div>
  );

  return (
    <div
      className={`min-w-0 overflow-hidden rounded-2xl border bg-[var(--bg-elevated)] shadow-[0_2px_0_0_var(--border-3d-edge)] transition-[box-shadow,border-color] duration-100 motion-reduce:transition-none ${
        open ? 'border-[var(--accent-primary)]' : 'border-[var(--border-subtle)]'
      }`}
    >
      {isEnglish && (
        <div className="min-w-0 px-3.5 pb-1 pt-3.5">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold font-display text-[var(--accent-text)]">
            <Quote className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--accent-primary)] bg-[var(--bg-canvas)] px-3.5 py-3 text-base font-bold leading-snug text-[var(--text-primary)] [overflow-wrap:anywhere] sm:text-lg">
            <EditorialText text={item.latex} />
          </div>
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={onToggle}
        className={`flex min-h-[48px] w-full min-w-0 items-center gap-2.5 px-3.5 text-left ${
          isEnglish ? 'py-2.5' : 'py-3'
        } ${PRESS}`}
      >
        {isEnglish ? (
          <Eye className="size-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-6 shrink-0 place-items-center rounded-lg bg-[var(--accent-primary)]/15 text-xs font-extrabold font-display tabular-nums text-[var(--accent-text)]"
          >
            {index + 1}
          </span>
        )}
        <span className="min-w-0 flex-1 text-sm font-extrabold font-display leading-snug text-[var(--text-primary)] [overflow-wrap:anywhere] sm:text-base">
          {isEnglish
            ? open
              ? 'Ukryj użycie'
              : 'Pokaż użycie po polsku'
            : item.name}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-150 motion-reduce:transition-none ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {reveal}
    </div>
  );
}

export function RevealDeck({
  subject,
  items,
  onReveal,
}: {
  subject: StudioSubject;
  items: FormulaItem[];
  onReveal?: () => void;
}) {
  const [openSet, setOpenSet] = useState<ReadonlySet<number>>(new Set());
  const isEnglish = subject === 'english';

  const toggle = (index: number) => {
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
    onReveal?.();
  };

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs font-bold text-[var(--text-secondary)] [overflow-wrap:anywhere]">
          {isEnglish
            ? 'Przeczytaj zwrot, potem stuknij i sprawdź użycie.'
            : 'Stuknij kartę, żeby odsłonić klucz CKE.'}
        </p>
        <ProgressPill
          done={openSet.size}
          total={items.length}
          label={isEnglish ? 'Odsłonięte zwroty' : 'Odsłonięte klucze'}
        />
      </div>
      <div className="min-w-0 space-y-2.5">
        {items.map((item, index) => (
          <RevealCard
            key={`${item.name}-${index}`}
            subject={subject}
            item={item}
            index={index}
            open={openSet.has(index)}
            onToggle={() => toggle(index)}
          />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* trap: pojedynek 0 pkt vs Max pkt / False Friend vs Naturalny EN      */
/* ------------------------------------------------------------------ */

const DUEL_LABELS: Record<StudioSubject, { wrong: string; right: string }> = {
  polish: { wrong: '0 pkt (częsty błąd)', right: 'Max pkt (klucz CKE)' },
  english: {
    wrong: 'Pułapka PL→EN (False Friend)',
    right: 'Naturalny angielski',
  },
};

export function ContrastDuel({
  subject,
  trap,
}: {
  subject: StudioSubject;
  trap: NonNullable<BentoTheoryCard['trap']>;
}) {
  const labels = DUEL_LABELS[subject];
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2">
      <section
        aria-label={labels.wrong}
        className="min-w-0 space-y-2.5 rounded-2xl border border-[var(--danger)]/55 bg-[var(--danger)]/8 p-4 shadow-[0_2px_0_0_color-mix(in_srgb,var(--danger)_45%,transparent),0_10px_24px_-18px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-center gap-2 text-xs font-extrabold font-display uppercase tracking-wide text-[var(--danger)]">
          <XCircle className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{labels.wrong}</span>
        </div>
        <p className="text-sm font-extrabold font-display text-[var(--text-primary)] [overflow-wrap:anywhere]">
          {trap.wrongTitle}
        </p>
        <div className="rounded-xl border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--danger)] bg-[var(--bg-canvas)] p-3 text-left text-sm leading-relaxed text-[var(--text-primary)] [overflow-wrap:anywhere]">
          <EditorialText text={trap.wrongMath} />
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm">
          <MathText text={trap.wrongNote} />
        </p>
      </section>

      <section
        aria-label={labels.right}
        className="min-w-0 space-y-2.5 rounded-2xl border border-[var(--success)]/55 bg-[var(--success)]/8 p-4 shadow-[0_2px_0_0_color-mix(in_srgb,var(--success)_45%,transparent),0_10px_24px_-18px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-center gap-2 text-xs font-extrabold font-display uppercase tracking-wide text-[var(--success)]">
          <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{labels.right}</span>
        </div>
        <p className="text-sm font-extrabold font-display text-[var(--text-primary)] [overflow-wrap:anywhere]">
          {trap.rightTitle}
        </p>
        <div className="rounded-xl border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--success)] bg-[var(--bg-canvas)] p-3 text-left text-sm leading-relaxed text-[var(--text-primary)] [overflow-wrap:anywhere]">
          <EditorialText text={trap.rightMath} />
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm">
          <MathText text={trap.rightNote} />
        </p>
      </section>
    </div>
  );
}
