import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import type { User } from 'firebase/auth';
import * as firestore from 'firebase/firestore';
import * as firebase from '../../lib/firebase';
import type { ExamAttemptRecord, MistakeBankEntry, SavedTaskEntry, SubjectId } from '../../types/domain';
import {
  __clearSubjectSignatureCacheForTests,
  fetchAndMergeCloudUserState,
  recordExamAttemptInCloud,
  syncUserProgressToCloud,
} from './cloudUserSync';
import { createInitialAppState } from './localStateRepo';
import { createGameStats, withGameStats } from '../../types/gameRecords';

test('odczytuje rekordy z profilu i zapisuje bazowe XP osobno od nagród Surfera', async () => {
  const gameStats = { ...createGameStats(), surferVerifiedXp: { xp: 40 }, revision: 1 };
  await withFirestore({ 'users/test-student': { gameStats, gamificationPublic: { xp: 120 } } },
    async ({ reads, writes }) => {
      const local = withGameStats(createInitialAppState(), { ...gameStats, surferVerifiedXp: { xp: 10 } });
      const merged = await fetchAndMergeCloudUserState(user, local);
      assert.ok(merged);
      assert.equal(merged.xp, 160);
      assert.equal(merged.gameStats.revision, 1);
      assert.equal(reads.length, 4);
      assert.equal(await syncUserProgressToCloud(user, merged), true);
      const payload = writes.find((write) => write.path === userPath)?.data;
      assert.equal(payload?.gamificationPublic.xp, 120);
      assert.equal(payload?.gameStats, undefined);
    });
});

const { spyOn } = createRequire(import.meta.url)('bun:test') as {
  spyOn<T, K extends keyof T>(object: T, key: K): {
    mockImplementation(implementation: T[K]): void;
    mockRestore(): void;
  };
};

const user = { uid: 'test-student', isAnonymous: false } as User;
const userPath = `users/${user.uid}`;
const attempt: ExamAttemptRecord = {
  id: 'attempt-1',
  completedAt: 1_000,
  playerDay: '2026-11-28',
  subjectId: 'english',
  scorePercent: 125,
  pointsEarned: 8,
  pointsMax: 10,
  xpEarned: 20,
  coinsEarned: 5,
};

interface FirestoreWrite {
  path: string;
  data: firestore.DocumentData;
  options?: firestore.SetOptions;
}

async function withFirestore(
  documents: Record<string, firestore.DocumentData>,
  verify: (calls: {
    reads: string[];
    writes: FirestoreWrite[];
    transactions: unknown[];
  }) => Promise<void>,
) {
  __clearSubjectSignatureCacheForTests();
  const app = initializeApp({ projectId: 'cloud-user-sync-test' }, 'cloud-user-sync-test');
  const db = firestore.getFirestore(app);
  const reads: string[] = [];
  const writes: FirestoreWrite[] = [];
  const transactions: unknown[] = [];
  const getDb = spyOn(firebase, 'getDb');
  const getDoc = spyOn(firestore, 'getDoc');
  const setDoc = spyOn(firestore, 'setDoc');
  const runTransaction = spyOn(firestore, 'runTransaction');
  const writeBatch = spyOn(firestore, 'writeBatch');

  try {
    getDb.mockImplementation(() => db);
    getDoc.mockImplementation(async <AppModel, DbModel extends firestore.DocumentData>(
      ref: firestore.DocumentReference<AppModel, DbModel>,
    ) => {
      reads.push(ref.path);
      const data = documents[ref.path] as AppModel | undefined;
      return { exists: () => data !== undefined, data: () => data } as firestore.DocumentSnapshot<AppModel, DbModel>;
    });
    setDoc.mockImplementation(async (ref, data, options?: firestore.SetOptions) => {
      writes.push({ path: ref.path, data: data as firestore.DocumentData, options });
    });
    runTransaction.mockImplementation(async (_db, update) => {
      transactions.push(update);
      throw new Error('Nieoczekiwana transakcja Firestore w teście.');
    });
    writeBatch.mockImplementation(() => {
      const batch = {
        set(ref: firestore.DocumentReference, data: firestore.DocumentData, options?: firestore.SetOptions) {
          writes.push({ path: ref.path, data, options });
          return batch;
        },
        commit: async () => {},
      };
      return batch as unknown as firestore.WriteBatch;
    });
    await verify({ reads, writes, transactions });
  } finally {
    writeBatch.mockRestore();
    runTransaction.mockRestore();
    setDoc.mockRestore();
    getDoc.mockRestore();
    getDb.mockRestore();
    await deleteApp(app);
  }
}

function makeMistake(taskId: string, subjectId: SubjectId, lastMistakeAt: number): MistakeBankEntry {
  return { key: `${taskId}:${subjectId}`, taskId, subjectId, lastMistakeAt, correctStreak: 0 };
}

function makeSavedTask(taskId: string, subjectId: SubjectId, savedAt: number): SavedTaskEntry {
  return { key: `${taskId}:${subjectId}`, taskId, subjectId, savedAt };
}

