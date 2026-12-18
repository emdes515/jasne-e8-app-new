import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialAppState } from '../services/storage/localStateRepo';
import type { ExamAttemptRecord, MistakeBankEntry } from '../types/domain';
import {
  SEEN_ACHIEVEMENTS_STORAGE_KEY,
  detectNewlyUnlockedAchievements,
  evaluateAchievements,
  getSeenAchievementIds,
  saveSeenAchievementIds,
  summarizeAchievements,
  type AchievementIconKey,
} from './achievements';

function makeMistake(taskId: string): MistakeBankEntry {
  return {
    key: `${taskId}:math`,
    taskId,
    subjectId: 'math',
    correctStreak: 0,
    lastMistakeAt: 1_700_000_000_000,
  };
}

function makeExamAttempt(
  id: string,
  mode?: ExamAttemptRecord['mode'],
): ExamAttemptRecord {
  return {
    id,
    completedAt: 1_700_000_000_000,
    playerDay: '2026-12-18',
    subjectId: 'math',
    scorePercent: 75,
    pointsEarned: 15,
    pointsMax: 20,
    xpEarned: 80,
    coinsEarned: 30,
    ...(mode ? { mode } : {}),
  };
}

test('stan początkowy zwraca 7 zablokowanych odznak z kompletem ikon Lucide', () => {
  const state = createInitialAppState(new Date('2026-12-18T12:00:00Z'));
  const summary = summarizeAchievements(state);

  assert.equal(summary.totalCount, 7);
  assert.equal(summary.unlockedCount, 0);
  assert.equal(summary.items.length, 7);

  const expectedIcons: AchievementIconKey[] = [
    'Award',
    'Flame',
    'Zap',
    'Shield',
    'Trophy',
    'Target',
    'Gamepad2',
  ];
  assert.deepEqual(
    summary.items.map((item) => item.icon),
    expectedIcons,
  );

  for (const item of summary.items) {
    assert.equal(item.unlocked, false);
    assert.equal(item.current, 0);
    assert.equal(item.progressPercent, 0);
    assert.ok(item.target >= 1);
  }
});

test('Pierwsza Misja odblokowuje się po ukończeniu 1 unikalnej lekcji', () => {
  const base = createInitialAppState();
  const emptyIdState = { ...base, completedLessonIds: ['', '   '] };
  assert.equal(
    evaluateAchievements(emptyIdState).find((a) => a.id === 'first_mission')?.unlocked,
    false,
  );

  const completedState = {
    ...base,
    completedLessonIds: ['lesson:1.1', 'lesson:1.1', 'lesson:1.2'],
  };
  const badge = evaluateAchievements(completedState).find((a) => a.id === 'first_mission');
  assert.ok(badge);
  assert.equal(badge.unlocked, true);
  assert.equal(badge.current, 1);
  assert.equal(badge.target, 1);
  assert.equal(badge.progressPercent, 100);
});

test('Seria 3 Dni oraz Combo x5 liczą postęp cząstkowy i ograniczają maksimum', () => {
  const base = createInitialAppState();

  const partial = { ...base, streakDays: 2, bestCombo: 4 };
  const partialList = evaluateAchievements(partial);
  const streakPartial = partialList.find((a) => a.id === 'streak_3');
  const comboPartial = partialList.find((a) => a.id === 'combo_5');

  assert.equal(streakPartial?.unlocked, false);
  assert.equal(streakPartial?.current, 2);
  assert.equal(streakPartial?.target, 3);
  assert.equal(streakPartial?.progressPercent, 67);

  assert.equal(comboPartial?.unlocked, false);
  assert.equal(comboPartial?.current, 4);
  assert.equal(comboPartial?.target, 5);
  assert.equal(comboPartial?.progressPercent, 80);

  const maxed = { ...base, streakDays: 14, bestCombo: 11 };
  const maxedList = evaluateAchievements(maxed);
  const streakMax = maxedList.find((a) => a.id === 'streak_3');
  const comboMax = maxedList.find((a) => a.id === 'combo_5');

  assert.equal(streakMax?.unlocked, true);
  assert.equal(streakMax?.current, 3);
  assert.equal(streakMax?.progressPercent, 100);

  assert.equal(comboMax?.unlocked, true);
  assert.equal(comboMax?.current, 5);
  assert.equal(comboMax?.progressPercent, 100);
});

