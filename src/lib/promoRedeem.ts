// src/lib/promoRedeem.ts
// Logika wymiany jednorazowego kodu promocyjnego J8-XXXX-XXXX na Pass E8 Pro (30 dni).

import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';

export const PROMO_CODE_PATTERN = /^J8-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
export const PROMO_GRANT_DAYS = 30;
/** Pula sprawdzeń AI na cały okres kodu, gdy kod nie ma własnego, poprawnego `aiCredits`. */
export const PROMO_DEFAULT_AI_CREDITS = 60;
const MAX_PROMO_AI_CREDITS = 300;
const MAX_BODY_BYTES = 4096;
const MAX_PLAN_DAYS = 365;

export type PromoRedeemErrorCode =
  | 'invalid_request'
  | 'unauthenticated'
  | 'not_found'
  | 'already_redeemed'
  | 'promo_already_active'
  | 'code_expired'
  | 'rate_limited'
  | 'unavailable';

const promoErrors: Record<PromoRedeemErrorCode, [number, string]> = {
  invalid_request: [400, 'Kod ma format J8-XXXX-XXXX — sprawdź litery, cyfry i myślniki.'],
  unauthenticated: [401, 'Zaloguj się na konto z chmurą, aby użyć kodu promocyjnego.'],
  not_found: [404, 'Nie znaleziono takiego kodu promocyjnego.'],
  already_redeemed: [409, 'Ten kod został już wykorzystany.'],
  promo_already_active: [
    409,
    'To konto ma już aktywny kod testowy. Kolejnego kodu możesz użyć po zakończeniu obecnego dostępu.',
  ],
  code_expired: [410, 'Ten kod promocyjny wygasł.'],
  rate_limited: [429, 'Zbyt wiele prób. Spróbuj ponownie za kilkanaście minut.'],
  unavailable: [503, 'Wymiana kodów jest teraz niedostępna. Spróbuj ponownie za chwilę.'],
};

export class PromoRedeemError extends Error {
  readonly status: number;

  constructor(readonly code: PromoRedeemErrorCode) {
    const [status, message] = promoErrors[code];
    super(message);
    this.status = status;
  }
}

export interface VerifiedIdentity {
  uid: string;
  firebase?: { sign_in_provider?: string };
}

export interface PromoRedeemDependencies {
  verifyIdToken: (token: string, checkRevoked: boolean) => Promise<VerifiedIdentity | null>;
  checkRateLimit: (uid: string) => Promise<boolean | null>;
  getDb: () => Promise<Firestore | null>;
  now: () => number;
}

export interface PromoRedeemResult {
  code: string;
  plan: string;
  planDays: number;
  planExpiresAtMs: number;
}

function json(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
}

