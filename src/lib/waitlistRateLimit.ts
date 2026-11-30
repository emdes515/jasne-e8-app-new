interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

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
  const key = `${scope}:${ipKey}`;

  if (buckets.size > 1000) {
    for (const [entryKey, bucket] of buckets.entries()) {
      if (bucket.resetAt <= nowMs) {
        buckets.delete(entryKey);
      }
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    buckets.set(key, { count: 1, resetAt: nowMs + windowMs });
    return true;
  }

  if (existing.count >= maxRequests) {
    return false;
  }

  existing.count += 1;
  return true;
}
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from './firebaseAdmin';


/** Zwraca null, gdy współdzielony licznik jest niedostępny. */
export async function checkSharedWaitlistRateLimit(
  scope: string,
  key: string,
  maxRequests: number,
  windowMs = 10 * 60 * 1000,
): Promise<boolean | null> {
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) return checkWaitlistRateLimit(scope, key, maxRequests, windowMs);

  const bucketKey = createHash('sha256').update(JSON.stringify([scope, key])).digest('hex');
  try {
    const db = getFirestore(adminApp, process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || '(default)');
    const bucketRef = db.doc(`waitlist_ratelimits/${bucketKey}`);
    return await db.runTransaction(async (transaction) => {
      const now = Date.now();
      const bucket = (await transaction.get(bucketRef)).data() as RateLimitBucket | undefined;
      const active = bucket && bucket.resetAt > now;
      const count = active ? bucket.count : 0;
      if (count >= maxRequests) return false;

      const resetAt = active ? bucket.resetAt : now + windowMs;
      transaction.set(bucketRef, { count: count + 1, resetAt, expiresAtTimestamp: Timestamp.fromMillis(resetAt) });
      return true;
    });
  } catch {
    return null;
  }
}
