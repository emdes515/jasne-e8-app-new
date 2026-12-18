'use client';

import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getDb } from '../../lib/firebase';
import { detectNewRankUp, getRankForXp, MAX_VAULT_FIFO_SIZE } from '../../lib/gamification';
import { getBaseXp, normalizeGameStats } from '../../types/gameRecords';
import type {
  AppState,
  ExamAttemptRecord,
  LegalConsentRecord,
  MistakeBankEntry,
  SavedTaskEntry,
  SubjectId,
} from '../../types/domain';

function lessonSubject(lessonId: string): SubjectId {
  if (lessonId.startsWith('lesson:p')) return 'polish';
  if (lessonId.startsWith('lesson:e')) return 'english';
  return 'math';
}

function buildUserRootPayload(state: AppState) {
  // Pole zachowuje zgodność ze starszymi klientami i synchronizuje postęp treningowy.
  // Ranking odczytuje wyłącznie potwierdzone XP z serwerowej części gameStats.
  const xp = getBaseXp(state);
  const rank = getRankForXp(xp).currentRank;
  return {
    profile: {
      nickname: (state.nickname || 'Uczeń E8').slice(0, 40),
      studyStage: state.studyStage,
      activeSubject: state.activeSubject,
      dailyGoalMinutes: state.dailyGoalMinutes,
      avatarLoadout: state.loadout,
    },
    prefs: {
      theme: state.theme,
      sfxEnabled: state.sfxEnabled,
    },
    gamificationPublic: {
      xp: Math.max(0, Math.round(xp)),
      rankId: rank.id,
      streakDays: Math.max(0, Math.round(state.streakDays)),
      bestCombo: Math.max(0, Math.round(state.bestCombo)),
      lastCompletedPlayerDay: state.lastCompletedPlayerDay,
      totalTasksSolved: Math.max(0, Math.round(state.totalTasksSolved)),
    },
    schemaVersion: 2,
    updatedAt: serverTimestamp(),
  };
}

/**
 * Inicjalizuje dokument ucznia w Firestore danymi z urządzenia.
 * Istniejący dokument pozostaje źródłem danych konta.
 */
export async function initializeCloudUserProfile(user: User, state: AppState): Promise<void> {
  if (user.isAnonymous) return;
  const db = getDb();
  if (!db) return;

  try {
    const ref = doc(db, 'users', user.uid);
    const rootPayload = buildUserRootPayload(state);
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (snapshot.exists()) return;

      transaction.set(ref, {
        ...rootPayload,
        account: {
          isAnonymous: false,
          createdAt: serverTimestamp(),
          lastActiveAt: serverTimestamp(),
          ...(state.ageBracket ? { ageBracket: state.ageBracket } : {}),
          ...(state.legalConsent ? {
            consentPath: state.legalConsent.consentPath,
            policyVersion: state.legalConsent.policyVersion,
            consentAcceptedAt: state.legalConsent.acceptedAt,
          } : {}),
        },
      });
    });
  } catch {
    // Zapis profilu w chmurze odbywa się niezależnie od logowania.
  }
}

/**
 * Zapisuje rekord zgody RODO (ścieżka wiek/opiekun) w dokumencie użytkownika.
 */
