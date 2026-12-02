// src/components/games/engines/gameEnginesB.test.ts
// Testy jednostkowe czystej logiki silników PR-03 (plan §3.2, silniki 4–6):
// StepBuilder (kolejność kroków), InteractiveScaleAndAxis (równowaga szalek,
// tolerancja na osi i siatce XY) oraz QuickCalculationGrid (trafienia w siatce).
// Uruchamiane przez `bun test` (API node:test / node:assert).

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildStepPool,
  evaluateStepOrder,
  getStepPlacementSignature,
  movePlacedStep,
  parseSafeSvgMarkup,
  placeStepInFirstFreeSlot,
  shuffled,
  type StepTile,
} from './StepBuilderEngine';

import {
  applyBalanceOperation,
  balanceTilt,
  gridXToSvg,
  gridYToSvg,
  isBalanceOperationAllowed,
  isAxisHit,
  isGridHit,
  parseBalanceOperation,
  snapAxisMarker,
  type BalanceState,
} from './InteractiveScaleAndAxisEngine';

import {
  evaluateGridSelection,
  gridLayoutFor,
  recordComboMove,
  resolveExpectedTargetCount,
} from './QuickCalculationGridEngine';
import type { GameTileContent } from '../../../types/games';

// ---------------------------------------------------------------------------
// Pomocniki
// ---------------------------------------------------------------------------

function tile(id: string, value: string): StepTile {
  const content: GameTileContent = { kind: 'math', value };
  return { id, content };
}

function deterministicRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// StepBuilderEngine — logika układania kroków
// ---------------------------------------------------------------------------

test('shuffled: zwraca permutację bez mutacji wejścia i bez duplikatów', () => {
  const input = ['a', 'b', 'c', 'd', 'e'];
  const copy = [...input];
  const out = shuffled(input, deterministicRng(7));
  assert.deepEqual([...input], copy, 'wejście nie może być mutowane');
  assert.equal(out.length, input.length);
  assert.deepEqual([...out].sort(), [...input].sort());
});

test('buildStepPool: łączy kroki z dystraktorami i tasuje deterministycznie', () => {
  const steps = [tile('s1', '2'), tile('s2', '1'), tile('s3', '3')];
  const distractors = [tile('d1', 'x')];
  const a = buildStepPool(steps, distractors, deterministicRng(42));
  const b = buildStepPool(steps, distractors, deterministicRng(42));
  assert.equal(a.length, 4);
  assert.deepEqual(a, b, 'to samo ziarno = ten sam układ');
  assert.deepEqual(
    a.map((t) => t.id).sort(),
    ['d1', 's1', 's2', 's3']
  );
  // Inne ziarno powinno dać inny układ (praktycznie pewne dla 4 elementów).
  const c = buildStepPool(steps, distractors, deterministicRng(43));
  assert.notDeepEqual(a, c);
});

test('placeStepInFirstFreeSlot: wstawia na pierwszy wolny slot', () => {
  const s1 = tile('s1', '1');
  const s2 = tile('s2', '2');
  let placed: Array<StepTile | null> = [null, null, null];
  placed = placeStepInFirstFreeSlot(placed, s1);
  assert.equal(placed[0]?.id, 's1');
  placed = placeStepInFirstFreeSlot(placed, s2);
  assert.equal(placed[1]?.id, 's2');
});

test('placeStepInFirstFreeSlot: pełna plansza zwraca stan bez zmian', () => {
  const s1 = tile('s1', '1');
  const placed: Array<StepTile | null> = [s1, tile('s2', '2')];
  const out = placeStepInFirstFreeSlot(placed, tile('s3', '3'));
  assert.deepEqual(out, placed);
});

test('placeStepInFirstFreeSlot: nie duplikuje tego samego kafelka w dwóch slotach', () => {
  const s1 = tile('s1', '1');
  const placed: Array<StepTile | null> = [s1, null, null];
  const out = placeStepInFirstFreeSlot(placed, s1);
  assert.deepEqual(out, placed);
});

