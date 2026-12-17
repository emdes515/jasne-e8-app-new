// src/components/games/engines/gameEnginesA.test.ts
// Testy logiki silników PR-02: parowanie memory, punktacja rundy, tasowanie
// bez mutacji, decyzje SpeedSwipe i połączenia PairConnect (czyste funkcje).

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GAME_COINS_PER_CORRECT_MOVE,
  GAME_XP_PER_CORRECT_MOVE,
  computeRoundResult,
  createRoundStatsTracker,
  mulberry32,
  parseSafeGameSvg,
  shuffled,
} from './GameEngineHost';
import {
  MEMORY_GRID_PRESETS,
  MemoryCard,
  buildMemoryDeck,
  resolveMemoryFlip,
} from './MemoryMatchEngine';
import {
  SwipeSide,
  ensureMathDelimiters,
  evaluateSwipeChoice,
  getSwipeChoices,
  swipeGestureToSide,
} from './SpeedSwipeEngine';
import {
  PairConnection,
  checkPairConnections,
  evaluateBatchCheck,
  evaluatePairSelection,
  usedTileIds,
} from './PairConnectEngine';
import { GAME_MEMORY_E8 } from '../../../data/games/memoryGames';
import { createSurferSimulation, stepSurferSimulation, type SurferSimEvent } from '../../../lib/surfer/engine';
import { LUMI_MATH_SURFER_GAME } from '../../../data/games/surferGame';

// ---------------------------------------------------------------------------
// --- Fixtures
// ---------------------------------------------------------------------------

const MEMORY_PAIRS = [
  { id: 'p1', left: { kind: 'text' as const, value: '3/4' }, right: { kind: 'text' as const, value: '75%' } },
  { id: 'p2', left: { kind: 'text' as const, value: '1/8' }, right: { kind: 'text' as const, value: '0,125' } },
  { id: 'p3', left: { kind: 'text' as const, value: '1/5' }, right: { kind: 'text' as const, value: '20%' } },
  { id: 'p4', left: { kind: 'text' as const, value: '1/2' }, right: { kind: 'text' as const, value: '50%' } },
  { id: 'p5', left: { kind: 'text' as const, value: '1/10' }, right: { kind: 'text' as const, value: '10%' } },
  { id: 'p6', left: { kind: 'text' as const, value: '1/4' }, right: { kind: 'text' as const, value: '25%' } },
  { id: 'p7', left: { kind: 'text' as const, value: '2/5' }, right: { kind: 'text' as const, value: '40%' } },
  { id: 'p8', left: { kind: 'text' as const, value: '3/5' }, right: { kind: 'text' as const, value: '60%' } },
];

const SWIPE_CARD = {
  id: 'c1',
  prompt: 'Czy to prawda?',
  formula: '\\sqrt{9+16}=7',
  leftChoice: 'Prawda',
  rightChoice: 'Fałsz',
  correctSide: 'right' as const,
  trapNote: 'Pierwiastek nie rozdziela się na sumę: wynik to 5.',
};

const PAIRS = [
  { id: 'a', left: { kind: 'text' as const, value: 'Romb' }, right: { kind: 'text' as const, value: 'Przekątne prostopadłe' }, explanation: 'Romb ma prostopadłe przekątne.' },
  { id: 'b', left: { kind: 'text' as const, value: 'Trapez' }, right: { kind: 'text' as const, value: 'Jedna para boków równoległych' }, explanation: 'Trapez ma dokładnie jedną parę boków równoległych.' },
  { id: 'c', left: { kind: 'text' as const, value: 'Kwadrat' }, right: { kind: 'text' as const, value: 'Wszystkie boki równe' }, explanation: 'Kwadrat ma wszystkie boki równe.' },
  { id: 'd', left: { kind: 'text' as const, value: 'Deltoid' }, right: { kind: 'text' as const, value: 'Dwie pary sąsiednich boków równych' }, explanation: 'Deltoid ma dwie pary sąsiednich boków równych.' },
];

// ---------------------------------------------------------------------------
// --- Tasowanie i RNG
// ---------------------------------------------------------------------------

