// Strażnik treści gier: żadna karta / bramka nie może mieć dwóch poprawnych odpowiedzi
// (0,5 i ½ w jednej rundzie Memory, 25% obok ¼ w bramce Surfera, powtórzone słowo w Parach).
import test from 'node:test';
import assert from 'node:assert/strict';

import { ALL_MATH_CHAPTER_IDS, type GameTileContent } from '../../types/games';
import { answerValueKey, createSeededRng, takeWithoutConflicts } from './shuffle';
import { buildMemoryConfigForChapter, MEMORY_PAIRS_BY_CHAPTER } from './memoryGames';
import { LANGUAGE_MEMORY_CATEGORIES, LANGUAGE_PAIR_CATEGORIES } from './languageGames';
import { memoryPresetFor } from './difficulty';
import { LESSON_MINI_GAMES } from '../lessonMiniGames';
import { SURFER_CHAPTER_BONUS_POOL, SURFER_E8_POOL } from '../../lib/surfer/pool';
import { SURFER_ENGLISH_POOL, SURFER_POLISH_POOL } from '../../lib/surfer/languagePools';

type Pair = { id: string; left: GameTileContent; right: GameTileContent; conflictKey?: string };

const cardKeys = (p: Pair) =>
  [p.left, p.right].filter((c) => c.kind !== 'svg').map((c) => answerValueKey(c.value));

/** Pary z tego zestawu, których karty mają tę samą wartość, a nie dzielą `conflictKey`. */
function clashes(pairs: readonly Pair[]): string[] {
  const out: string[] = [];
  pairs.forEach((a, i) =>
    pairs.slice(i + 1).forEach((b) => {
      if (a.conflictKey !== undefined && a.conflictKey === b.conflictKey) return;
      const shared = cardKeys(a).filter((k) => cardKeys(b).includes(k));
      if (shared.length) out.push(`${a.id} ↔ ${b.id}: ${shared.join(', ')}`);
    })
  );
  return out;
}

test('answerValueKey: równe wartości w różnych zapisach dają ten sam klucz', () => {
  const same = (a: string, b: string) => assert.equal(answerValueKey(a), answerValueKey(b), `${a} vs ${b}`);
  const diff = (a: string, b: string) => assert.notEqual(answerValueKey(a), answerValueKey(b), `${a} vs ${b}`);
  same('$\\frac{1}{2}$', '$50\\%$');
  same('$0{,}5$', '$\\frac{1}{2}$');
  same('$25\\%$', '$\\frac{1}{4}$');
  same('$x = 5$', '$5$');
  same('$P(A) = 1$', '$1$');
  same('$90\\text{ min}$', '$1{,}5\\text{ h}$');
  same('$2\\text{ km}$', '$2000\\text{ m}$');
  same('$42\\,000$', '$42000$');
  same('Mice', 'mice');
  diff('$2\\text{ km}$', '$200\\text{ m}$');
  diff('$90^\\circ$', '$90\\text{ min}$');
  diff('$0{,}3$', '$\\frac{1}{3}$');
  diff('$4a$', '$4a^3$');
  // Forma zapisu to osobna odpowiedź (pytanie o notację wykładniczą).
  diff('$3\\cdot 10^{4}$', '$30\\cdot 10^{3}$');
  diff('?', '!');
});

test('takeWithoutConflicts: pomija drugi element z tym samym kluczem i kontynuuje dobór', () => {
  const items = [{ id: 'a', conflictKey: 'k' }, { id: 'b', conflictKey: 'k' }, { id: 'c' }, { id: 'd' }];
  assert.deepEqual(takeWithoutConflicts(items, 3).map((x) => x.id), ['a', 'c', 'd']);
  const used = new Set(['k']);
  assert.deepEqual(takeWithoutConflicts(items, 2, used).map((x) => x.id), ['c', 'd']);
});

test('Memory matematyczne: w dziale żadna karta nie pasuje do dwóch par (trudny bierze cały dział)', () => {
  for (const ch of ALL_MATH_CHAPTER_IDS) {
    const pairs = MEMORY_PAIRS_BY_CHAPTER[ch];
    assert.deepEqual(clashes(pairs.map((p) => ({ ...p, conflictKey: undefined }))), [], ch);
    assert.equal(memoryPresetFor('hard', pairs.length).pairCount, pairs.length, `${ch}: trudny = cały dział`);
  }
});

test('Memory matematyczne, Miks E8: kolizje wartości między działami są oznaczone conflictKey', () => {
  assert.deepEqual(clashes(ALL_MATH_CHAPTER_IDS.flatMap((ch) => MEMORY_PAIRS_BY_CHAPTER[ch])), []);
});

test('Memory matematyczne: runda (dział i Miks, każdy poziom) nie łączy par o tym samym conflictKey', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    for (const ch of [null, ...ALL_MATH_CHAPTER_IDS]) {
      for (let seed = 1; seed <= 40; seed++) {
        const { pairs, gridPreset } = buildMemoryConfigForChapter(ch, createSeededRng(seed), difficulty);
        assert.equal(pairs.length, { '2x4': 4, '3x4': 6, '4x4': 8 }[gridPreset], `${ch}/${difficulty}/${seed}`);
        assert.deepEqual(clashes(pairs), [], `${ch}/${difficulty}/${seed}`);
        const keys = pairs.map((p) => p.conflictKey).filter(Boolean);
        assert.equal(new Set(keys).size, keys.length, `${ch}/${difficulty}/${seed}: dwa razy ${keys}`);
      }
    }
  }
});

test('Memory językowe: w każdej kategorii żadna karta nie pasuje do dwóch par', () => {
  for (const cats of Object.values(LANGUAGE_MEMORY_CATEGORIES))
    for (const cat of cats) assert.deepEqual(clashes(cat.pairs), [], cat.id);
});

test('Pary (PL/EN) i rozgrzewki w lekcjach: każda wartość występuje w zestawie tylko raz', () => {
  for (const cats of Object.values(LANGUAGE_PAIR_CATEGORIES))
    for (const cat of cats) {
      const keys = cat.rows.flatMap(([l, r]) => [answerValueKey(l), answerValueKey(r)]);
      assert.equal(new Set(keys).size, keys.length, cat.prompt);
    }
  for (const game of Object.values(LESSON_MINI_GAMES)) assert.deepEqual(clashes(game.config.pairs), [], game.id);
});

test('Lumi Surfer: trzy opcje każdej bramki mają różne wartości (wszystkie pule)', () => {
  for (const item of [...SURFER_E8_POOL, ...SURFER_CHAPTER_BONUS_POOL, ...SURFER_POLISH_POOL, ...SURFER_ENGLISH_POOL]) {
    const keys = [item.correctAnswer, ...item.distractors].map(answerValueKey);
    assert.equal(new Set(keys).size, 3, `${item.id}: ${keys.join(' | ')}`);
  }
});