export async function syncLegalConsentToCloud(
  user: User,
  state: AppState,
  consent: LegalConsentRecord,
): Promise<boolean> {
  if (user.isAnonymous) return false;
  const db = getDb();
  if (!db) return false;

  try {
    const ref = doc(db, 'users', user.uid);
    const rootPayload = buildUserRootPayload(state);
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(ref);

      if (!snapshot.exists()) {
        transaction.set(ref, {
          ...rootPayload,
          account: {
            isAnonymous: false,
            createdAt: serverTimestamp(),
            lastActiveAt: serverTimestamp(),
            ageBracket: consent.ageBracket,
            consentPath: consent.consentPath,
            policyVersion: consent.policyVersion,
            consentAcceptedAt: consent.acceptedAt,
          },
        });
        return;
      }

      const existingAccount = (snapshot.data()?.account ?? {}) as Record<string, unknown>;
      transaction.set(ref, {
        account: {
          ...existingAccount,
          createdAt: existingAccount.createdAt ?? serverTimestamp(),
          isAnonymous: false,
          lastActiveAt: serverTimestamp(),
          ageBracket: consent.ageBracket,
          consentPath: consent.consentPath,
          policyVersion: consent.policyVersion,
          consentAcceptedAt: consent.acceptedAt,
        },
        updatedAt: serverTimestamp(),
      }, { merge: true });
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Pobiera stan profilu i postępy 3 przedmiotów z Firestore (max 4 ready na start sesji)
 * i bezpiecznie scala z lokalnym stanem urządzenia.
 */
export async function fetchAndMergeCloudUserState(
  user: User,
  local: AppState
): Promise<AppState | null> {
  if (user.isAnonymous) return null;
  const db = getDb();
  if (!db) return null;

  try {
    const userRef = doc(db, 'users', user.uid);
    const subjects: SubjectId[] = ['math', 'polish', 'english'];

    const [userSnap, ...progressSnaps] = await Promise.all([
      getDoc(userRef),
      ...subjects.map((sub) => getDoc(doc(db, 'users', user.uid, 'progress', sub))),
    ]);

    if (!userSnap.exists()) {
      await initializeCloudUserProfile(user, local);
      await syncUserProgressToCloud(user, local);
      return null;
    }

    const cloudRoot = userSnap.data() as Record<string, unknown>;
    const cloudProfile = (cloudRoot.profile ?? {}) as Record<string, unknown>;
    const cloudGamif = (cloudRoot.gamificationPublic ?? {}) as Record<string, unknown>;
    const gameStats = normalizeGameStats(cloudRoot.gameStats);

    const mergedCompleted = new Set<string>(local.completedLessonIds);
    const mistakeMap = new Map<string, MistakeBankEntry>(
      local.mistakeBank.map((m) => [m.key, m])
    );
    const savedMap = new Map<string, SavedTaskEntry>(
      local.savedTasks.map((s) => [s.key, s])
    );

    subjects.forEach((sub, idx) => {
      const snap = progressSnaps[idx];
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;

      if (Array.isArray(data.completedLessonIds)) {
        for (const lid of data.completedLessonIds) {
          if (typeof lid === 'string') mergedCompleted.add(lid);
        }
      }

      if (Array.isArray(data.mistakeBank)) {
        for (const raw of data.mistakeBank) {
          if (raw && typeof raw === 'object' && typeof (raw as MistakeBankEntry).taskId === 'string') {
            const entry = raw as MistakeBankEntry;
            const key = entry.key || `${entry.taskId}:${sub}`;
            const prev = mistakeMap.get(key);
            if (!prev || entry.lastMistakeAt > prev.lastMistakeAt) {
              mistakeMap.set(key, { ...entry, key, subjectId: sub });
            }
          }
        }
      }

      if (Array.isArray(data.savedTaskIds)) {
        for (const tid of data.savedTaskIds) {
          if (typeof tid === 'string') {
            const key = `${tid}:${sub}`;
            if (!savedMap.has(key)) {
              savedMap.set(key, { key, taskId: tid, subjectId: sub, savedAt: Date.now() });
            }
          }
        }
      }
    });

    const cloudXp = typeof cloudGamif.xp === 'number' ? cloudGamif.xp : 0;
    const cloudStreak = typeof cloudGamif.streakDays === 'number' ? cloudGamif.streakDays : 0;
    const cloudCombo = typeof cloudGamif.bestCombo === 'number' ? cloudGamif.bestCombo : 0;
    const cloudSolved =
      typeof cloudGamif.totalTasksSolved === 'number' ? cloudGamif.totalTasksSolved : 0;

    const mergedXp = Math.max(getBaseXp(local), cloudXp) + gameStats.surferVerifiedXp.xp;
    const mergedRanks = detectNewRankUp(mergedXp, local.achievedRankIds).updatedAchievedRankIds;

    return {
      ...local,
      nickname:
        typeof cloudProfile.nickname === 'string' && cloudProfile.nickname.trim() && local.xp === 0
          ? cloudProfile.nickname
          : local.nickname,
      xp: mergedXp,
      gameStats,
      achievedRankIds: Array.from(new Set([...local.achievedRankIds, ...mergedRanks])),
      streakDays: Math.max(local.streakDays, cloudStreak),
      bestCombo: Math.max(local.bestCombo, cloudCombo),
      totalTasksSolved: Math.max(local.totalTasksSolved, cloudSolved),
      lastCompletedPlayerDay:
        local.lastCompletedPlayerDay ??
        (typeof cloudGamif.lastCompletedPlayerDay === 'string'
          ? cloudGamif.lastCompletedPlayerDay
          : null),
      completedLessonIds: Array.from(mergedCompleted).slice(0, 500),
      mistakeBank: Array.from(mistakeMap.values())
        .sort((a, b) => b.lastMistakeAt - a.lastMistakeAt)
        .slice(0, MAX_VAULT_FIFO_SIZE),
      savedTasks: Array.from(savedMap.values())
        .sort((a, b) => b.savedAt - a.savedAt)
        .slice(0, MAX_VAULT_FIFO_SIZE),
    };
  } catch {
    return null;
  }
}

/**
 * Zapisuje zaktualizowany profil oraz postępy przedmiotowe ucznia do Cloud Firestore.
 */
export async function syncUserProgressToCloud(
  user: User,
  state: AppState
): Promise<boolean> {
  if (user.isAnonymous) return false;
  const db = getDb();
  if (!db) return false;

  try {
    const userRef = doc(db, 'users', user.uid);
    await setDoc(userRef, buildUserRootPayload(state), { merge: true });

    const subjects: SubjectId[] = ['math', 'polish', 'english'];
    await Promise.all(
      subjects.map((sub) => {
        const completedForSub = state.completedLessonIds
          .filter((lid) => lessonSubject(lid) === sub)
          .slice(0, 500);
        const mistakesForSub = state.mistakeBank
          .filter((m) => m.subjectId === sub)
          .slice(0, 500);
        const savedForSub = state.savedTasks
          .filter((s) => s.subjectId === sub)
          .map((s) => s.taskId)
          .slice(0, 500);

        return setDoc(
          doc(db, 'users', user.uid, 'progress', sub),
          {
            completedLessonIds: completedForSub,
            mistakeBank: mistakesForSub,
            savedTaskIds: savedForSub,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Zapisuje wynik podejścia egzaminacyjnego (append-only zgodnie z firestore.rules).
 */
export async function recordExamAttemptInCloud(
  user: User,
  attempt: ExamAttemptRecord
): Promise<boolean> {
  if (user.isAnonymous) return false;
  const db = getDb();
  if (!db) return false;

  try {
    const ref = doc(db, 'users', user.uid, 'exam_attempts', attempt.id);
    const sheetId = attempt.sheetId?.trim() || `mini_exam_${attempt.subjectId}`;
    const mode = attempt.mode ?? 'mini_exam';
    const rawDuration =
      typeof attempt.durationSeconds === 'number' &&
      Number.isFinite(attempt.durationSeconds)
        ? Math.round(attempt.durationSeconds)
        : 900;
    const durationSec = Math.max(0, Math.min(86400, rawDuration));

    await setDoc(ref, {
      sheetId,
      mode,
      scorePercent: Math.max(0, Math.min(100, attempt.scorePercent)),
      pointsEarned: Math.max(0, attempt.pointsEarned),
      pointsMax: Math.max(1, attempt.pointsMax),
      durationSec,
      completedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}
