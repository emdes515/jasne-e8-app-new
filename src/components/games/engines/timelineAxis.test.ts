import test from 'node:test';
import assert from 'node:assert/strict';
import { placeTileAt, removeTileFromAxis } from './TimelineAxisEngine';

const tile = (id: string) => ({ id, content: { kind: 'text' as const, value: id } });
const [a, b, c] = [tile('a'), tile('b'), tile('c')];

test('placeTileAt: z puli do pustego i zajętego węzła', () => {
  assert.deepEqual(placeTileAt([null, null, null], a, 1).map((s) => s?.id ?? null), [null, 'a', null]);
  assert.deepEqual(placeTileAt([null, b, null], a, 1).map((s) => s?.id ?? null), [null, 'a', null]);
});

test('placeTileAt: przeniesienie między węzłami zamienia miejscami', () => {
  assert.deepEqual(placeTileAt([a, b, null], a, 1).map((s) => s?.id ?? null), ['b', 'a', null]);
  assert.deepEqual(placeTileAt([a, null, c], a, 1).map((s) => s?.id ?? null), [null, 'a', 'c']);
  assert.equal(placeTileAt([a, b, c], a, 9).length, 3);
});

test('removeTileFromAxis czyści węzeł', () => {
  assert.deepEqual(removeTileFromAxis([a, b], 0).map((s) => s?.id ?? null), [null, 'b']);
});
