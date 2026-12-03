import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMathSegments, splitExplanationIntoSteps } from './mathDelimiters';

const math = (value: string, display = false) => ({ kind: 'math', value, display });
const text = (value: string) => ({ kind: 'text', value });

test('Parsuje inline $...$ i zachowuje tekst wokół wyrażeń', () => {
  assert.deepEqual(parseMathSegments('Pole $x^2$ ma wartość $3,5$.'), [
    text('Pole '),
    math('x^2'),
    text(' ma wartość '),
    math('3,5'),
    text('.'),
  ]);
});

test('Parsuje blokowe $$...$$ jako display math', () => {
  assert.deepEqual(parseMathSegments('Wzór: $$a^2 + b^2 = c^2$$ koniec'), [
    text('Wzór: '),
    math('a^2 + b^2 = c^2', true),
    text(' koniec'),
  ]);
});

test('Parsuje delimitery \\(...\\) i \\[...\\]', () => {
  assert.deepEqual(parseMathSegments('Mamy \\(x + 1\\) oraz \\[y = 2x\\]'), [
    text('Mamy '),
    math('x + 1'),
    text(' oraz '),
    math('y = 2x', true),
  ]);
});

test('Zamienia ucieczkę \\$ na literalny znak dolara', () => {
  assert.deepEqual(parseMathSegments('Cena to \\$5, a wynik $x$.'), [
    text('Cena to $5, a wynik '),
    math('x'),
    text('.'),
  ]);
});

test('Obsługuje wielowierszowe bloki matematyczne', () => {
  assert.deepEqual(parseMathSegments('$$a = 1\nb = 2$$'), [
    math('a = 1\nb = 2', true),
  ]);
  assert.deepEqual(parseMathSegments('\\[a = 1\nb = 2\\]'), [
    math('a = 1\nb = 2', true),
  ]);
});

test('Niedomknięty delimiter traktuje jako zwykły tekst', () => {
  const collapsed = 'Oblicz $x^2 + 1 i podaj wynik.';
  assert.deepEqual(parseMathSegments(collapsed), [text(collapsed)]);

  const unclosedBlock = 'Tekst $$x^2 dalej';
  assert.deepEqual(parseMathSegments(unclosedBlock), [text(unclosedBlock)]);

  const unclosedParen = 'Tekst \\(x + 1 dalej';
  assert.deepEqual(parseMathSegments(unclosedParen), [text(unclosedParen)]);
});

test('Błędna składnia nie zjada kolejnego, poprawnego wyrażenia', () => {
  assert.deepEqual(parseMathSegments('Błąd $x^2 $$y$$ koniec'), [
    text('Błąd $x^2 '),
    math('y', true),
    text(' koniec'),
  ]);
});

test('Puste delimitery pozostają tekstem', () => {
  assert.deepEqual(parseMathSegments('Puste $$$$ i $ $'), [
    text('Puste $$$$ i $ $'),
  ]);
});

test('Dzieli wyjaśnienie na krokach bez rozcinania matematyki', () => {
  const steps = splitExplanationIntoSteps(
    'Krok pierwszy: $$a = 3.5; b = 2,5$$. Potem dodaj 1.'
  );
  assert.deepEqual(steps, [
    'Krok pierwszy: $$a = 3.5; b = 2,5$$.',
    'Potem dodaj 1.',
  ]);
});

test('Kropka i średnik wewnątrz \\(...\\) nie kończą kroku', () => {
  const steps = splitExplanationIntoSteps(
    'Mamy \\(a = 2; b = 3.5\\). Następnie mnożymy.'
  );
  assert.deepEqual(steps, ['Mamy \\(a = 2; b = 3.5\\).', 'Następnie mnożymy.']);
});

test('Nie dzieli po skrócie typu Np. ani przy przecinku dziesiętnym', () => {
  const steps = splitExplanationIntoSteps(
    'Np. liczba 3,5 jest większa od 2. Zatem wynik to 3,5.'
  );
  assert.deepEqual(steps, [
    'Np. liczba 3,5 jest większa od 2.',
    'Zatem wynik to 3,5.',
  ]);
});

test('Nie dzieli po kropce dziesiętnej ani w środku zdania z małą literą', () => {
  assert.deepEqual(
    splitExplanationIntoSteps('Wynik to 2.5 razy więcej. oraz tyle zostaje.'),
    ['Wynik to 2.5 razy więcej. oraz tyle zostaje.']
  );
});

test('Łączy numerację kroku z jego treścią', () => {
  assert.deepEqual(
    splitExplanationIntoSteps('Krok 1. Dodaj liczby. Krok 2. Podaj wynik.'),
    ['Krok 1. Dodaj liczby.', 'Krok 2. Podaj wynik.']
  );
});

test('Ucieczka \\$ nie kończy kroku i pozostaje w treści', () => {
  assert.deepEqual(
    splitExplanationIntoSteps('Cena wynosi \\$5. Potem doliczamy podatek.'),
    ['Cena wynosi \\$5.', 'Potem doliczamy podatek.']
  );
});

test('Łamanie linii rozdziela kroki poza blokiem matematycznym', () => {
  assert.deepEqual(
    splitExplanationIntoSteps('Pierwszy krok.\n$$a = 1\nb = 2$$\nDrugi krok.'),
    ['Pierwszy krok.', '$$a = 1\nb = 2$$', 'Drugi krok.']
  );
});

test('Puste wyjaśnienie daje pustą listę, a jednolity tekst jeden krok', () => {
  assert.deepEqual(splitExplanationIntoSteps('   '), []);
  assert.deepEqual(splitExplanationIntoSteps('Jedno zdanie bez kropki'), [
    'Jedno zdanie bez kropki',
  ]);
});
