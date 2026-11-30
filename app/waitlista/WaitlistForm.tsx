'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { CircleAlert, Loader2, MailCheck } from 'lucide-react';
import { SendToParentButton } from './SendToParentButton';
import { TactileButton } from '../../src/components/ui/TactileButton';
import {
  parseWaitlist,
  WAITLIST_CONSENT_TEXT,
  WAITLIST_CONSENT_VERSION,
  WAITLIST_FIELD_ERRORS,
  WAITLIST_MESSAGES,
  WAITLIST_ROLES,
  type WaitlistField,
} from '../../src/lib/waitlist';

const noSubscribe = () => () => {};
const FOCUS_ID: Record<WaitlistField, string> = { email: 'wl-email', role: 'wl-role-rodzic', age: 'wl-age-under16', consent: 'wl-consent' };
const ROLE_LABEL = { rodzic: 'Rodzic lub opiekun', nauczyciel: 'Nauczyciel', uczen: 'Uczeń' } as const;

const AGES = [['under16', 'Mniej niż 16 lat'], ['16plus', '16 lat lub więcej']] as const;
const OPTION = 'flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-[var(--border-subtle)] px-3.5 text-base has-checked:border-[var(--subject-text)] has-checked:bg-[color-mix(in_srgb,var(--subject-text)_16%,var(--bg-surface))]';

function FieldError({ field, errors }: { field: WaitlistField; errors: WaitlistField[] }) {
  if (!errors.includes(field)) return null;
  return (
    <p id={`wl-${field}-error`} className="mt-1.5 text-sm font-semibold text-[var(--danger-text)]">
      {WAITLIST_FIELD_ERRORS[field]}
    </p>
  );
}

