'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Timer,
  LayoutGrid,
  Bookmark,
  ArrowLeft,
  ArrowRight,
  Send,
  X,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { contentRegistry } from '../../services/content/contentRegistry';
import {
  ExamAttemptMode,
  ExamAttemptRecord,
  TaskDefinition,
  TaskEvalOutcome,
} from '../../types/domain';
import { getTaskPoints, scoreOpenTaskEvaluation } from './examFilters';
import { CompositeTaskInput } from '../lesson/CompositeTaskInput';
import { aiTutorService } from '../../services/ai/aiTutorMock';
import {
  buildFallbackOpenTaskRubric,
  openTaskGradingQueue,
  type OpenTaskGradingJob,
} from '../../services/exam/openTaskGradingQueue';
import { calculateTaskXp } from '../../lib/gamification';
import { MathText } from '../ui/MathText';
import { TaskVisualBox } from '../ui/TaskVisualBox';
import { TactileButton } from '../ui/TactileButton';
import { BottomSheet } from '../ui/BottomSheet';
import { SmartMathKeyboard } from '../lesson/SmartMathKeyboard';
import { OpenTaskAiBox } from '../lesson/OpenTaskAiBox';
import { EMPTY_OPEN_WORK, getOpenAnswer, matchesMathResult, type OpenWorkDraft } from '../../lib/openWork';
import { ExamQuestionGrid } from './ExamQuestionGrid';
import { ExamTaskEvaluationDetail } from './ExamSummaryView';

const raisedControl = 'touch-manipulation cursor-pointer shadow-[0_2px_0_var(--lip,var(--border-3d-edge))] active:shadow-[0_1px_0_var(--lip,var(--border-3d-edge))] motion-safe:active:translate-y-[1px] motion-safe:transition-[translate,box-shadow,border-color,background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';

// Ikony wracają od 390 px; na 320 px sam tekst mieści się w jednej linii bez zmniejszania.
const examNavButton = 'min-w-0 max-sm:px-2 max-[390px]:[&>svg]:hidden md:min-h-[52px] md:text-base';

const EXAM_DURATION_MS = 15 * 60 * 1000; // 15 minutes

interface ExamRunnerViewProps {
  tasks?: TaskDefinition[];
  durationMinutes?: number;
  mode?: ExamAttemptMode;
  sheetId?: string;
  onAbortExam: () => void;
  onFinishExam: (
    record: ExamAttemptRecord,
    details: ExamTaskEvaluationDetail[]
  ) => void;
}

