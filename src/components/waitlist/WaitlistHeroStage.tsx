'use client';

import React, { useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Eye,
  LockKeyhole,
  MailCheck,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { JasneBulbMark } from '../brand/JasneLogo';
import { LumiMascot } from '../mascot/LumiMascot';
import { SPRING_SNAPPY, SPRING_TACTILE } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import type { LumiMood } from '../../types/domain';

type StageTab = 'pass' | 'lesson' | 'safety';
type DemoSubject = 'math' | 'polish';

const STAGE_TABS: ReadonlyArray<{
  id: StageTab;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'pass', label: 'Przepustka E8Pass', icon: Ticket },
  { id: 'lesson', label: 'Mikrolekcja Bento', icon: BookOpen },
  { id: 'safety', label: 'Bezpieczny start', icon: ShieldCheck },
];

interface DemoTask {
  subjectLabel: string;
  tag: string;
  question: string;
  options: ReadonlyArray<{ id: string; text: string }>;
  correctId: string;
  trapLabel: string;
  trapExplanation: string;
}

const DEMO_TASKS: Record<DemoSubject, DemoTask> = {
  math: {
    subjectLabel: 'Matematyka · Procenty',
    tag: 'Zadanie CKE',
    question:
      'Cenę plecaka obniżono o\u00A020%, a\u00A0następnie podwyższono o\u00A020%. Czy końcowa cena wróciła do\u00A0początkowej?',
    options: [
      { id: 'A', text: 'Tak, bo -20% i\u00A0+20% znoszą się do\u00A0zera' },
      { id: 'B', text: 'Nie, cena końcowa wynosi 96% ceny wyjściowej' },
      { id: 'C', text: 'Nie, cena końcowa wynosi 104% ceny wyjściowej' },
    ],
    correctId: 'B',
    trapLabel: 'Pułapka zmiany bazy procentowej',
    trapExplanation:
      'Po obniżce o\u00A020% liczysz podwyżkę z\u00A0niższej kwoty (80%). 0,8\u00A0×\u00A01,2\u00A0=\u00A00,96, czyli plecak jest tańszy o\u00A04%.',
  },
  polish: {
    subjectLabel: 'Język polski · Kamienie na\u00A0szaniec',
    tag: 'Paszport Lektury',
    question:
      'Która z\u00A0akcji Małego Sabotażu została przeprowadzona przez bohaterów jako wyraz oporu w\u00A0okupowanej Warszawie?',
    options: [
      { id: 'A', text: 'Akcja pod Arsenałem i\u00A0odbicie Rudego z\u00A0rąk Gestapo' },
      { id: 'B', text: 'Zrywanie flag ze\u00A0swastyką i\u00A0malowanie znaku Polski Walczącej' },
      { id: 'C', text: 'Wysadzenie mostu pod Czarnocinem przez oddział Zośki' },
    ],
    correctId: 'B',
    trapLabel: 'Pułapka mylenia Małego Sabotażu z\u00A0dywersją',
    trapExplanation:
      'Zrywanie flag i\u00A0kotwica Polski Walczącej to Mały Sabotaż (Wawer). Akcja pod Arsenałem i\u00A0Czarnocin to późniejsze akcje zbrojne Grup Szturmowych.',
  },
};

const SAFETY_STEPS = [
  {
    step: '01',
    title: 'Uczeń wybiera przedmioty i\u00A0klasę',
    detail:
      'Na\u00A0starcie bez podawania wrażliwych danych osobowych — wystarczy sama ksywka i\u00A0adres opiekuna.',
    icon: Calculator,
  },
  {
    step: '02',
    title: 'Rodzic potwierdza zapis jednym kliknięciem',
    detail:
      'Na\u00A0dedykowanej stronie z\u00A0jasną informacją art.\u00A08 RODO i\u00A0oddzielną, dobrowolną zgodą na\u00A0kod\u00A0-50%.',
    icon: MailCheck,
  },
  {
    step: '03',
    title: 'Rezerwacja -50% E8Pass i\u00A0zero reklam',
    detail:
      'Brak karty płatniczej teraz, zero automatycznych subskrypcji i\u00A0pełna kontrola po\u00A0stronie dorosłego.',
    icon: LockKeyhole,
  },
] as const;

