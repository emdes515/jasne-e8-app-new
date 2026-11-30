interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

/** Extracts a normalized client IP key from Next.js request headers. */
export function getClientIpKey(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

/**
 * Simple in-memory sliding-window rate limiter per IP + scope.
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