test('Pogromca Błędów wymaga 5 zadań z czystym Bankiem Błędów lub ukończonej misji ratunkowej', () => {
  const base = createInitialAppState();

  const threeClean = evaluateAchievements({
    ...base,
    totalTasksSolved: 3,
    mistakeBank: [],
  }).find((a) => a.id === 'clean_vault');
  assert.equal(threeClean?.unlocked, false);
  assert.equal(threeClean?.current, 3);
  assert.equal(threeClean?.target, 5);

  const fiveClean = evaluateAchievements({
    ...base,
    totalTasksSolved: 5,
    mistakeBank: [],
  }).find((a) => a.id === 'clean_vault');
  assert.equal(fiveClean?.unlocked, true);
  assert.equal(fiveClean?.current, 5);

  const blockedByMistake = evaluateAchievements({
    ...base,
    totalTasksSolved: 9,
    mistakeBank: [makeMistake('task-1')],
    rescueMissionsCompletedToday: 0,
  }).find((a) => a.id === 'clean_vault');
  assert.equal(blockedByMistake?.unlocked, false);
  assert.equal(blockedByMistake?.current, 4);
  assert.equal(blockedByMistake?.progressPercent, 80);

  const rescued = evaluateAchievements({
    ...base,
    totalTasksSolved: 2,
    mistakeBank: [makeMistake('task-1')],
    rescueMissionsCompletedToday: 1,
  }).find((a) => a.id === 'clean_vault');
  assert.equal(rescued?.unlocked, true);
  assert.equal(rescued?.current, 5);
  assert.equal(rescued?.progressPercent, 100);
});

test('As Surfera odblokowuje się od 1000 punktów i poprawnie liczy procenty', () => {
  const base = createInitialAppState();

  const mid = evaluateAchievements({
    ...base,
    gameStats: { ...base.gameStats, surferBestScore: 650 },
  }).find((a) => a.id === 'surfer_ace');
  assert.equal(mid?.unlocked, false);
  assert.equal(mid?.current, 650);
  assert.equal(mid?.target, 1000);
  assert.equal(mid?.progressPercent, 65);

  const high = evaluateAchievements({
    ...base,
    gameStats: { ...base.gameStats, surferBestScore: 2350 },
  }).find((a) => a.id === 'surfer_ace');
  assert.equal(high?.unlocked, true);
  assert.equal(high?.current, 1000);
  assert.equal(high?.progressPercent, 100);
});

test('Próbny E8 pomija pojedyncze zadania z banku i zalicza arkusze próbne', () => {
  const base = createInitialAppState();

  const singleOnly = evaluateAchievements({
    ...base,
    examHistory: [
      makeExamAttempt('e1', 'task_bank_single'),
      makeExamAttempt('e2', 'single_task'),
    ],
  }).find((a) => a.id === 'mock_exam');
  assert.equal(singleOnly?.unlocked, false);
  assert.equal(singleOnly?.current, 0);

  const miniExam = evaluateAchievements({
    ...base,
    examHistory: [makeExamAttempt('e3', 'mini_exam')],
  }).find((a) => a.id === 'mock_exam');
  assert.equal(miniExam?.unlocked, true);
  assert.equal(miniExam?.current, 1);

  const legacyAttempt = evaluateAchievements({
    ...base,
    examHistory: [makeExamAttempt('e4')],
  }).find((a) => a.id === 'mock_exam');
  assert.equal(legacyAttempt?.unlocked, true);
});

test('Mistrz Gier sumuje rozegrane rundy ze wszystkich gier i chroni przed ujemnymi lub NaN', () => {
  const base = createInitialAppState();

  const threeRounds = evaluateAchievements({
    ...base,
    gameStats: {
      ...base.gameStats,
      records: {
        game_lumi_math_surfer: { bestScore: 80, playsCount: 2, lastPlayedAt: 100 },
        game_memory_e8: { bestScore: 90, playsCount: 1, lastPlayedAt: 200 },
      },
    },
  }).find((a) => a.id === 'game_master');
  assert.equal(threeRounds?.unlocked, false);
  assert.equal(threeRounds?.current, 3);
  assert.equal(threeRounds?.target, 5);
  assert.equal(threeRounds?.progressPercent, 60);

  const corrupted = summarizeAchievements({
    ...base,
    streakDays: Number.NaN,
    bestCombo: -4,
    totalTasksSolved: Number.POSITIVE_INFINITY,
    gameStats: {
      ...base.gameStats,
      surferBestScore: -100,
      records: {
        game_memory_e8: { bestScore: 100, playsCount: 4, lastPlayedAt: 100 },
        game_blitz_e8: { bestScore: 100, playsCount: 3, lastPlayedAt: 200 },
      },
    },
  });

  const gameMaster = corrupted.items.find((a) => a.id === 'game_master');
  const streak = corrupted.items.find((a) => a.id === 'streak_3');
  const combo = corrupted.items.find((a) => a.id === 'combo_5');
  const surfer = corrupted.items.find((a) => a.id === 'surfer_ace');

  assert.equal(gameMaster?.unlocked, true);
  assert.equal(gameMaster?.current, 5);
  assert.equal(streak?.current, 0);
  assert.equal(combo?.current, 0);
  assert.equal(surfer?.current, 0);
  assert.equal(corrupted.unlockedCount, 1);
});

