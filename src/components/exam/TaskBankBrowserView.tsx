'use client';

import React, { useState } from 'react';
import { ChevronDown, Filter, Play, RotateCcw, Search } from 'lucide-react';
import type { ChapterDescriptor } from '../../services/content/contentRegistry';
import type { TaskDefinition, TaskOrigin } from '../../types/domain';
import { MathText } from '../ui/MathText';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import {
  collectAvailableYears,
  filterTaskBank,
  getTaskOriginLabel,
  getTaskPoints,
  getTaskTypeLabel,
} from './examFilters';

type OriginFilter = 'all' | TaskOrigin['kind'];

const ORIGIN_OPTIONS: Array<{ value: OriginFilter; label: string }> = [
  { value: 'all', label: 'Wszystkie' },
  { value: 'cke_official', label: 'Tylko prawdziwe CKE' },
  { value: 'jasne_original', label: 'Autorskie JASNE' },
];

const PAGE_SIZE = 8;

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold font-display border-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
        active
          ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)]'
          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
  );
}

function BankSelect({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
      {label}
      <span className="relative inline-flex">
        <select
          id={id}
          value={value}
          onChange={onChange}
          className="w-full min-h-[44px] appearance-none rounded-xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] pl-3.5 pr-9 text-xs font-bold text-[var(--text-primary)] cursor-pointer transition-colors hover:border-[var(--text-secondary)] focus-visible:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
      </span>
    </label>
  );
}

function TaskBankItem({
  task,
  onStart,
}: {
  task: TaskDefinition;
  onStart: (task: TaskDefinition) => void;
}) {
  const isCke = task.origin?.kind === 'cke_official';

  return (
    <li className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 sm:p-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span
              className={`inline-flex items-center rounded-md px-1.5 py-0.5 border ${
                isCke
                  ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-text)] border-[var(--accent-primary)]/40'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              {getTaskOriginLabel(task)}
            </span>
            <span className="text-[var(--text-secondary)]">{task.topicTag}</span>
            <span aria-hidden="true" className="text-[var(--text-secondary)]">·</span>
            <span className="text-[var(--text-secondary)]">
              {getTaskTypeLabel(task.type)}
            </span>
            <span aria-hidden="true" className="text-[var(--text-secondary)]">·</span>
            <span className="font-bold text-[var(--text-secondary)] tabular-nums">
              {getTaskPoints(task)} pkt
            </span>
          </div>
          <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)] leading-relaxed line-clamp-2">
            <MathText text={task.prompt} />
          </p>
        </div>
        <TactileButton
          variant="secondary"
          size="sm"
          className="shrink-0"
          onClick={() => onStart(task)}
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Rozwiąż</span>
        </TactileButton>
      </div>
    </li>
  );
}

export interface TaskBankBrowserViewProps {
  tasks: TaskDefinition[];
  chapters: readonly ChapterDescriptor[];
  onStartSet: (tasks: TaskDefinition[], title: string) => void;
  onStartTask: (task: TaskDefinition) => void;
}

export function TaskBankBrowserView({
  tasks,
  chapters,
  onStartSet,
  onStartTask,
}: TaskBankBrowserViewProps) {
  const [origin, setOrigin] = useState<OriginFilter>('all');
  const [chapterId, setChapterId] = useState<string>('all');
  const [year, setYear] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const years = collectAvailableYears(tasks);
  const filtered = filterTaskBank(tasks, {
    origin: origin === 'all' ? undefined : origin,
    chapterId: chapterId === 'all' ? undefined : chapterId,
    year: year === 'all' ? undefined : Number(year),
  });

  const visible = filtered.slice(0, visibleCount);
  const activeChapter = chapters.find((chapter) => chapter.chapterId === chapterId);
  const setTitle = `Baza zadań · ${activeChapter?.title ?? 'wszystkie działy'}`;
  const hasActiveFilters = origin !== 'all' || chapterId !== 'all' || year !== 'all';

  function resetPage() {
    setVisibleCount(PAGE_SIZE);
  }

  function clearFilters() {
    setOrigin('all');
    setChapterId('all');
    setYear('all');
    resetPage();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
            Baza zadań
          </h2>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Filtruj po źródle, dziale i roczniku CKE. Rozwiąż pojedyncze zadanie albo cały zestaw.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
          <Search className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
          {filtered.length} z {tasks.length} zadań
        </div>
      </div>

      <section
        aria-labelledby="task-bank-filters"
        className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
          <h3
            id="task-bank-filters"
            className="text-xs font-extrabold font-display text-[var(--text-secondary)] uppercase tracking-wide"
          >
            Filtry
          </h3>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Źródło zadania">
          {ORIGIN_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              active={origin === option.value}
              onClick={() => {
                setOrigin(option.value);
                resetPage();
              }}
            >
              {option.label}
            </FilterChip>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <BankSelect
            id="task-bank-chapter"
            label="Dział"
            value={chapterId}
            onChange={(event) => {
              setChapterId(event.target.value);
              resetPage();
            }}
          >
            <option value="all">Wszystkie działy</option>
            {chapters.map((chapter) => (
              <option key={chapter.chapterId} value={chapter.chapterId}>
                {chapter.chapterNumber}. {chapter.title}
              </option>
            ))}
          </BankSelect>

          <BankSelect
            id="task-bank-year"
            label="Rocznik CKE"
            value={year}
            onChange={(event) => {
              setYear(event.target.value);
              resetPage();
            }}
          >
            <option value="all">Wszystkie roczniki</option>
            {years.map((availableYear) => (
              <option key={availableYear} value={availableYear}>
                {availableYear}
              </option>
            ))}
          </BankSelect>
        </div>

        {hasActiveFilters && (
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={clearFilters}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Wyczyść filtry</span>
          </TactileButton>
        )}

        <TactileButton
          variant="primary"
          size="md"
          fullWidth
          disabled={filtered.length === 0}
          onClick={() => onStartSet(filtered.slice(0, 5), setTitle)}
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          <span>Rozwiąż zestaw ({Math.min(5, filtered.length)})</span>
        </TactileButton>
      </section>

      {visible.length > 0 ? (
        <ul className="space-y-2.5">
          {visible.map((task) => (
            <TaskBankItem key={task.id} task={task} onStart={onStartTask} />
          ))}
        </ul>
      ) : (
        <div className="rounded-3xl bg-[var(--bg-surface)] border-2 border-dashed border-[var(--border-subtle)] p-6 flex flex-col items-center text-center gap-3">
          <LumiMascot mood="thinking" size="sm" />
          <div className="space-y-1">
            <p className="text-sm font-extrabold font-display text-[var(--text-primary)]">
              Brak zadań dla tych filtrów
            </p>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Zmień źródło, dział albo rocznik, aby zobaczyć dostępne zadania.
            </p>
          </div>
          {hasActiveFilters && (
            <TactileButton
              variant="secondary"
              size="sm"
              onClick={clearFilters}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Wyczyść filtry</span>
            </TactileButton>
          )}
        </div>
      )}

      {filtered.length > visible.length && (
        <TactileButton
          variant="secondary"
          size="md"
          fullWidth
          onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
        >
          <span>Pokaż więcej ({filtered.length - visible.length})</span>
        </TactileButton>
      )}
    </div>
  );
}
