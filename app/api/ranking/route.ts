import { NextResponse } from 'next/server';
import { getFirebaseAdminApp } from '../../../src/lib/firebaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface PublicRankingPlayerDto {
  id: string;
  isCurrentUser: boolean;
  nickname: string;
  xp: number;
  streakDays: number;
  bestCombo: number;
  rankId: string | null;
  avatarLoadout: Record<string, string> | null;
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

/**
 * Publiczny ranking top 20 uczniów z Firestore.
 * Zwraca wyłącznie bezpieczne pola publiczne lub pusty fallback przy braku Admin SDK / błędzie.
 */
export async function GET(request: Request) {
  const app = getFirebaseAdminApp();
  if (!app) {
    return NextResponse.json(
      { players: [], source: 'fallback' as const },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const { getFirestore } = await import('firebase-admin/firestore');
    const databaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || '(default)';
    const db = getFirestore(app, databaseId);

    // Token jest opcjonalny: służy tylko do oznaczenia własnego wiersza.
    const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    const { getAuth } = await import('firebase-admin/auth');
    const callerUid = token ? (await getAuth(app).verifyIdToken(token).catch(() => null))?.uid : undefined;

    const snapshot = await db
      .collection('users')
      .orderBy('gamificationPublic.xp', 'desc')
      .limit(20)
      .get();

    const players: PublicRankingPlayerDto[] = snapshot.docs.map((doc, index) => {
      const data = doc.data() ?? {};
      const profile = asRecord(data.profile);
      const gamification = asRecord(data.gamificationPublic);

      return {
        id: `rank-${index + 1}`,
        isCurrentUser: doc.id === callerUid,
        nickname: asNonEmptyString(profile?.nickname) ?? 'Uczeń E8',
        xp: asFiniteNumber(gamification?.xp, 0),
        streakDays: asFiniteNumber(gamification?.streakDays, 0),
        bestCombo: asFiniteNumber(gamification?.bestCombo, 0),
        rankId: asNonEmptyString(gamification?.rankId),
        avatarLoadout: sanitizeAvatarLoadout(profile?.avatarLoadout),
      };
    });

    return NextResponse.json(
      { players, source: 'firestore' as const },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { players: [], source: 'fallback' as const },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