test('getStepPlacementSignature i parseSafeSvgMarkup: sygnatura układu i bezpieczne SVG', () => {
  const s1 = tile('s1', '1');
  const s2 = tile('s2', '2');
  assert.equal(getStepPlacementSignature([s1, null, s2]), 's1|_|s2');
  assert.notEqual(parseSafeSvgMarkup('<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>'), null);
  assert.equal(parseSafeSvgMarkup('<svg><script>alert(1)</script></svg>'), null);
  assert.equal(parseSafeSvgMarkup('<svg onload="alert(1)"></svg>'), null);
});

test('movePlacedStep: przesuwa w górę i w dół z ograniczeniem do granic', () => {
  const placed: Array<StepTile | null> = [
    tile('a', '1'),
    tile('b', '2'),
    tile('c', '3'),
  ];
  assert.deepEqual(
    movePlacedStep(placed, 1, -1).map((t) => t?.id),
    ['b', 'a', 'c']
  );
  assert.deepEqual(
    movePlacedStep(placed, 1, 1).map((t) => t?.id),
    ['a', 'c', 'b']
  );
  // Poza granicami — stan bez zmian.
  assert.deepEqual(movePlacedStep(placed, 0, -1), placed);
  assert.deepEqual(movePlacedStep(placed, 2, 1), placed);
  // Puste sloty nie blokują przesuwania.
  const withGap: Array<StepTile | null> = [tile('a', '1'), null, tile('c', '3')];
  assert.deepEqual(
    movePlacedStep(withGap, 2, -1).map((t) => (t ? t.id : null)),
    ['a', 'c', null]
  );
});

test('evaluateStepOrder: wskazuje dokładnie sloty na złych pozycjach', () => {
  const steps = [tile('s1', '1'), tile('s2', '2'), tile('s3', '3')];
  const ok = evaluateStepOrder([steps[0], steps[1], steps[2]], steps);
  assert.deepEqual(ok.slotCorrect, [true, true, true]);
  assert.equal(ok.allCorrect, true);

  const swapped = evaluateStepOrder([steps[1], steps[0], steps[2]], steps);
  assert.deepEqual(swapped.slotCorrect, [false, false, true]);
  assert.equal(swapped.allCorrect, false);
  assert.equal(swapped.misplacedCount, 2);

  const withGap = evaluateStepOrder([steps[0], null, steps[2]], steps);
  assert.deepEqual(withGap.slotCorrect, [true, false, true]);
  assert.equal(withGap.allCorrect, false);
});

// ---------------------------------------------------------------------------
// InteractiveScaleAndAxisEngine — równowaga szalek
// ---------------------------------------------------------------------------

test('parseBalanceOperation: czyta operacje stałe, x-owe, mnożenie i dzielenie', () => {
  assert.deepEqual(parseBalanceOperation('+5'), { kind: 'add', x: 0, c: 5 });
  assert.deepEqual(parseBalanceOperation('-3'), { kind: 'subtract', x: 0, c: 3 });
  assert.deepEqual(parseBalanceOperation('+x'), { kind: 'add', x: 1, c: 0 });
  assert.deepEqual(parseBalanceOperation('-2x'), { kind: 'subtract', x: 2, c: 0 });
  assert.deepEqual(parseBalanceOperation(':2'), { kind: 'divide', x: 0, c: 2 });
  assert.deepEqual(parseBalanceOperation('*3'), { kind: 'multiply', x: 0, c: 3 });
  assert.equal(parseBalanceOperation('napis'), null);
  assert.equal(parseBalanceOperation(':0'), null, 'dzielenie przez 0 jest zabronione');
  assert.equal(parseBalanceOperation('*0'), null, 'mnożenie przez 0 niszczy równanie');
});

