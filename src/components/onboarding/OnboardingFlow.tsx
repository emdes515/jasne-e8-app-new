'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Gamepad2,
  Heart,
  LogIn,
  Moon,
  RotateCcw,
  Sun,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  SPRING_BOUNCY,
  SPRING_SNAPPY,
  SPRING_TACTILE,
} from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { soundEngine } from '../../services/audio/soundEngine';
import type {
  DailyGoalMinutes,
  LumiMood,
  NavTabId,
  SubjectId,
} from '../../types/domain';
import { JasneLogo } from '../brand/JasneLogo';
import { SubjectBadgeSvg } from '../brand/SubjectBadgeSvg';
import { LumiMascot } from '../mascot/LumiMascot';
import { BottomSheet } from '../ui/BottomSheet';
import { TactileButton } from '../ui/TactileButton';

const CloudAccountModal = dynamic(
  () => import('../auth/CloudAccountModal').then((module) => module.CloudAccountModal),
  { ssr: false },
);

type StepIndex = 0 | 1 | 2;
type ChallengeStatus = 'idle' | 'wrong' | 'correct';

interface SubjectOption {
  id: SubjectId;
  label: string;
  shortLabel: string;
  scope: string;
  reaction: string;
  mood: LumiMood;
}

interface MiniChallengeOption {
  id: string;
  keycap: 'A' | 'B' | 'C' | 'D';
  label: string;
}

interface MiniChallenge {
  badge: string;
  prompt: string;
  hint: string;
  explanation: string;
  correctOptionId: string;
  options: readonly MiniChallengeOption[];
}

interface DailyGoalOption {
  minutes: DailyGoalMinutes;
  label: string;
  pace: string;
  lessonsLabel: string;
  recommended?: boolean;
}

const STEP_LABELS = [
  'Przedmiot E8',
  'Mini-wyzwanie 15s',
  'Cel i plan',
] as const;

const SUBJECT_OPTIONS: readonly SubjectOption[] = [
  {
    id: 'math',
    label: 'Matematyka',
    shortLabel: 'Matma',
    scope: 'Liczby, potęgi, algebra i geometria',
    reaction:
      'Cześć! Jestem Lumi. Wybrałeś matematykę, rozgrzejmy się w 15-sekundowym wyzwaniu E8!',
    mood: 'happy',
  },
  {
    id: 'polish',
    label: 'Język polski',
    shortLabel: 'Polski',
    scope: 'Lektury, środki stylistyczne i gramatyka',
    reaction:
      'Świetny wybór! Lektury i gramatyka E8 potrafią być szybkie i konkretne, sprawdź się w mini-wyzwaniu!',
    mood: 'cool',
  },
  {
    id: 'english',
    label: 'Język angielski',
    shortLabel: 'Angielski',
    scope: 'Reakcje językowe, czasy i słownictwo',
    reaction:
      'Nice choice! Przetestujmy Twój refleks z języka angielskiego w jednym szybkim zadaniu E8.',
    mood: 'supportive',
  },
];

const MINI_CHALLENGES: Record<SubjectId, MiniChallenge> = {
  math: {
    badge: 'Matematyka E8 · Liczby',
    prompt: 'Ile wynosi 25% liczby 80?',
    hint: 'Podpowiedź Lumi: 25% to dokładnie jedna czwarta całości (80 : 4).',
    explanation: '25% to 1/4, a 80 : 4 = 20. Szybkie procenty dają pewne punkty na E8!',
    correctOptionId: 'b',
    options: [
      { id: 'a', keycap: 'A', label: '16' },
      { id: 'b', keycap: 'B', label: '20' },
      { id: 'c', keycap: 'C', label: '25' },
      { id: 'd', keycap: 'D', label: '40' },
    ],
  },
  polish: {
    badge: 'Język polski E8 · Środki stylistyczne',
    prompt: 'Które wyrażenie jest porównaniem?',
    hint: 'Podpowiedź Lumi: szukaj dwuczłonowego zestawienia połączonego słowem „jak”.',
    explanation: '„Biały jak śnieg” zestawia dwie cechy za pomocą słowa „jak”. To klasyczne porównanie.',
    correctOptionId: 'a',
    options: [
      { id: 'a', keycap: 'A', label: '„Biały jak śnieg”' },
      { id: 'b', keycap: 'B', label: '„Kamienne serce”' },
      { id: 'c', keycap: 'C', label: '„Słodka gorycz”' },
      { id: 'd', keycap: 'D', label: '„Szumiący wiatr”' },
    ],
  },
  english: {
    badge: 'Język angielski E8 · Reakcje',
    prompt: 'Uzupełnij dialog: „How about going to the cinema?”',
    hint: 'Podpowiedź Lumi: rozmówca proponuje wspólne wyjście do kina. Wybierz naturalną zgodę.',
    explanation: '„Sounds great!” to naturalna reakcja na propozycję wyjścia w zadaniach E8.',
    correctOptionId: 'c',
    options: [
      { id: 'a', keycap: 'A', label: 'Yes, I went.' },
      { id: 'b', keycap: 'B', label: 'I am cinema.' },
      { id: 'c', keycap: 'C', label: 'Sounds great!' },
      { id: 'd', keycap: 'D', label: 'On Monday.' },
    ],
  },
};

