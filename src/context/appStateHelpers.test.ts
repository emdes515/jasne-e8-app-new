import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createInitialAppState } from '../services/storage/localStateRepo';
import type { ActiveTaskSession } from '../types/domain';
import { withGameStats } from '../types/gameRecords';
import {
  buildCloudSyncSignature,
  CHAPTER_LOCK_MESSAGE,
  getChapterLockReason,
  isChapterUnlocked,
  isLessonLockedBySequence,
  isSessionBlockedByHearts,
  parkActiveLesson,
  spendHeart,
  updateStudyDay,
} from './appStateHelpers';

test('sygnatura synchronizacji pomija nagrody Surfera, ale wykrywa zmianę bazowego XP', () => {
  const state = createInitialAppState();
  const rewarded = withGameStats(state, { ...state.gameStats, surferVerifiedXp: { xp: 40 } });
  assert.equal(buildCloudSyncSignature(rewarded), buildCloudSyncSignature(state));
  assert.notEqual(buildCloudSyncSignature({ ...rewarded, xp: 41 }), buildCloudSyncSignature(state));
});

test('wznowienie lekcji zachowuje bieżącą sesję i nie modyfikuje zapisanych lekcji', () => {
  const active: ActiveTaskSession = {
    sessionId: 'session-1', source: 'lesson', contentId: 'lesson:1.1', subjectId: 'math',
    title: 'Ułamki', taskIds: ['task-1'], currentIndex: 0, answers: {}, comboCount: 0,
    lastAnsweredAt: null, interruptedByZeroHearts: false,
  };
  const resumed = { ...active, sessionId: 'session-2', contentId: 'lesson:1.2' };
  const state = {
    ...createInitialAppState(),
    activeSession: active,
    pausedLessonSession: { ...active, sessionId: 'legacy' },
    pausedLessons: { [resumed.contentId]: resumed },
  };
  assert.deepEqual(parkActiveLesson(state, resumed.contentId), { [active.contentId]: active });
  assert.deepEqual(state.pausedLessons, { [resumed.contentId]: resumed });
});

test('nowy dzień zeruje liczniki i zużywa tarczę tylko raz', () => {
  const state = {
    ...createInitialAppState(),
    currentPlayerDay: '2026-12-16',
    lastCompletedPlayerDay: '2026-12-16',
    streakDays: 5,
    streakShields: 1,
    dailyTasksChecked: 3,
    rescueMissionCountedTaskIds: ['task-1'],
  };
  const next = updateStudyDay(state, '2026-12-18');
  assert.equal(next.shieldsConsumed, 1);
  assert.equal(next.state.streakDays, 5);
  assert.equal(next.state.streakShields, 0);
  assert.equal(next.state.dailyTasksChecked, 0);
  assert.deepEqual(next.state.rescueMissionCountedTaskIds, []);
  const again = updateStudyDay({ ...next.state, dailyTasksChecked: 1 }, '2026-12-18');
  assert.equal(again.shieldsConsumed, 0);
  assert.equal(again.state.streakDays, 5);
  assert.equal(again.state.dailyTasksChecked, 1);
});

/** Flaga QA jest stałą modułu, więc każdą wartość zmiennej sprawdzamy w osobnym procesie. */
function readAccessRules(qaFlag: string) {
  const helpersUrl = new URL('./appStateHelpers.ts', import.meta.url).href;
  const script = `
    const h = await import(${JSON.stringify(helpersUrl)});
    console.log(JSON.stringify({
      qa: h.QA_UNLOCK_ALL_TASKS,
      heartsBlock: h.isSessionBlockedByHearts(0),
      paidLessonFree: h.isLessonFreeToOpen('lesson:2.1'),
      starterLessonFree: h.isLessonFreeToOpen('lesson:1.1'),
      secondChapterOpen: h.isChapterUnlocked({
        chapterIndex: 1, chapterLessonIds: [['a'], ['b']], completedLessonIds: [], hasPro: false,
      }),
    }));`;
  const child = spawnSync(process.execPath, ['-e', script], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    env: { ...process.env, NEXT_PUBLIC_QA_UNLOCK_ALL_TASKS: qaFlag },
    encoding: 'utf8',
  });
  assert.equal(child.status, 0, child.stderr);
  return JSON.parse(child.stdout.trim());
}

test('blokady lekcji, serc i działów działają domyślnie, a wyłącza je tylko wartość true', () => {
  for (const flag of ['', 'false', '1']) {
    assert.deepEqual(readAccessRules(flag), {
      qa: false, heartsBlock: true, paidLessonFree: false, starterLessonFree: true, secondChapterOpen: false,
    }, `flaga: "${flag}"`);
  }
  assert.deepEqual(readAccessRules('true'), {
    qa: true, heartsBlock: false, paidLessonFree: true, starterLessonFree: true, secondChapterOpen: true,
  });
});

const CHAPTERS = [['lesson:1.1', 'lesson:1.2'], ['lesson:2.1'], ['lesson:3.1']];

test('pierwszy dział jest zawsze otwarty', () => {
  const input = { chapterIndex: 0, chapterLessonIds: CHAPTERS, completedLessonIds: [], hasPro: false };
  assert.equal(isChapterUnlocked(input), true);
  assert.equal(getChapterLockReason(input), null);
});

