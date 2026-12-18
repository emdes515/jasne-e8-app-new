import { NextResponse } from 'next/server';
import type { DocumentReference, Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../../../src/lib/firebaseAdmin';
import { getRankForXp } from '../../../src/lib/gamification';
import { readVerifiedXp, readXpRankingCandidates } from '../../../src/lib/gameRecordsServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface PublicRankingPlayerDto {
  id: string;
  nickname: string;
  xp: number;
  streakDays: number;
  bestCombo: number;
  rankId: string | null;
  avatarLoadout: Record<string, string> | null;
  /** Wiersz zalogowanego wywołującego (bez ujawniania uid). */
  isMe?: boolean;
}

export interface PublicSurferEntryDto {
  id: string;
  nickname: string;
  /** Najlepszy wynik z rozliczonej przez serwer sesji Surfera. */
  score: number;
  bestStreak: number;
  avatarLoadout: Record<string, string> | null;
  isMe?: boolean;
}

const SURFER_CANDIDATES = 60;
const SURFER_BOARD_SIZE = 20;
const CACHE_TTL_MS = 300_000; // 5 minut

interface XpRankingRow {
  uid: string;
  nickname: string;
  xp: number;
  streakDays: number;
  bestCombo: number;
  rankId: string;
  avatarLoadout: Record<string, string> | null;
  privateProfile: boolean;
}

interface SurferRow extends Omit<PublicSurferEntryDto, 'id' | 'isMe'> {
  uid: string;
  privateProfile: boolean;
}

// --- TTL cache z deduplikacją w locie (in-flight promise) ---

interface CacheEntry<T> {
  at: number;
  data: T;
}

export function createTtlCache<T>(ttlMs: number) {
  let entry: CacheEntry<T> | null = null;
  let inflight: Promise<T> | null = null;

  return {
    async get(fetcher: () => Promise<T>): Promise<T> {
      const now = Date.now();
      if (entry && now - entry.at < ttlMs) {
        return entry.data;
      }
      if (inflight) {
        return inflight;
      }
      const promise = fetcher()
        .then((data) => {
          entry = { at: Date.now(), data };
          if (inflight === promise) inflight = null;
          return data;
        })
        .catch((err) => {
          if (inflight === promise) inflight = null;
          throw err;
        });
      inflight = promise;
      return promise;
    },
    reset() {
      entry = null;
      inflight = null;
    },
  };
}

const xpRankingCache = createTtlCache<XpRankingRow[]>(CACHE_TTL_MS);
const surferRowsCache = createTtlCache<SurferRow[]>(CACHE_TTL_MS);

/** Helper do testów — czyści oba cache'e. */
export function __resetRankingCachesForTests() {
  xpRankingCache.reset();
  surferRowsCache.reset();
}

const LOADOUT_KEYS = [
  'colorScheme',
  'headgear',
  'eyewear',
  'aura',
  'profileFrame',
  'playerTitle',
] as const;

function asFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function sanitizeAvatarLoadout(value: unknown): Record<string, string> | null {
  const raw = asRecord(value);
  if (!raw) return null;

  const sanitized: Record<string, string> = {};
  for (const key of LOADOUT_KEYS) {
    const field = asNonEmptyString(raw[key]);
    if (field) {
      sanitized[key] = field;
    }
  }

  return Object.keys(sanitized).length > 0 ? sanitized : null;
}

function isRankingProfilePrivate(account: Record<string, unknown> | null, profile: Record<string, unknown> | null) {
  return account?.isUnder16 === true || profile?.ageGroup === 'under16' || profile?.leaderboardOptIn === false;
}

const maskedIdentity = { nickname: 'Uczeń E8', avatarLoadout: null } as const;

/** Najlepszy wynik rozliczony przez serwer (settlement.score) — gameStats.surferBestScore może pochodzić z treningu. */
async function readVerifiedSurferBest(
  userRef: DocumentReference
): Promise<{ score: number; bestStreak: number } | null> {
  const snap = await userRef
    .collection('surfer_sessions')
    .orderBy('settlement.score', 'desc')
    .limit(1)
    .get();
  const settlement = asRecord(snap.docs[0]?.data()?.settlement);
  const score = asFiniteNumber(settlement?.score, 0);
  if (!settlement || settlement.verified !== true || score <= 0) return null;
  return { score, bestStreak: asFiniteNumber(settlement.bestStreak, 0) };
}

async function loadXpRankingRows(db: Firestore): Promise<XpRankingRow[]> {
  return xpRankingCache.get(async () => {
    const snapshot = await readXpRankingCandidates(db);
    const rows: XpRankingRow[] = [];
    for (const doc of snapshot.docs) {
      const data = doc.data() ?? {};
      const account = asRecord(data.account);
      if (account?.isAnonymous === true) continue;
      const xp = readVerifiedXp(doc);
      if (xp <= 0) continue;
      const profile = asRecord(data.profile);
      const gamification = asRecord(data.gamificationPublic);
      rows.push({
        uid: doc.id,
        nickname: asNonEmptyString(profile?.nickname) ?? 'Uczeń E8',
        xp,
        streakDays: asFiniteNumber(gamification?.streakDays, 0),
        bestCombo: asFiniteNumber(gamification?.bestCombo, 0),
        rankId: getRankForXp(xp).currentRank.id,
        avatarLoadout: sanitizeAvatarLoadout(profile?.avatarLoadout),
        privateProfile: isRankingProfilePrivate(account, profile),
      });
      if (rows.length >= 20) break;
    }
    return rows;
  });
}

