'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  BookmarkCheck,
  CheckCircle2,
  Flame,
  Gamepad2,
  Lock,
  Play,
  RotateCcw,
  ScrollText,
  Timer,
  Trophy,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { LANGUAGE_SURFER_GAME_ID } from '../../data/games/languageGames';
import { getLessonAttempt, MATH_LESSON_1_1 } from '../../data/mathLessonMock';
import { computeDailyGoalProgress } from '../../lib/gamification';
import { getLumiCompanionMessage } from '../../lib/lumiCopy';
import { getWarsawPlayerDay } from '../../lib/playerDay';
import { contentRegistry, useSubjectContent } from '../../services/content/contentRegistry';
import { fetchLiveOpsConfig, type LiveOpsConfig } from '../../services/content/liveOpsService';
import { SURFER_GAME_ID } from '../../types/gameRecords';
import type { GamesReturnContext, OpenGamesHandler } from '../layout/gameNavigation';
import { useReturnFocus } from '../layout/useReturnFocus';
import { LumiMascot } from '../mascot/LumiMascot';
import { JasneLogo } from '../brand/JasneLogo';
import { TactileButton } from '../ui/TactileButton';
import { DailyChallengesCard } from './DailyChallengesCard';
import { StartStreakPanel } from './StartStreakPanel';
import { ExamCountdownCard } from '../exam/ExamCountdownCard';

export interface StartViewProps {
  onOpenGames?: OpenGamesHandler;
  returnContext?: GamesReturnContext | null;
  onReturnContextRestored?: () => void;
}

const SUBJECT_SHORT_LABEL = {
  math: 'Matma',
  polish: 'Polski',
  english: 'Angielski',
} as const;

