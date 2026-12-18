import assert from 'node:assert/strict';
import test from 'node:test';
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
      set: () => {},
    };
    return update(transaction);
  },
};

let setupPromise: Promise<typeof import('./waitlistRateLimit')> | null = null;

/** Rejestruje atrapę ./firebaseAdmin i leniwie importuje zoptymalizowany limiter. */
function loadRateLimiter(): Promise<typeof import('./waitlistRateLimit')> {
  if (!setupPromise) {
    setupPromise = (async () => {
      const real = await import('./firebaseAdmin');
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

test('nieprawidłowy maxRequests odrzuca bez operacji Firestore', async () => {
  const { checkSharedWaitlistRateLimit } = await loadRateLimiter();
  resetFakes();

  assert.equal(await checkSharedWaitlistRateLimit('test:invalid', 'user-invalid', 0), false);
  assert.equal(await checkSharedWaitlistRateLimit('test:invalid', 'user-invalid', Number.NaN), false);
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