const DAILY_GOALS: readonly DailyGoalOption[] = [
  {
    minutes: 5,
    label: '5 min',
    pace: 'Spokojny rytm',
    lessonsLabel: '1 lekcja',
  },
  {
    minutes: 10,
    label: '10 min',
    pace: 'Optimum E8',
    lessonsLabel: '2 lekcje',
    recommended: true,
  },
  {
    minutes: 15,
    label: '15 min',
    pace: 'Szybki progres',
    lessonsLabel: '3 lekcje',
  },
];

const PLAN_PREVIEWS = [
  {
    id: 'learn',
    title: 'Nauka · Lekcje Bento',
    description: '4 karty teorii i 7 typów zadań CKE z podpowiedziami krok po kroku.',
    icon: BookOpen,
    toneClass: 'text-[var(--accent-text)] bg-[var(--accent-primary)]/15 border-[var(--accent-primary)]/35',
  },
  {
    id: 'surfer',
    title: 'Surfer 3D i Mini-Gry',
    description: 'Szybkie rundy zręcznościowe bez utraty serc, idealna rozgrzewka.',
    icon: Gamepad2,
    toneClass: 'text-[var(--info-text)] bg-[var(--info)]/15 border-[var(--info)]/35',
  },
  {
    id: 'pro',
    title: 'Pass E8 Pro (opcjonalnie)',
    description: 'Nielimitowane serca, AI Tutor krok po kroku i pełne arkusze audio.',
    icon: Crown,
    toneClass: 'text-[var(--success-text)] bg-[var(--success)]/15 border-[var(--success)]/35',
  },
] as const;

