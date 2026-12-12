// src/lib/surfer/server.ts
// Autorytatywna warstwa serwerowa Lumi Math Surfer (PR-08):
// - krótko ważne sesje powiązane z UID, ziarnem i wersją puli,
// - deterministyczny replay zapisu akcji po stronie serwera,
// - dzienny limit nagród (Europe/Warsaw),
// - pojedyncza transakcja Firestore łącząca: portfel (monety), księgę `ledger`,
//   dzienny licznik oraz scalanie rekordów PR-07 (`writeGameRecordBatch`).

import { randomBytes, randomInt } from 'node:crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { getWarsawPlayerDay } from '../playerDay';
import { writeGameRecordBatch } from '../gameRecordsServer';
import {
  normalizeGameStats,
  SURFER_GAME_ID,
  type GameRecordEvent,
  type GameStats,
} from '../../types/gameRecords';
import { SURFER_POOL_VERSION } from './pool';
import {
  isValidSurferActionLog,
  replaySurferRun,
  SURFER_FIXED_STEP_S,
  type SurferRecordedAction,
  type SurferReplaySummary,
} from './engine';

/** Przedmioty z własną pulą pytań (matematyka używa wersji bazowej). */
export type SurferLanguageSubject = 'polish' | 'english';
const LANGUAGE_SUBJECTS: readonly string[] = ['polish', 'english'];
const ALLOWED_POOL_VERSIONS: readonly string[] = [
  SURFER_POOL_VERSION,
  `${SURFER_POOL_VERSION}:polish`,
  `${SURFER_POOL_VERSION}:english`,
];

export const SURFER_SESSION_TTL_MS = 10 * 60 * 1000;
export const SURFER_DAILY_REWARD_LIMIT = 4;
export const SURFER_MIN_ELAPSED_RATIO = 0.65;
const MAX_BODY_BYTES = 16_384;
const RATE_LIMIT_WINDOW_SECONDS = 60;
const SESSION_ID_PATTERN = /^[a-zA-Z0-9_-]{8,80}$/;

export interface SurferStartResponse {
  sessionId: string;
  seed: number;
  poolVersion: string;
  expiresAt: number;
  dailyRewardCount: number;
  dailyRewardLimit: number;
  isDailyLimitReached: boolean;
}

export interface SurferSettlement {
  sessionId: string;
  verified: true;
  score: number;
  bestStreak: number;
  scorePercent: number;
  correctCount: number;
  wrongCount: number;
  gatesTotal: number;
  obstaclesCleared: number;
  xpAwarded: number;
  coinsAwarded: number;
  dailyRewardCount: number;
  dailyRewardLimit: number;
  isDailyLimitReached: boolean;
}

export interface SurferFinishResponse extends SurferSettlement {
  gameStats: GameStats;
}

