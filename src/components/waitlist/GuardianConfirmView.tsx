'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MotionConfig, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { SubjectId } from '../../types/domain';
import type { WaitlistGrade } from '../../lib/waitlist';
import { JasneBulbMark, JasneLogo } from '../brand/JasneLogo';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { useWaitlistTheme } from './useWaitlistTheme';
import { formatGradeLabel, formatSubjectList } from './waitlistConstants';

interface PreviewState {
  state: 'pending_guardian' | 'confirmed' | 'expired';
  maskedEmail: string;
  studentNickname?: string;
  subjects: SubjectId[];
  grade: WaitlistGrade;
  promoReserved: boolean;
}

export function GuardianConfirmView() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const prefersReduced = useHydrationSafeReducedMotion();
  const { theme, toggleTheme } = useWaitlistTheme();

  const [fetchResult, setFetchResult] = useState<{
    token: string;
    preview: PreviewState | null;
    error: string | null;
  } | null>(null);

  const [rodoConsentAccepted, setRodoConsentAccepted] = useState(false);
  const [promoEmailAccepted, setPromoEmailAccepted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!token) return;

    const loadPreview = async () => {
      try {
        const res = await fetch(`/api/waitlist/confirm?token=${encodeURIComponent(token)}`, {
          cache: 'no-store',
        });
        const json = (await res.json().catch(() => null)) as
          | (PreviewState & { ok?: boolean; error?: string })
          | null;

        if (!active) return;

        if (!res.ok || !json?.ok) {
          setFetchResult({
            token,
            preview: null,
            error: json?.error ?? 'Ten link potwierdzający jest nieprawidłowy lub nie istnieje.',
          });
          return;
        }

        setFetchResult({
          token,
          preview: {
            state: json.state,
            maskedEmail: json.maskedEmail,
            studentNickname: json.studentNickname,
            subjects: json.subjects,
            grade: json.grade,
            promoReserved: Boolean(json.promoReserved),
          },
          error: null,
        });
      } catch {
        if (active) {
          setFetchResult({
            token,
            preview: null,
            error: 'Nie udało się połączyć z\u00A0serwerem. Odśwież stronę za chwilę.',
          });
        }
      }
    };

    void loadPreview();
    return () => {
      active = false;
    };
  }, [token]);

  const loading = Boolean(token) && fetchResult?.token !== token;
  const loadError = !token
    ? 'Brak tokenu potwierdzenia w\u00A0adresie strony. Poproś ucznia o\u00A0ponowne wysłanie linku.'
    : fetchResult?.token === token
      ? fetchResult.error
      : null;
  const preview = fetchResult?.token === token ? fetchResult.preview : null;

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!rodoConsentAccepted) {
      setSubmitError(
        'Zaznacz wymagane potwierdzenie zgody rodzica / opiekuna prawnego i\u00A0informacji RODO.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/waitlist/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          guardianAuthorityConfirmed: true,
          waitlistNoticeAccepted: true,
          promoEmailAccepted,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; promoReserved?: boolean; maskedEmail?: string }
        | null;

      if (!res.ok || !json?.ok) {
        setSubmitError(json?.error ?? 'Nie udało się zapisać potwierdzenia. Spróbuj ponownie.');
        return;
      }

      setFetchResult((prev) =>
        prev?.preview
          ? {
              token,
              error: null,
              preview: {
                ...prev.preview,
                state: 'confirmed',
                promoReserved: Boolean(json.promoReserved),
                maskedEmail: json.maskedEmail ?? prev.preview.maskedEmail,
              },
            }
          : prev,
      );
    } catch {
      setSubmitError('Brak połączenia z\u00A0serwerem. Spróbuj ponownie za chwilę.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-[var(--bg-canvas)] text-[var(--text-primary)] px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-2xl space-y-6">
          {/* Nagłówek */}
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Lista startowa</span>
              </Link>
              <span className="text-[var(--border-subtle)]" aria-hidden="true">
                /
              </span>
              <JasneLogo size="sm" animated="none" />
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Przełącz na jasny motyw Solar Light'
                  : 'Przełącz na ciemny motyw Nocturne Dark'
              }
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] inline-flex items-center justify-center gap-1.5 text-xs font-bold font-display cursor-pointer transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {theme === 'dark' ? 'Solar Light' : 'Nocturne Dark'}
              </span>
            </button>
          </header>

          {/* Karta główna */}
          <main className="rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] p-6 sm:p-8 shadow-[0_8px_0_0_var(--border-3d-edge)]">
            {loading ? (
              <div className="py-10 flex flex-col items-center text-center gap-4">
                <JasneBulbMark size={56} animated="loading" framed />
                <p className="text-sm font-bold text-[var(--text-secondary)]">
                  Sprawdzam link potwierdzający opiekuna…
                </p>
              </div>
            ) : loadError || !preview ? (
              <div className="py-4 space-y-5">
                <div className="flex items-start gap-3.5">
                  <span className="w-11 h-11 rounded-2xl bg-[var(--danger)]/15 border border-[var(--danger)] grid place-items-center shrink-0 text-[var(--danger)]">
                    <AlertCircle className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h1 className="text-xl font-extrabold font-display">
                      Nie można otworzyć potwierdzenia
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {loadError ?? 'Link potwierdzający jest nieprawidłowy.'}
                    </p>
                  </div>
                </div>

                <Link
                  href="/#rezerwacja"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--accent-primary)] text-[var(--on-accent)] border-2 border-[var(--accent-primary-edge)] shadow-[0_4px_0_0_var(--accent-primary-edge)] px-5 py-2.5 font-display text-sm font-extrabold"
                >
                  <span>Wróć do&nbsp;formularza listy startowej</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            ) : preview.state === 'expired' ? (
              <div className="py-4 space-y-5">
                <div className="flex items-start gap-3.5">
                  <span className="w-11 h-11 rounded-2xl bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)] grid place-items-center shrink-0 text-[var(--accent-text)]">
                    <Clock className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h1 className="text-xl font-extrabold font-display">
                      Link potwierdzający wygasł
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      Linki dla opiekuna są ważne przez 7&nbsp;dni. Zgłoszenie dla adresu{' '}
                      <strong className="font-mono text-[var(--text-primary)]">
                        {preview.maskedEmail}
                      </strong>{' '}
                      możesz łatwo ponowić w&nbsp;formularzu głównym.
                    </p>
                  </div>
                </div>

                <Link
                  href="/#rezerwacja"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--accent-primary)] text-[var(--on-accent)] border-2 border-[var(--accent-primary-edge)] shadow-[0_4px_0_0_var(--accent-primary-edge)] px-5 py-2.5 font-display text-sm font-extrabold"
                >
                  <span>Przejdź do&nbsp;listy startowej</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            ) : preview.state === 'confirmed' ? (
              <motion.div
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <LumiMascot mood="celebrate" size="md" />
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success)]/15 border border-[var(--success)]/45 px-3 py-1 text-xs font-extrabold text-[var(--success-text)]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Potwierdzone przez opiekuna
                    </span>
                    <h1 className="mt-2.5 text-2xl font-extrabold font-display tracking-tight">
                      {preview.promoReserved
                        ? 'Zapis i\u00A0rabat -50% E8Pass są już aktywne'
                        : 'Zapis na\u00A0listę startową jest aktywny'}
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      Dla adresu{' '}
                      <strong className="font-mono text-[var(--text-primary)]">
                        {preview.maskedEmail}
                      </strong>{' '}
                      zapisaliśmy udział w&nbsp;liście startowej JASNE E8
                      {preview.promoReserved
                        ? ' oraz rezerwację zniżki -50% na pierwsze 2\u00A0miesiące E8Pass.'
                        : ' (bez wysyłki kodu promocyjnego).'}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 text-xs">
                  <div>
                    <dt className="text-[var(--text-secondary)]">Uczeń</dt>
                    <dd className="mt-0.5 font-bold text-[var(--text-primary)]">
                      {preview.studentNickname ?? 'Bez ksywki'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Etap</dt>
                    <dd className="mt-0.5 font-bold text-[var(--text-primary)]">
                      {formatGradeLabel(preview.grade)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Przedmioty</dt>
                    <dd className="mt-0.5 font-bold text-[var(--text-primary)]">
                      {formatSubjectList(preview.subjects)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/app"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--accent-primary)] text-[var(--on-accent)] border-2 border-[var(--accent-primary-edge)] shadow-[0_4px_0_0_var(--accent-primary-edge)] px-5 py-2.5 font-display text-sm font-extrabold"
                  >
                    <span>Otwórz podgląd aplikacji ucznia</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] px-5 py-2.5 font-display text-sm font-bold text-[var(--text-primary)] hover:border-[var(--text-secondary)]"
                  >
                    <span>Wróć na&nbsp;stronę główną</span>
                  </Link>
                </div>
              </motion.div>
            ) : (
              <form onSubmit={handleConfirmSubmit} noValidate className="space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--info)]/15 border border-[var(--info)]/40 px-3 py-1 text-xs font-bold text-[var(--info-text)]">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Zgoda rodzica lub opiekuna (art.&nbsp;8 RODO)
                    </span>
                    <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold font-display tracking-tight">
                      Potwierdź zapis ucznia na&nbsp;listę startową
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      Uczeń poniżej 16&nbsp;lat wskazał Twój adres e-mail do&nbsp;potwierdzenia udziału w&nbsp;liście startowej JASNE E8 i&nbsp;rezerwacji zniżki E8Pass.
                    </p>
                  </div>
                  <LumiMascot mood="supportive" size="sm" className="hidden sm:inline-flex" />
                </div>

                {/* Podsumowanie zgłoszenia */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 text-xs">
                  <div>
                    <dt className="text-[var(--text-secondary)]">Adres opiekuna</dt>
                    <dd className="mt-0.5 font-mono font-bold text-[var(--text-primary)]">
                      {preview.maskedEmail}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Ksywka ucznia</dt>
                    <dd className="mt-0.5 font-bold text-[var(--text-primary)]">
                      {preview.studentNickname ?? 'Nie podano (opcjonalna)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Klasa / etap</dt>
                    <dd className="mt-0.5 font-bold text-[var(--text-primary)]">
                      {formatGradeLabel(preview.grade)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Wybrane przedmioty E8</dt>
                    <dd className="mt-0.5 font-bold text-[var(--text-primary)]">
                      {formatSubjectList(preview.subjects)}
                    </dd>
                  </div>
                </dl>

                {/* Krótka informacja RODO art. 8 + art. 13 */}
                <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 text-xs leading-relaxed text-[var(--text-secondary)] space-y-1.5">
                  <p className="font-bold text-[var(--text-primary)]">
                    Informacja RODO (art.&nbsp;8 oraz art.&nbsp;13)
                  </p>
                  <p>
                    Przetwarzamy wyłącznie adres e-mail opiekuna, wybrane przedmioty, klasę i&nbsp;ewentualną ksywkę, żeby wysłać informację o&nbsp;uruchomieniu aplikacji oraz opcjonalny kod&nbsp;-50%. Nie prosimy o&nbsp;PESEL ani kartę płatniczą. Zgodę możesz wycofać w&nbsp;każdej chwili.{' '}
                    <Link
                      href="/prywatnosc"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[var(--info-text)] underline"
                    >
                      Pełna Polityka prywatności
                    </Link>
                    .
                  </p>
                </div>

                {/* 2 osobne checkboxy */}
                <div className="space-y-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 text-xs leading-relaxed">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rodoConsentAccepted}
                      onChange={(e) => {
                        setRodoConsentAccepted(e.target.checked);
                        setSubmitError(null);
                      }}
                      className="mt-0.5 w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                    />
                    <span className="text-[var(--text-primary)]">
                      Potwierdzam, że jestem rodzicem lub opiekunem prawnym ucznia poniżej 16&nbsp;lat, wyrażam zgodę na&nbsp;zapis na&nbsp;listę startową JASNE E8 i&nbsp;zapoznałem(-am) się z&nbsp;zasadami RODO (art.&nbsp;8 oraz art.&nbsp;13).
                    </span>
                  </label>

                  <div className="pt-2.5 border-t border-[var(--border-subtle)]">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={promoEmailAccepted}
                        onChange={(e) => setPromoEmailAccepted(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                      />
                      <span className="text-[var(--text-secondary)]">
                        Chcę otrzymać na&nbsp;mój adres e-mail kod rabatowy{' '}
                        <strong className="text-[var(--accent-text)]">
                          -50% na&nbsp;pierwsze 2&nbsp;miesiące E8Pass
                        </strong>{' '}
                        w&nbsp;dniu premiery (zgoda dobrowolna na&nbsp;podstawie art.&nbsp;398 PKE).
                      </span>
                    </label>
                  </div>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[var(--danger)]/15 border border-[var(--danger)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0" aria-hidden="true" />
                    <span>{submitError}</span>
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
                    <span>Zapisuję potwierdzenie…</span>
                  ) : promoEmailAccepted ? (
                    <>
                      <span>Potwierdzam i&nbsp;rezerwuję -50%</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>Potwierdzam zapis na&nbsp;listę startową</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </TactileButton>
              </form>
            )}
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
