'use client';

import { type KeyboardEvent, useCallback, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  LogIn,
  ShieldCheck,
  Shuffle,
  UserCheck,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { validateNickname } from '../../lib/gamification';
import {
  AGE_BRACKET_OPTIONS,
  getAgeBracketRule,
  isValidAgeBracket,
  type AgeBracket,
  type ConsentPath,
} from '../../lib/legalAgeGate';
import type {
  DailyGoalMinutes,
  LumiColorSchemeId,
  LumiMood,
  NavTabId,
  OnboardingAudience,
  StudyStageId,
  SubjectId,
} from '../../types/domain';
import { CloudAccountModal } from '../auth/CloudAccountModal';
import { ONBOARDING_DRAFT_KEY } from '../auth/useCloudAuthUser';
import { JasneLogo } from '../brand/JasneLogo';
import { SubjectBadgeSvg } from '../brand/SubjectBadgeSvg';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import styles from './familyOnboarding.module.css';

const STEPS = ['Przedmiot', 'Plan i Lumi', 'Wiek i start'] as const;

type StarterColorId = Extract<LumiColorSchemeId, 'gold_spark' | 'blue_wave' | 'emerald_pulse'>;

const SUBJECT_OPTIONS: ReadonlyArray<{
  id: SubjectId;
  label: string;
  subtitle: string;
  tone: 'math' | 'polish' | 'english';
}> = [
  {
    id: 'math',
    label: 'Matematyka',
    subtitle: 'Liczby i geometria',
    tone: 'math',
  },
  {
    id: 'polish',
    label: 'Język polski',
    subtitle: 'Lektury i pisanie',
    tone: 'polish',
  },
  {
    id: 'english',
    label: 'Język angielski',
    subtitle: 'Słownictwo i dialogi',
    tone: 'english',
  },
];

const STAGE_OPTIONS: ReadonlyArray<{ id: StudyStageId; label: string; caption: string }> = [
  { id: 'grade8', label: 'Klasa 8', caption: 'Egzamin w tym roku' },
  { id: 'grade7', label: 'Klasa 7', caption: 'Spokojny start' },
  { id: 'revision', label: 'Powtórka', caption: 'Szybka rozgrzewka' },
];

const DAILY_GOAL_OPTIONS: ReadonlyArray<{ minutes: DailyGoalMinutes; label: string; caption: string }> = [
  { minutes: 5, label: '5 min', caption: '1 lekcja' },
  { minutes: 10, label: '10 min', caption: '2 lekcje' },
  { minutes: 15, label: '15 min', caption: '3 lekcje' },
];

const STARTER_COLORS: ReadonlyArray<{
  id: StarterColorId;
  label: string;
  tone: 'gold' | 'blue' | 'emerald';
}> = [
  { id: 'gold_spark', label: 'Złota Iskra', tone: 'gold' },
  { id: 'blue_wave', label: 'Błękitna Fala', tone: 'blue' },
  { id: 'emerald_pulse', label: 'Szmaragdowy Impuls', tone: 'emerald' },
];

const RANDOM_NICKNAMES = [
  'BłyskLogiki',
  'SowaE8',
  'IskraWiedzy',
  'TropicielCKE',
  'MistrzZadań',
  'KompasE8',
  'WektorMocy',
] as const;

type ModalConfig = {
  open: boolean;
  skipGuardianGate: boolean;
  initialMode: 'gate' | 'login' | 'register';
  initialAgeBracket?: AgeBracket;
  initialConsentPath?: ConsentPath;
};

function getSubjectLabel(subjectId: SubjectId): string {
  return SUBJECT_OPTIONS.find((item) => item.id === subjectId)?.label ?? 'Matematyka';
}

function getShortLegalSummary(
  ageBracket: AgeBracket,
  adultConsentPath: ConsentPath,
): string {
  if (ageBracket === 'under_13' || ageBracket === 'age_13_15') {
    return '1. lekcję sprawdzisz bez konta. Stałe konto zakłada rodzic lub opiekun (art. 8 RODO).';
  }
  if (ageBracket === 'age_16_17') {
    return 'Darmowe konto założysz samodzielnie (16+). Plany Pro wymagają 18+ lub opiekuna.';
  }
  return adultConsentPath === 'guardian_for_minor'
    ? 'Zakładasz konto dla ucznia poniżej 16 lat jako rodzic lub opiekun.'
    : 'Pełna samodzielność: własne konto, nauka i ustawienia prywatności.';
}

function getLumiSpeech(params: {
  step: number;
  selectedSubject: SubjectId;
  starterColor: StarterColorId;
  ageBracket: AgeBracket | null;
  adultConsentPath: ConsentPath;
}): string {
  const { step, selectedSubject, starterColor, ageBracket, adultConsentPath } = params;

  if (step === 0) {
    if (selectedSubject === 'polish') {
      return 'Świetny wybór! Zaczynamy od planu z polskiego.';
    }
    if (selectedSubject === 'english') {
      return 'Nice! Zaczynamy od planu z angielskiego.';
    }
    return 'Cześć! Wybierz przedmiot, a ruszymy od razu.';
  }

  if (step === 1) {
    if (starterColor === 'blue_wave') {
      return 'Błękitna Fala to spokojny styl do nauki.';
    }
    if (starterColor === 'emerald_pulse') {
      return 'Szmaragdowy Impuls daje dobrą energię!';
    }
    return 'Złota Iskra! Ustaw rytm dnia i swoją ksywkę.';
  }

  if (!ageBracket) {
    return 'Ostatni krok. Wybierz przedział wieku.';
  }
  if (ageBracket === 'under_13' || ageBracket === 'age_13_15') {
    return '1. lekcję zrobisz od razu, a konto założysz z opiekunem.';
  }
  if (ageBracket === 'age_16_17') {
    return 'Masz 16+, więc darmowe konto założysz samodzielnie.';
  }
  if (adultConsentPath === 'guardian_for_minor') {
    return 'Tryb opiekuna gotowy do założenia konta ucznia.';
  }
  return 'Wszystko gotowe. Możesz zaczynać naukę!';
}

function loadOnboardingDraft(): Record<string, unknown> {
  try {
    const raw = window.localStorage.getItem(ONBOARDING_DRAFT_KEY);
    return raw ? JSON.parse(raw) ?? {} : {};
  } catch {
    return {};
  }
}

export function FamilyOnboarding() {
  const { completeOnboarding, playSound } = useAppState();
  const reduced = useReducedMotion();

  const [draft] = useState(loadOnboardingDraft);
  const [step, setStep] = useState(
    draft.step === 1 || draft.step === 2 ? draft.step : 0,
  );
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>(
    draft.selectedSubject === 'polish' || draft.selectedSubject === 'english' ? draft.selectedSubject : 'math',
  );
  const [studyStage, setStudyStage] = useState<StudyStageId>(
    draft.studyStage === 'grade7' || draft.studyStage === 'revision' ? draft.studyStage : 'grade8',
  );
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<DailyGoalMinutes>(
    draft.dailyGoalMinutes === 5 || draft.dailyGoalMinutes === 15 ? draft.dailyGoalMinutes : 10,
  );
  const [starterColor, setStarterColor] = useState<StarterColorId>(
    draft.starterColor === 'blue_wave' || draft.starterColor === 'emerald_pulse' ? draft.starterColor : 'gold_spark',
  );
  const [lumiStyled, setLumiStyled] = useState(false);
  const [nickname, setNickname] = useState(
    typeof draft.nickname === 'string' && draft.nickname.trim() ? draft.nickname : 'BłyskLogiki',
  );
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [ageBracket, setAgeBracket] = useState<AgeBracket | null>(
    isValidAgeBracket(draft.ageBracket) ? draft.ageBracket : null,
  );
  const [adultConsentPath, setAdultConsentPath] = useState<ConsentPath>(
    draft.adultConsentPath === 'self_16_plus' ? 'self_16_plus' : 'guardian_for_minor',
  );
  const [modalConfig, setModalConfig] = useState<ModalConfig>({
    open: false,
    skipGuardianGate: false,
    initialMode: 'gate',
  });

  const nickId = useId();
  const nickHintId = useId();
  const nickErrorId = useId();

  const pendingFocusStepRef = useRef<number | null>(null);
  const nickInputRef = useRef<HTMLInputElement | null>(null);
  const ageRadioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const setHeadingRef = useCallback(
    (node: HTMLHeadingElement | null) => {
      if (!node) return;
      const nodeStep = Number(node.dataset.step);
      if (pendingFocusStepRef.current !== nodeStep) return;
      pendingFocusStepRef.current = null;
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
      }
      node.focus({ preventScroll: true });
    },
    [reduced]
  );

  const goTo = useCallback(
    (next: number) => {
      playSound('tap');
      pendingFocusStepRef.current = next;
      setStep(next);
    },
    [playSound]
  );

  const effectiveAudience: OnboardingAudience =
    ageBracket === 'adult_or_guardian' && adultConsentPath === 'guardian_for_minor'
      ? 'guardian'
      : 'student';

  const finish = useCallback(
    (options: {
      startFirstLesson: boolean;
      subjectOverride?: SubjectId;
      audienceOverride?: OnboardingAudience;
      openTab?: NavTabId;
    }) => {
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
        } catch {
          // Opcjonalne czyszczenie szkicu
        }
      }
      const targetSubject = options.subjectOverride ?? selectedSubject;
      const nickCheck = validateNickname(nickname);
      const safeNick = nickCheck.valid ? nickCheck.trimmed : 'BłyskLogiki';
      const resolvedOpenTab = options.startFirstLesson
        ? undefined
        : options.openTab ?? (targetSubject !== 'math' ? 'learn' : 'start');

      completeOnboarding({
        nickname: safeNick,
        studyStage,
        activeSubject: targetSubject,
        dailyGoalMinutes,
        starterColor,
        startFirstLesson: options.startFirstLesson,
        audience: options.audienceOverride ?? effectiveAudience,
        studyReminder: null,
        ageBracket: ageBracket ?? undefined,
        preferredSubjects: [targetSubject],
        openTab: resolvedOpenTab,
      });
    },
    [
      ageBracket,
      completeOnboarding,
      dailyGoalMinutes,
      effectiveAudience,
      nickname,
      selectedSubject,
      starterColor,
      studyStage,
    ]
  );

  const openAccountModal = useCallback(
    (config: Omit<ModalConfig, 'open'>) => {
      playSound('tap');
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            ONBOARDING_DRAFT_KEY,
            JSON.stringify({
              step,
              selectedSubject,
              studyStage,
              dailyGoalMinutes,
              starterColor,
              nickname,
              ageBracket,
              adultConsentPath,
            })
          );
        } catch {
          // Opcjonalny zapis szkicu
        }
      }
      setModalConfig({ ...config, open: true });
    },
    [adultConsentPath, ageBracket, dailyGoalMinutes, nickname, playSound, selectedSubject, starterColor, step, studyStage]
  );

  const handleJumpAsGuardian = () => {
    setAgeBracket('adult_or_guardian');
    setAdultConsentPath('guardian_for_minor');
    goTo(2);
  };

  const handleOpenLogin = () => {
    openAccountModal({
      initialMode: 'login',
      skipGuardianGate: true,
    });
  };

  const handleColorSelect = (color: StarterColorId) => {
    playSound('tap');
    setStarterColor(color);
    setLumiStyled(true);
    if (typeof window !== 'undefined' && window.scrollY > 120) {
      window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
    }
  };

  const handleRandomNickname = () => {
    playSound('tap');
    const candidates = RANDOM_NICKNAMES.filter((name) => name !== nickname.trim());
    const nextName =
      candidates[Math.floor(Math.random() * candidates.length)] ?? RANDOM_NICKNAMES[0];
    setNickname(nextName);
    setNicknameError(null);
  };

  const handleNicknameChange = (value: string) => {
    setNickname(value);
    if (nicknameError) {
      const check = validateNickname(value);
      setNicknameError(check.valid ? null : check.error ?? null);
    }
  };

  const handleStep2Next = () => {
    const check = validateNickname(nickname);
    if (!check.valid) {
      playSound('wrong');
      setNicknameError(check.error ?? 'Wpisz poprawną ksywkę (2 do 20 znaków).');
      nickInputRef.current?.focus();
      return;
    }
    setNickname(check.trimmed);
    setNicknameError(null);
    goTo(2);
  };

  const handleSelectAgeBracket = (bracket: AgeBracket) => {
    playSound('tap');
    setAgeBracket(bracket);
    if (bracket === 'adult_or_guardian') {
      setAdultConsentPath('guardian_for_minor');
    }
  };

  const handleAgeRadioKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const total = AGE_BRACKET_OPTIONS.length;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (index + 1) % total;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + total) % total;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextOption = AGE_BRACKET_OPTIONS[nextIndex];
    handleSelectAgeBracket(nextOption.id);
    ageRadioRefs.current[nextIndex]?.focus();
  };

  const lumiMood: LumiMood = useMemo(() => {
    if (step === 0) return 'happy';
    if (step === 1) return lumiStyled ? 'cool' : 'focused';
    if (ageBracket === 'age_16_17') return 'celebrate';
    return 'supportive';
  }, [ageBracket, lumiStyled, step]);

  const lumiSpeech = useMemo(
    () =>
      getLumiSpeech({
        step,
        selectedSubject,
        starterColor,
        ageBracket,
        adultConsentPath,
      }),
    [adultConsentPath, ageBracket, selectedSubject, starterColor, step]
  );

  const selectedAgeRule = ageBracket ? getAgeBracketRule(ageBracket) : null;
  const selectedSubjectLabel = getSubjectLabel(selectedSubject);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          {step > 0 ? (
            <button type="button" className={styles.back} onClick={() => goTo(step - 1)}>
              <ArrowLeft size={18} aria-hidden="true" />
              <span>Wstecz</span>
            </button>
          ) : (
            <JasneLogo size="sm" animated="subtle" />
          )}
        </div>

        <div className={styles.progressGroup}>
          <span className={styles.stepCounter}>Krok {step + 1} z 3</span>
          <ol className={styles.steps} aria-label="Postęp konfiguracji">
            {STEPS.map((label, index) => (
              <li
                key={label}
                data-done={index <= step}
                aria-current={index === step ? 'step' : undefined}
              >
                <span className="sr-only">
                  Krok {index + 1}: {label}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </header>

      <div className={styles.workspace}>
        <aside className={styles.art} data-color={starterColor} aria-label="Przewodnik Lumi">
          <div className={styles.stageHero}>
            <div className={styles.mascotWrap} aria-hidden="true">
              <motion.div
                key={`${step}-${starterColor}`}
                className={styles.lumi}
                initial={reduced ? false : { y: 6, scale: 0.96, opacity: 0.9 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              >
                <LumiMascot
                  size="sm"
                  mood={lumiMood}
                  loadout={{ colorScheme: starterColor }}
                  tutorScholarCap={step === 0}
                  className={styles.lumiMobile}
                />
                <LumiMascot
                  size="xl"
                  mood={lumiMood}
                  loadout={{ colorScheme: starterColor }}
                  tutorScholarCap={step === 0}
                  className={styles.lumiDesktop}
                />
              </motion.div>
            </div>

            <div className={styles.stageCopy}>
              <div className={styles.speechBubble} aria-live="polite">
                <p>{lumiSpeech}</p>
              </div>
            </div>
          </div>
        </aside>

        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={step}
            className={styles.card}
            initial={reduced ? false : { opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: -8 }}
            transition={{ duration: reduced ? 0 : 0.18 }}
            aria-labelledby={`family-step-${step}`}
          >
            {step === 0 && (
              <>
                <div className={styles.headingBlock}>
                  <h1 id="family-step-0" data-step={0} tabIndex={-1} ref={setHeadingRef}>
                    Wybierz przedmiot na start
                  </h1>
                </div>

                <div className={styles.subjectGrid} role="group" aria-label="Przedmioty Egzaminu Ósmoklasisty">
                  {SUBJECT_OPTIONS.map((subject) => {
                    const active = selectedSubject === subject.id;
                    return (
                      <button
                        key={subject.id}
                        type="button"
                        className={styles.subjectCard}
                        data-tone={subject.tone}
                        aria-pressed={active}
                        onClick={() => {
                          playSound('tap');
                          setSelectedSubject(subject.id);
                        }}
                      >
                        <SubjectBadgeSvg
                          subject={subject.id}
                          size={42}
                          className={styles.subjectBadge}
                        />
                        <span className={styles.subjectBody}>
                          <strong>{subject.label}</strong>
                          <small>{subject.subtitle}</small>
                        </span>
                        <span className={styles.subjectCheck} aria-hidden="true">
                          {active ? <Check size={15} strokeWidth={3} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className={styles.ctaStack}>
                  <TactileButton fullWidth size="lg" onClick={() => goTo(1)}>
                    <span>Dalej: Twój plan</span>
                    <ArrowRight size={19} aria-hidden="true" />
                  </TactileButton>

                  <TactileButton
                    fullWidth
                    variant="secondary"
                    size="md"
                    onClick={() => finish({ startFirstLesson: true, subjectOverride: 'math' })}
                  >
                    <BookOpen size={18} aria-hidden="true" />
                    <span>Zacznij 1. lekcję od razu</span>
                  </TactileButton>
                </div>

                <div className={styles.helperRow}>
                  <button
                    type="button"
                    className={styles.helperButton}
                    onClick={handleJumpAsGuardian}
                  >
                    <ShieldCheck size={16} aria-hidden="true" />
                    <span>Jestem opiekunem</span>
                  </button>
                  <button
                    type="button"
                    className={styles.helperButton}
                    onClick={handleOpenLogin}
                  >
                    <LogIn size={16} aria-hidden="true" />
                    <span>Mam już konto</span>
                  </button>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className={styles.headingBlock}>
                  <h2 id="family-step-1" data-step={1} tabIndex={-1} ref={setHeadingRef}>
                    Twój plan i Lumi
                  </h2>
                  <p className={styles.lead}>Zmienisz wszystko później w Profilu.</p>
                </div>

                <div className={styles.sectionBlock}>
                  <span className={styles.sectionLabel}>Etap</span>
                  <div className={styles.choiceGrid} role="group" aria-label="Etap przygotowań E8">
                    {STAGE_OPTIONS.map((stage) => (
                      <button
                        key={stage.id}
                        type="button"
                        className={styles.choiceButton}
                        aria-pressed={studyStage === stage.id}
                        onClick={() => {
                          playSound('tap');
                          setStudyStage(stage.id);
                        }}
                      >
                        <strong>{stage.label}</strong>
                        <small>{stage.caption}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.sectionBlock}>
                  <span className={styles.sectionLabel}>Cel dzienny</span>
                  <div className={styles.choiceGrid} role="group" aria-label="Dzienny cel nauki">
                    {DAILY_GOAL_OPTIONS.map((goal) => (
                      <button
                        key={goal.minutes}
                        type="button"
                        className={styles.choiceButton}
                        aria-pressed={dailyGoalMinutes === goal.minutes}
                        onClick={() => {
                          playSound('tap');
                          setDailyGoalMinutes(goal.minutes);
                        }}
                      >
                        <strong>{goal.label}</strong>
                        <small>{goal.caption}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.sectionBlock}>
                  <span className={styles.sectionLabel}>Styl Lumi</span>
                  <div className={styles.colorGrid} role="group" aria-label="Kolor startowy Lumi">
                    {STARTER_COLORS.map((color) => {
                      const active = starterColor === color.id;
                      return (
                        <button
                          key={color.id}
                          type="button"
                          className={styles.colorButton}
                          data-tone={color.tone}
                          aria-pressed={active}
                          onClick={() => handleColorSelect(color.id)}
                        >
                          <span className={styles.swatch} data-tone={color.tone} aria-hidden="true">
                            {active ? <Check size={12} strokeWidth={3} /> : null}
                          </span>
                          <span>{color.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.sectionBlock}>
                  <label htmlFor={nickId} className={styles.sectionLabel}>
                    Ksywka ucznia
                  </label>
                  <div className={styles.nicknameRow}>
                    <input
                      ref={nickInputRef}
                      id={nickId}
                      type="text"
                      value={nickname}
                      maxLength={20}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="np. BłyskLogiki"
                      className={styles.nicknameInput}
                      aria-invalid={Boolean(nicknameError)}
                      aria-describedby={nicknameError ? `${nickHintId} ${nickErrorId}` : nickHintId}
                      onChange={(event) => handleNicknameChange(event.target.value)}
                    />
                    <button
                      type="button"
                      className={styles.randomBtn}
                      onClick={handleRandomNickname}
                    >
                      <Shuffle size={16} aria-hidden="true" />
                      <span>Losuj</span>
                    </button>
                  </div>
                  <p id={nickHintId} className={styles.fieldHint}>
                    Bez imienia i nazwiska.
                  </p>
                  {nicknameError && (
                    <p id={nickErrorId} role="alert" className={styles.fieldError}>
                      {nicknameError}
                    </p>
                  )}
                </div>

                <TactileButton fullWidth size="lg" onClick={handleStep2Next}>
                  <span>Dalej: wiek i start</span>
                  <ArrowRight size={19} aria-hidden="true" />
                </TactileButton>
              </>
            )}

            {step === 2 && (
              <>
                <div className={styles.headingBlock}>
                  <h2 id="family-step-2" data-step={2} tabIndex={-1} ref={setHeadingRef}>
                    Wiek i start
                  </h2>
                  <p className={styles.lead}>
                    Wybierz przedział wieku. Nie pytamy o datę urodzenia.
                  </p>
                </div>

                <div
                  className={styles.ageGroup}
                  role="radiogroup"
                  aria-labelledby="family-step-2"
                >
                  {AGE_BRACKET_OPTIONS.map((option, index) => {
                    const checked = ageBracket === option.id;
                    const tabIndex = ageBracket
                      ? checked
                        ? 0
                        : -1
                      : index === 0
                      ? 0
                      : -1;
                    return (
                      <button
                        key={option.id}
                        ref={(el) => {
                          ageRadioRefs.current[index] = el;
                        }}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        tabIndex={tabIndex}
                        className={styles.ageOption}
                        onClick={() => handleSelectAgeBracket(option.id)}
                        onKeyDown={(event) => handleAgeRadioKeyDown(event, index)}
                      >
                        <span className={styles.radioDot} aria-hidden="true">
                          <span className={styles.radioInner} />
                        </span>
                        <span className={styles.ageOptionText}>
                          <strong>{option.label}</strong>
                          <small>{option.shortHint}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!selectedAgeRule ? (
                  <div className={styles.neutralNotice} role="status">
                    <ShieldCheck size={18} aria-hidden="true" />
                    <p>Wybierz przedział wieku, aby przejść dalej.</p>
                  </div>
                ) : (
                  <div className={styles.legalPanel}>
                    <div className={styles.legalCard} aria-live="polite">
                      <div className={styles.legalHeader}>
                        <ShieldCheck size={17} aria-hidden="true" />
                        <h3>{selectedAgeRule.legalTitle}</h3>
                      </div>
                      <p>{getShortLegalSummary(selectedAgeRule.id, adultConsentPath)}</p>
                      <details className={styles.legalDetails}>
                        <summary>Szczegóły prawne (RODO i KC)</summary>
                        <p>{selectedAgeRule.legalExplanation}</p>
                      </details>
                    </div>

                    {ageBracket === 'adult_or_guardian' && (
                      <div className={styles.sectionBlock}>
                        <span className={styles.sectionLabel}>Dla kogo zakładasz konto?</span>
                        <div
                          className={styles.adultToggle}
                          role="group"
                          aria-label="Tryb konta dla osoby pełnoletniej lub opiekuna"
                        >
                          <button
                            type="button"
                            className={styles.choiceButton}
                            aria-pressed={adultConsentPath === 'guardian_for_minor'}
                            onClick={() => {
                              playSound('tap');
                              setAdultConsentPath('guardian_for_minor');
                            }}
                          >
                            <strong>Dla ucznia (&lt; 16 lat)</strong>
                            <small>Konto zakłada opiekun</small>
                          </button>
                          <button
                            type="button"
                            className={styles.choiceButton}
                            aria-pressed={adultConsentPath === 'self_16_plus'}
                            onClick={() => {
                              playSound('tap');
                              setAdultConsentPath('self_16_plus');
                            }}
                          >
                            <strong>Dla siebie (18+)</strong>
                            <small>Pełne konto własne</small>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className={styles.ctaStack}>
                      {(ageBracket === 'under_13' || ageBracket === 'age_13_15') && (
                        <>
                          {selectedSubject === 'math' ? (
                            <TactileButton
                              fullWidth
                              size="lg"
                              onClick={() => finish({ startFirstLesson: true })}
                            >
                              <BookOpen size={19} aria-hidden="true" />
                              <span>Start: 1. lekcja bez konta</span>
                            </TactileButton>
                          ) : (
                            <>
                              <TactileButton
                                fullWidth
                                size="lg"
                                onClick={() =>
                                  finish({ startFirstLesson: false, openTab: 'learn' })
                                }
                              >
                                <BookOpen size={19} aria-hidden="true" />
                                <span>Start: plan {selectedSubjectLabel}</span>
                              </TactileButton>
                              <TactileButton
                                fullWidth
                                variant="secondary"
                                size="md"
                                onClick={() =>
                                  finish({ startFirstLesson: true, subjectOverride: 'math' })
                                }
                              >
                                <span>1. lekcja z matematyki</span>
                              </TactileButton>
                            </>
                          )}

                          <TactileButton
                            fullWidth
                            variant="secondary"
                            size="md"
                            onClick={() =>
                              openAccountModal({
                                initialAgeBracket: ageBracket,
                                initialConsentPath: 'guardian_for_minor',
                                initialMode: 'register',
                                skipGuardianGate: false,
                              })
                            }
                          >
                            <UserCheck size={18} aria-hidden="true" />
                            <span>Załóż konto z opiekunem</span>
                          </TactileButton>
                        </>
                      )}

                      {ageBracket === 'age_16_17' && (
                        <>
                          <TactileButton
                            fullWidth
                            size="lg"
                            onClick={() =>
                              openAccountModal({
                                initialAgeBracket: 'age_16_17',
                                initialConsentPath: 'self_16_plus',
                                initialMode: 'register',
                                skipGuardianGate: false,
                              })
                            }
                          >
                            <UserCheck size={19} aria-hidden="true" />
                            <span>Załóż darmowe konto i zacznij</span>
                          </TactileButton>

                          <TactileButton
                            fullWidth
                            variant="secondary"
                            size="md"
                            onClick={() =>
                              selectedSubject === 'math'
                                ? finish({ startFirstLesson: true })
                                : finish({ startFirstLesson: false, openTab: 'learn' })
                            }
                          >
                            <BookOpen size={18} aria-hidden="true" />
                            <span>
                              {selectedSubject === 'math'
                                ? 'Start bez konta (1. lekcja)'
                                : `Start bez konta: ${selectedSubjectLabel}`}
                            </span>
                          </TactileButton>
                        </>
                      )}

                      {ageBracket === 'adult_or_guardian' && (
                        <>
                          <TactileButton
                            fullWidth
                            size="lg"
                            onClick={() =>
                              openAccountModal({
                                initialAgeBracket: 'adult_or_guardian',
                                initialConsentPath: adultConsentPath,
                                initialMode: 'register',
                                skipGuardianGate: false,
                              })
                            }
                          >
                            <UserCheck size={19} aria-hidden="true" />
                            <span>Załóż konto i zacznij</span>
                          </TactileButton>

                          <TactileButton
                            fullWidth
                            variant="secondary"
                            size="md"
                            onClick={() =>
                              selectedSubject === 'math'
                                ? finish({ startFirstLesson: true })
                                : finish({ startFirstLesson: false, openTab: 'learn' })
                            }
                          >
                            <BookOpen size={18} aria-hidden="true" />
                            <span>
                              {selectedSubject === 'math'
                                ? 'Start bez konta (1. lekcja)'
                                : `Start bez konta: ${selectedSubjectLabel}`}
                            </span>
                          </TactileButton>
                        </>
                      )}
                    </div>
                  </div>
                )}

                <nav className={styles.legalLinks} aria-label="Dokumenty prawne i informacje dla opiekunów">
                  <a
                    href="/prywatnosc"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.legalLink}
                  >
                    <span>Prywatność i RODO</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                  <a
                    href="/pro#opiekunowie"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.legalLink}
                  >
                    <span>Dla opiekunów</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                </nav>
              </>
            )}
          </motion.section>
        </AnimatePresence>
      </div>

      {modalConfig.open && (
        <CloudAccountModal
          open
          onClose={() => setModalConfig((prev) => ({ ...prev, open: false }))}
          onSuccess={() =>
            finish({
              startFirstLesson: false,
              openTab: selectedSubject !== 'math' ? 'learn' : 'start',
            })
          }
          skipGuardianGate={modalConfig.skipGuardianGate}
          showPlanLink={false}
          initialAgeBracket={modalConfig.initialAgeBracket}
          initialConsentPath={modalConfig.initialConsentPath}
          initialMode={modalConfig.initialMode}
        />
      )}
    </main>
  );
}
