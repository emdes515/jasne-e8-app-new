import { getAppCheckToken } from '../../lib/appCheckClient';
import { getFirebaseAuthClient } from '../../lib/firebaseCore';
import {
  applyGameRecordEvent,
  createGameStats,
  isGameRecordEvent,
  MAX_GAME_RECORD_BATCH,
  migrateLegacyGameScores,
  normalizeGameStats,
  type GameRecordEvent,
  type GameRecordsConfirmation,
  type GameStats,
} from '../../types/gameRecords';

export const GAME_RECORDS_STORAGE_PREFIX = 'jasne-e8:game-records:';
export const LEGACY_GAME_SCORES_KEY = 'jasne-e8:game-best-scores';
const LEGACY_SNAPSHOT_KEY = GAME_RECORDS_STORAGE_PREFIX + 'legacy-snapshot-v1';

type Scope = string | null;
type QueueEntry = { event: GameRecordEvent; attachedUid?: string };

function scopeKey(uid: Scope): string {
  return uid === null ? 'guest' : `uid:${encodeURIComponent(uid)}`;
}

function queuePrefix(uid: Scope): string {
  return GAME_RECORDS_STORAGE_PREFIX + 'queue:' + scopeKey(uid) + ':';
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function withGameRecordsLock<T>(callback: () => T): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(GAME_RECORDS_STORAGE_PREFIX, callback);
  }
  return Promise.resolve().then(callback);
}

export class GameRecordsQueue {
  constructor(private readonly storage: Storage) {}

  private entries(uid: Scope): Array<[string, QueueEntry]> {
    const prefix = queuePrefix(uid);
    const entries: Array<[string, QueueEntry]> = [];
    for (let index = 0; index < this.storage.length; index += 1) {
      const key = this.storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const entry = parseJson(this.storage.getItem(key)) as Partial<QueueEntry> | null;
      if (isGameRecordEvent(entry?.event) && key === prefix + entry.event.roundId) {
        entries.push([key, { event: entry.event, attachedUid: entry.attachedUid }]);
      }
    }
    return entries;
  }

  read(uid: Scope): GameRecordEvent[] {
    return this.entries(uid).flatMap(([, entry]) => entry.attachedUid ? [] : [entry.event]);
  }

  enqueue(uid: Scope, event: GameRecordEvent): void {
    if (!isGameRecordEvent(event)) return;
    const key = queuePrefix(uid) + event.roundId;
    if (this.storage.getItem(key) === null) this.storage.setItem(key, JSON.stringify({ event }));
  }

  importLegacyScores(): void {
    if (this.storage.getItem(LEGACY_SNAPSHOT_KEY) !== null) return;
    const scores = parseJson(this.storage.getItem(LEGACY_GAME_SCORES_KEY));
    for (const event of migrateLegacyGameScores(scores)) this.enqueue(null, event);
    this.storage.setItem(LEGACY_SNAPSHOT_KEY, '1');
  }

  attachGuestProgress(uid: string, resumeOnly = false): void {
    for (const [key, { event, attachedUid }] of this.entries(null)) {
      if (attachedUid !== uid && (attachedUid || resumeOnly)) continue;
      // Zapis właściciela przed kopiowaniem pozwala wznowić przerwany transfer wyłącznie na tym koncie.
      if (!attachedUid) this.storage.setItem(key, JSON.stringify({ event, attachedUid: uid }));
      this.enqueue(uid, event);
      this.storage.removeItem(key);
    }
  }

  clearGuestProgress(): void {
    for (const [key, entry] of this.entries(null)) {
      if (!entry.attachedUid) this.storage.removeItem(key);
    }
  }

  guestStats(now = Date.now()): GameStats {
    return this.read(null).reduce((stats, event) => applyGameRecordEvent(stats, event, now), createGameStats());
  }

  confirmedStats(uid: string): GameStats {
    return normalizeGameStats(parseJson(this.storage.getItem(GAME_RECORDS_STORAGE_PREFIX + 'stats:' + scopeKey(uid))));
  }

  rememberStats(uid: string, stats: GameStats): void {
    if (stats.revision > this.confirmedStats(uid).revision) {
      this.storage.setItem(GAME_RECORDS_STORAGE_PREFIX + 'stats:' + scopeKey(uid), JSON.stringify(stats));
    }
  }

  acknowledge(uid: string, confirmation: GameRecordsConfirmation): void {
    this.rememberStats(uid, confirmation.gameStats);
    for (const id of confirmation.acknowledgedRoundIds) {
      this.storage.removeItem(queuePrefix(uid) + id);
    }
  }
}

export async function flushGameRecordQueue(
  queue: GameRecordsQueue,
  uid: string,
  isCurrent: () => boolean,
  send: (events: GameRecordEvent[]) => Promise<GameRecordsConfirmation | null>,
): Promise<boolean> {
  try {
    await withGameRecordsLock(() => {
      if (isCurrent()) queue.attachGuestProgress(uid, true);
    });
    while (isCurrent()) {
      const events = queue.read(uid).slice(0, MAX_GAME_RECORD_BATCH);
      if (events.length === 0) return true;
      const confirmation = await send(events);
      if (!confirmation || !isCurrent()) return false;
      const acknowledged = new Set(confirmation.acknowledgedRoundIds);
      if (acknowledged.size !== events.length || !events.every(({ roundId }) => acknowledged.has(roundId))) return false;
      await withGameRecordsLock(() => {
        if (isCurrent()) queue.acknowledge(uid, confirmation);
      });
    }
  } catch {
    // Kolejka pozostaje do następnej synchronizacji po odzyskaniu połączenia lub pamięci.
  }
  return false;
}

export async function sendGameRecords(
  uid: string,
  events: GameRecordEvent[],
): Promise<GameRecordsConfirmation | null> {
  const auth = getFirebaseAuthClient();
  const user = auth?.currentUser;
  if (!user || user.uid !== uid || user.isAnonymous || navigator.onLine === false) return null;

  const [idToken, appCheckToken] = await Promise.all([user.getIdToken(), getAppCheckToken(auth.app)]);
  if (!appCheckToken || auth.currentUser !== user) return null;

  const response = await fetch('/api/games/records', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'X-Firebase-AppCheck': appCheckToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ events }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok || auth.currentUser !== user) return null;
  const body: Partial<GameRecordsConfirmation> | null = await response.json();
  if (!Array.isArray(body?.acknowledgedRoundIds) || !Number.isSafeInteger(body.gameStats?.revision) ||
      !body.gameStats || body.gameStats.revision < 0) return null;
  return { acknowledgedRoundIds: body.acknowledgedRoundIds, gameStats: normalizeGameStats(body.gameStats) };
}