test('kolejny dział wymaga ukończenia wszystkich lekcji poprzedniego', () => {
  const input = { chapterIndex: 1, chapterLessonIds: CHAPTERS, hasPro: false };
  assert.equal(isChapterUnlocked({ ...input, completedLessonIds: [] }), false);
  assert.equal(isChapterUnlocked({ ...input, completedLessonIds: ['lesson:1.1'] }), false);
  assert.equal(
    getChapterLockReason({ ...input, completedLessonIds: ['lesson:1.1'] }),
    'Ukończ poprzedni dział, aby odblokować'
  );
  const completedLessonIds = ['lesson:1.2', 'lesson:1.1'];
  assert.equal(isChapterUnlocked({ ...input, completedLessonIds }), true);
  assert.equal(getChapterLockReason({ ...input, completedLessonIds }), null);
  assert.equal(isChapterUnlocked({ ...input, chapterIndex: 2, completedLessonIds }), false);
});

test('Pass E8 Pro otwiera każdy dział bez kolejności', () => {
  const input = { chapterIndex: 2, chapterLessonIds: CHAPTERS, completedLessonIds: [], hasPro: true };
  assert.equal(isChapterUnlocked(input), true);
  assert.equal(getChapterLockReason(input), null);
});

test('dział bez lekcji nie blokuje ścieżki na stałe ani nie omija wcześniejszego działu', () => {
  const input = { chapterIndex: 2, chapterLessonIds: [['lesson:1.1'], [], ['lesson:3.1']], hasPro: false };
  assert.equal(isChapterUnlocked({ ...input, completedLessonIds: [] }), false);
  assert.equal(isChapterUnlocked({ ...input, completedLessonIds: ['lesson:1.1'] }), true);
});

test('lekcja z zamkniętego działu jest zablokowana, dopóki uczeń jej wcześniej nie zaczął', () => {
  const state = createInitialAppState();
  const input = { lessonId: 'lesson:2.1', chapterIndex: 1, chapterLessonIds: CHAPTERS, hasPro: false };
  const paused: ActiveTaskSession = {
    sessionId: 'session-1', source: 'lesson', contentId: 'lesson:2.1', subjectId: 'math',
    title: 'Algebra', taskIds: ['task-1'], currentIndex: 0, answers: {}, comboCount: 0,
    lastAnsweredAt: null, interruptedByZeroHearts: false,
  };
  assert.equal(isLessonLockedBySequence(state, input), true);
  assert.equal(isLessonLockedBySequence(state, { ...input, hasPro: true }), false);
  assert.equal(isLessonLockedBySequence(state, { ...input, lessonId: 'lesson:1.2', chapterIndex: 0 }), false);
  assert.equal(isLessonLockedBySequence({ ...state, completedLessonIds: ['lesson:1.1', 'lesson:1.2'] }, input), false);
  assert.equal(isLessonLockedBySequence({ ...state, completedLessonIds: ['lesson:2.1'] }, input), false);
  assert.equal(isLessonLockedBySequence({ ...state, pausedLessons: { 'lesson:2.1': paused } }, input), false);
  assert.equal(isLessonLockedBySequence({ ...state, theoryCards: { 'lesson:2.1': 'essence' } }, input), false);
});

test('komunikat blokady nie zawiera myślników ani ozdobników', () => {
  assert.doesNotMatch(CHAPTER_LOCK_MESSAGE, /[—–·•]/);
});

test('Pass E8 Pro nigdy nie traci serc po błędnej odpowiedzi', () => {
  const anchor = 1_000;
  for (const hearts of [5, 3, 1, 0]) {
    assert.deepEqual(spendHeart(hearts, anchor, 9_000, true), { hearts, heartRefillAnchorAt: anchor });
  }
  assert.deepEqual(spendHeart(5, null, 9_000, true), { hearts: 5, heartRefillAnchorAt: null });
});

test('konto bez Pro nadal traci serce po błędnej odpowiedzi', () => {
  assert.deepEqual(spendHeart(5, null, 9_000, false), { hearts: 4, heartRefillAnchorAt: 9_000 });
  assert.deepEqual(spendHeart(1, 1_000, 9_000, false), { hearts: 0, heartRefillAnchorAt: 1_000 });
  assert.deepEqual(spendHeart(0, 1_000, 9_000, false), { hearts: 0, heartRefillAnchorAt: 1_000 });
});

test('Pass E8 Pro nie jest blokowany przy zerze serc, a konto darmowe tak', () => {
  assert.equal(isSessionBlockedByHearts(0, true), false);
  assert.equal(isSessionBlockedByHearts(0, false), true);
  assert.equal(isSessionBlockedByHearts(0), true);
  assert.equal(isSessionBlockedByHearts(1, false), false);
});

test('build produkcyjny na Vercelu odrzuca flagę QA (bezpiecznik w next.config.ts)', () => {
  const cwd = fileURLToPath(new URL('../..', import.meta.url));
  const run = (env: Record<string, string>) =>
    spawnSync(process.execPath, ['--experimental-strip-types', '-e', "import('./next.config.ts')"], {
      cwd, env: { ...process.env, ...env }, encoding: 'utf8',
    });
  const blocked = run({ VERCEL_ENV: 'production', NEXT_PUBLIC_QA_UNLOCK_ALL_TASKS: 'true' });
  assert.notEqual(blocked.status, 0);
  assert.match(blocked.stderr, /zabronione w środowisku Production/);
  assert.equal(run({ VERCEL_ENV: 'preview', NEXT_PUBLIC_QA_UNLOCK_ALL_TASKS: 'true' }).status, 0);
  assert.equal(run({ VERCEL_ENV: 'production', NEXT_PUBLIC_QA_UNLOCK_ALL_TASKS: '' }).status, 0);
});
