import {
  parseWaitlist,
  WAITLIST_CONSENT_VERSION,
  WAITLIST_MESSAGES,
  type WaitlistEntry,
} from './waitlist';

const API = 'https://connect.mailerlite.com/api/subscribers';
const MAX_BODY = 4096;
const WINDOW_MS = 10 * 60_000;
// Sieci komórkowe dzielą jeden adres IP między wiele osób, stąd luźniejszy limit IP.
const IP_LIMIT = 20;
// Każda próba może wysłać mail z potwierdzeniem, więc chronimy też cudzą skrzynkę.
const EMAIL_LIMIT = 3;
const MAX_KEYS = 10_000;

// shortcut: pamięć jednej instancji, właściwy limit to reguła Vercel WAF (docs/waitlista-uruchomienie.md).
const hits = new Map<string, { count: number; resetAt: number }>();

export const resetWaitlistLimits = () => hits.clear();

function overLimit(key: string, limit: number, now: number): boolean {
  if (hits.size >= MAX_KEYS) {
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    if (hits.size >= MAX_KEYS && !hits.has(key)) return true;
  }
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

const json = (body: object, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });

const limited = () => json({ error: WAITLIST_MESSAGES.limit }, 429, { 'Retry-After': String(WINDOW_MS / 1000) });

class ProviderError extends Error {}

/** Zgłasza kontakt do double opt-in. Rzuca, gdy nie ma pewności, że się udało. */
async function subscribe(entry: WaitlistEntry, timeoutMs: number): Promise<void> {
  const key = process.env.MAILERLITE_API_KEY;
  const group = process.env.MAILERLITE_GROUP_ID;
  if (!key || !group) throw new ProviderError('config');

  const signal = AbortSignal.timeout(timeoutMs);
  const headers = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Version': '2026-11-29',
  };

  const existing = await fetch(`${API}/${encodeURIComponent(entry.email)}`, { headers, signal, cache: 'no-store' });
  if (existing.ok) {
    const status = (await existing.json())?.data?.status;
    // Potwierdzonego kontaktu nie nadpisujemy: formularz może wysłać każdy, kto zna adres.
    if (status === 'active') return;
  } else if (existing.status !== 404) {
    throw new ProviderError(`lookup_${existing.status}`);
  }

  const fields = {
    waitlist_role: entry.role,
    waitlist_age_group: entry.ageGroup,
    waitlist_consent_version: WAITLIST_CONSENT_VERSION,
    waitlist_consent_at: new Date().toISOString(),
    waitlist_utm_source: entry.utmSource,
    waitlist_utm_campaign: entry.utmCampaign,
  };
  const response = await fetch(API, {
    method: 'POST',
    headers,
    signal,
    cache: 'no-store',
    // Bez `resubscribe`: mogłoby przywrócić wypisaną osobę z pominięciem potwierdzenia.
    body: JSON.stringify({ email: entry.email, status: 'unconfirmed', groups: [group], fields }),
  });
  if (!response.ok) throw new ProviderError(`save_${response.status}`);

  const saved = (await response.json())?.data;
  if (saved?.status !== 'unconfirmed') throw new ProviderError('not_unconfirmed');
  // MailerLite po cichu pomija nieznane pola, a bez nich nie mamy dowodu zgody.
  if (Object.entries(fields).some(([name, value]) => (saved.fields?.[name] ?? '') !== value)) {
    throw new ProviderError('fields_missing');
  }
}

export async function handleWaitlist(request: Request, timeoutMs = 8000): Promise<Response> {
  const now = Date.now();
  const ip = request.headers.get('x-real-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim()
    ?? 'unknown';
  if (overLimit(`ip:${ip}`, IP_LIMIT, now)) return limited();

  // Tylko JSON: obcy formularz HTML nie wyśle go bez zgody CORS.
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return json({ error: WAITLIST_MESSAGES.rejected }, 415);
  }
  if (Number(request.headers.get('content-length')) > MAX_BODY) return json({ error: WAITLIST_MESSAGES.rejected }, 413);

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ error: WAITLIST_MESSAGES.rejected }, 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('shape');
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: WAITLIST_MESSAGES.rejected }, 400);
  }

  // Honeypot i nieaktualna treść zgody: odrzucamy, nigdy nie udajemy sukcesu.
  if (body.website || body.consentVersion !== WAITLIST_CONSENT_VERSION) {
    return json({ error: WAITLIST_MESSAGES.rejected }, 400);
  }

  const result = parseWaitlist(body);
  if ('errors' in result) return json({ error: WAITLIST_MESSAGES.invalid, fields: result.errors }, 400);
  if (overLimit(`mail:${result.entry.email}`, EMAIL_LIMIT, now)) return limited();

  try {
    await subscribe(result.entry, timeoutMs);
  } catch (error) {
    // Tylko kod: treść wyjątku lub odpowiedzi mogłaby zawierać adres e-mail.
    console.error('[waitlista]', error instanceof ProviderError ? error.message : 'network_or_timeout');
    return json({ error: WAITLIST_MESSAGES.failed }, 503);
  }
  return json({ ok: true }, 200);
}