test('shuffled: nie mutuje wejścia i zachowuje elementy', () => {
  const input = [1, 2, 3, 4, 5];
  const snapshot = [...input];
  const output = shuffled(input, mulberry32(42));
  assert.deepEqual([...input], snapshot, 'wejście nie może zostać zmutowane');
  assert.equal(output.length, input.length);
  assert.deepEqual([...output].sort((a, b) => a - b), snapshot);
});

test('mulberry32: deterministyczny dla tego samego seeda', () => {
  const a = mulberry32(7);
  const b = mulberry32(7);
  const seqA = [a(), a(), a()];
  const seqB = [b(), b(), b()];
  assert.deepEqual(seqA, seqB);
});

// ---------------------------------------------------------------------------
// --- Memory Match
// ---------------------------------------------------------------------------

test('buildMemoryDeck: dokładnie 2 karty na parę, bez duplikatów, liczba zgodna z presetem', () => {
  for (const preset of ['3x4', '4x4'] as const) {
    const expectedPairs = MEMORY_GRID_PRESETS[preset].pairs;
    const deck = buildMemoryDeck(MEMORY_PAIRS, preset, mulberry32(1));
    assert.equal(deck.length, expectedPairs * 2);

    const keys = new Set(deck.map((c) => c.key));
    assert.equal(keys.size, deck.length, 'klucze kart muszą być unikalne');

    const countByPair = new Map<string, number>();
    for (const card of deck) {
      countByPair.set(card.pairId, (countByPair.get(card.pairId) ?? 0) + 1);
    }
    assert.equal(countByPair.size, expectedPairs);
    for (const count of countByPair.values()) {
      assert.equal(count, 2, 'każda para ma dokładnie 2 karty');
    }

    const sides = deck.filter((c) => c.pairId === deck[0].pairId).map((c) => c.side);
    assert.deepEqual([...sides].sort(), ['left', 'right']);
  }
});

test('buildMemoryDeck: tasowanie z różnymi seedami daje różne talie (ale poprawne)', () => {
  const decksAsKeys = new Set<string>();
  for (let seed = 0; seed < 10; seed += 1) {
    const deck = buildMemoryDeck(MEMORY_PAIRS, '3x4', mulberry32(seed));
    decksAsKeys.add(deck.map((c) => c.key).join('|'));
    assert.equal(deck.length, 12);
  }
  assert.ok(decksAsKeys.size > 1, 'różne seedy powinny mieszać kolejność');
});

test('buildMemoryDeck: nie mutuje listy par', () => {
  const input = [...MEMORY_PAIRS];
  buildMemoryDeck(MEMORY_PAIRS, '4x4', mulberry32(9));
  assert.equal(MEMORY_PAIRS.length, input.length);
});

test('flagowe Memory: dwanaście kart, sześć par i wskazówka dla każdej pary', () => {
  const { pairs, gridPreset } = GAME_MEMORY_E8.config;
  const deck = buildMemoryDeck(pairs, gridPreset, mulberry32(1));
  assert.equal(deck.length, 12);
  assert.equal(new Set(deck.map((card) => card.pairId)).size, 6);
  assert.ok(pairs.every((pair) => pair.hint?.trim()));
});

test('resolveMemoryFlip: match, mismatch i oczekiwanie', () => {
  const deck = buildMemoryDeck(MEMORY_PAIRS, '3x4', mulberry32(3));
  const first = deck[0];
  const partner = deck.find((c) => c.pairId === first.pairId && c.key !== first.key) as MemoryCard;
  const other = deck.find((c) => c.pairId !== first.pairId) as MemoryCard;

  assert.equal(resolveMemoryFlip(first, null), 'pending');
  assert.equal(resolveMemoryFlip(null, first), 'pending');
  assert.equal(resolveMemoryFlip(first, partner), 'match');
  assert.equal(resolveMemoryFlip(first, other), 'mismatch');
  assert.equal(resolveMemoryFlip(first, first), 'mismatch', 'ta sama karta nie jest dopasowaniem');
});

// ---------------------------------------------------------------------------
// --- Punktacja rundy
// ---------------------------------------------------------------------------

