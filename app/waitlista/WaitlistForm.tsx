'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { CircleAlert, Loader2, MailCheck } from 'lucide-react';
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
const FOCUS_ID: Record<WaitlistField, string> = { email: 'wl-email', role: 'wl-role-rodzic', consent: 'wl-consent' };
const ROLE_LABEL = { rodzic: 'Rodzic lub opiekun', nauczyciel: 'Nauczyciel' } as const;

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
  const sending = status === 'sending';

  useEffect(() => {
    if (status === 'done') doneRef.current?.focus();
  }, [status]);

  const fail = (text: string, fields: WaitlistField[] = []) => {
    setStatus('idle');
    setErrors(fields);
    setMessage(text);
    if (fields.length) document.getElementById(FOCUS_ID[fields[0]])?.focus();
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams(window.location.search);
    const body = {
      email: data.get('email'),
      role: data.get('role'),
      consent: data.get('consent') === 'on',
      consentVersion: WAITLIST_CONSENT_VERSION,
      website: data.get('website'),
      utmSource: params.get('utm_source'),
      utmCampaign: params.get('utm_campaign'),
    };
    const checked = parseWaitlist(body);
    if ('errors' in checked) return fail(WAITLIST_MESSAGES.invalid, checked.errors);

    setStatus('sending');
    setErrors([]);
    setMessage('');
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
        Formularz jest tylko dla dorosłych: rodziców i nauczycieli. Nie zbieramy danych uczniów.
      </p>

      <label htmlFor="wl-email" className="mt-5 block text-sm font-semibold">E-mail osoby dorosłej</label>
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

      <fieldset
        className="mt-5 min-w-0"
        role="radiogroup"
        aria-required="true"
        aria-invalid={errors.includes('role')}
        aria-describedby={errors.includes('role') ? 'wl-role-error' : undefined}
      >
        <legend className="text-sm font-semibold">Kim jesteś?</legend>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
          {WAITLIST_ROLES.map((role) => (
            <label
              key={role}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-[var(--border-subtle)] px-3.5 text-base has-checked:border-[var(--subject-text)] has-checked:bg-[color-mix(in_srgb,var(--subject-text)_16%,var(--bg-surface))]"
            >
              <input
                id={`wl-role-${role}`}
                type="radio"
                name="role"
                value={role}
                required
                className="size-5 shrink-0 accent-[var(--subject-text)]"
              />
              {ROLE_LABEL[role]}
            </label>
          ))}
        </div>
      </fieldset>
      <FieldError field="role" errors={errors} />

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
      <noscript>
        <p className="mt-3 text-sm">Do zapisu potrzebny jest włączony JavaScript.</p>
      </noscript>
    </form>
  );
}
