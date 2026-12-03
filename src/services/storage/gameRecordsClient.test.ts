import assert from 'node:assert/strict';
import test from 'node:test';
import { createGameStats, type GameRecordEvent } from '../../types/gameRecords';
import { flushGameRecordQueue, GameRecordsQueue, LEGACY_GAME_SCORES_KEY } from './gameRecordsClient';

class MemoryStorage implements Storage {
  private items = new Map<string, string>();
  get length() { return this.items.size; }
  key(index: number) { return [...this.items.keys()][index] ?? null; }
  getItem(key: string) { return this.items.get(key) ?? null; }
  setItem(key: string, value: string) { this.items.set(key, value); }
  removeItem(key: string) { this.items.delete(key); }
  clear() { this.items.clear(); }
}

const event: GameRecordEvent = {
  kind: 'round', roundId: 'round-1', gameId: 'game_memory_fractions', scorePercent: 70, completedAt: 123,
};

test('import jest powtarzalny na dwóch kartach i trafia wyłącznie do konta po przyłączeniu', () => {
  const storage = new MemoryStorage();
  storage.setItem(LEGACY_GAME_SCORES_KEY, '{"game_memory_fractions":90,"game_unknown":99}');
  const first = new GameRecordsQueue(storage);
  const second = new GameRecordsQueue(storage);
  first.importLegacyScores();
  second.importLegacyScores();
  assert.equal(first.read(null).length, 1);
  assert.deepEqual(first.read('account-a'), []);
  first.attachGuestProgress('account-a');
  second.attachGuestProgress('account-b');
  assert.equal(first.read('account-a').length, 1);
  assert.deepEqual(first.read('account-b'), []);
  assert.deepEqual(first.read(null), []);
  storage.setItem(LEGACY_GAME_SCORES_KEY, '{"game_memory_fractions":100}');
  second.importLegacyScores();
  assert.deepEqual(second.read(null), []);
});

test('awaria sieci i zmiana UID zachowują kolejkę; ponowienie kasuje tylko potwierdzony wpis', async () => {
  const queue = new GameRecordsQueue(new MemoryStorage());
  queue.enqueue('account-a', event);
  queue.enqueue('account-b', event);
  const confirmation = { acknowledgedRoundIds: [event.roundId], gameStats: { ...createGameStats(), revision: 1 } };
  assert.equal(await flushGameRecordQueue(queue, 'account-a', () => true, async () => null), false);
  let current = true;
  assert.equal(await flushGameRecordQueue(queue, 'account-a', () => current, async () => {
    current = false;
    return confirmation;
  }), false);
  assert.deepEqual(queue.read('account-a'), [event]);
  assert.equal(await flushGameRecordQueue(queue, 'account-a', () => true, async () => confirmation), true);
  assert.deepEqual(queue.read('account-a'), []);
  assert.deepEqual(queue.read('account-b'), [event]);
});

test('potwierdzenie starszej rundy usuwa wpis i zachowuje nowszy agregat', async () => {
  const queue = new GameRecordsQueue(new MemoryStorage());
  queue.enqueue('account', event);
  queue.rememberStats('account', { ...createGameStats(), revision: 4, surferVerifiedXp: { xp: 30 } });
  assert.equal(await flushGameRecordQueue(queue, 'account', () => true, async () => ({
    acknowledgedRoundIds: [event.roundId], gameStats: { ...createGameStats(), revision: 3 },
  })), true);
  assert.deepEqual(queue.read('account'), []);
  assert.equal(queue.confirmedStats('account').surferVerifiedXp.xp, 30);
});

test('przerwany transfer można wznowić wyłącznie na koncie, które przejęło rundę', async () => {
  class FailingStorage extends MemoryStorage {
    blocked = true;
    override setItem(key: string, value: string) {
      if (this.blocked && key.includes('queue:uid:account-a:')) throw new Error('Brak miejsca.');
      super.setItem(key, value);
    }
  }
  const storage = new FailingStorage();
  const queue = new GameRecordsQueue(storage);
  queue.enqueue(null, event);
  assert.throws(() => queue.attachGuestProgress('account-a'));
  storage.blocked = false;
  queue.attachGuestProgress('account-b');
  assert.deepEqual(queue.read('account-b'), []);
  await flushGameRecordQueue(queue, 'account-a', () => true, async () => null);
  assert.deepEqual(queue.read('account-a'), [event]);
  assert.deepEqual(queue.read(null), []);
});