test('computeRoundResult: scorePercent, XP z mnożnikiem combo i monety', () => {
  const base = {
    gameId: GAME_MEMORY_E8.id,
    engineType: 'memory_match' as const,
    chapterId: 'math_ch01',
    correctMoves: 6,
    wrongMoves: 2,
    bestCombo: 4,
    startedAt: 1000,
    completedAt: 61_000,
  };
  const result = computeRoundResult(base);
  assert.equal(result.scorePercent, 75);
  assert.equal(result.durationMs, 60_000);
  // bestCombo = 4 → mnożnik 1.5 (getComboMultiplier)
  assert.equal(result.xpEarned, Math.round(6 * GAME_XP_PER_CORRECT_MOVE * 1.5));
  assert.equal(result.coinsEarned, 6 * GAME_COINS_PER_CORRECT_MOVE);

  const perfect = computeRoundResult({ ...base, correctMoves: 8, wrongMoves: 0, bestCombo: 8, completedAt: 31_000 });
  assert.equal(perfect.scorePercent, 100);
  assert.equal(perfect.xpEarned, Math.round(8 * GAME_XP_PER_CORRECT_MOVE * 3.0));
  assert.equal(perfect.durationMs, 30_000);
});

test('computeRoundResult: nieodpowiedziane zadania liczą się jako błędne', () => {
  const base = { gameId: 'g', engineType: 'speed_swipe' as const, bestCombo: 1, startedAt: 0, completedAt: 60_000 };
  assert.equal(computeRoundResult({ ...base, correctMoves: 0, wrongMoves: 0, totalQuestions: 10 }).scorePercent, 0);
  assert.equal(computeRoundResult({ ...base, correctMoves: 1, wrongMoves: 0, totalQuestions: 10 }).scorePercent, 10);
  assert.equal(computeRoundResult({ ...base, correctMoves: 8, wrongMoves: 2, totalQuestions: 10 }).scorePercent, 80);
});

test('computeRoundResult: zero ruchów daje 0% bez XP oraz nieujemny czas', () => {
  const result = computeRoundResult({
    gameId: 'g',
    engineType: 'speed_swipe',
    correctMoves: 0,
    wrongMoves: 0,
    bestCombo: 0,
    startedAt: 500,
    completedAt: 400,
  });
  assert.equal(result.scorePercent, 0);
  assert.equal(result.xpEarned, 0);
  assert.equal(result.coinsEarned, 0);
  assert.equal(result.durationMs, 0);
});

test('computeRoundResult: sam błędy daje 0%', () => {
  const result = computeRoundResult({
    gameId: 'g',
    engineType: 'pair_connect',
    correctMoves: 0,
    wrongMoves: 3,
    bestCombo: 0,
    startedAt: 0,
    completedAt: 1000,
  });
  assert.equal(result.scorePercent, 0);
  assert.equal(result.wrongMoves, 3);
});

// ---------------------------------------------------------------------------
// --- Speed Swipe
// ---------------------------------------------------------------------------

test('evaluateSwipeChoice: rozpoznaje poprawną stronę', () => {
  assert.equal(evaluateSwipeChoice(SWIPE_CARD, 'right'), true);
  assert.equal(evaluateSwipeChoice(SWIPE_CARD, 'left'), false);
  assert.equal(evaluateSwipeChoice(SWIPE_CARD, 'middle'), false);
});

test('getSwipeChoices: 2 przyciski bez opcji środkowej, 3 z opcją', () => {
  const two = getSwipeChoices(SWIPE_CARD);
  assert.deepEqual(two.map((c) => c.side), ['left', 'right']);

  const three = getSwipeChoices({
    ...SWIPE_CARD,
    middleChoice: '=',
    correctSide: 'middle',
  });
  assert.deepEqual(three.map((c) => c.side), ['left', 'middle', 'right']);
});

