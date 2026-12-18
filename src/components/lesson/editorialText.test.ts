import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanEditorialText } from '../../lib/editorialText';
import { parseMathSegments } from '../../lib/mathDelimiters';
import { renderTextSegment } from '../ui/MathText';

const math = (value: string, display = false) => ({ kind: 'math', value, display });
const text = (value: string) => ({ kind: 'text', value });

test('Parsuje **pogrubienie** do <strong>', () => {
  assert.equal(renderTextSegment('**Ważne** informacje'), '<strong>Ważne</strong> informacje');
});

test('Parsuje *kursywę* do <em> (błąd z QA Wave 41C)', () => {
  assert.equal(
    renderTextSegment('*I play football every Saturday*'),
    '<em>I play football every Saturday</em>'
  );
  assert.equal(renderTextSegment('On *raczej* zostanie.'), 'On <em>raczej</em> zostanie.');
});

test('Parsuje mieszane **bold** i *italic* w jednym segmencie', () => {
  assert.equal(
    renderTextSegment('**Uwaga:** to jest *ważne* zdanie.'),
    '<strong>Uwaga:</strong> to jest <em>ważne</em> zdanie.'
  );
});

test('Zostawia $LaTeX$ nietknięty — math omija parser tekstu', () => {
  assert.deepEqual(parseMathSegments('Wzór $a * b$ oraz $x^2 + 1$.'), [
    text('Wzór '),
    math('a * b'),
    text(' oraz '),
    math('x^2 + 1'),
    text('.'),
  ]);
});

test('Zostawia mnożenie ze spacjami wokół gwiazdek nietknięte', () => {
  assert.equal(renderTextSegment('Wynik to 2 * 3 = 6.'), 'Wynik to 2 * 3 = 6.');
  assert.equal(renderTextSegment('Pole: 2 * 3 * 4.'), 'Pole: 2 * 3 * 4.');
});

test('cleanEditorialText zachowuje segmenty $...$ bez zmian', () => {
  assert.equal(cleanEditorialText('Pole $\\text{kwadratu}$: $a^2$'), 'Pole $\\text{kwadratu}$: $a^2$');
  assert.equal(cleanEditorialText('**Uwaga** i *wzór* $x$'), '**Uwaga** i *wzór* $x$');
});

test('Parsuje *kursywę* wewnątrz polskich cudzysłowów', () => {
  assert.equal(
    renderTextSegment('Bohaterka powiedziała: „*Nie poddam się!*”'),
    'Bohaterka powiedziała: „<em>Nie poddam się!</em>”'
  );
  assert.equal(
    renderTextSegment('*„Zawsze warto próbować”* — dodał narrator.'),
    '<em>„Zawsze warto próbować”</em> — dodał narrator.'
  );
});

test('Parsuje wiele fragmentów *kursywy* w dialogu angielskim', () => {
  assert.equal(
    renderTextSegment('Anna: *Excuse me*, where is the station? Ben: *Right over there.*'),
    'Anna: <em>Excuse me</em>, where is the station? Ben: <em>Right over there.</em>'
  );
});
