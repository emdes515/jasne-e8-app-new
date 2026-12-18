import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { Timestamp } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, getFirebaseAdminFirestore } from './firebaseAdmin';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

interface LocalBucket extends RateLimitBucket {
  pending: number;
}

const buckets = new Map<string, LocalBucket>();

/** Extracts a normalized client IP key from Next.js request headers. */
export function getClientIpKey(request: Request): string {
  const forwardedFor = process.env.VERCEL === '1'
    ? request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-forwarded-for')
    : process.env.NODE_ENV !== 'production' ? request.headers.get('x-forwarded-for') : null;
  const ip = forwardedFor?.split(',')[0]?.trim() ?? '';
  return isIP(ip) ? ip.toLowerCase() : 'unknown';
}

/**
 * Lokalny licznik z oknem rozpoczynającym się od pierwszego żądania.
 * Returns true when the request is allowed, false when limit is exceeded.
 */
export function checkWaitlistRateLimit(
  scope: string,
  ipKey: string,
  maxRequests = 12,
  windowMs = 10 * 60 * 1000,
  nowMs = Date.now(),
): boolean {
  return consumeLocalRequest(scope, ipKey, maxRequests, windowMs, nowMs) !== null;
}

function consumeLocalRequest(
  scope: string, ipKey: string, maxRequests: number, windowMs: number, nowMs: number,
): LocalBucket | null {
  if (!Number.isSafeInteger(maxRequests) || maxRequests <= 0 ||
      !Number.isSafeInteger(windowMs) || windowMs <= 0 ||
      !Number.isSafeInteger(nowMs + windowMs)) return null;

  const key = JSON.stringify([scope, ipKey]);

  if (buckets.size > 1000) {
    for (const [entryKey, bucket] of buckets.entries()) {
      if (bucket.resetAt <= nowMs) {
        buckets.delete(entryKey);
      }
    }
    if (buckets.size > 5000) {
      for (const entryKey of buckets.keys()) {
        buckets.delete(entryKey);
        if (buckets.size <= 4000) break;
      }
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    const bucket = { count: 1, resetAt: nowMs + windowMs, pending: 0 };
    buckets.set(key, bucket);
    return bucket;
  }

  if (existing.count >= maxRequests) {
    return null;
  }

  existing.count += 1;
  return existing;
}

/** Poniżej tego progu lokalnego licznika pomijamy transakcję Firestore. */
const SHARED_SYNC_THRESHOLD_RATIO = 0.8;

/**
 * Zwraca null, gdy współdzielony licznik jest niedostępny.
 *
 * Rutynowe żądania najpierw przechodzą przez szybki licznik w pamięci:
 * - po wyczerpaniu lokalnego okna żądanie jest odrzucane natychmiast (0 operacji Firestore),
 * - poniżej progu synchronizacji transakcja Firestore jest pomijana,
 * - przy progu pierwsza transakcja dolicza także wcześniejsze próby z tej instancji.
 * Poniżej progu limit obowiązuje osobno na każdej instancji.
 * Zakresy promo/auth (`promo:*`) lub opcja `strictShared` zawsze egzekwują licznik Firestore.
 */
export async function checkSharedWaitlistRateLimit(
  scope: string,
  key: string,
  maxRequests: number,
  windowMs = 10 * 60 * 1000,
  { failClosed = false, strictShared = false }: { failClosed?: boolean; strictShared?: boolean } = {},
): Promise<boolean | null> {
  const local = consumeLocalRequest(scope, key, maxRequests, windowMs, Date.now());
  if (!local) return false;

  const alwaysStrict = strictShared || scope.startsWith('promo:');

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) return failClosed ? null : true;

  if (!alwaysStrict && local.count < Math.ceil(maxRequests * SHARED_SYNC_THRESHOLD_RATIO)) {
    local.pending += 1;
    return true;
  }

  // Pobieramy zaległe próby przed await, aby równoległe transakcje nie policzyły ich dwukrotnie.
  const pending = local.pending;
  local.pending = 0;
  const bucketKey = createHash('sha256').update(JSON.stringify([scope, key])).digest('hex');
  try {
    const db = getFirebaseAdminFirestore(adminApp);
    const bucketRef = db.doc(`waitlist_ratelimits/${bucketKey}`);
    const allowed = await db.runTransaction(async (transaction) => {
      const now = Date.now();
      const bucket = (await transaction.get(bucketRef)).data() as Partial<RateLimitBucket> | undefined;
      if (failClosed && bucket && (
        typeof bucket.count !== 'number' || !Number.isSafeInteger(bucket.count) || bucket.count < 0 ||
        typeof bucket.resetAt !== 'number' || !Number.isSafeInteger(bucket.resetAt)
      )) return null;
      const active =
        bucket !== undefined &&
        typeof bucket.resetAt === 'number' &&
        Number.isFinite(bucket.resetAt) &&
        bucket.resetAt > now;
      const count =
        active && typeof bucket.count === 'number' && Number.isFinite(bucket.count) && bucket.count >= 0
          ? bucket.count
          : 0;
      if (count >= maxRequests) return false;

      const newWindowEnd = alwaysStrict ? now + windowMs : local.resetAt;
      const resetAt = active && typeof bucket.resetAt === 'number' ? bucket.resetAt : newWindowEnd;
      const nextCount = count + pending + 1;
      transaction.set(bucketRef, {
        count: Math.min(nextCount, maxRequests), resetAt, expiresAtTimestamp: Timestamp.fromMillis(resetAt),
      });
      return nextCount <= maxRequests;
    });
    if (allowed === null) local.pending += pending;
    return allowed;
  } catch (error) {
    local.pending += pending + (failClosed ? 0 : 1);
    if (failClosed) return null;
    const code = error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : error instanceof Error ? error.name : 'unknown';
    console.warn(`[waitlistRateLimit] Shared limiter fallback (${scope}):`, code);
    // Lokalny licznik już zezwolił na to żądanie powyżej.
    return true;
  }
}