function formatTimerMMSS(secondsLeft: number): string {
  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

function getDefaultOpenWork(subjectId: TaskDefinition['subjectId']): OpenWorkDraft {
  return { ...EMPTY_OPEN_WORK, mode: subjectId === 'math' ? 'draw' : 'text' };
}

export function ExamRunnerView({
  tasks: propTasks,
  durationMinutes = 15,
  mode = 'mini_exam',
  sheetId,
  onAbortExam,
  onFinishExam,
}: ExamRunnerViewProps) {
  const { state, toggleTaskSaved, completeMiniExam, playSound } = useAppState();
  const prefersReduced = useReducedMotion();

  const tasks = useMemo(
    () => propTasks && propTasks.length > 0 ? propTasks : contentRegistry.getMiniExamTasksForSubject(state.activeSubject),
    [propTasks, state.activeSubject]
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const activeStepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const step = activeStepRef.current;
    const strip = step?.parentElement;
    if (!step || !strip || strip.scrollWidth <= strip.clientWidth) return;

    const bounds = strip.getBoundingClientRect();
    const { left, right } = step.getBoundingClientRect();
    if (left < bounds.left || right > bounds.right) {
      strip.scrollLeft += (left + right - bounds.left - bounds.right) / 2;
    }
  }, [currentIndex]);
  const [closedAnswers, setAnswers] = useState<Record<string, string>>({});
  const [openDrafts, setOpenDrafts] = useState<Record<string, OpenWorkDraft>>({});
  const [openTexts, setOpenTexts] = useState<Record<string, string>>({});
  const answers = useMemo(() => {
    const result = { ...closedAnswers };
    for (const task of tasks) {
      if (task.type !== 'open') continue;
      const work = openDrafts[task.id] ?? getDefaultOpenWork(task.subjectId);
      result[task.id] = getOpenAnswer(work, openTexts[task.id] ?? '');
    }
    return result;
  }, [closedAnswers, openDrafts, openTexts, tasks]);
  const [gridOpen, setGridOpen] = useState(false);
  const [abortModalOpen, setAbortModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bookmarkAnimTick, setBookmarkAnimTick] = useState(0);

  // Deadline timestamp strictly in memory (F5 discards incomplete exam attempt per AC-X3!)
  const totalDurationMs = durationMinutes * 60 * 1000 || EXAM_DURATION_MS;
  const [deadline] = useState(() => Date.now() + totalDurationMs);
  const warningPlayedRef = useRef<boolean>(false);
  const submittedRef = useRef<boolean>(false);

  const [secondsLeft, setSecondsLeft] = useState<number>(durationMinutes * 60);

  const currentTask = tasks[currentIndex];

  const savedTaskKeys = useMemo(
    () => new Set(state.savedTasks.map((s) => s.key)),
    [state.savedTasks]
  );

  const evaluateAndSubmitExam = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    let runningCombo = 0;
    const summaryMap: Record<
      string,
      {
        userAnswer: string;
        outcome: TaskEvalOutcome;
        pointsEarned: number;
        pointsMax: number;
        xpEarned: number;
      }
    > = {};
    const details: ExamTaskEvaluationDetail[] = [];
    const pendingJobs: Array<Omit<OpenTaskGradingJob, 'attemptId'>> = [];

    for (const task of tasks) {
      const rawAns = (answers[task.id] ?? '').trim();
      let outcome: TaskEvalOutcome = 'wrong';
      let pointsEarned = 0;
      const pointsMax = getTaskPoints(task);
      let aiEvaluation: ExamTaskEvaluationDetail['aiEvaluation'];
      let gradingStatus: ExamTaskEvaluationDetail['gradingStatus'];

      if (
        task.type === 'abcd' ||
        task.type === 'true_false' ||
        task.type === 'true_false_multi' ||
        task.type === 'dual_choice' ||
        task.type === 'choice_with_reason'
      ) {
        const normalize = (v: string) =>
          task.type === 'dual_choice' || task.type === 'choice_with_reason'
            ? v.replaceAll(':', '')
            : v;
        if (rawAns && normalize(rawAns) === normalize(task.correctAnswer)) {
          outcome = 'correct';
          pointsEarned = pointsMax;
        }
      } else if (task.type === 'numeric') {
        if (matchesMathResult(rawAns, task.correctAnswer)) {
          outcome = 'correct';
          pointsEarned = pointsMax;
        }
      } else if (task.type === 'open') {
        const rubric = buildFallbackOpenTaskRubric(task);
        if (!rawAns) {
          // Puste zadanie otwarte oceniamy natychmiast jako 0 pkt (bez wywołania AI).
          const emptyEval = aiTutorService.evaluateOpenTaskSync('', rubric);
          const scored = scoreOpenTaskEvaluation(emptyEval.score, pointsMax);
          pointsEarned = scored.pointsEarned;
          outcome = scored.outcome;
          aiEvaluation = emptyEval;
          gradingStatus = 'completed';
        } else {
          // Niepuste zadanie otwarte trafia do nieblokującej kolejki w tle.
          outcome = 'ungraded';
          pointsEarned = 0;
          gradingStatus = 'pending';
          pendingJobs.push({
            task,
            userAnswer: rawAns,
            pointsMax,
            work: openDrafts[task.id],
          });
        }
      }

      // In exam mode, combo never expires by time (AC-C3), increments on 'correct', stays on 'partial'/'ungraded', resets on 'wrong'
      if (outcome === 'correct') {
        runningCombo += 1;
      } else if (outcome === 'wrong') {
        runningCombo = 0;
      }

      const xpEarned =
        gradingStatus === 'pending'
          ? 0
          : calculateTaskXp({
              type: task.type,
              outcome,
              openScore: aiEvaluation?.score,
              hintsUsed: 0,
              comboCountAfterAnswer: runningCombo,
              source: 'lesson',
            });

      summaryMap[task.id] = {
        userAnswer: rawAns,
        outcome,
        pointsEarned,
        pointsMax,
        xpEarned,
      };

      details.push({
        task,
        userAnswer: rawAns,
        outcome,
        pointsEarned,
        pointsMax,
        xpEarned,
        aiEvaluation,
        gradingStatus,
        work: rawAns ? openDrafts[task.id] : undefined,
      });
    }

    const remainingMs = Math.max(0, deadline - Date.now());
    const durationSeconds = Math.max(
      0,
      Math.min(86400, Math.round((totalDurationMs - remainingMs) / 1000))
    );
    const record = completeMiniExam({
      answers: summaryMap,
      sheetId,
      mode,
      durationSeconds,
      pendingOpenCount: pendingJobs.length,
    });

    if (pendingJobs.length > 0) {
      openTaskGradingQueue.enqueueJobs(
        pendingJobs.map((job) => ({
          ...job,
          attemptId: record.id,
        }))
      );
    }

    onFinishExam(record, details);
  }, [
    answers,
    completeMiniExam,
    deadline,
    mode,
    onFinishExam,
    openDrafts,
    sheetId,
    tasks,
    totalDurationMs,
  ]);

  // Timer strictly computed from `deadline - Date.now()` + visibilitychange listener (AC-X1, AC-X2)
  useEffect(() => {
    const updateClock = () => {
      if (submittedRef.current) return;
      const remMs = deadline - Date.now();
      const remSec = Math.max(0, Math.ceil(remMs / 1000));
      setSecondsLeft(remSec);

      if (remSec <= 60 && remSec > 0 && !warningPlayedRef.current) {
        warningPlayedRef.current = true;
        playSound('timerWarning');
      }

      if (remSec <= 0) {
        evaluateAndSubmitExam();
      }
    };

    updateClock();
    const interval = setInterval(updateClock, 500);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        updateClock();
      }
    };
    window.addEventListener('visibilitychange', onVis);

    return () => {
      clearInterval(interval);
      window.removeEventListener('visibilitychange', onVis);
    };
  }, [deadline, evaluateAndSubmitExam, playSound]);

  const isUrgent = secondsLeft <= 60;
  const isBookmarked = savedTaskKeys.has(
    `${currentTask.id}:${currentTask.subjectId}`
  );
  const currentAnswer = answers[currentTask.id] ?? '';
  const currentOpenDraft = openDrafts[currentTask.id] ?? getDefaultOpenWork(currentTask.subjectId);
  const currentOpenText = openTexts[currentTask.id] ?? '';
  const answeredCount = tasks.filter(
    (t) => (answers[t.id] ?? '').trim().length > 0
  ).length;

  const setTaskAnswer = (val: string) => {
    setAnswers((prev) => ({
      ...prev,
      [currentTask.id]: val,
    }));
  };

  return (
    <>
      <div className="mx-auto w-full min-w-0 max-w-4xl space-y-4 pb-8 md:space-y-5">
        {/* Top Exam Bar: Exit | Timer (deadline - Date.now()) | Question Grid */}
        {/* Note: "Wzory E8" button is STRICTLY OMITTED in Exam Mode per Section 6.6 & AC-X4! */}
        <div className="study-panel space-y-3 p-2 pb-3 sm:p-4 md:px-5 shadow-[0_2px_0_var(--border-3d-edge)]">
          <div className="flex items-center justify-between gap-1 sm:gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => {
                playSound('tap');
                setAbortModalOpen(true);
              }}
              className={`${raisedControl} min-h-11 min-w-11 justify-center px-1.5 sm:px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--text-secondary)] hover:text-[var(--danger)]`}
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span className="sr-only min-[420px]:not-sr-only">Zakończ</span>
            </button>

            {/* Timer Pill with < 60s Urgent Pulse (Choreography #14) */}
            <motion.div
              role="timer"
              animate={
                isUrgent && !prefersReduced
                  ? { scale: [1, 1.05, 1] }
                  : { scale: 1 }
              }
              transition={
                isUrgent
                  ? { duration: 1.0, repeat: Infinity }
                  : { duration: 0.2 }
              }
              className={`min-h-11 shrink-0 px-3 sm:px-5 rounded-full border flex items-center gap-1.5 sm:gap-2 font-extrabold font-display text-lg md:text-xl leading-none tabular-nums ${
                isUrgent
                  ? 'bg-[var(--danger)]/15 border-[var(--danger)] text-[var(--danger-text)] shadow-[0_2px_0_var(--danger-edge)]'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] shadow-[0_2px_0_var(--border-3d-edge)]'
              }`}
            >
              <Timer className="w-4 h-4 md:w-5 md:h-5" aria-hidden="true" />
              <span className="sr-only">Pozostały czas</span>
              <span>{formatTimerMMSS(secondsLeft)}</span>
            </motion.div>

            {/* Question Grid Trigger */}
            <button
              type="button"
              onClick={() => {
                playSound('tap');
                setGridOpen(true);
              }}
              aria-label={`Otwórz siatkę pytań. Zadanie ${currentIndex + 1} z ${tasks.length}`}
              className={`${raisedControl} min-h-11 min-w-11 justify-center px-1.5 sm:px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--text-primary)] tabular-nums`}
            >
              <LayoutGrid className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>
                <span className="hidden min-[420px]:inline">Siatka </span>{currentIndex + 1}/{tasks.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3 px-1 text-xs font-bold text-[var(--text-secondary)]">
            <span id="exam-answered-label" className="shrink-0">Odpowiedzi</span>
            <progress
              className="study-progress min-w-0 flex-1"
              aria-labelledby="exam-answered-label"
              value={answeredCount}
              max={tasks.length}
            />
            <span className="shrink-0 text-[var(--text-primary)] tabular-nums">
              {answeredCount} z {tasks.length}
            </span>
          </div>
        </div>

        {/* Quick Question Step Strip */}
        <div className={tasks.length <= 5 ? 'grid grid-cols-5 gap-1.5 sm:gap-2 md:gap-3' : 'flex gap-2 overflow-x-auto overscroll-x-contain px-1 pt-1 pb-2 md:gap-3'}>
          {tasks.map((t, idx) => {
            const active = idx === currentIndex;
            const answered = (answers[t.id] ?? '').trim().length > 0;
            return (
              <button
                key={t.id}
                ref={active ? activeStepRef : null}
                type="button"
                onClick={() => {
                  playSound('tap');
                  setCurrentIndex(idx);
                }}
                aria-current={active ? 'step' : undefined}
                aria-label={`Zadanie ${idx + 1}${answered ? ', udzielono odpowiedzi' : ''}`}
                className={`${raisedControl} min-h-11 md:min-h-12 ${tasks.length > 5 ? 'min-w-11 shrink-0 px-3' : 'min-w-0'} rounded-xl border text-xs font-extrabold font-display tabular-nums ${
                  active
                    ? '[--lip:var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)]'
                    : answered
                    ? '[--lip:var(--success-edge)] bg-[var(--success)]/15 border-[var(--success)] text-[var(--success-text)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <span className="hidden min-[360px]:inline">Zad. </span>{idx + 1}
              </button>
            );
          })}
        </div>

        {/* Task Toolbar (Only Bookmark "Zapisz do powtórki", NO AI Hints and NO Formulas E8 in Exam Mode!) */}
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2 sm:px-4 md:px-5 shadow-[0_2px_0_var(--border-3d-edge)]">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
            <span>
              Zadanie {currentIndex + 1} z {tasks.length}
            </span>
            <span className="text-[var(--accent-text)]">
              {getTaskPoints(currentTask)} pkt
            </span>
          </div>

          <motion.button
            type="button"
            key={bookmarkAnimTick}
            animate={
              bookmarkAnimTick > 0 && !prefersReduced
                ? { scale: [1, 1.05, 1] }
                : {}
            }
            transition={{ duration: 0.36, ease: 'easeOut' }}
            onClick={() => {
              setBookmarkAnimTick(Date.now());
              toggleTaskSaved(currentTask.id, currentTask.subjectId);
            }}
            aria-pressed={isBookmarked}
            className={`${raisedControl} shrink-0 min-h-11 px-2 sm:px-3 rounded-xl border flex items-center gap-1.5 text-xs font-extrabold font-display ${
              isBookmarked
                ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
            />
            <span>{isBookmarked ? 'Zapisane' : <>Zapisz<span className="max-sm:sr-only"> do powtórki</span></>}</span>
          </motion.button>
        </div>

        {/* Task Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentTask.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.16 }}
            className="study-panel min-w-0 p-3 min-[390px]:p-5 sm:p-6 md:p-8 space-y-5 md:space-y-6 shadow-[0_2px_0_var(--border-3d-edge),0_8px_18px_-12px_rgba(0,0,0,0.3)]"
          >
            <div>
              <div className="text-xs font-bold text-[var(--text-secondary)] mb-1">
                {currentTask.topicTag}
              </div>
              <div className="text-base sm:text-lg md:text-xl font-bold text-[var(--text-primary)] leading-relaxed">
                <MathText text={currentTask.prompt} />
              </div>
              <TaskVisualBox visual={currentTask.visual} />
            </div>

            {/* ABCD / True-False options */}
            {(currentTask.type === 'abcd' ||
              currentTask.type === 'true_false') &&
              currentTask.options && (
                <div className="space-y-2.5 md:space-y-3">
                  {currentTask.options.map((opt) => {
                    const selected = currentAnswer === opt.id;
                    const badgeLabel =
                      opt.id === 'TRUE'
                        ? 'P'
                        : opt.id === 'FALSE'
                        ? 'F'
                        : opt.id;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          playSound('tap');
                          setTaskAnswer(opt.id);
                        }}
                        className={`${raisedControl} w-full min-h-14 px-2 sm:px-4 md:px-5 py-3 rounded-2xl border flex items-center gap-2 sm:gap-3.5 text-left ${
                          selected
                            ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] [--lip:var(--accent-primary-edge)]'
                            : 'bg-[var(--bg-canvas)]/50 border-[var(--border-subtle)] hover:border-[var(--text-secondary)]'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center font-extrabold font-display text-sm shrink-0 ${
                            selected
                              ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)]'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {badgeLabel}
                        </span>
                        <span className="min-w-0 [overflow-wrap:anywhere] text-base font-bold text-[var(--text-primary)]">
                          <MathText text={opt.label} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

            {/* Composite Closed Types */}
            {(currentTask.type === 'true_false_multi' ||
              currentTask.type === 'dual_choice' ||
              currentTask.type === 'choice_with_reason') && (
              <CompositeTaskInput
                task={currentTask}
                value={currentAnswer}
                onChange={setTaskAnswer}
                onTapSound={() => playSound('tap')}
              />
            )}

            {/* Numeric Input */}
            {currentTask.type === 'numeric' && (
              <SmartMathKeyboard
                value={currentAnswer}
                onChange={setTaskAnswer}
                variant={currentTask.subjectId === 'math' ? 'math' : 'plain'}
              />
            )}

            {/* Open Task (evaluated collectively after exam submit!) */}
            {currentTask.type === 'open' && (
              <div className="space-y-2">
                <OpenTaskAiBox
                  work={currentOpenDraft}
                  onWorkChange={(patch) => setOpenDrafts((drafts) => ({
                    ...drafts,
                    [currentTask.id]: {
                      ...(drafts[currentTask.id] ?? getDefaultOpenWork(currentTask.subjectId)),
                      ...patch,
                    },
                  }))}
                  value={currentOpenText}
                  onChange={(text) => setOpenTexts((previous) => ({ ...previous, [currentTask.id]: text }))}
                  isEvaluating={false}
                  evaluation={null}
                  disabled={false}
                  onEvaluate={() => {}}
                  subjectId={currentTask.subjectId}
                  loadout={state.loadout}
                  hideEvaluateButton
                />
                <p className="text-xs text-[var(--text-secondary)]">
                  Po oddaniu arkusza zobaczysz ocenę i rozwiązanie.
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Dolna nawigacja poza animowaną kartą: przyciski nie znikają przy zmianie zadania i zachowują fokus. */}
        <nav aria-label="Nawigacja po zadaniach" className="grid grid-cols-2 gap-2 md:gap-3">
          <TactileButton
            variant="secondary"
            size="md"
            className={`${examNavButton} enabled:shadow-[0_2px_0_var(--border-3d-edge)] enabled:active:shadow-[0_1px_0_var(--border-3d-edge)]`}
            disabled={currentIndex === 0}
            onClick={() => {
              playSound('tap');
              setCurrentIndex((i) => Math.max(0, i - 1));
            }}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Poprzednie</span>
          </TactileButton>

          {currentIndex + 1 < tasks.length ? (
            <TactileButton
              variant="primary"
              size="md"
              className={`${examNavButton} enabled:shadow-[0_2px_0_var(--accent-primary-edge)] enabled:active:shadow-[0_1px_0_var(--accent-primary-edge)]`}
              onClick={() => {
                playSound('tap');
                setCurrentIndex((i) => Math.min(tasks.length - 1, i + 1));
              }}
            >
              <span>Następne</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </TactileButton>
          ) : (
            <TactileButton
              variant="success"
              size="md"
              className={`${examNavButton} enabled:shadow-[0_2px_0_var(--success-edge)] enabled:active:shadow-[0_1px_0_var(--success-edge)]`}
              onClick={() => {
                playSound('tap');
                setSubmitModalOpen(true);
              }}
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Oddaj arkusz</span>
            </TactileButton>
          )}
        </nav>
      </div>

      {/* Question Grid Modal */}
      <ExamQuestionGrid
        open={gridOpen}
        onClose={() => setGridOpen(false)}
        tasks={tasks}
        currentIndex={currentIndex}
        answers={answers}
        savedTaskKeys={savedTaskKeys}
        onSelectIndex={(idx) => {
          playSound('tap');
          setCurrentIndex(idx);
        }}
        onSubmitExamClick={() => setSubmitModalOpen(true)}
      />

      {/* Submit Confirmation Modal */}
      <BottomSheet
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        title="Oddać arkusz do oceny?"
        subtitle={`Odpowiedziałeś na ${answeredCount} z ${tasks.length} zadań. Oddać?`}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Po oddaniu zobaczysz wynik i rozwiązania. Odpowiedzi nie będzie można zmienić.
          </p>
          <div className="grid gap-3 min-[420px]:grid-cols-2 [&>button]:touch-manipulation">
            <TactileButton
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setSubmitModalOpen(false)}
            >
              Wróć do zadań
            </TactileButton>
            <TactileButton
              variant="success"
              size="md"
              fullWidth
              onClick={() => {
                setSubmitModalOpen(false);
                evaluateAndSubmitExam();
              }}
            >
              Oddaj arkusz
            </TactileButton>
          </div>
        </div>
      </BottomSheet>

      {/* Abort Confirmation Modal */}
      <BottomSheet
        open={abortModalOpen}
        onClose={() => setAbortModalOpen(false)}
        title="Przerwać próbę egzaminu?"
        subtitle="Przerwiesz próbę, niezapisane odpowiedzi zostaną utracone"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Nieukończony arkusz jest w całości odrzucany (zero wpisów w Banku
            Błędów, zero XP i monet).
          </p>
          <div className="grid gap-3 min-[420px]:grid-cols-2 [&>button]:touch-manipulation">
            <TactileButton
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setAbortModalOpen(false)}
            >
              Kontynuuj pisanie
            </TactileButton>
            <TactileButton
              variant="danger"
              size="md"
              fullWidth
              onClick={() => {
                setAbortModalOpen(false);
                onAbortExam();
              }}
            >
              Odrzuć próbę
            </TactileButton>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