export function WaitlistForm() {
  // Przed hydracją przycisk jest wyłączony, żeby przeglądarka nie wysłała formularza z pominięciem JS.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [errors, setErrors] = useState<WaitlistField[]>([]);
  const [message, setMessage] = useState('');
  const doneRef = useRef<HTMLHeadingElement>(null);
  const [role, setRole] = useState('');
  const [age, setAge] = useState('');
  const sending = status === 'sending';
  const needsParent = role === 'uczen' && age === 'under16';

  useEffect(() => {
    if (status === 'done') doneRef.current?.focus();
  }, [status]);

  const clearErrors = () => {
    setErrors([]);
    setMessage('');
  };

  const fail = (text: string, fields: WaitlistField[] = []) => {
    setStatus('idle');
    setErrors(fields);
    setMessage(text);
    if (fields.length) document.getElementById(FOCUS_ID[fields[0]])?.focus();
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending || needsParent) return;
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams(window.location.search);
    const body = {
      email: data.get('email'),
      role: data.get('role'),
      ageGroup: data.get('ageGroup'),
      consent: data.get('consent') === 'on',
      consentVersion: WAITLIST_CONSENT_VERSION,
      website: data.get('website'),
      utmSource: params.get('utm_source'),
      utmCampaign: params.get('utm_campaign'),
    };
    const checked = parseWaitlist(body);
    if ('errors' in checked) return fail(WAITLIST_MESSAGES.invalid, checked.errors);

    setStatus('sending');
    clearErrors();
    try {
      const response = await fetch('/api/waitlista', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
      const result = await response.json();
      if (response.ok && result.ok === true) return setStatus('done');
      fail(result.error ?? WAITLIST_MESSAGES.failed, result.fields);
    } catch {
      fail(WAITLIST_MESSAGES.failed);
    }
  };

  if (status === 'done') {
    return (
      <div className="study-panel p-5 sm:p-6">
        <MailCheck size={28} aria-hidden="true" className="text-[var(--success-text)]" />
        <h2 ref={doneRef} tabIndex={-1} className="mt-3 text-xl font-extrabold">
          Sprawdź skrzynkę i potwierdź zapis
        </h2>
        <p className="mt-2 text-base leading-relaxed text-[var(--text-secondary)]">
          Jeśli ten adres nie jest jeszcze potwierdzony, znajdziesz w skrzynce mail z linkiem. Dopiero po kliknięciu
          dostaniesz PDF i wcześniejszy dostęp. Zajrzyj też do spamu i zakładki Oferty.
        </p>
      </div>
    );
  }

  return (
    <form method="post" noValidate onSubmit={onSubmit} aria-busy={sending} aria-labelledby="wl-title" className="study-panel p-5 sm:p-6">
      <h2 id="wl-title" className="text-xl font-extrabold">Zapisz się po wcześniejszy dostęp</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
        Dla rodziców, nauczycieli i uczniów, którzy skończyli 16 lat. Młodszego ucznia zapisuje rodzic lub opiekun.
      </p>

      <fieldset
        className="mt-5 min-w-0"
        role="radiogroup"
        aria-required="true"
        aria-invalid={errors.includes('role')}
        aria-describedby={errors.includes('role') ? 'wl-role-error' : undefined}
      >
        <legend className="text-sm font-semibold">Kim jesteś?</legend>
        <div className="mt-1.5 grid gap-2">
          {WAITLIST_ROLES.map((value) => (
            <label key={value} className={OPTION}>
              <input
                id={`wl-role-${value}`}
                type="radio"
                name="role"
                value={value}
                onChange={() => { setRole(value); clearErrors(); }}
                required
                className="size-5 shrink-0 accent-[var(--subject-text)]"
              />
              {ROLE_LABEL[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <FieldError field="role" errors={errors} />

      {role === 'uczen' && (
        <>
          <fieldset
            className="mt-5 min-w-0"
            role="radiogroup"
            aria-required="true"
            aria-invalid={errors.includes('age')}
            aria-describedby={errors.includes('age') ? 'wl-age-error' : undefined}
          >
            <legend className="text-sm font-semibold">Ile masz lat?</legend>
            <div className="mt-1.5 grid gap-2">
              {AGES.map(([value, label]) => (
                <label key={value} className={OPTION}>
                  <input
                    id={`wl-age-${value}`}
                    type="radio"
                    name="ageGroup"
                    value={value}
                    required
                    checked={age === value}
                    onChange={() => { setAge(value); clearErrors(); }}
                    className="size-5 shrink-0 accent-[var(--subject-text)]"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <FieldError field="age" errors={errors} />
        </>
      )}
      <div role="status">
        {needsParent && (
          <p className="mt-5 text-base font-semibold leading-relaxed">
            Do 16 lat potrzebny jest rodzic lub opiekun. Wyślij tę wiadomość, a zapis zrobi ktoś dorosły. Twojego maila nie zbieramy.
          </p>
        )}
      </div>
      {needsParent ? <SendToParentButton /> : (
        <>
          <label htmlFor="wl-email" className="mt-5 block text-sm font-semibold">Twój e-mail</label>
          <input
            id="wl-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            required
            readOnly={sending}
            aria-invalid={errors.includes('email')}
            aria-describedby={errors.includes('email') ? 'wl-email-error' : undefined}
            className="mt-1.5 block min-h-12 w-full min-w-0 rounded-md border border-[var(--text-secondary)] bg-[var(--bg-inset)] px-3.5 text-base text-[var(--text-primary)] aria-invalid:border-[var(--danger-text)]"
          />
          <FieldError field="email" errors={errors} />

          <label htmlFor="wl-consent" className="mt-5 flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
            <input
              id="wl-consent"
              type="checkbox"
              name="consent"
              required
              aria-invalid={errors.includes('consent')}
              aria-describedby={errors.includes('consent') ? 'wl-consent-error' : undefined}
              className="mt-0.5 size-6 shrink-0 accent-[var(--subject-text)]"
            />
            <span className="min-w-0">{WAITLIST_CONSENT_TEXT}</span>
          </label>
          <FieldError field="consent" errors={errors} />
          <Link
            href="/prywatnosc#waitlista"
            target="_blank"
            rel="noopener"
            prefetch={false}
            className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--subject-text)] underline underline-offset-4"
          >
            Polityka prywatności (nowa karta)
          </Link>

          {/* Honeypot: niewidoczny dla ludzi i czytników ekranu. */}
          <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
            <label htmlFor="wl-website">Nie wypełniaj tego pola</label>
            <input id="wl-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>

          <TactileButton
            type="submit"
            size="lg"
            fullWidth
            data-press="release"
            disabled={!ready}
            aria-disabled={sending}
            className="mt-3"
          >
            {sending && <Loader2 size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
            {sending ? 'Wysyłam…' : 'Zapisz mnie'}
          </TactileButton>
          <p role="status" className="sr-only">{sending ? 'Wysyłam zapis.' : ''}</p>
          <div role="alert">
            {message && (
              <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-[var(--danger-text)]">
                <CircleAlert size={18} aria-hidden="true" className="mt-px shrink-0" />
                <span className="min-w-0">{message}</span>
              </p>
            )}
          </div>
        </>
      )}
      <noscript>
        <p className="mt-3 text-sm">Do zapisu potrzebny jest włączony JavaScript.</p>
      </noscript>
    </form>
  );
}
