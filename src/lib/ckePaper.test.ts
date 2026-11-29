import test from 'node:test';
import assert from 'node:assert/strict';
import { needsSelfScore, scoreItem, type CkePaperItem } from './ckePaper';

const base = { no: '1', page: 1 };
const choice: CkePaperItem = { ...base, kind: 'choice', options: ['A', 'B'], key: 'B', points: 1 };
const short: CkePaperItem = { ...base, kind: 'short', accepted: ["I'm going"], points: 1 };
const open: CkePaperItem = { ...base, kind: 'open', criteria: 'x', answer: 'y', points: 3 };

test('zamknięte punktuje klucz', () => {
  assert.equal(scoreItem(choice, 'B'), 1);
  assert.equal(scoreItem(choice, 'A'), 0);
  assert.equal(scoreItem(choice, ''), 0);
  assert.equal(scoreItem(choice, 'A', 1), 0);
});

test('krótka odpowiedź: klucz automatycznie, inna wersja do samooceny', () => {
  assert.equal(scoreItem(short, ' i’m  going. '), 1);
  assert.equal(needsSelfScore(short, 'I am going'), true);
  assert.equal(scoreItem(short, 'I am going', 1), 1);
  assert.equal(needsSelfScore(short, ''), false);
  assert.equal(scoreItem(short, ''), 0);
});

test('samoocena nie przekracza maksimum', () => {
  assert.equal(scoreItem(open, '', 5), 3);
  assert.equal(scoreItem(open, '', 2), 2);
});
