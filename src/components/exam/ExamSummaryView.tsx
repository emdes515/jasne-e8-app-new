'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Trophy,
  Coins,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ArrowRight,
  Target,
  Wrench,
  Award,
  Bot,
  Loader2,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  ExamAttemptRecord,
  SubjectId,
  TaskDefinition,
  TaskEvalOutcome,
} from '../../types/domain';
import type { OpenTaskEvaluation } from '../../services/ai/aiTutorClient';
import {
  openTaskGradingQueue,
  useOpenTaskGradingVersion,
  type OpenTaskGradingStatus,
} from '../../services/exam/openTaskGradingQueue';
import {
  STAGGER_CONTAINER_VARIANTS,
  STAGGER_ITEM_VARIANTS,
} from '../../lib/motionPresets';
import { triggerHaptic } from '../../lib/haptics';
import { LumiMascot } from '../mascot/LumiMascot';
import { CountUpNumber } from '../ui/CountUpNumber';
import { MathText } from '../ui/MathText';
import { StatTile } from '../ui/StatTile';
import { TactileButton } from '../ui/TactileButton';
import { OpenWorkPad } from '../lesson/OpenWorkPad';
import { OpenWorkPhoto } from '../lesson/OpenWorkPhoto';
import type { OpenWorkDraft } from '../../lib/openWork';

const raisedTile = 'min-w-0 max-sm:px-1 rounded-2xl shadow-[0_3px_0_0_var(--border-3d-edge)]';
const summaryAction = 'min-w-0 min-h-[44px] touch-manipulation motion-safe:transition-[box-shadow,border-color,background-color,color] duration-150';
const secondaryAction = `${summaryAction} shadow-[0_3px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]`;

/** Kolor akcentu biletu wyniku (Nocturne Dark / Solar Light). */
const TICKET_TONE_CLASSES = {
  info: '[--ticket:var(--info)] [--ticket-edge:var(--info-edge)] [--ticket-text:var(--info-text)]',
  success: '[--ticket:var(--success)] [--ticket-edge:var(--success-edge)] [--ticket-text:var(--success-text)]',
  accent: '[--ticket:var(--accent-primary)] [--ticket-edge:var(--accent-primary-edge)] [--ticket-text:var(--accent-text)]',
} as const;

export interface ExamTaskEvaluationDetail {
  task: TaskDefinition;
  userAnswer: string;
  outcome: TaskEvalOutcome;
  pointsEarned: number;
  pointsMax: number;
  xpEarned: number;
  aiEvaluation?: OpenTaskEvaluation;
  gradingStatus?: OpenTaskGradingStatus;
  work?: OpenWorkDraft;
}

function formatSubjectGenitive(subjectId: SubjectId): string {
  if (subjectId === 'polish') return 'języka polskiego';
  if (subjectId === 'english') return 'języka angielskiego';
  return 'matematyki';
}

function formatAttemptHeading(record: ExamAttemptRecord): string {
  const subject = formatSubjectGenitive(record.subjectId);
  if (record.mode === 'cke_sheet') return `Arkusz CKE z ${subject}`;
  if (record.mode === 'task_bank_single' || record.mode === 'single_task') {
    return `Zadanie z ${subject}`;
  }
  return `Mini-arkusz z ${subject}`;
}

function formatOpenPendingLabel(count: number): string {
  if (count === 1) return '1 zadanie otwarte';
  if (count >= 2 && count <= 4) return `${count} zadania otwarte`;
  return `${count} zadań otwartych`;
}

function getEvaluationBadgeLabel(evaluation: OpenTaskEvaluation): string {
  return evaluation.isSimulatedPhase1 === false ? 'Ocena AI Tutora' : 'Ocena wstępna';
}

interface ExamSummaryViewProps {
  record: ExamAttemptRecord;
  details: ExamTaskEvaluationDetail[];
  onBackToLobby: () => void;
  onRetryExam: () => void;
}

