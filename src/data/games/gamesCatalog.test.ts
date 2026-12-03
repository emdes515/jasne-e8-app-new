// src/data/games/gamesCatalog.test.ts
// Testy katalogu 3 flagowych gier matematycznych E8 (PR-14A):
// - dokładnie 3 gry flagowe (game_lumi_math_surfer, game_memory_e8, game_blitz_e8),
// - pełne pokrycie wszystkich 7 działów math_ch01..math_ch07 dla każdej gry,
// - min. 6–8 par Memory i min. 8–10 kart Błyskawicy na każdy z 7 działów,
// - poprawne budowanie konfiguracji dla Miksu E8 (null) oraz każdego działu,
// - zbalansowane znaczniki KaTeX `$` i bezpieczne mini-SVG zgodne z parseSafeGameSvg,
// - resolveGameByIdOrLegacy i pickFlagshipGameForChapter.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MATH_GAMES_CATALOG,
  getGameById,
  getGameConfigForChapter,
  pickFlagshipGameForChapter,
  resolveGameByIdOrLegacy,
  validateCatalog,
} from './index';
import {
  GAME_MEMORY_E8,
  MEMORY_PAIRS_BY_CHAPTER,
  buildMemoryConfigForChapter,
} from './memoryGames';
import {
  BLITZ_CARDS_BY_CHAPTER,
  GAME_BLITZ_E8,
  buildBlitzConfigForChapter,
} from './blitzGames';
import { parseSafeGameSvg } from '../../components/games/engines/GameEngineHost';
import { ALL_MATH_CHAPTER_IDS } from '../../types/games';

const EXPECTED_FLAGSHIP_IDS = [
  'game_lumi_math_surfer',
  'game_memory_e8',
  'game_blitz_e8',
] as const;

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
  assert.ok(content.value.trim().length > 0, `${context}: pusta wartość kafelka`);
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
    assert.notEqual(
      parseSafeGameSvg(content.value),
      null,
      `${context}: mini-SVG musi przejść biała listę parseSafeGameSvg`
    );
  }
}