function withWindowOverride(value: unknown, run: () => void): void {
  const prevWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  if (value === undefined) {
    Reflect.deleteProperty(globalThis, 'window');
  } else {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value,
    });
  }

  try {
    run();
  } finally {
    if (prevWindow) {
      Object.defineProperty(globalThis, 'window', prevWindow);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  }
}

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string): string | null {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, value);
    },
  };
}

test('detectNewlyUnlockedAchievements wykrywa tylko nowo odblokowane odznaki i zachowuje historię widzianych', () => {
  const base = createInitialAppState();
  const initialBadges = evaluateAchievements(base);

  const emptyResult = detectNewlyUnlockedAchievements(initialBadges, []);
  assert.deepEqual(emptyResult.newlyUnlocked, []);
  assert.deepEqual(emptyResult.nextSeenIds, []);

  const withOneBadge = evaluateAchievements({
    ...base,
    completedLessonIds: ['lesson:1.1'],
  });
  const firstUnlock = detectNewlyUnlockedAchievements(withOneBadge, []);
  assert.deepEqual(
    firstUnlock.newlyUnlocked.map((b) => b.id),
    ['first_mission'],
  );
  assert.deepEqual(firstUnlock.nextSeenIds, ['first_mission']);

  const withMoreBadges = evaluateAchievements({
    ...base,
    completedLessonIds: ['lesson:1.1'],
    bestCombo: 5,
    streakDays: 3,
  });
  const secondUnlock = detectNewlyUnlockedAchievements(
    withMoreBadges,
    firstUnlock.nextSeenIds,
  );
  assert.deepEqual(
    secondUnlock.newlyUnlocked.map((b) => b.id),
    ['streak_3', 'combo_5'],
  );
  assert.deepEqual(secondUnlock.nextSeenIds, [
    'first_mission',
    'streak_3',
    'combo_5',
  ]);

  const noNewUnlock = detectNewlyUnlockedAchievements(
    withMoreBadges,
    new Set(secondUnlock.nextSeenIds),
  );
  assert.deepEqual(noNewUnlock.newlyUnlocked, []);
  assert.deepEqual(noNewUnlock.nextSeenIds, [
    'first_mission',
    'streak_3',
    'combo_5',
  ]);

  // Zachowuje wcześniej widziane ID nawet jeśli stan chwilowo cofa warunek odznaki (np. nowy błąd w clean_vault)
  const relockedVault = evaluateAchievements({
    ...base,
    completedLessonIds: ['lesson:1.1'],
    mistakeBank: [makeMistake('task-1')],
  });
  const preservedSeen = detectNewlyUnlockedAchievements(relockedVault, [
    'first_mission',
    'clean_vault',
  ]);
  assert.deepEqual(preservedSeen.newlyUnlocked, []);
  assert.deepEqual(preservedSeen.nextSeenIds, ['first_mission', 'clean_vault']);
});

test('getSeenAchievementIds i saveSeenAchievementIds są odporne na SSR, błędny JSON i tryb prywatny', () => {
  withWindowOverride(undefined, () => {
    assert.deepEqual(getSeenAchievementIds(), []);
    assert.doesNotThrow(() => saveSeenAchievementIds(['first_mission']));
  });

  const storage = createMemoryStorage();
  withWindowOverride({ localStorage: storage }, () => {
    assert.deepEqual(getSeenAchievementIds(), []);

    saveSeenAchievementIds(['first_mission', 'combo_5', 'first_mission']);
    assert.deepEqual(
      JSON.parse(storage.getItem(SEEN_ACHIEVEMENTS_STORAGE_KEY) ?? '[]'),
      ['first_mission', 'combo_5'],
    );
    assert.deepEqual(getSeenAchievementIds(), ['first_mission', 'combo_5']);

    storage.setItem(SEEN_ACHIEVEMENTS_STORAGE_KEY, '{uszkodzony-json');
    assert.deepEqual(getSeenAchievementIds(), []);

    storage.setItem(SEEN_ACHIEVEMENTS_STORAGE_KEY, JSON.stringify({ id: 'first_mission' }));
    assert.deepEqual(getSeenAchievementIds(), []);

    storage.setItem(
      SEEN_ACHIEVEMENTS_STORAGE_KEY,
      JSON.stringify(['first_mission', 42, '', '   ', null, 'combo_5', 'first_mission']),
    );
    assert.deepEqual(getSeenAchievementIds(), ['first_mission', 'combo_5']);
  });

  const throwingWindow = {
    localStorage: {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    },
  };
  withWindowOverride(throwingWindow, () => {
    assert.deepEqual(getSeenAchievementIds(), []);
    assert.doesNotThrow(() => saveSeenAchievementIds(['streak_3']));
  });
});
