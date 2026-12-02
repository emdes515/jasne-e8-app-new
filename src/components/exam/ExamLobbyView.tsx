'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpenCheck,
  Coins,
  FileText,
  History,
  ListChecks,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { contentRegistry, useSubjectContent } from '../../services/content/contentRegistry';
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
import { CKE_MATH_SHEETS, type CkeMathSheet } from '../../data/ckeMathSheets';
import { LumiMascot } from '../mascot/LumiMascot';
import { SessionTransitionLoader } from '../ui/BulbLoadingScreen';
import { ExamRunnerView } from './ExamRunnerView';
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
import { buildSubjectTaskPool, mergeCkeSheets } from './examFilters';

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
  { id: 'cke', label: 'Arkusze CKE', icon: FileText },
  { id: 'mini', label: 'Mini-arkusz', icon: ListChecks },
  { id: 'bank', label: 'Baza zadań', icon: Search },
];

function subjectLabel(subjectId: SubjectId): string {
  if (subjectId === 'polish') return 'Język polski';
  if (subjectId === 'english') return 'Język angielski';
  return 'Matematyka';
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
  const { state, playSound, pushToast } = useAppState();
  const {
    sheets: remoteSheets,
    loading: remoteLoading,
    chapters,
  } = useSubjectContent(state.activeSubject);
  const [activeTab, setActiveTab] = useState<ExamTab>('cke');
  const [examMode, setExamMode] = useState<'lobby' | 'running' | 'summary'>('lobby');
  const [startingExam, setStartingExam] = useState(false);
  const [activeExamConfig, setActiveExamConfig] = useState<ExamConfig | null>(null);
  const [lastRecord, setLastRecord] = useState<ExamAttemptRecord | null>(null);
  const [lastDetails, setLastDetails] = useState<ExamTaskEvaluationDetail[]>([]);

  const subjectName = subjectLabel(state.activeSubject);
  const rawLocalSheets = state.activeSubject === 'math' ? CKE_MATH_SHEETS : [];
  const { localSheets, remoteSheets: cloudSheets } = mergeCkeSheets(
    rawLocalSheets,
    remoteSheets
  );
  const subjectTasks = buildSubjectTaskPool(state.activeSubject);

  function launchExam(config: ExamConfig) {
    if (config.tasks.length === 0) return;
    setActiveExamConfig(config);
    playSound('tap');
    setStartingExam(true);
  }

  function startLocalSheet(sheet: CkeMathSheet) {
    launchExam({
      title: sheet.title,
      subtitle: `${sheet.taskCount} zadań · ${sheet.durationMinutes} min · ${sheet.maxPoints} pkt`,
      tasks: sheet.tasks,
      durationMinutes: sheet.durationMinutes,
      mode: 'cke_sheet',
      sheetId: sheet.id,
    });
  }

  function startRemoteSheet(sheet: RemoteCkeSheet) {
    const resolved = sheet.taskIds
      .map((id) => contentRegistry.getTaskById(id))
      .filter((task): task is TaskDefinition => Boolean(task));
    if (resolved.length === 0) {
      pushToast('Ten arkusz nie ma jeszcze zadań w pamięci urządzenia.', 'warning');
      return;
    }
    launchExam({
      title: sheet.title,
      subtitle: `${resolved.length} zadań · ${sheet.durationMinutes} min · ${sheet.maxPoints} pkt`,
      tasks: resolved,
      durationMinutes: sheet.durationMinutes || 100,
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

  if (examMode === 'running') {
    return (
      <ExamRunnerView
        tasks={activeExamConfig?.tasks}
        durationMinutes={activeExamConfig?.durationMinutes}
        mode={activeExamConfig?.mode}
        sheetId={activeExamConfig?.sheetId}
        onAbortExam={() => setExamMode('lobby')}
        onFinishExam={(record, details) => {
          setLastRecord(record);
          setLastDetails(details);
          setExamMode('summary');
        }}
      />
    );
  }

  if (examMode === 'summary' && lastRecord) {
    return (
      <ExamSummaryView
        record={lastRecord}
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
        className="space-y-5"
      >
        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          className="study-panel p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5"
        >
          <LumiMascot mood="focused" loadout={state.loadout} size="md" />
          <div className="text-center sm:text-left min-w-0">
            <h1 className="page-heading">Egzamin</h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
              Prawdziwe arkusze CKE, mini-arkusz z wybranego działu i baza zadań z filtrami.
              Egzamin nie zużywa serc, a podpowiedzi są wyłączone.
            </p>
            <div className="mt-2.5 flex flex-wrap justify-center sm:justify-start gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/30 px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-text)]">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                Prawdziwe CKE
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--text-secondary)]">
                <BookOpenCheck className="w-3 h-3" aria-hidden="true" />
                7 działów
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--text-secondary)]">
                <Coins className="w-3 h-3" aria-hidden="true" />
                Bez utraty serc
              </span>
            </div>
          </div>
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
                  className={`min-h-[48px] flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-2xl px-2 py-2 text-[11px] sm:text-xs font-extrabold font-display transition-colors cursor-pointer border ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-primary)]/40 shadow-[0_2px_0_0_var(--border-subtle)]'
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
            <RealCkeSheetsTab
              subjectLabel={subjectName}
              localSheets={localSheets}
              remoteSheets={cloudSheets}
              remoteLoading={remoteLoading}
              onStartLocal={startLocalSheet}
              onStartRemote={startRemoteSheet}
            />
          )}

          {activeTab === 'mini' && (
            <TopicMiniExamBuilder
              tasks={subjectTasks}
              chapters={chapters}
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
              Wynik pojawi się tutaj po oddaniu pierwszego arkusza.
            </p>
          ) : (
            <div className="space-y-2">
              {state.examHistory.map((att) => (
                <div
                  key={att.id}
                  className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                      {attemptLabel(att)} · {subjectLabel(att.subjectId)}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      Dzień: {att.playerDay} • Punkty CKE: {att.pointsEarned}/{att.pointsMax}
                    </div>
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
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.section>
      </motion.div>
    </>
  );
}
