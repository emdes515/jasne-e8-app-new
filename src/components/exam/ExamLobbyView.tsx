'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  PenLine,
  Coins,
  Crown,
  FileText,
  Headphones,
  Heart,
  History,
  Lightbulb,
  ListChecks,
  Loader2,
  LockOpen,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Zap,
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
import { isCompleteSheet, RealCkeSheetsTab } from './RealCkeSheetsTab';
import {
  TopicMiniExamBuilder,
  type MiniExamStartConfig,
} from './TopicMiniExamBuilder';
import { TaskBankBrowserView } from './TaskBankBrowserView';
import { getWeeklyExamGoals } from '../../data/dailyChallengesPool';
import { MATH_PRACTICE_TASKS, orderPracticeTasks } from '../../data/mathExamMock';
import { hashPlayerDay } from '../../lib/playerDay';
import { buildSubjectTaskPool, dedupeTasks, selectMiniExamTasks } from './examFilters';
import { getLocalLanguageTaskPool } from '../../data/localLanguageLessons';
import { formatPolishTaskCount, formatSheetPresentation } from '../../lib/sheetPresentation';
import { triggerHaptic } from '../../lib/haptics';

const ExamRunnerView = dynamic(
  () => retryableImport(() => import('./ExamRunnerView').then((module) => module.ExamRunnerView)),
  { loading: () => <DeferredContent label="Ładowanie egzaminu…" /> },
);

type ExamTab = 'cke' | 'mini' | 'bank' | 'open';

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
  { id: 'cke', label: 'Pełny arkusz CKE', icon: FileText },
  { id: 'mini', label: 'Szybki zestaw po dziale', icon: ListChecks },
  { id: 'open', label: 'Zadania otwarte', icon: PenLine },
  { id: 'bank', label: 'Baza zadań', icon: Search },
];

const HISTORY_VISIBLE_LIMIT = 5;

type IconComponent = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const PRO_PERKS: ReadonlyArray<{ label: string; icon: IconComponent }> = [
  { label: 'Wszystkie działy odblokowane', icon: LockOpen },
  { label: 'Lumi AI bez dziennego limitu', icon: Lightbulb },
  { label: 'Nielimitowane serca', icon: Heart },
];

interface QuickSet {
  id: string;
  title: string;
  description: string;
  icon: IconComponent;
  tasks: TaskDefinition[];
  minutes: number;
}

const TRUE_FALSE_TYPES: ReadonlySet<TaskDefinition['type']> = new Set([
  'true_false',
  'true_false_multi',
  'dual_choice',
  'choice_with_reason',
]);

function estimateMinutes(taskCount: number, minutesPerTask: number): number {
  return Math.max(10, Math.round((taskCount * minutesPerTask) / 5) * 5);
}

/**
 * Gotowe zestawy do jednego kliknięcia, układane z już wylosowanej puli propozycji.
 * Zestaw bez zadań w puli nie trafia na listę, więc każdy kafel da się uruchomić.
 */