export class SurferApiError extends Error {
  constructor(
    readonly code:
      | 'invalid_request'
      | 'session_not_found'
      | 'session_invalid'
      | 'session_expired'
      | 'incomplete_run'
      | 'too_fast',
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

/**
 * Wylicza nagrodę XP i monet za ukończoną, zweryfikowaną sesję Surfera
 * w ramach dziennego limitu gracza (spójnie z ekonomią mini-gier i sklepu).
 */
export function computeSurferReward(
  replay: Pick<SurferReplaySummary, 'finished' | 'correctCount' | 'bestStreak'>,
  usedToday: number
): {
  xpAwarded: number;
  coinsAwarded: number;
  isDailyLimitReached: boolean;
  nextUsedToday: number;
} {
  const safeUsed = Number.isSafeInteger(usedToday) && usedToday >= 0 ? usedToday : 0;
  const isDailyLimitReached = safeUsed >= SURFER_DAILY_REWARD_LIMIT;
  if (!replay.finished || replay.correctCount <= 0 || isDailyLimitReached) {
    return {
      xpAwarded: 0,
      coinsAwarded: 0,
      isDailyLimitReached,
      nextUsedToday: safeUsed,
    };
  }
  const xpAwarded = Math.min(
    60,
    Math.max(10, Math.round(replay.correctCount * 4 + replay.bestStreak * 1.5))
  );
  const coinsAwarded = Math.min(
    25,
    Math.max(
      3,
      Math.round(replay.correctCount * 1.5 + Math.floor(replay.bestStreak / 3) * 2)
    )
  );
  return {
    xpAwarded,
    coinsAwarded,
    isDailyLimitReached: false,
    nextUsedToday: safeUsed + 1,
  };
}

function isSafeUid(uid: string): boolean {
  return Boolean(
    uid && !uid.includes('/') && uid !== '.' && uid !== '..' && !/^__.*__$/.test(uid)
  );
}

function safeNonNegInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : fallback;
}

/** Rozpoczyna krótko ważną sesję Surfera powiązaną z UID, ziarnem i wersją puli. */
export async function startSurferSession(
  db: Firestore,
  uid: string,
  now = Date.now(),
  subject?: SurferLanguageSubject
): Promise<SurferStartResponse> {
  if (!isSafeUid(uid)) {
    throw new SurferApiError('invalid_request', 400, 'Nieprawidłowy identyfikator konta.');
  }
  const poolVersion = subject ? `${SURFER_POOL_VERSION}:${subject}` : SURFER_POOL_VERSION;
  const sessionId = `srf_${randomBytes(12).toString('hex')}`;
  const seed = randomInt(1, 0x7fffffff);
  const expiresAt = now + SURFER_SESSION_TTL_MS;
  const playerDay = getWarsawPlayerDay(new Date(now));

  const userRef = db.collection('users').doc(uid);
  const sessionRef = userRef.collection('surfer_sessions').doc(sessionId);
  const dailyRef = userRef.collection('surfer_daily').doc(playerDay);

  const dailySnap = await dailyRef.get();
  const dailyRewardCount = safeNonNegInt(dailySnap.get('count'), 0);

  await sessionRef.create({
    uid,
    seed,
    poolVersion,
    createdAt: now,
    expiresAt,
    status: 'active',
  });

  return {
    sessionId,
    seed,
    poolVersion,
    expiresAt,
    dailyRewardCount,
    dailyRewardLimit: SURFER_DAILY_REWARD_LIMIT,
    isDailyLimitReached: dailyRewardCount >= SURFER_DAILY_REWARD_LIMIT,
  };
}

/**
 * Odtwarza zapis akcji dla otwartej sesji i rozlicza ją idempotentnie
 * w jednej transakcji Firestore (rekordy PR-07 + portfel + księga ledger + dzienny limit).
 */
export async function settleSurferSession(
  db: Firestore,
  uid: string,
  sessionId: string,
  actions: readonly SurferRecordedAction[],
  now = Date.now()
): Promise<SurferFinishResponse> {
  if (!isSafeUid(uid) || !SESSION_ID_PATTERN.test(sessionId) || !isValidSurferActionLog(actions)) {
    throw new SurferApiError('invalid_request', 400, 'Nieprawidłowe dane sesji Surfera.');
  }

  const playerDay = getWarsawPlayerDay(new Date(now));
  const userRef = db.collection('users').doc(uid);
  const sessionRef = userRef.collection('surfer_sessions').doc(sessionId);
  const dailyRef = userRef.collection('surfer_daily').doc(playerDay);
  const walletRef = userRef.collection('private').doc('entitlements');
  const ledgerRef = userRef.collection('ledger').doc(`surfer_${sessionId}`);

  return db.runTransaction(async (transaction) => {
    // 1. Odczyty przed zapisami (wymóg transakcji Firestore oraz writeGameRecordBatch)
    const [sessionSnap, dailySnap, walletSnap, ledgerSnap] = await transaction.getAll(
      sessionRef,
      dailyRef,
      walletRef,
      ledgerRef
    );

    if (!sessionSnap.exists) {
      throw new SurferApiError('session_not_found', 404, 'Nie znaleziono sesji Surfera.');
    }
    const session = sessionSnap.data() as Record<string, unknown>;
    if (session.uid !== uid) {
      throw new SurferApiError('session_not_found', 404, 'Nie znaleziono sesji Surfera.');
    }

    // Idempotentny zwrot już rozliczonej sesji (np. ponowienie po utracie sieci)
    if (session.status === 'settled' && session.settlement && typeof session.settlement === 'object') {
      const profileSnap = await transaction.get(userRef);
      return {
        ...(session.settlement as SurferSettlement),
        gameStats: normalizeGameStats(profileSnap.get('gameStats')),
      };
    }

    if (session.status !== 'active') {
      throw new SurferApiError('session_invalid', 409, 'Sesja Surfera nie jest już aktywna.');
    }

    const expiresAt = safeNonNegInt(session.expiresAt, 0);
    const createdAt = safeNonNegInt(session.createdAt, 0);
    if (now > expiresAt) {
      throw new SurferApiError('session_expired', 410, 'Sesja Surfera wygasła.');
    }

    const seed = safeNonNegInt(session.seed, 0);
    const poolVersion = typeof session.poolVersion === 'string' ? session.poolVersion : '';
    if (seed <= 0 || !ALLOWED_POOL_VERSIONS.includes(poolVersion)) {
      throw new SurferApiError('session_invalid', 409, 'Nieaktualna konfiguracja sesji Surfera.');
    }

    const replay = replaySurferRun({ seed, poolVersion, actions });
    if (!replay.finished) {
      throw new SurferApiError('incomplete_run', 400, 'Runda Surfera nie została ukończona.');
    }

    const simulatedMs = Math.round(replay.ticksElapsed * SURFER_FIXED_STEP_S * 1000);
    const minRealElapsedMs = Math.floor(simulatedMs * SURFER_MIN_ELAPSED_RATIO);
    if (now - createdAt < minRealElapsedMs) {
      throw new SurferApiError('too_fast', 400, 'Zbyt krótki czas rzeczywisty rundy.');
    }

    const usedToday = safeNonNegInt(dailySnap.get('count'), 0);
    const reward = computeSurferReward(replay, usedToday);

    // 2. Transakcyjne scalanie rekordów PR-07 (czyta userRef + receipt przed zapisem)
    const surferEvent: GameRecordEvent = {
      kind: 'surfer_practice',
      roundId: sessionId,
      gameId: SURFER_GAME_ID,
      scorePercent: replay.scorePercent,
      completedAt: now,
      surferScore: replay.score,
      surferStreak: replay.bestStreak,
    };

    const confirmation = await writeGameRecordBatch(
      transaction,
      userRef,
      [surferEvent],
      now,
      { roundId: sessionId, xp: reward.xpAwarded }
    );

    // 3. Zapis portfela monet, księgi `ledger`, dziennego limitu i zamknięcia sesji
    if (reward.coinsAwarded > 0) {
      const currentCoins = safeNonNegInt(walletSnap.get('coins'), 0);
      transaction.set(
        walletRef,
        { coins: currentCoins + reward.coinsAwarded },
        { merge: true }
      );
    }

    if (!ledgerSnap.exists && (reward.xpAwarded > 0 || reward.coinsAwarded > 0)) {
      transaction.create(ledgerRef, {
        type: 'surfer_reward',
        deltaCoins: reward.coinsAwarded,
        deltaXp: reward.xpAwarded,
        deltaAiCredits: 0,
        refId: SURFER_GAME_ID,
        idempotencyKey: sessionId,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    if (reward.nextUsedToday > usedToday) {
      transaction.set(
        dailyRef,
        { count: reward.nextUsedToday, updatedAt: now },
        { merge: true }
      );
    }

    const settlement: SurferSettlement = {
      sessionId,
      verified: true,
      score: replay.score,
      bestStreak: replay.bestStreak,
      scorePercent: replay.scorePercent,
      correctCount: replay.correctCount,
      wrongCount: replay.wrongCount,
      gatesTotal: replay.gatesTotal,
      obstaclesCleared: replay.obstaclesCleared,
      xpAwarded: reward.xpAwarded,
      coinsAwarded: reward.coinsAwarded,
      dailyRewardCount: reward.nextUsedToday,
      dailyRewardLimit: SURFER_DAILY_REWARD_LIMIT,
      isDailyLimitReached: reward.isDailyLimitReached,
    };

    transaction.set(
      sessionRef,
      { status: 'settled', settledAt: now, settlement },
      { merge: true }
    );

    return {
      ...settlement,
      gameStats: confirmation.gameStats,
    };
  });
}

// ---------------------------------------------------------------------------
// Handler HTTP dla app/api/games/surfer/route.ts (wzorzec PR-07)
// ---------------------------------------------------------------------------

export type SurferRequestPayload =
  | { action: 'start'; subject?: SurferLanguageSubject }
  | { action: 'finish'; sessionId: string; actions: SurferRecordedAction[] };

export interface SurferHandlerServices {
  verifyIdToken: (
    token: string,
    checkRevoked: true
  ) => Promise<{ uid: string; firebase: { sign_in_provider: string } } | null>;
  verifyAppCheck: (token: string) => Promise<unknown>;
  checkRateLimit: (uid: string, windowSeconds: number) => Promise<boolean | null>;
  startSession: (uid: string, subject?: SurferLanguageSubject) => Promise<SurferStartResponse>;
  finishSession: (
    uid: string,
    sessionId: string,
    actions: SurferRecordedAction[]
  ) => Promise<SurferFinishResponse>;
}

function reply(body: object, status: number): Response {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...(status === 429 && { 'Retry-After': String(RATE_LIMIT_WINDOW_SECONDS) }),
    },
  });
}

async function readSurferRequest(
  request: Request
): Promise<SurferRequestPayload | 400 | 413> {
  if (!request.body) return 400;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {});
        return 413;
      }
      text += decoder.decode(value, { stream: true });
    }
    const parsed: unknown = JSON.parse(text + decoder.decode());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return 400;
    const obj = parsed as Record<string, unknown>;
    const keys = Object.keys(obj);
    if (obj.action === 'start' && keys.length === 1) {
      return { action: 'start' };
    }
    if (
      obj.action === 'start' &&
      keys.length === 2 &&
      typeof obj.subject === 'string' &&
      LANGUAGE_SUBJECTS.includes(obj.subject)
    ) {
      return { action: 'start', subject: obj.subject as SurferLanguageSubject };
    }
    if (
      obj.action === 'finish' &&
      keys.length === 3 &&
      typeof obj.sessionId === 'string' &&
      SESSION_ID_PATTERN.test(obj.sessionId) &&
      isValidSurferActionLog(obj.actions)
    ) {
      return {
        action: 'finish',
        sessionId: obj.sessionId,
        actions: obj.actions,
      };
    }
    return 400;
  } catch {
    return 400;
  } finally {
    reader.releaseLock();
  }
}

