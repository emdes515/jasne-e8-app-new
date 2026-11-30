import test from 'node:test';
import assert from 'node:assert/strict';
import { getTaskMaxPoints, scoreOpenTask } from './examScoring';

test('maksimum punktów pochodzi z zadania, a bez niego z typu', () => {
  assert.equal(getTaskMaxPoints({ type: 'open', maxPoints: 3 }), 3);
  assert.equal(getTaskMaxPoints({ type: 'open', maxPoints: 1 }), 1);
  assert.equal(getTaskMaxPoints({ type: 'open' }), 2);
  assert.equal(getTaskMaxPoints({ type: 'abcd' }), 1);
});

test('ocena 0–2 nigdy nie przekracza maksimum zadania', () => {
  assert.deepEqual(scoreOpenTask(2, 3), { points: 3, outcome: 'correct' });
  assert.deepEqual(scoreOpenTask(1, 3), { points: 1, outcome: 'partial' });
  assert.deepEqual(scoreOpenTask(2, 1), { points: 1, outcome: 'correct' });
  assert.deepEqual(scoreOpenTask(1, 1), { points: 1, outcome: 'correct' });
  assert.deepEqual(scoreOpenTask(0, 2), { points: 0, outcome: 'wrong' });
});