export function StartView({
  onOpenGames,
  returnContext,
  onReturnContextRestored,
}: StartViewProps = {}) {
  const {
    state,
    hasStudentAccount,
    setActiveTab,
    openLessonTheory,
    startLessonTasks,
    startPracticeSession,
    setFormulasOpen,
    playSound,
  } = useAppState();
  useSubjectContent(state.activeSubject);

  useReturnFocus(returnContext, onReturnContextRestored);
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
  const completed = state.completedLessonIds.includes(lesson.id);
  const reviewCount = state.mistakeBank.length + state.savedTasks.length;
  const accuracy = state.accuracyPointsPossible
    ? Math.round((state.accuracyPointsEarned / state.accuracyPointsPossible) * 100)
    : null;

  const lessonInProgress = hasPausedTasks || hasPausedTheory;
  const lessonAction = lessonInProgress ? 'Wznów lekcję' : completed ? 'Powtórz materiał' : 'Otwórz lekcję';
  const lumiBanner = getLumiCompanionMessage(state, goal.percent);
  const subjectShortLabel = SUBJECT_SHORT_LABEL[state.activeSubject];

  const handleResumeOrOpenRecommendedLesson = () => {
    if (state.hearts <= 0 && !isStarter) openLessonTheory(lesson.id, completed);
    else if (hasPausedTasks && !hasPausedTheory) startLessonTasks(lesson.id);
    else openLessonTheory(lesson.id, completed);
  };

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

  const handleOpenSurferRound = () => {
    playSound('tap');
    const surferGameId =
      state.activeSubject === 'math'
        ? SURFER_GAME_ID
        : LANGUAGE_SURFER_GAME_ID[state.activeSubject];
    if (onOpenGames) {
      onOpenGames(
        { mode: 'game', gameId: surferGameId, sourceTab: 'start' },
        { returnFocusId: 'start-next-step-cta' }
      );
      return;
    }
    setActiveTab('games');
  };

  const handleOpenMistakes = () => {
    playSound('tap');
    const started = startPracticeSession('bank', 'all');
    if (!started && state.hearts > 0) {
      setActiveTab('vault');
    }
  };

  const nextStep = lessonInProgress
    ? {
        cta: 'Wznów lekcję',
        title: lesson.title,
        subtitle: 'Masz rozpoczętą lekcję — dokończ ją od miejsca, w którym skończyłeś.',
        icon: Play,
        onAction: handleResumeOrOpenRecommendedLesson,
      }
    : state.mistakeBank.length > 0
      ? {
          cta: `Powtórz błędy (${state.mistakeBank.length})`,
          title: 'Szybka poprawa zadań z Banku błędów',
          subtitle: 'Zamień wcześniejsze potknięcia w pewne punkty przed E8.',
          icon: RotateCcw,
          onAction: handleOpenMistakes,
        }
      : {
          cta: 'Zagraj rundę w Surferze',
          title: `Surfer E8 · ${subjectShortLabel}`,
          subtitle: `Krótka rozgrzewka (${subjectShortLabel}) bez utraty serc.`,
          icon: Gamepad2,
          onAction: handleOpenSurferRound,
        };

  const NextStepIcon = nextStep.icon;

  const rewardedGamesToday = Object.keys(state.rewardLedger).filter((key) =>
    key.startsWith(`${state.currentPlayerDay}:game_reward:`)
  ).length;
  const gamesPlayedTodayCount = Object.values(state.gameStats.records).filter(
    (rec) =>
      rec.lastPlayedAt !== null &&
      getWarsawPlayerDay(new Date(rec.lastPlayedAt)) === state.currentPlayerDay
  ).length;
  const gameChallengeProgress = state.dailyChallenges.reduce(
    (max, ch) => (ch.kind === 'complete_game_round' ? Math.max(max, ch.current) : max),
    0
  );
  const gamesToday = Math.max(
    rewardedGamesToday,
    gamesPlayedTodayCount,
    gameChallengeProgress
  );
  const challengesDoneToday = state.dailyChallenges.filter(
    (ch) => ch.current >= ch.target || ch.claimed
  ).length;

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

      {/* Guided learning flow: Następny krok + podsumowanie dnia */}
      <section
        aria-labelledby="start-next-step-heading"
        className="study-panel space-y-3 p-4 sm:px-5 sm:py-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/15 text-[var(--accent-text)]"
              aria-hidden="true"
            >
              <NextStepIcon size={19} />
            </span>
            <div className="min-w-0">
              <p
                id="start-next-step-heading"
                className="text-xs font-extrabold font-display text-[var(--accent-text)]"
              >
                Następny krok
              </p>
              <p className="mt-0.5 text-sm sm:text-base font-extrabold text-[var(--text-primary)] [overflow-wrap:anywhere]">
                {nextStep.title}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {nextStep.subtitle}
              </p>
            </div>
          </div>

          <TactileButton
            id="start-next-step-cta"
            variant="primary"
            size="sm"
            onClick={nextStep.onAction}
            className="w-full sm:w-auto shrink-0"
          >
            <NextStepIcon size={15} aria-hidden="true" />
            <span>{nextStep.cta}</span>
          </TactileButton>
        </div>

        <div
          role="region"
          aria-label="Podsumowanie dzisiejszej aktywności"
          className="flex flex-wrap items-center gap-1.5 sm:gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs font-bold tabular-nums"
        >
          <span className="mr-0.5 text-[var(--text-secondary)]">Dziś:</span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[var(--text-primary)]">
            <Gamepad2 size={13} className="text-[var(--accent-text)]" aria-hidden="true" />
            Gry: {gamesToday}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[var(--text-primary)]">
            <CheckCircle2 size={13} className="text-[var(--success-text)]" aria-hidden="true" />
            Zadania: {state.dailyTasksChecked}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[var(--text-primary)]">
            <Trophy size={13} className="text-[var(--accent-text)]" aria-hidden="true" />
            Wyzwania: {challengesDoneToday}/{state.dailyChallenges.length}
          </span>
        </div>
      </section>

      {liveOps?.bannerEnabled && (liveOps.bannerTitlePl || liveOps.bannerBodyPl) && (
        <section
          aria-label="Komunikat egzaminacyjny"
          className="study-panel flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs sm:text-sm"
        >
          <div className="min-w-0">
            {liveOps.bannerTitlePl && (
              <p className="font-extrabold text-[var(--accent-text)]">
                {liveOps.bannerTitlePl}
              </p>
            )}
            {liveOps.bannerBodyPl && (
              <p className="text-[var(--text-secondary)]">{liveOps.bannerBodyPl}</p>
            )}
          </div>
        </section>
      )}

      <ExamCountdownCard
        variant="compact"
        examDateIso={liveOps?.examDateIso}
        onOpenExam={() => {
          playSound('tap');
          setActiveTab('exam');
        }}
      />

      <section aria-labelledby="start-lesson" className="study-feature grid gap-3.5 p-4 sm:gap-5 sm:p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,36%)] sm:items-center">
        <div className="study-board study-lesson-art hidden sm:flex min-h-24 items-center justify-center sm:order-last sm:self-stretch" aria-hidden="true">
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
            onClick={handleResumeOrOpenRecommendedLesson}
            className="w-full sm:w-auto"
          >
            {requiresAccount ? <Lock size={17} aria-hidden="true" /> : <Play size={17} />}
            {requiresAccount ? 'Odblokuj lekcję' : lessonAction}
          </TactileButton>
        </div>
      </section>

      <StartStreakPanel />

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
            <span>{isMath ? 'Zagraj w matematykę' : state.activeSubject === 'polish' ? 'Zagraj w polski' : 'Zagraj w angielski'}</span>
            <small>{isMath ? 'Gry E8' : 'Gry'}</small>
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
          <button className="study-link" onClick={() => setActiveTab('requirements')} type="button">
            <ScrollText size={20} />
            <span>Wymagania E8</span>
            <small>Terminy, lektury</small>
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <DailyChallengesCard />
    </div>
  );
}
