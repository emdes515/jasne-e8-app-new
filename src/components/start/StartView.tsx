'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Flame,
  Gamepad2,
  Lock,
  Lightbulb,
  Play,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { isLessonFreeToOpen, useAppState } from '../../context/AppStateContext';
import { getLessonAttempt } from '../../data/mathLessonMock';
import { computeDailyGoalProgress } from '../../lib/gamification';
import { getLumiCompanionMessage } from '../../lib/lumiCopy';
import { getWarsawPlayerDay } from '../../lib/playerDay';
import { contentRegistry, useSubjectContent } from '../../services/content/contentRegistry';
import { fetchLiveOpsConfig, type LiveOpsConfig } from '../../services/content/liveOpsService';
import type { LessonDefinition, SubjectId } from '../../types/domain';
import {
  computeChapterProgress,
  type GamesReturnContext,
  type OpenGamesHandler,
} from '../layout/gameNavigation';
import { useReturnFocus } from '../layout/useReturnFocus';
import { LumiMascot } from '../mascot/LumiMascot';
import { JasneLogo } from '../brand/JasneLogo';
import { SubjectBadgeSvg } from '../brand/SubjectBadgeSvg';
import { TactileButton } from '../ui/TactileButton';
import { QuickActionBadgeSvg } from './QuickActionBadgeSvg';
import { DailyChallengesCard, type ChallengeDestination } from './DailyChallengesCard';
import { StartStreakPanel } from './StartStreakPanel';
import { resumeOrOpenLesson } from './resumeOrOpenLesson';
import { ExamCountdownCard } from '../exam/ExamCountdownCard';

export interface StartViewProps {
  onOpenGames?: OpenGamesHandler;
  onOpenLesson?: (lessonId: string) => void;
  onNavigateLearn?: (chapterId: string) => void;
  returnContext?: GamesReturnContext | null;
  onReturnContextRestored?: () => void;
}

const SUBJECT_SHORT_LABEL: Record<SubjectId, string> = {
  math: 'Matma',
  polish: 'Polski',
  english: 'Angielski',
};

const SUBJECT_FULL_LABEL: Record<SubjectId, string> = {
  math: 'Matematyka',
  polish: 'Język polski',
  english: 'Język angielski',
};

const HERO_BOARD_MARKS: Record<SubjectId, readonly [string, string, string]> = {
  math: ['2³', '½', '√9'],
  polish: ['„ ”', 'Aa', '§'],
  english: ['Hi', 'EN', 'A+'],
};

const CHAPTER_SHORT_LABEL: Record<string, string> = {
  math_ch01: 'Liczby',
  math_ch02: 'Potęgi',
  math_ch03: 'Algebra',
  math_ch04: 'Trójkąty',
  math_ch05: 'Pola i XY',
  math_ch06: 'Bryły',
  math_ch07: 'Statystyka',
  pol_ch01: 'Lektury I',
  pol_ch02: 'Lektury II',
  pol_ch03: 'Mity i lekt.',
  pol_ch04: 'Tekst i styl',
  pol_ch05: 'Gramatyka',
  pol_ch06: 'Składnia',
  pol_ch07: 'Pisanie',
  eng_ch01: 'Czasy',
  eng_ch02: 'Modalne',
  eng_ch03: 'Słownictwo',
  eng_ch04: 'Środki jęz.',
  eng_ch05: 'Czytanie',
  eng_ch06: 'Reakcje',
};

/** Zamienia kropkę rozdzielającą człony opisu na przecinek. Znak mnożenia (`2 · 3`, `a · b`) zostaje. */
function formatLessonSubtitle(subtitle: string): string {
  return subtitle.replace(/(\p{L}{3})\s+·\s+/gu, '$1, ');
}

