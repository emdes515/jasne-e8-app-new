'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  FileText,
  Play,
  RefreshCw,
  Target,
  WifiOff,
} from 'lucide-react';
import type { RemoteCkeSheet } from '../../types/contentPacks';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import {
  formatPolishSheetCount,
  formatSheetPresentation,
} from '../../lib/sheetPresentation';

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

function SheetSkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] p-4 sm:p-5 flex flex-col gap-4 animate-pulse motion-reduce:animate-none"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2 flex-1">
          <div className="h-5 w-20 rounded-lg bg-[var(--bg-elevated)]" />
          <div className="h-6 w-3/4 rounded-lg bg-[var(--bg-elevated)]" />
          <div className="h-4 w-1/2 rounded-lg bg-[var(--bg-elevated)]" />
        </div>
        <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] shrink-0" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="h-14 rounded-xl bg-[var(--bg-elevated)]" />
        <div className="h-14 rounded-xl bg-[var(--bg-elevated)]" />
        <div className="h-14 rounded-xl bg-[var(--bg-elevated)]" />
      </div>
      <div className="h-11 w-full rounded-xl bg-[var(--bg-elevated)]" />
    </div>
  );
}

function SheetCard({
  sheet,
  resolvedTaskCount,
  onStart,
}: {
  sheet: RemoteCkeSheet;
  resolvedTaskCount?: number;
  onStart: (sheet: RemoteCkeSheet) => void;
}) {
  const presentation = formatSheetPresentation(sheet, resolvedTaskCount);

  return (
    <article className="rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition-colors p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-text)] border border-[var(--accent-primary)]/40 px-2 py-0.5 text-[11px] font-extrabold font-display tabular-nums">
              {presentation.yearBadge}
            </span>
          </div>
          <h3 className="mt-2 text-base sm:text-lg font-extrabold font-display text-[var(--text-primary)] leading-snug">
            {presentation.title}
          </h3>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{presentation.sessionSubtitle}</span>
          </p>
        </div>
        <div className="shrink-0 w-10 h-10 rounded-xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/30 flex items-center justify-center">
          <FileText className="w-5 h-5 text-[var(--accent-text)]" aria-hidden="true" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <SheetStat value={String(presentation.taskCount)} label="zadań" />
        <SheetStat value={`${presentation.maxPoints} pkt`} label="punktów" />
        <SheetStat value={`${presentation.durationMinutes} min`} label="czasu" />
      </div>

      <TactileButton variant="primary" size="md" fullWidth onClick={() => onStart(sheet)}>
        <Play className="w-4 h-4" aria-hidden="true" />
        <span>Rozpocznij arkusz</span>
      </TactileButton>
    </article>
  );
}

export interface RealCkeSheetsTabProps {
  subjectLabel: string;
  sheets: RemoteCkeSheet[];
  loading: boolean;
  error?: string;
  getResolvedTaskCount?: (sheet: RemoteCkeSheet) => number;
  onStart: (sheet: RemoteCkeSheet) => void;
  onRefresh: () => Promise<void> | void;
}