test('swipeGestureToSide: próg 72px i rozstrzyganie osi', () => {
  assert.equal(swipeGestureToSide(-80, 0), 'left');
  assert.equal(swipeGestureToSide(90, -10), 'right');
  assert.equal(swipeGestureToSide(0, -100), 'middle');
  assert.equal(swipeGestureToSide(-71, 0, 72), null, 'poniżej progu brak decyzji');
  assert.equal(swipeGestureToSide(-80, 120), null, 'przewaga pionowa nie jest swipem w bok');
  assert.equal(swipeGestureToSide(10, 10), null);
  assert.equal(swipeGestureToSide(-72, 0), 'left');
  assert.equal(swipeGestureToSide(72, 0), 'right');
  assert.equal(swipeGestureToSide(0, -72), 'middle');
  assert.equal(swipeGestureToSide(72, -72), null);
});

test('Surfer: pętla może używać jednego bufora zdarzeń bez zmiany symulacji', () => {
  const config = LUMI_MATH_SURFER_GAME.config;
  const simulation = createSurferSimulation(42, config);
  const reference = createSurferSimulation(42, config);
  const buffer: SurferSimEvent[] = [];
  while (!reference.finished) {
    const expected = stepSurferSimulation(reference);
    assert.equal(stepSurferSimulation(simulation, buffer), buffer);
    assert.deepEqual(buffer, expected);
  }
  assert.deepEqual(simulation, reference);
  buffer.push({ type: 'finished' });
  assert.deepEqual(stepSurferSimulation(simulation, buffer), []);
});

// ---------------------------------------------------------------------------
// --- Pair Connect
// ---------------------------------------------------------------------------

test('evaluatePairSelection: poprawna i błędna para', () => {
  assert.equal(evaluatePairSelection(PAIRS, 'a', 'a'), true);
  assert.equal(evaluatePairSelection(PAIRS, 'a', 'b'), false);
  assert.equal(evaluatePairSelection(PAIRS, 'x', 'a'), false);
});

test('checkPairConnections: rozdziela partię na poprawne i błędne', () => {
  const batch: PairConnection[] = [
    { leftId: 'a', rightId: 'a' },
    { leftId: 'b', rightId: 'c' },
    { leftId: 'd', rightId: 'd' },
  ];
  const { correct, wrong } = checkPairConnections(PAIRS, batch);
  assert.deepEqual(correct, [
    { leftId: 'a', rightId: 'a' },
    { leftId: 'd', rightId: 'd' },
  ]);
  assert.deepEqual(wrong, [{ leftId: 'b', rightId: 'c' }]);
});

test('usedTileIds: zbiera wykorzystane kafelki obu kolumn rozdzielnie', () => {
  const { leftIds, rightIds } = usedTileIds([
    { leftId: 'a', rightId: 'b' },
    { leftId: 'c', rightId: 'd' },
  ]);
  assert.deepEqual([...leftIds].sort(), ['a', 'c']);
  assert.deepEqual([...rightIds].sort(), ['b', 'd']);
  assert.equal(rightIds.has('a'), false, 'połączenie lewego a nie blokuje prawego a');
  assert.equal(leftIds.has('b'), false, 'połączenie prawego b nie blokuje lewego b');
});

test('evaluateBatchCheck: punktuje każdą parę dokładnie raz i kończy po dopasowaniu wszystkich', () => {
  const scored = new Set<string>();
  const firstBatch: PairConnection[] = [
    { leftId: 'a', rightId: 'a' },
    { leftId: 'b', rightId: 'c' },
    { leftId: 'c', rightId: 'b' },
    { leftId: 'd', rightId: 'd' },
  ];
  const step1 = evaluateBatchCheck(PAIRS, firstBatch, scored);
  assert.deepEqual(step1.newlyScoredIds, ['a', 'd']);
  assert.equal(step1.wrong.length, 2);
  assert.equal(step1.isComplete, false);
  for (const id of step1.newlyScoredIds) scored.add(id);

  // Druga próba z poprawionymi brakującymi parami: a i d nie mogą być policzone drugi raz.
  const secondBatch: PairConnection[] = [
    ...step1.correct,
    { leftId: 'b', rightId: 'b' },
    { leftId: 'c', rightId: 'c' },
  ];
  const step2 = evaluateBatchCheck(PAIRS, secondBatch, scored);
  assert.deepEqual(step2.newlyScoredIds, ['b', 'c']);
  assert.equal(step2.wrong.length, 0);
  assert.equal(step2.isComplete, true);
});

