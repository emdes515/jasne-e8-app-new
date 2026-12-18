import test from 'node:test';
import assert from 'node:assert/strict';

import { ENGLISH_TENSES_LADDER } from './englishTensesLadder';

const FORBIDDEN_CHARS = ['—', '–', '·', '•'];
const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

const EXPECTED_TITLES = [
  'Present Simple',
  'Present Continuous',
  'Past Simple',
  'Past Continuous',
  'Present Perfect',
  'Future: will i going to',
  'Modals i First Conditional',
];

test('drabinka ma 7 kolejnych kroków w ustalonej kolejności', () => {
  assert.equal(ENGLISH_TENSES_LADDER.length, 7);
  ENGLISH_TENSES_LADDER.forEach((step, index) => {
    assert.equal(step.order, index + 1, `${step.id}: zła kolejność`);
    assert.equal(step.title, EXPECTED_TITLES[index]);
  });
});

test('identyfikatory kroków są unikalne', () => {
  const ids = ENGLISH_TENSES_LADDER.map((step) => step.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('każdy krok ma niepuste pola i 2 krótkie przykłady', () => {
  for (const step of ENGLISH_TENSES_LADDER) {
    for (const field of ['id', 'title', 'formula', 'whenToUse', 'ckeTrap', 'chapterId'] as const) {
      assert.ok(step[field].trim().length > 0, `${step.id}: puste pole ${field}`);
    }
    assert.match(step.chapterId, /^eng_ch\d{2}$/);
    assert.equal(step.examples.length, 2, `${step.id}: wymagane 2 przykłady`);
    for (const example of step.examples) {
      assert.ok(example.trim().length > 0 && example.length <= 60, `${step.id}: przykład`);
    }
  }
});

test('whenToUse to jedno krótkie zdanie', () => {
  for (const step of ENGLISH_TENSES_LADDER) {
    const sentenceEnds = step.whenToUse.match(/[.!?](\s|$)/g) ?? [];
    assert.ok(sentenceEnds.length <= 1, `${step.id}: więcej niż jedno zdanie`);
    assert.ok(step.whenToUse.length <= 110, `${step.id}: zbyt długie whenToUse`);
  }
});

test('treści nie zawierają myślników zdaniowych, kropek dekoracyjnych ani emoji', () => {
  const serialized = JSON.stringify(ENGLISH_TENSES_LADDER);
  for (const char of FORBIDDEN_CHARS) {
    assert.ok(!serialized.includes(char), `znaleziono zabroniony znak ${char}`);
  }
  assert.ok(!EMOJI_REGEX.test(serialized), 'znaleziono emoji');
});
