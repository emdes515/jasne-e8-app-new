import assert from 'node:assert/strict';
import test from 'node:test';
import { createGameStats } from '../../types/gameRecords';
import { createInitialAppState, LocalAppStateRepository } from './localStateRepo';

test('lokalny profil bez pola gameStats otrzymuje wartości domyślne', () => {
  const oldProfile: Partial<ReturnType<typeof createInitialAppState>> = createInitialAppState();
  delete oldProfile.gameStats;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { localStorage: { getItem: () => JSON.stringify(oldProfile) } },
  });
  try {
    const loaded = new LocalAppStateRepository().load();
    assert.equal(loaded.wasCorruptedOrReset, false);
    assert.deepEqual(loaded.state.gameStats, createGameStats());
    assert.equal(loaded.state.guestId, oldProfile.guestId);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
