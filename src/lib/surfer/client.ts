// src/lib/surfer/client.ts
// Klient API /api/games/surfer dla zalogowanego ucznia (Firebase Auth + App Check).
// Dla gościa, braku sieci lub niedostępności serwera zwraca `null`, aby gra
// płynnie przeszła w tryb treningowy bez utraty rozgrywki.

import { getFirebaseAuthClient } from '../firebase';
import { getAppCheckToken } from '../appCheckClient';
import { normalizeGameStats } from '../../types/gameRecords';
import type { SurferRecordedAction } from './engine';
import type { GameDifficulty } from '../../types/games';
import type {
  SurferFinishResponse,
  SurferLanguageSubject,
  SurferStartResponse,
} from './server';

export interface ActiveVerifiedSurferSession {
  uid: string;
  sessionId: string;
  seed: number;
  poolVersion: string;
  expiresAt: number;
  dailyRewardCount: number;
  dailyRewardLimit: number;
  isDailyLimitReached: boolean;
}

async function getAuthHeaders(): Promise<{
  uid: string;
  headers: Record<string, string>;
} | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  const auth = getFirebaseAuthClient();
  const user = auth?.currentUser;
  if (!user || user.isAnonymous) return null;

  try {
    const [idToken, appCheckToken] = await Promise.all([
      user.getIdToken(),
      getAppCheckToken(auth.app),
    ]);
    if (!idToken || !appCheckToken || auth.currentUser !== user) return null;
    return {
      uid: user.uid,
      headers: {
        Authorization: `Bearer ${idToken}`,
        'X-Firebase-AppCheck': appCheckToken,
        'Content-Type': 'application/json',
      },
    };
  } catch {
    return null;
  }
}

export async function startVerifiedSurferSession(
  pool?: { subject: SurferLanguageSubject } | { chapterId: string },
  difficulty?: GameDifficulty
): Promise<ActiveVerifiedSurferSession | null> {
  const credentials = await getAuthHeaders();
  if (!credentials) return null;

  try {
    const response = await fetch('/api/games/surfer', {
      method: 'POST',
      headers: credentials.headers,
      body: JSON.stringify({ action: 'start', ...pool, ...(difficulty && { difficulty }) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<SurferStartResponse>;
    if (
      typeof data.sessionId !== 'string' ||
      typeof data.seed !== 'number' ||
      typeof data.poolVersion !== 'string' ||
      typeof data.expiresAt !== 'number'
    ) {
      return null;
    }
    return {
      uid: credentials.uid,
      sessionId: data.sessionId,
      seed: data.seed,
      poolVersion: data.poolVersion,
      expiresAt: data.expiresAt,
      dailyRewardCount:
        typeof data.dailyRewardCount === 'number' ? data.dailyRewardCount : 0,
      dailyRewardLimit:
        typeof data.dailyRewardLimit === 'number' ? data.dailyRewardLimit : 4,
      isDailyLimitReached: Boolean(data.isDailyLimitReached),
    };
  } catch {
    return null;
  }
}

export async function settleVerifiedSurferSession(
  session: ActiveVerifiedSurferSession,
  actions: readonly SurferRecordedAction[]
): Promise<SurferFinishResponse | null> {
  const credentials = await getAuthHeaders();
  if (!credentials || credentials.uid !== session.uid) return null;

  try {
    const response = await fetch('/api/games/surfer', {
      method: 'POST',
      headers: credentials.headers,
      body: JSON.stringify({
        action: 'finish',
        sessionId: session.sessionId,
        actions,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<SurferFinishResponse>;
    if (
      data.verified !== true ||
      typeof data.score !== 'number' ||
      typeof data.xpAwarded !== 'number' ||
      typeof data.coinsAwarded !== 'number' ||
      !data.gameStats
    ) {
      return null;
    }
    return {
      sessionId: data.sessionId ?? session.sessionId,
      verified: true,
      score: data.score,
      bestStreak: typeof data.bestStreak === 'number' ? data.bestStreak : 0,
      scorePercent: typeof data.scorePercent === 'number' ? data.scorePercent : 0,
      correctCount: typeof data.correctCount === 'number' ? data.correctCount : 0,
      wrongCount: typeof data.wrongCount === 'number' ? data.wrongCount : 0,
      gatesTotal: typeof data.gatesTotal === 'number' ? data.gatesTotal : 12,
      obstaclesCleared:
        typeof data.obstaclesCleared === 'number' ? data.obstaclesCleared : 0,
      xpAwarded: data.xpAwarded,
      coinsAwarded: data.coinsAwarded,
      dailyRewardCount:
        typeof data.dailyRewardCount === 'number' ? data.dailyRewardCount : 0,
      dailyRewardLimit:
        typeof data.dailyRewardLimit === 'number' ? data.dailyRewardLimit : 4,
      isDailyLimitReached: Boolean(data.isDailyLimitReached),
      gameStats: normalizeGameStats(data.gameStats),
    };
  } catch {
    return null;
  }
}
