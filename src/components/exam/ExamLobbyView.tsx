'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  CloudOff,
  Coins,
  FileText,
  History,
  ListChecks,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { TactileButton } from '../ui/TactileButton';
import { useAppState } from '../../context/AppStateContext';
import { ExamLobbyOverview } from './ExamLobbyOverview';
import { contentRegistry, useSubjectContent } from '../../services/content/contentRegistry';
import {
  openTaskGradingQueue,
  useOpenTaskGradingVersion,
} from '../../services/exam/openTaskGradingQueue';
import type {
  ExamAttemptMode,
  ExamAttemptRecord,
  SubjectId,
  TaskDefinition,
} from '../../types/domain';
import type { RemoteCkeSheet } from '../../types/contentPacks';
import {
  STAGGER_CONTAINER_VARIANTS,
  STAGGER_ITEM_VARIANTS,
} from '../../lib/motionPresets';
import { LumiMascot } from '../mascot/LumiMascot';
import { SessionTransitionLoader } from '../ui/BulbLoadingScreen';
import { DeferredCancelContext, DeferredContent, retryableImport } from '../ui/DeferredContent';
import {
  ExamSummaryView,
  ExamTaskEvaluationDetail,
} from './ExamSummaryView';
import { RealCkeSheetsTab } from './RealCkeSheetsTab';
import {
  TopicMiniExamBuilder,
  type MiniExamStartConfig,
} from './TopicMiniExamBuilder';
import { TaskBankBrowserView } from './TaskBankBrowserView';
import { buildSubjectTaskPool } from './examFilters';
import { formatSheetPresentation } from '../../lib/sheetPresentation';

const ExamRunnerView = dynamic(
  () => retryableImport(() => import('./ExamRunnerView').then((module) => module.ExamRunnerView)),
  { loading: () => <DeferredContent label="Ładowanie egzaminu…" /> },
);

type ExamTab = 'cke' | 'mini' | 'bank';

interface ExamConfig {
  title: string;
  subtitle: string;
  tasks: TaskDefinition[];
  durationMinutes: number;
  mode: Extract<
    ExamAttemptMode,
    'cke_sheet' | 'topic_mini_exam' | 'task_bank_single' | 'mini_exam'
  >;
  sheetId?: string;
}

const EXAM_TABS: Array<{
  id: ExamTab;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}> = [
  { id: 'cke', label: 'Arkusze', icon: FileText },
  { id: 'mini', label: 'Mini-arkusz', icon: ListChecks },
  { id: 'bank', label: 'Baza zadań', icon: Search },
];

const HISTORY_VISIBLE_LIMIT = 5;

function subjectLabel(subjectId: SubjectId): string {
  if (subjectId === 'polish') return 'Język polski';
  if (subjectId === 'english') return 'Język angielski';
  return 'Matematyka';
}

const HISTORY_DATE_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'short',
});

function formatAttemptDate(timestamp: number): string {
  if (!Number.isFinite(timestamp)) return '';
  return HISTORY_DATE_FORMAT.format(new Date(timestamp));
}

function formatAttemptDuration(seconds?: number): string | null {
  if (!seconds || seconds <= 0) return null;
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return 'mniej niż minuta';
  return `czas pracy: ${minutes} min`;
}

function attemptLabel(record: ExamAttemptRecord): string {
  if (record.mode === 'cke_sheet') return 'Arkusz CKE';
  if (record.mode === 'task_bank_single' || record.mode === 'single_task') {
    return 'Pojedyncze zadanie';
  }
  if (record.mode === 'topic_mini_exam' || record.mode === 'custom_topic') {
    return 'Mini-arkusz tematyczny';
  }
  return 'Mini-arkusz';
}

