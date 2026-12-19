'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Flame,
  Gamepad2,
  Lock,
  Play,
  Target,
  Timer,
  Trophy,
} from 'lucide-react';
import { isLessonFreeToOpen, useAppState } from '../../context/AppStateContext';
import { getLessonAttempt } from '../../data/mathLessonMock';
import { computeDailyGoalProgress } from '../../lib/gamification';
import { triggerHaptic } from '../../lib/haptics';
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

/**
 * Akcent przedmiotu dla karty „Następny krok” (ta sama konwencja co onboarding:
 * matematyka żółta, polski różowa, angielski zielona).
 */
const SUBJECT_TONE: Record<SubjectId, string> = {
  math: '[--subj:var(--accent-primary)] [--subj-edge:var(--accent-primary-edge)] [--subj-text:var(--accent-text)]',
  polish: '[--subj:var(--danger)] [--subj-edge:var(--danger-edge)] [--subj-text:var(--danger-text)]',
  english: '[--subj:var(--success)] [--subj-edge:var(--success-edge)] [--subj-text:var(--success-text)]',
};

/**
 * Wspólny język Tactile 3D ekranu Start: obrys 2 px, twarda dolna krawędź
 * i miękki cień otoczenia. Kolory krawędzi i cienia zależą od motywu
 * (zmienne `--start-edge` i `--start-ambient` ustawiane na korzeniu widoku).
 */
const PANEL = 'rounded-[22px] bg-[var(--bg-surface)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_5px_0_0_var(--start-edge,var(--border-3d-edge)),0_18px_30px_-20px_var(--start-ambient,rgb(0_0_0/0.45))]';
const ICON_TILE = 'grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-text)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_3px_0_0_var(--start-edge,var(--border-3d-edge))]';
const SECTION_TITLE =
  'font-display text-base sm:text-lg font-extrabold tracking-[-0.015em] text-[var(--text-primary)]';
const QUICK_TILE = 'grid w-full min-h-[64px] grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-3 rounded-2xl bg-[var(--bg-surface)] px-3 py-2.5 text-left touch-manipulation select-none cursor-pointer shadow-[inset_0_0_0_2px_var(--border-subtle),0_4px_0_0_var(--start-edge,var(--border-3d-edge))] transition-[background-color,box-shadow,translate] duration-100 hover:bg-[var(--bg-elevated)] active:translate-y-[3px] active:shadow-[inset_0_0_0_2px_var(--border-subtle),0_1px_0_0_var(--start-edge,var(--border-3d-edge))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:active:translate-y-0';
const CHUNKY_TRACK =
  'h-3 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_1.5px_var(--border-subtle),inset_0_2px_3px_rgb(0_0_0/0.22)]';