export function createSurferHandler(
  services: SurferHandlerServices | (() => SurferHandlerServices | null)
) {
  return async (request: Request): Promise<Response> => {
    const idToken = request.headers
      .get('Authorization')
      ?.match(/^Bearer ([^\s]{1,8192})$/i)?.[1];
    if (!idToken) return reply({ error: 'invalid_session' }, 401);

    const appCheckToken = request.headers.get('X-Firebase-AppCheck');
    if (!appCheckToken || appCheckToken.length > 8192) {
      return reply({ error: 'invalid_app' }, 403);
    }

    if (
      request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !==
      'application/json'
    ) {
      return reply({ error: 'invalid_content_type' }, 415);
    }

    const payload = await readSurferRequest(request);
    if (typeof payload === 'number') {
      return reply({ error: 'invalid_request' }, payload);
    }

    try {
      const deps = typeof services === 'function' ? services() : services;
      if (!deps) return reply({ error: 'unavailable' }, 503);

      const identity = await deps.verifyIdToken(idToken, true).catch(() => null);
      if (!identity?.uid || identity.firebase.sign_in_provider === 'anonymous') {
        return reply({ error: 'invalid_session' }, 401);
      }

      try {
        await deps.verifyAppCheck(appCheckToken);
      } catch {
        return reply({ error: 'invalid_app' }, 403);
      }

      const allowed = await deps.checkRateLimit(
        identity.uid,
        RATE_LIMIT_WINDOW_SECONDS
      );
      if (allowed === null) return reply({ error: 'unavailable' }, 503);
      if (!allowed) return reply({ error: 'rate_limited' }, 429);

      if (payload.action === 'start') {
        return reply(await deps.startSession(identity.uid, payload.subject), 200);
      }
      return reply(
        await deps.finishSession(identity.uid, payload.sessionId, payload.actions),
        200
      );
    } catch (error) {
      if (error instanceof SurferApiError) {
        return reply({ error: error.code, message: error.message }, error.status);
      }
      return reply({ error: 'unavailable' }, 503);
    }
  };
}