function readMillis(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (
    typeof value === 'object' &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    const ms = (value as { toMillis: () => unknown }).toMillis();
    return typeof ms === 'number' && Number.isFinite(ms) ? ms : null;
  }
  return null;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/**
 * Atomowo wymienia kod na Pass E8 Pro wraz z pulą sprawdzeń AI: wszystkie odczyty przed
 * zapisami, wpis ledger tworzony przez `create` (niezmienny + idempotencja przy wyścigu).
 * Konto z trwającym dostępem z kodu nie może dołożyć kolejnego; drugi kod pozostaje ważny.
 */
export async function redeemPromoCode(
  db: Firestore,
  uid: string,
  rawCode: string,
  nowMs: number
): Promise<PromoRedeemResult> {
  const code = rawCode.trim().toUpperCase();
  if (!PROMO_CODE_PATTERN.test(code)) {
    throw new PromoRedeemError('invalid_request');
  }

  const codeRef = db.doc(`waitlist_promo_codes/${code}`);
  const walletRef = db.doc(`users/${uid}/private/entitlements`);
  const ledgerRef = db.doc(`users/${uid}/ledger/promo_${code}`);

  return db.runTransaction(async (tx) => {
    const [codeSnap, ledgerSnap] = await tx.getAll(codeRef, ledgerRef);

    if (ledgerSnap.exists) {
      throw new PromoRedeemError('already_redeemed');
    }
    if (!codeSnap.exists) {
      throw new PromoRedeemError('not_found');
    }

    const promo = asRecord(codeSnap.data()) ?? {};
    if (typeof promo.redeemedBy === 'string' && promo.redeemedBy.length > 0) {
      throw new PromoRedeemError('already_redeemed');
    }
    if (promo.active === false) {
      throw new PromoRedeemError('not_found');
    }
    const expiresAtMs = readMillis(promo.expiresAt);
    if (promo.expiresAt != null && expiresAtMs === null) {
      throw new PromoRedeemError('unavailable');
    }
    if (expiresAtMs !== null && expiresAtMs <= nowMs) {
      throw new PromoRedeemError('code_expired');
    }

    const promoPlanDays = promo.planDays;
    const planDays = isPositiveInteger(promoPlanDays)
      ? Math.min(promoPlanDays, MAX_PLAN_DAYS)
      : PROMO_GRANT_DAYS;
    const grantedAiCredits =
      isPositiveInteger(promo.aiCredits) && promo.aiCredits <= MAX_PROMO_AI_CREDITS
        ? promo.aiCredits
        : PROMO_DEFAULT_AI_CREDITS;

    const entitlements = asRecord((await tx.get(walletRef)).data()) ?? {};
    const currentExpiryMs = readMillis(entitlements.planExpiresAt) ?? 0;
    if (entitlements.planSource === 'promo_code' && currentExpiryMs > nowMs) {
      throw new PromoRedeemError('promo_already_active');
    }
    const baseMs = Math.max(nowMs, currentExpiryMs);
    const planExpiresAtMs = baseMs + planDays * 24 * 60 * 60 * 1000;

    // Ta sama reguła co w `chargeAiCredit`: po `monthlyPlanResetAt` stara pula jest warta zero.
    const aiQuota = asRecord(entitlements.aiQuota) ?? {};
    const currentResetMs = readMillis(aiQuota.monthlyPlanResetAt);
    const currentAiCredits =
      (currentResetMs === null || currentResetMs > nowMs) &&
      isPositiveInteger(aiQuota.monthlyPlanRemaining)
        ? aiQuota.monthlyPlanRemaining
        : 0;
    const monthlyPlanRemaining = Math.max(currentAiCredits, grantedAiCredits);
    const monthlyPlanResetAtMs = Math.max(currentResetMs ?? 0, planExpiresAtMs);

    tx.set(
      codeRef,
      {
        redeemedBy: uid,
        redeemedAt: FieldValue.serverTimestamp(),
        redeemedPlanDays: planDays,
      },
      { merge: true }
    );
    tx.set(
      walletRef,
      {
        plan: 'pro_monthly',
        planStatus: 'active',
        planExpiresAt: Timestamp.fromMillis(planExpiresAtMs),
        planSource: 'promo_code',
        // `merge` scala zagnieżdżoną mapę, więc `purchasedPackCredits` i liczniki dzienne zostają.
        aiQuota: {
          monthlyPlanRemaining,
          monthlyPlanResetAt: Timestamp.fromMillis(monthlyPlanResetAtMs),
        },
      },
      { merge: true }
    );
    tx.create(ledgerRef, {
      type: 'promo_redeem',
      refId: code,
      plan: 'pro_monthly',
      planDays,
      planExpiresAtMs,
      deltaCoins: 0,
      deltaAiCredits: monthlyPlanRemaining - currentAiCredits,
      createdAt: FieldValue.serverTimestamp(),
    });

    return { code, plan: 'pro_monthly', planDays, planExpiresAtMs };
  });
}

export function createPromoRedeemHandler(
  deps: PromoRedeemDependencies
): (request: Request) => Promise<Response> {
  return async function POST(request: Request): Promise<Response> {
    const contentType = (request.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return json({ error: 'Nieprawidłowy format żądania.' }, 415);
    }

    const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) {
      return json({ error: promoErrors.unauthenticated[1] }, 401);
    }

    if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
      return json({ error: 'Żądanie przekracza dozwolony rozmiar.' }, 413);
    }

    let identity: VerifiedIdentity | null = null;
    try {
      identity = await deps.verifyIdToken(token, true);
    } catch {
      identity = null;
    }
    if (!identity || identity.firebase?.sign_in_provider === 'anonymous') {
      return json({ error: promoErrors.unauthenticated[1] }, 401);
    }

    const allowed = await deps.checkRateLimit(identity.uid).catch(() => null);
    if (allowed === null) {
      return json({ error: promoErrors.unavailable[1] }, 503);
    }
    if (!allowed) {
      return json({ error: promoErrors.rate_limited[1] }, 429);
    }

    const raw = await request.text().catch(() => '');
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      return json({ error: 'Żądanie przekracza dozwolony rozmiar.' }, 413);
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      body = null;
    }
    const code = asRecord(body)?.code;
    if (typeof code !== 'string' || !PROMO_CODE_PATTERN.test(code.trim().toUpperCase())) {
      return json({ error: promoErrors.invalid_request[1] }, 400);
    }

    const db = await deps.getDb().catch(() => null);
    if (!db) {
      return json({ error: promoErrors.unavailable[1] }, 503);
    }

    try {
      const result = await redeemPromoCode(db, identity.uid, code, deps.now());
      return json({
        message: `Kod aktywny! Pass E8 Pro aktywne przez ${result.planDays} dni.`,
        plan: result.plan,
        planExpiresAt: new Date(result.planExpiresAtMs).toISOString(),
      });
    } catch (error) {
      if (error instanceof PromoRedeemError) {
        return json({ error: error.message, code: error.code }, error.status);
      }
      return json({ error: promoErrors.unavailable[1] }, 503);
    }
  };
}
