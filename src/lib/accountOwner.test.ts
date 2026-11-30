import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialAppState } from '../services/storage/localStateRepo';
import { switchStateOwner } from './accountOwner';

function memory() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}
const init = () => createInitialAppState();

test('gość przekazuje postępy pierwszemu kontu, drugie zaczyna od zera, a pierwsze po powrocie ma swoje', () => {
  const storage = memory();
  const a = { ...init(), xp: 90, onboardingCompleted: true, completedLessonIds: ['lesson:1.1'] };
  assert.equal(switchStateOwner(storage, 'A', a, init), null);
  assert.equal(switchStateOwner(storage, 'A', a, init), null);

  const b = switchStateOwner(storage, 'B', a, init);
  assert.equal(b?.xp, 0);
  assert.deepEqual(b?.completedLessonIds, []);
  assert.equal(b?.onboardingCompleted, true);

  const back = switchStateOwner(storage, 'A', { ...b!, xp: 5 }, init);
  assert.equal(back?.xp, 90);
  assert.deepEqual(back?.completedLessonIds, ['lesson:1.1']);
  assert.equal(switchStateOwner(storage, 'B', back!, init)?.xp, 5);
});

test('brak miejsca w pamięci przerywa zmianę konta bez zmiany właściciela', () => {
  const storage = memory();
  switchStateOwner(storage, 'A', init(), init);
  const full = { ...storage, setItem: () => { throw new Error('QuotaExceeded'); } };
  assert.throws(() => switchStateOwner(full, 'B', init(), init));
  assert.equal(switchStateOwner(storage, 'A', init(), init), null);
});
