'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, CalendarClock } from 'lucide-react';
import { computeExamCountdown, type ExamCountdown } from '../../services/content/liveOpsService';
import type { SubjectId } from '../../types/domain';
import {
  EXAM_COMPACT_LABEL,
  EXAM_SUBJECT_GENITIVE,
  EXAM_SUBJECT_NAME,
  getSubjectExamDateIso,
} from './examSubjectDate';

export interface ExamCountdownCardProps {
  variant: 'compact' | 'lobby';
  subjectId: SubjectId;
  /** Termin matematyki z Remote Config lub LiveOps. Terminy pozostałych przedmiotów są liczone od niego. */
  examDateIso?: string | null;
  onOpenExam?: () => void;
}

function plural(count: number, one: string, few: string, many: string): string {
  if (count === 1) return one;
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function dayLabel(count: number): string {
  return plural(count, 'dzień', 'dni', 'dni');
}

function weekLabel(count: number): string {
  return plural(count, 'tydzień', 'tygodnie', 'tygodni');
}

function hourLabel(count: number): string {
  return plural(count, 'godzina', 'godziny', 'godzin');
}

function minuteLabel(count: number): string {
  return plural(count, 'minuta', 'minuty', 'minut');
}

function formatTarget(targetMs: number): string {
  return new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(targetMs));
}

function phaseMessage(phase: ExamCountdown['phase'], subjectId: SubjectId): string | null {
  const subject = EXAM_SUBJECT_GENITIVE[subjectId];
  if (phase === 'started') return `Termin główny z ${subject} już się rozpoczął`;
  if (phase === 'past') return `Termin główny z ${subject} już minął`;
  return null;
}

function useCountdown(examDateIso: string): ExamCountdown | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return now === null ? null : computeExamCountdown(examDateIso, now);
}

function CompactCountdown({
  subjectId,
  examDateIso,
  countdown,
  onOpenExam,
}: {
  subjectId: SubjectId;
  examDateIso: string;
  countdown: ExamCountdown | null;
  onOpenExam?: () => void;
}) {
  const targetLabel = formatTarget(Date.parse(examDateIso));
  const started = countdown?.phase === 'started';
  const past = countdown?.phase === 'past';
  const weeks = countdown ? Math.floor(countdown.days / 7) : null;
  const headline = started
    ? 'Trwa'
    : past
      ? 'Po terminie'
      : countdown
        ? `${countdown.days} ${dayLabel(countdown.days)}`
        : null;
  const examLabel = EXAM_COMPACT_LABEL[subjectId];
  const accessibleLabel = `${examLabel}${headline ? ` ${headline}` : ''}, termin: ${targetLabel}`;

  const content = (
    <>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
        <CalendarClock className="size-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
        <span>{examLabel}</span>
      </span>
      <span className="flex items-center gap-2">
        <span className="font-display text-lg font-extrabold leading-none tabular-nums text-[var(--accent-text)]">
          {headline ?? (
            <span className="block h-[1em] w-16 rounded-md bg-[var(--border-subtle)]" aria-hidden="true" />
          )}
        </span>
        {!started && !past && weeks !== null && (
          <span className="hidden text-[11px] font-semibold text-[var(--text-secondary)] sm:inline">
            {weeks} {weekLabel(weeks)}
          </span>
        )}
        {onOpenExam && (
          <ArrowRight
            className="size-4 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            aria-hidden="true"
          />
        )}
      </span>
    </>
  );

  const className =
    'group inline-flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left sm:w-auto sm:justify-start sm:gap-4';

  if (!onOpenExam) {
    return (
      <div className={className} role="group" aria-label={accessibleLabel}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpenExam}
      className={`${className} cursor-pointer transition-colors hover:border-[var(--accent-primary)]/50 focus-visible:outline-none`}
      aria-label={`${accessibleLabel}. Przejdź do zakładki Egzamin`}
    >
      {content}
    </button>
  );
}

export function ExamCountdownCard({
  variant,
  subjectId,
  examDateIso,
  onOpenExam,
}: ExamCountdownCardProps) {
  const subjectExamDateIso = getSubjectExamDateIso(subjectId, examDateIso);
  const countdown = useCountdown(subjectExamDateIso);

  if (variant === 'compact') {
    return (
      <CompactCountdown
        subjectId={subjectId}
        examDateIso={subjectExamDateIso}
        countdown={countdown}
        onOpenExam={onOpenExam}
      />
    );
  }

  const message = countdown ? phaseMessage(countdown.phase, subjectId) : null;
  const weeks = countdown ? Math.floor(countdown.days / 7) : 0;
  const remainderDays = countdown ? countdown.days % 7 : 0;

  return (
    <section
      aria-label="Zegar do egzaminu E8"
      className="study-panel flex min-w-0 flex-col p-4 shadow-[0_3px_0_0_var(--border-subtle)] sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
          <CalendarClock className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
          Do egzaminu E8
        </p>
        <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
          Termin CKE
        </span>
      </div>

      <h2 className="mt-1 font-display text-lg font-extrabold text-[var(--text-primary)]">
        {EXAM_SUBJECT_NAME[subjectId]} 2027
      </h2>

      {countdown === null ? (
        <div className="mt-4" aria-hidden="true">
          <span className="block h-12 w-24 rounded-xl bg-[var(--border-subtle)]" />
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Liczę dni do egzaminu…</p>
        </div>
      ) : message ? (
        <div className="mt-4">
          <p className="font-display text-base font-extrabold leading-snug text-[var(--accent-text)]">
            {message}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {countdown.phase === 'started'
              ? 'Arkusz startuje o 9:00. Skup się i wierz w swoje przygotowanie.'
              : 'Sprawdź pełny arkusz CKE i przejdź jeszcze raz najsłabsze działy.'}
          </p>
        </div>
      ) : (
        <div className="mt-4 flex items-end gap-3">
          <span className="font-display text-5xl font-extrabold leading-none tabular-nums text-[var(--accent-text)] sm:text-6xl">
            {countdown.days}
          </span>
          <div className="min-w-0 pb-0.5">
            <p className="font-display text-base font-extrabold text-[var(--text-primary)]">
              {dayLabel(countdown.days)}
            </p>
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              {countdown.hours > 0
                ? `i ${countdown.hours} ${hourLabel(countdown.hours)}`
                : countdown.isLastHour
                  ? `${countdown.minutes} ${minuteLabel(countdown.minutes)} do startu`
                  : 'mniej niż godzina do startu'}
            </p>
          </div>
        </div>
      )}

      {countdown && countdown.phase === 'upcoming' && (
        <p className="mt-2 text-xs font-semibold text-[var(--text-secondary)]">
          To {weeks} {weekLabel(weeks)}
          {remainderDays > 0 ? ` i ${remainderDays} ${dayLabel(remainderDays)}` : ''} nauki.
        </p>
      )}

      <p className="mt-3 text-sm text-[var(--text-secondary)]">
        Egzamin:{' '}
        <time dateTime={subjectExamDateIso} className="font-semibold text-[var(--text-primary)]">
          {formatTarget(Date.parse(subjectExamDateIso))}
        </time>
      </p>

      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-secondary)]">
          <span>Rok przygotowań 2026/27</span>
          <span className="tabular-nums text-[var(--text-primary)]">
            {countdown?.preparationPercent ?? 0}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Postęp roku przygotowań do egzaminu E8"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={countdown?.preparationPercent ?? 0}
          className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]"
        >
          <div
            className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${countdown?.preparationPercent ?? 0}%` }}
          />
        </div>
      </div>
    </section>
  );
}
