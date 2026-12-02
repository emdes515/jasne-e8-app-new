'use client';

import React from 'react';
import { CalendarDays, Cloud, FileText, Play, Target, Timer } from 'lucide-react';
import type { CkeMathSheet } from '../../data/ckeMathSheets';
import type { RemoteCkeSheet } from '../../types/contentPacks';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';

const SESSION_LABELS: Record<string, string> = {
  main: 'Termin główny',
  additional: 'Termin dodatkowy',
  mock: 'Materiał próbny',
};

function sessionLabel(session: string): string {
  return SESSION_LABELS[session] ?? 'Termin CKE';
}

function SheetStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-2 text-center">
      <div className="text-sm font-extrabold font-display text-[var(--text-primary)] tabular-nums">
        {value}
      </div>
      <div className="text-[10px] font-bold text-[var(--text-secondary)]">{label}</div>
    </div>
  );
}

function LocalSheetCard({
  sheet,
  onStart,
}: {
  sheet: CkeMathSheet;
  onStart: (sheet: CkeMathSheet) => void;
}) {
  const badge = `CKE ${sheet.year}`;

  return (
    <article className="rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition-colors p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-text)] border border-[var(--accent-primary)]/40 px-2 py-0.5 text-[11px] font-extrabold font-display">
              {badge}
            </span>
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">
              {sessionLabel(sheet.session)}
            </span>
          </div>
          <h3 className="mt-1.5 text-lg sm:text-xl font-extrabold font-display text-[var(--text-primary)]">
            {sheet.title}
          </h3>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {sheet.examDateLabel}
          </p>
        </div>
        <div className="shrink-0 w-10 h-10 rounded-2xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/30 flex items-center justify-center">
          <FileText className="w-5 h-5 text-[var(--accent-text)]" aria-hidden="true" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <SheetStat value={String(sheet.taskCount)} label="zadań" />
        <SheetStat value={`${sheet.maxPoints} pkt`} label="do zdobycia" />
        <SheetStat value={`${sheet.durationMinutes} min`} label="pracy" />
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
        Pełny arkusz CKE: {sheet.officialTaskCount} zadań · {sheet.officialMaxPoints} pkt ·{' '}
        {sheet.officialDurationMinutes} min. To zestaw ćwiczeniowy z wybranymi zadaniami.
      </p>

      <TactileButton variant="primary" size="md" fullWidth onClick={() => onStart(sheet)}>
        <Play className="w-4 h-4" aria-hidden="true" />
        <span>Rozpocznij zestaw</span>
      </TactileButton>
    </article>
  );
}

function RemoteSheetCard({
  sheet,
  onStart,
}: {
  sheet: RemoteCkeSheet;
  onStart: (sheet: RemoteCkeSheet) => void;
}) {
  return (
    <article className="rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--info)]/15 text-[var(--info-text)] border border-[var(--info)]/40 px-2 py-0.5 text-[11px] font-extrabold font-display">
              <Cloud className="w-3 h-3" aria-hidden="true" />
              CKE {sheet.year}
            </span>
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">
              {sessionLabel(sheet.session)}
            </span>
          </div>
          <h3 className="mt-1.5 text-lg sm:text-xl font-extrabold font-display text-[var(--text-primary)]">
            {sheet.title}
          </h3>
          <p className="mt-1 text-[11px] font-semibold text-[var(--text-secondary)]">
            {sheet.sheetCode}
          </p>
        </div>
        <div className="shrink-0 w-10 h-10 rounded-2xl bg-[var(--info)]/12 border border-[var(--info)]/30 flex items-center justify-center">
          <Cloud className="w-5 h-5 text-[var(--info-text)]" aria-hidden="true" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <SheetStat value={String(sheet.taskCount)} label="zadań" />
        <SheetStat value={`${sheet.maxPoints} pkt`} label="do zdobycia" />
        <SheetStat value={`${sheet.durationMinutes} min`} label="pracy" />
      </div>

      <TactileButton variant="secondary" size="md" fullWidth onClick={() => onStart(sheet)}>
        <Play className="w-4 h-4" aria-hidden="true" />
        <span>Rozpocznij arkusz</span>
      </TactileButton>
    </article>
  );
}

export interface RealCkeSheetsTabProps {
  subjectLabel: string;
  localSheets: CkeMathSheet[];
  remoteSheets: RemoteCkeSheet[];
  remoteLoading: boolean;
  onStartLocal: (sheet: CkeMathSheet) => void;
  onStartRemote: (sheet: RemoteCkeSheet) => void;
}

export function RealCkeSheetsTab({
  subjectLabel,
  localSheets,
  remoteSheets,
  remoteLoading,
  onStartLocal,
  onStartRemote,
}: RealCkeSheetsTabProps) {
  const byYear = new Map<number, CkeMathSheet[]>();
  for (const sheet of localSheets) {
    const group = byYear.get(sheet.year) ?? [];
    group.push(sheet);
    byYear.set(sheet.year, group);
  }
  const yearGroups = Array.from(byYear.entries()).sort((a, b) => b[0] - a[0]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
            Prawdziwe arkusze CKE
          </h2>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Roczniki {subjectLabel} z odznaką źródła, punktacją i czasem pracy. Bez utraty serc.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
          <Target className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
          {localSheets.length + remoteSheets.length} arkuszy
        </div>
      </div>

      {yearGroups.map(([year, sheets]) => (
        <section key={year} className="space-y-3" aria-labelledby={`cke-year-${year}`}>
          <div className="flex items-center gap-2">
            <h3
              id={`cke-year-${year}`}
              className="text-sm font-extrabold font-display text-[var(--text-primary)] tabular-nums"
            >
              Rocznik {year}
            </h3>
            <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {sheets.map((sheet) => (
              <LocalSheetCard key={sheet.id} sheet={sheet} onStart={onStartLocal} />
            ))}
          </div>
        </section>
      ))}

      {remoteSheets.length > 0 && (
        <section className="space-y-3" aria-labelledby="cke-cloud-sheets">
          <div className="flex items-center gap-2">
            <h3
              id="cke-cloud-sheets"
              className="text-sm font-extrabold font-display text-[var(--text-primary)]"
            >
              Arkusze z chmury
            </h3>
            <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {remoteSheets.map((sheet) => (
              <RemoteSheetCard key={sheet.id} sheet={sheet} onStart={onStartRemote} />
            ))}
          </div>
        </section>
      )}

      {localSheets.length === 0 && remoteSheets.length === 0 && (
        <div className="rounded-3xl bg-[var(--bg-surface)] border-2 border-dashed border-[var(--border-subtle)] p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          <LumiMascot mood="focused" size="sm" />
          <div>
            <h3 className="text-base font-extrabold font-display text-[var(--text-primary)]">
              {remoteLoading ? 'Ładuję arkusze CKE…' : 'Brak arkuszy dla tego przedmiotu'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {remoteLoading
                ? 'Sprawdzam paczki treści przypisane do aktywnego przedmiotu.'
                : 'Arkusze pojawią się tutaj po opublikowaniu paczki CKE dla tego przedmiotu.'}
            </p>
          </div>
        </div>
      )}

      {yearGroups.length > 0 && (
        <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
          <Timer className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
          Zestawy ćwiczeniowe mają skrócony czas pracy. Pełny czas arkusza podano na karcie.
        </p>
      )}
    </div>
  );
}
