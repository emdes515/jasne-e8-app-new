// app/api/games/surfer/route.test.ts
// Testy bezpieczeństwa, walidacji, deterministycznego replayu, limitu dziennego,
// idempotentnego zapisu do ledger + portfela i scalania rekordów PR-07 dla
// endpointu POST /api/games/surfer.

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import type { Firestore } from 'firebase-admin/firestore';
import { createGameStats, SURFER_GAME_ID } from '../../../../src/types/gameRecords';
import { recordGameEvents } from '../../../../src/lib/gameRecordsServer';
import {
  computeSurferReward,
  createSurferHandler,
  settleSurferSession,
  startSurferSession,
  SURFER_DAILY_REWARD_LIMIT,
  SURFER_SESSION_TTL_MS,
  SurferApiError,
} from '../../../../src/lib/surfer/server';
import {
  applySurferAction,
  createSurferSimulation,
  stepSurferSimulation,
  SURFER_MAX_ACTIONS,
  type SurferRecordedAction,
} from '../../../../src/lib/surfer/engine';
import { SURFER_POOL_VERSION } from '../../../../src/lib/surfer/pool';
import { LUMI_MATH_SURFER_GAME } from '../../../../src/data/games/surferGame';
import { surferConfigForDifficulty, type GameDifficulty } from '../../../../src/data/games/difficulty';

function buildRequest(
  body: unknown,
  appCheckToken = 'valid-app',
  idToken = 'valid-user',
  contentType = 'application/json'
) {
  return new Request('http://localhost/api/games/surfer', {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
      'X-Firebase-AppCheck': appCheckToken,
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });
}

/** Liczba bramek, które bot trafia przed celowym wyborem złych torów (koniec biegu po 3 tarczach). */
const PERFECT_GATES = 12;

function buildPerfectActions(
  seed: number,
  poolVersion: string = SURFER_POOL_VERSION,
  perfectGates = PERFECT_GATES,
  difficulty: GameDifficulty = 'medium'
): SurferRecordedAction[] {
  const sim = createSurferSimulation(
    seed,
    surferConfigForDifficulty({ ...LUMI_MATH_SURFER_GAME.config, poolVersion }, difficulty)
  );
  const actions: SurferRecordedAction[] = [];
  const act = (action: SurferRecordedAction['action']) => {
    actions.push({ tick: sim.tick, action });
    applySurferAction(sim, action);
  };
  while (!sim.finished) {
    const nextGate = sim.gates.find((g) => !g.resolved);
    const nextObs = sim.obstacles.find((o) => !o.resolved);
    if (nextObs && nextObs.z - sim.playerZ < Math.max(3.2, sim.speed * 0.24)) {
      // Książki omijamy torem, niski ołówek przeskakujemy, wysoki podchodzimy schylając się.
      if (nextObs.lanes.includes(sim.lane)) {
        const free = ([0, 1, 2] as const).find((lane) => !nextObs.lanes.includes(lane))!;
        if (nextObs.kind === 'books') act(`lane${free}`);
        else if (nextObs.kind === 'low') {
          if (sim.jumpHeight === 0) act('jump');
        } else if (sim.duckTicks === 0) act('duck');
      }
    } else if (nextGate) {
      // Bieg nie ma mety: po `perfectGates` bramkach bot celowo wybiera zły tor.
      const lane = nextGate.index < perfectGates ? nextGate.correctLane : (nextGate.correctLane + 1) % 3;
      if (sim.lane !== lane) act(`lane${lane}` as 'lane0' | 'lane1' | 'lane2');
    }
    stepSurferSimulation(sim);
  }
  return actions;
}

