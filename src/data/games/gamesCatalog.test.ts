// src/data/games/gamesCatalog.test.ts
// Testy katalogu 20 gier matematycznych E8 (PR-04): dokładnie 20 gier,
// unikalne ID, pokrycie działów math_ch01..math_ch07, poprawność konfiguracji
// każdego z 6 silników, osiągalność celu (brak „pustych rund”) i generator
// szybkiej rundy mieszanej.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MATH_GAMES_CATALOG,
  getQuickRoundMix,
  validateCatalog,
  type MathGameDefinition,
} from './index';
import { parseBalanceOperation, applyBalanceOperation } from '../../components/games/engines/InteractiveScaleAndAxisEngine';

// ---------------------------------------------------------------------------
// --- Podział katalogu na silniki
// ---------------------------------------------------------------------------

const EXPECTED_ENGINE_COUNTS: Record<string, number> = {
  lumi_math_surfer: 1,
  memory_match: 4,
  speed_swipe: 3,
  pair_connect: 4,
  step_builder: 3,
  scale_and_axis: 3,
  quick_calculation_grid: 3,
};

const ALL_CHAPTER_IDS = [
  'math_ch01',
  'math_ch02',
  'math_ch03',
  'math_ch04',
  'math_ch05',
  'math_ch06',
  'math_ch07',
];

function gamesOfEngine(
  catalog: ReadonlyArray<MathGameDefinition>,
  engineType: string
): MathGameDefinition[] {
  return catalog.filter((game) => game.engineType === engineType);
}

/** Liczy znaki `$` — parzysta liczba = poprawne otwarcie/zamknięcie KaTeX. */
function hasBalancedMathDelimiters(text: string): boolean {
  return (text.match(/\$/g)?.length ?? 0) % 2 === 0;
}

function assertValidTileContent(
  content: { kind: string; value: string; ariaLabel?: string },
  context: string
): void {
  assert.ok(
    ['math', 'text', 'svg'].includes(content.kind),
    `${context}: nieznany kind kafelka "${content.kind}"`
  );
  assert.ok(
    content.value.trim().length > 0,
    `${context}: pusta wartość kafelka`
  );
  if (content.kind === 'math') {
    assert.ok(
      hasBalancedMathDelimiters(content.value),
      `${context}: nieparzyste znaczniki $ w treści matematycznej`
    );
  }
  if (content.kind === 'svg') {
    assert.ok(
      content.value.includes('<svg'),
      `${context}: kafelek svg bez znacznika <svg>`
    );
  }
}

// ---------------------------------------------------------------------------
// --- Rejestr 20 gier
// ---------------------------------------------------------------------------

test('katalog zawiera dokładnie 21 gier z unikalnymi ID (w tym flagowy Surfer)', () => {
  assert.equal(MATH_GAMES_CATALOG.length, 21);
  const ids = new Set(MATH_GAMES_CATALOG.map((game) => game.id));
  assert.equal(ids.size, 21, 'ID gier muszą być unikalne');
  const surfer = MATH_GAMES_CATALOG.find((game) => game.id === 'game_lumi_math_surfer');
  assert.ok(surfer, 'Katalog musi zawierać game_lumi_math_surfer');
  assert.equal(surfer?.engineType, 'lumi_math_surfer');
  assert.equal(surfer?.featured, true);
});

test('walidacja spójności katalogu nie zgłasza błędów, ale wykrywa braki', () => {
  assert.deepEqual(validateCatalog(), []);
  const incompleteErrors = validateCatalog(MATH_GAMES_CATALOG.slice(0, -1));
  assert.ok(incompleteErrors.length > 0, 'Usunięcie gry powinno zwrócić błąd walidacji');
});

test('rozkład gier na 7 silników jest zgodny z planem (1+4/3/4/3/3/3)', () => {
  for (const [engineType, expectedCount] of Object.entries(EXPECTED_ENGINE_COUNTS)) {
    assert.equal(
      gamesOfEngine(MATH_GAMES_CATALOG, engineType).length,
      expectedCount,
      `Silnik ${engineType} powinien mieć ${expectedCount} gier`
    );
  }
});

