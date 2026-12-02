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
import { evaluateOpenTaskWithClient } from '../../services/ai/aiTutorClient';
import { aiTutorService } from '../../services/ai/aiTutorMock';
import {
  calculateTaskXp,
  getComboMultiplier,
} from '../../lib/gamification';
import { MathText } from '../ui/MathText';
import { TaskVisualBox } from '../ui/TaskVisualBox';
import { TactileButton } from '../ui/TactileButton';
import { BottomSheet } from '../ui/BottomSheet';
import { SmartMathKeyboard } from '../lesson/SmartMathKeyboard';
import { OpenTaskAiBox } from '../lesson/OpenTaskAiBox';
import { EMPTY_OPEN_WORK, evaluateVisualWork, getOpenAnswer, matchesMathResult, type OpenWorkDraft } from '../../lib/openWork';
import { ExamQuestionGrid } from './ExamQuestionGrid';
import { ExamTaskEvaluationDetail } from './ExamSummaryView';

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookmarkAnimTick, setBookmarkAnimTick] = useState(0);

  // Deadline timestamp strictly in memory (F5 discards incomplete exam attempt per AC-X3!)
  const totalDurationMs = durationMinutes * 60 * 1000 || EXAM_DURATION_MS;
  const [deadline] = useState(() => Date.now() + totalDurationMs);
  const warningPlayedRef = useRef<boolean>(false);
  const submittedRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [secondsLeft, setSecondsLeft] = useState<number>(durationMinutes * 60);

  const currentTask = tasks[currentIndex];

  const savedTaskKeys = useMemo(
    () => new Set(state.savedTasks.map((s) => s.key)),
    [state.savedTasks]
  );

  const evaluateAndSubmitExam = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setIsSubmitting(true);

    const openEvaluations = await Promise.all(tasks.map((task) => {
      const rubric = task.rubric;
      if (task.type !== 'open' || !rubric) return undefined;

      const answer = answers[task.id] ?? '';
      const work = openDrafts[task.id];
      if (work && work.mode !== 'text') {
        return evaluateVisualWork(answer, rubric.expectedResult, rubric.resultOnly);
      }
      if (!answer) return aiTutorService.evaluateOpenTaskSync(answer, rubric);

      return evaluateOpenTaskWithClient({
        subjectId: task.subjectId,
        prompt: task.prompt,
        studentAnswer: answer,
        expectedResult: rubric.expectedResult,
        explanationSteps: task.explanationSteps ?? [],
      }, rubric);
    }));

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

    for (const [index, task] of tasks.entries()) {
      const rawAns = (answers[task.id] ?? '').trim();
      let outcome: TaskEvalOutcome = 'wrong';
      let pointsEarned = 0;
      const pointsMax = getTaskPoints(task);
      const aiEvaluation = openEvaluations[index];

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
      } else if (aiEvaluation) {
        const scored = scoreOpenTaskEvaluation(aiEvaluation.score, pointsMax);
        pointsEarned = scored.pointsEarned;
        outcome = scored.outcome;
      }

      // In exam mode, combo never expires by time (AC-C3), increments on 'correct', stays on 'partial', resets on 'wrong'
      if (outcome === 'correct') {
        runningCombo += 1;
      } else if (outcome === 'wrong') {
        runningCombo = 0;
      }

      const xpEarned = calculateTaskXp({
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
        // Podsumowanie odczytuje punkty, etykietę i informację zwrotną w obu formatach oceny.
        aiEvaluation: aiEvaluation as ExamTaskEvaluationDetail['aiEvaluation'],
        work: rawAns ? openDrafts[task.id] : undefined,
      });
    }

    if (!mountedRef.current) return;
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
    });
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
        void evaluateAndSubmitExam();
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

  if (isSubmitting) {
    return (
      <p role="status" className="study-panel p-4 text-sm font-bold text-[var(--text-primary)]">
        Sprawdzamy arkusz…
      </p>
    );
  }

  return (
    <>
      <div className="space-y-4 pb-8">
        {/* Top Exam Bar: Exit | Timer (deadline - Date.now()) | Question Grid 1-5 */}
        {/* Note: "Wzory E8" button is STRICTLY OMITTED in Exam Mode per Section 6.6 & AC-X4! */}
        <div className="study-panel flex items-center justify-between gap-2 p-2.5 sm:p-4">
          <button
            type="button"
            onClick={() => {
              playSound('tap');
              setAbortModalOpen(true);
            }}
            className="min-h-[44px] min-w-[44px] justify-center px-2 sm:px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="sr-only min-[360px]:not-sr-only">Zakończ</span>
          </button>

          {/* Timer Pill with < 60s Urgent Pulse (Choreography #14) */}
          <motion.div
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
            className={`min-h-[44px] px-2.5 sm:px-4 rounded-full border-2 flex items-center gap-2 font-extrabold font-display text-sm tabular-nums ${
              isUrgent
                ? 'bg-[var(--danger)]/15 border-[var(--danger)] text-[var(--danger)]'
                : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
            }`}
          >
            <Timer className="w-4 h-4" />
            <span>{formatTimerMMSS(secondsLeft)}</span>
          </motion.div>

          {/* Question Grid Trigger */}
          <button
            type="button"
            onClick={() => {
              playSound('tap');
              setGridOpen(true);
            }}
            aria-label="Otwórz siatkę pytań 1-5"
            className="min-h-[44px] min-w-[44px] justify-center px-2 sm:px-3 rounded-xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] hover:border-[var(--accent-primary)] flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--text-primary)] tabular-nums cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4 text-[var(--accent-text)]" />
            <span>
              <span className="hidden min-[360px]:inline">Siatka </span>{currentIndex + 1}/{tasks.length}
            </span>
          </button>
        </div>

        {/* Quick Question Step Strip */}
        <div className={tasks.length <= 5 ? 'grid grid-cols-5 gap-2' : 'flex gap-1.5 overflow-x-auto pb-1'}>
          {tasks.map((t, idx) => {
            const active = idx === currentIndex;
            const answered = (answers[t.id] ?? '').trim().length > 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playSound('tap');
                  setCurrentIndex(idx);
                }}
                className={`min-h-[44px] ${tasks.length > 5 ? 'shrink-0 px-3' : ''} rounded-xl border-2 text-xs font-extrabold font-display tabular-nums cursor-pointer transition-all ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)]'
                    : answered
                    ? 'bg-[var(--success)]/15 border-[var(--success)] text-[var(--success)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                Zad. {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Task Toolbar (Only Bookmark "Zapisz do powtórki" — NO AI Hints and NO Formulas E8 in Exam Mode!) */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="text-xs font-bold text-[var(--text-secondary)]">
            <span>
              Zadanie {currentIndex + 1} z {tasks.length}
            </span>
            <span aria-hidden="true"> · </span>
            <span className="text-[var(--accent-text)]">
              {currentTask.type === 'open' ? '2 pkt CKE' : '1 pkt CKE'}
            </span>
          </div>

          <motion.button
            type="button"
            key={bookmarkAnimTick}
            animate={
              bookmarkAnimTick > 0 && !prefersReduced
                ? { scale: [1, 1.38, 1], rotate: [0, -14, 6, 0] }
                : {}
            }
            transition={{ duration: 0.36, ease: 'easeOut' }}
            onClick={() => {
              setBookmarkAnimTick(Date.now());
              toggleTaskSaved(currentTask.id, currentTask.subjectId);
            }}
            className={`min-h-[44px] px-3 rounded-xl border-2 flex items-center gap-1.5 text-xs font-extrabold font-display transition-colors cursor-pointer ${
              isBookmarked
                ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
            />
            <span>{isBookmarked ? 'Zapisane' : 'Zapisz do powtórki'}</span>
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
            className="study-panel p-5 sm:p-6 space-y-5"
          >
            <div>
              <div className="text-xs font-bold text-[var(--text-secondary)] mb-1">
                {currentTask.topicTag}
              </div>
              <div className="text-base sm:text-lg font-bold text-[var(--text-primary)] leading-relaxed">
                <MathText text={currentTask.prompt} />
              </div>
              <TaskVisualBox visual={currentTask.visual} />
            </div>

            {/* ABCD / True-False options */}
            {(currentTask.type === 'abcd' ||
              currentTask.type === 'true_false') &&
              currentTask.options && (
                <div className="space-y-2.5">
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
                        className={`w-full min-h-[56px] px-4 py-3 rounded-2xl border-2 flex items-center gap-3.5 text-left cursor-pointer transition-all ${
                          selected
                            ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] shadow-[0_4px_0_0_var(--accent-primary-edge)]'
                            : 'bg-[var(--bg-canvas)]/50 border-[var(--border-subtle)] hover:border-[var(--text-secondary)]'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center font-extrabold font-display text-sm shrink-0 ${
                            selected
                              ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)]'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {badgeLabel}
                        </span>
                        <span className="text-base font-bold text-[var(--text-primary)]">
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

            {/* Bottom Navigation Prev / Next / Submit */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <TactileButton
                variant="secondary"
                size="md"
                className="max-w-full"
                disabled={currentIndex === 0}
                onClick={() => {
                  playSound('tap');
                  setCurrentIndex((i) => Math.max(0, i - 1));
                }}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Poprzednie</span>
              </TactileButton>

              {currentIndex + 1 < tasks.length ? (
                <TactileButton
                  variant="primary"
                  size="md"
                  className="max-w-full"
                  onClick={() => {
                    playSound('tap');
                    setCurrentIndex((i) => Math.min(tasks.length - 1, i + 1));
                  }}
                >
                  <span>Następne zadanie</span>
                  <ArrowRight className="w-4 h-4" />
                </TactileButton>
              ) : (
                <TactileButton
                  variant="success"
                  size="md"
                  className="max-w-full"
                  onClick={() => {
                    playSound('tap');
                    setSubmitModalOpen(true);
                  }}
                >
                  <Send className="w-4 h-4" />
                  <span>Oddaj arkusz</span>
                </TactileButton>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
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
        subtitle={`Odpowiedziałeś na ${answeredCount} z ${tasks.length} zadań — oddać?`}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Po oddaniu zobaczysz wynik i rozwiązania. Odpowiedzi nie będzie można zmienić.
          </p>
          <div className="flex gap-3">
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
                void evaluateAndSubmitExam();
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
        subtitle="Przerwiesz próbę — niezapisane odpowiedzi zostaną utracone"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Nieukończony arkusz jest w całości odrzucany (zero wpisów w Banku
            Błędów, zero XP i monet).
          </p>
          <div className="flex gap-3">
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
