'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, BookmarkCheck, Flame, Gamepad2, Lock, Play, Timer, Trophy } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { getLessonAttempt, MATH_LESSON_1_1 } from '../../data/mathLessonMock';
import { contentRegistry, useSubjectContent } from '../../services/content/contentRegistry';
import { computeDaysUntilExam, fetchLiveOpsConfig, type LiveOpsConfig } from '../../services/content/liveOpsService';
import { computeDailyGoalProgress } from '../../lib/gamification';
import { getLumiCompanionMessage } from '../../lib/lumiCopy';
import type { GamesReturnContext, OpenGamesHandler } from '../layout/gameNavigation';
import { LumiMascot } from '../mascot/LumiMascot';
import { JasneLogo } from '../brand/JasneLogo';
import { TactileButton } from '../ui/TactileButton';
import { DailyChallengesCard } from './DailyChallengesCard';
import { StartStreakPanel } from './StartStreakPanel';

export interface StartViewProps {
  onOpenGames?: OpenGamesHandler;
  returnContext?: GamesReturnContext | null;
  onReturnContextRestored?: () => void;
}

export function StartView({
  onOpenGames,
  returnContext,
  onReturnContextRestored,
}: StartViewProps = {}) {
  const { state, hasStudentAccount, setActiveTab, openLessonTheory, startLessonTasks, setFormulasOpen, playSound } = useAppState();
  useSubjectContent(state.activeSubject);

  useEffect(() => {
    if (!returnContext?.returnFocusId) return;
    const focusId = returnContext.returnFocusId;
    const rafId = window.requestAnimationFrame(() => {
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(focusId)
          : focusId.replace(/["\\]/g, '\\$&');
      const el = document.querySelector<HTMLElement>(
        `[data-games-return-id="${escaped}"]`
      );
      el?.focus({ preventScroll: false });
      onReturnContextRestored?.();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [onReturnContextRestored, returnContext]);
  const goal = computeDailyGoalProgress(state);
  const isMath = state.activeSubject === 'math';
  const lesson = contentRegistry.getRecommendedLesson(state, state.activeSubject);
  const isStarter =
    lesson.id === MATH_LESSON_1_1.id ||
    lesson.id === 'lesson:p1.1' ||
    lesson.id === 'lesson:e1.1';
  const requiresAccount = !isStarter && !hasStudentAccount;
  const hasPausedTasks = Boolean(getLessonAttempt(state, lesson.id));
  const hasPausedTheory = Boolean(state.theoryCards?.[lesson.id]);
  const [playWelcome] = useState(() => {
    try { return !sessionStorage.getItem('jasne-e8:welcomed'); } catch { return false; }
  });
  const [liveOps, setLiveOps] = useState<LiveOpsConfig | null>(null);
  useEffect(() => {
    try { sessionStorage.setItem('jasne-e8:welcomed', '1'); } catch { /* Storage is optional. */ }
    void fetchLiveOpsConfig().then((cfg) => {
      if (cfg) setLiveOps(cfg);
    });
  }, []);
  const daysToExam = computeDaysUntilExam(liveOps?.examDateIso);
  const completed = state.completedLessonIds.includes(lesson.id);
  const reviewCount = state.mistakeBank.length + state.savedTasks.length;
  const accuracy = state.accuracyPointsPossible
    ? Math.round((state.accuracyPointsEarned / state.accuracyPointsPossible) * 100)
    : null;

  const lessonAction = (hasPausedTasks || hasPausedTheory) ? 'Wznów lekcję' : completed ? 'Powtórz materiał' : 'Otwórz lekcję';
  const lumiBanner = getLumiCompanionMessage(state, goal.percent);

  const handleOpenMathGames = () => {
    playSound('tap');
    if (onOpenGames) {
      onOpenGames(
        { mode: 'catalog', sourceTab: 'start' },
        { returnFocusId: 'start-games-shortcut' }
      );
      return;
    }
    setActiveTab('games');
  };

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
          {/* Speech bubble visible on mobile/tablet where Lumi sits in this header (on >=1440px Lumi + speech bubble live in DesktopCompanionPanel) */}
          <p className="min-[1440px]:hidden inline-block rounded-2xl rounded-tl-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] leading-snug max-w-md">
            {lumiBanner.message}
          </p>
        </div>
        <div className="welcome-orbit min-[1440px]:hidden" aria-hidden="true">
          <span className="welcome-track" />
          <span className="welcome-spark">✦</span>
          <LumiMascot
            mood={lumiBanner.mood}
            loadout={state.loadout}
            size="sm"
          />
        </div>
      </header>

      <StartStreakPanel />

      {(liveOps?.bannerEnabled || daysToExam !== null) && (
        <section
          aria-label="Komunikat egzaminacyjny"
          className="study-panel flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs sm:text-sm"
        >
          <div className="min-w-0">
            {liveOps?.bannerEnabled && liveOps.bannerTitlePl && (
              <p className="font-extrabold text-[var(--accent-text)]">
                {liveOps.bannerTitlePl}
              </p>
            )}
            {liveOps?.bannerEnabled && liveOps.bannerBodyPl && (
              <p className="text-[var(--text-secondary)]">{liveOps.bannerBodyPl}</p>
            )}
          </div>
          {daysToExam !== null && (
            <span className="shrink-0 rounded-xl bg-[var(--accent-primary)]/15 px-3 py-1 text-xs font-extrabold text-[var(--accent-text)] tabular-nums">
              {liveOps?.examLabelPl ? `${liveOps.examLabelPl}: ` : 'Do E8: '}
              {daysToExam} dni
            </span>
          )}
        </section>
      )}

      <section aria-labelledby="start-lesson" className="study-feature grid gap-4 p-4 sm:gap-5 sm:p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,40%)] sm:items-center">
        <div className="study-board study-lesson-art flex min-h-24 items-center justify-center sm:order-last sm:self-stretch" aria-hidden="true">
          <span className="study-board-mark">{isMath ? '2³' : 'A'}</span>
          <span className="study-lesson-symbol" aria-hidden="true">{isMath ? '½' : '↗'}</span>
          <span className="study-board-mark">{isMath ? '√9' : 'B'}</span>
        </div>
        <div className="min-w-0 sm:py-2">
          <h2 id="start-lesson" className="text-xl sm:text-2xl font-extrabold tracking-tight text-pretty">
            {lesson.title}
          </h2>
          <p className="mt-2 mb-4 text-sm text-[var(--text-secondary)]">
            {requiresAccount ? 'Do tej lekcji potrzebne jest bezpłatne konto ucznia.' : lesson.subtitle}
          </p>
          <TactileButton
            onClick={() => {
              if (state.hearts <= 0 && !isStarter) openLessonTheory(lesson.id, completed);
              else if (hasPausedTasks && !hasPausedTheory) startLessonTasks(lesson.id);
              else openLessonTheory(lesson.id, completed);
            }}
            className="w-full sm:w-auto"
          >
            {requiresAccount ? <Lock size={17} aria-hidden="true" /> : <Play size={17} />}
            {requiresAccount ? 'Odblokuj lekcję' : lessonAction}
          </TactileButton>
        </div>
      </section>

      <section aria-label="Postępy w nauce" className="study-panel p-4 sm:p-5">
        <div className="flex justify-between gap-3 text-sm font-semibold">
          <h2>Cel na dziś</h2>
          <span className="text-[var(--text-secondary)]">{state.dailyGoalMinutes} min</span>
        </div>
        <progress className="study-progress my-2" aria-label="Realizacja celu na dziś" value={goal.percent} max={100} />
        <p className="text-sm text-[var(--text-secondary)]">{goal.percent >= 100 ? 'Cel osiągnięty' : goal.caption}</p>
        <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-4 sm:gap-4">
          <div><dt className="text-xs sm:text-sm text-[var(--text-secondary)]">Zadania</dt><dd className="study-stat">{state.totalTasksSolved}</dd></div>
          <div><dt className="text-xs sm:text-sm text-[var(--text-secondary)]">Skuteczność</dt><dd className="study-stat">{accuracy === null ? '—' : `${accuracy}%`}</dd></div>
          <div><dt className="text-xs sm:text-sm text-[var(--text-secondary)]">Rekord combo</dt><dd className="study-stat inline-flex items-center gap-1"><Flame size={16} className="text-[var(--combo-fire)]" />{state.bestCombo}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="start-tools">
        <h2 id="start-tools" className="mb-2 text-lg font-extrabold">Do ćwiczenia</h2>
        <div className="study-panel divide-y divide-[var(--border-subtle)]">
          <button
            className="study-link"
            data-games-return-id="start-games-shortcut"
            onClick={handleOpenMathGames}
            type="button"
          >
            <Gamepad2 size={20} />
            <span>Zagraj w matematykę</span>
            <small>Gry E8</small>
            <ArrowRight size={16} />
          </button>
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
