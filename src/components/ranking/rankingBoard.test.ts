import assert from 'node:assert/strict';
import test from 'node:test';
import { buildXpBoard, XP_BOARD_SIZE } from './rankingBoard';

const player = (xp: number, extra: { isMe?: boolean; name?: string } = {}) => ({ xp, streakDays: 0, ...extra });
const top = Array.from({ length: XP_BOARD_SIZE }, (_, i) => player(2000 - i * 10, { name: `p${i}` }));

test('uczeń w top 20 dostaje rzeczywiste miejsce, a jego stary wiersz z chmury jest podmieniany', () => {
  const cloud = [...top.slice(0, 5), player(100, { isMe: true })];
  const board = buildXpBoard(cloud, player(1985, { isMe: true }));
  assert.equal(board.myRank, 3);
  assert.equal(board.rows.filter((r) => r.isMe).length, 1);
  assert.equal(board.missingXp, null);
});

test('uczeń poza top 20 nie dostaje fałszywego numeru, tylko brakujące XP', () => {
  const board = buildXpBoard(top, player(500, { isMe: true }));
  assert.equal(board.rows.length, XP_BOARD_SIZE);
  assert.equal(board.myRank, null);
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
