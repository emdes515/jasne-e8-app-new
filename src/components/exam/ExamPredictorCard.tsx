'use client';

import { useState } from 'react';
import { ArrowRight, Gauge, Target } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { contentRegistry } from '../../services/content/contentRegistry';
import type { ChapterDescriptor } from '../../services/content/contentRegistry';
import type { RemoteCkeSheet } from '../../types/contentPacks';
import type { TaskDefinition } from '../../types/domain';
import {
  evaluateExamPredictor,
  PREDICTOR_MIN_SOLVED_TASKS,
  type ExamPredictorResult,
  type PredictorConfidence,
} from '../../lib/examPredictor';
import { TactileButton } from '../ui/TactileButton';

export interface ExamPredictorCardProps {
  taskPool: readonly TaskDefinition[];
  chapters: readonly ChapterDescriptor[];
  fullSheets: readonly RemoteCkeSheet[];
  onChooseMiniExam: () => void;
  onChooseFullSheet: () => void;
}

const CONFIDENCE_STYLES: Record<PredictorConfidence, string> = {
  low: 'border-[var(--info)]/40 bg-[var(--info)]/12 text-[var(--info-text)]',
  medium:
    'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 text-[var(--accent-text)]',
  high: 'border-[var(--success)]/40 bg-[var(--success)]/12 text-[var(--success-text)]',
};