function splitPairSelection(task: TaskDefinition, value?: string): [string, string] {
  if (!value) return ['', ''];
  if (value.includes(':')) {
    const [a = '', b = ''] = value.split(':');
    return [a.trim(), b.trim()];
  }
  const sortedOpts = [...(task.options ?? [])].sort((a, b) => b.id.length - a.id.length);
  const opt = sortedOpts.find((o) => value.startsWith(o.id))?.id ?? '';
  const rest = opt ? value.slice(opt.length) : '';
  const reason = task.reasons?.find((r) => r.id === rest)?.id ?? '';
  return [opt, reason];
}

function formatOptionLabel(options: TaskDefinition['options'], id: string): string {
  if (!id) return '';
  const found = options?.find((o) => o.id === id);
  return found ? `${found.id}. ${found.label}` : id;
}

function CompositeExamAnswerComparison({
  task,
  userAnswer,
}: {
  task: TaskDefinition;
  userAnswer: string;
}) {
  if (task.type === 'true_false_multi' && task.statements && task.statements.length > 0) {
    return (
      <div className="space-y-2">
        {task.statements.map((stmt, idx) => {
          const rawUser = userAnswer?.[idx];
          const picked = rawUser && rawUser !== '_' ? rawUser : '';
          const correct = task.correctAnswer?.[idx] ?? '';
          const isMatch = Boolean(picked && correct && picked === correct);

          return (
            <div
              key={stmt.id}
              className={`p-3 rounded-xl border space-y-1.5 ${
                isMatch
                  ? 'bg-[var(--success)]/8 border-[var(--success)]/40'
                  : 'bg-[var(--danger)]/8 border-[var(--danger)]/40'
              }`}
            >
              <div className="flex items-start gap-2 text-xs sm:text-sm text-[var(--text-primary)]">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-extrabold font-display text-[var(--accent-text)] tabular-nums">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1 break-words leading-snug">
                  <MathText text={stmt.text} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 pl-7 text-xs font-extrabold font-display">
                <span className={isMatch ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                  Twoja: {picked || 'Brak (pominięto)'}
                </span>
                {!isMatch && (
                  <span className="text-[var(--success)]">
                    Poprawna: {correct || 'brak'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (task.type === 'dual_choice' || task.type === 'choice_with_reason') {
    const [userFirst, userSecond] = splitPairSelection(task, userAnswer);
    const [correctFirst, correctSecond] = splitPairSelection(task, task.correctAnswer);

    const parts = [
      {
        title: task.type === 'choice_with_reason' ? 'Część 1: odpowiedź' : 'Część 1: pierwsza luka',
        userLabel: formatOptionLabel(task.options, userFirst),
        correctLabel: formatOptionLabel(task.options, correctFirst),
        isMatch: Boolean(userFirst && correctFirst && userFirst === correctFirst),
      },
      {
        title: task.type === 'choice_with_reason' ? 'Część 2: uzasadnienie' : 'Część 2: druga luka',
        userLabel: formatOptionLabel(task.reasons, userSecond),
        correctLabel: formatOptionLabel(task.reasons, correctSecond),
        isMatch: Boolean(userSecond && correctSecond && userSecond === correctSecond),
      },
    ];

    return (
      <div className="space-y-2">
        {parts.map((part) => (
          <div
            key={part.title}
            className={`p-3 rounded-xl border space-y-1.5 ${
              part.isMatch
                ? 'bg-[var(--success)]/8 border-[var(--success)]/40'
                : 'bg-[var(--danger)]/8 border-[var(--danger)]/40'
            }`}
          >
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
              {part.title}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
              <div>
                <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                  Twoja odpowiedź:
                </div>
                <div
                  className={`font-extrabold font-display mt-0.5 [overflow-wrap:anywhere] ${
                    part.isMatch ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {part.userLabel ? (
                    <MathText text={part.userLabel} />
                  ) : (
                    <span>Brak odpowiedzi (pominięto)</span>
                  )}
                </div>
              </div>
              {!part.isMatch && (
                <div>
                  <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                    Poprawna odpowiedź:
                  </div>
                  <div className="font-extrabold font-display text-[var(--success)] mt-0.5 [overflow-wrap:anywhere]">
                    <MathText text={part.correctLabel} />
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return null;
}

export function ExamSummaryView({
  record,
  details,
  onBackToLobby,
  onRetryExam,
}: ExamSummaryViewProps) {
  const { state, setActiveTab, playSound, startPracticeSession } = useAppState();
  useOpenTaskGradingVersion();
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});

  const queueSnapshot = openTaskGradingQueue.getAttemptSnapshot(record.id);

  const liveDetails = details.map((item): ExamTaskEvaluationDetail => {
    const taskState = queueSnapshot?.tasks[item.task.id];
    if (!taskState) return item;
    if (taskState.status === 'completed' && taskState.result) {
      return {
        ...item,
        outcome: taskState.result.outcome,
        pointsEarned: taskState.result.pointsEarned,
        xpEarned: taskState.result.xpEarned,
        aiEvaluation: taskState.result.evaluation,
        gradingStatus: 'completed',
      };
    }
    return {
      ...item,
      gradingStatus: 'pending',
    };
  });

  const pendingOpenCount = liveDetails.filter(
    (item) => item.gradingStatus === 'pending'
  ).length;
  const openEvaluatedDetails = liveDetails.filter(
    (item) => item.task.type === 'open' && item.aiEvaluation && item.gradingStatus !== 'pending'
  );
  const hasRealAiEvaluation = openEvaluatedDetails.some(
    (item) => item.aiEvaluation?.isSimulatedPhase1 === false
  );
  const hasFallbackOpenEvaluation = openEvaluatedDetails.some(
    (item) => item.aiEvaluation?.isSimulatedPhase1 !== false
  );

  const mistakesAddedCount = liveDetails.filter(
    (d) => d.outcome === 'wrong' && d.gradingStatus !== 'pending'
  ).length;

  const wrongDetails = liveDetails.filter(
    (d) => d.outcome === 'wrong' && d.gradingStatus !== 'pending'
  );
  const wrongTaskIds = wrongDetails.map((d) => d.task.id);
  const wrongByTopic = new Map<string, string[]>();
  for (const d of wrongDetails) {
    const ids = wrongByTopic.get(d.task.topicTag) ?? [];
    ids.push(d.task.id);
    wrongByTopic.set(d.task.topicTag, ids);
  }
  let weakestTopic: string | null = null;
  let weakestTopicIds: string[] = [];
  for (const [topic, ids] of wrongByTopic) {
    if (ids.length > weakestTopicIds.length) {
      weakestTopic = topic;
      weakestTopicIds = ids;
    }
  }
  const showWeakestTopic = wrongByTopic.size > 1 && weakestTopic !== null;

  const startMistakePractice = (taskIds: string[]) => {
    triggerHaptic('tap');
    startPracticeSession(
      'bank',
      record.subjectId,
      taskIds
    );
  };

  const handleBackToLobby = () => {
    triggerHaptic('tap');
    onBackToLobby();
  };

  const handleRetryExam = () => {
    triggerHaptic('tap');
    onRetryExam();
  };

  const handleOpenVault = () => {
    triggerHaptic('tap');
    setActiveTab('vault');
  };

  const toggleExpand = (taskId: string) => {
    triggerHaptic('tap');
    playSound('tap');
    setExpandedTaskIds((prev) => ({
      ...prev,
      [taskId]: !prev[taskId],
    }));
  };

  const ticketTone =
    pendingOpenCount > 0
      ? TICKET_TONE_CLASSES.info
      : record.scorePercent >= 80
        ? TICKET_TONE_CLASSES.success
        : TICKET_TONE_CLASSES.accent;

  let summarySubtitle =
    'Rozwiń zadania poniżej, aby przeanalizować rozwiązania i zapamiętać kluczowe kroki.';
  if (pendingOpenCount > 0) {
    summarySubtitle =
      'Część zamknięta została oceniona od razu. Punkty z zadań otwartych doliczą się automatycznie.';
  } else if (hasRealAiEvaluation) {
    summarySubtitle =
      'Zadania otwarte zostały sprawdzone przez AI Tutora. Rozwiń zadania poniżej, aby przeczytać wskazówki.';
  } else if (hasFallbackOpenEvaluation) {
    summarySubtitle =
      'Zadania otwarte otrzymały ocenę wstępną. Porównaj swój zapis z rozwiązaniem wzorcowym poniżej.';
  }

  return (
    <motion.div
      variants={STAGGER_CONTAINER_VARIANTS}
      initial={false}
      animate="visible"
      className="min-w-0 space-y-5 pb-8 [overflow-wrap:anywhere]"
    >
      {/* Bilet wyniku 3D: obrys 2 px, twarda dolna krawędź, miękki cień otoczenia i perforacja. */}
      <motion.section
        variants={STAGGER_ITEM_VARIANTS}
        aria-labelledby="exam-summary-score-heading"
        className={`relative min-w-0 overflow-hidden rounded-[26px] ${ticketTone} bg-[linear-gradient(180deg,color-mix(in_srgb,var(--ticket)_12%,var(--bg-surface))_0%,var(--bg-surface)_62%)] shadow-[inset_0_0_0_2px_var(--ticket),inset_0_4px_0_0_rgb(255_255_255/0.07),0_8px_0_0_var(--ticket-edge),0_24px_38px_-22px_color-mix(in_srgb,var(--ticket)_52%,transparent)] text-center`}
      >
        <div className="min-w-0 space-y-5 px-3.5 pt-5 pb-5 min-[390px]:px-5 sm:px-8 sm:pt-7 sm:pb-6">
          <div className="flex justify-center">
            <LumiMascot
              mood={
                pendingOpenCount > 0
                  ? 'thinking'
                  : record.scorePercent >= 80
                    ? 'celebrate'
                    : 'happy'
              }
              loadout={state.loadout}
              size="md"
            />
          </div>

          <div>
            <h1
              id="exam-summary-score-heading"
              className="text-2xl sm:text-3xl font-extrabold font-display tracking-[-0.025em] text-[var(--text-primary)] tabular-nums"
            >
              Wynik:{' '}
              <CountUpNumber
                value={record.scorePercent}
                durationMs={700}
                suffix="%"
              />
            </h1>
            <p className="text-xs font-extrabold font-display text-[var(--ticket-text)] mt-1">
              {formatAttemptHeading(record)}
            </p>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1.5 leading-relaxed max-w-prose mx-auto">
              {summarySubtitle}
            </p>
          </div>

          {pendingOpenCount > 0 && (
            <div
              role="status"
              className="p-3.5 rounded-2xl bg-[var(--info)]/10 border border-[var(--info)]/40 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-bold text-[var(--info-text)]"
            >
              <Loader2
                className="w-4 h-4 shrink-0 motion-safe:animate-spin"
                aria-hidden="true"
              />
              <span>
                Lumi sprawdza {formatOpenPendingLabel(pendingOpenCount)} w tle…
              </span>
            </div>
          )}

          {/* Reward Stats Row */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3 max-w-md mx-auto">
            <StatTile
              className={raisedTile}
              icon={<Trophy className="w-5 h-5" aria-hidden="true" />}
              value={
                <CountUpNumber
                  value={record.xpEarned}
                  durationMs={700}
                  prefix="+"
                  suffix=" XP"
                />
              }
              label="Zdobyte XP"
            />
            <StatTile
              className={raisedTile}
              icon={<Coins className="w-5 h-5" aria-hidden="true" />}
              value={
                <CountUpNumber
                  value={record.coinsEarned}
                  durationMs={700}
                  prefix="+"
                />
              }
              label="Monety"
            />
            <StatTile
              className={raisedTile}
              icon={<CheckCircle2 className="w-5 h-5 text-[var(--success)]" aria-hidden="true" />}
              value={`${record.pointsEarned}/${record.pointsMax}`}
              label="Punkty"
            />
          </div>

          {mistakesAddedCount > 0 ? (
            <div className="p-3.5 rounded-2xl bg-[var(--danger)]/12 border-2 border-[var(--danger)]/70 text-xs font-bold text-[var(--text-primary)]">
              Błędy ({mistakesAddedCount}) czekają w Banku Błędów.
            </div>
          ) : pendingOpenCount > 0 ? (
            <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] text-xs font-bold text-[var(--text-secondary)]">
              Błędy z zadań otwartych trafią do Banku Błędów dopiero po zakończeniu ich oceny.
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[var(--success)]/12 border-2 border-[var(--success)]/70 text-xs font-bold text-[var(--success-text)]">
              Bez błędów. Bank Błędów bez zmian.
            </div>
          )}
        </div>

        {/* Odcinek biletu: linia perforacji oddziela wynik od jednego głównego CTA. */}
        <div className="relative border-t-2 border-dashed border-[color-mix(in_srgb,var(--ticket)_45%,transparent)] px-3.5 pt-5 pb-6 min-[390px]:px-5 sm:px-8 sm:pt-6 sm:pb-7 space-y-3">
          <span
            aria-hidden="true"
            className="absolute -top-3 -left-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--ticket)]"
          />
          <span
            aria-hidden="true"
            className="absolute -top-3 -right-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--ticket)]"
          />

          {wrongTaskIds.length > 0 ? (
            <TactileButton
              variant="primary"
              size="lg"
              fullWidth
              className={summaryAction}
              onClick={() => startMistakePractice(wrongTaskIds)}
            >
              <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Popraw błędy ({wrongTaskIds.length})</span>
            </TactileButton>
          ) : (
            <TactileButton
              variant="primary"
              size="lg"
              fullWidth
              className={summaryAction}
              onClick={handleBackToLobby}
            >
              <span>Następny zestaw</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </TactileButton>
          )}

          {showWeakestTopic && (
            <TactileButton
              variant="secondary"
              size="md"
              fullWidth
              className={secondaryAction}
              onClick={() => startMistakePractice(weakestTopicIds)}
            >
              <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">
                Najsłabszy dział: {weakestTopic}
              </span>
            </TactileButton>
          )}

          <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-2.5 sm:gap-3">
            <TactileButton
              variant="secondary"
              size="md"
              fullWidth
              className={secondaryAction}
              onClick={handleRetryExam}
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Jeszcze raz</span>
            </TactileButton>
            {wrongTaskIds.length > 0 ? (
              <TactileButton
                variant="secondary"
                size="md"
                fullWidth
                className={secondaryAction}
                onClick={handleBackToLobby}
              >
                <span>Następny zestaw</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </TactileButton>
            ) : (
              <TactileButton
                variant="secondary"
                size="md"
                fullWidth
                className={secondaryAction}
                onClick={handleOpenVault}
              >
                <span>Bank Błędów</span>
              </TactileButton>
            )}
          </div>
        </div>
      </motion.section>

      {/* Detailed Task-by-Task Breakdown */}
      <motion.section
        variants={STAGGER_ITEM_VARIANTS}
        className="space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
            Rozwiązania
          </h2>
          {mistakesAddedCount > 0 && (
            <TactileButton
              variant="secondary"
              size="sm"
              onClick={handleOpenVault}
              className={secondaryAction}
            >
              Otwórz Bank Błędów
            </TactileButton>
          )}
        </div>

        {liveDetails.map((item, idx) => {
          const isOpen = Boolean(expandedTaskIds[item.task.id]);
          const isPending = item.gradingStatus === 'pending';

          return (
            <div
              key={item.task.id}
              className="study-panel min-w-0 shadow-[0_3px_0_var(--border-3d-edge)]"
            >
              <button
                type="button"
                onClick={() => toggleExpand(item.task.id)}
                aria-expanded={isOpen}
                className="w-full min-h-[44px] rounded-[inherit] p-3 sm:p-4 flex flex-col min-[390px]:flex-row min-[390px]:items-center justify-between gap-2 text-left touch-manipulation cursor-pointer hover:bg-[var(--bg-elevated)]/60 active:bg-[var(--bg-elevated)] motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {isPending ? (
                    <Loader2
                      className="w-5 h-5 text-[var(--info-text)] shrink-0 motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                  ) : item.outcome === 'correct' ? (
                    <CheckCircle2 className="w-5 h-5 text-[var(--success)] shrink-0" />
                  ) : item.outcome === 'partial' ? (
                    <AlertCircle className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-[var(--danger)] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Zadanie {idx + 1}: {item.task.topicTag}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2.5 min-[390px]:shrink-0 max-[390px]:pl-8">
                  {isPending ? (
                    <span className="px-2.5 py-1 rounded-xl shadow-[0_2px_0_var(--info-edge)] bg-[var(--info)]/12 border border-[var(--info)]/40 text-xs font-extrabold font-display text-[var(--info-text)]">
                      Sprawdzanie…
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-xl shadow-[0_2px_0_var(--border-3d-edge)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-extrabold font-display tabular-nums">
                      {item.pointsEarned}/{item.pointsMax} pkt
                    </span>
                  )}
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[var(--border-subtle)] space-y-3 text-xs sm:text-sm">
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                    <div className="font-bold text-[var(--text-secondary)] mb-1">
                      Treść zadania:
                    </div>
                    <div className="text-[var(--text-primary)]">
                      <MathText text={item.task.prompt} />
                    </div>
                  </div>

                  {item.task.type === 'true_false_multi' ||
                  item.task.type === 'dual_choice' ||
                  item.task.type === 'choice_with_reason' ? (
                    <CompositeExamAnswerComparison
                      task={item.task}
                      userAnswer={item.userAnswer}
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                        <div className="text-xs font-bold text-[var(--text-secondary)]">
                          Twoja odpowiedź:
                        </div>
                        <div className="font-extrabold font-display text-[var(--text-primary)] mt-0.5 [overflow-wrap:anywhere]">
                          {item.userAnswer.trim() ? (
                            <MathText text={item.userAnswer} />
                          ) : (
                            <span className="text-[var(--danger)]">
                              Brak odpowiedzi (pominięto)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                        <div className="text-xs font-bold text-[var(--text-secondary)]">
                          Poprawna odpowiedź
                        </div>
                        <div className="font-extrabold font-display text-[var(--success)] mt-0.5">
                          <MathText text={item.task.correctAnswer} />
                        </div>
                      </div>
                    </div>
                  )}

                  {item.work?.mode === 'draw' && <OpenWorkPad strokes={item.work.strokes} disabled onChange={() => {}} />}
                  {item.work?.mode === 'photo' && <OpenWorkPhoto photo={item.work.photo} disabled onChange={() => {}} />}

                  {isPending && (
                    <div
                      role="status"
                      className="p-3.5 rounded-xl bg-[var(--info)]/10 border border-[var(--info)]/40 flex items-start gap-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <Loader2
                        className="w-4 h-4 text-[var(--info-text)] shrink-0 mt-0.5 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                      <p className="leading-relaxed">
                        Lumi sprawdza Twoje zadanie otwarte w tle. Możesz przeglądać pozostałe zadania lub wrócić do ekranu Egzamin. Wynik zaktualizuje się automatycznie.
                      </p>
                    </div>
                  )}

                  {!isPending && item.aiEvaluation && (
                    <div className="p-3.5 rounded-xl bg-[var(--info)]/10 border border-[var(--info)]/50 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-extrabold font-display text-xs text-[var(--info-text)] tabular-nums">
                          {item.aiEvaluation.isSimulatedPhase1 === false ? (
                            <Award className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Bot className="w-4 h-4" aria-hidden="true" />
                          )}
                          <span>
                            {item.pointsEarned}/{item.pointsMax} pkt
                          </span>
                        </span>
                        <span className="text-[11px] font-extrabold text-[var(--info-text)]">
                          {getEvaluationBadgeLabel(item.aiEvaluation)}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                        {item.aiEvaluation.feedback}
                      </p>
                    </div>
                  )}

                  <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    <strong className="text-[var(--text-primary)]">
                      Rozwiązanie
                    </strong>{' '}
                    <MathText text={item.task.explanation} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </motion.section>
    </motion.div>
  );
}
