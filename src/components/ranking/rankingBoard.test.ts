import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMockXpBoard,
  buildSurferBoard,
  buildXpBoard,
  formatDisplayNickname,
  isMaskedPlayerProfile,
  resolveSurferOwnPlacement,
  resolveXpOwnPlacement,
  slicePodium,
  SURFER_BOARD_SIZE,
  XP_BOARD_SIZE,
} from './rankingBoard';

const player = (
  xp: number,
  extra: { isMe?: boolean; name?: string; streakDays?: number } = {}
) => ({ xp, streakDays: extra.streakDays ?? 0, ...extra });

const top = Array.from({ length: XP_BOARD_SIZE }, (_, i) =>
  player(2000 - i * 10, { name: `p${i}` })
);

test('uczeń w top 20 dostaje rzeczywiste miejsce, a jego stary wiersz z chmury jest podmieniany', () => {
  const cloud = [...top.slice(0, 5), player(100, { isMe: true })];
  const board = buildXpBoard(cloud, player(1985, { isMe: true }));
  assert.equal(board.myRank, 3);
  assert.equal(board.myIsTied, false);
  assert.equal(board.rows.filter((r) => r.isMe).length, 1);
  assert.equal(board.missingXp, null);
});

test('uczeń poza top 20 nie dostaje fałszywego numeru, tylko brakujące XP', () => {
  const board = buildXpBoard(top, player(500, { isMe: true }));
  assert.equal(board.rows.length, XP_BOARD_SIZE);
  assert.equal(board.myRank, null);
  assert.equal(board.myIsTied, false);
  assert.equal(board.missingXp, 1810 - 500 + 1);
});

test('gość (me = null) widzi czystą tablicę bez miejsca', () => {
  const board = buildXpBoard(top, null);
  assert.equal(board.myRank, null);
  assert.equal(board.missingXp, null);
  assert.equal(board.rows[0].rank, 1);
});

test('mniej niż 20 graczy: uczeń z najniższym XP jest ostatni, nie „poza tablicą”', () => {
  const board = buildXpBoard(top.slice(0, 3), player(1, { isMe: true }));
  assert.equal(board.myRank, 4);
});

test('remisy XP i Surfera przydzielają równe miejsca 1-1-3 oraz flagę isTied', () => {
  const board = buildXpBoard(
    [
      player(2000, { name: 'a', streakDays: 5 }),
      player(1500, { name: 'c', streakDays: 2 }),
    ],
    player(2000, { isMe: true, streakDays: 10 })
  );
  assert.equal(board.rows[0].rank, 1);
  assert.equal(board.rows[1].rank, 1);
  assert.equal(board.rows[2].rank, 3);
  assert.equal(board.rows[0].isTied, true);
  assert.equal(board.rows[1].isTied, true);
  assert.equal(board.rows[2].isTied, false);
  assert.equal(board.myRank, 1);
  assert.equal(board.myIsTied, true);

  const surfer = buildSurferBoard([
    { id: '1', score: 900, bestStreak: 12 },
    { id: '2', score: 900, bestStreak: 12 },
    { id: '3', score: 700, bestStreak: 8 },
  ]);
  assert.deepEqual(
    surfer.map((s) => ({ rank: s.rank, isTied: s.isTied })),
    [
      { rank: 1, isTied: true },
      { rank: 1, isTied: true },
      { rank: 3, isTied: false },
    ]
  );

  const mock = buildMockXpBoard([
    { uid: '1', xp: 500, streakDays: 2, rating: 600 },
    { uid: '2', xp: 500, streakDays: 2, rating: 600 },
    { uid: '3', xp: 300, streakDays: 1, rating: 350 },
  ]);
  assert.deepEqual(
    mock.map((m) => m.rank),
    [1, 1, 3]
  );
});

test('slicePodium obsługuje 0, 1, 2, 3 oraz 5 wpisów z kolejnością DOM równą randze', () => {
  const zero = slicePodium([]);
  assert.equal(zero.podium.length, 0);
  assert.equal(zero.slots.length, 0);
  assert.equal(zero.rest.length, 0);

  const one = slicePodium([{ id: 'a', rank: 1 }]);
  assert.equal(one.slots.length, 1);
  assert.equal(one.slots[0].tier, 'gold');
  assert.equal(one.slots[0].isElevated, true);
  assert.equal(one.slots[0].smOrderClass, 'sm:order-1');
  assert.equal(one.rest.length, 0);

  const two = slicePodium([
    { id: 'a', rank: 1 },
    { id: 'b', rank: 2 },
  ]);
  assert.deepEqual(
    two.slots.map((s) => ({
      id: s.entry.id,
      domIndex: s.domIndex,
      tier: s.tier,
      smOrderClass: s.smOrderClass,
      isElevated: s.isElevated,
    })),
    [
      { id: 'a', domIndex: 0, tier: 'gold', smOrderClass: 'sm:order-2', isElevated: true },
      { id: 'b', domIndex: 1, tier: 'silver', smOrderClass: 'sm:order-1', isElevated: false },
    ]
  );
  assert.equal(two.rest.length, 0);

  const three = slicePodium([
    { id: 'a', rank: 1 },
    { id: 'b', rank: 2 },
    { id: 'c', rank: 3 },
  ]);
  assert.deepEqual(
    three.slots.map((s) => ({
      id: s.entry.id,
      domIndex: s.domIndex,
      tier: s.tier,
      smOrderClass: s.smOrderClass,
      isElevated: s.isElevated,
    })),
    [
      { id: 'a', domIndex: 0, tier: 'gold', smOrderClass: 'sm:order-2', isElevated: true },
      { id: 'b', domIndex: 1, tier: 'silver', smOrderClass: 'sm:order-1', isElevated: false },
      { id: 'c', domIndex: 2, tier: 'bronze', smOrderClass: 'sm:order-3', isElevated: false },
    ]
  );
  assert.equal(three.rest.length, 0);

  const five = slicePodium([
    { id: '1', rank: 1 },
    { id: '2', rank: 2 },
    { id: '3', rank: 3 },
    { id: '4', rank: 4 },
    { id: '5', rank: 5 },
  ]);
  assert.equal(five.slots.length, 3);
  assert.deepEqual(
    five.rest.map((r) => r.id),
    ['4', '5']
  );

  const tiedTop = slicePodium([
    { id: 'a', rank: 1 },
    { id: 'b', rank: 1 },
    { id: 'c', rank: 3 },
  ]);
  assert.deepEqual(
    tiedTop.slots.map((s) => s.tier),
    ['gold', 'gold', 'bronze']
  );
});