test('applyBalanceOperation: operacja obustronna utrzymuje równowagę', () => {
  const start: BalanceState = {
    left: { x: 2, c: 3 },
    right: { x: 2, c: 3 },
  };
  assert.equal(balanceTilt(start), 0);

  const afterMinus3 = applyBalanceOperation(start, parseBalanceOperation('-3')!);
  assert.deepEqual(afterMinus3.left, { x: 2, c: 0 });
  assert.deepEqual(afterMinus3.right, { x: 2, c: 0 });
  assert.equal(balanceTilt(afterMinus3), 0, 'obustronne odejmowanie nie wychyla belki');

  const afterMinusX = applyBalanceOperation(afterMinus3, parseBalanceOperation('-x')!);
  assert.deepEqual(afterMinusX.left, { x: 1, c: 0 });
  assert.deepEqual(afterMinusX.right, { x: 1, c: 0 });

  const halved = applyBalanceOperation(
    { left: { x: 2, c: 4 }, right: { x: 2, c: 4 } },
    parseBalanceOperation(':2')!
  );
  assert.deepEqual(halved.left, { x: 1, c: 2 });
  assert.deepEqual(halved.right, { x: 1, c: 2 });
});

test('balanceTilt: 2x+3=7 przy x=2 jest w równowadze, a nie podstawia x=1', () => {
  const eq: BalanceState = { left: { x: 2, c: 3 }, right: { x: 0, c: 7 } };
  assert.equal(balanceTilt(eq), 0);
  assert.equal(balanceTilt(eq, 2), 0);

  const solved: BalanceState = { left: { x: 1, c: 0 }, right: { x: 0, c: 2 } };
  assert.equal(balanceTilt(solved), 0);
  assert.equal(balanceTilt(solved, 2), 0);

  const unbalanced: BalanceState = { left: { x: 2, c: 3 }, right: { x: 0, c: 5 } };
  assert.equal(balanceTilt(unbalanced, 2), 2);
});

test('isBalanceOperationAllowed: blokuje operacje psujące równanie', () => {
  const state: BalanceState = { left: { x: 2, c: 4 }, right: { x: 0, c: 6 } };
  const allowed = ['+1', '-1', '+x', '-x', ':2', '*2'];

  // `-x` bez x po obu stronach — nielegalne.
  assert.equal(
    isBalanceOperationAllowed(state, parseBalanceOperation('-x')!, allowed).allowed,
    false
  );
  // `:3` — 4 i 2 (x) nie dzielą się przez 3.
  assert.equal(
    isBalanceOperationAllowed(state, parseBalanceOperation(':3')!, allowed).allowed,
    false
  );
  // `:2` — wszystko dzieli się równo.
  assert.equal(
    isBalanceOperationAllowed(state, parseBalanceOperation(':2')!, allowed).allowed,
    true
  );
  // `*3` poza listą dozwolonych operacji.
  assert.equal(
    isBalanceOperationAllowed(state, parseBalanceOperation('*3')!, ['+1']).allowed,
    false
  );
  // Operacja spoza listy i bez listy: brak listy = dozwolone, jeśli wykonalne.
  assert.equal(
    isBalanceOperationAllowed(state, parseBalanceOperation('+5')!, undefined).allowed,
    true
  );
});

// ---------------------------------------------------------------------------
// InteractiveScaleAndAxisEngine — oś liczbowa i siatka XY
// ---------------------------------------------------------------------------

test('snapAxisMarker: przyciąga do kroku i trzyma się granic', () => {
  assert.equal(snapAxisMarker(3.24, 0.5, 0, 6), 3);
  assert.equal(snapAxisMarker(3.26, 0.5, 0, 6), 3.5);
  assert.equal(snapAxisMarker(-0.4, 1, 0, 6), 0, 'nie wychodzi poza min');
  assert.equal(snapAxisMarker(9, 1, 0, 6), 6, 'nie wychodzi poza max');
});

test('isAxisHit: tolerancja na osi działa w obie strony', () => {
  assert.equal(isAxisHit(3, 3, 0.001), true);
  assert.equal(isAxisHit(3.2, 3, 0.5), true);
  assert.equal(isAxisHit(3.6, 3, 0.5), false);
  assert.equal(isAxisHit(3, 3.5, 0.5), true);
});