async function loadSurferRows(db: Firestore): Promise<SurferRow[]> {
  return surferRowsCache.get(async () => {
    const snapshot = await db
      .collection('users')
      .orderBy('gameStats.surferBestScore', 'desc')
      .limit(SURFER_CANDIDATES)
      .get();

    const rows = (
      await Promise.all(
        snapshot.docs
          .filter((doc) => asRecord(doc.data()?.account)?.isAnonymous !== true)
          .map(async (doc): Promise<SurferRow | null> => {
            const best = await readVerifiedSurferBest(doc.ref);
            if (!best) return null;
            const data = doc.data();
            const profile = asRecord(data.profile);
            return {
              uid: doc.id,
              privateProfile: isRankingProfilePrivate(asRecord(data.account), profile),
              nickname: asNonEmptyString(profile?.nickname) ?? 'Uczeń E8',
              score: best.score,
              bestStreak: best.bestStreak,
              avatarLoadout: sanitizeAvatarLoadout(profile?.avatarLoadout),
            };
          })
      )
    )
      .filter((row): row is SurferRow => row !== null)
      .sort((a, b) => b.score - a.score || b.bestStreak - a.bestStreak)
      .slice(0, SURFER_BOARD_SIZE);

    return rows;
  });
}

/** uid zalogowanego (nieanonimowego) ucznia z nagłówka Bearer albo null. */
async function readCallerUid(request: Request, app: NonNullable<ReturnType<typeof getFirebaseAdminApp>>) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([^\s]{1,8192})$/i)?.[1];
  if (!token) return null;
  try {
    const { getAuth } = await import('firebase-admin/auth');
    const identity = await getAuth(app).verifyIdToken(token);
    return identity.firebase.sign_in_provider === 'anonymous' ? null : identity.uid;
  } catch {
    return null;
  }
}

/**
 * Publiczny ranking top 20 uczniów (XP) i rekordów Lumi Surfer z Firestore.
 * Wspólne zapytania Firestore są cache'owane na 5 min z deduplikacją w locie.
 * Maskowanie prywatności i własne wartości wywołującego są zawsze per-request.
 * Zwraca wyłącznie bezpieczne pola publiczne lub pusty fallback przy braku Admin SDK / błędzie.
 * Opcjonalny nagłówek Bearer oznacza wiersze wywołującego (`isMe`) bez ujawniania uid.
 */
export async function GET(request: Request) {
  const app = getFirebaseAdminApp();
  if (!app) {
    return NextResponse.json(
      { players: [], surfer: [], me: null, source: 'fallback' as const },
      { headers: { 'Cache-Control': 'private, max-age=60' } }
    );
  }

  try {
    const { getFirestore } = await import('firebase-admin/firestore');
    const databaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || '(default)';
    const db = getFirestore(app, databaseId);

    const callerUid = await readCallerUid(request, app);

    // Wspólne zapytania Firestore — cache 5 min + deduplikacja w locie
    const [xpRows, surferRows] = await Promise.all([
      loadXpRankingRows(db),
      loadSurferRows(db).catch(() => []),
    ]);

    // Maskowanie prywatności i flagi isMe — zawsze per-request, na podstawie callerUid
    const players: PublicRankingPlayerDto[] = xpRows.map((row, index) => ({
      id: `rank-${index + 1}`,
      nickname: row.nickname,
      xp: row.xp,
      streakDays: row.streakDays,
      bestCombo: row.bestCombo,
      rankId: row.rankId,
      avatarLoadout: row.avatarLoadout,
      ...(callerUid !== row.uid && row.privateProfile && maskedIdentity),
      ...(callerUid && row.uid === callerUid && { isMe: true }),
    }));

    const surfer: PublicSurferEntryDto[] = surferRows.map(({ uid, privateProfile, ...row }, index) => ({
      id: `surfer-${index + 1}`,
      ...row,
      ...(callerUid !== uid && privateProfile && maskedIdentity),
      ...(callerUid && uid === callerUid && { isMe: true }),
    }));

    // Własne wartości wywołującego — zawsze świeże odczyty per-request
    const myBest =
      callerUid && !surfer.some((entry) => entry.isMe)
        ? await readVerifiedSurferBest(db.collection('users').doc(callerUid)).catch(() => null)
        : null;
    const myXp = callerUid
      ? players.find((player) => player.isMe)?.xp ??
        readVerifiedXp(await db.doc(`users/${callerUid}`).get())
      : null;

    return NextResponse.json(
      {
        players,
        surfer,
        me: callerUid ? { xp: myXp, surferBestScore: myBest?.score ?? null } : null,
        source: 'firestore' as const,
      },
      { headers: { 'Cache-Control': 'private, max-age=60' } }
    );
  } catch {
    return NextResponse.json(
      { players: [], surfer: [], me: null, source: 'fallback' as const },
      { headers: { 'Cache-Control': 'private, max-age=60' } }
    );
  }
}
