'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bookmark,
  BookOpen,
  Lightbulb,
  ArrowRight,
  Check,
  Play,
  Languages,
  ListOrdered,
  MessagesSquare,
  X,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { contentRegistry, useContentRegistryVersion } from '../../services/content/contentRegistry';
import { CompositeTaskInput, isCompositeAnswerComplete } from './CompositeTaskInput';
import { loadLessonDraftPhoto, saveLessonDraftPhoto } from '../../services/storage/lessonDraftPhoto';
import { evaluateOpenTaskOffline, evaluateOpenTaskWithClient, type OpenTaskEvaluation } from '../../services/ai/aiTutorClient';
import { fetchRuntimeRemoteConfig, type FeatureFlags } from '../../lib/remoteConfig';
import { AI_ANALYSIS_UI_DURATION_MS } from '../../services/ai/aiTutorMock';
import { TaskEvalOutcome, type TaskDefinition, type TaskDialogueLine, type TaskGlossaryEntry, type TaskOption, type TaskPassage } from '../../types/domain';
import {
  getComboMultiplier,
  MAX_HEARTS,
  isComboExpired,
} from '../../lib/gamification';
import { formatHeartCountdown } from '../../lib/lumiCopy';
import { LumiMascot } from '../mascot/LumiMascot';
import { MathText } from '../ui/MathText';
import { TaskVisualBox } from '../ui/TaskVisualBox';
import { AudioPromptPlayer } from '../ui/AudioPromptPlayer';
import { TactileButton } from '../ui/TactileButton';
import { TactileHeartIcon } from '../ui/TactileHeartIcon';
import { BottomSheet } from '../ui/BottomSheet';
import { AnswerOptionCard } from './AnswerOptionCard';
import { SmartMathKeyboard } from './SmartMathKeyboard';
import { OpenTaskAiBox } from './OpenTaskAiBox';
import { fileToCompressedDataUrl } from './OpenWorkPhoto';
import { TaskResult } from './TaskResult';
import { EMPTY_OPEN_WORK, evaluateVisualWork, getOpenAnswer, hasNumericExpectedResult, matchesMathResult, type OpenWorkDraft } from '../../lib/openWork';

export interface TaskRunnerProps {
  /** Element HUD sesji (np. pigułka serii) renderowany w wierszu serc, po prawej stronie. */
  hudAccessory?: React.ReactNode;
}

export function TaskRunner({ hudAccessory }: TaskRunnerProps = {}) {
  const { state: { activeSession: session } } = useAppState();
  if (!session) return null;
  return (
    <TaskRunnerQuestion
      key={session.sessionId + ':' + session.currentIndex}
      hudAccessory={hudAccessory}
    />
  );
}