test('każda gra ma nazwę, opis i dział(y) math_ch01..math_ch07', () => {
  for (const game of MATH_GAMES_CATALOG) {
    assert.ok(game.name.trim().length > 0, `${game.id}: pusta nazwa`);
    assert.ok(
      game.shortDescription.trim().length > 0,
      `${game.id}: pusty opis`
    );
    assert.ok(
      game.chapterIds.length >= 1,
      `${game.id}: brak działów`
    );
    for (const chapterId of game.chapterIds) {
      assert.ok(
        ALL_CHAPTER_IDS.includes(chapterId),
        `${game.id}: nieznany dział "${chapterId}"`
      );
    }
    assert.equal(new Set(game.chapterIds).size, game.chapterIds.length, `${game.id}: duplikaty działów`);
  }
});

test('katalog pokrywa wszystkie 7 działów E8', () => {
  const covered = new Set(MATH_GAMES_CATALOG.flatMap((game) => game.chapterIds));
  for (const chapterId of ALL_CHAPTER_IDS) {
    assert.ok(covered.has(chapterId), `Brak gier dla działu ${chapterId}`);
  }
});

// ---------------------------------------------------------------------------
// --- Konfiguracje silników
// ---------------------------------------------------------------------------

test('memory_match: 6 lub 8 par zgodnych z gridPreset, unikalne ID i poprawne kafelki', () => {
  for (const game of gamesOfEngine(MATH_GAMES_CATALOG, 'memory_match')) {
    const { pairs, gridPreset } = game.config as Extract<
      MathGameDefinition['config'],
      { gridPreset?: string }
    > & { pairs: unknown[] };
    const expectedPairs = gridPreset === '4x4' ? 8 : 6;
    assert.equal(pairs.length, expectedPairs, `${game.id}: zła liczba par dla ${gridPreset}`);
    const pairIds = new Set(pairs.map((pair: { id: string }) => pair.id));
    assert.equal(pairIds.size, pairs.length, `${game.id}: duplikaty ID par`);
    for (const pair of pairs as Array<{
      id: string;
      left: { kind: string; value: string };
      right: { kind: string; value: string };
    }>) {
      assertValidTileContent(pair.left, `${game.id}/${pair.id}/left`);
      assertValidTileContent(pair.right, `${game.id}/${pair.id}/right`);
    }
  }
});

test('speed_swipe: karty z poprawnym correctSide i podpowiedzią pułapki', () => {
  for (const game of gamesOfEngine(MATH_GAMES_CATALOG, 'speed_swipe')) {
    const { cards } = game.config as {
      cards: Array<{
        id: string;
        prompt: string;
        leftChoice: string;
        rightChoice: string;
        middleChoice?: string;
        correctSide: 'left' | 'right' | 'middle';
        trapNote: string;
      }>;
    };
    assert.ok(cards.length >= 5, `${game.id}: runda powinna mieć co najmniej 5 kart`);
    const cardIds = new Set(cards.map((card) => card.id));
    assert.equal(cardIds.size, cards.length, `${game.id}: duplikaty ID kart`);
    for (const card of cards) {
      assert.ok(card.prompt.trim().length > 0, `${game.id}/${card.id}: pusty prompt`);
      assert.ok(hasBalancedMathDelimiters(card.prompt), `${game.id}/${card.id}: nieparzyste $ w prompcie`);
      assert.ok(card.trapNote.trim().length > 0, `${game.id}/${card.id}: brak trapNote`);
      assert.ok(card.leftChoice.length > 0 && card.rightChoice.length > 0, `${game.id}/${card.id}: puste przyciski wyboru`);
      if (card.correctSide === 'middle') {
        assert.ok(card.middleChoice, `${game.id}/${card.id}: correctSide=middle bez middleChoice`);
      }
    }
  }
});

