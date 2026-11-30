// Wspólne dla przeglądarki i serwera. Bez sekretów.
export const WAITLIST_ROLES = ['rodzic', 'nauczyciel', 'uczen'] as const;
export type WaitlistRole = (typeof WAITLIST_ROLES)[number];

export const WAITLIST_PDF_TITLE = 'Ściąga z lektur: teza, argument, przykład';
/** Zmień wersję przy każdej zmianie treści zgody: trafia do dostawcy razem z zapisem. */
export const WAITLIST_CONSENT_VERSION = '2026-11-30-szkic-2';
export const WAITLIST_CONSENT_TEXT =
  `Chcę dostawać od Jasne maile o wcześniejszym dostępie i premierze aplikacji oraz PDF „${WAITLIST_PDF_TITLE}”. Zgodę mogę wycofać w każdej chwili, klikając link w mailu.`;

export const WAITLIST_CONTACT_EMAIL = 'Jasne.egz8@gmail.com';
export const WAITLIST_INSTAGRAM = 'https://www.instagram.com/jasne.egzamin/';
/** Pusty, dopóki nie ma domeny. Strona pokazuje wtedy TODO. */
export const WAITLIST_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');

export type WaitlistField = 'email' | 'role' | 'age' | 'consent';
export const WAITLIST_FIELD_ERRORS: Record<WaitlistField, string> = {
  email: 'Wpisz poprawny adres e-mail, np. anna@example.com.',
  role: 'Zaznacz, kim jesteś.',
  age: 'Zaznacz, ile masz lat. Samodzielnie zapiszesz się od 16 lat.',
  consent: 'Zaznacz zgodę na maile. Bez niej nie możemy Cię zapisać.',
};

export const WAITLIST_MESSAGES = {
  invalid: 'Popraw zaznaczone pola.',
  rejected: 'Nie udało się zapisać. Odśwież stronę i spróbuj ponownie.',
  limit: 'Za dużo prób. Spróbuj ponownie za 10 minut.',
  failed: 'Nie udało się zapisać. Twoje dane zostały w formularzu, spróbuj ponownie za chwilę.',
} as const;

export interface WaitlistEntry {
  email: string;
  role: WaitlistRole;
  /** Tylko dla ucznia: deklaracja ukończonych 16 lat. Młodszych zapisuje rodzic. */
  ageGroup: '16plus' | '';
  utmSource: string;
  utmCampaign: string;
}

const EMAIL = /^[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function isWaitlistRole(value: unknown): value is WaitlistRole {
  return WAITLIST_ROLES.some((role) => role === value);
}

export function normalizeWaitlistEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && email.indexOf('@') <= 64 && EMAIL.test(email) ? email : null;
}

// Parametry z adresu może wpisać każdy, więc przepuszczamy tylko zwykłe nazwy kampanii.
const utm = (value: unknown) => (typeof value === 'string' && /^[\w.-]{1,100}$/.test(value) ? value : '');

export function parseWaitlist(body: Record<string, unknown>):
  | { entry: WaitlistEntry }
  | { errors: WaitlistField[] } {
  const email = normalizeWaitlistEmail(body.email);
  const errors: WaitlistField[] = [];
  if (!isWaitlistRole(body.role)) errors.push('role');
  // Ten sam próg co w legalAgeGate.ts (art. 8 RODO).
  if (body.role === 'uczen' && body.ageGroup !== '16plus') errors.push('age');
  if (!email) errors.push('email');
  if (body.consent !== true) errors.push('consent');
  if (!email || !isWaitlistRole(body.role) || errors.length) return { errors };
  return { entry: { email, role: body.role, ageGroup: body.role === 'uczen' ? '16plus' : '', utmSource: utm(body.utmSource), utmCampaign: utm(body.utmCampaign) } };
}