export function RealCkeSheetsTab({
  subjectLabel,
  sheets,
  loading,
  error,
  getResolvedTaskCount,
  onStart,
  onRefresh,
}: RealCkeSheetsTabProps) {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const syncOnlineStatus = () => {
      setIsOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    };
    syncOnlineStatus();
    window.addEventListener('online', syncOnlineStatus);
    window.addEventListener('offline', syncOnlineStatus);
    return () => {
      window.removeEventListener('online', syncOnlineStatus);
      window.removeEventListener('offline', syncOnlineStatus);
    };
  }, []);

  const byYear = new Map<number, RemoteCkeSheet[]>();
  for (const sheet of sheets) {
    const yearKey = Number.isFinite(sheet.year) ? sheet.year : 0;
    const group = byYear.get(yearKey) ?? [];
    group.push(sheet);
    byYear.set(yearKey, group);
  }
  const yearGroups = Array.from(byYear.entries()).sort((a, b) => b[0] - a[0]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
            Arkusze
          </h2>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Oficjalne arkusze E8 ({subjectLabel}) z punktacją i czasem pracy. Bez utraty serc.
          </p>
        </div>
        {sheets.length > 0 && (
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)] tabular-nums">
            <Target className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
            <span>{formatPolishSheetCount(sheets.length)}</span>
          </div>
        )}
      </div>

      {isOffline && sheets.length > 0 && (
        <div
          role="status"
          className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-[var(--text-secondary)]"
        >
          <WifiOff className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
          <span>Tryb offline · korzystasz z arkuszy zapisanych w pamięci urządzenia.</span>
        </div>
      )}

      {error && sheets.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl bg-[var(--danger)]/10 border border-[var(--danger)]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
            <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>Nie udało się odświeżyć listy arkuszy. Pokazujemy ostatnią zapisaną wersję.</span>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-extrabold font-display text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
            <span>Odśwież arkusze</span>
          </button>
        </div>
      )}

      {loading && sheets.length === 0 && (
        <div
          role="status"
          aria-busy="true"
          aria-label="Ładowanie arkuszy CKE"
          className="grid grid-cols-1 lg:grid-cols-2 gap-4"
        >
          <SheetSkeletonCard />
          <SheetSkeletonCard />
        </div>
      )}

      {yearGroups.map(([year, groupSheets]) => (
        <section
          key={year}
          className="space-y-3"
          aria-labelledby={`cke-year-${year}`}
        >
          <div className="flex items-center gap-2">
            <h3
              id={`cke-year-${year}`}
              className="text-sm font-extrabold font-display text-[var(--text-primary)] tabular-nums"
            >
              {year > 0 ? `Rocznik ${year}` : 'Pozostałe arkusze'}
            </h3>
            <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {groupSheets.map((sheet) => (
              <SheetCard
                key={sheet.id}
                sheet={sheet}
                resolvedTaskCount={getResolvedTaskCount?.(sheet)}
                onStart={onStart}
              />
            ))}
          </div>
        </section>
      ))}

      {!loading && error && sheets.length === 0 && (
        <div
          role="alert"
          className="rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--danger)]/40 p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left"
        >
          <LumiMascot mood="supportive" size="sm" />
          <div className="flex-1 min-w-0 space-y-2">
            <h3 className="text-base font-extrabold font-display text-[var(--text-primary)]">
              Nie udało się pobrać arkuszy
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isOffline
                ? 'Brak połączenia z internetem. Połącz się z siecią i spróbuj ponownie, aby zapisać arkusze do pracy offline.'
                : error}
            </p>
            <div className="pt-1">
              <TactileButton
                variant="secondary"
                size="sm"
                onClick={() => void onRefresh()}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Odśwież arkusze</span>
              </TactileButton>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && sheets.length === 0 && (
        <div className="rounded-2xl bg-[var(--bg-surface)] border-2 border-dashed border-[var(--border-subtle)] p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          <LumiMascot mood="focused" size="sm" />
          <div className="flex-1 min-w-0 space-y-2">
            <h3 className="text-base font-extrabold font-display text-[var(--text-primary)]">
              {isOffline
                ? 'Brak zapisanych arkuszy offline'
                : 'Brak opublikowanych arkuszy dla tego przedmiotu'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isOffline
                ? 'Połącz się z internetem i odśwież listę — pobrane arkusze zapiszą się na tym urządzeniu.'
                : 'Gdy tylko pojawią się opublikowane arkusze dla tego przedmiotu, zobaczysz je tutaj.'}
            </p>
            <div className="pt-1">
              <TactileButton
                variant="secondary"
                size="sm"
                onClick={() => void onRefresh()}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Odśwież arkusze</span>
              </TactileButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
