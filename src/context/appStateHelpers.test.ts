import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialAppState } from '../services/storage/localStateRepo';
import type { ActiveTaskSession } from '../types/domain';
import { withGameStats } from '../types/gameRecords';
import { buildCloudSyncSignature, parkActiveLesson, updateStudyDay } from './appStateHelpers';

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