export function OnboardingFlow() {
  const { state, setTheme, completeOnboarding } = useAppState();
  const prefersReduced = useHydrationSafeReducedMotion();

  const [step, setStep] = useState<StepIndex>(0);
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<DailyGoalMinutes>(10);
  const [challengeStatus, setChallengeStatus] = useState<ChallengeStatus>('idle');
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [wrongOptionIds, setWrongOptionIds] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const pendingFocusStepRef = useRef<StepIndex | null>(null);
  const coinTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (coinTimeoutRef.current !== null) {
        window.clearTimeout(coinTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (step !== 1 || challengeStatus === 'correct') return;
    const timerId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [step, challengeStatus]);

  const setHeadingRef = useCallback(
    (node: HTMLHeadingElement | null) => {
      if (!node) return;
      const nodeStep = Number(node.dataset.step);
      if (pendingFocusStepRef.current !== nodeStep) return;
      pendingFocusStepRef.current = null;
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: prefersReduced ? 'instant' : 'smooth' });
      }
      node.focus({ preventScroll: true });
    },
    [prefersReduced]
  );

  const activeSubjectMeta = useMemo(
    () => SUBJECT_OPTIONS.find((item) => item.id === selectedSubject) ?? SUBJECT_OPTIONS[0],
    [selectedSubject]
  );
  const activeChallenge = MINI_CHALLENGES[selectedSubject];

  const resetChallengeState = useCallback(() => {
    if (coinTimeoutRef.current !== null) {
      window.clearTimeout(coinTimeoutRef.current);
      coinTimeoutRef.current = null;
    }
    setChallengeStatus('idle');
    setSelectedOptionId(null);
    setWrongOptionIds([]);
    setSecondsLeft(15);
  }, []);

  const goToStep = useCallback(
    (nextStep: StepIndex) => {
      soundEngine.play('tap');
      if (nextStep === 1 && step === 0 && challengeStatus !== 'correct') {
        setSecondsLeft(15);
      }
      pendingFocusStepRef.current = nextStep;
      setStep(nextStep);
    },
    [challengeStatus, step]
  );

  const handleSelectSubject = (subjectId: SubjectId) => {
    if (subjectId !== selectedSubject) {
      resetChallengeState();
    }
    soundEngine.play('tabSwitch');
    setSelectedSubject(subjectId);
  };

  const handleAnswerOption = (optionId: string) => {
    if (challengeStatus === 'correct' || wrongOptionIds.includes(optionId)) return;
    setSelectedOptionId(optionId);

    if (optionId === activeChallenge.correctOptionId) {
      setChallengeStatus('correct');
      soundEngine.play('correct', { comboCount: 2 });
      if (coinTimeoutRef.current !== null) {
        window.clearTimeout(coinTimeoutRef.current);
      }
      coinTimeoutRef.current = window.setTimeout(() => {
        soundEngine.play('coin', { coins: 10 });
        coinTimeoutRef.current = null;
      }, 170);
      return;
    }

    setWrongOptionIds((prev) => [...prev, optionId]);
    setChallengeStatus('wrong');
    soundEngine.play('wrong');
  };

  const handleRetryChallenge = () => {
    soundEngine.play('tap');
    resetChallengeState();
  };

  const handleSelectGoal = (minutes: DailyGoalMinutes) => {
    soundEngine.play('tap');
    setDailyGoalMinutes(minutes);
  };

  const handleToggleTheme = () => {
    soundEngine.play('tap');
    setTheme(state.theme === 'dark' ? 'light' : 'dark');
  };

  const finishOnboarding = useCallback(
    (options: { startFirstLesson: boolean; openTab?: NavTabId }) => {
      const resolvedOpenTab = options.startFirstLesson
        ? undefined
        : options.openTab ?? (selectedSubject !== 'math' ? 'learn' : 'start');

      completeOnboarding({
        nickname: 'BłyskLogiki',
        studyStage: 'grade8',
        activeSubject: selectedSubject,
        dailyGoalMinutes,
        starterColor: 'gold_spark',
        startFirstLesson: options.startFirstLesson,
        audience: 'student',
        studyReminder: null,
        preferredSubjects: [selectedSubject],
        openTab: resolvedOpenTab,
      });
    },
    [completeOnboarding, dailyGoalMinutes, selectedSubject]
  );

  const lumiMood: LumiMood = useMemo(() => {
    if (step === 0) return activeSubjectMeta.mood;
    if (step === 1) {
      if (challengeStatus === 'correct') return 'celebrate';
      if (challengeStatus === 'wrong') return 'supportive';
      return 'focused';
    }
    return challengeStatus === 'correct' ? 'celebrate' : 'cool';
  }, [activeSubjectMeta.mood, challengeStatus, step]);

  const lumiSpeech = useMemo(() => {
    if (step === 0) return activeSubjectMeta.reaction;
    if (step === 1) {
      if (challengeStatus === 'correct') {
        return 'Strzał w dziesiątkę! Zgarniasz podgląd +10 monet i +20 XP. Dokładnie tak działa nauka w JASNE E8.';
      }
      if (challengeStatus === 'wrong') {
        return activeChallenge.hint;
      }
      if (secondsLeft === 0) {
        return 'Spokojnie, wybierz odpowiedź w swoim tempie, liczy się dobry tok myślenia!';
      }
      return `Masz ${secondsLeft} s na szybki strzał z przedmiotu ${activeSubjectMeta.label}. Wybierz jedną odpowiedź!`;
    }
    return `Cel ${dailyGoalMinutes} min dziennie ustawiony! Czekają na Ciebie Lekcje Bento, Surfer 3D i Twój plan na E8.`;
  }, [
    activeChallenge.hint,
    activeSubjectMeta.label,
    activeSubjectMeta.reaction,
    challengeStatus,
    dailyGoalMinutes,
    secondsLeft,
    step,
  ]);

  const timerRatio = Math.max(0, Math.min(1, secondsLeft / 15));

  return (
    <main className="min-h-dvh w-full max-w-full overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] min-[380px]:px-4 sm:px-6 lg:justify-center lg:py-8">
        {/* Compact Tactile Header */}
        <header className="mb-3 flex items-center justify-between gap-2 sm:mb-5">
          <div className="flex min-w-0 items-center gap-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => goToStep((step - 1) as StepIndex)}
                className="inline-flex min-h-[44px] cursor-pointer touch-manipulation items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-extrabold font-display text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-[transform,box-shadow,border-color,color] duration-150 hover:border-[var(--accent-primary)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Wstecz</span>
              </button>
            ) : (
              <JasneLogo size="sm" animated="subtle" />
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                state.theme === 'dark'
                  ? 'Przełącz na motyw Solar Light'
                  : 'Przełącz na motyw Nocturne Dark'
              }
              title={state.theme === 'dark' ? 'Motyw Solar Light' : 'Motyw Nocturne Dark'}
              className="grid h-11 w-11 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-[transform,box-shadow,color] duration-150 hover:text-[var(--text-primary)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              {state.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--info-text)]" aria-hidden="true" />
              )}
            </button>

            <div className="flex flex-col items-end gap-1">
              <span className="text-[11px] font-extrabold tabular-nums text-[var(--text-secondary)]">
                Krok {step + 1} z 3
              </span>
              <ol className="flex items-center gap-1.5" aria-label="Postęp konfiguracji">
                {STEP_LABELS.map((label, idx) => {
                  const done = idx <= step;
                  const current = idx === step;
                  return (
                    <li
                      key={label}
                      aria-current={current ? 'step' : undefined}
                      className={`h-2 rounded-full transition-all ${
                        current
                          ? 'w-7 bg-[var(--accent-primary)]'
                          : done
                            ? 'w-5 bg-[var(--success)]'
                            : 'w-5 bg-[var(--border-subtle)]'
                      }`}
                    >
                      <span className="sr-only">
                        Krok {idx + 1}: {label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </header>

        {/* Main Workspace: Mobile stacked above-the-fold, Desktop 2-column Gaming Stage */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-6">
          {/* Lumi Companion Stage */}
          <aside
            aria-label="Przewodnik Lumi"
            className="min-w-0 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:p-4 lg:p-5"
          >
            <div className="flex items-center gap-3 lg:flex-col lg:items-center lg:text-center">
              <motion.div
                key={`lumi-${step}-${selectedSubject}-${challengeStatus}`}
                initial={prefersReduced ? false : { scale: 0.92, y: 6 }}
                animate={{ scale: 1, y: 0 }}
                transition={SPRING_BOUNCY}
                className="shrink-0 overflow-visible"
              >
                <div className="sm:hidden">
                  <LumiMascot
                    size="sm"
                    mood={lumiMood}
                    tutorScholarCap={step === 0}
                    loadout={{ colorScheme: 'gold_spark' }}
                  />
                </div>
                <div className="hidden sm:block lg:hidden">
                  <LumiMascot
                    size="md"
                    mood={lumiMood}
                    tutorScholarCap={step === 0}
                    loadout={{ colorScheme: 'gold_spark' }}
                  />
                </div>
                <div className="hidden lg:block">
                  <LumiMascot
                    size="xl"
                    mood={lumiMood}
                    tutorScholarCap={step === 0}
                    loadout={{ colorScheme: 'gold_spark' }}
                  />
                </div>
              </motion.div>

              <div className="min-w-0 flex-1 lg:w-full">
                <div
                  aria-live="polite"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-left"
                >
                  <p className="text-xs leading-relaxed font-medium text-[var(--text-primary)] sm:text-sm">
                    {lumiSpeech}
                  </p>
                </div>
              </div>
            </div>

            {/* Live Setup Summary (Desktop + Tablet detail) */}
            <dl className="mt-4 hidden grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-3.5 sm:grid lg:grid-cols-1 lg:gap-2.5">
              <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 shadow-[0_2px_0_0_var(--border-3d-edge)]">
                <dt className="text-[11px] font-bold text-[var(--text-secondary)]">
                  Przedmiot
                </dt>
                <dd className="truncate text-xs font-extrabold font-display text-[var(--text-primary)] sm:text-sm">
                  {activeSubjectMeta.label}
                </dd>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 shadow-[0_2px_0_0_var(--border-3d-edge)]">
                <dt className="text-[11px] font-bold text-[var(--text-secondary)]">
                  Mini-wyzwanie
                </dt>
                <dd className="truncate text-xs font-extrabold font-display text-[var(--text-primary)] sm:text-sm">
                  {challengeStatus === 'correct' ? (
                    <span className="text-[var(--success-text)]">Ukończone (+20 XP)</span>
                  ) : (
                    <span>Gotowe (15 s)</span>
                  )}
                </dd>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 shadow-[0_2px_0_0_var(--border-3d-edge)]">
                <dt className="text-[11px] font-bold text-[var(--text-secondary)]">
                  Cel dzienny
                </dt>
                <dd className="truncate text-xs font-extrabold font-display tabular-nums text-[var(--text-primary)] sm:text-sm">
                  {dailyGoalMinutes} min / dzień
                </dd>
              </div>
            </dl>
          </aside>

          {/* Interactive Step Card */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={step}
              aria-labelledby={`onboarding-heading-${step}`}
              initial={prefersReduced ? false : { opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, x: -10 }}
              transition={prefersReduced ? { duration: 0 } : SPRING_SNAPPY}
              className="min-w-0 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:p-6"
            >
              {/* STEP 1: Welcome + Interactive Subject Picker */}
              {step === 0 && (
                <div className="space-y-4 sm:space-y-5">
                  <div>
                    <h1
                      id="onboarding-heading-0"
                      data-step={0}
                      tabIndex={-1}
                      ref={setHeadingRef}
                      className="page-heading font-display text-[var(--text-primary)] focus:outline-none"
                    >
                      Egzamin Ósmoklasisty w{' '}
                      <span className="text-[var(--accent-text)]">30 sekund</span>
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      Wybierz przedmiot na start, rozgrzej się krótkim pytaniem i ustaw dzienny rytm z Lumi.
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label="Wybierz przedmiot Egzaminu Ósmoklasisty"
                    className="grid grid-cols-1 gap-2.5"
                  >
                    {SUBJECT_OPTIONS.map((subject) => {
                      const active = selectedSubject === subject.id;
                      return (
                        <motion.button
                          key={subject.id}
                          type="button"
                          aria-pressed={active}
                          whileTap={prefersReduced ? undefined : { y: 2 }}
                          transition={SPRING_TACTILE}
                          onClick={() => handleSelectSubject(subject.id)}
                          className={`flex min-h-[68px] w-full min-w-0 cursor-pointer touch-manipulation select-none items-center gap-3 rounded-2xl border-2 px-3 py-3 text-left transition-[transform,box-shadow,border-color,background-color] duration-150 active:translate-y-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] min-[380px]:px-3.5 ${
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-[0_4px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 shadow-[0_4px_0_0_var(--border-3d-edge)] hover:border-[var(--border-control)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
                          }`}
                        >
                          <SubjectBadgeSvg
                            subject={subject.id}
                            size={44}
                            className="shrink-0"
                          />

                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-extrabold font-display text-[var(--text-primary)] break-words sm:text-base">
                              {subject.label}
                            </span>
                            <span className="mt-0.5 block text-xs leading-snug text-[var(--text-secondary)] break-words">
                              {subject.scope}
                            </span>
                          </span>

                          <span
                            aria-hidden="true"
                            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${
                              active
                                ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-transparent'
                            }`}
                          >
                            <Check className="h-4 w-4 stroke-[3]" />
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <TactileButton
                      fullWidth
                      size="lg"
                      onClick={() => goToStep(1)}
                      className="touch-manipulation min-w-0 whitespace-normal text-center leading-tight max-[360px]:px-4 max-[360px]:text-sm"
                    >
                      <span>Start: 15s mini-wyzwanie</span>
                      <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                    </TactileButton>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          finishOnboarding({
                            startFirstLesson: selectedSubject === 'math',
                            openTab: selectedSubject !== 'math' ? 'learn' : 'start',
                          })
                        }
                        className="min-h-[44px] cursor-pointer touch-manipulation rounded-xl px-2.5 text-xs font-bold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        Pomiń rozgrzewkę
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.play('tap');
                          setLoginModalOpen(true);
                        }}
                        className="inline-flex min-h-[44px] cursor-pointer touch-manipulation items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-[var(--info-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Mam już konto</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: 15-second Interactive Mini-Challenge */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 max-w-full items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-extrabold font-display text-[var(--accent-text)] shadow-[0_2px_0_0_var(--border-3d-edge)] break-words">
                      {activeChallenge.badge}
                    </span>

                    <div
                      aria-label={`Pozostało ${secondsLeft} sekund`}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-extrabold tabular-nums shadow-[0_2px_0_0_var(--border-3d-edge)] ${
                        challengeStatus === 'correct'
                          ? 'border-[var(--success)]/50 bg-[var(--success)]/15 text-[var(--success-text)]'
                          : secondsLeft <= 5
                            ? 'border-[var(--danger)]/50 bg-[var(--danger)]/15 text-[var(--danger-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {challengeStatus === 'correct'
                          ? 'Rozwiązane!'
                          : `${secondsLeft}s`}
                      </span>
                    </div>
                  </div>

                  {/* Tactile Countdown Bar */}
                  <div
                    aria-hidden="true"
                    className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-700 ease-linear ${
                        challengeStatus === 'correct'
                          ? 'bg-[var(--success)]'
                          : secondsLeft <= 5
                            ? 'bg-[var(--danger)]'
                            : 'bg-[var(--accent-primary)]'
                      }`}
                      style={{
                        width:
                          challengeStatus === 'correct'
                            ? '100%'
                            : `${Math.round(timerRatio * 100)}%`,
                      }}
                    />
                  </div>

                  <div>
                    <h1
                      id="onboarding-heading-1"
                      data-step={1}
                      tabIndex={-1}
                      ref={setHeadingRef}
                      className="text-lg font-extrabold font-display leading-snug text-[var(--text-primary)] focus:outline-none sm:text-xl"
                    >
                      {activeChallenge.prompt}
                    </h1>
                  </div>

                  {/* 4 Tactile Answer Tiles */}
                  <div
                    role="group"
                    aria-label="Odpowiedzi do mini-wyzwania"
                    className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2"
                  >
                    {activeChallenge.options.map((option) => {
                      const isCorrectOption =
                        challengeStatus === 'correct' &&
                        option.id === activeChallenge.correctOptionId;
                      const isWrongPicked = wrongOptionIds.includes(option.id);
                      const isDisabled =
                        challengeStatus === 'correct' || isWrongPicked;

                      return (
                        <motion.button
                          key={option.id}
                          type="button"
                          disabled={isDisabled}
                          aria-pressed={selectedOptionId === option.id}
                          whileTap={
                            isDisabled || prefersReduced ? undefined : { y: 2 }
                          }
                          animate={
                            isWrongPicked && !prefersReduced
                              ? { x: [-4, 4, -3, 3, 0] }
                              : isCorrectOption && !prefersReduced
                                ? { scale: [1, 1.03, 1] }
                                : undefined
                          }
                          transition={SPRING_TACTILE}
                          onClick={() => handleAnswerOption(option.id)}
                          className={`flex min-h-[54px] w-full min-w-0 touch-manipulation select-none items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left transition-[transform,box-shadow,border-color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                            isCorrectOption
                              ? 'border-[var(--success)] bg-[var(--success)]/15 text-[var(--text-primary)] shadow-[0_4px_0_0_var(--success-edge)]'
                              : isWrongPicked
                                ? 'cursor-not-allowed border-[var(--danger)]/60 bg-[var(--danger)]/10 text-[var(--text-secondary)] opacity-75 shadow-[0_3px_0_0_var(--danger-edge)]'
                                : challengeStatus === 'correct'
                                  ? 'cursor-default border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 text-[var(--text-secondary)] opacity-60 shadow-[0_3px_0_0_var(--border-3d-edge)]'
                                  : 'cursor-pointer border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_4px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-xs font-extrabold font-display ${
                              isCorrectOption
                                ? 'border-[var(--success-edge)] bg-[var(--success)] text-[var(--on-success)]'
                                : isWrongPicked
                                  ? 'border-[var(--danger-edge)] bg-[var(--danger)] text-[var(--on-danger)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
                            }`}
                          >
                            {isCorrectOption ? (
                              <Check className="h-4 w-4 stroke-[3]" />
                            ) : isWrongPicked ? (
                              <XCircle className="h-4 w-4" />
                            ) : (
                              option.keycap
                            )}
                          </span>

                          <span className="min-w-0 flex-1 text-sm leading-snug font-bold break-words">
                            {option.label}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Instant Dopamine Celebration OR Retry Hint */}
                  <AnimatePresence mode="wait">
                    {challengeStatus === 'correct' && (
                      <motion.div
                        key="challenge-celebration"
                        role="status"
                        aria-live="polite"
                        initial={prefersReduced ? false : { opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={SPRING_BOUNCY}
                        className="relative overflow-hidden rounded-2xl border-2 border-[var(--success)]/60 bg-[var(--success)]/12 p-3.5 shadow-[0_4px_0_0_var(--success-edge)] sm:p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <CheckCircle2
                              className="h-5 w-5 shrink-0 text-[var(--success-text)]"
                              aria-hidden="true"
                            />
                            <span className="text-sm font-extrabold font-display text-[var(--success-text)]">
                              Brawo! Bezbłędna odpowiedź
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <motion.span
                              initial={prefersReduced ? false : { scale: 0.75, y: 6 }}
                              animate={{ scale: 1, y: 0 }}
                              transition={SPRING_BOUNCY}
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-2.5 py-0.5 text-xs font-extrabold font-display tabular-nums text-[var(--on-accent)]"
                            >
                              <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>+10 monet</span>
                            </motion.span>
                            <motion.span
                              initial={prefersReduced ? false : { scale: 0.75, y: 6 }}
                              animate={{ scale: 1, y: 0 }}
                              transition={{ ...SPRING_BOUNCY, delay: prefersReduced ? 0 : 0.06 }}
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--info-edge)] bg-[var(--info)] px-2.5 py-0.5 text-xs font-extrabold font-display tabular-nums text-[var(--on-info)]"
                            >
                              <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>+20 XP</span>
                            </motion.span>
                          </div>
                        </div>

                        <p className="mt-2 text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm">
                          {activeChallenge.explanation}{' '}
                          <span className="text-[var(--text-secondary)]">
                            (Podgląd nagrody: w aplikacji startujesz ze 120 monetami i 5 sercami).
                          </span>
                        </p>

                        <div className="mt-3">
                          <TactileButton
                            fullWidth
                            variant="success"
                            size="lg"
                            onClick={() => goToStep(2)}
                            className="touch-manipulation min-w-0 whitespace-normal text-center leading-tight max-[360px]:px-4 max-[360px]:text-sm"
                          >
                            <span>Dalej: ustaw cel dzienny</span>
                            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                          </TactileButton>
                        </div>
                      </motion.div>
                    )}

                    {challengeStatus === 'wrong' && (
                      <motion.div
                        key="challenge-wrong"
                        role="status"
                        aria-live="polite"
                        initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={SPRING_SNAPPY}
                        className="rounded-2xl border border-[var(--danger)]/45 bg-[var(--danger)]/10 p-3.5 shadow-[0_3px_0_0_var(--danger-edge)]"
                      >
                        <p className="text-xs font-semibold leading-relaxed text-[var(--text-primary)] sm:text-sm">
                          {activeChallenge.hint}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={handleRetryChallenge}
                            className="inline-flex min-h-[44px] cursor-pointer touch-manipulation items-center gap-1.5 rounded-xl px-2 text-xs font-extrabold text-[var(--accent-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                          >
                            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Resetuj pytanie</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => goToStep(2)}
                            className="min-h-[44px] cursor-pointer touch-manipulation rounded-xl px-2 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                          >
                            Przejdź do celu
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {challengeStatus === 'idle' && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => goToStep(2)}
                        className="min-h-[44px] cursor-pointer touch-manipulation rounded-xl px-2 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        Pomiń mini-wyzwanie
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: Daily Goal & Ecosystem Plan -> Enter App */}
              {step === 2 && (
                <div className="space-y-4 sm:space-y-5">
                  <div>
                    <h1
                      id="onboarding-heading-2"
                      data-step={2}
                      tabIndex={-1}
                      ref={setHeadingRef}
                      className="page-heading font-display text-[var(--text-primary)] focus:outline-none"
                    >
                      Twój plan na E8
                    </h1>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      Wybierz codzienny cel, zmienisz go w każdej chwili w Profilu.
                    </p>
                  </div>

                  {/* Daily Goal Picker: 5 / 10 / 15 min/day */}
                  <div
                    role="group"
                    aria-label="Dzienny cel nauki"
                    className="grid grid-cols-3 gap-2 sm:gap-3"
                  >
                    {DAILY_GOALS.map((goal) => {
                      const active = dailyGoalMinutes === goal.minutes;
                      return (
                        <motion.button
                          key={goal.minutes}
                          type="button"
                          aria-pressed={active}
                          whileTap={prefersReduced ? undefined : { y: 2 }}
                          transition={SPRING_TACTILE}
                          onClick={() => handleSelectGoal(goal.minutes)}
                          className={`relative flex min-h-[84px] min-w-0 cursor-pointer touch-manipulation select-none flex-col items-center justify-center rounded-2xl border-2 px-1.5 py-2.5 text-center transition-[transform,box-shadow,border-color,background-color] duration-150 active:translate-y-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] sm:px-3 ${
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-[0_4px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 shadow-[0_4px_0_0_var(--border-3d-edge)] hover:border-[var(--border-control)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
                          }`}
                        >
                          {goal.recommended && (
                            <span className="mb-1 max-w-full rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-extrabold font-display text-[var(--on-accent)]">
                              Polecany
                            </span>
                          )}
                          <span className="text-base font-extrabold font-display tabular-nums text-[var(--text-primary)] sm:text-lg">
                            {goal.label}
                          </span>
                          <span className="mt-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                            {goal.lessonsLabel}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Ecosystem Preview: Nauka + Surfer 3D + Pass E8 Pro */}
                  <div
                    aria-label="Co czeka na Ciebie w aplikacji"
                    className="min-w-0 space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-3 shadow-[0_3px_0_0_var(--border-3d-edge)] sm:p-3.5"
                  >
                    <p className="text-xs font-extrabold font-display text-[var(--text-secondary)]">
                      Co czeka na Ciebie w aplikacji
                    </p>
                    <ul className="space-y-2">
                      {PLAN_PREVIEWS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <li
                            key={item.id}
                            className="flex min-w-0 items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 shadow-[0_2px_0_0_var(--border-3d-edge)]"
                          >
                            <span
                              aria-hidden="true"
                              className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${item.toneClass}`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <strong className="block text-xs font-extrabold font-display text-[var(--text-primary)] break-words sm:text-sm">
                                {item.title}
                              </strong>
                              <p className="mt-0.5 text-xs leading-snug text-[var(--text-secondary)] break-words">
                                {item.description}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Primary & Secondary CTAs */}
                  <div className="space-y-2.5 pt-1">
                    <TactileButton
                      fullWidth
                      size="lg"
                      onClick={() =>
                        finishOnboarding({
                          startFirstLesson: selectedSubject === 'math',
                          openTab: selectedSubject !== 'math' ? 'learn' : 'start',
                        })
                      }
                      className="touch-manipulation min-w-0 whitespace-normal text-center leading-tight max-[360px]:px-4 max-[360px]:text-sm"
                    >
                      <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>
                        {selectedSubject === 'math'
                          ? 'Wejdź i zacznij 1. lekcję'
                          : `Wejdź do planu: ${activeSubjectMeta.label}`}
                      </span>
                    </TactileButton>

                    <TactileButton
                      fullWidth
                      variant="secondary"
                      size="md"
                      onClick={() =>
                        finishOnboarding({
                          startFirstLesson: false,
                          openTab: 'start',
                        })
                      }
                      className="touch-manipulation min-w-0 whitespace-normal text-center leading-tight max-[360px]:px-4"
                    >
                      <span>Otwórz ekran główny Start</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </TactileButton>
                  </div>
                </div>
              )}
            </motion.section>
          </AnimatePresence>
        </div>
      </div>

      {loginModalOpen && (
        <CloudAccountModal
          open
          onClose={() => setLoginModalOpen(false)}
          onSuccess={() =>
            finishOnboarding({
              startFirstLesson: false,
              openTab: selectedSubject !== 'math' ? 'learn' : 'start',
            })
          }
          skipGuardianGate
          initialMode="login"
          showPlanLink={false}
        />
      )}
    </main>
  );
}

const TOUR_SLIDES = [
  {
    id: 'bento',
    title: 'Lekcja i powtórki',
    description:
      'Przejrzyj teorię i rozwiąż 5 zadań. Trudniejsze zadania możesz zapisać w Powtórkach.',
    icon: Bookmark,
  },
  {
    id: 'aitutor',
    title: 'Zadania otwarte i wzory',
    description:
      'W trakcie nauki możesz odsłonić podpowiedzi lub zajrzeć do Wzorów E8. Ocena zadań otwartych jest symulowana w skali 0–2 pkt.',
    icon: Bot,
  },
  {
    id: 'hearts',
    title: 'Serca i monety',
    description:
      'Zaczynasz z 5 sercami i 120 monetami. Serca odzyskasz w misji ratunkowej. Za monety możesz kupić akcesoria Lumi lub tarczę serii.',
    icon: Heart,
  },
];

export function ProductTourModal() {
  const { productTourOpen, setProductTourOpen, playSound } = useAppState();
  const [slideIdx, setSlideIdx] = useState(0);

  return (
    <BottomSheet
      open={productTourOpen}
      onClose={() => setProductTourOpen(false)}
      title="Przewodnik po JASNE E8"
    >
      <div className="space-y-4">
        {TOUR_SLIDES.map((s, idx) => {
          const IconComp = s.icon;
          const active = slideIdx === idx;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playSound('tap');
                setSlideIdx(idx);
              }}
              className={`w-full min-w-0 cursor-pointer touch-manipulation rounded-2xl border-2 p-4 text-left transition-[transform,box-shadow,border-color,background-color] duration-150 active:translate-y-[2px] ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-[0_4px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 shadow-[0_3px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--accent-primary)] text-[var(--on-accent)] flex items-center justify-center shrink-0">
                  <IconComp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold font-display text-[var(--text-primary)] mt-0.5">
                    {s.title}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    {s.description}
                  </p>
                </div>
              </div>
            </button>
          );
        })}

        <div className="pt-2">
          <TactileButton
            variant="primary"
            size="md"
            fullWidth
            onClick={() => {
              playSound('tap');
              setProductTourOpen(false);
            }}
          >
            Wszystko jasne!
          </TactileButton>
        </div>
      </div>
    </BottomSheet>
  );
}