function makeRng(seedStart = 1) {
  let seed = seedStart;
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

test('katalog zawiera dokładnie 3 flagowe gry z unikalnymi ID i pokryciem 7 działów', () => {
  assert.equal(MATH_GAMES_CATALOG.length, 3);
  assert.deepEqual(
    MATH_GAMES_CATALOG.map((g) => g.id),
    [...EXPECTED_FLAGSHIP_IDS]
  );

  const surfer = MATH_GAMES_CATALOG[0];
  assert.equal(surfer.engineType, 'lumi_math_surfer');
  assert.equal(surfer.featured, true);

  for (const game of MATH_GAMES_CATALOG) {
    assert.ok(game.name.trim().length > 0, `${game.id}: pusta nazwa`);
    assert.ok(game.shortDescription.trim().length > 0, `${game.id}: pusty opis`);
    assert.deepEqual([...game.chapterIds], [...ALL_MATH_CHAPTER_IDS]);
  }
});

test('validateCatalog nie zgłasza błędów dla 3 gier, ale wykrywa braki', () => {
  assert.deepEqual(validateCatalog(), []);
  assert.ok(validateCatalog(MATH_GAMES_CATALOG.slice(0, 2)).length > 0);
});

test('Memory Matematyczne ma min. 6–8 par na każdy z 7 działów i poprawne mini-SVG', () => {
  assert.equal(GAME_MEMORY_E8.id, 'game_memory_e8');
  assert.equal(GAME_MEMORY_E8.engineType, 'memory_match');

  for (const chapterId of ALL_MATH_CHAPTER_IDS) {
    const pairs = MEMORY_PAIRS_BY_CHAPTER[chapterId];
    assert.ok(
      pairs.length >= 6 && pairs.length <= 12,
      `${chapterId}: oczekiwano co najmniej 6 par (jest ${pairs.length})`
    );
    const ids = new Set(pairs.map((p) => p.id));
    assert.equal(ids.size, pairs.length, `${chapterId}: duplikaty ID par`);
    for (const pair of pairs) {
      assertValidTileContent(pair.left, `memory/${chapterId}/${pair.id}/left`);
      assertValidTileContent(pair.right, `memory/${chapterId}/${pair.id}/right`);
      assert.ok(pair.hint && pair.hint.trim().length > 0, `${chapterId}/${pair.id}: brak hint`);
    }
  }

  for (const ch of ['math_ch04', 'math_ch05', 'math_ch06'] as const) {
    const hasSvg = MEMORY_PAIRS_BY_CHAPTER[ch].some(
      (p) => p.left.kind === 'svg' || p.right.kind === 'svg'
    );
    assert.ok(hasSvg, `${ch} powinno zawierać mini-SVG geometryczne`);
  }
});

test('buildMemoryConfigForChapter buduje 6 par 3×4 dla każdego działu oraz zbalansowany Miks E8', () => {
  const rng = makeRng(7);
  for (const chapterId of ALL_MATH_CHAPTER_IDS) {
    const cfg = buildMemoryConfigForChapter(chapterId, rng);
    assert.equal(cfg.gridPreset, '3x4');
    assert.equal(cfg.showTimer, true);
    assert.equal(cfg.pairs.length, 6);
    const chapterPoolIds = new Set(MEMORY_PAIRS_BY_CHAPTER[chapterId].map((p) => p.id));
    assert.ok(
      cfg.pairs.every((p) => chapterPoolIds.has(p.id)),
      `Pary dla ${chapterId} muszą pochodzić wyłącznie z tego działu`
    );
  }

  const mix = buildMemoryConfigForChapter(null, makeRng(19));
  assert.equal(mix.gridPreset, '3x4');
  assert.equal(mix.pairs.length, 6);
  assert.equal(new Set(mix.pairs.map((p) => p.id)).size, 6);

  // Max 1 para z jednego działu w Miksie E8
  const chapterHitCounts = new Map<string, number>();
  for (const pair of mix.pairs) {
    const owner = ALL_MATH_CHAPTER_IDS.find((ch) =>
      MEMORY_PAIRS_BY_CHAPTER[ch].some((p) => p.id === pair.id)
    );
    assert.ok(owner);
    chapterHitCounts.set(owner, (chapterHitCounts.get(owner) ?? 0) + 1);
  }
  for (const count of chapterHitCounts.values()) {
    assert.equal(count, 1, 'Miks E8 dobiera maksymalnie 1 parę z jednego działu');
  }
});

test('Błyskawica E8 ma min. 8–10 kart na każdy z 7 działów z poprawnym KaTeX i pułapkami', () => {
  assert.equal(GAME_BLITZ_E8.id, 'game_blitz_e8');
  assert.equal(GAME_BLITZ_E8.engineType, 'speed_swipe');

  for (const chapterId of ALL_MATH_CHAPTER_IDS) {
    const cards = BLITZ_CARDS_BY_CHAPTER[chapterId];
    assert.ok(
      cards.length >= 8,
      `${chapterId}: oczekiwano min. 8 kart (jest ${cards.length})`
    );
    const ids = new Set(cards.map((c) => c.id));
    assert.equal(ids.size, cards.length, `${chapterId}: duplikaty ID kart`);
    for (const card of cards) {
      assert.ok(card.prompt.trim().length > 0);
      assert.ok(hasBalancedMathDelimiters(card.prompt), `${chapterId}/${card.id}: nieparzyste $`);
      assert.ok(card.trapNote.trim().length > 0, `${chapterId}/${card.id}: brak trapNote`);
      assert.ok(card.leftChoice.length > 0 && card.rightChoice.length > 0);
      if (card.correctSide === 'middle') {
        assert.ok(card.middleChoice, `${chapterId}/${card.id}: brak middleChoice`);
      }
    }
  }
});

test('buildBlitzConfigForChapter buduje 10 kart (60 s) dla działu i Miksu E8', () => {
  for (const chapterId of ALL_MATH_CHAPTER_IDS) {
    const cfg = buildBlitzConfigForChapter(chapterId, makeRng(11));
    assert.equal(cfg.secondsLimit, 60);
    assert.equal(cfg.cards.length, 10);
    const poolIds = new Set(BLITZ_CARDS_BY_CHAPTER[chapterId].map((c) => c.id));
    assert.ok(cfg.cards.every((c) => poolIds.has(c.id)));
  }

  const mix = buildBlitzConfigForChapter(null, makeRng(23));
  assert.equal(mix.secondsLimit, 60);
  assert.equal(mix.cards.length, 10);
  assert.equal(new Set(mix.cards.map((c) => c.id)).size, 10);
  // W Miksie E8 reprezentowane są wszystkie 7 działów
  for (const chapterId of ALL_MATH_CHAPTER_IDS) {
    const poolIds = new Set(BLITZ_CARDS_BY_CHAPTER[chapterId].map((c) => c.id));
    assert.ok(
      mix.cards.some((c) => poolIds.has(c.id)),
      `Miks E8 Błyskawicy powinien zawierać kartę z ${chapterId}`
    );
  }
});

test('getGameConfigForChapter, resolveGameByIdOrLegacy i pickFlagshipGameForChapter działają spójnie', () => {
  assert.equal(resolveGameByIdOrLegacy('game_lumi_math_surfer')?.id, 'game_lumi_math_surfer');
  assert.equal(resolveGameByIdOrLegacy('game_memory_e8')?.id, 'game_memory_e8');
  assert.equal(resolveGameByIdOrLegacy('game_blitz_e8')?.id, 'game_blitz_e8');
  assert.equal(resolveGameByIdOrLegacy('game_memory_fractions')?.id, 'game_memory_e8');
  assert.equal(resolveGameByIdOrLegacy('game_pair_solids_3d')?.id, 'game_memory_e8');
  assert.equal(resolveGameByIdOrLegacy('game_step_order_ops')?.id, 'game_memory_e8');
  assert.equal(resolveGameByIdOrLegacy('game_swipe_cke_myths')?.id, 'game_blitz_e8');
  assert.equal(resolveGameByIdOrLegacy('game_grid_divisors')?.id, 'game_blitz_e8');
  assert.equal(resolveGameByIdOrLegacy('game_scale_algebra')?.id, 'game_blitz_e8');
  assert.equal(resolveGameByIdOrLegacy('game_xy_hunter')?.id, 'game_blitz_e8');
  assert.equal(resolveGameByIdOrLegacy('game_axis_sniper')?.id, 'game_blitz_e8');
  assert.equal(resolveGameByIdOrLegacy('unknown_game_id'), undefined);
  assert.equal(getGameById('game_memory_fractions')?.id, 'game_memory_e8');

  const surferMix = getGameConfigForChapter(MATH_GAMES_CATALOG[0], null);
  assert.equal(surferMix.engineType, 'lumi_math_surfer');
  if (surferMix.engineType === 'lumi_math_surfer') {
    assert.equal(surferMix.config.poolVersion, 'e8-surfer-v1');
  }

  const surferCh03 = getGameConfigForChapter(MATH_GAMES_CATALOG[0], 'math_ch03');
  if (surferCh03.engineType === 'lumi_math_surfer') {
    assert.equal(surferCh03.config.poolVersion, 'e8-surfer-v1:math_ch03');
  }

  const pickedIds = new Set<string>();
  const rng = makeRng(31);
  for (let i = 0; i < 15; i += 1) {
    const picked = pickFlagshipGameForChapter('math_ch04', rng);
    assert.ok(EXPECTED_FLAGSHIP_IDS.includes(picked.id as (typeof EXPECTED_FLAGSHIP_IDS)[number]));
    pickedIds.add(picked.id);
  }
  assert.equal(pickedIds.size, 3);
});
