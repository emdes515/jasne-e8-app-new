'use client';

import React, { useMemo, useState } from 'react';
import { ListChecks, Play, Sparkles, Target } from 'lucide-react';
import type { ChapterDescriptor } from '../../services/content/contentRegistry';
import type { TaskDefinition } from '../../types/domain';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';
import {
  buildMiniExamSelection,
  getTaskPoints,
  getTaskTypeLabel,
  type MiniExamLength,
  type MiniExamOrigin,
} from './examFilters';

export interface MiniExamStartConfig {
  title: string;
  subtitle: string;
  tasks: TaskDefinition[];
  durationMinutes: number;
  mode: 'topic_mini_exam';
}

export interface TopicMiniExamBuilderProps {
  tasks: TaskDefinition[];
  chapters: readonly ChapterDescriptor[];
  onStart: (config: MiniExamStartConfig) => void;
}

function SegmentedButton({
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
      className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold font-display border transition-colors cursor-pointer ${
        active
          ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
  );
}

export function TopicMiniExamBuilder({
  tasks,
  chapters,
  onStart,
}: TopicMiniExamBuilderProps) {
  const [chapterId, setChapterId] = useState(chapters[0]?.chapterId ?? '');
  const [length, setLength] = useState<MiniExamLength>(5);
  const [origin, setOrigin] = useState<MiniExamOrigin>('all');

  const resolvedChapterId = chapters.some((chapter) => chapter.chapterId === chapterId)
    ? chapterId
    : chapters[0]?.chapterId ?? '';

  const chapter = chapters.find((item) => item.chapterId === resolvedChapterId);

  const selection = useMemo(
    () =>
      buildMiniExamSelection(tasks, {
        chapterId: resolvedChapterId,
        length,
        origin,
      }),
    [tasks, resolvedChapterId, length, origin]
  );

  const durationMinutes = length === 5 ? 15 : 25;
  const selectedPoints = selection.tasks.reduce(
    (sum, task) => sum + getTaskPoints(task),
    0
  );
  const canStart = selection.tasks.length > 0;

  function handleStart() {
    if (!canStart || !chapter) return;
    onStart({
      title: `Mini-arkusz · ${chapter.title}`,
      subtitle: `${selection.tasks.length} zadań · ${durationMinutes} min · ${
        origin === 'cke_official' ? 'tylko CKE' : 'wszystkie źródła'
      }`,
      tasks: selection.tasks,
      durationMinutes,
      mode: 'topic_mini_exam',
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
          Mini-arkusz po tematach
        </h2>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          Wybierz dział, długość i źródło zadań. Zestaw ułożymy lokalnie z dostępnej puli.
        </p>
      </div>

      <section className="space-y-2" aria-labelledby="mini-chapter-label">
        <h3
          id="mini-chapter-label"
          className="text-xs font-extrabold font-display text-[var(--text-secondary)] uppercase tracking-wide"
        >
          Dział
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {chapters.map((chapterOption) => {
            const active = chapterOption.chapterId === resolvedChapterId;
            return (
              <button
                key={chapterOption.chapterId}
                type="button"
                aria-pressed={active}
                onClick={() => setChapterId(chapterOption.chapterId)}
                className={`min-h-[54px] rounded-2xl border-2 px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-primary)]/12 border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--text-secondary)]'
                }`}
              >
                <span className="flex items-start gap-2">
                  <span
                    className={`shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-extrabold font-display tabular-nums ${
                      active
                        ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {chapterOption.chapterNumber}
                  </span>
                  <span className="min-w-0 text-xs font-extrabold text-[var(--text-primary)] leading-snug">
                    {chapterOption.title}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <section className="space-y-2" aria-labelledby="mini-length-label">
          <h3
            id="mini-length-label"
            className="text-xs font-extrabold font-display text-[var(--text-secondary)] uppercase tracking-wide"
          >
            Długość
          </h3>
          <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="mini-length-label">
            {([5, 8] as const).map((value) => (
              <SegmentedButton
                key={value}
                active={length === value}
                onClick={() => setLength(value)}
              >
                {value} zadań
              </SegmentedButton>
            ))}
          </div>
        </section>

        <section className="space-y-2" aria-labelledby="mini-origin-label">
          <h3
            id="mini-origin-label"
            className="text-xs font-extrabold font-display text-[var(--text-secondary)] uppercase tracking-wide"
          >
            Źródło
          </h3>
          <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="mini-origin-label">
            <SegmentedButton
              active={origin === 'all'}
              onClick={() => setOrigin('all')}
            >
              Wszystkie
            </SegmentedButton>
            <SegmentedButton
              active={origin === 'cke_official'}
              onClick={() => setOrigin('cke_official')}
            >
              Tylko CKE
            </SegmentedButton>
          </div>
        </section>
      </div>

      <section className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
            <h3 className="text-sm font-extrabold font-display text-[var(--text-primary)]">
              Podgląd zestawu
            </h3>
          </div>
          <span className="text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
            {selection.availableCount} dostępnych
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-2 text-center">
            <div className="text-sm font-extrabold font-display text-[var(--text-primary)] tabular-nums">
              {selection.tasks.length}
            </div>
            <div className="text-[10px] font-bold text-[var(--text-secondary)]">zadań</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-2 text-center">
            <div className="text-sm font-extrabold font-display text-[var(--text-primary)] tabular-nums">
              {selectedPoints} pkt
            </div>
            <div className="text-[10px] font-bold text-[var(--text-secondary)]">punktów</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-2 text-center">
            <div className="text-sm font-extrabold font-display text-[var(--text-primary)] tabular-nums">
              {durationMinutes} min
            </div>
            <div className="text-[10px] font-bold text-[var(--text-secondary)]">czasu</div>
          </div>
        </div>

        {selection.tasks.length > 0 ? (
          <ol className="space-y-2">
            {selection.tasks.map((task, index) => (
              <li
                key={task.id}
                className="flex items-start gap-2 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3"
              >
                <span className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[var(--bg-canvas)] text-[11px] font-extrabold font-display text-[var(--text-secondary)] tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <ListChecks className="w-3 h-3" aria-hidden="true" />
                      {getTaskTypeLabel(task.type)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{getTaskPoints(task)} pkt</span>
                    {task.examBadge && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--accent-text)]">{task.examBadge.label}</span>
                      </>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-[var(--text-primary)] line-clamp-2">
                    <MathText text={task.prompt} />
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-xs text-[var(--text-secondary)] py-2">
            Ten dział nie ma zadań spełniających wybrane filtry. Zmień źródło albo długość.
          </p>
        )}

        {selection.tasks.length > 0 && selection.tasks.length < length && (
          <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <Target className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            W tym dziale jest tylko {selection.tasks.length} zadań dla wybranych filtrów — zaczniemy od nich.
          </p>
        )}

        <TactileButton
          variant="primary"
          size="lg"
          fullWidth
          disabled={!canStart}
          onClick={handleStart}
        >
          <Play className="w-5 h-5" aria-hidden="true" />
          <span>Rozpocznij mini-arkusz</span>
        </TactileButton>
      </section>
    </div>
  );
}