function ProgressRow({
  label,
  value,
  current,
  target,
}: {
  label: string;
  value: string;
  current: number;
  target: number;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold">
        <span className="text-[var(--text-secondary)]">{label}</span>
        <span className="tabular-nums text-[var(--text-primary)]">{value}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={current}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]"
      >
        <div
          className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${Math.min(100, (current / target) * 100)}%` }}
        />
      </div>
    </div>
  );
}

function LockedPredictor({
  result,
  onChooseMiniExam,
}: {
  result: Extract<ExamPredictorResult, { status: 'locked' }>;
  onChooseMiniExam: () => void;
}) {
  const hint =
    result.reason === 'tasks'
      ? `Brakuje ${result.requiredTasks - result.solvedTasks} zadań do progu wiarygodności.`
      : result.reason === 'sheet'
        ? 'Potrzebuję punktowanego arkusza z co najmniej jednym zdobytym punktem.'
        : 'Potrzebuję zadań i punktowanego arkusza, żeby policzyć cokolwiek sensownego.';

  return (
    <section
      aria-label="Predyktor wyniku E8"
      className="study-panel flex min-w-0 flex-col p-4 shadow-[0_3px_0_0_var(--border-subtle)] sm:p-5"
    >
      <div className="flex items-center gap-2">
        <Gauge className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
        <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
          Predyktor wyniku E8
        </h2>
      </div>

      <p className="mt-2 text-sm font-semibold leading-relaxed text-[var(--text-primary)]">
        Musisz się jeszcze poduczyć, bo potrzebuję więcej danych, żeby uczciwie oszacować Twój
        wynik E8.
      </p>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">{hint}</p>

      <div className="mt-4 space-y-3">
        <ProgressRow
          label="Zarejestrowane zadania"
          value={`${result.solvedTasks}/${result.requiredTasks} zadań`}
          current={result.solvedTasks}
          target={result.requiredTasks}
        />
        <ProgressRow
          label="Punktowany arkusz"
          value={`${result.qualifyingSheets}/${result.requiredSheets} arkusz`}
          current={result.qualifyingSheets}
          target={result.requiredSheets}
        />
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
        Arkusz liczy się od 5 punktów do zdobycia, z co najmniej 1 zdobytym punktem i z ostatnich
        90 dni. Same lekcje nie wystarczą do wyliczenia procentów.
      </p>

      <div className="mt-auto pt-4">
        <TactileButton variant="secondary" size="sm" onClick={onChooseMiniExam} fullWidth>
          Wybierz mini-arkusz
          <ArrowRight className="size-4" aria-hidden="true" />
        </TactileButton>
      </div>
    </section>
  );
}

function ReadyPredictor({
  result,
  onChooseMiniExam,
  onChooseFullSheet,
}: {
  result: Extract<ExamPredictorResult, { status: 'ready' }>;
  onChooseMiniExam: () => void;
  onChooseFullSheet: () => void;
}) {
  const isFullSheetStep = result.nextStep.kind === 'fullSheet';
  const actionLabel = isFullSheetStep
    ? 'Przejdź do arkuszy'
    : result.weakestChapters.length > 0
      ? 'Powtórz słabszy dział'
      : 'Wybierz mini-arkusz';

  return (
    <section
      aria-label="Predyktor wyniku E8"
      className="study-panel flex min-w-0 flex-col p-4 shadow-[0_3px_0_0_var(--border-subtle)] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
          <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
            Predyktor wyniku E8
          </h2>
        </div>
        <span
          className={`rounded-lg border px-2 py-1 text-[11px] font-extrabold ${CONFIDENCE_STYLES[result.confidence]}`}
        >
          Pewność: {result.confidenceLabelPl}
        </span>
      </div>

      <p className="mt-3 font-display text-4xl font-extrabold leading-none tabular-nums text-[var(--text-primary)] sm:text-5xl">
        {result.lowPercent}%–{result.highPercent}%
      </p>
      <p className="mt-1.5 text-xs font-semibold text-[var(--text-secondary)]">
        Orientacyjny przedział z ćwiczeń
      </p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
        Na podstawie {result.sample.attempts}{' '}
        {result.sample.attempts === 1 ? 'zestawu' : 'zestawów'} z {result.sample.days}{' '}
        {result.sample.days === 1 ? 'dnia' : 'dni'} i pokrycia {result.sample.coveragePercent}%
        działów. To szacunek z Twoich ćwiczeń, nie oficjalny wynik CKE.
      </p>

      {result.sample.topicOnly && (
        <p className="mt-2 text-[11px] font-semibold text-[var(--info-text)]">
          Same mini-arkusze tematyczne dają niską pewność. Pełny arkusz ją wzmocni.
        </p>
      )}

      <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
        <h3 className="text-xs font-extrabold text-[var(--text-primary)]">
          {result.weakestChapters.length > 0 ? 'Najsłabsze działy' : 'Następny krok'}
        </h3>

        {result.weakestChapters.length > 0 ? (
          <ul className="mt-2 space-y-1.5">
            {result.weakestChapters.map((chapter) => (
              <li key={chapter.chapterId} className="flex items-start gap-2 text-xs">
                <span
                  className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {chapter.title}
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    {' '}
                    · {chapter.mistakes}{' '}
                    {chapter.mistakes === 1 ? 'błędne zadanie' : 'błędne zadania'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {result.nextStep.label}
          </p>
        )}
      </div>

      <div className="mt-auto pt-4">
        <TactileButton
          variant="secondary"
          size="sm"
          onClick={isFullSheetStep ? onChooseFullSheet : onChooseMiniExam}
          fullWidth
        >
          {actionLabel}
          <ArrowRight className="size-4" aria-hidden="true" />
        </TactileButton>
      </div>
    </section>
  );
}

export function ExamPredictorCard({
  taskPool,
  chapters,
  fullSheets,
  onChooseMiniExam,
  onChooseFullSheet,
}: ExamPredictorCardProps) {
  const { state } = useAppState();
  const [nowMs] = useState(() => Date.now());

  const lessons = chapters.flatMap((chapter) =>
    contentRegistry
      .getLessonsForChapter('math', chapter.chapterId)
      .map((lesson) => ({ id: lesson.id, chapterId: chapter.chapterId })),
  );

  const result = evaluateExamPredictor({
    now: nowMs,
    totalTasksSolved: state.totalTasksSolved,
    examHistory: state.examHistory,
    completedLessonIds: state.completedLessonIds,
    mistakeBank: state.mistakeBank,
    chapters,
    tasks: taskPool.map((task) => ({ id: task.id, chapterId: task.chapterId })),
    lessons,
    fullSheets: fullSheets.map((sheet) => ({ id: sheet.id, maxPoints: sheet.maxPoints })),
    calibrationConfirmed: false,
  });

  if (result.status === 'locked') {
    return <LockedPredictor result={result} onChooseMiniExam={onChooseMiniExam} />;
  }

  return (
    <ReadyPredictor
      result={result}
      onChooseMiniExam={onChooseMiniExam}
      onChooseFullSheet={onChooseFullSheet}
    />
  );
}
