import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { mock } from 'bun:test';

interface FakeBucket {
  count: number;
  resetAt: number;
}

// Konfigurowalny stan atrap Firebase/Firestore używany przez poszczególne testy.
let fakeApp: { name: string } | null = { name: '[DEFAULT]' };
let sharedBucket: FakeBucket | undefined;
let transactionCount = 0;
let transactionShouldThrow = false;

const fakeDb = {
  doc: (path: string) => ({ path }),
  runTransaction: async (update: (transaction: unknown) => Promise<unknown>) => {
    transactionCount += 1;
    if (transactionShouldThrow) throw new Error('firestore down');
    const transaction = {
      get: async () => ({ data: () => sharedBucket }),
      set: (_ref: unknown, bucket: FakeBucket) => { sharedBucket = bucket; },
    };
    return update(transaction);
  },
};

let realFirebaseAdmin: typeof import('./firebaseAdmin') | null = null;
let setupPromise: Promise<typeof import('./waitlistRateLimit')> | null = null;

/** Rejestruje atrapę ./firebaseAdmin i leniwie importuje zoptymalizowany limiter. */
function loadRateLimiter(): Promise<typeof import('./waitlistRateLimit')> {
  if (!setupPromise) {
    setupPromise = (async () => {
      const real = await import('./firebaseAdmin');
      realFirebaseAdmin = { ...real };
      mock.module('./firebaseAdmin', () => ({
        ...real,
        getFirebaseAdminApp: () => fakeApp,
        getFirebaseAdminFirestore: () => fakeDb,
      }));
      return await import('./waitlistRateLimit');
    })();
  }
  return setupPromise;
}

after(() => {
  if (realFirebaseAdmin) {
    const restore = realFirebaseAdmin;
    mock.module('./firebaseAdmin', () => restore);
  }
});

function resetFakes() {
  fakeApp = { name: '[DEFAULT]' };
  sharedBucket = undefined;
  transactionCount = 0;
  transactionShouldThrow = false;
}

test('checkWaitlistRateLimit: lokalne okno, odrzucenie i reset po wygaśnięciu', async () => {
  const { checkWaitlistRateLimit } = await loadRateLimiter();
  assert.equal(checkWaitlistRateLimit('test:local', 'user-local', 2, 60_000, 1_000), true);
  assert.equal(checkWaitlistRateLimit('test:local', 'user-local', 2, 60_000, 1_000), true);
  assert.equal(checkWaitlistRateLimit('test:local', 'user-local', 2, 60_000, 1_000), false);
  assert.equal(checkWaitlistRateLimit('test:local', 'user-local', 2, 60_000, 61_000), true);
});

test('rutynowe żądania poniżej progu nie wykonują transakcji Firestore', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();

  const results: Array<boolean | null> = [];
  for (let i = 0; i < 5; i += 1) {
    results.push(await checkSharedWaitlistRateLimit('test:below-threshold', 'user-below', 10));
  }
  assert.deepEqual(results, [true, true, true, true, true]);
  assert.equal(transactionCount, 0);
});

test('synchronizacja Firestore następuje dopiero w pobliżu limitu', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();

  const results: Array<boolean | null> = [];
  for (let i = 0; i < 8; i += 1) {
    results.push(await checkSharedWaitlistRateLimit('test:near-limit', 'user-near', 10));
  }
  // maxRequests=10 -> próg ceil(8): żądania 1-7 pomijają Firestore, żądanie nr 8 synchronizuje się.
  assert.deepEqual(results, [true, true, true, true, true, true, true, true]);
  assert.equal(transactionCount, 1);
  assert.equal(sharedBucket?.count, 8);
  assert.equal(await checkSharedWaitlistRateLimit('test:near-limit', 'user-near', 10), true);
  assert.equal(sharedBucket?.count, 9);
});

test('pierwsza synchronizacja dolicza lokalne próby do prób z drugiej instancji', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();
  sharedBucket = { count: 3, resetAt: Date.now() + 60_000 };
  for (let i = 0; i < 7; i += 1) {
    assert.equal(await checkSharedWaitlistRateLimit('test:combined', 'user', 10), true);
  }
  assert.equal(await checkSharedWaitlistRateLimit('test:combined', 'user', 10), false);
  assert.equal(sharedBucket.count, 10);
  assert.equal(transactionCount, 1);
});

test('równoległe próby przy progu rozliczają pominięte żądania tylko raz', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();
  await Promise.all(Array.from({ length: 10 }, () =>
    checkSharedWaitlistRateLimit('test:parallel', 'user', 10)
  ));
  assert.equal(sharedBucket?.count, 10);
  assert.equal(transactionCount, 3);
});