test('resolveXpOwnPlacement wylicza stany podium, top 20, poza top 20, gościa i ładowania', () => {
  const podium = resolveXpOwnPlacement({
    isLoading: false,
    isGuest: false,
    isCloudMode: true,
    myRank: 2,
    isTied: true,
    missingXp: null,
    xp: 2400,
  });
  assert.equal(podium.status, 'on_podium');
  assert.equal(podium.badgeText, '#2');
  assert.match(podium.detail, /2400 XP/);
  assert.match(podium.detail, /remis/);

  const outside = resolveXpOwnPlacement({
    isLoading: false,
    isGuest: false,
    isCloudMode: true,
    myRank: null,
    missingXp: 145,
    xp: 420,
  });
  assert.equal(outside.status, 'outside_top_board');
  assert.equal(outside.badgeText, `Poza top ${XP_BOARD_SIZE}`);
  assert.equal(outside.missingToBoard, 145);
  assert.match(outside.detail, /Brakuje 145 XP/);

  const guest = resolveXpOwnPlacement({
    isLoading: false,
    isGuest: true,
    isCloudMode: true,
    myRank: null,
    missingXp: null,
    xp: 0,
  });
  assert.equal(guest.status, 'guest');

  const loading = resolveXpOwnPlacement({
    isLoading: true,
    isGuest: false,
    isCloudMode: false,
    myRank: null,
    missingXp: null,
    xp: 0,
  });
  assert.equal(loading.status, 'loading');
});

test('resolveSurferOwnPlacement obsługuje podium, poza top 20, brak wyniku bez pauzy oraz tryb lokalny', () => {
  const onPodium = resolveSurferOwnPlacement({
    isLoading: false,
    isGuest: false,
    hasAccount: true,
    myRank: 1,
    myBestScore: 1250,
    myBestStreak: 14,
  });
  assert.equal(onPodium.status, 'on_podium');
  assert.equal(onPodium.badgeText, '#1');

  const outside = resolveSurferOwnPlacement({
    isLoading: false,
    isGuest: false,
    hasAccount: true,
    myRank: null,
    myBestScore: 400,
    cutoffScore: 520,
  });
  assert.equal(outside.status, 'outside_top_board');
  assert.equal(outside.badgeText, `Poza top ${SURFER_BOARD_SIZE}`);
  assert.equal(outside.missingToBoard, 121);
  assert.match(outside.detail, /Brakuje 121 pkt/);

  const unranked = resolveSurferOwnPlacement({
    isLoading: false,
    isGuest: false,
    hasAccount: true,
    myRank: null,
    myBestScore: null,
  });
  assert.equal(unranked.status, 'unranked');
  assert.equal(unranked.badgeText, 'Brak wyniku');
  assert.equal(unranked.badgeText.includes('\u2014'), false);

  const localOnly = resolveSurferOwnPlacement({
    isLoading: false,
    isGuest: false,
    hasAccount: false,
    myRank: null,
    myBestScore: null,
  });
  assert.equal(localOnly.status, 'local_unavailable');
});

test('maskowanie prywatności i formatowanie długich lub pustych nicków', () => {
  assert.equal(formatDisplayNickname('  '), 'Uczeń E8');
  assert.equal(formatDisplayNickname(null, 'Ty'), 'Ty');
  assert.equal(formatDisplayNickname('  ZosiaMatma  '), 'ZosiaMatma');

  assert.equal(isMaskedPlayerProfile('Uczeń E8', null, false), true);
  assert.equal(isMaskedPlayerProfile('Uczeń E8', null, true), false);
  assert.equal(isMaskedPlayerProfile('Kacper_E8', null, false), false);
  assert.equal(
    isMaskedPlayerProfile('Uczeń E8', { colorScheme: 'blue_wave' }, false),
    false
  );
});
