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
} from 'lucide-react';
import type { LumiMood } from '../../types/domain';
import type { WaitlistStatus } from '../../lib/waitlist';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';

type FormAudience = 'adult_or_16_plus' | 'under_16';

interface SubmitSuccessState {
  status: WaitlistStatus;
  promoReserved: boolean;
  confirmPath?: string;
  alreadyRegistered: boolean;
}

const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const emptySubscribe = () => () => {};

export function WaitlistFormSection() {
  const formId = useId();
  const prefersReduced = useHydrationSafeReducedMotion();

  const [audience, setAudience] = useState<FormAudience>('adult_or_16_plus');
  const [email, setEmail] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [promoEmailAccepted, setPromoEmailAccepted] = useState(false);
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

  const activeEmail = audience === 'under_16' ? guardianEmail : email;
  const hasValidEmailInput = SIMPLE_EMAIL_PATTERN.test(activeEmail.trim());

  const handleAudienceChange = (nextAudience: FormAudience) => {
    setAudience(nextAudience);
    setErrorMessage(null);
  };

  const triggerConfetti = async () => {
    if (prefersReduced) return;
    try {
      const confettiModule = await import('canvas-confetti');
      const confetti = confettiModule.default;
      confetti({
        particleCount: 50,
        spread: 64,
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

    if (!hasValidEmailInput) {
      setErrorMessage(
        audience === 'under_16'
          ? 'Podaj poprawny adres e-mail rodzica lub opiekuna.'
          : 'Podaj poprawny adres e-mail.',
      );
      return;
    }

    if (!termsAccepted || (audience === 'adult_or_16_plus' && !promoEmailAccepted)) {
      setErrorMessage(
        audience === 'adult_or_16_plus'
          ? 'Zaznacz oba oświadczenia, aby zapisać się na\u00A0listę startową i\u00A0odebrać kod -50%.'
          : 'Zaakceptuj Regulamin listy startowej i\u00A0Politykę prywatności.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        audience === 'under_16'
          ? {
              role: 'student_under_16' as const,
              guardianEmail: guardianEmail.trim(),
              website,
            }
          : {
              role: 'student_16_plus' as const,
              email: email.trim(),
              waitlistNoticeAccepted: true,
              age16PlusConfirmed: true,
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
            confirmPath?: string;
            alreadyRegistered?: boolean;
          }
        | null;

      if (!res.ok || !json?.ok || !json.status) {
        setErrorMessage(
          json?.error ?? 'Nie udało się zapisać zgłoszenia. Sprawdź wpisane dane.',
        );
        return;
      }

      setSuccessData({
        status: json.status,
        promoReserved: Boolean(json.promoReserved),
        confirmPath: json.confirmPath,
        alreadyRegistered: Boolean(json.alreadyRegistered),
      });

      if (json.status === 'confirmed') {
        void triggerConfetti();
      }
    } catch {
      setErrorMessage('Brak połączenia z\u00A0serwerem. Spróbuj ponownie za\u00A0chwilę.');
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
        text: 'Prośba o\u00A0potwierdzenie zapisu na\u00A0listę startową JASNE E8 i\u00A0zniżki -50% na\u00A0E8Pass.',
        url: fullConfirmUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const getLumiMood = (): LumiMood => {
    if (successData) {
      return successData.status === 'confirmed' ? 'celebrate' : 'supportive';
    }
    if (submitting) return 'thinking';
    if (hasValidEmailInput) return 'happy';
    return 'idle';
  };

  const lumiMood = getLumiMood();

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-7">
      <div className="flex items-center gap-3.5 pb-5 border-b border-[var(--border-subtle)]">
        <LumiMascot mood={lumiMood} size="xs" />
        <div className="min-w-0">
          <h2
            id="waitlist-form-title"
            className="text-lg sm:text-xl font-extrabold font-display tracking-tight text-[var(--text-primary)]"
          >
            Zapis na&nbsp;listę startową
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Odbierz kod -50% na&nbsp;pierwsze 2&nbsp;miesiące E8Pass.
          </p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {successData ? (
          <motion.div
            key="waitlist-success"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pt-5 space-y-5"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${
                  successData.status === 'confirmed'
                    ? 'bg-[var(--success)]/15 text-[var(--success-text)]'
                    : 'bg-[var(--info)]/15 text-[var(--info-text)]'
                }`}
              >
                {successData.status === 'confirmed' ? (
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Clock className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                  {successData.status === 'confirmed'
                    ? successData.alreadyRegistered
                      ? 'Twój zapis jest już aktywny'
                      : 'Miejsce na\u00A0liście potwierdzone'
                    : 'Przekaż link rodzicowi'}
                </h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {successData.status === 'confirmed'
                    ? successData.promoReserved
                      ? 'Zarezerwowaliśmy kod -50% na\u00A0pierwsze 2\u00A0miesiące E8Pass. Wyślemy go w\u00A0dniu premiery.'
                      : 'Zapisaliśmy Twój adres na\u00A0listę startową JASNE E8. Odezwiemy się w\u00A0dniu premiery.'
                    : 'Zapis potwierdzi rodzic lub opiekun — po\u00A0zatwierdzeniu otrzymacie kod -50% na\u00A0E8Pass. Możesz też od\u00A0razu przekazać poniższy link (ważny 7\u00A0dni):'}
                </p>
              </div>
            </div>

            {successData.status === 'pending_guardian' && successData.confirmPath && (
              <div className="space-y-3">
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-mono break-all text-[var(--text-primary)] select-all">
                  {fullConfirmUrl}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <TactileButton
                    variant="primary"
                    size="sm"
                    onClick={handleCopyGuardianLink}
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Skopiowano</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Skopiuj link</span>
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
                    className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-bold text-[var(--info-text)] underline underline-offset-4"
                  >
                    <span>Otwórz stronę potwierdzenia</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  setSuccessData(null);
                  setErrorMessage(null);
                }}
                className="min-h-[44px] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                Dodaj kolejny adres
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="waitlist-form"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleSubmit}
            noValidate
            className="pt-5 space-y-5"
          >
            {/* Ukryty honeypot */}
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

            {/* Segment control (2 opcje) */}
            <div
              role="radiogroup"
              aria-label="Kogo dotyczy zapis"
              className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)]"
            >
              {(
                [
                  { id: 'adult_or_16_plus', label: 'Mam 16+ lat / jestem rodzicem' },
                  { id: 'under_16', label: 'Mam mniej niż 16\u00A0lat' },
                ] as const
              ).map((opt) => {
                const active = audience === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleAudienceChange(opt.id)}
                    className={`relative min-h-[44px] px-3 py-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--on-accent)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="waitlist-audience-pill"
                        transition={prefersReduced ? { duration: 0.12 } : SPRING_SNAPPY}
                        className="absolute inset-0 rounded-lg bg-[var(--accent-primary)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Jedno pole e-mail */}
            <div>
              <label
                htmlFor={`${formId}-email`}
                className="block text-xs font-bold font-display text-[var(--text-primary)]"
              >
                {audience === 'under_16'
                  ? 'Adres e-mail rodzica lub opiekuna'
                  : 'Adres e-mail'}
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
                  value={activeEmail}
                  onChange={(e) => {
                    if (audience === 'under_16') {
                      setGuardianEmail(e.target.value);
                    } else {
                      setEmail(e.target.value);
                    }
                    setErrorMessage(null);
                  }}
                  placeholder={
                    audience === 'under_16' ? 'np. mama@domena.pl' : 'np. imie@domena.pl'
                  }
                  className="w-full min-h-[48px] rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] caret-[var(--accent-primary)] pl-10 pr-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none transition-colors"
                />
              </div>
              {audience === 'under_16' && (
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Na&nbsp;ten e-mail wyślemy prośbę o&nbsp;potwierdzenie zapisu. Po&nbsp;zatwierdzeniu
                  przez rodzica lub opiekuna otrzymacie kod{' '}
                  <strong className="font-semibold text-[var(--text-primary)]">-50% na&nbsp;E8Pass</strong>.
                </p>
              )}
            </div>

            {/* Zwięzłe zgody */}
            <div className="space-y-3 text-xs leading-relaxed">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked);
                    setErrorMessage(null);
                  }}
                  className="mt-0.5 w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                />
                <span className="text-[var(--text-secondary)]">
                  Akceptuję{' '}
                  <Link
                    href="/prywatnosc#regulamin"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--accent-text)] underline underline-offset-4"
                  >
                    Regulamin listy startowej
                  </Link>{' '}
                  i&nbsp;
                  <Link
                    href="/prywatnosc"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--accent-text)] underline underline-offset-4"
                  >
                    Politykę prywatności
                  </Link>
                  .
                </span>
              </label>

              {audience === 'adult_or_16_plus' && (
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promoEmailAccepted}
                    onChange={(e) => {
                      setPromoEmailAccepted(e.target.checked);
                      setErrorMessage(null);
                    }}
                    className="mt-0.5 w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                  />
                  <span className="text-[var(--text-primary)]">
                    Wyrażam zgodę marketingową na&nbsp;otrzymywanie na&nbsp;ten adres e-mail
                    informacji o&nbsp;aplikacji Jasne., nowościach, promocjach oraz kodu -50%
                    na&nbsp;pierwsze 2&nbsp;miesiące E8Pass (możesz wycofać w&nbsp;każdej chwili).
                  </span>
                </label>
              )}
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-[var(--danger)]/12 border border-[var(--danger)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2"
              >
                <AlertCircle
                  className="w-4 h-4 text-[var(--danger)] shrink-0"
                  aria-hidden="true"
                />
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
                <span>Zapisuję…</span>
              ) : audience === 'under_16' ? (
                <>
                  <span>Wygeneruj link dla rodzica</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              ) : promoEmailAccepted ? (
                <>
                  <span>Zapisz się i&nbsp;odbierz -50%</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>Zapisz się na&nbsp;listę startową</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </TactileButton>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