// ---------------------------------------------------------------------------
// --- Synchroniczne sumowanie statystyk rundy (GameEngineHost)
// ---------------------------------------------------------------------------

test('createRoundStatsTracker: synchronicznie uwzględnia ostatni ruch przed zakończeniem rundy', () => {
  const tracker = createRoundStatsTracker();
  tracker.recordCorrect();
  tracker.recordWrong();
  tracker.recordCorrect();
  const snap = tracker.recordCorrect();

  assert.equal(snap.correctMoves, 3);
  assert.equal(snap.wrongMoves, 1);
  assert.equal(snap.combo, 2);
  assert.equal(snap.bestCombo, 2);

  const result = computeRoundResult({
    gameId: 'g_sync',
    engineType: 'memory_match',
    correctMoves: tracker.snapshot().correctMoves,
    wrongMoves: tracker.snapshot().wrongMoves,
    bestCombo: tracker.snapshot().bestCombo,
    startedAt: 0,
    completedAt: 10_000,
  });
  assert.equal(result.scorePercent, 75);
  assert.equal(result.correctMoves, 3);
});

// ---------------------------------------------------------------------------
// --- Speed Swipe: formatowanie formuł LaTeX
// ---------------------------------------------------------------------------

test('ensureMathDelimiters: owija formuły bez $ i zostawia zwykły tekst', () => {
  assert.equal(ensureMathDelimiters('\\sqrt{9+16}=7', true), '$\\sqrt{9+16}=7$');
  assert.equal(ensureMathDelimiters('$x^2$', true), '$x^2$');
  assert.equal(ensureMathDelimiters('Prawda'), 'Prawda');
  assert.equal(ensureMathDelimiters('\\frac{1}{2}'), '$\\frac{1}{2}$');
});

// ---------------------------------------------------------------------------
// --- Walidator białej listy mini-SVG
// ---------------------------------------------------------------------------

test('parseSafeGameSvg: akceptuje dozwolone prymitywy SVG i odrzuca XSS/spoza białej listy', () => {
  const valid = parseSafeGameSvg(
    '<svg viewBox="0 0 100 40" width="100" height="40"><g stroke="var(--success)" stroke-width="2"><line x1="0" y1="20" x2="100" y2="20"/><circle cx="50" cy="20" r="4" fill="currentColor"/><text x="50" y="12" text-anchor="middle">1/2</text></g></svg>'
  );
  assert.ok(valid !== null);
  assert.equal(valid.tag, 'svg');
  assert.equal(valid.attrs.viewBox, '0 0 100 40');
  assert.equal(valid.children.length, 1);

  assert.equal(
    parseSafeGameSvg('<svg onload="alert(1)"><rect width="10" height="10"/></svg>'),
    null,
    'atrybut on* musi zostać odrzucony'
  );
  assert.equal(
    parseSafeGameSvg('<svg><script>alert(2)</script><rect width="10" height="10"/></svg>'),
    null,
    'tag script musi zostać odrzucony'
  );
  assert.equal(
    parseSafeGameSvg('<svg><foreignObject><div>xss</div></foreignObject></svg>'),
    null,
    'foreignObject musi zostać odrzucony'
  );
  assert.equal(
    parseSafeGameSvg('<svg><rect style="fill:red" width="10" height="10"/></svg>'),
    null,
    'atrybut style musi zostać odrzucony'
  );
  assert.equal(
    parseSafeGameSvg('<svg><path href="javascript:alert(3)" d="M0 0"/></svg>'),
    null,
    'atrybut href musi zostać odrzucony'
  );
  assert.equal(
    parseSafeGameSvg('<a href="javascript:alert(3)"><rect/></a>'),
    null,
    'korzeń inny niż svg musi zostać odrzucony'
  );
  assert.equal(
    parseSafeGameSvg('<svg><path fill="url(#evil)" d="M0 0"/></svg>'),
    null,
    'wartość url(...) w atrybucie musi zostać odrzucona'
  );
});

// TypSwipeSide i TypSide importowane, aby kontrakt typów był sprawdzany w testach.
const _sideTypeCheck: SwipeSide = 'left';
void _sideTypeCheck;