test('scala ukończone lekcje trzech przedmiotów i wybiera maksimum każdej statystyki', async () => {
  for (const [localStats, cloudStats, expected] of [
    [{ xp: 80, streakDays: 9, bestCombo: 3 }, { xp: 120, streakDays: 4, bestCombo: 7 }, [120, 9, 7]],
    [{ xp: 200, streakDays: 2, bestCombo: 8 }, { xp: 110, streakDays: 6, bestCombo: 5 }, [200, 6, 8]],
  ] as const) {
    const local = {
      ...createInitialAppState(),
      ...localStats,
      completedLessonIds: ['lesson:1.1', 'lesson:p1.1'],
    };
    await withFirestore({
      [userPath]: { gamificationPublic: cloudStats },
      [`${userPath}/progress/math`]: { completedLessonIds: ['lesson:1.1', 'lesson:1.2'] },
      [`${userPath}/progress/polish`]: { completedLessonIds: ['lesson:p1.1', 'lesson:p2.1'] },
      [`${userPath}/progress/english`]: { completedLessonIds: ['lesson:e1.1'] },
    }, async ({ reads }) => {
      const merged = await fetchAndMergeCloudUserState(user, local);

      assert.ok(merged);
      assert.deepEqual([merged.xp, merged.streakDays, merged.bestCombo], expected);
      assert.deepEqual(merged.completedLessonIds.toSorted(), [
        'lesson:1.1', 'lesson:1.2', 'lesson:e1.1', 'lesson:p1.1', 'lesson:p2.1',
      ]);
      assert.deepEqual(reads.toSorted(), [
        userPath, `${userPath}/progress/english`, `${userPath}/progress/math`, `${userPath}/progress/polish`,
      ]);
    });
  }
});

test('w banku błędów zachowuje nowszą wersję wpisu i usuwa najstarsze ponad limit 200', async () => {
  const localNewer = makeMistake('local-newer', 'polish', 400);
  const cloudNewer = { ...makeMistake('cloud-newer', 'english', 500), correctStreak: 1 };
  const cloudOnly = makeMistake('cloud-only', 'english', 450);
  const entries = Array.from({ length: 200 }, (_, index) => makeMistake(`math-${index}`, 'math', index));
  const local = {
    ...createInitialAppState(),
    mistakeBank: [localNewer, makeMistake(cloudNewer.taskId, 'english', 1), ...entries],
  };

  await withFirestore({
    [userPath]: {},
    [`${userPath}/progress/polish`]: { mistakeBank: [makeMistake(localNewer.taskId, 'polish', 300)] },
    [`${userPath}/progress/english`]: { mistakeBank: [cloudNewer, cloudOnly] },
  }, async () => {
    const merged = await fetchAndMergeCloudUserState(user, local);

    assert.ok(merged);
    assert.deepEqual(merged.mistakeBank, [cloudNewer, cloudOnly, localNewer, ...entries.slice(3).reverse()]);
  });
});

test('w zapisanych zadaniach zachowuje czas istniejącego wpisu i usuwa najstarsze ponad limit 200', async () => {
  const localSaved = makeSavedTask('saved-on-both-devices', 'polish', 400);
  const entries = Array.from({ length: 200 }, (_, index) => makeSavedTask(`math-${index}`, 'math', index));
  const local = { ...createInitialAppState(), savedTasks: [localSaved, ...entries] };

  await withFirestore({
    [userPath]: {},
    [`${userPath}/progress/polish`]: { savedTaskIds: [localSaved.taskId] },
    [`${userPath}/progress/english`]: { savedTaskIds: ['cloud-only'] },
  }, async () => {
    const beforeFetch = Date.now();
    const merged = await fetchAndMergeCloudUserState(user, local);

    assert.ok(merged);
    const [cloudSaved, ...retained] = merged.savedTasks;
    assert.ok(cloudSaved);
    assert.ok(cloudSaved.savedAt >= beforeFetch && cloudSaved.savedAt <= Date.now());
    assert.deepEqual(cloudSaved, makeSavedTask('cloud-only', 'english', cloudSaved.savedAt));
    assert.deepEqual(retained, [localSaved, ...entries.slice(2).reverse()]);
  });
});

test('zapisuje ukończone lekcje w dokumencie właściwego przedmiotu', async () => {
  const state = {
    ...createInitialAppState(),
    completedLessonIds: ['lesson:e1.1', 'lesson:1.1', 'lesson:p1.1', 'lesson:2.1'],
  };

  await withFirestore({}, async ({ writes }) => {
    assert.equal(await syncUserProgressToCloud(user, state), true);
    assert.equal(writes.length, 4);
    assert.deepEqual(writes[0].path, userPath);
    assert.deepEqual(writes[0].options, { merge: true });
    assert.deepEqual(Object.fromEntries(writes.slice(1).map(({ path, data }) => [path, data.completedLessonIds])), {
      [`${userPath}/progress/math`]: ['lesson:1.1', 'lesson:2.1'],
      [`${userPath}/progress/polish`]: ['lesson:p1.1'],
      [`${userPath}/progress/english`]: ['lesson:e1.1'],
    });
  });
});