test('pair_connect: 4–5 par z wyjaśnieniami i poprawnymi kafelkami', () => {
  for (const game of gamesOfEngine(MATH_GAMES_CATALOG, 'pair_connect')) {
    const { pairs, checkMode } = game.config as {
      pairs: Array<{
        id: string;
        left: { kind: string; value: string };
        right: { kind: string; value: string };
        explanation: string;
      }>;
      checkMode: string;
    };
    assert.ok(['instant', 'batch'].includes(checkMode), `${game.id}: zły checkMode`);
    assert.ok(pairs.length >= 4 && pairs.length <= 5, `${game.id}: oczekiwano 4–5 par`);
    const pairIds = new Set(pairs.map((pair) => pair.id));
    assert.equal(pairIds.size, pairs.length, `${game.id}: duplikaty ID par`);
    for (const pair of pairs) {
      assertValidTileContent(pair.left, `${game.id}/${pair.id}/left`);
      assertValidTileContent(pair.right, `${game.id}/${pair.id}/right`);
      assert.ok(
        pair.explanation.trim().length > 0,
        `${game.id}/${pair.id}: brak wyjaśnienia`
      );
    }
  }
});

test('step_builder: co najmniej 3 kroki, unikalne ID, dystraktory nie kolidują', () => {
  for (const game of gamesOfEngine(MATH_GAMES_CATALOG, 'step_builder')) {
    const { prompt, steps, distractorSteps } = game.config as {
      prompt: string;
      steps: Array<{ id: string; content: { kind: string; value: string } }>;
      distractorSteps?: Array<{ id: string; content: { kind: string; value: string } }>;
    };
    assert.ok(prompt.trim().length > 0, `${game.id}: pusty prompt`);
    assert.ok(steps.length >= 3, `${game.id}: za mało kroków`);
    const stepIds = new Set(steps.map((step) => step.id));
    assert.equal(stepIds.size, steps.length, `${game.id}: duplikaty ID kroków`);
    for (const step of steps) {
      assertValidTileContent(step.content, `${game.id}/${step.id}/content`);
    }
    for (const distractor of distractorSteps ?? []) {
      assert.ok(
        !stepIds.has(distractor.id),
        `${game.id}: dystraktor ${distractor.id} koliduje z krokami`
      );
      assertValidTileContent(distractor.content, `${game.id}/${distractor.id}/content`);
    }
  }
});

test('scale_and_axis: tryb waga/oś/XY z osiągalnym celem (brak pustej rundy)', () => {
  for (const game of gamesOfEngine(MATH_GAMES_CATALOG, 'scale_and_axis')) {
    const config = game.config as {
      mode: 'balance' | 'number_line' | 'xy_grid';
      initialState: Record<string, unknown>;
      allowedOperations?: string[];
      bounds?: { min: number; max: number };
      targetCheck: (state: Record<string, unknown>) => boolean;
      explanation: string;
    };
    assert.ok(['balance', 'number_line', 'xy_grid'].includes(config.mode), `${game.id}: zły tryb`);
    assert.equal(typeof config.targetCheck, 'function', `${game.id}: targetCheck musi być funkcją`);
    assert.ok(config.explanation.trim().length > 0, `${game.id}: brak wyjaśnienia`);
    assert.equal(
      config.targetCheck(config.initialState),
      false,
      `${game.id}: stan początkowy nie może spełniać celu od razu`
    );

    if (config.mode === 'balance') {
      const ops = (config.allowedOperations ?? [])
        .map((op) => parseBalanceOperation(op))
        .filter((op): op is NonNullable<ReturnType<typeof parseBalanceOperation>> => op !== null);
      assert.ok(ops.length >= 2, `${game.id}: waga wymaga co najmniej 2 poprawnych operacji`);
      // Przeszukaj sekwencje długości do 4 operacji — cel musi być osiągalny.
      let reachable = false;
      let frontier: Array<Record<string, unknown>> = [config.initialState];
      for (let depth = 0; depth < 4 && !reachable; depth += 1) {
        const next: Array<Record<string, unknown>> = [];
        for (const state of frontier) {
          for (const op of ops) {
            const balanceState = state as unknown as Parameters<typeof applyBalanceOperation>[0];
            const nextBalance = applyBalanceOperation(balanceState, op);
            const asRecord = nextBalance as unknown as Record<string, unknown>;
            if (config.targetCheck(asRecord)) reachable = true;
            next.push(asRecord);
          }
        }
        frontier = next;
      }
      assert.ok(reachable, `${game.id}: cel wagi nieosiągalny dozwolonymi operacjami`);
    }

    if (config.mode === 'number_line') {
      const bounds = config.bounds ?? { min: -6, max: 6 };
      const step = typeof config.initialState.step === 'number' ? config.initialState.step : 0.5;
      assert.ok(step > 0, `${game.id}: krok osi musi być dodatni`);
      let hits = 0;
      for (let value = bounds.min; value <= bounds.max + 1e-9; value += step) {
        if (config.targetCheck({ marker: Number(value.toFixed(6)) })) hits += 1;
      }
      assert.equal(hits, 1, `${game.id}: oś liczbowa powinna mieć dokładnie 1 trafiony punkt`);
    }

    if (config.mode === 'xy_grid') {
      const bounds = config.bounds ?? { min: -6, max: 6 };
      let hits = 0;
      for (let x = bounds.min; x <= bounds.max; x += 1) {
        for (let y = bounds.min; y <= bounds.max; y += 1) {
          if (config.targetCheck({ x, y })) hits += 1;
        }
      }
      assert.equal(hits, 1, `${game.id}: siatka XY powinna mieć dokładnie 1 trafiony punkt kratowy`);
    }
  }
});