export function StartView({
  onOpenGames,
  onOpenLesson,
  onNavigateLearn,
  returnContext,
  onReturnContextRestored,
}: StartViewProps = {}) {
  const {
    state,
    hasStudentAccount,
    isLessonSequenceLocked,
    setActiveTab,
    openLessonTheory,
    startLessonTasks,
    setFormulasOpen,
    playSound,
  } = useAppState();
  const {
    chapters,
    lessons: subjectLessons,
    loading: subjectContentLoading,
  } = useSubjectContent(state.activeSubject);

  useReturnFocus(returnContext, onReturnContextRestored);
  const goal = computeDailyGoalProgress(state);
  const isMath = state.activeSubject === 'math';
  const lesson = contentRegistry.getRecommendedLesson(state, state.activeSubject);
  const hasSubjectLesson =
    lesson.subjectId === state.activeSubject && subjectLessons.length > 0;
  const requiresAccount =
    hasSubjectLesson && !isLessonFreeToOpen(lesson.id) && !hasStudentAccount;
  const hasPausedTasks = hasSubjectLesson && Boolean(getLessonAttempt(state, lesson.id));
  const hasPausedTheory = hasSubjectLesson && Boolean(state.theoryCards?.[lesson.id]);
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
  const completed = hasSubjectLesson && state.completedLessonIds.includes(lesson.id);
  const reviewCount = state.mistakeBank.length + state.savedTasks.length;
  const accuracy = state.accuracyPointsPossible
    ? Math.round((state.accuracyPointsEarned / state.accuracyPointsPossible) * 100)
    : null;

  const lessonInProgress = hasPausedTasks || hasPausedTheory;
  const lessonAction = lessonInProgress
    ? 'Wznów lekcję'
    : completed
      ? 'Powtórz materiał'
      : 'Otwórz lekcję';
  const lumiBanner = getLumiCompanionMessage(state, goal.percent);
  const subjectShortLabel = SUBJECT_SHORT_LABEL[state.activeSubject];
  const subjectFullLabel = SUBJECT_FULL_LABEL[state.activeSubject];
  const boardMarks = HERO_BOARD_MARKS[state.activeSubject];

  const fallbackChapter = chapters[0];
  const heroChapterNumber = hasSubjectLesson
    ? lesson.chapterNumber
    : (fallbackChapter?.chapterNumber ?? 1);
  const heroChapterMeta =
    chapters.find((c) => c.chapterNumber === heroChapterNumber) ?? fallbackChapter;
  const heroChapterLabel = heroChapterMeta
    ? (CHAPTER_SHORT_LABEL[heroChapterMeta.chapterId] ?? `Dział ${heroChapterNumber}`)
    : `Dział ${heroChapterNumber}`;

  const heroTitle = hasSubjectLesson
    ? lesson.title
    : (fallbackChapter?.title ?? `Polecana lekcja (${subjectShortLabel})`);
  const heroSubtitle = hasSubjectLesson
    ? (requiresAccount
        ? 'Wymaga bezpłatnego konta ucznia'
        : formatLessonSubtitle(lesson.subtitle))
    : subjectContentLoading
      ? `Ładuję lekcję: ${subjectFullLabel.toLowerCase()}`
      : (fallbackChapter?.subtitle ?? 'Wybierz dział na mapie');

  const heroStatusBadge = !hasSubjectLesson
    ? subjectContentLoading
      ? 'Ładowanie'
      : 'Mapa działów'
    : lessonInProgress
      ? 'W trakcie'
      : requiresAccount
        ? 'Konto ucznia'
        : completed
          ? 'Powtórka'
          : 'Następny krok';

  const lumiHeroCue = !hasSubjectLesson
    ? 'Lumi: Dobieram Ci kolejny krok'
    : requiresAccount
      ? 'Lumi: Załóż konto i odblokuj dział'
      : hasPausedTasks && !hasPausedTheory
        ? 'Lumi: Wracasz dokładnie do zadania'
        : hasPausedTheory
          ? 'Lumi: Karty teorii czekają na finał'
          : completed
            ? 'Lumi: Czas na szybką powtórkę'
            : 'Lumi: Jeden krok na dziś wystarczy';

  const heroCtaLabel = !hasSubjectLesson
    ? subjectContentLoading
      ? 'Ładuję lekcję…'
      : 'Przejdź do działów'
    : requiresAccount
      ? 'Odblokuj lekcję'
      : lessonAction;

  const handleHeroPrimaryAction = () => {
    if (!hasSubjectLesson) {
      if (subjectContentLoading) return;
      playSound('tap');
      if (onNavigateLearn && fallbackChapter) {
        onNavigateLearn(fallbackChapter.chapterId);
      } else {
        setActiveTab('learn');
      }
      return;
    }

    resumeOrOpenLesson({
      lessonId: lesson.id,
      hearts: state.hearts,
      hasPausedTasks,
      hasPausedTheory,
      lessonCompleted: completed,
      openLessonTheory,
      startLessonTasks,
    });
  };

  const handleChallengeNavigate = (destination: ChallengeDestination) => {
    if (destination === 'games') {
      handleOpenMathGames();
      return;
    }
    playSound('tap');
    setActiveTab(destination);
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

  const chapterMastery = chapters.map((chapter) => {
    const chapterLessons = contentRegistry.getLessonsForChapter(
      state.activeSubject,
      chapter.chapterId
    );
    const summary = computeChapterProgress(
      chapterLessons.map((item) => item.id),
      state.completedLessonIds
    );
    const pausedLesson = chapterLessons.find(
      (item) =>
        Boolean(getLessonAttempt(state, item.id)) ||
        Boolean(state.theoryCards?.[item.id])
    );
    const nextLesson =
      pausedLesson ??
      chapterLessons.find((item) => !state.completedLessonIds.includes(item.id)) ??
      chapterLessons[0];
    const locked = Boolean(nextLesson && isLessonSequenceLocked(nextLesson.id));
    const masteryState: 'mastered' | 'in_progress' | 'untouched' =
      summary.status === 'completed'
        ? 'mastered'
        : summary.status === 'in_progress' || Boolean(pausedLesson)
          ? 'in_progress'
          : 'untouched';

    return {
      chapter,
      shortLabel: CHAPTER_SHORT_LABEL[chapter.chapterId] ?? chapter.title,
      nextLesson,
      masteryState,
      percent: summary.percent,
      totalCount: summary.totalCount,
      locked,
      statusLabel: locked
        ? 'Zablokowany'
        : masteryState === 'mastered'
          ? 'Opanowany'
          : masteryState === 'in_progress'
            ? 'W trakcie'
            : 'Nierozpoczęty',
    };
  });

  const masteredChaptersCount = chapterMastery.filter(
    (item) => item.masteryState === 'mastered'
  ).length;
  const totalChaptersCount = chapterMastery.length;
  const overallReadiness =
    totalChaptersCount > 0
      ? Math.round(
          chapterMastery.reduce((sum, item) => sum + item.percent, 0) /
            totalChaptersCount
        )
      : 0;

  const handleOpenChapter = (
    chapterId: string,
    nextLesson: LessonDefinition | undefined
  ) => {
    playSound('tap');
    try {
      window.localStorage.setItem(
        `jasne-e8:selected-chapter:${state.activeSubject}`,
        chapterId
      );
    } catch {
      /* Storage is optional. */
    }

    // Zamknięty dział otwieramy na ścieżce: tam jest powód blokady i przejście do Pro.
    if (!nextLesson || isLessonSequenceLocked(nextLesson.id)) {
      if (onNavigateLearn) {
        onNavigateLearn(chapterId);
      } else {
        setActiveTab('learn');
      }
      return;
    }

    if (onOpenLesson) {
      onOpenLesson(nextLesson.id);
      return;
    }

    resumeOrOpenLesson({
      lessonId: nextLesson.id,
      hearts: state.hearts,
      hasPausedTasks: Boolean(getLessonAttempt(state, nextLesson.id)),
      hasPausedTheory: Boolean(state.theoryCards?.[nextLesson.id]),
      lessonCompleted: state.completedLessonIds.includes(nextLesson.id),
      openLessonTheory,
      startLessonTasks,
    });
  };

  return (
    <div className="space-y-4 lg:space-y-4">
      <header className={playWelcome ? 'welcome-header welcome-entrance' : 'welcome-header'}>
        <div className="min-w-0 space-y-1.5">
          <JasneLogo
            size="sm"
            animated="subtle"
            interactive
            onClick={() => playSound('tap')}
            className="lg:hidden mb-0.5"
          />
          <h1 className="page-heading [overflow-wrap:anywhere]">
            {state.totalTasksSolved > 0 ? 'Miło Cię widzieć' : 'Cześć'}, {state.nickname}!
          </h1>
          {/* Speech bubble visible on mobile/tablet where Lumi sits in this header (on >=1440px Lumi + speech bubble live in DesktopCompanionPanel) */}
          <p className="min-[1440px]:hidden inline-block rounded-2xl rounded-tl-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)] leading-snug max-w-md">
            {lumiBanner.message}
          </p>
        </div>
        <div className="welcome-orbit min-[1440px]:hidden" aria-hidden="true">
          <span className="welcome-track" />
          <Zap aria-hidden="true" className="welcome-spark h-4 w-4" />
          <LumiMascot
            mood={lumiBanner.mood}
            loadout={state.loadout}
            size="sm"
          />
        </div>
      </header>

      {/* Tier 1: Jedyny główny Hero następnego kroku (Tactile 3D, nad linią zgięcia na 320x568 i 390x844) */}
      <section
        aria-labelledby="start-lesson"
        data-subject={state.activeSubject}
        className="relative overflow-hidden rounded-[22px] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--accent-primary)_68%,var(--border-subtle)),0_5px_0_0_color-mix(in_srgb,var(--accent-primary-edge)_82%,var(--border-3d-edge)),0_14px_28px_-12px_color-mix(in_srgb,var(--accent-primary)_26%,transparent)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(115%_85%_at_95%_0%,color-mix(in_srgb,var(--accent-primary)_16%,transparent),transparent_62%)]"
        />

        <div className="relative z-10 grid gap-3.5 sm:gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,33%)] sm:items-center">
          <div className="study-board study-lesson-art hidden sm:flex min-h-28 items-center justify-center sm:order-last sm:self-stretch" aria-hidden="true">
            <span className="study-board-mark">{boardMarks[0]}</span>
            <span className="study-lesson-symbol" aria-hidden="true">{boardMarks[1]}</span>
            <span className="study-board-mark">{boardMarks[2]}</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <SubjectBadgeSvg subject={state.activeSubject} size={24} className="shrink-0" />
                <span className="text-xs font-extrabold font-display text-[var(--text-primary)] truncate">
                  <span className="min-[360px]:hidden">{subjectShortLabel}</span>
                  <span className="hidden min-[360px]:inline">{subjectFullLabel}</span>
                </span>
                <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                  {heroChapterLabel}
                </span>
              </div>

              <span
                className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-extrabold font-display ${
                  completed
                    ? 'bg-[var(--success)]/15 text-[var(--success-text)]'
                    : requiresAccount || !hasSubjectLesson
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      : 'bg-[var(--accent-primary)]/18 text-[var(--accent-text)]'
                }`}
              >
                {heroStatusBadge}
              </span>
            </div>

            <h2
              id="start-lesson"
              className="mt-2.5 font-display text-lg min-[390px]:text-xl sm:text-2xl font-extrabold tracking-tight text-pretty text-[var(--text-primary)] [overflow-wrap:anywhere]"
            >
              {heroTitle}
            </h2>

            <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-snug line-clamp-2">
              {heroSubtitle}
            </p>

            <p className="mt-2 flex items-start gap-1.5 text-[11px] sm:text-xs font-bold text-[var(--accent-text)] leading-snug">
              <Lightbulb size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{lumiHeroCue}</span>
            </p>

            <TactileButton
              id="start-next-step-cta"
              variant="primary"
              size="md"
              disabled={!hasSubjectLesson && subjectContentLoading}
              onClick={handleHeroPrimaryAction}
              className="mt-3.5 w-full sm:w-auto"
            >
              {requiresAccount ? (
                <Lock size={17} aria-hidden="true" />
              ) : (
                <Play size={17} aria-hidden="true" />
              )}
              <span>{heroCtaLabel}</span>
            </TactileButton>
          </div>
        </div>
      </section>

      {/* Tier 2: Lekki pasek telemetrii (zegar E8 + aktywność z dziś, bez ciężkiego boksa) */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <ExamCountdownCard
          variant="compact"
          subjectId={state.activeSubject}
          examDateIso={liveOps?.examDateIso}
          onOpenExam={() => {
            playSound('tap');
            setActiveTab('exam');
          }}
        />

        <div
          role="region"
          aria-label="Podsumowanie dzisiejszej aktywności"
          className="flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]"
        >
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)]/80 bg-[var(--bg-elevated)]/65 px-2.5 py-1.5 text-[var(--text-primary)]">
            <Gamepad2 size={13} className="text-[var(--accent-text)] shrink-0" aria-hidden="true" />
            <span>Gry: {gamesToday}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)]/80 bg-[var(--bg-elevated)]/65 px-2.5 py-1.5 text-[var(--text-primary)]">
            <CheckCircle2 size={13} className="text-[var(--success-text)] shrink-0" aria-hidden="true" />
            <span>Zadania: {state.dailyTasksChecked}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)]/80 bg-[var(--bg-elevated)]/65 px-2.5 py-1.5 text-[var(--text-primary)]">
            <Trophy size={13} className="text-[var(--accent-text)] shrink-0" aria-hidden="true" />
            <span>Wyzwania: {challengesDoneToday}/{state.dailyChallenges.length}</span>
          </span>
        </div>
      </div>

      {liveOps?.bannerEnabled && (liveOps.bannerTitlePl || liveOps.bannerBodyPl) && (
        <section
          aria-label="Komunikat egzaminacyjny"
          className="rounded-2xl border border-[var(--border-subtle)]/80 bg-[var(--bg-surface)]/75 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs sm:text-sm"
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

      {/* Tier 3: Podporządkowane panele wtórne i otwarte sekcje */}
      <StartStreakPanel />

      <section
        aria-label="Postępy w nauce"
        className="rounded-2xl border border-[var(--border-subtle)]/75 bg-[var(--bg-surface)]/65 p-3.5 sm:px-5 sm:py-4"
      >
        <div className="flex justify-between gap-3 text-sm font-semibold">
          <h2>Cel na dziś</h2>
          <span className="text-[var(--text-secondary)]">{state.dailyGoalMinutes} min</span>
        </div>
        <progress className="study-progress my-2" aria-label="Realizacja celu na dziś" value={goal.percent} max={100} />
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">{goal.percent >= 100 ? 'Cel osiągnięty' : goal.caption}</p>
        <dl className="mt-3.5 grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)]/80 pt-3.5 sm:gap-4">
          <div><dt className="text-xs sm:text-sm text-[var(--text-secondary)]">Zadania</dt><dd className="study-stat">{state.totalTasksSolved}</dd></div>
          <div><dt className="text-xs sm:text-sm text-[var(--text-secondary)]">Skuteczność</dt><dd className="study-stat">{accuracy === null ? 'brak' : `${accuracy}%`}</dd></div>
          <div><dt className="text-xs sm:text-sm text-[var(--text-secondary)]">Rekord combo</dt><dd className="study-stat inline-flex items-center gap-1"><Flame size={16} className="text-[var(--combo-fire)]" />{state.bestCombo}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="start-mastery-heading" className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="grid size-8 shrink-0 place-items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-text)]"
              aria-hidden="true"
            >
              <Target size={16} />
            </span>
            <div className="min-w-0">
              <h2
                id="start-mastery-heading"
                className="text-base font-extrabold font-display text-[var(--text-primary)]"
              >
                Gotowość E8
              </h2>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                {subjectShortLabel}, {masteredChaptersCount}/{totalChaptersCount} działów
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 font-display text-lg sm:text-xl font-extrabold leading-none tabular-nums ${
              overallReadiness >= 100
                ? 'text-[var(--success-text)]'
                : 'text-[var(--accent-text)]'
            }`}
          >
            {overallReadiness}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-label={`Ogólna gotowość E8 (${subjectShortLabel})`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={overallReadiness}
          className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)] shadow-[inset_0_0_0_1px_var(--border-subtle),inset_0_1px_2px_rgb(0_0_0/0.2)]"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${
              overallReadiness >= 100
                ? 'bg-[var(--success)]'
                : 'bg-[var(--accent-primary)]'
            }`}
            style={{ width: `${overallReadiness}%` }}
          />
        </div>

        <div
          role="list"
          aria-label={`Mapa działów: ${subjectShortLabel}`}
          className={`grid grid-cols-2 min-[360px]:grid-cols-3 sm:grid-cols-4 gap-x-2 gap-y-2.5 pb-[3px] ${
            totalChaptersCount === 6 ? 'lg:grid-cols-6' : 'lg:grid-cols-7'
          }`}
        >
          {chapterMastery.map(
            ({
              chapter,
              shortLabel,
              nextLesson,
              masteryState,
              percent,
              totalCount,
              locked,
              statusLabel,
            }) => {
              const tileStyle =
                masteryState === 'mastered'
                  ? 'bg-[var(--success)]/14 [--tile-ring:var(--success)] [--tile-edge:var(--success-edge)] hover:bg-[var(--success)]/20'
                  : masteryState === 'in_progress'
                    ? 'bg-[var(--accent-primary)]/14 [--tile-ring:var(--accent-primary)] [--tile-edge:var(--accent-primary-edge)] hover:bg-[var(--accent-primary)]/22'
                    : 'bg-[var(--bg-surface)] [--tile-ring:var(--border-subtle)] [--tile-edge:var(--border-3d-edge)] hover:[--tile-ring:var(--border-control)]';

              const barFillStyle =
                masteryState === 'mastered'
                  ? 'w-full bg-[var(--success)]'
                  : masteryState === 'in_progress'
                    ? 'bg-[var(--accent-primary)]'
                    : 'w-0';

              const percentTextClass =
                masteryState === 'mastered'
                  ? 'text-[var(--success-text)]'
                  : masteryState === 'in_progress'
                    ? 'text-[var(--accent-text)]'
                    : 'text-[var(--text-secondary)]';

              return (
                <div key={chapter.chapterId} role="listitem" className="min-w-0">
                  <button
                    type="button"
                    title={chapter.title}
                    aria-label={`${chapter.title}, ${statusLabel}${
                      nextLesson && !locked
                        ? `. Otwórz: ${nextLesson.title}`
                        : '. Przejdź do działu'
                    }`}
                    onClick={() => handleOpenChapter(chapter.chapterId, nextLesson)}
                    className={`flex w-full min-h-[60px] flex-col justify-between gap-1.5 rounded-xl px-2.5 py-2 text-left touch-manipulation shadow-[inset_0_0_0_2px_var(--tile-ring),0_3px_0_0_var(--tile-edge)] transition-[background-color,box-shadow,translate] duration-100 cursor-pointer select-none active:translate-y-[2px] active:shadow-[inset_0_0_0_2px_var(--tile-ring),0_1px_0_0_var(--tile-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:active:translate-y-0 ${tileStyle}`}
                  >
                    <span className="flex w-full items-center justify-between gap-1">
                      <span className="font-display text-[10px] font-extrabold tabular-nums text-[var(--text-secondary)]">
                        {chapter.chapterNumber}
                      </span>
                      {locked ? (
                        <Lock
                          size={12}
                          className="shrink-0 text-[var(--text-secondary)]"
                          aria-hidden="true"
                        />
                      ) : masteryState === 'mastered' ? (
                        <CheckCircle2
                          size={14}
                          className="shrink-0 text-[var(--success-text)]"
                          aria-hidden="true"
                        />
                      ) : masteryState === 'in_progress' ? (
                        <Play
                          size={12}
                          className="shrink-0 fill-current text-[var(--accent-text)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          size={12}
                          className="shrink-0 text-[var(--text-secondary)] opacity-60"
                          aria-hidden="true"
                        />
                      )}
                    </span>

                    <span className="w-full truncate font-display text-[11px] sm:text-xs font-extrabold leading-tight text-[var(--text-primary)]">
                      {shortLabel}
                    </span>

                    <span className="flex w-full items-center gap-1.5">
                      <span
                        className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--bg-canvas)]"
                        aria-hidden="true"
                      >
                        <span
                          className={`block h-full rounded-full ${barFillStyle}`}
                          style={
                            masteryState === 'in_progress'
                              ? { width: `${Math.max(18, percent)}%` }
                              : undefined
                          }
                        />
                      </span>
                      <span
                        className={`shrink-0 text-[10px] font-bold tabular-nums leading-none ${percentTextClass}`}
                      >
                        {subjectContentLoading && totalCount === 0
                          ? '…'
                          : `${percent}%`}
                      </span>
                    </span>
                  </button>
                </div>
              );
            }
          )}
        </div>
      </section>

      <section aria-labelledby="start-tools" className="pt-1">
        <h2 id="start-tools" className="mb-2.5 text-base font-extrabold font-display">Do ćwiczenia</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-[3px] [&>.study-link]:grid-cols-[2.5rem_minmax(0,1fr)_auto_1rem]! [&>.study-link]:py-2! [&>.study-link]:gap-2! [&_small]:text-balance max-[359px]:[&_small]:max-w-20!">
          <button
            className="study-link rounded-xl bg-[var(--bg-surface)] touch-manipulation select-none shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)] transition-[background-color,box-shadow,translate] duration-100 active:translate-y-[2px] active:shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0"
            data-games-return-id="start-games-shortcut"
            onClick={handleOpenMathGames}
            type="button"
          >
            <QuickActionBadgeSvg kind="games" />
            <span>{isMath ? 'Zagraj w matematykę' : state.activeSubject === 'polish' ? 'Zagraj w polski' : 'Zagraj w angielski'}</span>
            <small>{isMath ? 'Gry E8' : 'Gry'}</small>
            <ArrowRight size={16} />
          </button>
          <button className="study-link rounded-xl bg-[var(--bg-surface)] touch-manipulation select-none shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)] transition-[background-color,box-shadow,translate] duration-100 active:translate-y-[2px] active:shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0" onClick={() => setActiveTab('vault')} type="button">
            <QuickActionBadgeSvg kind="vault" />
            <span>Powtórki</span>
            <small>{reviewCount}</small>
            <ArrowRight size={16} />
          </button>
          {isMath && (
            <>
              <button className="study-link rounded-xl bg-[var(--bg-surface)] touch-manipulation select-none shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)] transition-[background-color,box-shadow,translate] duration-100 active:translate-y-[2px] active:shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0" onClick={() => setActiveTab('exam')} type="button">
                <QuickActionBadgeSvg kind="mini_exam" />
                <span>Miniarkusz</span>
                <small>5 zadań, 15 min</small>
                <ArrowRight size={16} />
              </button>
              <button className="study-link rounded-xl bg-[var(--bg-surface)] touch-manipulation select-none shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)] transition-[background-color,box-shadow,translate] duration-100 active:translate-y-[2px] active:shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0" onClick={() => { playSound('tap'); setFormulasOpen(true); }} type="button">
                <QuickActionBadgeSvg kind="formulas" />
                <span>Wzory E8</span>
                <ArrowRight size={16} />
              </button>
            </>
          )}
          <button className="study-link rounded-xl bg-[var(--bg-surface)] touch-manipulation select-none shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)] transition-[background-color,box-shadow,translate] duration-100 active:translate-y-[2px] active:shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0" onClick={() => setActiveTab('ranking')} type="button">
            <QuickActionBadgeSvg kind="ranking" />
            <span>Ranking E8</span>
            <small>Liga</small>
            <ArrowRight size={16} />
          </button>
          <button className="study-link rounded-xl bg-[var(--bg-surface)] touch-manipulation select-none shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)] transition-[background-color,box-shadow,translate] duration-100 active:translate-y-[2px] active:shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0" onClick={() => setActiveTab('requirements')} type="button">
            <QuickActionBadgeSvg kind="requirements" />
            <span>Wymagania E8</span>
            <small>Terminy, lektury</small>
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <DailyChallengesCard onNavigate={handleChallengeNavigate} />
    </div>
  );
}
