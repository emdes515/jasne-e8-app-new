import test from 'node:test';
import assert from 'node:assert/strict';

import { LOCAL_LANGUAGE_FALLBACK_TASKS } from './localLanguageLessons';
import type { TaskDefinition } from '../types/domain';

const EXPECTED_CHAPTERS = [
  'pol_ch01',
  'pol_ch02',
  'pol_ch03',
  'pol_ch04',
  'pol_ch05',
  'pol_ch06',
  'pol_ch07',
  'eng_ch01',
  'eng_ch02',
  'eng_ch03',
  'eng_ch04',
  'eng_ch05',
  'eng_ch06',
] as const;

function allTasks(): Array<[string, TaskDefinition]> {
  return EXPECTED_CHAPTERS.flatMap((chapterId) =>
    (LOCAL_LANGUAGE_FALLBACK_TASKS[chapterId] ?? []).map((task) => [chapterId, task] as const)
  ).map(([chapterId, task]) => [chapterId, task] as [string, TaskDefinition]);
}

test('13 działów PL/EN ma po co najmniej 5 lokalnych zadań zapasowych', () => {
  for (const chapterId of EXPECTED_CHAPTERS) {
    const tasks = LOCAL_LANGUAGE_FALLBACK_TASKS[chapterId] ?? [];
    assert.ok(
      tasks.length >= 5,
      `${chapterId}: oczekiwano co najmniej 5 zadań, znaleziono ${tasks.length}`
    );
  }
  assert.equal(Object.keys(LOCAL_LANGUAGE_FALLBACK_TASKS).length, EXPECTED_CHAPTERS.length);
  assert.equal(allTasks().length, 65);
});

test('każde zadanie ma unikalne ID, origin jasne_original i niepuste wskazówki', () => {
  const seenIds = new Set<string>();
  for (const [chapterId, task] of allTasks()) {
    assert.ok(task.id, `${chapterId}: zadanie bez ID`);
    assert.ok(!seenIds.has(task.id), `powtarzające się ID zadania: ${task.id}`);
    seenIds.add(task.id);

    assert.ok(
      task.id.startsWith(`local:${chapterId}:`),
      `${task.id}: ID spoza oczekiwanego schematu dla ${chapterId}`
    );
    assert.equal(task.origin?.kind, 'jasne_original', `${task.id}: niewłaściwe pochodzenie`);
    assert.equal(task.hints.length, 3, `${task.id}: wskazówki mają mieć 3 poziomy`);
    for (const [index, hint] of task.hints.entries()) {
      assert.ok(hint.trim().length > 0, `${task.id}: pusta wskazówka na poziomie ${index + 1}`);
    }
    assert.ok(task.prompt.trim().length > 0, `${task.id}: puste polecenie`);
  }
});

test('odpowiedzi i opcje są poprawne dla typu zadania', () => {
  for (const [, task] of allTasks()) {
    const optionIds = (task.options ?? []).map((option) => option.id);
    const reasonIds = (task.reasons ?? []).map((reason) => reason.id);

    if (task.type === 'abcd') {
      assert.ok(optionIds.length >= 2, `${task.id}: brak opcji odpowiedzi`);
      assert.ok(new Set(optionIds).size === optionIds.length, `${task.id}: duplikaty opcji`);
      assert.ok(
        optionIds.includes(task.correctAnswer),
        `${task.id}: poprawna odpowiedź spoza opcji`
      );
    } else if (task.type === 'true_false_multi') {
      assert.ok(
        (task.statements ?? []).length > 0,
        `${task.id}: brak zdań do oceny P/F`
      );
      assert.match(task.correctAnswer, /^[PF]+$/, `${task.id}: odpowiedź nie jest sekwencją P/F`);
      assert.equal(
        task.correctAnswer.length,
        task.statements?.length,
        `${task.id}: liczba liter != liczba zdań`
      );
    } else if (task.type === 'choice_with_reason') {
      assert.ok(optionIds.length >= 2, `${task.id}: brak opcji interpretacji`);
      assert.ok(reasonIds.length >= 2, `${task.id}: brak uzasadnień`);
      const match = /^[A-Z]([0-9]+)$/.exec(task.correctAnswer);
      assert.ok(match, `${task.id}: odpowiedź nie ma formatu wybór+uzasadnienie`);
      assert.ok(
        optionIds.includes(task.correctAnswer[0]),
        `${task.id}: część wyboru spoza opcji`
      );
      assert.ok(
        reasonIds.includes(match[1]),
        `${task.id}: część uzasadnienia spoza listy uzasadnień`
      );
    } else {
      assert.fail(`${task.id}: nieoczekiwany typ zadania ${task.type}`);
    }
  }
});