test('wyczerpanie lokalnego okna odrzuca natychmiast z 0 operacjami Firestore', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();

  const results: Array<boolean | null> = [];
  for (let i = 0; i < 5; i += 1) {
    results.push(await checkSharedWaitlistRateLimit('test:fast-reject', 'user-fast', 4));
  }
  // maxRequests=4 -> próg 4: żądania 1-3 pomijają Firestore, nr 4 synchronizuje, nr 5 odrzuca lokalnie.
  assert.deepEqual(results, [true, true, true, true, false]);
  assert.equal(transactionCount, 1);
});

test('współdzielony licznik Firestore nadal odrzuca w pobliżu limitu', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();
  sharedBucket = { count: 10, resetAt: Date.now() + 60_000 };

  const results: Array<boolean | null> = [];
  for (let i = 0; i < 8; i += 1) {
    results.push(await checkSharedWaitlistRateLimit('test:shared-reject', 'user-shared', 10));
  }
  // Żądania 1-7 pomijają Firestore; żądanie nr 8 widzi wyczerpany współdzielony licznik.
  assert.deepEqual(results, [true, true, true, true, true, true, true, false]);
  assert.equal(transactionCount, 1);
});

test('zakresy promo zawsze egzekwują współdzielony licznik Firestore', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();

  const result = await checkSharedWaitlistRateLimit('promo:test', 'user-promo', 10);
  assert.equal(result, true);
  assert.equal(transactionCount, 1);
});

test('opcja strictShared wymusza transakcję Firestore', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();

  const result = await checkSharedWaitlistRateLimit('test:strict', 'user-strict', 10, 60_000, {
    strictShared: true,
  });
  assert.equal(result, true);
  assert.equal(transactionCount, 1);
});

test('brak aplikacji Firebase: fallback lokalny, null przy failClosed i lokalne odrzucenie', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();
  fakeApp = null;

  assert.equal(await checkSharedWaitlistRateLimit('test:no-app', 'user-noapp-a', 10), true);
  assert.equal(
    await checkSharedWaitlistRateLimit('test:no-app', 'user-noapp-b', 10, 60_000, { failClosed: true }),
    null,
  );
  for (let i = 0; i < 2; i += 1) {
    assert.equal(await checkSharedWaitlistRateLimit('test:no-app-reject', 'user-noapp-reject', 2), true);
  }
  assert.equal(await checkSharedWaitlistRateLimit('test:no-app-reject', 'user-noapp-reject', 2), false);
  assert.equal(transactionCount, 0);
  resetFakes();
});

test('błąd Firestore: null przy failClosed, zezwolenie lokalne bez failClosed', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();
  transactionShouldThrow = true;

  assert.equal(
    await checkSharedWaitlistRateLimit('test:error-closed', 'user-err-a', 10, 60_000, {
      failClosed: true,
      strictShared: true,
    }),
    null,
  );
  assert.equal(
    await checkSharedWaitlistRateLimit('test:error-open', 'user-err-b', 10, 60_000, { strictShared: true }),
    true,
  );
  assert.equal(transactionCount, 2);
  resetFakes();
});

test('po awarii synchronizacja odzyskuje lokalne próby i pomija odrzucone żądanie', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();
  const request = () => checkSharedWaitlistRateLimit('test:retry', 'user', 5, 60_000, { failClosed: true });
  for (let i = 0; i < 3; i += 1) assert.equal(await request(), true);
  transactionShouldThrow = true;
  assert.equal(await request(), null);
  transactionShouldThrow = false;
  assert.equal(await request(), true);
  assert.equal(sharedBucket?.count, 4);
  assert.equal(transactionCount, 2);
});

test('nieprawidłowy limit lub czas okna odrzuca bez operacji Firestore', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();

  assert.equal(await checkSharedWaitlistRateLimit('test:invalid', 'user-invalid', 0), false);
  assert.equal(await checkSharedWaitlistRateLimit('test:invalid', 'user-invalid', Number.NaN), false);
  assert.equal(await checkSharedWaitlistRateLimit('test:invalid', 'user-invalid', 1.5), false);
  for (const windowMs of [0, -1, Number.NaN, Infinity]) {
    assert.equal(await checkSharedWaitlistRateLimit('promo:invalid', 'user', 10, windowMs), false);
  }
  assert.equal(transactionCount, 0);
});

test('failClosed odrzuca nieprawidłowy współdzielony bucket', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();
  sharedBucket = { count: Number.NaN, resetAt: Date.now() + 60_000 };

  const result = await checkSharedWaitlistRateLimit('test:malformed', 'user-malformed', 10, 60_000, {
    failClosed: true,
    strictShared: true,
  });
  assert.equal(result, null);
  assert.equal(transactionCount, 1);
  resetFakes();
});
