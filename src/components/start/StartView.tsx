'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, BookmarkCheck, Check, Lock, Minus, Timer, Trophy, X } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { getLessonAttempt, MATH_LESSON_1_1 } from '../../data/mathLessonMock';
import { contentRegistry, useSubjectContent } from '../../services/content/contentRegistry';
import { fetchLiveOpsConfig, type LiveOpsConfig } from '../../services/content/liveOpsService';
import { selectMicroLessonTaskIds } from '../../lib/microLesson';
import { computeDailyGoalProgress } from '../../lib/gamification';
import { getLumiCompanionMessage } from '../../lib/lumiCopy';
import type { SubjectId, TaskEvalOutcome } from '../../types/domain';
import { LumiMascot } from '../mascot/LumiMascot';
import { JasneLogo } from '../brand/JasneLogo';
import { DailyChallengesCard } from './DailyChallengesCard';
import { StartStreakPanel } from './StartStreakPanel';

// Harmonogram CKE E8 2027 (termin główny). shortcut: daty wpisane ręcznie, przenieść do Remote Config przed sezonem 2028.
const EXAM: Record<SubjectId, { name: string; date: [number, number, number]; label: string }> = {
  polish: { name: 'Język polski', date: [2027, 4, 10], label: '10 maja 2027' },
  math: { name: 'Matematyka', date: [2027, 4, 11], label: '11 maja 2027' },
  english: { name: 'Język angielski', date: [2027, 4, 12], label: '12 maja 2027' },
};

export function daysUntil(date: [number, number, number], now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.UTC(...date) - today) / 86_400_000);
}

const OUTCOME_ICON: Record<TaskEvalOutcome, typeof Check> = {
  correct: Check,
  partial: Minus,
  wrong: X,
  ungraded: Minus,
};

const OUTCOME_LABEL: Record<TaskEvalOutcome, string> = {
  correct: 'dobrze',
  partial: 'częściowo',
  wrong: 'błąd',
  ungraded: 'do oceny',
};

