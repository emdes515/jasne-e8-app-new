import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyGameRecordEvent,
  createGameStats,
  getBaseXp,
  isGameRecordEvent,
  migrateLegacyGameScores,
  withGameStats,
} from './gameRecords';

const gameId = 'game_memory_fractions';

test('importuje wyłącznie całkowite rekordy znanych gier, bez rund ani nagród', () => {
  const events = migrateLegacyGameScores({
    [gameId]: 85,
    game_memory_powers: 10.5,
    game_memory_geometry: 101,
    game_unknown: 100,
  });
  assert.equal(events.length, 1);
  assert.deepEqual(events, migrateLegacyGameScores({ [gameId]: 85 }));
  const [event] = events;
  const stats = applyGameRecordEvent(createGameStats(), event, 1000);
  assert.deepEqual(stats.records[gameId], { bestScore: 85, playsCount: 0, lastPlayedAt: null });
  assert.equal(stats.surferVerifiedXp.xp, 0);
});

test('zachowuje najwyższy wynik i najpóźniejszy czas nieprzekraczający czasu serwera', () => {
  const first = applyGameRecordEvent(createGameStats(), {
    kind: 'round', roundId: 'round-1', gameId, scorePercent: 90, completedAt: 2000,
  }, 1000);
  const next = applyGameRecordEvent(first, {
    kind: 'round', roundId: 'round-2', gameId, scorePercent: 70, completedAt: 800,
  }, 1100);
  assert.deepEqual(next.records[gameId], { bestScore: 90, playsCount: 2, lastPlayedAt: 1000 });
});

test('dodaje potwierdzone XP jednokrotnie i pozwala zapisać bazowe XP osobno', () => {
  const games = { ...createGameStats(), revision: 1, surferVerifiedXp: { xp: 40 } };
  const initial = { xp: 120, gameStats: createGameStats() };
  const first = withGameStats(initial, games);
  assert.equal(first.xp, 160);
  assert.equal(withGameStats(first, games).xp, 160);
  assert.equal(getBaseXp(first), 120);
});

test('rozpoznaje identyfikatory rozgrzewek z lekcji', () => {
  const event = {
    kind: 'round', roundId: 'warmup-1', gameId: 'lesson_mini_math_generic',
    scorePercent: 100, completedAt: 123,
  };
  assert.ok(isGameRecordEvent(event));
  assert.equal(applyGameRecordEvent(createGameStats(), event, 123).records[event.gameId].playsCount, 1);
});

test('akceptuje zarówno nowe flagowe ID gier, jak i wycofane ID z V1', () => {
  for (const id of ['game_memory_e8', 'game_blitz_e8', 'game_memory_fractions', 'game_pair_solids_3d', 'game_xy_hunter']) {
    assert.ok(
      isGameRecordEvent({
        kind: 'round',
        roundId: `r-${id}`,
        gameId: id,
        scorePercent: 80,
        completedAt: 1000,
      }),
      `Oczekiwano akceptacji dla ${id}`
    );
  }
});

test('akceptuje rekordy rund gier językowych (polski i angielski)', () => {
  const languageIds = [
    'game_memory_polish',
    'game_blitz_polish',
    'game_pairs_polish',
    'game_dictation_polish',
    'game_timeline_polish',
    'game_memory_english',
    'game_blitz_english',
    'game_pairs_english',
    'game_dictation_english',
  ];
  for (const id of languageIds) {
    assert.ok(
      isGameRecordEvent({
        kind: 'round',
        roundId: `r-${id}`,
        gameId: id,
        scorePercent: 80,
        completedAt: 1000,
      }),
      `Oczekiwano akceptacji rundy dla ${id}`
    );
  }
});

test('akceptuje osobne ID Surfera dla matematyki oraz języków', () => {
  for (const id of ['game_lumi_math_surfer', 'game_lumi_math_surfer_polish', 'game_lumi_math_surfer_english']) {
    assert.ok(
      isGameRecordEvent({
        kind: 'surfer_practice',
        roundId: `s-${id}`,
        gameId: id,
        scorePercent: 90,
        completedAt: 1000,
        surferScore: 1234,
        surferStreak: 5,
      }),
      `Oczekiwano akceptacji Surfera dla ${id}`
    );
  }
});