test('isGridHit: odległość euklidesowa z tolerancją', () => {
  assert.equal(isGridHit({ x: 2, y: 3 }, { x: 2, y: 3 }, 0), true);
  assert.equal(isGridHit({ x: 3, y: 4 }, { x: 2, y: 3 }, 1.5), true);
  assert.equal(isGridHit({ x: 3, y: 4 }, { x: 2, y: 3 }, 1.4), false);
});

test('gridXToSvg / gridYToSvg: dodatnie x w prawo, dodatnie y w górę', () => {
  const bounds = { min: -6, max: 6 };
  assert.ok(gridXToSvg(3, bounds) > gridXToSvg(0, bounds));
  assert.ok(gridXToSvg(0, bounds) > gridXToSvg(-3, bounds));
  assert.ok(gridYToSvg(3, bounds) < gridYToSvg(0, bounds));
  assert.ok(gridYToSvg(0, bounds) < gridYToSvg(-3, bounds));
});

// ---------------------------------------------------------------------------
// QuickCalculationGridEngine — siatka wielokrotnego wyboru
// ---------------------------------------------------------------------------

test('gridLayoutFor: 9 kafli = 3×3, 12 kafli = 3×4, poza zakresem = 3 kolumny', () => {
  assert.deepEqual(gridLayoutFor(9), { cols: 3, rows: 3, preset: '3x3' });
  assert.deepEqual(gridLayoutFor(12), { cols: 3, rows: 4, preset: '3x4' });
  const other = gridLayoutFor(10);
  assert.equal(other.cols, 3);
  assert.equal(other.rows, 4);
});

test('evaluateGridSelection: dzieli zaznaczenia na trafienia, pomyłki i braki', () => {
  const tiles = [
    { id: 't1', isTarget: true },
    { id: 't2', isTarget: false },
    { id: 't3', isTarget: true },
    { id: 't4', isTarget: false },
  ] as Parameters<typeof evaluateGridSelection>[0];

  const none = evaluateGridSelection(tiles, new Set());
  assert.deepEqual(none.correctIds, []);
  assert.deepEqual(none.wrongIds, []);
  assert.deepEqual(none.missedIds, ['t1', 't3']);
  assert.equal(none.isComplete, false);

  const perfect = evaluateGridSelection(tiles, new Set(['t1', 't3']));
  assert.deepEqual(perfect.correctIds, ['t1', 't3']);
  assert.deepEqual(perfect.wrongIds, []);
  assert.deepEqual(perfect.missedIds, []);
  assert.equal(perfect.isComplete, true);

  const withWrong = evaluateGridSelection(tiles, new Set(['t1', 't2']));
  assert.deepEqual(withWrong.correctIds, ['t1']);
  assert.deepEqual(withWrong.wrongIds, ['t2']);
  assert.deepEqual(withWrong.missedIds, ['t3']);
  assert.equal(withWrong.isComplete, false);
});

test('recordComboMove i resolveExpectedTargetCount: bestCombo po pomyłce i częściowy targetCount', () => {
  let combo = { current: 0, best: 0 };
  combo = recordComboMove(combo, true);
  combo = recordComboMove(combo, true);
  combo = recordComboMove(combo, true);
  combo = recordComboMove(combo, false);
  combo = recordComboMove(combo, true);
  assert.deepEqual(combo, { current: 1, best: 3 });

  const tiles = [
    { id: 't1', isTarget: true },
    { id: 't2', isTarget: true },
    { id: 't3', isTarget: true },
    { id: 't4', isTarget: false },
  ] as Parameters<typeof evaluateGridSelection>[0];

  assert.equal(resolveExpectedTargetCount(tiles, 2), 2);
  assert.equal(resolveExpectedTargetCount(tiles, 10), 3);
  const partialTargetDone = evaluateGridSelection(tiles, new Set(['t1', 't2']), 2);
  assert.equal(partialTargetDone.isComplete, true);
});