/** Prosta, transakcyjna atrapa Firestore w pamięci do testów jednostkowych. */
function createInMemoryFirestore() {
  const store = new Map<string, Record<string, unknown>>();

  const makeSnap = (path: string) => {
    const data = store.get(path);
    return {
      exists: data !== undefined,
      data: () => (data ? structuredClone(data) : undefined),
      get: (field: string) => (data ? structuredClone(data[field]) : undefined),
    };
  };

  const makeDocRef = (path: string) => ({
    path,
    collection: (sub: string) => ({
      doc: (id: string) => makeDocRef(`${path}/${sub}/${id}`),
    }),
    get: async () => makeSnap(path),
    create: async (data: Record<string, unknown>) => {
      if (store.has(path)) throw new Error(`Already exists: ${path}`);
      store.set(path, structuredClone(data));
    },
  });

  const db = {
    collection: (name: string) => ({
      doc: (id: string) => makeDocRef(`${name}/${id}`),
    }),
    doc: (path: string) => makeDocRef(path),
    runTransaction: async <T>(
      fn: (tx: {
        get: (ref: { path: string }) => Promise<ReturnType<typeof makeSnap>>;
        getAll: (...refs: Array<{ path: string }>) => Promise<Array<ReturnType<typeof makeSnap>>>;
        create: (ref: { path: string }, data: Record<string, unknown>) => void;
        set: (ref: { path: string }, data: Record<string, unknown>, opts?: { merge?: boolean; mergeFields?: string[] }) => void;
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
            store.set(ref.path, structuredClone(data));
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
              store.set(ref.path, { ...existing, ...structuredClone(data) });
            } else {
              store.set(ref.path, structuredClone(data));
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

test('createSurferHandler weryfikuje Auth, App Check, Content-Type, schemat, rozmiar i limit', async () => {
  let rateAllowed = true;
  const calls: string[] = [];

  const handler = createSurferHandler({
    verifyIdToken: async (token, checkRevoked) => {
      assert.equal(checkRevoked, true);
      if (token === 'bad') return null;
      return {
        uid: 'student_1',
        firebase: { sign_in_provider: token === 'anon' ? 'anonymous' : 'password' },
      };
    },
    verifyAppCheck: async (token) => {
      if (token !== 'valid-app') throw new Error('bad app check');
    },
    checkRateLimit: async () => rateAllowed,
    startSession: async (uid) => {
      calls.push(`start:${uid}`);
      return {
        sessionId: 'srf_12345678',
        seed: 12345,
        poolVersion: SURFER_POOL_VERSION,
        difficulty: 'medium',
        expiresAt: Date.now() + SURFER_SESSION_TTL_MS,
        dailyRewardCount: 0,
        dailyRewardLimit: SURFER_DAILY_REWARD_LIMIT,
        isDailyLimitReached: false,
      };
    },
    finishSession: async (uid, sessionId) => {
      calls.push(`finish:${uid}:${sessionId}`);
      return {
        sessionId,
        verified: true,
        score: 1200,
        bestStreak: 8,
        scorePercent: 100,
        correctCount: 12,
        wrongCount: 0,
        gatesTotal: 12,
        obstaclesCleared: 3,
        xpAwarded: 60,
        coinsAwarded: 22,
        dailyRewardCount: 1,
        dailyRewardLimit: SURFER_DAILY_REWARD_LIMIT,
        isDailyLimitReached: false,
        gameStats: createGameStats(),
      };
    },
  });

  // Auth & App Check & Content-Type
  assert.equal((await handler(buildRequest({ action: 'start' }, 'valid-app', 'bad'))).status, 401);
  assert.equal((await handler(buildRequest({ action: 'start' }, 'valid-app', 'anon'))).status, 401);
  assert.equal((await handler(buildRequest({ action: 'start' }, 'invalid-app'))).status, 403);
  assert.equal((await handler(buildRequest({ action: 'start' }, 'valid-app', 'valid-user', 'text/plain'))).status, 415);

  // Schemat i obce pola
  assert.equal((await handler(buildRequest({ action: 'start', seed: 1 }))).status, 400);
  assert.equal((await handler(buildRequest({ action: 'finish', sessionId: 'short', actions: [] }))).status, 400);
  // Za długi zapis akcji (bieg bez końca ma twardy limit) jest odrzucany przed replayem
  const tooManyActions = Array.from({ length: SURFER_MAX_ACTIONS + 1 }, (_, i) => ({ tick: i, action: 'jump' }));
  assert.equal((await handler(buildRequest({ action: 'finish', sessionId: 'srf_12345678', actions: tooManyActions }))).status, 400);
  assert.equal((await handler(buildRequest({ action: 'finish', sessionId: 'srf_12345678', actions: [{ tick: 10, action: 'left' }, { tick: 5, action: 'right' }] }))).status, 400);
  assert.equal((await handler(buildRequest({ action: 'start', pad: 'x'.repeat(200_000) }))).status, 413);

  // Rate limit
  rateAllowed = false;
  assert.equal((await handler(buildRequest({ action: 'start' }))).status, 429);
  assert.deepEqual(calls, []);

  // Poprawny start i finish
  rateAllowed = true;
  const startRes = await handler(buildRequest({ action: 'start' }));
  assert.equal(startRes.status, 200);
  assert.equal((await startRes.json()).sessionId, 'srf_12345678');

  const finishRes = await handler(
    buildRequest({
      action: 'finish',
      sessionId: 'srf_12345678',
      actions: [{ tick: 5, action: 'left' }],
    })
  );
  assert.equal(finishRes.status, 200);
  assert.equal((await finishRes.json()).verified, true);
  assert.deepEqual(calls, ['start:student_1', 'finish:student_1:srf_12345678']);
});

test('settleSurferSession transakcyjnie wypłaca XP/monety do ledger+portfela, scala PR-07 gameStats i jest idempotentne', async () => {
  const { db, store } = createInMemoryFirestore();
  const t0 = Date.UTC(2026, 11, 3, 12, 0, 0);
  const started = await startSurferSession(db, 'uid_alice', t0);
  const actions = buildPerfectActions(started.seed);

  // Zbyt szybkie zakończenie (speed-hack) zostaje odrzucone
  await assert.rejects(
    () => settleSurferSession(db, 'uid_alice', started.sessionId, actions, t0 + 1000),
    (err: unknown) => err instanceof SurferApiError && err.code === 'too_fast' && err.status === 400
  );

  // Zakończenie po realistycznym czasie 240 s przechodzi i atomowo zapisuje wszystkie kolekcje
  const tFinish = t0 + 240_000;
  const settled = await settleSurferSession(db, 'uid_alice', started.sessionId, actions, tFinish);

  assert.equal(settled.verified, true);
  assert.equal(settled.correctCount, PERFECT_GATES);
  assert.ok(settled.wrongCount >= 1);
  assert.equal(settled.gatesTotal, settled.correctCount + settled.wrongCount);
  assert.equal(settled.scorePercent, Math.round((PERFECT_GATES / settled.gatesTotal) * 100));
  assert.equal(settled.bestStreak, PERFECT_GATES);
  assert.ok(settled.xpAwarded > 0 && settled.coinsAwarded > 0);
  assert.equal(settled.dailyRewardCount, 1);
  assert.equal(settled.gameStats.surferBestScore, settled.score);
  assert.equal(settled.gameStats.surferBestStreak, PERFECT_GATES);
  assert.equal(settled.gameStats.surferVerifiedXp.xp, settled.xpAwarded);
  assert.equal(settled.gameStats.records[SURFER_GAME_ID]?.playsCount, 1);

  // Portfel i księga ledger zostały zaktualizowane
  const wallet = store.get('users/uid_alice/private/entitlements');
  assert.equal(wallet?.coins, settled.coinsAwarded);
  const ledger = store.get(`users/uid_alice/ledger/surfer_${started.sessionId}`);
  assert.equal(ledger?.type, 'surfer_reward');
  assert.equal(ledger?.deltaCoins, settled.coinsAwarded);
  assert.equal(ledger?.deltaXp, settled.xpAwarded);

  // Powtórne wywołanie z tym samym sessionId jest w 100% idempotentne (zero podwójnej wypłaty!)
  const repeated = await settleSurferSession(db, 'uid_alice', started.sessionId, actions, tFinish + 2000);
  assert.equal(repeated.xpAwarded, settled.xpAwarded);
  assert.equal(repeated.coinsAwarded, settled.coinsAwarded);
  assert.equal(store.get('users/uid_alice/private/entitlements')?.coins, settled.coinsAwarded);
  assert.equal(repeated.gameStats.records[SURFER_GAME_ID]?.playsCount, 1);
  assert.equal(repeated.gameStats.surferVerifiedXp.xp, settled.xpAwarded);
});

test('settleSurferSession respektuje dzienny limit nagród i nadal scala rekordy bez wypłaty', async () => {
  const { db, store } = createInMemoryFirestore();
  const baseTime = Date.UTC(2026, 11, 3, 10, 0, 0);
  let totalCoins = 0;

  for (let i = 0; i < SURFER_DAILY_REWARD_LIMIT + 1; i += 1) {
    const startTs = baseTime + i * 300_000;
    const session = await startSurferSession(db, 'uid_bob', startTs);
    const actions = buildPerfectActions(session.seed);
    const res = await settleSurferSession(db, 'uid_bob', session.sessionId, actions, startTs + 240_000);

    if (i < SURFER_DAILY_REWARD_LIMIT) {
      assert.ok(res.xpAwarded > 0 && res.coinsAwarded > 0);
      assert.equal(res.isDailyLimitReached, false);
      totalCoins += res.coinsAwarded;
    } else {
      assert.equal(res.xpAwarded, 0);
      assert.equal(res.coinsAwarded, 0);
      assert.equal(res.isDailyLimitReached, true);
      assert.equal(res.gameStats.records[SURFER_GAME_ID]?.playsCount, SURFER_DAILY_REWARD_LIMIT + 1);
    }
  }

  assert.equal(store.get('users/uid_bob/private/entitlements')?.coins, totalCoins);
});

test('import treningu i ponowienie po północy warszawskiej zostawiają jedną wypłatę na pierwotnej dobie', async () => {
  const { db, store } = createInMemoryFirestore();
  const uid = 'uid_midnight';
  const root = `users/${uid}`;
  const midnight = Date.parse('2026-07-12T00:00:00+02:00');
  const start = await startSurferSession(db, uid, midnight - 241_000);
  const actions = buildPerfectActions(start.seed);
  const wallet = `${root}/private/entitlements`;
  store.set(wallet, { coins: 450 });

  const imported = await recordGameEvents(db, uid, [{
    kind: 'surfer_practice', roundId: start.sessionId, gameId: SURFER_GAME_ID,
    scorePercent: 100, completedAt: midnight - 1_000, surferScore: 999_999, surferStreak: 100,
  }]);
  assert.equal(imported.gameStats.surferVerifiedXp.xp, 0);
  assert.equal(store.get(wallet)?.coins, 450);

  const settled = await settleSurferSession(db, uid, start.sessionId, actions, midnight - 1_000);
  const retry = await settleSurferSession(db, uid, start.sessionId, actions, midnight + 1_000);
  assert.ok(settled.coinsAwarded > 0);
  assert.deepEqual(retry, settled);
  assert.equal(store.get(wallet)?.coins, 450 + settled.coinsAwarded);
  assert.equal(store.get(`${root}/surfer_daily/2026-07-11`)?.count, 1);
  assert.equal(store.has(`${root}/surfer_daily/2026-07-12`), false);
  assert.equal(store.get(`${root}/ledger/surfer_${start.sessionId}`)?.playerDay, '2026-07-11');
  assert.equal(retry.gameStats.surferVerifiedXp.xp, settled.xpAwarded);
});

test('wpis księgi lub potwierdzenie rundy blokuje ponowną wypłatę przy niespójnej sesji', async () => {
  const { db, store } = createInMemoryFirestore();
  const uid = 'uid_receipt';
  const root = `users/${uid}`;
  const time = Date.UTC(2026, 11, 3, 10);
  const start = await startSurferSession(db, uid, time);
  const actions = buildPerfectActions(start.seed);
  const sessionPath = `${root}/surfer_sessions/${start.sessionId}`;
  const ledgerPath = `${root}/ledger/surfer_${start.sessionId}`;
  const active = store.get(sessionPath)!;
  const settled = await settleSurferSession(db, uid, start.sessionId, actions, time + 240_000);

  store.set(sessionPath, active);
  const retry = () => settleSurferSession(db, uid, start.sessionId, actions, time + 241_000);
  await assert.rejects(retry, { code: 'session_invalid' });
  store.delete(ledgerPath);
  await assert.rejects(retry, { code: 'session_invalid' });
  assert.equal(store.get(`${root}/private/entitlements`)?.coins, settled.coinsAwarded);
  assert.equal(store.get(`${root}/surfer_daily/2026-12-03`)?.count, 1);
});

test('dwie karty rozliczają jedną sesję Surfera tylko raz w Firestore', {
  skip: !/^(?:localhost|127\.0\.0\.1):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? ''),
  timeout: 75_000,
}, async () => {
  const { deleteApp, initializeApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const uid = randomUUID();
  const app = initializeApp({ projectId: 'demo-jasne-game-records' }, uid);
  const db = getFirestore(app);
  try {
    const midnight = Date.parse('2026-12-19T00:00:00+01:00');
    const session = await startSurferSession(db, uid, midnight - 241_000);
    const actions = buildPerfectActions(session.seed);
    const [first, second] = await Promise.all([
      settleSurferSession(db, uid, session.sessionId, actions, midnight - 1_000),
      settleSurferSession(db, uid, session.sessionId, actions, midnight + 1_000),
    ]);
    assert.ok(first.coinsAwarded > 0);
    assert.deepEqual(first, second);

    const user = db.doc(`users/${uid}`);
    const [wallet, before, after, ledger] = await db.getAll(
      user.collection('private').doc('entitlements'),
      user.collection('surfer_daily').doc('2026-12-18'),
      user.collection('surfer_daily').doc('2026-12-19'),
      user.collection('ledger').doc(`surfer_${session.sessionId}`),
    );
    assert.equal(wallet.get('coins'), first.coinsAwarded);
    assert.equal(first.gameStats.surferVerifiedXp.xp, first.xpAwarded);
    assert.equal(first.gameStats.records[SURFER_GAME_ID].playsCount, 1);
    assert.equal(Number(before.exists) + Number(after.exists), 1);
    const day = before.exists ? before : after;
    assert.equal(day.get('count'), 1);
    assert.equal(ledger.get('playerDay'), day.id);
  } finally {
    await deleteApp(app);
  }
});

test('settleSurferSession odrzuca wygasłą sesję i obcego użytkownika', async () => {
  const { db } = createInMemoryFirestore();
  const t0 = Date.UTC(2026, 11, 3, 14, 0, 0);
  const started = await startSurferSession(db, 'uid_owner', t0);
  const actions = buildPerfectActions(started.seed);

  await assert.rejects(
    () => settleSurferSession(db, 'uid_other', started.sessionId, actions, t0 + 55_000),
    (err: unknown) => err instanceof SurferApiError && err.status === 404
  );

  await assert.rejects(
    () =>
      settleSurferSession(
        db,
        'uid_owner',
        started.sessionId,
        actions,
        t0 + SURFER_SESSION_TTL_MS + 1000
      ),
    (err: unknown) => err instanceof SurferApiError && err.code === 'session_expired' && err.status === 410
  );
});

test('computeSurferReward nie przyznaje nagród przy 0 trafień lub po limicie', () => {
  const zero = computeSurferReward({ finished: true, correctCount: 0, bestStreak: 0 }, 0);
  assert.equal(zero.xpAwarded, 0);
  assert.equal(zero.coinsAwarded, 0);

  const capped = computeSurferReward(
    { finished: true, correctCount: 12, bestStreak: 12 },
    SURFER_DAILY_REWARD_LIMIT
  );
  assert.equal(capped.xpAwarded, 0);
  assert.equal(capped.coinsAwarded, 0);
  assert.equal(capped.isDailyLimitReached, true);
});

test('sesja polskiego i angielskiego używa własnej puli i jest rozliczana tak samo jak matematyka', async () => {
  for (const subject of ['polish', 'english', 'math_ch02'] as const) {
    const { db, store } = createInMemoryFirestore();
    const t0 = Date.UTC(2026, 11, 3, 12, 0, 0);
    const started = await startSurferSession(db, `uid_${subject}`, t0, subject);
    assert.equal(started.poolVersion, `${SURFER_POOL_VERSION}:${subject}`);
    assert.equal(store.get(`users/uid_${subject}/surfer_sessions/${started.sessionId}`)?.poolVersion, started.poolVersion);

    const actions = buildPerfectActions(started.seed, started.poolVersion);
    const settled = await settleSurferSession(db, `uid_${subject}`, started.sessionId, actions, t0 + 240_000);
    assert.equal(settled.verified, true);
    assert.equal(settled.correctCount, PERFECT_GATES);
  }
});

test('bieg do twardego limitu bramek: serwer odtwarza go w całości, a nagroda pozostaje ograniczona', async () => {
  const { db } = createInMemoryFirestore();
  const t0 = Date.UTC(2026, 11, 3, 12, 0, 0);
  const started = await startSurferSession(db, 'uid_marathon', t0);
  const actions = buildPerfectActions(started.seed, started.poolVersion, Infinity);
  const settled = await settleSurferSession(db, 'uid_marathon', started.sessionId, actions, t0 + 40 * 60_000);
  assert.equal(settled.correctCount, LUMI_MATH_SURFER_GAME.config.totalGates);
  assert.equal(settled.scorePercent, 100);
  assert.ok(settled.xpAwarded <= 60 && settled.coinsAwarded <= 25, 'nagroda za bieg nie rośnie bez końca');
});

test('createSurferHandler przyjmuje start z przedmiotem językowym i odrzuca nieznany', async () => {
  const subjects: Array<string | undefined> = [];
  const handler = createSurferHandler({
    verifyIdToken: async () => ({ uid: 'student_1', firebase: { sign_in_provider: 'password' } }),
    verifyAppCheck: async () => ({}),
    checkRateLimit: async () => true,
    startSession: async (_uid, subject) => {
      subjects.push(subject);
      return {
        sessionId: 'srf_12345678', seed: 1, poolVersion: SURFER_POOL_VERSION, difficulty: 'medium', expiresAt: 0,
        dailyRewardCount: 0, dailyRewardLimit: SURFER_DAILY_REWARD_LIMIT, isDailyLimitReached: false,
      };
    },
    finishSession: async () => { throw new Error('nieużywane'); },
  });
  const post = (body: unknown) =>
    handler(new Request('http://localhost/api/games/surfer', {
      method: 'POST',
      headers: { Authorization: 'Bearer t', 'X-Firebase-AppCheck': 'a', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }));
  assert.equal((await post({ action: 'start', subject: 'polish' })).status, 200);
  assert.equal((await post({ action: 'start', subject: 'math' })).status, 400);
  assert.equal((await post({ action: 'start' })).status, 200);
  assert.equal((await post({ action: 'start', chapterId: 'math_ch02' })).status, 200);
  assert.equal((await post({ action: 'start', chapterId: 'math_ch99' })).status, 400);
  assert.equal((await post({ action: 'start', chapterId: 'polish' })).status, 400);
  assert.deepEqual(subjects, ['polish', undefined, 'math_ch02']);
});

test('poziom trudności: walidacja przy starcie, zapis w sesji i replay na tym samym poziomie', async () => {
  const starts: Array<[string | undefined, string | undefined]> = [];
  const handler = createSurferHandler({
    verifyIdToken: async () => ({ uid: 'student_1', firebase: { sign_in_provider: 'password' } }),
    verifyAppCheck: async () => ({}),
    checkRateLimit: async () => true,
    startSession: async (_uid, variant, difficulty) => {
      starts.push([variant, difficulty]);
      return {
        sessionId: 'srf_12345678', seed: 1, poolVersion: SURFER_POOL_VERSION, difficulty: difficulty ?? 'medium',
        expiresAt: 0, dailyRewardCount: 0, dailyRewardLimit: SURFER_DAILY_REWARD_LIMIT, isDailyLimitReached: false,
      };
    },
    finishSession: async () => { throw new Error('nieużywane'); },
  });
  const post = (body: unknown) => handler(buildRequest(body));
  assert.equal((await post({ action: 'start', difficulty: 'hard' })).status, 200);
  assert.equal((await post({ action: 'start', subject: 'english', difficulty: 'easy' })).status, 200);
  assert.equal((await post({ action: 'start', chapterId: 'math_ch02', difficulty: 'medium' })).status, 200);
  for (const bad of ['insane', 'HARD', '', 3, null, ['hard']]) {
    assert.equal((await post({ action: 'start', difficulty: bad })).status, 400, String(bad));
  }
  assert.equal((await post({ action: 'start', subject: 'polish', chapterId: 'math_ch02', difficulty: 'hard' })).status, 400);
  assert.equal((await post({ action: 'finish', sessionId: 'srf_12345678', actions: [], difficulty: 'hard' })).status, 400);
  assert.deepEqual(starts, [[undefined, 'hard'], ['english', 'easy'], ['math_ch02', 'medium']]);

  const { db, store } = createInMemoryFirestore();
  const t0 = Date.UTC(2026, 11, 3, 12, 0, 0);
  await assert.rejects(
    () => startSurferSession(db, 'uid_x', t0, undefined, 'insane' as GameDifficulty),
    (err: unknown) => err instanceof SurferApiError && err.code === 'invalid_request'
  );

  // Sesja „trudna”: serwer odtwarza tor trudny, więc zapis akcji z klienta daje te same trafienia.
  const hard = await startSurferSession(db, 'uid_hard', t0, undefined, 'hard');
  assert.equal(hard.difficulty, 'hard');
  assert.equal(store.get(`users/uid_hard/surfer_sessions/${hard.sessionId}`)?.difficulty, 'hard');
  const hardActions = buildPerfectActions(hard.seed, hard.poolVersion, PERFECT_GATES, 'hard');
  const settledHard = await settleSurferSession(db, 'uid_hard', hard.sessionId, hardActions, t0 + 240_000);
  assert.equal(settledHard.correctCount, PERFECT_GATES);
  assert.equal(settledHard.bestStreak, PERFECT_GATES);

  // Sesja sprzed poziomów (bez pola) rozlicza się jak średni; niepoprawna wartość w sesji jest odrzucana.
  const legacy = await startSurferSession(db, 'uid_legacy', t0);
  delete store.get(`users/uid_legacy/surfer_sessions/${legacy.sessionId}`)!.difficulty;
  const settledLegacy = await settleSurferSession(
    db, 'uid_legacy', legacy.sessionId, buildPerfectActions(legacy.seed), t0 + 240_000
  );
  assert.equal(settledLegacy.correctCount, PERFECT_GATES);

  const tampered = await startSurferSession(db, 'uid_bad', t0);
  store.get(`users/uid_bad/surfer_sessions/${tampered.sessionId}`)!.difficulty = 'insane';
  await assert.rejects(
    () => settleSurferSession(db, 'uid_bad', tampered.sessionId, buildPerfectActions(tampered.seed), t0 + 240_000),
    (err: unknown) => err instanceof SurferApiError && err.code === 'session_invalid'
  );
});

test('nagroda Surfera rośnie umiarkowanie z poziomem, ale pułapy zostają', () => {
  const run = { finished: true, correctCount: 6, bestStreak: 6 };
  const [easy, medium, hard] = (['easy', 'medium', 'hard'] as const).map((d) => computeSurferReward(run, 0, d));
  assert.ok(easy.xpAwarded < medium.xpAwarded && medium.xpAwarded < hard.xpAwarded);
  assert.ok(easy.coinsAwarded <= medium.coinsAwarded && medium.coinsAwarded < hard.coinsAwarded);
  assert.deepEqual(computeSurferReward(run, 0), medium, 'domyślnie średni');
  const big = computeSurferReward({ finished: true, correctCount: 200, bestStreak: 200 }, 0, 'hard');
  assert.equal(big.xpAwarded, 60);
  assert.equal(big.coinsAwarded, 25);
  assert.equal(computeSurferReward(run, SURFER_DAILY_REWARD_LIMIT, 'hard').xpAwarded, 0);
});
