// app/api/promo/redeem/route.test.ts
// Testy jednostkowe POST /api/promo/redeem: bramy Auth/App-Content-Type/rozmiaru,
// walidacji formatu J8-XXXX-XXXX, rate limitu oraz transakcji Firestore
// (kod -> entitlements -> ledger) z atrapami zależności — bez żywego Firebase.

import assert from 'node:assert/strict';
import test from 'node:test';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { chargeAiCredit } from '../../../../src/lib/aiLessonChat';
import {
  createPromoRedeemHandler,
  PROMO_CODE_PATTERN,
  PROMO_DEFAULT_AI_CREDITS,
  PROMO_GRANT_DAYS,
  PromoRedeemError,
  redeemPromoCode,
  type PromoRedeemDependencies,
  type VerifiedIdentity,
} from '../../../../src/lib/promoRedeem';

const VALID_CODE = 'J8-2FK9-M4XP';

const DAY_MS = 24 * 60 * 60 * 1000;

function storedMillis(value: unknown): number | null {
  if (typeof value === 'number') return value;
  return value instanceof Timestamp ? value.toMillis() : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

/** Kopiuje zagnieżdżone mapy; Timestamp i FieldValue są niezmienne, więc zostają tą samą instancją. */
function cloneData<T>(value: T): T {
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, cloneData(entry)])) as T;
}

/** Jak `set(..., { merge: true })` w Firestore: zagnieżdżone mapy są scalane, nie nadpisywane. */
function mergeData(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const merged = cloneData(base);
  for (const [key, value] of Object.entries(patch)) {
    const current = merged[key];
    merged[key] = isPlainObject(value) && isPlainObject(current) ? mergeData(current, value) : cloneData(value);
  }
  return merged;
}