export function WaitlistHeroStage({ onReserveClick }: { onReserveClick: () => void }) {
  const prefersReduced = useHydrationSafeReducedMotion();
  const [activeTab, setActiveTab] = useState<StageTab>('pass');
  const [demoSubject, setDemoSubject] = useState<DemoSubject>('math');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [trapRevealed, setTrapRevealed] = useState(false);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 220, damping: 24 });
  const springY = useSpring(pointerY, { stiffness: 220, damping: 24 });
  const rotateY = useTransform(springX, [-0.5, 0.5], [-6, 6]);
  const rotateX = useTransform(springY, [-0.5, 0.5], [6, -6]);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleCardPointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const activeTask = DEMO_TASKS[demoSubject];
  const isCorrect = selectedOption === activeTask.correctId;
  const lessonMood: LumiMood = isCorrect
    ? 'celebrate'
    : selectedOption !== null
      ? 'supportive'
      : trapRevealed
        ? 'happy'
        : 'thinking';

  return (
    <div className="w-full max-w-xl mx-auto lg:mx-0">
      {/* Pasek przełącznika 3 widoków */}
      <div
        role="tablist"
        aria-label="Interaktywny podgląd JASNE E8"
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
      >
        {STAGE_TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`hero-tab-${id}`}
              aria-selected={active}
              aria-controls={`hero-panel-${id}`}
              onClick={() => setActiveTab(id)}
              className={`relative min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-display font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--on-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="hero-stage-tab"
                  transition={prefersReduced ? { duration: 0.12 } : SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] border border-[var(--accent-primary-edge)] shadow-[0_3px_0_0_var(--accent-primary-edge)]"
                  aria-hidden="true"
                />
              )}
              <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" aria-hidden />
              <span className="relative z-10 truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Kontener aktywnego widoku */}
      <div className="mt-4">
        <AnimatePresence mode="wait">
          {activeTab === 'pass' && (
            <motion.div
              key="pass"
              role="tabpanel"
              id="hero-panel-pass"
              aria-labelledby="hero-tab-pass"
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              style={{ perspective: 900 }}
            >
              <motion.div
                onPointerMove={handleCardPointerMove}
                onPointerLeave={handleCardPointerLeave}
                style={
                  prefersReduced
                    ? undefined
                    : {
                        rotateX,
                        rotateY,
                        transformStyle: 'preserve-3d',
                      }
                }
                className="relative overflow-hidden rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--accent-primary)]/75 shadow-[0_8px_0_0_var(--border-3d-edge)]"
              >
                {/* Delikatny połysk biletu */}
                {!prefersReduced && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shine-sweep"
                  />
                )}

                {/* Górna sekcja biletu */}
                <div className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <JasneBulbMark size={48} animated="ignition" framed />
                      <div>
                        <p className="text-xs font-bold text-[var(--accent-text)] font-display">
                          Pula Startowa E8Pass
                        </p>
                        <h2 className="text-lg sm:text-xl font-extrabold font-display tracking-tight text-[var(--text-primary)]">
                          Przepustka E8Pass
                        </h2>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-extrabold font-mono tabular-nums text-[var(--success-text)]">
                      0&nbsp;zł teraz
                    </span>
                  </div>

                  {/* Główna wartość oferty */}
                  <div className="mt-5 p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Rabat na&nbsp;start dla listy oczekujących
                      </span>
                      <div className="mt-1 flex items-baseline gap-2.5">
                        <span className="text-4xl sm:text-5xl font-black font-display tracking-tight tabular-nums text-[var(--accent-text)]">
                          -50%
                        </span>
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                          na&nbsp;pierwsze 2&nbsp;miesiące
                        </span>
                      </div>
                    </div>
                    <div className="text-left sm:text-right">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success)]/15 border border-[var(--success)]/35 px-3 py-1 text-xs font-bold text-[var(--success-text)]">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Bez podawania karty
                      </span>
                    </div>
                  </div>

                  {/* Zakres przedmiotów w pigułce */}
                  <ul className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    {[
                      'Matematyka: 20\u00A0działów',
                      'Polski: 13\u00A0Paszportów',
                      'Angielski + AI Tutor',
                    ].map((item) => (
                      <li
                        key={item}
                        className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-2 font-semibold text-[var(--text-secondary)]"
                      >
                        <CheckCircle2
                          className="w-3.5 h-3.5 shrink-0 text-[var(--accent-text)]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Perforowana linia oderwania biletu */}
                <div className="relative flex items-center" aria-hidden="true">
                  <span className="-ml-3 w-6 h-6 rounded-full bg-[var(--bg-canvas)] border-r-2 border-[var(--accent-primary)]/75 shrink-0" />
                  <div className="w-full border-t-2 border-dashed border-[var(--border-subtle)] mx-2" />
                  <span className="-mr-3 w-6 h-6 rounded-full bg-[var(--bg-canvas)] border-l-2 border-[var(--accent-primary)]/75 shrink-0" />
                </div>

                {/* Dolny odcinek biletu */}
                <div className="px-5 py-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-elevated)]/65">
                  <div className="text-xs text-[var(--text-secondary)]">
                    <span className="font-bold text-[var(--text-primary)]">
                      Darmowe konto zostaje na&nbsp;zawsze.
                    </span>{' '}
                    Kod&nbsp;-50% wyślemy dopiero w&nbsp;dniu startu E8Pass.
                  </div>
                  <button
                    type="button"
                    onClick={onReserveClick}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--on-accent)] border-2 border-[var(--accent-primary-edge)] shadow-[0_3px_0_0_var(--accent-primary-edge)] text-xs font-extrabold font-display inline-flex items-center gap-1.5 cursor-pointer active:translate-y-0.5 transition-transform"
                  >
                    <span>Zarezerwuj miejsce</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {activeTab === 'lesson' && (
            <motion.div
              key="lesson"
              role="tabpanel"
              id="hero-panel-lesson"
              aria-labelledby="hero-tab-lesson"
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] shadow-[0_8px_0_0_var(--border-3d-edge)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  {(['math', 'polish'] as const).map((subj) => {
                    const isSubj = demoSubject === subj;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => {
                          setDemoSubject(subj);
                          setSelectedOption(null);
                          setTrapRevealed(false);
                        }}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-display font-bold cursor-pointer transition-colors ${
                          isSubj
                            ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {subj === 'math' ? 'Matematyka' : 'Język polski'}
                      </button>
                    );
                  })}
                </div>
                <span className="rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-bold text-[var(--info-text)]">
                  {activeTask.tag}
                </span>
              </div>

              <div>
                <p className="text-xs font-bold text-[var(--accent-text)]">
                  {activeTask.subjectLabel}
                </p>
                <p className="mt-1.5 text-sm sm:text-base font-bold leading-snug text-[var(--text-primary)]">
                  {activeTask.question}
                </p>
              </div>

              <div className="space-y-2">
                {activeTask.options.map((opt) => {
                  const chosen = selectedOption === opt.id;
                  const right = opt.id === activeTask.correctId;
                  const showState = selectedOption !== null;
                  let stateStyle =
                    'bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-[var(--text-secondary)]';
                  if (showState && right) {
                    stateStyle =
                      'bg-[var(--success)]/15 border-[var(--success)] text-[var(--text-primary)]';
                  } else if (showState && chosen && !right) {
                    stateStyle =
                      'bg-[var(--danger)]/15 border-[var(--danger)] text-[var(--text-primary)]';
                  }

                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      whileTap={prefersReduced ? undefined : { scale: 0.985 }}
                      transition={SPRING_TACTILE}
                      onClick={() => {
                        setSelectedOption(opt.id);
                        setTrapRevealed(true);
                      }}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border-2 text-left text-xs sm:text-sm font-medium flex items-center gap-3 cursor-pointer transition-colors ${stateStyle}`}
                    >
                      <span className="w-6 h-6 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] grid place-items-center text-xs font-extrabold font-mono shrink-0">
                        {opt.id}
                      </span>
                      <span className="min-w-0 flex-1">{opt.text}</span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Przycisk odkrycia pułapki CKE i reakcja Lumi */}
              <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3">
                  <LumiMascot mood={lessonMood} size="xs" />
                  <div className="min-w-0 text-xs leading-relaxed">
                    {trapRevealed ? (
                      <>
                        <p className="font-extrabold text-[var(--accent-text)]">
                          {isCorrect
                            ? 'Celny strzał! '
                            : selectedOption !== null
                              ? 'Blisko! Zwróć uwagę: '
                              : ''}
                          {activeTask.trapLabel}
                        </p>
                        <p className="mt-0.5 text-[var(--text-secondary)]">
                          {activeTask.trapExplanation}
                        </p>
                      </>
                    ) : (
                      <p className="text-[var(--text-secondary)]">
                        Kliknij odpowiedź albo sprawdź, gdzie na&nbsp;arkuszu CKE uczniowie najczęściej tracą punkt.
                      </p>
                    )}
                  </div>
                </div>

                {!trapRevealed && (
                  <button
                    type="button"
                    onClick={() => setTrapRevealed(true)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] hover:border-[var(--accent-primary)] text-xs font-bold font-display inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                    <span>Odkryj pułapkę CKE</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'safety' && (
            <motion.div
              key="safety"
              role="tabpanel"
              id="hero-panel-safety"
              aria-labelledby="hero-tab-safety"
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] shadow-[0_8px_0_0_var(--border-3d-edge)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[var(--info-text)]">
                    Zgodne z&nbsp;art.&nbsp;8 RODO w&nbsp;Polsce (próg 16&nbsp;lat)
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold font-display">
                    Bezpieczna ścieżka dla ucznia i&nbsp;rodzica
                  </h2>
                </div>
                <LumiMascot mood="supportive" size="xs" />
              </div>

              <ol className="space-y-3">
                {SAFETY_STEPS.map((item, idx) => {
                  const StepIcon = item.icon;
                  return (
                    <motion.li
                      key={item.step}
                      initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.2,
                        delay: prefersReduced ? 0 : idx * 0.055,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] grid place-items-center shrink-0 text-[var(--accent-text)] font-extrabold font-mono text-xs">
                        <StepIcon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono font-bold text-[var(--info-text)]">
                            {item.step}
                          </span>
                          <h3 className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                            {item.title}
                          </h3>
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {item.detail}
                        </p>
                      </div>
                    </motion.li>
                  );
                })}
              </ol>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