function buildQuickSets(pool: readonly TaskDefinition[], subjectId: SubjectId): QuickSet[] {
  const isLanguage = subjectId !== 'math';
  const sets: QuickSet[] = [];
  const push = (
    id: string,
    title: string,
    description: string,
    icon: IconComponent,
    tasks: TaskDefinition[],
    minutesPerTask: number,
  ) => {
    if (tasks.length === 0) return;
    sets.push({ id, title, description, icon, tasks, minutes: estimateMinutes(tasks.length, minutesPerTask) });
  };

  push(
    'warmup',
    'Rozgrzewka E8',
    '5 zadań na rozgrzewkę',
    Zap,
    selectMiniExamTasks(pool, 5),
    3,
  );
  if (pool.length >= 8) {
    push(
      'mini8',
      'Mini-arkusz na osiem zadań',
      '8 zadań, różne typy',
      ClipboardList,
      selectMiniExamTasks(pool, 8),
      3,
    );
  }
  push(
    'reading',
    'Czytanie ze zrozumieniem',
    'Czytanie tekstu i zadania',
    BookOpen,
    pool.filter((task) => task.passage).slice(0, 3),
    4,
  );
  push(
    'listening',
    'Słuchanie',
    'Słuchaj nagrania i odpowiadaj',
    Headphones,
    pool.filter((task) => task.audioUrl).slice(0, 3),
    4,
  );
  push(
    'truefalse',
    'Prawda, fałsz i uzasadnienia',
    'Oceń zdania i uzasadnij wybór',
    CheckCheck,
    pool.filter((task) => TRUE_FALSE_TYPES.has(task.type)).slice(0, 5),
    2,
  );
  push(
    'open',
    isLanguage ? 'Zadania pisemne' : 'Zadania otwarte',
    'Pisz własnymi słowami, Lumi sprawdzi',
    PenLine,
    pool.filter((task) => task.type === 'open').slice(0, 2),
    10,
  );
  return sets;
}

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
  const { state, hasPro, setSubject, playSound, pushToast } = useAppState();
  useOpenTaskGradingVersion();
  const {
    sheets: cloudSheets,
    loading: sheetsLoading,
    error: sheetsError,
    chapters,
    refresh: refreshSheets,
  } = useSubjectContent(state.activeSubject);
  const [activeTab, setActiveTab] = useState<ExamTab>('bank');
  const [examMode, setExamMode] = useState<'lobby' | 'running' | 'summary'>('lobby');
  const [startingExam, setStartingExam] = useState(false);
  const [activeExamConfig, setActiveExamConfig] = useState<ExamConfig | null>(null);
  const [lastRecord, setLastRecord] = useState<ExamAttemptRecord | null>(null);
  const [lastDetails, setLastDetails] = useState<ExamTaskEvaluationDetail[]>([]);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(null);

  const subjectName = subjectLabel(state.activeSubject);
  const [shuffleCount, setShuffleCount] = useState(0);
  const baseTasks = buildSubjectTaskPool(state.activeSubject);
  // Matematyka dokłada ćwiczenia lokalne, PL i EN zestaw zapasowy, więc lobby nie czeka na chmurę.
  const subjectTasks = state.activeSubject === 'math'
    ? dedupeTasks([...baseTasks, ...MATH_PRACTICE_TASKS])
    : dedupeTasks([...baseTasks, ...getLocalLanguageTaskPool(state.activeSubject)]);
  const proposals = orderPracticeTasks(subjectTasks, hashPlayerDay(state.currentPlayerDay) + shuffleCount);
  const quickSets = buildQuickSets(proposals, state.activeSubject);
  const weeklyGoals = getWeeklyExamGoals(state.currentPlayerDay, state.examHistory);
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
    if (!isCompleteSheet(sheet, resolved.length)) {
      pushToast('Brakuje części zadań. Odśwież arkusze.', 'warning');
      return;
    }
    const presentation = formatSheetPresentation(sheet, resolved.length);
    launchExam({
      title: presentation.title,
      subtitle: `${presentation.sessionSubtitle}, ${presentation.metaSummary}`,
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
      subtitle: `${formatPolishTaskCount(tasks.length)}, ${tasks.length > 1 ? 20 : 10} min, bez utraty serc`,
      tasks,
      durationMinutes: tasks.length > 1 ? 20 : 10,
      mode: tasks.length > 1 ? 'mini_exam' : 'task_bank_single',
    });
  }

  function startQuickSet(set: QuickSet) {
    launchExam({
      title: set.title,
      subtitle: `${formatPolishTaskCount(set.tasks.length)}, ${set.minutes} min, bez utraty serc`,
      tasks: set.tasks,
      durationMinutes: set.minutes,
      mode: set.tasks.length > 1 ? 'mini_exam' : 'task_bank_single',
    });
  }

  function startSingleTask(task: TaskDefinition) {
    launchExam({
      title: `Zadanie: ${task.topicTag}`,
      subtitle: '1 zadanie, 10 min, bez utraty serc',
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
            title={activeExamConfig?.title ?? `Miniarkusz ${subjectName} E8`}
            subtitle={activeExamConfig?.subtitle ?? '5 zadań, 15 minut, bez utraty serc'}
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
        className="min-w-0 space-y-5 pb-6 wrap-anywhere [&_button]:touch-manipulation [&_select]:touch-manipulation"
      >
        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          className="study-panel p-3 sm:p-5 flex items-center gap-3 shadow-[0_2px_0_var(--border-3d-edge),0_8px_18px_-12px_rgba(0,0,0,0.3)]"
        >
          <LumiMascot mood="focused" loadout={state.loadout} size="sm" />
          <div className="min-w-0">
            <h1 className="page-heading">Baza Zadań &amp; Propozycje E8</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="rounded-full border border-[var(--accent-primary)]/40 bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-bold font-display text-[var(--accent-text)]">
                {subjectName}
              </span>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                Bez utraty serc i bez podpowiedzi.
              </p>
            </div>
          </div>
        </motion.section>

        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          aria-labelledby="exam-quick-sets-heading"
          className="min-w-0 space-y-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 id="exam-quick-sets-heading" className="font-display text-base font-extrabold text-[var(--text-primary)]">
              Szybkie zestawy E8
            </h2>
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              Zacznij od polecanego, potem wybierz kolejny. Pula: {formatPolishTaskCount(subjectTasks.length)}
            </p>
          </div>
          {quickSets.length === 0 ? (
            <p className="study-panel p-4 text-sm text-[var(--text-secondary)]" role="status">
              {sheetsLoading
                ? `Ładuję zadania z przedmiotu ${subjectName}.`
                : `W puli przedmiotu ${subjectName} nie ma jeszcze zadań. Odśwież arkusze w zakładce Pełny arkusz CKE.`}
            </p>
          ) : (
            <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {quickSets.map((set, index) => {
                const Icon = set.icon;
                // Pierwszy zestaw to polecany start: karta hero na pełną szerokość, reszta zostaje neutralna.
                const flagship = index === 0;
                return (
                  <li key={set.id} className={`min-w-0 ${flagship ? 'col-span-full' : ''}`}>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap');
                        startQuickSet(set);
                      }}
                      className={`flex h-full w-full min-w-0 cursor-pointer touch-manipulation select-none text-left transition-[translate,box-shadow,border-color] duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:active:translate-y-0 ${
                        flagship
                          ? 'min-h-[112px] flex-col gap-3 rounded-3xl border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] p-4 text-[var(--on-accent)] shadow-[0_2px_0_var(--accent-primary-edge),0_10px_22px_-12px_rgba(0,0,0,0.32)] active:translate-y-[1px] active:shadow-[0_1px_0_var(--accent-primary-edge)] sm:flex-row sm:items-center sm:gap-4 sm:p-5'
                          : 'min-h-[44px] items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-[var(--text-primary)] shadow-[0_2px_0_var(--border-3d-edge)] hover:border-[var(--text-secondary)] active:translate-y-[1px] active:shadow-[0_1px_0_var(--border-3d-edge)]'
                      }`}
                    >
                      {flagship ? (
                        <>
                          <span className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                            <span
                              className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--on-accent)]/30 bg-[var(--on-accent)]/15"
                              aria-hidden="true"
                            >
                              <Icon className="size-6" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="inline-flex min-h-6 items-center rounded-full border border-[var(--on-accent)]/40 bg-[var(--on-accent)]/15 px-2.5 text-[11px] font-extrabold font-display leading-none">
                                Polecane na start
                              </span>
                              <span className="mt-1.5 block font-display text-lg font-extrabold leading-snug">
                                {set.title}
                              </span>
                              <span className="mt-0.5 block text-xs font-bold tabular-nums opacity-90">
                                {formatPolishTaskCount(set.tasks.length)}, {set.minutes} min
                              </span>
                              <span className="mt-1 block text-xs leading-relaxed opacity-90">
                                {set.description}
                              </span>
                            </span>
                          </span>
                          <span
                            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--on-accent)]/40 bg-[var(--on-accent)]/15 px-5 font-display text-sm font-extrabold sm:w-auto"
                            aria-hidden="true"
                          >
                            <Play className="size-4" />
                            Zacznij
                          </span>
                        </>
                      ) : (
                        <>
                          <span
                            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--accent-text)]"
                            aria-hidden="true"
                          >
                            <Icon className="size-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-display text-sm font-extrabold leading-snug">{set.title}</span>
                            <span className="mt-0.5 block text-xs font-bold tabular-nums text-[var(--accent-text)]">
                              {formatPolishTaskCount(set.tasks.length)}, {set.minutes} min
                            </span>
                            <span className="mt-1 block text-xs leading-relaxed text-[var(--text-secondary)]">
                              {set.description}
                            </span>
                          </span>
                          <Play className="mt-1 size-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </motion.section>

        {!hasPro && (
          <motion.section
            variants={STAGGER_ITEM_VARIANTS}
            aria-labelledby="exam-pro-heading"
            className="study-feature flex min-w-0 flex-col gap-4 p-4 shadow-[0_2px_0_var(--border-3d-edge),0_8px_18px_-12px_rgba(0,0,0,0.3)] sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6"
          >
            <div className="min-w-0 space-y-3">
              <div className="flex items-center gap-3">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-text)]"
                  aria-hidden="true"
                >
                  <Crown className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 id="exam-pro-heading" className="font-display text-base font-extrabold leading-snug text-[var(--text-primary)]">
                    Przygotuj się do E8 z&nbsp;Pass E8 Pro
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Na razie dostęp Pro na kod J8-
                  </p>
                </div>
              </div>
              <ul className="flex flex-col gap-2">
                {PRO_PERKS.map(({ label, icon: Icon }) => (
                  <li key={label} className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                    <Icon className="size-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/pro"
              onClick={() => {
                playSound('tap');
                triggerHaptic('tap');
              }}
              className="inline-flex min-h-12 w-full shrink-0 touch-manipulation select-none items-center justify-center rounded-2xl border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-5 py-2.5 text-center font-display text-sm font-bold text-[var(--on-accent)] shadow-[0_2px_0_var(--accent-primary-edge)] transition-[translate,box-shadow] duration-100 active:translate-y-[1px] active:shadow-[0_1px_0_var(--accent-primary-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:active:translate-y-0 sm:w-auto sm:self-start lg:self-center"
            >
              Odbierz dostęp Pro
            </Link>
          </motion.section>
        )}

        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          className="rounded-3xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-1.5"
        >
          <div
            role="tablist"
            aria-label="Tryby egzaminu"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2 pb-1"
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
                    triggerHaptic('tap');
                  }}
                  className={`min-w-0 min-h-16 flex flex-col items-center justify-center gap-1 sm:gap-2 rounded-2xl px-2 py-2 text-xs leading-tight font-bold font-display transition-[color,translate,box-shadow] duration-100 cursor-pointer touch-manipulation select-none border active:translate-y-[1px] active:shadow-[0_1px_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0 ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-primary)]/40 shadow-[0_2px_0_0_var(--border-3d-edge)]'
                      : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] shadow-[0_2px_0_var(--border-3d-edge)] hover:text-[var(--text-primary)]'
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
          className="min-w-0 space-y-4 [&_li]:shadow-[0_2px_0_var(--border-3d-edge)] [&_select]:min-w-0 [&_select]:max-w-full"
          role="tabpanel"
          id={`exam-panel-${activeTab}`}
          aria-labelledby={`exam-tab-${activeTab}`}
        >
          {activeTab !== 'cke' && subjectTasks.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-[var(--text-primary)]" role="status">
                Propozycje zadań, losowanie {shuffleCount + 1}
              </span>
              <TactileButton variant="secondary" size="sm" onClick={() => {
                  triggerHaptic('tap');
                  setShuffleCount(n => n + 1);
                }}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Wylosuj inne
              </TactileButton>
            </div>
          )}
          {activeTab === 'cke' && (
            <div className="space-y-4">
              <RealCkeSheetsTab
                subjectLabel={subjectName}
                sheets={cloudSheets}
                loading={sheetsLoading}
                error={sheetsError}
                getResolvedTaskCount={(sheet) =>
                  contentRegistry.getResolvedTasksForSheet(sheet).length
                }
                onStart={startRemoteSheet}
                onRefresh={refreshSheets}
              />
              {!sheetsLoading && !cloudSheets.length && proposals.length > 0 && (
                <TactileButton fullWidth onClick={() => startTaskSet(proposals.slice(0, 5), 'Trening E8')}>
                  <Play className="size-4" aria-hidden="true" />
                  Ćwicz lokalnie ({Math.min(5, proposals.length)})
                </TactileButton>
              )}
            </div>
          )}

          {activeTab === 'mini' && (
            <TopicMiniExamBuilder
              key={recommendation.revision}
              tasks={proposals}
              chapters={recommended ? [recommended, ...chapters.filter((item) => item !== recommended)] : chapters}
              onStart={startTopicMiniExam}
            />
          )}

          {(activeTab === 'bank' || activeTab === 'open') && (
            <TaskBankBrowserView
              key={state.activeSubject}
              tasks={activeTab === 'open' ? proposals.filter(task => task.type === 'open') : proposals}
              chapters={chapters}
              onStartSet={activeTab === 'open'
                ? tasks => startTaskSet(tasks, 'Zadania otwarte')
                : startTaskSet}
              onStartTask={startSingleTask}
            />
          )}
        </motion.section>

        <section className="study-panel space-y-3 p-4 shadow-[0_2px_0_var(--border-3d-edge)]">
          <h2 className="font-display font-extrabold">Misje tygodnia, wszystkie przedmioty</h2>
          {weeklyGoals.map(goal => (
            <div key={goal.title} className="flex items-center justify-between gap-3 text-sm">
              <span>{goal.title}</span>
              <strong className="shrink-0 tabular-nums text-[var(--accent-text)]">{goal.current}/{goal.target}</strong>
            </div>
          ))}
        </section>

        <motion.section
          ref={overviewRef}
          variants={STAGGER_ITEM_VARIANTS}
          className="min-w-0 pb-1 [&_section]:shadow-[0_2px_0_var(--border-subtle)]
            [&_ul]:grid [&_ul]:gap-3 [&_ul]:space-y-0 [&_ul]:pb-1
            [&_li]:min-h-11 [&_li]:items-center [&_li]:rounded-2xl [&_li]:border
            [&_li]:border-[var(--border-subtle)] [&_li]:bg-[var(--bg-elevated)]
            [&_li]:px-3 [&_li]:py-2 [&_li]:wrap-anywhere [&_li]:shadow-[0_2px_0_var(--border-subtle)]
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
                      onClick={() => {
                        triggerHaptic('tap');
                        setExpandedAttemptId((prev) => (prev === att.id ? null : att.id));
                      }}
                      className="w-full min-h-[44px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer touch-manipulation hover:bg-[var(--bg-canvas)]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold font-display text-[var(--text-primary)]">
                          {attemptLabel(att)}, {subjectLabel(att.subjectId)}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] tabular-nums mt-0.5">
                          {formatAttemptDate(att.completedAt)}, punkty CKE:{' '}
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

                      <div className="flex flex-wrap items-center gap-2 tabular-nums">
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
                            {durationLabel ? `, ${durationLabel}` : ''}
                          </p>
                          <p>
                            Punkty CKE: {att.pointsEarned}/{att.pointsMax}. Zdobyte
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
                              triggerHaptic('tap');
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
                    triggerHaptic('tap');
                    setShowAllHistory((prev) => !prev);
                  }}
                  aria-expanded={showAllHistory}
                  className="w-full min-h-[44px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-bold font-display text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-[border-color,translate,box-shadow] duration-100 cursor-pointer touch-manipulation shadow-[0_2px_0_var(--border-3d-edge)] active:translate-y-[1px] active:shadow-[0_1px_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0"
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