function buildRequest(
  body: unknown,
  { idToken = 'valid-user', contentType = 'application/json' }: { idToken?: string | null; contentType?: string } = {}
) {
  const headers: Record<string, string> = { 'Content-Type': contentType };
  if (idToken !== null) headers.Authorization = `Bearer ${idToken}`;
  return new Request('http://localhost/api/promo/redeem', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function buildDeps(overrides: Partial<PromoRedeemDependencies> = {}): PromoRedeemDependencies {
  return {
    verifyIdToken: async (token): Promise<VerifiedIdentity | null> => {
      if (token === 'bad') return null;
      return {
        uid: 'student_1',
        firebase: { sign_in_provider: token === 'anon' ? 'anonymous' : 'password' },
      };
    },
    checkRateLimit: async () => true,
    getDb: async () => ({}) as Firestore,
    now: () => Date.UTC(2026, 11, 3, 12, 0, 0),
    ...overrides,
  };
}

/** Prosta, transakcyjna atrapa Firestore w pamięci (wzór z app/api/games/surfer/route.test.ts). */
function createInMemoryFirestore() {
  const store = new Map<string, Record<string, unknown>>();

  const makeSnap = (path: string) => {
    const data = store.get(path);
    return {
      exists: data !== undefined,
      data: () => (data ? cloneData(data) : undefined),
      get: (field: string) => (data ? cloneData(data[field]) : undefined),
    };
  };

  const makeDocRef = (path: string) => ({
    path,
    get: async () => makeSnap(path),
  });

  const db = {
    doc: (path: string) => makeDocRef(path),
    runTransaction: async <T>(
      fn: (tx: {
        get: (ref: { path: string }) => Promise<ReturnType<typeof makeSnap>>;
        getAll: (...refs: Array<{ path: string }>) => Promise<Array<ReturnType<typeof makeSnap>>>;
        create: (ref: { path: string }, data: Record<string, unknown>) => void;
        set: (
          ref: { path: string },
          data: Record<string, unknown>,
          opts?: { merge?: boolean; mergeFields?: string[] }
        ) => void;
        update: (ref: { path: string }, field: string, value: unknown) => void;
      }) => Promise<T>
    ): Promise<T> => {
      const staged: Array<() => void> = [];
      let wrote = false;
      const assertReadBeforeWrite = () => {
        if (wrote) throw new Error('Firestore violation: read after write in transaction');
      };
      const tx = {
        get: async (ref: { path: string }) => {
          assertReadBeforeWrite();
          return makeSnap(ref.path);
        },
        getAll: async (...refs: Array<{ path: string }>) => {
          assertReadBeforeWrite();
          return refs.map((ref) => makeSnap(ref.path));
        },
        create: (ref: { path: string }, data: Record<string, unknown>) => {
          wrote = true;
          staged.push(() => {
            if (store.has(ref.path)) throw new Error(`Already exists: ${ref.path}`);
            store.set(ref.path, cloneData(data));
          });
        },
        update: (ref: { path: string }, field: string, value: unknown) => {
          wrote = true;
          staged.push(() => {
            const patch = field.split('.').reduceRight<unknown>((inner, key) => ({ [key]: inner }), value);
            store.set(ref.path, mergeData(store.get(ref.path) ?? {}, patch as Record<string, unknown>));
          });
        },
        set: (
          ref: { path: string },
          data: Record<string, unknown>,
          opts?: { merge?: boolean; mergeFields?: string[] }
        ) => {
          wrote = true;
          staged.push(() => {
            const existing = store.get(ref.path) ?? {};
            if (opts?.merge || opts?.mergeFields) {
              store.set(ref.path, mergeData(existing, data));
            } else {
              store.set(ref.path, cloneData(data));
            }
          });
        },
      };
      const result = await fn(tx);
      for (const apply of staged) apply();
      return result;
    },
  };

  return { db: db as unknown as Firestore, store };
}

function quotaOf(store: Map<string, Record<string, unknown>>) {
  return (store.get('users/student_1/private/entitlements')?.aiQuota ?? {}) as Record<string, unknown>;
}

test('PROMO_CODE_PATTERN akceptuje wyłącznie format J8-XXXX-XXXX', () => {
  assert.equal(PROMO_CODE_PATTERN.test('J8-2FK9-M4XP'), true);
  assert.equal(PROMO_CODE_PATTERN.test('J8-AAAA-BBBB'), true);
  for (const bad of [
    'J8-2fk9-m4xp',
    'J8-2FK9-M4XPP',
    'J8-2FK9M4XP',
    'J9-2FK9-M4XP',
    'J8-2FK9-M4X',
    'KOD-1234-5678',
    '',
  ]) {
    assert.equal(PROMO_CODE_PATTERN.test(bad), false, bad);
  }
});

test('handler odrzuca brak/nieprawidłowy token, anonimusa, złe Content-Type, oversized body i zły format', async () => {
  let redeemCalls = 0;
  const handler = createPromoRedeemHandler(
    buildDeps({
      getDb: async () => {
        redeemCalls += 1;
        return {} as Firestore;
      },
    })
  );

  // Brak tokenu i nieprawidłowy token
  assert.equal((await handler(buildRequest({ code: VALID_CODE }, { idToken: null }))).status, 401);
  assert.equal((await handler(buildRequest({ code: VALID_CODE }, { idToken: 'bad' }))).status, 401);
  // Anonimus
  assert.equal((await handler(buildRequest({ code: VALID_CODE }, { idToken: 'anon' }))).status, 401);
  // Zły Content-Type
  assert.equal(
    (await handler(buildRequest({ code: VALID_CODE }, { contentType: 'text/plain' }))).status,
    415
  );
  // Za duże body
  assert.equal((await handler(buildRequest({ code: VALID_CODE, pad: 'x'.repeat(10_000) }))).status, 413);
  // Niepoprawny JSON i zły format kodu
  assert.equal((await handler(buildRequest('not-json'))).status, 400);
  assert.equal((await handler(buildRequest({ code: 'WRONG-FORMAT' }))).status, 400);
  assert.equal((await handler(buildRequest({}))).status, 400);
  assert.equal((await handler(buildRequest({ code: 42 }))).status, 400);

  // Żadne z powyższych nie dochodzi do bazy
  assert.equal(redeemCalls, 0);
});

test('handler wymusza rate limit i niedostępność bazy', async () => {
  const rateLimited = createPromoRedeemHandler(buildDeps({ checkRateLimit: async () => false }));
  assert.equal((await rateLimited(buildRequest({ code: VALID_CODE }))).status, 429);

  const limiterDown = createPromoRedeemHandler(buildDeps({ checkRateLimit: async () => null }));
  assert.equal((await limiterDown(buildRequest({ code: VALID_CODE }))).status, 503);

  const noDb = createPromoRedeemHandler(buildDeps({ getDb: async () => null }));
  assert.equal((await noDb(buildRequest({ code: VALID_CODE }))).status, 503);
});

test('redeemPromoCode atomowo oznacza kod, nadaje Pass E8 Pro na 30 dni i dopisuje ledger', async () => {
  const { db, store } = createInMemoryFirestore();
  const nowMs = Date.UTC(2026, 11, 3, 12, 0, 0);
  store.set(`waitlist_promo_codes/${VALID_CODE}`, { active: true, planDays: 30 });

  const result = await redeemPromoCode(db, 'student_1', VALID_CODE, nowMs);

  assert.equal(result.plan, 'pro_monthly');
  assert.equal(result.planDays, PROMO_GRANT_DAYS);
  assert.equal(result.planExpiresAtMs, nowMs + 30 * 24 * 60 * 60 * 1000);

  const promo = store.get(`waitlist_promo_codes/${VALID_CODE}`);
  assert.equal(promo?.redeemedBy, 'student_1');
  assert.equal(promo?.redeemedPlanDays, 30);

  const wallet = store.get('users/student_1/private/entitlements');
  assert.equal(wallet?.plan, 'pro_monthly');
  assert.equal(wallet?.planStatus, 'active');
  assert.equal(wallet?.planSource, 'promo_code');
  assert.equal(storedMillis(wallet?.planExpiresAt), result.planExpiresAtMs);

  const ledger = store.get('users/student_1/ledger/promo_J8-2FK9-M4XP');
  assert.equal(ledger?.type, 'promo_redeem');
  assert.equal(ledger?.refId, VALID_CODE);
  assert.equal(ledger?.deltaCoins, 0);
  assert.equal(ledger?.planDays, 30);
});

test('aktywacja kodu nadaje domyślnie 60 sprawdzeń AI do końca planu i pierwsze sprawdzenie działa', async () => {
  const { db, store } = createInMemoryFirestore();
  store.set(`waitlist_promo_codes/${VALID_CODE}`, { active: true });

  const result = await redeemPromoCode(db, 'student_1', VALID_CODE, Date.now());

  const quota = quotaOf(store);
  assert.equal(PROMO_DEFAULT_AI_CREDITS, 60);
  assert.equal(quota.monthlyPlanRemaining, 60);
  assert.equal(storedMillis(quota.monthlyPlanResetAt), result.planExpiresAtMs);
  assert.equal(store.get(`users/student_1/ledger/promo_${VALID_CODE}`)?.deltaAiCredits, 60);

  // Regresja P0: świeże konto Pro dostawało tu 402 quota_exhausted.
  const charge = await chargeAiCredit(db, 'student_1', 'pierwsze', 'evaluate_open', 100, 1);
  assert.equal(charge.quotaSource, 'monthly_plan');
  assert.equal(quotaOf(store).monthlyPlanRemaining, 59);
});

test('pula AI z pola aiCredits kodu działa tylko dla liczb całkowitych od 1 do 300', async () => {
  for (const [aiCredits, expected] of [
    [1, 1],
    [120, 120],
    [300, 300],
    [301, 60],
    [0, 60],
    [-5, 60],
    [12.5, 60],
    ['120', 60],
    [Number.NaN, 60],
    [null, 60],
  ] as const) {
    const { db, store } = createInMemoryFirestore();
    store.set(`waitlist_promo_codes/${VALID_CODE}`, { active: true, aiCredits });
    await redeemPromoCode(db, 'student_1', VALID_CODE, Date.UTC(2026, 11, 3));
    assert.equal(quotaOf(store).monthlyPlanRemaining, expected, String(aiCredits));
    assert.equal(
      store.get(`users/student_1/ledger/promo_${VALID_CODE}`)?.deltaAiCredits,
      expected,
      String(aiCredits)
    );
  }
});

test('aktywacja nie kasuje paczek ani liczników i nie obniża ważnej puli, a ledger zapisuje faktyczną deltę', async () => {
  const nowMs = Date.UTC(2026, 11, 3);
  const laterResetMs = nowMs + 90 * DAY_MS;
  for (const { remaining, resetAtMs, expected, delta } of [
    { remaining: 20, resetAtMs: nowMs + DAY_MS, expected: 60, delta: 40 },
    { remaining: 150, resetAtMs: laterResetMs, expected: 150, delta: 0 },
    // Pula po terminie odnowienia jest warta zero, więc cały przydział jest nowy.
    { remaining: 40, resetAtMs: nowMs - DAY_MS, expected: 60, delta: 60 },
  ]) {
    const { db, store } = createInMemoryFirestore();
    store.set(`waitlist_promo_codes/${VALID_CODE}`, { active: true });
    store.set('users/student_1/private/entitlements', {
      plan: 'free',
      coins: 900,
      aiQuota: {
        purchasedPackCredits: 25,
        dailyFreeUsed: 1,
        dailyFreeDay: '2026-12-03',
        monthlyPlanRemaining: remaining,
        monthlyPlanResetAt: Timestamp.fromMillis(resetAtMs),
      },
    });

    const result = await redeemPromoCode(db, 'student_1', VALID_CODE, nowMs);

    const quota = quotaOf(store);
    assert.equal(quota.monthlyPlanRemaining, expected);
    assert.equal(storedMillis(quota.monthlyPlanResetAt), Math.max(resetAtMs, result.planExpiresAtMs));
    assert.equal(quota.purchasedPackCredits, 25);
    assert.equal(quota.dailyFreeUsed, 1);
    assert.equal(quota.dailyFreeDay, '2026-12-03');
    assert.equal(store.get('users/student_1/private/entitlements')?.coins, 900);
    assert.equal(store.get(`users/student_1/ledger/promo_${VALID_CODE}`)?.deltaAiCredits, delta);
  }
});

test('drugi kod na koncie z aktywnym kodem testowym zwraca 409 i pozostaje do wykorzystania', async () => {
  const { db, store } = createInMemoryFirestore();
  const secondCode = 'J8-AAAA-BBBB';
  const secondPath = `waitlist_promo_codes/${secondCode}`;
  store.set(`waitlist_promo_codes/${VALID_CODE}`, { active: true });
  store.set(secondPath, { active: true });
  let nowMs = Date.UTC(2026, 11, 3);
  const handler = createPromoRedeemHandler(buildDeps({ getDb: async () => db, now: () => nowMs }));

  assert.equal((await handler(buildRequest({ code: VALID_CODE }))).status, 200);
  const walletBefore = cloneData(store.get('users/student_1/private/entitlements'));

  const blocked = await handler(buildRequest({ code: secondCode }));
  assert.equal(blocked.status, 409);
  const body = (await blocked.json()) as { error?: string; code?: string };
  assert.equal(body.code, 'promo_already_active');
  assert.match(body.error ?? '', /aktywny kod testowy/);
  assert.deepEqual(store.get('users/student_1/private/entitlements'), walletBefore);
  assert.deepEqual(store.get(secondPath), { active: true });
  assert.equal(store.has(`users/student_1/ledger/promo_${secondCode}`), false);

  // Po wygaśnięciu dostępu testowego blokada znika.
  nowMs += 30 * DAY_MS;
  assert.equal((await handler(buildRequest({ code: secondCode }))).status, 200);
  assert.equal(store.get(secondPath)?.redeemedBy, 'student_1');
});

test('Nieczytelna data ważności nie pozwala wykorzystać kodu bezterminowo', async () => {
  const { db, store } = createInMemoryFirestore();
  const path = `waitlist_promo_codes/${VALID_CODE}`;
  store.set(path, { active: true, expiresAt: '2025-01-01T00:00:00Z' });
  await assert.rejects(
    () => redeemPromoCode(db, 'student_1', VALID_CODE, Date.UTC(2026, 11, 3)),
    (err: unknown) => err instanceof PromoRedeemError && err.code === 'unavailable'
  );
  assert.equal(store.get(path)?.redeemedBy, undefined);
  assert.equal(store.size, 1);
});

test('redeemPromoCode odrzuca: nieznany kod, nieaktywny, wygasły i już wykorzystany', async () => {
  const { db, store } = createInMemoryFirestore();
  const nowMs = Date.UTC(2026, 11, 3, 12, 0, 0);
  store.set('waitlist_promo_codes/J8-0000-0001', { active: true });
  store.set('waitlist_promo_codes/J8-0000-0002', { active: false });
  store.set('waitlist_promo_codes/J8-0000-0003', {
    active: true,
    expiresAt: nowMs - 1000,
  });
  store.set('waitlist_promo_codes/J8-0000-0004', { active: true, redeemedBy: 'someone_else' });

  await assert.rejects(
    () => redeemPromoCode(db, 'student_1', 'J8-9999-9999', nowMs),
    (err: unknown) => err instanceof PromoRedeemError && err.code === 'not_found' && err.status === 404
  );
  await assert.rejects(
    () => redeemPromoCode(db, 'student_1', 'J8-0000-0002', nowMs),
    (err: unknown) => err instanceof PromoRedeemError && err.code === 'not_found'
  );
  await assert.rejects(
    () => redeemPromoCode(db, 'student_1', 'J8-0000-0003', nowMs),
    (err: unknown) => err instanceof PromoRedeemError && err.code === 'code_expired' && err.status === 410
  );
  await assert.rejects(
    () => redeemPromoCode(db, 'student_1', 'J8-0000-0004', nowMs),
    (err: unknown) =>
      err instanceof PromoRedeemError && err.code === 'already_redeemed' && err.status === 409
  );

  // Zły format kodu odrzucany przed transakcją
  await assert.rejects(
    () => redeemPromoCode(db, 'student_1', 'j8-zły-kod', nowMs),
    (err: unknown) => err instanceof PromoRedeemError && err.code === 'invalid_request'
  );

  // Nic nie zapisano w księdze użytkownika
  assert.equal(store.has('users/student_1/ledger/promo_J8-0000-0004'), false);
});

test('redeemPromoCode przedłuża aktywny plan od jego wygaśnięcia i jest idempotentne (ledger)', async () => {
  const { db, store } = createInMemoryFirestore();
  const nowMs = Date.UTC(2026, 11, 3, 12, 0, 0);
  store.set(`waitlist_promo_codes/${VALID_CODE}`, { active: true });
  store.set('users/student_1/private/entitlements', {
    plan: 'pro_monthly',
    planStatus: 'active',
    planExpiresAt: nowMs + 10 * 24 * 60 * 60 * 1000, // aktywny jeszcze 10 dni
  });

  const result = await redeemPromoCode(db, 'student_1', VALID_CODE, nowMs);
  assert.equal(result.planExpiresAtMs, nowMs + (10 + 30) * 24 * 60 * 60 * 1000);

  // Druga próba wymiany tego samego kodu: 409, bez podwójnego grantu
  await assert.rejects(
    () => redeemPromoCode(db, 'student_1', VALID_CODE.toLowerCase(), nowMs + 1000),
    (err: unknown) => err instanceof PromoRedeemError && err.code === 'already_redeemed'
  );
  assert.equal(
    storedMillis(store.get('users/student_1/private/entitlements')?.planExpiresAt),
    result.planExpiresAtMs
  );
});

test('pełna ścieżka handlera: poprawny kod zwraca 200 i komunikat po polsku', async () => {
  const { db, store } = createInMemoryFirestore();
  store.set(`waitlist_promo_codes/${VALID_CODE}`, { active: true });
  const nowMs = Date.UTC(2026, 11, 3, 12, 0, 0);

  const handler = createPromoRedeemHandler(
    buildDeps({
      getDb: async () => db,
      now: () => nowMs,
    })
  );

  const res = await handler(buildRequest({ code: VALID_CODE }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { message?: string; planExpiresAt?: string };
  assert.match(body.message ?? '', /Kod aktywny/);
  assert.equal(new Date(body.planExpiresAt ?? '').getTime(), nowMs + 30 * 24 * 60 * 60 * 1000);
  assert.equal(store.get(`waitlist_promo_codes/${VALID_CODE}`)?.redeemedBy, 'student_1');

  // Błąd domenowy przechodzi na odpowiedź HTTP (409 po ponownej próbie)
  const replay = await handler(buildRequest({ code: VALID_CODE }));
  assert.equal(replay.status, 409);
});
