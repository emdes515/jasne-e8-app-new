import { createHash } from 'node:crypto';
import type { DocumentReference, DocumentSnapshot, Firestore, Transaction } from 'firebase-admin/firestore';
import {
  applyGameRecordEvent,
  isGameRecordEvent,
  MAX_GAME_RECORD_BATCH,
  normalizeGameStats,
  type GameRecordEvent,
  type GameRecordsConfirmation,
  type GameStats,
} from '../types/gameRecords';

const MAX_BODY_BYTES = 8192;
const RATE_LIMIT_WINDOW_SECONDS = 60;
const VERIFIED_XP_FIELD = 'gameStats.surferVerifiedXp.xp';

export function readVerifiedXp(profile: DocumentSnapshot): number {
  const xp: unknown = profile.get(VERIFIED_XP_FIELD);
  return typeof xp === 'number' && Number.isSafeInteger(xp) && xp > 0 ? xp : 0;
}

export function readXpRankingCandidates(db: Firestore) {
  return db.collection('users').where(VERIFIED_XP_FIELD, '>', 0).orderBy(VERIFIED_XP_FIELD, 'desc').limit(40).get();
}

function recordReceipt(userRef: DocumentReference, namespace: 'practice' | 'verified', roundId: string) {
  const id = createHash('sha256').update(`${namespace}:${roundId}`).digest('hex');
  return userRef.collection('game_record_receipts').doc(id);
}

export async function writeGameRecordBatch(
  transaction: Transaction,
  userRef: DocumentReference,
  events: readonly GameRecordEvent[],
  now: number,
): Promise<GameRecordsConfirmation> {
  const rounds = new Map<string, GameRecordEvent>();
  for (const event of events) {
    if (!rounds.has(event.roundId)) rounds.set(event.roundId, event);
  }
  const uniqueEvents = [...rounds.values()];
  const receipts = uniqueEvents.map(({ roundId }) => recordReceipt(userRef, 'practice', roundId));
  const [profile, ...snapshots] = await transaction.getAll(userRef, ...receipts);
  const stats = normalizeGameStats(profile.get('gameStats'));
  let gameStats = stats;
  for (const [index, event] of uniqueEvents.entries()) {
    if (snapshots[index].exists) continue;
    gameStats = applyGameRecordEvent(gameStats, event, now);
    transaction.create(receipts[index], { recordedAt: now });
  }
  if (gameStats !== stats) {
    transaction.set(userRef, { gameStats }, { mergeFields: ['gameStats'] });
  }
  return { acknowledgedRoundIds: [...rounds.keys()], gameStats };
}

/** Zapis wyłącznie w transakcji rozliczającej odtworzoną sesję. */
export async function writeVerifiedSurferRecord(
  transaction: Transaction,
  userRef: DocumentReference,
  event: Extract<GameRecordEvent, { kind: 'surfer_practice' }>,
  now: number,
  xp: number,
): Promise<GameStats | null> {
  const receipt = recordReceipt(userRef, 'verified', event.roundId);
  const [profile, previous] = await transaction.getAll(userRef, receipt);
  if (previous.exists) return null;

  const stats = normalizeGameStats(profile.get('gameStats'));
  const gameStats = {
    ...applyGameRecordEvent(stats, event, now),
    surferVerifiedXp: { xp: stats.surferVerifiedXp.xp + xp },
  };
  transaction.create(receipt, { recordedAt: now });
  transaction.set(userRef, { gameStats }, { mergeFields: ['gameStats'] });
  return gameStats;
}

export function recordGameEvents(
  db: Firestore,
  uid: string,
  events: GameRecordEvent[],
): Promise<GameRecordsConfirmation> {
  const userRef = db.doc(`users/${uid}`);
  const now = Date.now();
  return db.runTransaction((transaction) => writeGameRecordBatch(transaction, userRef, events, now));
}

interface GameRecordsServices {
  verifyIdToken: (token: string, checkRevoked: true) => Promise<{
    uid: string;
    firebase: { sign_in_provider: string };
  } | null>;
  verifyAppCheck: (token: string) => Promise<unknown>;
  checkRateLimit: (uid: string, windowSeconds: number) => Promise<boolean | null>;
  record: (uid: string, events: GameRecordEvent[]) => Promise<GameRecordsConfirmation>;
}

function reply(body: GameRecordsConfirmation | { error: string }, status: number): Response {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...(status === 429 && { 'Retry-After': String(RATE_LIMIT_WINDOW_SECONDS) }),
    },
  });
}

async function readEvents(request: Request): Promise<GameRecordEvent[] | 400 | 413> {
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
    const body = JSON.parse(text + decoder.decode());
    if (!body || Object.keys(body).length !== 1 || !Array.isArray(body.events) ||
      body.events.length < 1 || body.events.length > MAX_GAME_RECORD_BATCH) return 400;
    const events: unknown[] = body.events;
    if (!events.every(isGameRecordEvent) || new Set(events.map(({ roundId }) => roundId)).size !== events.length) {
      return 400;
    }
    return events;
  } catch {
    return 400;
  } finally {
    reader.releaseLock();
  }
}

export function createGameRecordsHandler(
  services: GameRecordsServices | (() => GameRecordsServices | null),
) {
  return async (request: Request): Promise<Response> => {
    const idToken = request.headers.get('Authorization')?.match(/^Bearer ([^\s]{1,8192})$/i)?.[1];
    if (!idToken) return reply({ error: 'invalid_session' }, 401);
    const appCheckToken = request.headers.get('X-Firebase-AppCheck');
    if (!appCheckToken || appCheckToken.length > 8192) return reply({ error: 'invalid_app' }, 403);
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reply({ error: 'invalid_content_type' }, 415);
    }
    const events = await readEvents(request);
    if (typeof events === 'number') return reply({ error: 'invalid_events' }, events);

    try {
      const dependencies = typeof services === 'function' ? services() : services;
      if (!dependencies) return reply({ error: 'unavailable' }, 503);
      const identity = await dependencies.verifyIdToken(idToken, true).catch(() => null);
      if (!identity?.uid || identity.firebase.sign_in_provider === 'anonymous') {
        return reply({ error: 'invalid_session' }, 401);
      }
      try {
        await dependencies.verifyAppCheck(appCheckToken);
      } catch {
        return reply({ error: 'invalid_app' }, 403);
      }
      const allowed = await dependencies.checkRateLimit(identity.uid, RATE_LIMIT_WINDOW_SECONDS);
      if (allowed === null) return reply({ error: 'unavailable' }, 503);
      if (!allowed) return reply({ error: 'rate_limited' }, 429);
      return reply(await dependencies.record(identity.uid, events), 200);
    } catch {
      return reply({ error: 'unavailable' }, 503);
    }
  };
}