export function ExamLobbyView({ onRunningChange }: { onRunningChange: (running: boolean) => void }) {
  const { state, setSubject, playSound, pushToast } = useAppState();
  useOpenTaskGradingVersion();
  const {
    sheets: cloudSheets,
    loading: sheetsLoading,
    error: sheetsError,
    chapters,
    refresh: refreshSheets,
  } = useSubjectContent(state.activeSubject);
  const [activeTab, setActiveTab] = useState<ExamTab>('cke');
  const [examMode, setExamMode] = useState<'lobby' | 'running' | 'summary'>('lobby');
  const [startingExam, setStartingExam] = useState(false);
  const [activeExamConfig, setActiveExamConfig] = useState<ExamConfig | null>(null);
  const [lastRecord, setLastRecord] = useState<ExamAttemptRecord | null>(null);
  const [lastDetails, setLastDetails] = useState<ExamTaskEvaluationDetail[]>([]);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(null);

  const subjectName = subjectLabel(state.activeSubject);
  const subjectTasks = buildSubjectTaskPool(state.activeSubject);
  const overviewRef = useRef<HTMLElement>(null);
  const [recommendation, setRecommendation] = useState<{ id?: string; revision: number }>({ revision: 0 });
  const recommended = chapters.find((chapter) => chapter.chapterId === recommendation.id);

  function chooseExam(tab: 'mini' | 'cke', chapterId?: string) {
    setRecommendation((previous) => ({ id: chapterId, revision: previous.revision + 1 }));
    setActiveTab(tab);
    playSound('tap');
    const target = document.getElementById(`exam-tab-${tab}`);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'center' });
  }

  // Predyktor udostępnia listę działów jako tekst. Zachowujemy jej kolejność i liczniki błędów.
  const recommendationItems = () =>
    overviewRef.current?.querySelectorAll<HTMLElement>('section[aria-label="Predyktor wyniku E8"] li') ?? [];

  function chapterForItem(item: HTMLElement) {
    const title = item.querySelector('span > span')?.textContent;
    return chapters.find((chapter) => chapter.title === title);
  }

  useEffect(() => {
    const controller = new AbortController();
    const enhanced: HTMLElement[] = [];
    for (const item of recommendationItems()) {
      const chapter = chapterForItem(item);
      if (!chapter) continue;
      const open = () => chooseExam('mini', chapter.chapterId);
      item.tabIndex = 0;
      item.setAttribute('role', 'button');
      enhanced.push(item);
      item.addEventListener('click', open, { signal: controller.signal });
      item.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open();
        }
      }, { signal: controller.signal });
    }
    return () => {
      controller.abort();
      for (const item of enhanced) {
        item.removeAttribute('tabindex');
        item.removeAttribute('role');
      }
    };
  });

  function launchExam(config: ExamConfig) {
    if (config.tasks.length === 0) return;
    setActiveExamConfig(config);
    playSound('tap');
    setStartingExam(true);
  }

  function startRemoteSheet(sheet: RemoteCkeSheet) {
    const resolved = contentRegistry.getResolvedTasksForSheet(sheet);
    if (resolved.length === 0) {
      pushToast('Ten arkusz nie ma jeszcze zadań na urządzeniu.', 'warning');
      return;
    }
    const presentation = formatSheetPresentation(sheet, resolved.length);
    launchExam({
      title: presentation.title,
      subtitle: `${presentation.sessionSubtitle} · ${presentation.metaSummary}`,
      tasks: resolved,
      durationMinutes: presentation.durationMinutes,
      mode: 'cke_sheet',
      sheetId: sheet.id,
    });
  }

  function startTopicMiniExam(config: MiniExamStartConfig) {
    launchExam({
      title: config.title,
      subtitle: config.subtitle,
      tasks: config.tasks,
      durationMinutes: config.durationMinutes,
      mode: config.mode,
    });
  }

  function startTaskSet(tasks: TaskDefinition[], title: string) {
    launchExam({
      title,
      subtitle: `${tasks.length} zadań · ${tasks.length > 1 ? 20 : 10} min · bez utraty serc`,
      tasks,
      durationMinutes: tasks.length > 1 ? 20 : 10,
      mode: tasks.length > 1 ? 'mini_exam' : 'task_bank_single',
    });
  }

  function startSingleTask(task: TaskDefinition) {
    launchExam({
      title: `Zadanie · ${task.topicTag}`,
      subtitle: '1 zadanie · 10 min · bez utraty serc',
      tasks: [task],
      durationMinutes: 10,
      mode: 'task_bank_single',
    });
  }

  useEffect(() => {
    onRunningChange(examMode === 'running');
    return () => onRunningChange(false);
  }, [examMode, onRunningChange]);

  const restoreLobbyFocus = useRef(false);
  useLayoutEffect(() => {
    if (examMode === 'lobby' && restoreLobbyFocus.current) {
      restoreLobbyFocus.current = false;
      document.getElementById(`exam-tab-${activeTab}`)?.focus({ preventScroll: true });
    }
  }, [activeTab, examMode]);

  if (examMode === 'running') {
    const abortExam = () => {
      restoreLobbyFocus.current = true;
      setExamMode('lobby');
    };
    return (
      <DeferredCancelContext.Provider value={abortExam}>
        <ExamRunnerView
          tasks={activeExamConfig?.tasks}
          durationMinutes={activeExamConfig?.durationMinutes}
          mode={activeExamConfig?.mode}
          sheetId={activeExamConfig?.sheetId}
          onAbortExam={abortExam}
          onFinishExam={(record, details) => {
            setLastRecord(record);
            setLastDetails(details);
            setExamMode('summary');
          }}
        />
      </DeferredCancelContext.Provider>
    );
  }

  if (examMode === 'summary' && lastRecord) {
    const liveRecord =
      state.examHistory.find((attempt) => attempt.id === lastRecord.id) ?? lastRecord;
    return (
      <ExamSummaryView
        record={liveRecord}
        details={lastDetails}
        onBackToLobby={() => setExamMode('lobby')}
        onRetryExam={() => {
          playSound('tap');
          setExamMode('running');
        }}
      />
    );
  }

  return (
    <>
      <AnimatePresence>
        {startingExam && (
          <SessionTransitionLoader
            key="exam-transition-loader"
            mode="exam"
            title={activeExamConfig?.title ?? `Miniarkusz · ${subjectName} E8`}
            subtitle={activeExamConfig?.subtitle ?? '5 zadań · 15 minut · bez utraty serc'}
            onDone={() => {
              setStartingExam(false);
              setExamMode('running');
            }}
          />
        )}
      </AnimatePresence>

      <motion.div
        variants={STAGGER_CONTAINER_VARIANTS}
        initial={false}
        animate="visible"
        className="min-w-0 space-y-5 pb-6"
      >
        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          className="study-panel p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4"
        >
          <LumiMascot mood="focused" loadout={state.loadout} size="md" />
          <div className="text-center sm:text-left min-w-0">
            <h1 className="page-heading">Egzamin</h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
              Prawdziwe arkusze CKE, mini-arkusz z wybranego działu i baza zadań z filtrami.
              Ćwiczysz bez utraty serc i bez podpowiedzi.
            </p>
          </div>
        </motion.section>

        <motion.section
          ref={overviewRef}
          variants={STAGGER_ITEM_VARIANTS}
          className="min-w-0 pb-1 [&_section]:shadow-[0_4px_0_var(--border-subtle)]
            [&_ul]:grid [&_ul]:gap-3 [&_ul]:space-y-0 [&_ul]:pb-1
            [&_li]:min-h-11 [&_li]:items-center [&_li]:rounded-2xl [&_li]:border
            [&_li]:border-[var(--border-subtle)] [&_li]:bg-[var(--bg-elevated)]
            [&_li]:px-3 [&_li]:py-2 [&_li]:wrap-anywhere [&_li]:shadow-[0_3px_0_var(--border-subtle)]
            [&_li[role=button]]:cursor-pointer [&_li[role=button]:active]:translate-y-0.5
            [&_li:focus-visible]:outline-2 [&_li:focus-visible]:outline-[var(--focus-ring)]"
        >
          <ExamLobbyOverview
            taskPool={subjectTasks}
            chapters={chapters}
            fullSheets={cloudSheets}
            onChooseMiniExam={() => {
              const first = recommendationItems()[0];
              chooseExam('mini', first ? chapterForItem(first)?.chapterId : undefined);
            }}
            onChooseFullSheet={() => chooseExam('cke')}
          />
        </motion.section>

        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          className="rounded-3xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-1.5"
        >
          <div
            role="tablist"
            aria-label="Tryby egzaminu"
            className="grid grid-cols-3 gap-1.5"
          >
            {EXAM_TABS.map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`exam-tab-${tab.id}`}
                  aria-selected={active}
                  aria-controls={active ? `exam-panel-${tab.id}` : undefined}
                  onClick={() => {
                    setActiveTab(tab.id);
                    playSound('tap');
                  }}
                  className={`min-h-[48px] flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-2xl px-2 py-2 text-[11px] sm:text-xs font-bold font-display transition-colors cursor-pointer touch-manipulation select-none border ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-primary)]/40 shadow-[0_2px_0_0_var(--border-3d-edge)]'
                      : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </motion.section>

        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          role="tabpanel"
          id={`exam-panel-${activeTab}`}
          aria-labelledby={`exam-tab-${activeTab}`}
        >
          {activeTab === 'cke' && (
            <div className="space-y-4">
              {!sheetsLoading && cloudSheets.length === 0 && subjectTasks.length > 0 && (
                <div className="rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--accent-primary)]/40 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)]">
                      Zadania są już na twoim urządzeniu ({subjectName})
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Arkusze z chmury chwilowo nie działają, ale gotowe zadania E8 czekają na miejscu.
                    </p>
                  </div>
                  <TactileButton
                    variant="primary"
                    size="md"
                    className="shrink-0 w-full sm:w-auto"
                    onClick={() => {
                      const quickTasks = subjectTasks.slice(0, 5);
                      startTaskSet(
                        quickTasks,
                        `Szybki zestaw (${quickTasks.length} ${quickTasks.length === 1 ? 'zadanie' : quickTasks.length < 5 ? 'zadania' : 'zadań'}) · ${subjectName}`
                      );
                    }}
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {subjectTasks.length >= 5
                        ? 'Rozwiąż 5 zadań'
                        : `Rozwiąż ${subjectTasks.length} ${subjectTasks.length === 1 ? 'zadanie' : 'zadania'}`}
                    </span>
                  </TactileButton>
                </div>
              )}
              {!sheetsLoading && sheetsError && subjectTasks.length > 0 && (
                <div
                  role="status"
                  className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-center sm:text-left"
                >
                  <div className="flex items-center justify-center sm:justify-start gap-2.5 min-w-0">
                    <CloudOff className="w-4 h-4 text-[var(--text-secondary)] shrink-0" aria-hidden="true" />
                    <p className="text-xs font-semibold text-[var(--text-secondary)] leading-snug">
                      Arkusze z chmury chwilowo nie działają. Możesz ćwiczyć na urządzeniu
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void refreshSheets()}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-extrabold font-display text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer touch-manipulation shadow-[0_2px_0_0_var(--border-3d-edge)]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Odśwież</span>
                  </button>
                </div>
              )}
              <RealCkeSheetsTab
                subjectLabel={subjectName}
                sheets={cloudSheets}
                loading={sheetsLoading}
                // Gdy są lokalne zadania, własny spokojny pasek niżej zastępuje
                // wielki czerwony komunikat o błędzie pobierania arkuszy.
                error={subjectTasks.length > 0 ? undefined : sheetsError}
                getResolvedTaskCount={(sheet) =>
                  contentRegistry.getResolvedTasksForSheet(sheet).length
                }
                onStart={startRemoteSheet}
                onRefresh={refreshSheets}
              />
            </div>
          )}

          {activeTab === 'mini' && (
            <TopicMiniExamBuilder
              key={recommendation.revision}
              tasks={subjectTasks}
              chapters={recommended ? [recommended, ...chapters.filter((item) => item !== recommended)] : chapters}
              onStart={startTopicMiniExam}
            />
          )}

          {activeTab === 'bank' && (
            <TaskBankBrowserView
              tasks={subjectTasks}
              chapters={chapters}
              onStartSet={startTaskSet}
              onStartTask={startSingleTask}
            />
          )}
        </motion.section>

        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          className="study-panel p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
            <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
              Historia podejść ({state.examHistory.length})
            </h2>
          </div>

          {state.examHistory.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] py-2">
              Po pierwszym podejściu zobaczysz tu swój wynik.
            </p>
          ) : (
            <div className="space-y-2">
              {[...state.examHistory]
                .sort((a, b) => b.completedAt - a.completedAt)
                .slice(0, showAllHistory ? undefined : HISTORY_VISIBLE_LIMIT)
                .map((att) => {
                const queueSnapshot = openTaskGradingQueue.getAttemptSnapshot(att.id);
                const pendingOpen =
                  queueSnapshot?.pendingCount ?? att.pendingOpenCount ?? 0;
                const isExpanded = expandedAttemptId === att.id;
                const durationLabel = formatAttemptDuration(att.durationSeconds);

                return (
                  <div
                    key={att.id}
                    className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-label={`Wynik: ${attemptLabel(att)}, ${subjectLabel(att.subjectId)}, ${att.scorePercent}%. ${isExpanded ? 'Zwiń szczegóły' : 'Rozwiń szczegóły'}`}
                      onClick={() =>
                        setExpandedAttemptId((prev) => (prev === att.id ? null : att.id))
                      }
                      className="w-full p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer touch-manipulation hover:bg-[var(--bg-canvas)]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold font-display text-[var(--text-primary)]">
                          {attemptLabel(att)} · {subjectLabel(att.subjectId)}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] tabular-nums mt-0.5">
                          {formatAttemptDate(att.completedAt)} • Punkty CKE:{' '}
                          {att.pointsEarned}/{att.pointsMax}
                        </div>
                        {pendingOpen > 0 && (
                          <span
                            role="status"
                            className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--info-text)]"
                          >
                            <Loader2
                              className="w-3.5 h-3.5 motion-safe:animate-spin shrink-0"
                              aria-hidden="true"
                            />
                            <span>Lumi sprawdza otwarte w tle ({pendingOpen})…</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0 tabular-nums">
                        <span className="text-xs font-bold text-[var(--accent-text)]">
                          +{att.xpEarned} XP
                        </span>
                        {att.coinsEarned > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-text)]">
                            <Coins className="w-3.5 h-3.5" aria-hidden="true" />+{att.coinsEarned}
                          </span>
                        )}
                        <span
                          className={`px-3 py-1 rounded-xl font-extrabold font-display text-sm ${
                            att.scorePercent >= 80
                              ? 'bg-[var(--success)]/15 text-[var(--success-text)] border border-[var(--success)]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                          }`}
                        >
                          {att.scorePercent}%
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-3.5 pb-3.5 pt-0 text-xs text-[var(--text-secondary)] space-y-2.5">
                        <div className="space-y-1">
                          <p>
                            Dzień nauki: {att.playerDay}
                            {durationLabel ? ` • ${durationLabel}` : ''}
                          </p>
                          <p>
                            Punkty CKE: {att.pointsEarned}/{att.pointsMax} • Zdobyte
                            nagrody: +{att.xpEarned} XP
                            {att.coinsEarned > 0 ? ` i +${att.coinsEarned} monet` : ''}.
                          </p>
                        </div>
                        <div>
                          <TactileButton
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              playSound('tap');
                              if (att.subjectId !== state.activeSubject) {
                                setSubject(att.subjectId);
                              }
                              setActiveTab('mini');
                              if (typeof document !== 'undefined') {
                                document
                                  .getElementById('exam-tab-mini')
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }
                            }}
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Wybierz dział do powtórki</span>
                          </TactileButton>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {state.examHistory.length > HISTORY_VISIBLE_LIMIT && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('tap');
                    setShowAllHistory((prev) => !prev);
                  }}
                  aria-expanded={showAllHistory}
                  className="w-full min-h-[44px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-bold font-display text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer touch-manipulation shadow-[0_2px_0_0_var(--border-3d-edge)]"
                >
                  {showAllHistory
                    ? 'Pokaż mniej'
                    : `Pokaż więcej (${state.examHistory.length - HISTORY_VISIBLE_LIMIT})`}
                </button>
              )}
            </div>
          )}
        </motion.section>
      </motion.div>
    </>
  );
}