test('quick_calculation_grid: 9 lub 12 kafelków, targetCount = liczba celów', () => {
  for (const game of gamesOfEngine(MATH_GAMES_CATALOG, 'quick_calculation_grid')) {
    const { instruction, targetCount, tiles, instantFeedback } = game.config as {
      instruction: string;
      targetCount: number;
      tiles: Array<{ id: string; content: { kind: string; value: string }; isTarget: boolean; note?: string }>;
      instantFeedback: boolean;
    };
    assert.equal(typeof instantFeedback, 'boolean', `${game.id}: instantFeedback musi być boolean`);
    assert.ok(instruction.trim().length > 0, `${game.id}: pusta instrukcja`);
    assert.ok([9, 12].includes(tiles.length), `${game.id}: plansza 3×3 lub 3×4`);
    const tileIds = new Set(tiles.map((tile) => tile.id));
    assert.equal(tileIds.size, tiles.length, `${game.id}: duplikaty ID kafelków`);
    const targetTiles = tiles.filter((tile) => tile.isTarget);
    assert.equal(
      targetCount,
      targetTiles.length,
      `${game.id}: targetCount niezgodny z liczbą kafelków isTarget`
    );
    assert.ok(targetTiles.length >= 3, `${game.id}: za mało celów na planszy`);
    assert.ok(
      tiles.length - targetTiles.length >= 3,
      `${game.id}: za mało dystraktorów na planszy`
    );
    for (const tile of tiles) {
      assertValidTileContent(tile.content, `${game.id}/${tile.id}/content`);
    }
  }
});

// ---------------------------------------------------------------------------
// --- Szybka runda (miks 3 losowych mini-gier)
// ---------------------------------------------------------------------------

test('getQuickRoundMix zwraca 3 unikalne gry ze skatalogu', () => {
  let seed = 1;
  const rng = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 20; i += 1) {
    const mix = getQuickRoundMix(3, rng);
    assert.equal(mix.length, 3);
    const ids = new Set(mix.map((game) => game.id));
    assert.equal(ids.size, 3, 'Miks nie może powtarzać tej samej gry');
    assert.equal(
      ids.has('game_lumi_math_surfer'),
      false,
      'Szybka runda wybiera wyłącznie krótkie mini-gry'
    );
  }
});

test('getQuickRoundMix bez argumentów domyślnie dobiera 3 gry', () => {
  const mix = getQuickRoundMix();
  assert.equal(mix.length, 3);
});

test('getQuickRoundMix z chapterId priorytetyzuje wybrany dział i dopełnia do 3 unikalnych gier', () => {
  const mixCh01 = getQuickRoundMix(3, Math.random, 'math_ch01');
  assert.equal(mixCh01.length, 3);
  assert.ok(mixCh01.every((g) => g.chapterIds.includes('math_ch01')));

  const mixCh06 = getQuickRoundMix(3, Math.random, 'math_ch06');
  assert.equal(mixCh06.length, 3);
  assert.equal(new Set(mixCh06.map((g) => g.id)).size, 3);
  assert.ok(mixCh06.some((g) => g.chapterIds.includes('math_ch06')));
});
