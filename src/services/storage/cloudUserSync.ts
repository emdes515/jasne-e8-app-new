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
import type {
  AppState,
  ExamAttemptRecord,
  LegalConsentRecord,
  MistakeBankEntry,
  SavedTaskEntry,
  SubjectId,
} from '../../types/domain';

export interface CloudSheetInfo {
  sheetId: string;
  mode: string;
  durationSec: number;
}

function lessonSubject(lessonId: string): SubjectId {
  if (lessonId.startsWith('lesson:p')) return 'polish';
  if (lessonId.startsWith('lesson:e')) return 'english';
  return 'math';
}

function buildUserRootPayload(state: AppState) {
  const rank = getRankForXp(state.xp).currentRank;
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
      xp: Math.max(0, Math.round(state.xp)),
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
        ...(snapshot.data() ?? {}),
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
 * i bezpiecznie scala z lokalnym stanem urządzenia. Błąd odczytu rzuca wyjątek:
 * gdyby wyglądał jak brak danych, następny zapis nadpisałby chmurę.
 */
export async function fetchAndMergeCloudUserState(
  user: User,
  getLocal: () => AppState
): Promise<AppState | null> {
  if (user.isAnonymous) return null;
  const db = getDb();
  if (!db) throw new Error('Brak połączenia z Firestore.');

  const userRef = doc(db, 'users', user.uid);
  const subjects: SubjectId[] = ['math', 'polish', 'english'];

  const [userSnap, ...progressSnaps] = await Promise.all([
    getDoc(userRef),
    ...subjects.map((sub) => getDoc(doc(db, 'users', user.uid, 'progress', sub))),
  ]);

  // Stan czytamy po odczycie z sieci, żeby nie zgubić postępów zrobionych w trakcie.
  const local = getLocal();

  if (!userSnap.exists()) {
    await initializeCloudUserProfile(user, local);
    if (!(await syncUserProgressToCloud(user, local))) throw new Error('Pierwszy zapis do chmury się nie udał.');
    return null;
  }

  const cloudRoot = userSnap.data() as Record<string, unknown>;
  const cloudProfile = (cloudRoot.profile ?? {}) as Record<string, unknown>;
  const cloudGamif = (cloudRoot.gamificationPublic ?? {}) as Record<string, unknown>;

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

  const cloudDay =
    typeof cloudGamif.lastCompletedPlayerDay === 'string' ? cloudGamif.lastCompletedPlayerDay : null;
  // Daty RRRR-MM-DD porównują się jak tekst; starsza skasowałaby serię.
  const lastDay = (cloudDay ?? '') > (local.lastCompletedPlayerDay ?? '') ? cloudDay : local.lastCompletedPlayerDay;

  // Nowe urządzenie bierze ustawienia z konta, inaczej pierwszy zapis nadpisałby je domyślnymi.
  const cloudPrefs = (cloudRoot.prefs ?? {}) as Record<string, unknown>;
  const fresh = local.xp === 0;
  const goal = cloudProfile.dailyGoalMinutes;

  const mergedXp = Math.max(local.xp, cloudXp);
  const mergedRanks = detectNewRankUp(mergedXp, local.achievedRankIds).updatedAchievedRankIds;

  return {
    ...local,
    ...(fresh && cloudProfile.avatarLoadout && typeof cloudProfile.avatarLoadout === 'object'
      ? { loadout: { ...local.loadout, ...cloudProfile.avatarLoadout } }
      : {}),
    ...(fresh && typeof goal === 'number' && goal > 0 ? { dailyGoalMinutes: goal as AppState['dailyGoalMinutes'] } : {}),
    ...(fresh && (cloudPrefs.theme === 'light' || cloudPrefs.theme === 'dark') ? { theme: cloudPrefs.theme } : {}),
    ...(fresh && typeof cloudPrefs.sfxEnabled === 'boolean' ? { sfxEnabled: cloudPrefs.sfxEnabled } : {}),
    nickname:
      typeof cloudProfile.nickname === 'string' && cloudProfile.nickname.trim() && local.xp === 0
        ? cloudProfile.nickname
        : local.nickname,
    xp: mergedXp,
    achievedRankIds: Array.from(new Set([...local.achievedRankIds, ...mergedRanks])),
    streakDays: Math.max(local.streakDays, cloudStreak),
    bestCombo: Math.max(local.bestCombo, cloudCombo),
    totalTasksSolved: Math.max(local.totalTasksSolved, cloudSolved),
    lastCompletedPlayerDay: lastDay,
    completedLessonIds: Array.from(mergedCompleted).slice(0, 500),
    mistakeBank: Array.from(mistakeMap.values())
      .sort((a, b) => b.lastMistakeAt - a.lastMistakeAt)
      .slice(0, MAX_VAULT_FIFO_SIZE),
    savedTasks: Array.from(savedMap.values())
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_VAULT_FIFO_SIZE),
  };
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
  attempt: ExamAttemptRecord,
  sheet: CloudSheetInfo = { sheetId: `mini_exam_${attempt.subjectId}`, mode: 'mini_exam', durationSec: 900 }
): Promise<boolean> {
  if (user.isAnonymous) return false;
  const db = getDb();
  if (!db) return false;

  try {
    const ref = doc(db, 'users', user.uid, 'exam_attempts', attempt.id);
    await setDoc(ref, {
      ...sheet,
      scorePercent: Math.max(0, Math.min(100, attempt.scorePercent)),
      pointsEarned: Math.max(0, attempt.pointsEarned),
      pointsMax: Math.max(1, attempt.pointsMax),
      completedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}