export function StartView() {
  const { state, hasStudentAccount, setActiveTab, openLessonTheory, startLessonTasks, setFormulasOpen, playSound } = useAppState();
  useSubjectContent(state.activeSubject);
  const goal = computeDailyGoalProgress(state);
  const isMath = state.activeSubject === 'math';
  const lesson = contentRegistry.getRecommendedLesson(state, state.activeSubject);
  const isStarter =
    lesson.id === MATH_LESSON_1_1.id ||
    lesson.id === 'lesson:p1.1' ||
    lesson.id === 'lesson:e1.1';
  const requiresAccount = !isStarter && !hasStudentAccount;
  const attempt = getLessonAttempt(state, lesson.id);
  const hasPausedTasks = Boolean(attempt);
  const hasPausedTheory = Boolean(state.theoryCards?.[lesson.id]);
  const [playWelcome] = useState(() => {
    try { return !sessionStorage.getItem('jasne-e8:welcomed'); } catch { return false; }
  });
  const exam = EXAM[state.activeSubject];
  // StartView renderuje się tylko po hydratacji stanu z localStorage, więc data klienta jest bezpieczna.
  const daysLeft = daysUntil(exam.date);
  const [liveOps, setLiveOps] = useState<LiveOpsConfig | null>(null);
  useEffect(() => {
    try { sessionStorage.setItem('jasne-e8:welcomed', '1'); } catch { /* Storage is optional. */ }
    void fetchLiveOpsConfig().then((cfg) => {
      if (cfg) setLiveOps(cfg);
    });
  }, []);
  const completed = state.completedLessonIds.includes(lesson.id);
  const reviewCount = state.mistakeBank.length + state.savedTasks.length;
  const answeredCount = attempt ? Object.keys(attempt.answers ?? {}).length : 0;
  const taskIds = attempt?.taskIds ?? selectMicroLessonTaskIds(lesson, state);
  const taskCount = taskIds.length;

  const lessonAction = hasPausedTasks || hasPausedTheory ? 'Wznów lekcję' : completed ? 'Powtórz lekcję' : 'Ucz się';
  const lumiBanner = getLumiCompanionMessage(state, goal.percent);
  const progressCaption = attempt
    ? `${answeredCount} z ${taskCount} zadań`
    : completed
      ? 'Lekcja ukończona'
      : '';

  return (
    <div className="space-y-5 lg:space-y-4">
      <header className={playWelcome ? 'welcome-header welcome-entrance' : 'welcome-header'}>
        <div className="min-w-0 space-y-2">
          <JasneLogo
            size="sm"
            animated="subtle"
            interactive
            onClick={() => playSound('tap')}
            className="lg:hidden mb-1"
          />
          <h1 className="page-heading [overflow-wrap:anywhere]">{state.totalTasksSolved > 0 ? 'Miło Cię widzieć' : 'Cześć'}, {state.nickname}!</h1>
          <p className="min-[1440px]:hidden text-sm text-[var(--text-secondary)] leading-snug max-w-md">
            {lumiBanner.message}
          </p>
        </div>
        <div className="welcome-orbit min-[1440px]:hidden" aria-hidden="true">
          <LumiMascot mood={lumiBanner.mood} loadout={state.loadout} size="sm" />
        </div>
      </header>

      {liveOps?.bannerEnabled && (liveOps.bannerTitlePl || liveOps.bannerBodyPl) && (
        <section aria-label="Komunikat egzaminacyjny" className="study-panel px-4 py-3 text-sm">
          {liveOps.bannerTitlePl && <p className="font-extrabold">{liveOps.bannerTitlePl}</p>}
          {liveOps.bannerBodyPl && <p className="text-[var(--text-secondary)]">{liveOps.bannerBodyPl}</p>}
        </section>
      )}

      <section aria-labelledby="start-lesson" className="sheet">
        <div className="sheet-head">
          <p className="min-w-0">
            <span className="block font-display font-extrabold text-[0.95rem] leading-tight">Egzamin ósmoklasisty</span>
            <span className="block text-xs text-[var(--text-secondary)]">{exam.name} · {exam.label}</span>
          </p>
          {daysLeft > 0 && (
            <p className="flex shrink-0 items-center gap-2" aria-label={`Do egzaminu zostało ${daysLeft} dni`}>
              <span className="flex gap-1" aria-hidden="true">
                {String(daysLeft).split('').map((digit, index) => (
                  <span key={index} className="digit-box">{digit}</span>
                ))}
              </span>
              <span className="text-xs font-semibold leading-tight text-[var(--text-secondary)]" aria-hidden="true">dni<br />do E8</span>
            </p>
          )}
        </div>

        <div className="sheet-body">
          <div className="flex items-start gap-3 sm:gap-4">
            <span className="task-number" aria-hidden="true">{lesson.nodeNumber}</span>
            <div className="min-w-0">
              <h2 id="start-lesson" className="font-display text-[1.375rem] sm:text-[1.625rem] font-extrabold leading-[1.15] text-balance">
                {lesson.title}
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)] text-pretty">
                {requiresAccount ? 'Do tej lekcji potrzebne jest bezpłatne konto ucznia.' : lesson.subtitle}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <ol className="flex flex-wrap gap-1.5" aria-label={`Zadania w lekcji: ${progressCaption || `${taskCount} zadań`}`}>
              {taskIds.map((taskId, index) => {
                const outcome = attempt?.answers?.[taskId]?.outcome;
                const Icon = outcome ? OUTCOME_ICON[outcome] : null;
                const isCurrent = Boolean(attempt) && !outcome && index === attempt?.currentIndex;
                return (
                  <li
                    key={taskId}
                    className="task-box"
                    data-outcome={outcome}
                    data-current={isCurrent || undefined}
                    style={{ '--i': index } as React.CSSProperties}
                    aria-label={`Zadanie ${index + 1}${outcome ? `: ${OUTCOME_LABEL[outcome]}` : ''}`}
                  >
                    {Icon ? <Icon size={16} strokeWidth={3} aria-hidden="true" /> : <span aria-hidden="true">{index + 1}</span>}
                  </li>
                );
              })}
            </ol>
            <span className="text-xs font-semibold text-[var(--text-secondary)]" aria-hidden="true">{progressCaption}</span>
          </div>

          <button
            type="button"
            className="btn mt-5 w-full sm:w-auto sm:min-w-[14rem]" data-variant="primary" data-size="lg"
            onClick={() => {
              if (state.hearts <= 0 && !isStarter) openLessonTheory(lesson.id, completed);
              else if (hasPausedTasks && !hasPausedTheory) startLessonTasks(lesson.id);
              else openLessonTheory(lesson.id, completed);
            }}
          >
            {requiresAccount && <Lock size={18} aria-hidden="true" />}
            <span>{requiresAccount ? 'Odblokuj lekcję' : lessonAction}</span>
            {!requiresAccount && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </div>
      </section>

      <section aria-labelledby="start-goal" className="study-panel p-4 sm:px-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="start-goal" className="text-base font-extrabold">Cel na dziś</h2>
          <span className="text-sm font-semibold tabular-nums text-[var(--text-secondary)]">{state.dailyGoalMinutes} min</span>
        </div>
        <progress className="study-progress my-2" aria-label="Realizacja celu na dziś" value={goal.percent} max={100} />
        <p className="text-sm text-[var(--text-secondary)]">{goal.percent >= 100 ? 'Cel osiągnięty' : goal.caption}</p>
      </section>

      <StartStreakPanel />

      <section aria-labelledby="start-tools">
        <h2 id="start-tools" className="mb-2 text-lg font-extrabold">Do ćwiczenia</h2>
        <div className="study-panel divide-y divide-[var(--border-subtle)]">
          <button className="study-link" onClick={() => setActiveTab('vault')} type="button">
            <BookmarkCheck size={20} />
            <span>Powtórki</span>
            <small>{reviewCount}</small>
            <ArrowRight size={16} />
          </button>
          {isMath && (
            <>
              <button className="study-link" onClick={() => setActiveTab('exam')} type="button">
                <Timer size={20} />
                <span>Miniarkusz</span>
                <small>5 zadań, 15 min</small>
                <ArrowRight size={16} />
              </button>
              <button className="study-link" onClick={() => { playSound('tap'); setFormulasOpen(true); }} type="button">
                <BookOpen size={20} />
                <span>Wzory E8</span>
                <ArrowRight size={16} />
              </button>
            </>
          )}
          <button className="study-link" onClick={() => setActiveTab('ranking')} type="button">
            <Trophy size={20} />
            <span>Ranking E8</span>
            <small>Liga</small>
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <DailyChallengesCard />
    </div>
  );
}
