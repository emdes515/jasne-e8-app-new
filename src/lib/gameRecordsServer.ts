import { createHash } from 'node:crypto';
import type { DocumentReference, Firestore, Transaction } from 'firebase-admin/firestore';
import {
  applyGameRecordEvent,
  isGameRecordEvent,
  MAX_GAME_RECORD_BATCH,
  normalizeGameStats,
  type GameRecordEvent,
  type GameRecordsConfirmation,
} from '../types/gameRecords';

const MAX_BODY_BYTES = 8192;
const RATE_LIMIT_WINDOW_SECONDS = 60;

/** Wywołujący najpierw odczytuje pozostałe dokumenty transakcji, np. portfel i księgę nagród. */
export async function writeGameRecordBatch(
  transaction: Transaction,
  userRef: DocumentReference,
  events: readonly GameRecordEvent[],
  now: number,
  verifiedReward?: { roundId: string; xp: number },
): Promise<GameRecordsConfirmation> {
  const receipts = events.map((event) => {
    const namespace = verifiedReward?.roundId === event.roundId ? 'verified' : 'practice';
    const id = createHash('sha256').update(`${namespace}:${event.roundId}`).digest('hex');
    return userRef.collection('game_record_receipts').doc(id);
  });
  const [profile, ...snapshots] = await transaction.getAll(userRef, ...receipts);
  const stats = normalizeGameStats(profile.get('gameStats'));
  let gameStats = stats;
  for (const [index, event] of events.entries()) {
    if (snapshots[index].exists) continue;
    const reward = verifiedReward?.roundId === event.roundId ? { xp: verifiedReward.xp } : undefined;
    gameStats = applyGameRecordEvent(gameStats, event, now, reward);
    transaction.create(receipts[index], { recordedAt: now });
  }
  if (gameStats !== stats) {
    transaction.set(userRef, { gameStats }, { mergeFields: ['gameStats'] });
  }
  return { acknowledgedRoundIds: events.map(({ roundId }) => roundId), gameStats };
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
