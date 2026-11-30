'use client';

import React, { useId, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  Share2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { LumiMood, SubjectId } from '../../types/domain';
import type { WaitlistGrade, WaitlistRole, WaitlistStatus } from '../../lib/waitlist';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import { SPRING_SNAPPY, SPRING_TACTILE } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import {
  formatGradeLabel,
  formatSubjectList,
  GRADE_OPTIONS,
  ROLE_OPTIONS,
  SUBJECT_OPTIONS,
} from './waitlistConstants';

interface SubmitSuccessState {
  status: WaitlistStatus;
  promoReserved: boolean;
  promoCodeLabel: string;
  confirmPath?: string;
  alreadyRegistered: boolean;
  role: WaitlistRole;
  grade: WaitlistGrade;
  subjects: SubjectId[];
  studentNickname?: string;
}

export function WaitlistFormSection() {
  const formId = useId();
  const prefersReduced = useHydrationSafeReducedMotion();

  const [role, setRole] = useState<WaitlistRole>('parent_guardian');
  const [grade, setGrade] = useState<WaitlistGrade>('grade8');
  const [subjects, setSubjects] = useState<SubjectId[]>(['math', 'polish']);
  const [studentNickname, setStudentNickname] = useState('');
  const [email, setEmail] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [waitlistNoticeAccepted, setWaitlistNoticeAccepted] = useState(false);
  const [guardianAuthorityConfirmed, setGuardianAuthorityConfirmed] = useState(false);
  const [age16PlusConfirmed, setAge16PlusConfirmed] = useState(false);
  const [promoEmailAccepted, setPromoEmailAccepted] = useState(true);
  const [website, setWebsite] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<SubmitSuccessState | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const originUrl = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => '',
  );
  const canNativeShare = useSyncExternalStore(
    emptySubscribe,
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    () => false,
  );

  const toggleSubject = (subjectId: SubjectId) => {
    setErrorMessage(null);
    setSubjects((prev) => {
      if (prev.includes(subjectId)) {
        if (prev.length === 1) return prev;
        return prev.filter((id) => id !== subjectId);
      }
      return [...prev, subjectId];
    });
  };

  const handleRoleChange = (nextRole: WaitlistRole) => {
    setRole(nextRole);
    setErrorMessage(null);
    if (nextRole === 'student_under_16') {
      setPromoEmailAccepted(false);
    }
  };

  const triggerConfetti = async () => {
    if (prefersReduced) return;
    try {
      const confettiModule = await import('canvas-confetti');
      const confetti = confettiModule.default;
      confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.65 },
        colors: ['#FFB800', '#10B981', '#38BDF8'],
        disableForReducedMotion: true,
      });
    } catch {
      // Decorative celebration only; ignore load failures
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (subjects.length === 0) {
      setErrorMessage('Wybierz co najmniej jeden przedmiot E8.');
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        role === 'student_under_16'
          ? {
              role,
              grade,
              subjects,
              studentNickname: studentNickname.trim() || undefined,
              guardianEmail: guardianEmail.trim(),
              website,
            }
          : {
              role,
              grade,
              subjects,
              studentNickname: studentNickname.trim() || undefined,
              email: email.trim(),
              waitlistNoticeAccepted,
              guardianAuthorityConfirmed:
                role === 'parent_guardian' ? guardianAuthorityConfirmed : false,
              age16PlusConfirmed: role === 'student_16_plus' ? age16PlusConfirmed : false,
              promoEmailAccepted,
              website,
            };

      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            status?: WaitlistStatus;
            promoReserved?: boolean;
            promoCodeLabel?: string;
            confirmPath?: string;
            alreadyRegistered?: boolean;
          }
        | null;

      if (!res.ok || !json?.ok || !json.status) {
        setErrorMessage(json?.error ?? 'Nie udało się zapisać zgłoszenia. Sprawdź wpisane dane.');
        return;
      }

      setSuccessData({
        status: json.status,
        promoReserved: Boolean(json.promoReserved),
        promoCodeLabel: json.promoCodeLabel ?? 'E8PASS -50% (2 mies.)',
        confirmPath: json.confirmPath,
        alreadyRegistered: Boolean(json.alreadyRegistered),
        role,
        grade,
        subjects,
        studentNickname: studentNickname.trim() || undefined,
      });

      if (json.status === 'confirmed') {
        void triggerConfetti();
      }
    } catch {
      setErrorMessage('Brak połączenia z serwerem. Spróbuj ponownie za chwilę.');
    } finally {
      setSubmitting(false);
    }
  };

  const fullConfirmUrl = successData?.confirmPath
    ? originUrl
      ? `${originUrl}${successData.confirmPath}`
      : successData.confirmPath
    : '';

  const handleCopyGuardianLink = async () => {
    if (!fullConfirmUrl) return;
    try {
      await navigator.clipboard.writeText(fullConfirmUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2600);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleShareGuardianLink = async () => {
    if (!fullConfirmUrl || !canNativeShare) return;
    try {
      await navigator.share({
        title: 'Potwierdzenie listy startowej JASNE E8',
        text: 'Prośba o potwierdzenie zapisu na listę startową JASNE E8 i rezerwację zniżki -50% na E8Pass.',
        url: fullConfirmUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const activeRoleMeta = ROLE_OPTIONS.find((item) => item.id === role) ?? ROLE_OPTIONS[0];

  const getLumiState = (): { mood: LumiMood; speech: string } => {
    if (successData) {
      if (successData.status === 'pending_guardian') {
        return {
          mood: 'supportive',
          speech:
            'Zgłoszenie czeka na\u00A0rodzica! Wyślij mu link, aby potwierdzić udział i\u00A0odblokować\u00A0-50%.',
        };
      }
      if (successData.promoReserved) {
        return {
          mood: 'celebrate',
          speech:
            'Miejsce i\u00A0kod -50% na\u00A02\u00A0miesiące E8Pass zarezerwowane! Widzimy się na\u00A0starcie.',
        };
      }
      return {
        mood: 'happy',
        speech:
          'Jesteś na\u00A0liście startowej JASNE E8! Wyślemy wiadomość, gdy otworzymy pełny dostęp.',
      };
    }

    if (submitting) {
      return { mood: 'thinking', speech: 'Zapisuję Twoje zgłoszenie na\u00A0listę startową…' };
    }

    if (role === 'student_under_16') {
      return {
        mood: 'supportive',
        speech:
          'Wpisz e-mail rodzica lub opiekuna. Na\u00A0końcu dostaniesz gotowy link do\u00A0przekazania.',
      };
    }

    if (promoEmailAccepted) {
      return {
        mood: 'happy',
        speech: `Świetnie! Karta rezerwuje -50% na\u00A0${formatSubjectList(subjects).toLowerCase()}.`,
      };
    }

    return {
      mood: 'idle',
      speech: 'Wybierz przedmioty E8 i\u00A0wpisz adres e-mail, a\u00A0przygotuję Twoją przepustkę.',
    };
  };

  const lumi = getLumiState();

  return (
    <section
      id="rezerwacja"
      aria-labelledby="waitlist-form-title"
      className="py-12 sm:py-16 scroll-mt-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold text-[var(--accent-text)] font-display">
            Zapis bez zobowiązań · 0&nbsp;zł teraz
          </p>
          <h2
            id="waitlist-form-title"
            className="mt-2 text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-[var(--text-primary)]"
          >
            Zarezerwuj miejsce na&nbsp;liście startowej i&nbsp;-50%&nbsp;na&nbsp;E8Pass
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            Dla uczniów poniżej 16&nbsp;lat zgłoszenie potwierdza rodzic lub opiekun prawny. Nie pobieramy danych płatniczych i&nbsp;nie wysyłamy spamu.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Lewa kolumna: Formularz lub ekran sukcesu */}
          <div className="lg:col-span-7 rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] p-5 sm:p-7 shadow-[0_6px_0_0_var(--border-3d-edge)]">
            {successData ? (
              <motion.div
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-2xl grid place-items-center shrink-0 border-2 ${
                      successData.status === 'confirmed'
                        ? 'bg-[var(--success)]/15 border-[var(--success)] text-[var(--success-text)]'
                        : 'bg-[var(--info)]/15 border-[var(--info)] text-[var(--info-text)]'
                    }`}
                  >
                    {successData.status === 'confirmed' ? (
                      <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                    ) : (
                      <Clock className="w-6 h-6" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xl font-extrabold font-display text-[var(--text-primary)]">
                      {successData.status === 'confirmed'
                        ? successData.alreadyRegistered
                          ? 'Twój zapis jest już aktywny'
                          : 'Miejsce na liście startowej potwierdzone'
                        : 'Zgłoszenie czeka na potwierdzenie opiekuna'}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
                      {successData.status === 'confirmed'
                        ? successData.promoReserved
                          ? 'Zarezerwowaliśmy zniżkę -50% na pierwsze 2\u00A0miesiące E8Pass. Kod wyślemy w\u00A0dniu startu pełnej wersji.'
                          : 'Zapisaliśmy Cię na listę startową JASNE E8. Otrzymasz powiadomienie, gdy ruszy pełny dostęp.'
                        : 'Poproś rodzica lub opiekuna o\u00A0potwierdzenie zapisu na listę startową przez poniższy link (ważny 7\u00A0dni).'}
                    </p>
                  </div>
                </div>

                {successData.status === 'pending_guardian' && successData.confirmPath && (
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--info)]/50 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold font-display text-[var(--info-text)]">
                        Link potwierdzający dla rodzica lub opiekuna
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                        Ważny 7&nbsp;dni
                      </span>
                    </div>

                    <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-2.5 text-xs font-mono break-all text-[var(--text-primary)] select-all">
                      {fullConfirmUrl}
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <TactileButton
                        variant="primary"
                        size="sm"
                        onClick={handleCopyGuardianLink}
                      >
                        {copiedLink ? (
                          <>
                            <Check className="w-4 h-4" aria-hidden="true" />
                            <span>Skopiowano link</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" aria-hidden="true" />
                            <span>Skopiuj link dla rodzica</span>
                          </>
                        )}
                      </TactileButton>

                      {canNativeShare && (
                        <TactileButton
                          variant="secondary"
                          size="sm"
                          onClick={handleShareGuardianLink}
                        >
                          <Share2 className="w-4 h-4" aria-hidden="true" />
                          <span>Udostępnij</span>
                        </TactileButton>
                      )}

                      <Link
                        href={successData.confirmPath}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold font-display text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
                      >
                        <span>Otwórz stronę potwierdzenia opiekuna</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)]">
                  <Link
                    href="/app"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-2 text-xs font-bold font-display text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
                  >
                    <span>Wypróbuj bezpłatne lekcje już teraz</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setSuccessData(null);
                      setErrorMessage(null);
                    }}
                    className="min-h-[44px] px-3 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Dodaj kolejne zgłoszenie
                  </button>
                </div>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-6">
                {/* Pole honeypot ukryte przed ludźmi i czytnikami ekranu */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor={`${formId}-website`}>Strona internetowa</label>
                  <input
                    id={`${formId}-website`}
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                {/* 1. Wybór roli (3 warianty ze sprężynowym wskaźnikiem layoutId) */}
                <div>
                  <span className="block text-xs font-extrabold font-display text-[var(--text-primary)]">
                    1. Kto zgłasza się na&nbsp;listę?
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Rola zgłaszającego"
                    className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                  >
                    {ROLE_OPTIONS.map((item) => {
                      const active = role === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleRoleChange(item.id)}
                          className={`relative min-h-[44px] px-3 py-2 rounded-xl text-xs font-display font-bold transition-colors cursor-pointer ${
                            active
                              ? 'text-[var(--on-accent)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="waitlist-role-pill"
                              transition={prefersReduced ? { duration: 0.12 } : SPRING_SNAPPY}
                              className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] border border-[var(--accent-primary-edge)] shadow-[0_3px_0_0_var(--accent-primary-edge)]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="relative z-10">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">
                    {activeRoleMeta.description}
                  </p>
                </div>

                {/* 2. Wybór klasy + 3. Przedmioty */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <span className="block text-xs font-extrabold font-display text-[var(--text-primary)]">
                      2. Klasa / etap
                    </span>
                    <div className="mt-2 grid grid-cols-1 gap-2">
                      {GRADE_OPTIONS.map((item) => {
                        const selected = grade === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setGrade(item.id)}
                            aria-pressed={selected}
                            className={`min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] text-[var(--text-primary)]'
                                : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]'
                            }`}
                          >
                            <span className="text-xs font-bold font-display">{item.label}</span>
                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                              {item.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-extrabold font-display text-[var(--text-primary)]">
                      3. Przedmioty E8 (min.&nbsp;1)
                    </span>
                    <div className="mt-2 grid grid-cols-1 gap-2">
                      {SUBJECT_OPTIONS.map((subj) => {
                        const active = subjects.includes(subj.id);
                        return (
                          <motion.button
                            key={subj.id}
                            type="button"
                            whileTap={prefersReduced ? undefined : { scale: 0.985 }}
                            transition={SPRING_TACTILE}
                            onClick={() => toggleSubject(subj.id)}
                            aria-pressed={active}
                            className={`min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--bg-elevated)] border-[var(--success)] text-[var(--text-primary)]'
                                : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block text-xs font-bold font-display">
                                {subj.label}
                              </span>
                              <span className="block text-[11px] text-[var(--text-secondary)]">
                                {subj.scopeNote}
                              </span>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 rounded-md border-2 grid place-items-center shrink-0 ${
                                active
                                  ? 'bg-[var(--success)] border-[var(--success-edge)] text-[var(--on-success)]'
                                  : 'border-[var(--border-subtle)]'
                              }`}
                            >
                              {active && <Check className="w-3.5 h-3.5" />}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 4. Opcjonalna ksywka */}
                <div>
                  <label
                    htmlFor={`${formId}-nickname`}
                    className="block text-xs font-extrabold font-display text-[var(--text-primary)]"
                  >
                    Ksywka ucznia (opcjonalnie)
                  </label>
                  <input
                    id={`${formId}-nickname`}
                    type="text"
                    maxLength={32}
                    value={studentNickname}
                    onChange={(e) => setStudentNickname(e.target.value)}
                    placeholder="np. Kuba8B — wystarczy ksywka, bez nazwiska"
                    className="mt-1.5 w-full min-h-[46px] rounded-xl bg-[var(--bg-canvas)] border-2 border-[var(--border-subtle)] focus:border-[var(--accent-primary)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 outline-none transition-colors"
                  />
                </div>

                {/* 5. Dynamiczne pola e-mail i zgód wg roli */}
                <AnimatePresence mode="wait">
                  {role === 'student_under_16' ? (
                    <motion.div
                      key="under-16-fields"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--info)]/45 p-4"
                    >
                      <div>
                        <label
                          htmlFor={`${formId}-guardian-email`}
                          className="block text-xs font-extrabold font-display text-[var(--text-primary)]"
                        >
                          Adres e-mail rodzica lub opiekuna prawnego
                        </label>
                        <div className="mt-1.5 relative">
                          <Mail
                            className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            id={`${formId}-guardian-email`}
                            type="email"
                            required
                            autoComplete="email"
                            value={guardianEmail}
                            onChange={(e) => {
                              setGuardianEmail(e.target.value);
                              setErrorMessage(null);
                            }}
                            placeholder="np. mama@domena.pl"
                            className="w-full min-h-[48px] rounded-xl bg-[var(--bg-canvas)] border-2 border-[var(--border-subtle)] focus:border-[var(--info)] pl-10 pr-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 outline-none transition-colors"
                          />
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        <ShieldCheck
                          className="w-4 h-4 text-[var(--info-text)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <p>
                          W&nbsp;Polsce próg samodzielnej zgody z&nbsp;art.&nbsp;8 RODO to 16&nbsp;lat. Po&nbsp;wysłaniu wygenerujemy bezpieczny link, który przekażesz rodzicowi lub opiekunowi — dopiero jego potwierdzenie zapisze miejsce i&nbsp;rabat&nbsp;-50%.
                        </p>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={role}
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4"
                    >
                      <div>
                        <label
                          htmlFor={`${formId}-email`}
                          className="block text-xs font-extrabold font-display text-[var(--text-primary)]"
                        >
                          {role === 'parent_guardian'
                            ? 'Adres e-mail rodzica lub opiekuna'
                            : 'Twój adres e-mail'}
                        </label>
                        <div className="mt-1.5 relative">
                          <Mail
                            className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            id={`${formId}-email`}
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              setErrorMessage(null);
                            }}
                            placeholder={
                              role === 'parent_guardian'
                                ? 'np. rodzic@domena.pl'
                                : 'np. imie@domena.pl'
                            }
                            className="w-full min-h-[48px] rounded-xl bg-[var(--bg-canvas)] border-2 border-[var(--border-subtle)] focus:border-[var(--accent-primary)] pl-10 pr-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 outline-none transition-colors"
                          />
                        </div>
                      </div>

                      <div className="space-y-2.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 text-xs leading-relaxed">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={waitlistNoticeAccepted}
                            onChange={(e) => {
                              setWaitlistNoticeAccepted(e.target.checked);
                              setErrorMessage(null);
                            }}
                            className="mt-0.5 w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                          />
                          <span className="text-[var(--text-secondary)]">
                            Zapoznałem(-am) się z&nbsp;{' '}
                            <Link
                              href="/prywatnosc"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-[var(--info-text)] underline"
                            >
                              Polityką prywatności i&nbsp;zasadami RODO
                            </Link>{' '}
                            oraz proszę o&nbsp;jednorazowe powiadomienie o&nbsp;starcie JASNE E8 (art.&nbsp;6 ust.&nbsp;1 lit.&nbsp;a RODO).
                          </span>
                        </label>

                        {role === 'parent_guardian' ? (
                          <label className="flex items-start gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={guardianAuthorityConfirmed}
                              onChange={(e) => {
                                setGuardianAuthorityConfirmed(e.target.checked);
                                setErrorMessage(null);
                              }}
                              className="mt-0.5 w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                            />
                            <span className="text-[var(--text-secondary)]">
                              Potwierdzam, że jestem osobą pełnoletnią (18+) lub rodzicem / opiekunem prawnym ucznia.
                            </span>
                          </label>
                        ) : (
                          <label className="flex items-start gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={age16PlusConfirmed}
                              onChange={(e) => {
                                setAge16PlusConfirmed(e.target.checked);
                                setErrorMessage(null);
                              }}
                              className="mt-0.5 w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                            />
                            <span className="text-[var(--text-secondary)]">
                              Potwierdzam ukończenie 16&nbsp;lat (art.&nbsp;8 RODO). Rozumiem, że ewentualny zakup płatnego planu E8Pass będzie wymagał osoby 18+ lub opiekuna.
                            </span>
                          </label>
                        )}

                        <div className="pt-2 border-t border-[var(--border-subtle)]">
                          <label className="flex items-start gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={promoEmailAccepted}
                              onChange={(e) => setPromoEmailAccepted(e.target.checked)}
                              className="mt-0.5 w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                            />
                            <span className="text-[var(--text-primary)] font-medium">
                              Chcę otrzymać na&nbsp;ten e-mail kod rabatowy{' '}
                              <strong className="text-[var(--accent-text)]">
                                -50% na&nbsp;pierwsze 2&nbsp;miesiące E8Pass
                              </strong>{' '}
                              w&nbsp;dniu premiery (zgoda dobrowolna z&nbsp;art.&nbsp;398 PKE — możesz ją wycofać w&nbsp;każdej chwili).
                            </span>
                          </label>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[var(--danger)]/15 border border-[var(--danger)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <TactileButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={submitting}
                >
                  {submitting ? (
                    <span>Zapisuję zgłoszenie…</span>
                  ) : role === 'student_under_16' ? (
                    <>
                      <span>Wygeneruj link dla rodzica</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : promoEmailAccepted ? (
                    <>
                      <span>Zapisz mnie i&nbsp;zarezerwuj -50% E8Pass</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>Zapisz na&nbsp;listę startową (bez kodu promo)</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </TactileButton>
              </form>
            )}
          </div>

          {/* Prawa kolumna: Żywa Karta Rezerwacji E8Pass + Maskotka Lumi */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <div className="relative overflow-hidden rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--accent-primary)]/60 p-5 sm:p-6 shadow-[0_8px_0_0_var(--border-3d-edge)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-text)]">
                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Podgląd rezerwacji na&nbsp;żywo
                  </span>
                  <h3 className="mt-2.5 text-xl font-extrabold font-display text-[var(--text-primary)]">
                    {studentNickname.trim() || successData?.studentNickname || 'Karta Ucznia E8'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {formatGradeLabel(successData?.grade ?? grade)} · {activeRoleMeta.shortLabel}
                  </p>
                </div>

                {/* Pieczęć statusu po zapisie */}
                <AnimatePresence>
                  {successData && (
                    <motion.div
                      initial={
                        prefersReduced
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 1.18, rotate: -6 }
                      }
                      animate={{ opacity: 1, scale: 1, rotate: -4 }}
                      transition={prefersReduced ? { duration: 0.15 } : SPRING_BOUNCY_STAMP}
                      className={`shrink-0 rounded-xl border-2 px-2.5 py-1.5 text-[10px] font-black font-mono tracking-wider uppercase ${
                        successData.status === 'confirmed' && successData.promoReserved
                          ? 'bg-[var(--success)]/15 border-[var(--success)] text-[var(--success-text)]'
                          : successData.status === 'pending_guardian'
                            ? 'bg-[var(--info)]/15 border-[var(--info)] text-[var(--info-text)]'
                            : 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-text)]'
                      }`}
                    >
                      {successData.status === 'pending_guardian'
                        ? 'CZEKA NA OPIEKUNA'
                        : successData.promoReserved
                          ? 'ZAREZERWOWANO -50%'
                          : 'ZAPISANO NA LISTĘ'}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Wybrane przedmioty */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {(successData?.subjects ?? subjects).map((subjId) => {
                  const found = SUBJECT_OPTIONS.find((item) => item.id === subjId);
                  return (
                    <span
                      key={subjId}
                      className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--text-primary)]"
                    >
                      {found?.label ?? subjId}
                    </span>
                  );
                })}
              </div>

              {/* Pasek zniżki E8Pass */}
              <div className="mt-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Pakiet powitalny E8Pass
                  </span>
                  <span className="block mt-0.5 text-sm font-extrabold font-display text-[var(--text-primary)]">
                    {role === 'student_under_16' && !successData
                      ? 'Odblokuje opiekun (-50% / 2 mies.)'
                      : (successData ? successData.promoReserved : promoEmailAccepted)
                        ? '-50% na pierwsze 2\u00A0miesiące'
                        : 'Lista startowa (bez kodu promo)'}
                  </span>
                </div>
                <span className="text-2xl font-black font-display tabular-nums text-[var(--accent-text)]">
                  -50%
                </span>
              </div>

              {/* Lumi + dymek reakcji */}
              <div className="mt-4 flex items-center gap-3.5 pt-4 border-t border-[var(--border-subtle)]">
                <LumiMascot mood={lumi.mood} size="sm" />
                <div className="min-w-0 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {lumi.speech}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const emptySubscribe = () => () => {};

const SPRING_BOUNCY_STAMP = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 20,
  mass: 0.75,
};
