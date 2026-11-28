import assert from 'node:assert/strict';
import test from 'node:test';
import { isCompositeAnswerComplete } from '../components/lesson/CompositeTaskInput';
import type { TaskDefinition } from '../types/domain';
import { hasNumericExpectedResult, matchesMathResult } from './openWork';

// Prywatny parser wyniku sprawdzamy przez jego dwa publiczne wywołania.
const unitCases = [
  { expected: '2472 zł', equivalent: ' 2472 ZŁ ', numberOnly: '2472', incorrect: '2473 zł' },
  { expected: '29%', equivalent: '29 %', numberOnly: '29', incorrect: '0,29' },
  { expected: '15 minut', equivalent: '15 min', numberOnly: '15', incorrect: '14 minut' },
  { expected: '9,6 cm', equivalent: '9.6cm', numberOnly: '9,6', incorrect: '9,06 cm' },
];

for (const { expected, equivalent, numberOnly, incorrect } of unitCases) {
  test(`Wynik „${expected}” jest liczbowy i akceptuje równoważny zapis`, () => {
    assert.equal(hasNumericExpectedResult(expected), true);
    assert.equal(matchesMathResult(equivalent, expected), true);
    assert.equal(matchesMathResult(numberOnly, expected), true);
    assert.equal(matchesMathResult(expected, numberOnly), true);
    assert.equal(matchesMathResult(incorrect, expected), false);
  });
}

test('Parser zachowuje wartość ułamka, znaku i części dziesiętnej przy rozpoznanej jednostce', () => {
  assert.equal(matchesMathResult('−3 / 4 cm', '-0,75 cm'), true);
  assert.equal(matchesMathResult('48 / 5 cm', '9,6 cm'), true);
  assert.equal(matchesMathResult('.5 kg', '0,5'), true);
});

test('Parser odrzuca puste odpowiedzi, zdania, działania, nieznane jednostki i dzielenie przez zero', () => {
  for (const invalid of [
    '',
    '   ',
    'Pan Jan otrzymał 2472 zł.',
    '2472 zł dla Jana',
    '2472 PLN',
    '9,6,0 cm',
    '15 + 0 minut',
    '1/0 cm',
  ]) {
    assert.equal(hasNumericExpectedResult(invalid), false, JSON.stringify(invalid));
    assert.equal(matchesMathResult(invalid, '2472 zł'), false, JSON.stringify(invalid));
    assert.equal(matchesMathResult('2472 zł', invalid), false, JSON.stringify(invalid));
  }
});

const singleChoice: TaskDefinition = {
  id: 'zadanie-testowe',
  subjectId: 'math',
  type: 'abcd',
  topicTag: 'liczby',
  prompt: 'Wybierz odpowiedź.',
  options: [{ id: 'A', label: 'Pierwsza odpowiedź' }, { id: 'B', label: 'Druga odpowiedź' }],
  correctAnswer: 'A',
  explanation: 'Pierwsza odpowiedź jest poprawna.',
  hints: ['', '', ''],
};

test('Prawda/fałsz wymaga tylu uzupełnionych pól, ile jest stwierdzeń', () => {
  const task: TaskDefinition = {
    ...singleChoice,
    type: 'true_false_multi',
    statements: [{ id: 'S1', text: 'Pierwsze stwierdzenie' }, { id: 'S2', text: 'Drugie stwierdzenie' }],
    correctAnswer: 'PF',
  };
  assert.equal(isCompositeAnswerComplete(task, 'PF'), true);
  assert.equal(isCompositeAnswerComplete(task, 'FP'), true);
  for (const incomplete of ['', 'P', 'P_', '_F', '__', 'PFP']) {
    assert.equal(isCompositeAnswerComplete(task, incomplete), false, incomplete);
  }
  assert.equal(isCompositeAnswerComplete({ ...task, statements: [] }, ''), false);
  assert.equal(isCompositeAnswerComplete({ ...task, statements: undefined }, 'PF'), false);
});

const pairCases = [
  { type: 'dual_choice', reasonIds: ['C', 'D'], complete: ['AC', 'A:C', 'BD', 'B:D'], invalid: ['AX', 'XC'] },
  { type: 'choice_with_reason', reasonIds: ['1', '2'], complete: ['A1', 'A:1', 'B2', 'B:2'], invalid: ['A3', 'X1'] },
] as const;

for (const { type, reasonIds, complete, invalid } of pairCases) {
  test(`Odpowiedź ${type} wymaga obu wyborów i obsługuje zapis z dwukropkiem`, () => {
    const task: TaskDefinition = {
      ...singleChoice,
      type,
      reasons: reasonIds.map((id) => ({ id, label: `Uzasadnienie ${id}` })),
      correctAnswer: complete[0],
    };
    for (const answer of complete) {
      assert.equal(isCompositeAnswerComplete(task, answer), true, answer);
    }
    const [reasonId] = reasonIds;
    for (const answer of ['', 'A', reasonId, 'A:', `:${reasonId}`, ':', ...invalid]) {
      assert.equal(isCompositeAnswerComplete(task, answer), false, answer);
    }
  });
}

test('Pojedyncza odpowiedź jest kompletna po wpisaniu wartości innej niż białe znaki', () => {
  assert.equal(isCompositeAnswerComplete(singleChoice, ' A '), true);
  assert.equal(isCompositeAnswerComplete(singleChoice, ''), false);
  assert.equal(isCompositeAnswerComplete(singleChoice, ' \t\n '), false);
});
