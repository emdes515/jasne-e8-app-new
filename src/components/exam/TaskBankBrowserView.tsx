'use client';

import React, { useState } from 'react';
import { Filter, Play, Search } from 'lucide-react';
import type { ChapterDescriptor } from '../../services/content/contentRegistry';
import type { TaskDefinition, TaskOrigin } from '../../types/domain';
import { MathText } from '../ui/MathText';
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
      className={`min-h-[36px] px-3 rounded-xl text-[11px] font-extrabold font-display border transition-colors cursor-pointer ${
        active
          ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)]'
          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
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
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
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
            <span className="font-bold text-[var(--text-secondary)]">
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
        <button
          type="button"
          onClick={() => onStart(task)}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-extrabold font-display text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          Rozwiąż
        </button>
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

  function resetPage() {
    setVisibleCount(PAGE_SIZE);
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
          <label className="flex flex-col gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
            Dział
            <select
              value={chapterId}
              onChange={(event) => {
                setChapterId(event.target.value);
                resetPage();
              }}
              className="min-h-[44px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 text-xs font-bold text-[var(--text-primary)]"
            >
              <option value="all">Wszystkie działy</option>
              {chapters.map((chapter) => (
                <option key={chapter.chapterId} value={chapter.chapterId}>
                  {chapter.chapterNumber}. {chapter.title}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
            Rocznik CKE
            <select
              value={year}
              onChange={(event) => {
                setYear(event.target.value);
                resetPage();
              }}
              className="min-h-[44px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 text-xs font-bold text-[var(--text-primary)]"
            >
              <option value="all">Wszystkie roczniki</option>
              {years.map((availableYear) => (
                <option key={availableYear} value={availableYear}>
                  {availableYear}
                </option>
              ))}
            </select>
          </label>
        </div>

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
        <div className="rounded-3xl bg-[var(--bg-surface)] border-2 border-dashed border-[var(--border-subtle)] p-6 text-center">
          <p className="text-sm font-extrabold font-display text-[var(--text-primary)]">
            Brak zadań dla tych filtrów
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Zmień źródło, dział albo rocznik, aby zobaczyć dostępne zadania.
          </p>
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