const CHUNKY_FILL =
  'h-full rounded-full shadow-[inset_0_-3px_0_0_rgb(0_0_0/0.16),inset_0_2px_0_0_rgb(255_255_255/0.32)] transition-[width] duration-500 motion-reduce:transition-none';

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
    ? 'Dobieram Ci kolejny krok'
    : requiresAccount
      ? 'Załóż konto i odblokuj dział'
      : hasPausedTasks && !hasPausedTheory
        ? 'Wracasz dokładnie do zadania'
        : hasPausedTheory
          ? 'Karty teorii czekają na finał'
          : completed
            ? 'Czas na szybką powtórkę'
            : 'Jeden krok na dziś wystarczy';

  const heroCtaLabel = !hasSubjectLesson
    ? subjectContentLoading
      ? 'Ładuję lekcję…'
      : 'Przejdź do działów'
    : requiresAccount
      ? 'Odblokuj lekcję'
      : lessonAction;

  /** Dźwięk i haptyka dotknięcia dla skrótów ekranu Start. */
  const tapFeedback = () => {
    playSound('tap');
    triggerHaptic('tap');
  };

  const handleHeroPrimaryAction = () => {
    if (!hasSubjectLesson) {
      if (subjectContentLoading) return;
      tapFeedback();
      if (onNavigateLearn && fallbackChapter) {
        onNavigateLearn(fallbackChapter.chapterId);
      } else {
        setActiveTab('learn');
      }
      return;
    }

    triggerHaptic('tap');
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
    tapFeedback();
    setActiveTab(destination);
  };

  const handleOpenMathGames = () => {
    tapFeedback();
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
    tapFeedback();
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

  const openTab = (tab: 'vault' | 'exam' | 'ranking' | 'requirements') => {
    triggerHaptic('tap');
    setActiveTab(tab);
  };

  const activityStats = [
    {
      label: 'Gry',
      value: String(gamesToday),
      icon: <Gamepad2 size={15} className="shrink-0 text-[var(--accent-text)]" aria-hidden="true" />,
    },
    {
      label: 'Zadania',
      value: String(state.dailyTasksChecked),
      icon: <CheckCircle2 size={15} className="shrink-0 text-[var(--success-text)]" aria-hidden="true" />,
    },
    {
      label: 'Wyzwania',
      value: `${challengesDoneToday}/${state.dailyChallenges.length}`,
      icon: <Trophy size={15} className="shrink-0 text-[var(--accent-text)]" aria-hidden="true" />,
    },
  ];

  const goalPercent = Math.min(100, Math.max(0, goal.percent));
  const goalDone = goal.percent >= 100;

  return (
    <div className="flex flex-col gap-4 min-[390px]:gap-5 sm:gap-6 [--start-edge:var(--border-3d-edge)] [--start-ambient:rgb(92_74_24/0.2)] dark:[--start-edge:color-mix(in_srgb,var(--border-subtle)_72%,var(--bg-canvas))] dark:[--start-ambient:rgb(0_0_0/0.6)]">
      <header className="min-w-0 space-y-1">
        <JasneLogo
          size="sm"
          animated="subtle"
          interactive
          onClick={() => playSound('tap')}
          className="lg:hidden"
        />
        <h1 className="page-heading [overflow-wrap:anywhere]">
          {state.totalTasksSolved > 0 ? 'Miło Cię widzieć' : 'Cześć'}, {state.nickname}!
        </h1>
      </header>

      {/* Tier 1: bilet „Następny krok”. Jedyny dominujący element i jedyny główny CTA nad linią zgięcia. */}
      <section
        aria-labelledby="start-lesson"
        data-subject={state.activeSubject}
        className={`relative -mt-1 overflow-hidden rounded-[26px] ${SUBJECT_TONE[state.activeSubject]} bg-[linear-gradient(180deg,color-mix(in_srgb,var(--subj)_14%,var(--bg-surface))_0%,var(--bg-surface)_62%)] shadow-[inset_0_0_0_2px_var(--subj),inset_0_4px_0_0_rgb(255_255_255/0.07),0_8px_0_0_var(--subj-edge),0_26px_40px_-22px_color-mix(in_srgb,var(--subj)_60%,transparent)] ${
          playWelcome ? 'welcome-entrance' : ''
        }`}
      >
        <div className="grid gap-4 p-3.5 min-[390px]:p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,34%)] sm:gap-6 sm:p-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-xl bg-[var(--bg-canvas)]/70 py-1 pl-1 pr-2.5 text-xs font-extrabold font-display text-[var(--text-primary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                <SubjectBadgeSvg subject={state.activeSubject} size={22} className="shrink-0" />
                <span className="min-[360px]:hidden">{subjectShortLabel}</span>
                <span className="hidden min-[360px]:inline">{subjectFullLabel}</span>
              </span>
              <span className="inline-flex min-w-0 items-center rounded-xl px-2 py-1 text-xs font-bold text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
                <span className="truncate">{heroChapterLabel}</span>
              </span>
              <span
                className={`ml-auto shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-extrabold font-display ${
                  completed
                    ? 'bg-[var(--success)]/15 text-[var(--success-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--success)_55%,transparent)]'
                    : requiresAccount || !hasSubjectLesson
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]'
                      : 'bg-[color-mix(in_srgb,var(--subj)_20%,transparent)] text-[var(--subj-text)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--subj)_60%,transparent)]'
                }`}
              >
                {heroStatusBadge}
              </span>
            </div>

            <h2
              id="start-lesson"
              className="mt-3 font-display text-[1.3125rem] leading-[1.18] min-[390px]:text-[1.4375rem] sm:text-[1.75rem] font-extrabold tracking-[-0.025em] text-balance text-[var(--text-primary)] [overflow-wrap:anywhere]"
            >
              {heroTitle}
            </h2>

            <p className="mt-1 text-sm leading-snug text-[var(--text-secondary)] line-clamp-2">
              {heroSubtitle}
            </p>

            {/* Lumi jako postać z dialogu gry: krótka wskazówka zamiast akapitu. */}
            <div className="mt-3 min-[390px]:mt-3.5 flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="welcome-orbit size-12 min-[390px]:size-14 shrink-0 overflow-hidden rounded-2xl bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--subj)_60%,transparent),0_3px_0_0_var(--subj-edge)]"
              >
                <LumiMascot mood={lumiBanner.mood} loadout={state.loadout} size="xs" />
              </span>
              <p className="min-w-0 rounded-2xl rounded-bl-md bg-[var(--bg-elevated)] px-2.5 py-2 text-xs min-[390px]:px-3 min-[390px]:text-[13px] font-bold leading-snug text-[var(--text-primary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)] min-[1440px]:rounded-bl-2xl [overflow-wrap:anywhere]">
                <span className="sr-only">Lumi: </span>
                {lumiHeroCue}
              </p>
            </div>
          </div>

          <div
            className="study-board study-lesson-art hidden sm:flex min-h-32 items-center justify-center sm:self-stretch"
            aria-hidden="true"
          >
            <span className="study-board-mark">{boardMarks[0]}</span>
            <span className="study-lesson-symbol">{boardMarks[1]}</span>
            <span className="study-board-mark">{boardMarks[2]}</span>
          </div>
        </div>

        {/* Odcinek biletu: linia perforacji oddziela informację od akcji. */}
        <div className="relative border-t-2 border-dashed border-[color-mix(in_srgb,var(--subj)_45%,transparent)] px-3.5 pt-3.5 pb-4 min-[390px]:px-4 min-[390px]:pt-4 min-[390px]:pb-5 sm:px-6 sm:pb-6">
          <span
            aria-hidden="true"
            className="absolute -top-3 -left-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--subj)]"
          />
          <span
            aria-hidden="true"
            className="absolute -top-3 -right-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--subj)]"
          />
          <TactileButton
            id="start-next-step-cta"
            variant="primary"
            size="lg"
            disabled={!hasSubjectLesson && subjectContentLoading}
            onClick={handleHeroPrimaryAction}
            className="w-full sm:w-auto sm:min-w-[16rem]"
          >
            {requiresAccount ? (
              <Lock size={19} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <Play size={19} strokeWidth={2.5} className="fill-current" aria-hidden="true" />
            )}
            <span>{heroCtaLabel}</span>
          </TactileButton>
        </div>
      </section>

      {/* Tier 2: telemetria. Zegar E8 i licznik dnia w jednym rzędzie HUD. */}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] sm:items-center">
        <ExamCountdownCard
          variant="compact"
          subjectId={state.activeSubject}
          examDateIso={liveOps?.examDateIso}
          onOpenExam={() => {
            triggerHaptic('tap');
            playSound('tap');
            setActiveTab('exam');
          }}
        />

        <div
          role="region"
          aria-label="Podsumowanie dzisiejszej aktywności"
          className={`grid grid-cols-3 divide-x-2 divide-[var(--border-subtle)] ${PANEL}`}
        >
          {activityStats.map((stat) => (
            <p
              key={stat.label}
              className="flex min-w-0 flex-col-reverse items-center justify-center gap-1 px-1.5 py-2.5"
            >
              <span className="text-[11px] font-bold text-[var(--text-secondary)]">{stat.label}</span>
              <span className="inline-flex items-center gap-1.5">
                {stat.icon}
                <span className="font-display text-lg font-extrabold leading-none tabular-nums text-[var(--text-primary)]">
                  {stat.value}
                </span>
              </span>
            </p>
          ))}
        </div>
      </div>

      {liveOps?.bannerEnabled && (liveOps.bannerTitlePl || liveOps.bannerBodyPl) && (
        <section
          aria-label="Komunikat egzaminacyjny"
          className={`${PANEL} px-4 py-3 text-xs sm:text-sm`}
        >
          {liveOps.bannerTitlePl && (
            <p className="font-display font-extrabold text-[var(--accent-text)]">
              {liveOps.bannerTitlePl}
            </p>
          )}
          {liveOps.bannerBodyPl && (
            <p className="mt-0.5 text-[var(--text-secondary)]">{liveOps.bannerBodyPl}</p>
          )}
        </section>
      )}

      {/* Tier 3: panele postępu */}
      <StartStreakPanel />

      <section aria-label="Postępy w nauce" className={`${PANEL} p-4 sm:p-5`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className={ICON_TILE} aria-hidden="true">
              <Timer size={18} strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <h2 className={SECTION_TITLE}>Cel na dziś</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {goalDone ? 'Cel osiągnięty' : goal.caption}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-[var(--bg-elevated)] px-2.5 py-1 font-display text-xs font-extrabold tabular-nums text-[var(--text-primary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
            {state.dailyGoalMinutes} min
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Realizacja celu na dziś"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={goalPercent}
          className={`mt-3.5 ${CHUNKY_TRACK}`}
        >
          <div
            className={`${CHUNKY_FILL} ${goalDone ? 'bg-[var(--success)]' : 'bg-[var(--accent-primary)]'}`}
            style={{ width: `${goalPercent}%` }}
          />
        </div>

        <dl className="mt-4 grid grid-cols-3 divide-x-2 divide-[var(--border-subtle)] rounded-2xl bg-[var(--bg-canvas)]/55 py-2.5 shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
          <div className="min-w-0 px-2 text-center">
            <dt className="text-[11px] sm:text-xs font-bold text-[var(--text-secondary)]">Zadania</dt>
            <dd className="mt-0.5 font-display text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {state.totalTasksSolved}
            </dd>
          </div>
          <div className="min-w-0 px-2 text-center">
            <dt className="text-[11px] sm:text-xs font-bold text-[var(--text-secondary)]">Skuteczność</dt>
            <dd className="mt-0.5 font-display text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {accuracy === null ? 'brak' : `${accuracy}%`}
            </dd>
          </div>
          <div className="min-w-0 px-2 text-center">
            <dt className="text-[11px] sm:text-xs font-bold text-[var(--text-secondary)]">Rekord combo</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 font-display text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
              <Flame size={17} className="text-[var(--combo-fire)]" aria-hidden="true" />
              {state.bestCombo}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="start-mastery-heading" className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className={ICON_TILE} aria-hidden="true">
              <Target size={18} strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <h2 id="start-mastery-heading" className={SECTION_TITLE}>
                Gotowość E8
              </h2>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                {subjectShortLabel}, {masteredChaptersCount}/{totalChaptersCount} działów
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 font-display text-2xl sm:text-[1.75rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums ${
              overallReadiness >= 100 ? 'text-[var(--success-text)]' : 'text-[var(--accent-text)]'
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
          className={CHUNKY_TRACK}
        >
          <div
            className={`${CHUNKY_FILL} ${
              overallReadiness >= 100 ? 'bg-[var(--success)]' : 'bg-[var(--accent-primary)]'
            }`}
            style={{ width: `${overallReadiness}%` }}
          />
        </div>

        <div
          role="list"
          aria-label={`Mapa działów: ${subjectShortLabel}`}
          className={`grid grid-cols-2 min-[360px]:grid-cols-3 sm:grid-cols-4 gap-x-2.5 gap-y-3 pb-1 ${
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
                    : 'bg-[var(--bg-surface)] [--tile-ring:var(--border-subtle)] [--tile-edge:var(--start-edge,var(--border-3d-edge))] hover:bg-[var(--bg-elevated)]';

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
                    className={`flex w-full min-h-[68px] flex-col justify-between gap-1.5 rounded-2xl px-2.5 py-2 text-left touch-manipulation shadow-[inset_0_0_0_2px_var(--tile-ring),0_4px_0_0_var(--tile-edge)] transition-[background-color,box-shadow,translate] duration-100 cursor-pointer select-none active:translate-y-[3px] active:shadow-[inset_0_0_0_2px_var(--tile-ring),0_1px_0_0_var(--tile-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:active:translate-y-0 ${tileStyle} ${
                      locked ? 'opacity-75' : ''
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-1">
                      <span className="grid size-5 place-items-center rounded-md bg-[var(--bg-canvas)]/70 font-display text-[10px] font-extrabold tabular-nums text-[var(--text-secondary)]">
                        {chapter.chapterNumber}
                      </span>
                      {locked ? (
                        <Lock size={13} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                      ) : masteryState === 'mastered' ? (
                        <CheckCircle2 size={15} className="shrink-0 text-[var(--success-text)]" aria-hidden="true" />
                      ) : masteryState === 'in_progress' ? (
                        <Play size={13} className="shrink-0 fill-current text-[var(--accent-text)]" aria-hidden="true" />
                      ) : (
                        <Circle size={13} className="shrink-0 text-[var(--text-secondary)] opacity-60" aria-hidden="true" />
                      )}
                    </span>

                    <span className="w-full truncate font-display text-xs font-extrabold leading-tight text-[var(--text-primary)]">
                      {shortLabel}
                    </span>

                    <span className="flex w-full items-center gap-1.5">
                      <span
                        className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_1px_2px_rgb(0_0_0/0.2)]"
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
                      <span className={`shrink-0 text-[10px] font-bold tabular-nums leading-none ${percentTextClass}`}>
                        {subjectContentLoading && totalCount === 0 ? '…' : `${percent}%`}
                      </span>
                    </span>
                  </button>
                </div>
              );
            }
          )}
        </div>
      </section>

      <section aria-labelledby="start-tools" className="space-y-3.5">
        <h2 id="start-tools" className={SECTION_TITLE}>
          Do ćwiczenia
        </h2>
        <div className="grid grid-cols-1 gap-3 pb-1 sm:grid-cols-2">
          <button
            type="button"
            className={QUICK_TILE}
            data-games-return-id="start-games-shortcut"
            onClick={handleOpenMathGames}
          >
            <QuickActionBadgeSvg kind="games" />
            <QuickTileText
              title={isMath ? 'Zagraj w matematykę' : state.activeSubject === 'polish' ? 'Zagraj w polski' : 'Zagraj w angielski'}
              meta={isMath ? 'Gry E8' : 'Gry'}
            />
          </button>
          <button type="button" className={QUICK_TILE} onClick={() => openTab('vault')}>
            <QuickActionBadgeSvg kind="vault" />
            <QuickTileText title="Powtórki" meta={`Do powtórki: ${reviewCount}`} />
          </button>
          {isMath && (
            <>
              <button type="button" className={QUICK_TILE} onClick={() => openTab('exam')}>
                <QuickActionBadgeSvg kind="mini_exam" />
                <QuickTileText title="Miniarkusz" meta="5 zadań, 15 min" />
              </button>
              <button
                type="button"
                className={QUICK_TILE}
                onClick={() => {
                  tapFeedback();
                  setFormulasOpen(true);
                }}
              >
                <QuickActionBadgeSvg kind="formulas" />
                <QuickTileText title="Wzory E8" />
              </button>
            </>
          )}
          <button type="button" className={QUICK_TILE} onClick={() => openTab('ranking')}>
            <QuickActionBadgeSvg kind="ranking" />
            <QuickTileText title="Ranking E8" meta="Liga" />
          </button>
          <button type="button" className={QUICK_TILE} onClick={() => openTab('requirements')}>
            <QuickActionBadgeSvg kind="requirements" />
            <QuickTileText title="Wymagania E8" meta="Terminy, lektury" />
          </button>
        </div>
      </section>

      <DailyChallengesCard onNavigate={handleChallengeNavigate} />
    </div>
  );
}

function QuickTileText({ title, meta }: { title: string; meta?: string }) {
  return (
    <span className="min-w-0">
      <span className="block font-display text-sm font-extrabold leading-tight text-[var(--text-primary)] [overflow-wrap:anywhere]">
        {title}
      </span>
      {meta && (
        <span className="mt-0.5 block text-xs leading-tight text-[var(--text-secondary)] [overflow-wrap:anywhere]">
          {meta}
        </span>
      )}
    </span>
  );
}