test('zapisuje wynik miniarkusza pod identyfikatorem podejścia i ogranicza procent do 100', async () => {
  await withFirestore({}, async ({ writes }) => {
    assert.equal(await recordExamAttemptInCloud(user, attempt), true);
    assert.equal(writes.length, 1);
    const [{ path, options, data: { completedAt, ...data } }] = writes;
    assert.equal(path, `${userPath}/exam_attempts/${attempt.id}`);
    assert.equal(options, undefined);
    assert.ok(firestore.serverTimestamp().isEqual(completedAt));
    assert.deepEqual(data, {
      sheetId: 'mini_exam_english',
      mode: 'mini_exam',
      scorePercent: 100,
      pointsEarned: 8,
      pointsMax: 10,
      durationSec: 900,
    });
  });
});

test('zapisuje rzeczywiste sheetId, mode i durationSeconds dla arkusza CKE', async () => {
  const ckeAttempt: ExamAttemptRecord = {
    ...attempt,
    id: 'attempt-cke-2025',
    subjectId: 'math',
    scorePercent: 84,
    pointsEarned: 21,
    pointsMax: 25,
    sheetId: 'cke_e8_math_2025_main',
    mode: 'cke_sheet',
    durationSeconds: 4230,
  };

  await withFirestore({}, async ({ writes }) => {
    assert.equal(await recordExamAttemptInCloud(user, ckeAttempt), true);
    assert.equal(writes.length, 1);
    const [{ path, data: { completedAt, ...data } }] = writes;
    assert.equal(path, `${userPath}/exam_attempts/${ckeAttempt.id}`);
    assert.ok(firestore.serverTimestamp().isEqual(completedAt));
    assert.deepEqual(data, {
      sheetId: 'cke_e8_math_2025_main',
      mode: 'cke_sheet',
      scorePercent: 84,
      pointsEarned: 21,
      pointsMax: 25,
      durationSec: 4230,
    });
  });
});

test('pomija zapis niezmienionych przedmiotów po pierwszym zapisie', async () => {
  const state = {
    ...createInitialAppState(),
    completedLessonIds: ['lesson:1.1', 'lesson:p1.1', 'lesson:e1.1'],
  };

  await withFirestore({}, async ({ writes }) => {
    // First sync: all 3 subjects are dirty -> 4 writes (userRef + 3 progress).
    assert.equal(await syncUserProgressToCloud(user, state), true);
    assert.equal(writes.length, 4);
    writes.length = 0;

    // Second sync with identical state: only userRef is written.
    assert.equal(await syncUserProgressToCloud(user, state), true);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].path, userPath);
    writes.length = 0;

    // Third sync: only math changed -> userRef + progress/math = 2 writes.
    const updated = { ...state, completedLessonIds: [...state.completedLessonIds, 'lesson:2.1'] };
    assert.equal(await syncUserProgressToCloud(user, updated), true);
    assert.equal(writes.length, 2);
    const paths = writes.map((w) => w.path).sort();
    assert.deepEqual(paths, [userPath, `${userPath}/progress/math`].sort());
  });
});

test('seeduje podpisy z pobranych dokumentów, aby uniknąć redundantnych zapisów', async () => {
  const cloudMath = ['lesson:1.1', 'lesson:1.2'];
  const cloudPolish = ['lesson:p1.1'];
  const local = {
    ...createInitialAppState(),
    completedLessonIds: [...cloudMath, ...cloudPolish],
  };

  await withFirestore({
    [userPath]: { gamificationPublic: { xp: 50 } },
    [`${userPath}/progress/math`]: { completedLessonIds: cloudMath },
    [`${userPath}/progress/polish`]: { completedLessonIds: cloudPolish },
    [`${userPath}/progress/english`]: { completedLessonIds: [] },
  }, async ({ writes }) => {
    const merged = await fetchAndMergeCloudUserState(user, local);
    assert.ok(merged);
    writes.length = 0;

    // Merged state matches cloud exactly -> only userRef is written.
    assert.equal(await syncUserProgressToCloud(user, merged), true);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].path, userPath);
  });
});

test('pomija odczyt i zapis Firestore dla użytkownika anonimowego', async () => {
  const anonymous = { ...user, isAnonymous: true };
  const state = createInitialAppState();

  await withFirestore({}, async ({ reads, writes, transactions }) => {
    assert.equal(await fetchAndMergeCloudUserState(anonymous, state), null);
    assert.equal(await syncUserProgressToCloud(anonymous, state), false);
    assert.equal(await recordExamAttemptInCloud(anonymous, attempt), false);
    assert.deepEqual(reads, []);
    assert.deepEqual(writes, []);
    assert.deepEqual(transactions, []);
  });
});