function TaskRunnerQuestion({ hudAccessory }: TaskRunnerProps) {
  const {
    state,
    secondsToNextHeart,
    submitSessionTaskAnswer,
    saveTaskDraft,
    pushToast,
    advanceSessionTaskOrFinish,
    abortActiveSession,
    toggleTaskSaved,
    setFormulasOpen,
    setRescueModalOpen,
    resumeActiveTasks,
    playSound,
  } = useAppState();
  const prefersReduced = useReducedMotion();

  useContentRegistryVersion();
  const session = state.activeSession;
  const currentTaskId = session?.taskIds[session.currentIndex] ?? '';
  const currentTask = contentRegistry.getTaskById(currentTaskId);
  const priorAnswer = session?.answers[currentTaskId];

  const savedDraft = session?.draft?.taskId === currentTaskId ? session.draft : undefined;
  const [selectedOption, setSelectedOption] = useState(priorAnswer?.userAnswer ?? savedDraft?.value ?? '');
  const [numericAnswer, setNumericAnswer] = useState(priorAnswer?.userAnswer ?? savedDraft?.value ?? '');
  const [openAnswer, setOpenAnswer] = useState(priorAnswer?.userAnswer ?? savedDraft?.value ?? '');
  const [openWork, setOpenWork] = useState({
    ...EMPTY_OPEN_WORK,
    mode: currentTask?.subjectId && currentTask.subjectId !== 'math' ? ('text' as const) : EMPTY_OPEN_WORK.mode,
    ...savedDraft?.work,
  });
  const [hintsUsed, setHintsUsed] = useState(priorAnswer?.hintsUsed ?? savedDraft?.hintsUsed ?? 0);
  const [comparing, setComparing] = useState(false);
  const evaluationVersion = useRef(0);
  const photoEdited = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const [showRecovery, setShowRecovery] = useState(false);
  const [hintsSheetOpen, setHintsSheetOpen] = useState<boolean>(false);
  const [aiHintLoading, setAiHintLoading] = useState<boolean>(false);
  const [aiHintText, setAiHintText] = useState<string | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState<boolean>(false);
  const [bookmarkAnimTick, setBookmarkAnimTick] = useState<number>(0);

  const [isAiEvaluating, setIsAiEvaluating] = useState<boolean>(false);
  const [aiEvaluation, setAiEvaluation] =
    useState<OpenTaskEvaluation | null>(null);
  const [remoteFlags, setRemoteFlags] = useState<FeatureFlags | null>(null);

  useEffect(() => {
    let active = true;
    void fetchRuntimeRemoteConfig().then((config) => {
      if (active) setRemoteFlags(config.featureFlags);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const [checkedFeedback, setCheckedFeedback] = useState<{
    outcome: TaskEvalOutcome;
    xpAwarded: number;
  } | null>(() => priorAnswer ? {
    outcome: priorAnswer.outcome,
    xpAwarded: priorAnswer.xpAwarded,
  } : null);
  const [revealPhase, setRevealPhase] = useState<{
    outcome: TaskEvalOutcome;
    xpAwarded: number;
  } | null>(null);
  const revealTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
      }
    };
  }, []);

  const hasResult = Boolean(checkedFeedback);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (hasResult && !showRecovery) resultHeading.current?.focus({ preventScroll: true });
  }, [hasResult, showRecovery]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const sessionId = session?.sessionId;
  const taskType = currentTask?.type;
  useEffect(() => {
    if (!sessionId || taskType !== 'open' || priorAnswer) return;
    let active = true;
    void loadLessonDraftPhoto(sessionId).then((photo) => {
      if (active && photo && !photoEdited.current) setOpenWork((work) => ({ ...work, photo }));
    }).catch(() => {});
    return () => { active = false; };
  }, [sessionId, taskType, priorAnswer]);

  useEffect(() => () => { evaluationVersion.current += 1; }, []);

  function changeOpenWork(patch: Partial<OpenWorkDraft>) {
    if ('photo' in patch && sessionId) {
      photoEdited.current = true;
      void saveLessonDraftPhoto(sessionId, patch.photo ?? null).catch(() => {
        pushToast('Zdjęcie jest widoczne teraz, ale nie udało się zapisać go do wznowienia.', 'warning');
      });
    }
    setOpenWork((work) => ({ ...work, ...patch }));
  }
  useLayoutEffect(() => {
    if (!sessionId || !taskType || priorAnswer) return;
    const value = taskType === 'open' ? openAnswer : taskType === 'numeric' ? numericAnswer : selectedOption;
    const work = taskType === 'open' ? { mode: openWork.mode, strokes: openWork.strokes, result: openWork.result } : undefined;
    saveTaskDraft(sessionId, { taskId: currentTaskId, value, hintsUsed, work });
  }, [sessionId, currentTaskId, taskType, priorAnswer, openAnswer, numericAnswer, selectedOption, openWork, hintsUsed, saveTaskDraft]);

  // Tick every second to check 90s combo expiration in lesson/practice
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!session || !currentTask) {
    return null;
  }

  // Check if session was interrupted by reaching 0 hearts (Section 6.5 Step C.1 & AC-H7)
  if (session.interruptedByZeroHearts && (!checkedFeedback || showRecovery)) {
    return (
      <div className="rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--danger)]/70 shadow-[0_6px_0_0_var(--danger-edge)] p-4 sm:p-8 pb-[max(12px,env(safe-area-inset-bottom))] sm:pb-8 text-center space-y-5">
        <div className="flex justify-center">
          <LumiMascot mood="supportive" loadout={state.loadout} size="lg" />
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--danger)]/12 border border-[var(--danger)]/40 px-3 py-1 text-xs font-extrabold font-display text-[var(--danger)] tabular-nums">
            <TactileHeartIcon size={15} variant="cracked" />
            <span>
              Serca {state.hearts}/{MAX_HEARTS}
              {state.hearts < MAX_HEARTS && secondsToNextHeart !== null
                ? ` · +1 serce za ${formatHeartCountdown(secondsToNextHeart)}`
                : ''}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold font-display text-[var(--text-primary)]">
            {state.hearts > 0 ? 'Możesz wrócić do zadań' : 'Odzyskaj serce i wróć do ćwiczeń'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
            Twój postęp jest zapisany. {Object.keys(session.answers).length} z {session.taskIds.length} zadań za Tobą.
          </p>
        </div>

        {state.hearts > 0 ? (
          <TactileButton
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => {
              resumeActiveTasks();
            }}
          >
            <Play className="w-5 h-5" />
            <span>Wznów zadania</span>
          </TactileButton>
        ) : (
          <TactileButton variant="info" size="lg" fullWidth onClick={() => setRescueModalOpen(true)}>
            Zobacz, jak odzyskać serce
          </TactileButton>
        )}

        <TactileButton
          variant="secondary"
          size="md"
          fullWidth
          onClick={abortActiveSession}
        >
          Wróć później (postęp zapisany)
        </TactileButton>
      </div>
    );
  }

  const totalTasks = session.taskIds.length;
  const currentStepNum = session.currentIndex + 1;
  const completedTaskCount = session.currentIndex + (checkedFeedback ? 1 : 0);

  // Active combo count (0 if 90s expired); streak pill lives in LessonView (hudAccessory)
  const comboExpired = isComboExpired(session.lastAnsweredAt, nowMs, false);
  const activeComboCount = comboExpired ? 0 : session.comboCount;
  const comboMultiplier = getComboMultiplier(activeComboCount);

  const isBookmarked = state.savedTasks.some(
    (s) => s.key === `${currentTask.id}:${currentTask.subjectId}`
  );

  const handleCheckClosedOrNumeric = () => {
    if (checkedFeedback || revealPhase) return;

    const finalizeCheck = (outcome: TaskEvalOutcome, xpAwarded: number) => {
      if (prefersReduced) {
        setCheckedFeedback({ outcome, xpAwarded });
        return;
      }
      setRevealPhase({ outcome, xpAwarded });
      revealTimerRef.current = window.setTimeout(() => {
        setRevealPhase(null);
        setCheckedFeedback({ outcome, xpAwarded });
      }, 120);
    };

    if (
      currentTask.type === 'abcd' ||
      currentTask.type === 'true_false' ||
      currentTask.type === 'true_false_multi' ||
      currentTask.type === 'dual_choice' ||
      currentTask.type === 'choice_with_reason'
    ) {
      if (!isCompositeAnswerComplete(currentTask, selectedOption)) return;
      const normalize = (v: string) =>
        currentTask.type === 'dual_choice' || currentTask.type === 'choice_with_reason'
          ? v.replaceAll(':', '')
          : v;
      const isCorrect = normalize(selectedOption) === normalize(currentTask.correctAnswer);
      const outcome: TaskEvalOutcome = isCorrect ? 'correct' : 'wrong';
      const res = submitSessionTaskAnswer({
        sessionId: session.sessionId,
        taskId: currentTask.id,
        userAnswer: selectedOption,
        outcome,
        hintsUsed,
      });
      finalizeCheck(outcome, res.xpAwarded);
      return;
    }

    if (currentTask.type === 'numeric') {
      if (!numericAnswer.trim()) return;
      const isCorrect = matchesMathResult(numericAnswer, currentTask.correctAnswer);

      const outcome: TaskEvalOutcome = isCorrect ? 'correct' : 'wrong';
      const res = submitSessionTaskAnswer({
        sessionId: session.sessionId,
        taskId: currentTask.id,
        userAnswer: numericAnswer.trim(),
        outcome,
        hintsUsed,
      });
      finalizeCheck(outcome, res.xpAwarded);
    }
  };

  const handleEvaluateOpenTask = async () => {
    const answer = getOpenAnswer(openWork, openAnswer);
    const rubric = currentTask.rubric;
    if (checkedFeedback || isAiEvaluating || !rubric || !answer) return;
    const version = ++evaluationVersion.current;
    playSound('tap');
    setIsAiEvaluating(true);

    const baseRequest = {
      subjectId: currentTask.subjectId,
      prompt: currentTask.prompt,
      expectedResult: rubric.expectedResult,
      explanationSteps: currentTask.explanationSteps ?? [],
      openKind: currentTask.openKind,
      writingRubric: currentTask.writingRubric,
    };
    const aiSuspended = remoteFlags !== null && !remoteFlags.aiTutorEnabled;
    const photoEvalAllowed = remoteFlags === null || remoteFlags.aiPhotoEvalEnabled;
    const evaluateVisually = () => evaluateVisualWork(answer, rubric.expectedResult, rubric.resultOnly);

    const evaluation = (async (): Promise<OpenTaskEvaluation> => {
      if (aiSuspended) {
        return openWork.mode === 'text'
          ? evaluateOpenTaskOffline({ ...baseRequest, studentAnswer: answer }, rubric)
          : evaluateVisually();
      }
      if (openWork.mode === 'photo') {
        if (!photoEvalAllowed) return evaluateVisually();
        const imageBase64 = openWork.photo
          ? await fileToCompressedDataUrl(openWork.photo)
          : null;
        if (!imageBase64) return evaluateVisually();
        return evaluateOpenTaskWithClient(
          { ...baseRequest, studentAnswer: answer, imageBase64 },
          rubric,
          { timeoutMs: 15_000 },
        );
      }
      return evaluateOpenTaskWithClient({ ...baseRequest, studentAnswer: answer }, rubric);
    })();

    const uiDelay = prefersReduced ? 400 : AI_ANALYSIS_UI_DURATION_MS;
    const [evalRes] = await Promise.all([
      evaluation,
      new Promise<void>((resolve) => window.setTimeout(resolve, uiDelay)),
    ]);
    if (version !== evaluationVersion.current) return;
    setIsAiEvaluating(false);
    setAiEvaluation(evalRes);

    // Map 2/2 -> 'correct', 1/2 -> 'partial' (no heart loss, combo unchanged, no Mistake Bank!), 0/2 -> 'wrong'
    const outcome: TaskEvalOutcome =
      evalRes.score === 2
        ? 'correct'
        : evalRes.score === 1
        ? 'partial'
        : 'wrong';

    const res = submitSessionTaskAnswer({
      sessionId: session.sessionId,
      taskId: currentTask.id,
      userAnswer: answer,
      outcome,
      hintsUsed,
      aiScore: evalRes.score,
      aiFeedback: evalRes.feedback,
      matchedKeywords: evalRes.matchedKeywords,
    });

    setCheckedFeedback({
      outcome,
      xpAwarded: res.xpAwarded,
    });
  };

  const finishSelfReview = (reviewRequested: boolean) => {
    if (checkedFeedback || !comparing) return;
    submitSessionTaskAnswer({
      sessionId: session.sessionId,
      taskId: currentTask.id,
      userAnswer: '',
      outcome: 'ungraded',
      hintsUsed,
      reviewRequested,
    });
    setComparing(false);
    setCheckedFeedback({ outcome: 'ungraded', xpAwarded: 0 });
  };

  const taskTypeLabel =
    currentTask.type === 'abcd'
      ? 'Wybór ABCD'
      : currentTask.type === 'true_false'
      ? 'Prawda / Fałsz'
      : currentTask.type === 'true_false_multi'
      ? 'Prawda / Fałsz (zestaw)'
      : currentTask.type === 'dual_choice'
      ? 'Wybór podwójny'
      : currentTask.type === 'choice_with_reason'
      ? 'Wybór z uzasadnieniem'
      : currentTask.type === 'numeric'
      ? 'Wpisz wynik'
      : 'Zadanie otwarte';

  return (
    <>
      <div className={hasResult ? "space-y-3" : "space-y-3 sm:space-y-3.5 pb-1 sm:pb-4"}>
        <section
          className="sticky top-0 z-20 -mx-3 -mt-[max(0.875rem,env(safe-area-inset-top))] grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg-surface)_95%,transparent)] px-3 pt-[max(8px,env(safe-area-inset-top))] pb-2.5 shadow-[0_3px_0_0_var(--border-3d-edge)] backdrop-blur-md sm:static sm:mx-0 sm:mt-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-x-3 sm:gap-y-3 sm:rounded-[1.125rem] sm:border sm:bg-[var(--bg-surface)] sm:p-4 sm:shadow-none sm:backdrop-blur-none"
          aria-label="Postęp sesji"
        >
          <button
            type="button"
            onClick={() => {
              playSound('tap');
              setExitConfirmOpen(true);
            }}
            aria-label="Przerwij sesję"
            className="col-start-1 row-start-1 inline-flex h-11 w-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge)] transition-[color,background-color,box-shadow,translate] duration-100 hover:text-[var(--text-primary)] active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] sm:col-start-2 sm:row-start-1 sm:h-auto sm:w-auto sm:min-h-11 sm:justify-self-end sm:rounded-lg sm:border-0 sm:bg-transparent sm:px-2.5 sm:text-xs sm:font-bold sm:shadow-none sm:hover:bg-[var(--bg-elevated)] sm:active:translate-y-0"
          >
            <X className="h-5 w-5 sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline">Wyjdź</span>
          </button>

          <div
            role="progressbar"
            aria-label="Ukończone zadania"
            aria-valuemin={0}
            aria-valuemax={totalTasks}
            aria-valuenow={completedTaskCount}
            className="col-start-2 row-start-1 min-w-0 sm:col-span-2 sm:col-start-1 sm:row-start-2"
          >
            {totalTasks <= 12 ? (
              <div className="flex gap-1 pb-[2px] sm:gap-1.5" aria-hidden="true">
                {session.taskIds.map((taskId, index) => (
                  <span
                    key={taskId}
                    className={`h-2.5 min-w-0 flex-1 rounded-full transition-colors duration-300 sm:h-2 ${
                      index < completedTaskCount
                        ? 'bg-[var(--accent-primary)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                        : index === session.currentIndex
                          ? 'bg-[var(--accent-primary)]/30 ring-1 ring-[var(--accent-primary)]/55 shadow-[0_2px_0_0_var(--border-3d-edge)]'
                          : 'bg-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)]'
                    }`}
                  />
                ))}
              </div>
            ) : (
              <div className="mb-[2px] h-2.5 overflow-hidden rounded-full bg-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)] sm:h-2" aria-hidden="true">
                <div className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-300" style={{ width: `${completedTaskCount / totalTasks * 100}%` }} />
              </div>
            )}
          </div>

          <div
            className={`col-start-3 row-start-1 justify-self-end inline-flex min-h-9 max-w-full items-center gap-1 rounded-full border-2 bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-extrabold tabular-nums shadow-[0_2px_0_0_var(--border-3d-edge)] sm:col-start-1 sm:row-start-3 sm:min-h-8 sm:justify-self-start sm:self-center sm:gap-1.5 sm:px-2.5 sm:font-bold ${
              state.hearts === 0
                ? 'border-[var(--danger)]/60 text-[var(--danger)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
            title={
              state.hearts < 5 && secondsToNextHeart !== null
                ? `Kolejne serce za ${formatHeartCountdown(secondsToNextHeart)}`
                : 'Pełny zapas serc'
            }
          >
            <TactileHeartIcon
              size={17}
              variant={state.hearts > 0 ? 'full' : 'cracked'}
            />
            <span>
              {state.hearts}
              <span className="hidden sm:inline"> / 5 serc</span>
              <span className="sr-only sm:hidden"> z 5 serc</span>
            </span>
            {state.hearts < 5 && secondsToNextHeart !== null && (
              <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                · {formatHeartCountdown(secondsToNextHeart)}
              </span>
            )}
          </div>

          <div className="col-span-3 row-start-2 flex min-w-0 items-center gap-2 sm:contents">
            <div className="min-w-0 flex-1 sm:col-start-1 sm:row-start-1">
              <p className="text-[11px] font-extrabold leading-tight text-[var(--accent-text)] sm:text-xs">
                {session.source === 'rescue' ? `Misja Ratunkowa · ${state.rescueMissionCurrentProgress}/2 do +1 serca` : `Zadanie ${currentStepNum} z ${totalTasks}`}
              </p>
              <p className="mt-0.5 truncate text-xs font-extrabold leading-snug text-[var(--text-primary)] sm:whitespace-normal sm:text-lg">
                {currentTask.topicTag}
              </p>
            </div>
            {hudAccessory && (
              <div className="shrink-0 empty:hidden sm:col-start-2 sm:row-start-3 sm:justify-self-end sm:self-center">
                {hudAccessory}
              </div>
            )}
          </div>
        </section>

        {checkedFeedback ? (
          <div className="[&_.task-result]:overflow-visible [&_.task-result-action]:sticky [&_.task-result-action]:bottom-0 [&_.task-result-action]:z-20 [&_.task-result-action]:border-t [&_.task-result-action]:border-[var(--border-subtle)] [&_.task-result-action]:bg-[color-mix(in_srgb,var(--bg-surface)_95%,transparent)] [&_.task-result-action]:pt-2.5 [&_.task-result-action]:pb-[max(12px,env(safe-area-inset-bottom))] [&_.task-result-action]:backdrop-blur-md [&_.task-result-action]:touch-manipulation sm:[&_.task-result-action]:static sm:[&_.task-result-action]:border-t-0 sm:[&_.task-result-action]:bg-[var(--bg-surface)] sm:[&_.task-result-action]:pt-1 sm:[&_.task-result-action]:pb-5 sm:[&_.task-result-action]:backdrop-blur-none">
            <TaskResult
              task={currentTask}
              headingRef={resultHeading}
              outcome={checkedFeedback.outcome}
              xpAwarded={checkedFeedback.xpAwarded}
              comboMultiplier={comboMultiplier}
              loadout={state.loadout}
              userAnswer={priorAnswer?.userAnswer}
              tutorScore={aiEvaluation?.score ?? priorAnswer?.aiScore}
              tutorFeedback={aiEvaluation?.feedback ?? priorAnswer?.aiFeedback}
              tutorLabel={aiEvaluation?.label}
              isSaved={isBookmarked}
              onToggleSaved={() => toggleTaskSaved(currentTask.id, currentTask.subjectId)}
              onContinue={() => {
                if (session.interruptedByZeroHearts) setShowRecovery(true);
                else advanceSessionTaskOrFinish();
              }}
              continueLabel={session.interruptedByZeroHearts ? 'Odzyskaj serce' : currentStepNum < totalTasks ? 'Dalej' : 'Zobacz podsumowanie'}
              visualWork={openWork}
            />
          </div>
        ) : (
          <>
            {/* Task Toolbar (No scratchpad! Bookmark "Zapisz do powtórki" + Wzory E8 + Podpowiedź AI) */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-0.5 sm:px-1">
              <div className="text-[11px] sm:text-xs font-bold text-[var(--text-secondary)]">
                <span className="text-[var(--accent-text)]">{taskTypeLabel}</span>
              </div>

              <div className="flex flex-wrap items-center gap-x-1.5 sm:gap-x-2 gap-y-2 pb-[3px]">
                {/* 1. Bookmark "Zapisz do powtórki" (Choreography #7) */}
                <motion.button
                  type="button"
                  key={bookmarkAnimTick}
                  animate={
                    bookmarkAnimTick > 0 && !prefersReduced
                      ? {
                          scale: [1, 1.38, 1],
                          rotate: [0, -14, 6, 0],
                        }
                      : {}
                  }
                  transition={{ duration: 0.36, ease: 'easeOut' }}
                  onClick={() => {
                    setBookmarkAnimTick(Date.now());
                    toggleTaskSaved(currentTask.id, currentTask.subjectId);
                  }}
                  aria-pressed={isBookmarked}
                  aria-label={isBookmarked ? 'Usuń z powtórki' : 'Zapisz do powtórki'}
                  className={`min-h-[44px] w-11 sm:w-auto max-w-full px-0 sm:px-3 rounded-xl border-2 flex items-center justify-center gap-1.5 text-xs font-extrabold font-display transition-[color,background-color,border-color,box-shadow,translate] cursor-pointer touch-manipulation shadow-[0_3px_0_0_var(--border-3d-edge)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                    isBookmarked
                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-text)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Bookmark
                    className={`w-4 h-4 shrink-0 ${isBookmarked ? 'fill-current' : ''}`}
                  />
                  <span className="hidden sm:inline">{isBookmarked ? 'Zapisane' : 'Zapisz do powtórki'}</span>
                </motion.button>

                {/* 2. "Wzory E8" strictly only for Math (AC-G4) */}
                {state.activeSubject === 'math' && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('tap');
                      setFormulasOpen(true);
                    }}
                    className="min-h-[44px] max-w-full px-2.5 sm:px-3 rounded-xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] hover:border-[var(--accent-primary)] flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--text-primary)] cursor-pointer touch-manipulation transition-[color,background-color,border-color,box-shadow,translate] shadow-[0_3px_0_0_var(--border-3d-edge)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    <BookOpen className="w-4 h-4 shrink-0 text-[var(--accent-text)]" />
                    <span>
                      Wzory<span className="hidden sm:inline"> E8</span>
                    </span>
                  </button>
                )}

                {/* 3. AI Hints Button (-33% XP per level) */}
                <button
                  type="button"
                  onClick={() => {
                    playSound('tap');
                    setHintsSheetOpen(true);
                  }}
                  className="min-h-[44px] max-w-full px-2.5 sm:px-3 rounded-xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] hover:border-[var(--info)] flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--info)] cursor-pointer touch-manipulation transition-[color,background-color,border-color,box-shadow,translate] shadow-[0_3px_0_0_var(--border-3d-edge)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                >
                  <Lightbulb className="w-4 h-4 shrink-0" />
                  <span>Podpowiedzi ({hintsUsed}/3)</span>
                </button>
              </div>
            </div>

            {/* Horizontal Slide Between Questions (Choreography #6: AnimatePresence mode="wait") */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentTask.id}
                initial={prefersReduced ? false : { opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -28 }}
                transition={{ duration: 0.18 }}
                className="study-panel p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 shadow-[0_3px_0_0_var(--border-3d-edge)] sm:shadow-none"
              >
                {/* Topic Kicker & Question Prompt */}
                <div>
                  {currentTask.passage && currentTask.specializedMode !== 'text_evidence' && (
                    <div className="mb-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4 shadow-[0_3px_0_0_var(--border-3d-edge)]">
                      <div className="text-xs font-extrabold uppercase tracking-wide font-display text-[var(--text-secondary)]">
                        {currentTask.passage.title}
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--text-primary)]">
                        {currentTask.passage.text}
                      </p>
                      {currentTask.passage.source && (
                        <div className="mt-2 text-xs text-[var(--text-secondary)]">
                          Źródło: {currentTask.passage.source}
                        </div>
                      )}
                    </div>
                  )}
                  {currentTask.audioUrl && (
                    <AudioPromptPlayer
                      src={currentTask.audioUrl}
                      title="Nagranie • Listening"
                      transcript={currentTask.audioTranscript}
                    />
                  )}
                  <div className="text-base sm:text-lg font-bold text-[var(--text-primary)] leading-relaxed">
                    <MathText text={currentTask.prompt} />
                  </div>
                  <TaskVisualBox visual={currentTask.visual} />
                </div>

                {/* Specialized Modes (wave 23b / 26b): step_order / dialogue_reply / text_evidence / glossary */}
                {currentTask.specializedMode === 'step_order' &&
                  currentTask.explanationSteps &&
                  currentTask.explanationSteps.length > 0 && (
                    <StepOrderPreview
                      key={currentTask.id}
                      steps={currentTask.explanationSteps}
                      onStepTap={() => playSound('tap')}
                    />
                  )}
                {currentTask.specializedMode === 'dialogue_reply' &&
                  currentTask.dialogueContext &&
                  currentTask.dialogueContext.length > 0 && (
                    <DialogueThread lines={currentTask.dialogueContext} />
                  )}
                {currentTask.specializedMode === 'text_evidence' &&
                  currentTask.passage &&
                  currentTask.options && (
                    <TextEvidenceExcerpt
                      passage={currentTask.passage}
                      options={currentTask.options}
                      selectedOptionId={selectedOption}
                      disabled={Boolean(revealPhase) || Boolean(checkedFeedback)}
                      onSelect={(optionId) => {
                        playSound('tap');
                        setSelectedOption(optionId === selectedOption ? '' : optionId);
                      }}
                    />
                  )}
                {currentTask.glossary && currentTask.glossary.length > 0 && (
                  <GlossaryChips glossary={currentTask.glossary} />
                )}

                {/* Task Type 1: ABCD or True/False */}
                {(currentTask.type === 'abcd' ||
                  currentTask.type === 'true_false') &&
                  currentTask.options && (
                    <div className="space-y-2.5">
                      {currentTask.options.map((opt) => {
                        const isSelected = selectedOption === opt.id;
                        const checkedState = revealPhase
                          ? isSelected && revealPhase.outcome === 'correct'
                            ? 'correct'
                            : isSelected && revealPhase.outcome === 'wrong'
                            ? 'wrong'
                            : !isSelected &&
                              revealPhase.outcome === 'wrong' &&
                              opt.id === currentTask.correctAnswer
                            ? 'missed_correct'
                            : 'idle'
                          : 'idle';

                        return (
                          <AnswerOptionCard
                            key={opt.id}
                            option={opt}
                            selected={isSelected}
                            checkedState={checkedState}
                            disabled={Boolean(revealPhase) || Boolean(checkedFeedback)}
                            onSelect={(id) => {
                              playSound('tap');
                              setSelectedOption(id);
                            }}
                          />
                        );
                      })}
                    </div>
                  )}

                {/* Task Type 1b: Composite Closed (True/False Multi, Dual Choice, Choice With Reason) */}
                {(currentTask.type === 'true_false_multi' ||
                  currentTask.type === 'dual_choice' ||
                  currentTask.type === 'choice_with_reason') && (
                  <CompositeTaskInput
                    task={currentTask}
                    value={selectedOption}
                    onChange={setSelectedOption}
                    disabled={Boolean(revealPhase) || Boolean(checkedFeedback)}
                    onTapSound={() => playSound('tap')}
                  />
                )}

                {/* Task Type 2: Numeric Input with SmartMathKeyboard */}
                {currentTask.type === 'numeric' && (
                  <SmartMathKeyboard
                    value={numericAnswer}
                    onChange={setNumericAnswer}
                    disabled={Boolean(checkedFeedback) || Boolean(revealPhase)}
                    onSubmit={handleCheckClosedOrNumeric}
                    variant={currentTask.subjectId === 'math' ? 'math' : 'plain'}
                  />
                )}

                {/* Task Type 3: Open Task with AI Tutor */}
                {currentTask.type === 'open' && (
                  <OpenTaskAiBox
                    work={openWork}
                    onWorkChange={changeOpenWork}
                    value={openAnswer}
                    onChange={setOpenAnswer}
                    isEvaluating={isAiEvaluating}
                    evaluation={null}
                    disabled={Boolean(checkedFeedback) || comparing}
                    onEvaluate={handleEvaluateOpenTask}
                    onCompare={() => setComparing(true)}
                    preferCompare={!hasNumericExpectedResult(currentTask.rubric?.expectedResult ?? currentTask.correctAnswer)}
                    subjectId={currentTask.subjectId}
                    loadout={state.loadout}
                  />
                )}

                {currentTask.type === 'open' && remoteFlags && !remoteFlags.aiTutorEnabled && (
                  <p role="note" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                    Tryb AI jest chwilowo wstrzymany: sprawdzanie lokalne
                  </p>
                )}
                {currentTask.type === 'open' && remoteFlags && !remoteFlags.aiPhotoEvalEnabled && openWork.mode === 'photo' && (
                  <p role="note" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                    Sprawdzanie zdjęcia przez AI jest chwilowo wyłączone. Ocenimy Twój wynik lokalnie, bez wysyłania zdjęcia.
                  </p>
                )}

              </motion.div>
            </AnimatePresence>

            {/* Primary Check Button for Closed & Numeric Tasks */}
            {!checkedFeedback && currentTask.type !== 'open' && (
              <div className="sticky bottom-0 z-20 -mx-3 px-3 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] touch-manipulation bg-[color-mix(in_srgb,var(--bg-surface)_95%,transparent)] backdrop-blur-md border-t border-[var(--border-subtle)] shadow-[0_-4px_16px_-8px_rgba(0,0,0,0.35)] sm:static sm:mx-0 sm:px-0 sm:pt-1 sm:pb-0 sm:bg-transparent sm:backdrop-blur-none sm:border-t-0 sm:shadow-none">
                <TactileButton
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={
                    Boolean(revealPhase) ||
                    (currentTask.type === 'numeric'
                      ? !numericAnswer.trim()
                      : !isCompositeAnswerComplete(currentTask, selectedOption))
                  }
                  onClick={handleCheckClosedOrNumeric}
                >
                  Sprawdź odpowiedź
                </TactileButton>
              </div>
            )}

            {comparing && !checkedFeedback && (
              <section className="study-panel space-y-3 p-4 pb-[max(12px,env(safe-area-inset-bottom))] sm:pb-4 shadow-[0_3px_0_0_var(--border-3d-edge)] sm:shadow-none touch-manipulation" aria-labelledby="self-review-heading">
                <h3 id="self-review-heading" className="font-extrabold">Porównaj swoje rozwiązanie z kluczem CKE</h3>
                {currentTask.explanationSteps && currentTask.explanationSteps.length > 0 && (
                  <ol className="list-decimal pl-5 space-y-1.5 text-sm text-[var(--text-primary)]">
                    {currentTask.explanationSteps.map((step, i) => (
                      <li key={i}><MathText text={step} /></li>
                    ))}
                  </ol>
                )}
                <p className="text-sm font-semibold text-[var(--text-secondary)]"><MathText text={currentTask.explanation} /></p>
                <div className="flex flex-wrap gap-2">
                  <TactileButton variant="secondary" onClick={() => finishSelfReview(true)}>Chcę powtórzyć</TactileButton>
                  <TactileButton onClick={() => finishSelfReview(false)}>Rozumiem rozwiązanie</TactileButton>
                </div>
              </section>
            )}

          </>
        )}
      </div>

      {/* 3-Level Socratic AI Hints Bottom Sheet (-33% XP per level) */}
      <BottomSheet
        open={hintsSheetOpen}
        onClose={() => setHintsSheetOpen(false)}
        title="Podpowiedzi"
        subtitle="Każda podpowiedź obniża nagrodę XP za to zadanie o 33%. Minimum to 1 XP."
      >
        <div className="space-y-3">
          {currentTask.hints.map((hintText, idx) => {
            const level = idx + 1;
            const isUnlocked = hintsUsed >= level;
            const isNextToUnlock = hintsUsed === idx;

            return (
              <div
                key={level}
                className={`p-4 rounded-2xl border-2 ${
                  isUnlocked
                    ? 'bg-[var(--bg-elevated)] border-[var(--info)]'
                    : 'bg-[var(--bg-canvas)]/60 border-[var(--border-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-extrabold font-display text-[var(--info)]">
                    Poziom {level} z 3{' '}
                    {level === 1
                      ? '(Pojęcie • -33% XP)'
                      : level === 2
                      ? '(Pierwszy krok • -66% XP)'
                      : '(Szkielet obliczeń • min. 1 XP)'}
                  </span>
                  {isUnlocked && (
                    <span className="text-[11px] font-bold text-[var(--success)] inline-flex items-center gap-1">
                      Odkryta <Check className="w-3 h-3" aria-hidden="true" />
                    </span>
                  )}
                </div>

                {isUnlocked ? (
                  <p className="text-sm font-medium text-[var(--text-primary)] leading-relaxed">
                    <MathText text={hintText} />
                  </p>
                ) : (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-[var(--text-secondary)]">
                      Podpowiedź ukryta, nie zdradza gotowego wyniku.
                    </span>
                    {isNextToUnlock && !checkedFeedback && (
                      <TactileButton
                        variant="info"
                        size="sm"
                        onClick={() => {
                          playSound('tap');
                          setHintsUsed(level);
                        }}
                      >
                        Odkryj poziom {level}
                      </TactileButton>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {currentTask.type === 'open' && (
            <div className="p-4 rounded-2xl border-2 border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/8 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold font-display text-[var(--accent-text)]">
                  Lumi Tutor AI · Wskazówka do zadania otwartego
                </span>
                <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                  Koszt: 1 zapytanie AI (Faza 2)
                </span>
              </div>

              {aiHintLoading ? (
                <div className="flex items-center gap-3 py-1">
                  <LumiMascot mood="thinking" loadout={state.loadout} size="xs" tutorScholarCap />
                  <div className="text-xs text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)] block">
                      Lumi Tutor analizuje zadanie…
                    </strong>
                    Przygotowuję wskazówkę bez zdradzania gotowego wyniku (~5 s).
                  </div>
                </div>
              ) : aiHintText ? (
                <p className="text-sm font-medium text-[var(--text-primary)] leading-relaxed">
                  <MathText text={aiHintText} />
                </p>
              ) : (
                <TactileButton
                  variant="primary"
                  size="sm"
                  fullWidth
                  onClick={() => {
                    playSound('tap');
                    setAiHintLoading(true);
                    const delay = prefersReduced ? 350 : AI_ANALYSIS_UI_DURATION_MS;
                    window.setTimeout(() => {
                      setAiHintLoading(false);
                      setAiHintText(
                        `Zacznij od wypisania danych z treści zadania i zapisz równanie krok po kroku. W tym zadaniu kluczowe jest: ${currentTask.hints[1]}`
                      );
                    }, delay);
                  }}
                >
                  Zapytaj AI Tutora o wskazówkę (0 zł w prototypie)
                </TactileButton>
              )}
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Exit Session Confirmation Modal (Section 6.5 Step C.2) */}
      <BottomSheet
        open={exitConfirmOpen}
        onClose={() => setExitConfirmOpen(false)}
        title="Przerwać sesję?"
        subtitle="Postęp zostanie zapisany, ale lekcja nie zostanie jeszcze ukończona"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Wrócisz do bieżącego zadania po wznowieniu. Nagrody za lekcję otrzymasz po jej ukończeniu.
          </p>
          <div className="flex gap-3">
            <TactileButton
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setExitConfirmOpen(false)}
            >
              Zostań w zadaniach
            </TactileButton>
            <TactileButton
              variant="danger"
              size="md"
              fullWidth
              onClick={() => {
                setExitConfirmOpen(false);
                abortActiveSession();
              }}
            >
              Przerwij i zapisz
            </TactileButton>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}

type GlossaryEntries = NonNullable<TaskDefinition['glossary']>;
type DialogueLines = NonNullable<TaskDefinition['dialogueContext']>;

/** Słówka z kontekstu (Tap-to-Translate): tapnięcie chipa pokazuje tłumaczenie PL. */
function GlossaryChips({ glossary }: { glossary: GlossaryEntries }) {
  const [openTerms, setOpenTerms] = useState<ReadonlySet<string>>(() => new Set());

  const toggleTerm = (term: string) => {
    setOpenTerms((prev) => {
      const next = new Set(prev);
      if (next.has(term)) next.delete(term);
      else next.add(term);
      return next;
    });
  };

  return (
    <section
      className="rounded-2xl border-2 border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/6 p-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)]"
      aria-label="Słówka z kontekstu"
    >
      <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide font-display text-[var(--accent-text)]">
        <Languages className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Słówka z kontekstu</span>
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-2" role="list">
        {glossary.map((entry) => {
          const isOpen = openTerms.has(entry.term);
          return (
            <li key={entry.term} className="max-w-full min-w-0">
              <button
                type="button"
                aria-pressed={isOpen}
                onClick={() => toggleTerm(entry.term)}
                className={`min-h-[44px] max-w-full rounded-xl border-2 px-3 py-1.5 text-left text-sm font-bold leading-snug break-words [overflow-wrap:anywhere] transition-all cursor-pointer touch-manipulation active:translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                  isOpen
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-text)] shadow-[0_3px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]'
                }`}
              >
                <span>{entry.term}</span>
                {isOpen && (
                  <span className="ml-1.5 font-semibold text-[var(--text-secondary)]">
                    · {entry.pl}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Rozmowa w dymkach czatu nad odpowiedziami (tryb `dialogue_reply`). */
function DialogueThread({ lines }: { lines: DialogueLines }) {
  return (
    <section
      className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)]"
      aria-label="Rozmowa"
    >
      <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide font-display text-[var(--text-secondary)]">
        <MessagesSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Czat</span>
      </div>
      <ul className="mt-2.5 space-y-2.5" role="list">
        {lines.map((lineItem, index) => {
          const fromYou = index % 2 === 1;
          return (
            <li key={index} className={`flex min-w-0 ${fromYou ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[90%] sm:max-w-[85%] min-w-0 rounded-2xl border-2 px-3.5 py-2 ${
                  fromYou
                    ? 'rounded-br-sm border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/14 shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                    : 'rounded-bl-sm border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-[0_3px_0_0_var(--border-3d-edge)]'
                }`}
              >
                <div className="text-[11px] font-extrabold font-display text-[var(--text-secondary)]">
                  {lineItem.speaker}
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-primary)] [overflow-wrap:anywhere]">
                  {lineItem.line}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Interaktywna karta kroków rozumowania z odhaczaniem Krok 1 -> 2 -> 3 (matematyka, `step_order`). */
function StepOrderPreview({
  steps,
  onStepTap,
}: {
  steps: string[];
  onStepTap?: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [checkedSteps, setCheckedSteps] = useState<ReadonlySet<number>>(() => new Set());
  const stepButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const safeActiveIndex = Math.min(activeIndex, Math.max(0, steps.length - 1));
  const activeStep = steps[safeActiveIndex] ?? '';
  const isActiveChecked = checkedSteps.has(safeActiveIndex);
  const completedCount = checkedSteps.size;
  const allStepsChecked = steps.length > 0 && completedCount === steps.length;

  const focusStep = (index: number) => {
    onStepTap?.();
    setActiveIndex(index);
  };

  const toggleStepChecked = (index: number) => {
    onStepTap?.();
    const wasChecked = checkedSteps.has(index);
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
    if (!wasChecked && index < steps.length - 1) {
      setActiveIndex(index + 1);
    }
  };

  const handleStepKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let targetIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      targetIndex = (index + 1) % steps.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      targetIndex = (index - 1 + steps.length) % steps.length;
    }
    if (targetIndex === null) return;
    event.preventDefault();
    focusStep(targetIndex);
    stepButtonRefs.current[targetIndex]?.focus();
  };

  return (
    <section
      className="rounded-2xl border-2 border-[var(--info)]/40 bg-[var(--info)]/8 p-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)] space-y-3"
      aria-label="Kolejność kroków"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide font-display text-[var(--info-text)]">
          <ListOrdered className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="rounded-full border border-[var(--info)]/40 bg-[var(--info)]/15 px-2.5 py-0.5">
            Kolejność działań
          </span>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-extrabold font-display tabular-nums text-[var(--text-secondary)]">
          {allStepsChecked ? (
            <span className="text-[var(--success-text)]">
              Gotowe ({completedCount}/{steps.length})
            </span>
          ) : (
            <span>
              Kroki: {completedCount}/{steps.length}
            </span>
          )}
        </span>
      </div>

      <p className="text-xs font-semibold text-[var(--text-secondary)]">
        Tapnij krok, aby prześledzić rozumowanie i odhaczyć kolejność.
      </p>

      <ol
        className="flex flex-wrap items-center gap-1.5"
        role="list"
        aria-label="Lista kroków Krok 1 do Krok 3"
      >
        {steps.map((_, index) => {
          const isFocused = safeActiveIndex === index;
          const isChecked = checkedSteps.has(index);
          return (
            <li key={index} className="flex items-center gap-1.5 min-w-0">
              <button
                ref={(el) => {
                  stepButtonRefs.current[index] = el;
                }}
                type="button"
                aria-current={isFocused ? 'step' : undefined}
                aria-pressed={isFocused}
                onClick={() => focusStep(index)}
                onKeyDown={(e) => handleStepKeyDown(e, index)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-xs font-extrabold font-display transition-all cursor-pointer select-none touch-manipulation active:translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                  isFocused
                    ? 'border-[var(--info)] bg-[var(--bg-surface)] text-[var(--info-text)] shadow-[0_3px_0_0_var(--info-edge)] active:shadow-[0_1px_0_0_var(--info-edge)]'
                    : isChecked
                    ? 'border-[var(--success)] bg-[var(--success)]/14 text-[var(--success-text)] shadow-[0_3px_0_0_var(--success-edge)] active:shadow-[0_1px_0_0_var(--success-edge)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--info)]/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                    isChecked
                      ? 'bg-[var(--success)] text-[var(--on-success)]'
                      : isFocused
                      ? 'bg-[var(--info)] text-[var(--on-info)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isChecked ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : index + 1}
                </span>
                <span className="whitespace-nowrap">Krok {index + 1}</span>
              </button>
              {index < steps.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>

      <div
        className={`rounded-xl border-2 bg-[var(--bg-surface)] p-3 space-y-2.5 transition-colors ${
          isActiveChecked
            ? 'border-[var(--success)]/60 shadow-[0_3px_0_0_var(--success-edge)]'
            : 'border-[var(--info)]/45 shadow-[0_3px_0_0_var(--border-3d-edge)]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold font-display text-[var(--info-text)]">
            Krok {safeActiveIndex + 1} z {steps.length}
          </span>
          {isActiveChecked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success)]/15 px-2 py-0.5 text-[11px] font-extrabold text-[var(--success-text)]">
              <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
              Odhaczono
            </span>
          )}
        </div>
        <p className="text-sm font-bold leading-relaxed text-[var(--text-primary)] [overflow-wrap:anywhere]">
          <MathText text={activeStep} />
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            aria-pressed={isActiveChecked}
            onClick={() => toggleStepChecked(safeActiveIndex)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold font-display transition-all cursor-pointer touch-manipulation active:translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
              isActiveChecked
                ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
                : 'border-[var(--info-edge)] bg-[var(--info)] text-[var(--on-info)] shadow-[0_3px_0_0_var(--info-edge)] active:shadow-[0_1px_0_0_var(--info-edge)]'
            }`}
          >
            <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={3} aria-hidden="true" />
            <span>
              {isActiveChecked
                ? `Cofnij Krok ${safeActiveIndex + 1}`
                : safeActiveIndex < steps.length - 1
                ? `Odhacz i dalej (Krok ${safeActiveIndex + 2})`
                : `Odhacz Krok ${safeActiveIndex + 1}`}
            </span>
          </button>

          {allStepsChecked && (
            <span className="text-xs font-extrabold text-[var(--success-text)]">
              Kolejność gotowa. Wybierz odpowiedź poniżej
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

function splitIntoSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/** Klikalne zdania fragmentu (tryb `text_evidence`) — wybór zdania zaznacza pasującą opcję. */
function TextEvidenceExcerpt({
  passage,
  options,
  selectedOptionId,
  disabled,
  onSelect,
}: {
  passage: TaskPassage;
  options: TaskOption[];
  selectedOptionId: string;
  disabled: boolean;
  onSelect: (optionId: string) => void;
}) {
  const sentences = splitIntoSentences(passage.text);

  return (
    <section
      className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4 shadow-[0_4px_0_0_var(--border-3d-edge)]"
      aria-label={passage.title}
    >
      <div className="text-xs font-extrabold uppercase tracking-wide font-display text-[var(--text-secondary)]">
        {passage.title}
      </div>
      <p className="mt-1.5 text-xs font-semibold text-[var(--accent-text)]">
        Tapnij zdanie-dowód, zaznaczysz je jako swoją odpowiedź.
      </p>
      <ul className="mt-2.5 space-y-2.5" role="list">
        {sentences.map((sentence, index) => {
          const option = index < options.length ? options[index] : undefined;
          const isSelected = option !== undefined && selectedOptionId === option.id;
          const content = (
            <>
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-extrabold font-display ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--on-accent)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {String.fromCharCode(65 + index)}
              </span>
              <span className="min-w-0 flex-1 text-sm leading-relaxed text-[var(--text-primary)] [overflow-wrap:anywhere]">
                {sentence}
              </span>
            </>
          );
          if (!option || disabled) {
            return (
              <li
                key={index}
                className="flex min-w-0 items-start gap-2.5 rounded-xl border-2 border-[var(--border-subtle)]/60 bg-[var(--bg-elevated)]/40 px-2.5 py-2"
              >
                {content}
              </li>
            );
          }
          return (
            <li key={index} className="min-w-0">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(option.id)}
                className={`flex min-h-[44px] w-full min-w-0 items-start gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition-all cursor-pointer touch-manipulation active:translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 shadow-[0_3px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                    : 'border-[var(--border-subtle)]/70 bg-[var(--bg-elevated)]/45 shadow-[0_2px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {content}
              </button>
            </li>
          );
        })}
      </ul>
      {passage.source && (
        <div className="mt-2.5 text-xs text-[var(--text-secondary)]">Źródło: {passage.source}</div>
      )}
    </section>
  );
}
