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
  assert.equal(allTasks().length, 96);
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
    } else if (task.type === 'dual_choice') {
      assert.equal(optionIds.length, 2, `${task.id}: pierwsza luka ma mieć 2 opcje`);
      assert.equal(reasonIds.length, 2, `${task.id}: druga luka ma mieć 2 opcje`);
      assert.equal(task.correctAnswer.length, 2, `${task.id}: odpowiedź ma mieć 2 litery`);
      assert.ok(
        optionIds.includes(task.correctAnswer[0]),
        `${task.id}: odpowiedź do pierwszej luki spoza opcji`
      );
      assert.ok(
        reasonIds.includes(task.correctAnswer[1]),
        `${task.id}: odpowiedź do drugiej luki spoza opcji`
      );
      assert.equal(
        new Set([...optionIds, ...reasonIds]).size,
        4,
        `${task.id}: litery opcji w obu lukach muszą być różne`
      );
      assert.ok(
        (task.prompt.match(/_{3}/g) ?? []).length >= 2,
        `${task.id}: polecenie ma zawierać dwie luki ___`
      );
    } else if (task.type === 'open') {
      assert.ok(task.writingRubric, `${task.id}: zadanie otwarte bez writingRubric`);
      assert.ok(
        task.writingRubric.criteria.length >= 3,
        `${task.id}: rubryka pisemna ma mieć co najmniej 3 kryteria`
      );
      assert.ok(
        task.writingRubric.criteria.every((c) => c.trim().length > 0),
        `${task.id}: puste kryterium w rubryce`
      );
      assert.ok(task.writingRubric.minWords > 0, `${task.id}: minWords musi być dodatnie`);
      if (task.writingRubric.maxWords !== undefined) {
        assert.ok(
          task.writingRubric.minWords <= task.writingRubric.maxWords,
          `${task.id}: minWords > maxWords`
        );
      }
      assert.ok(!task.openKind, `${task.id}: zadanie językowe nie może mieć matematycznego openKind`);
    } else {
      assert.fail(`${task.id}: nieoczekiwany typ zadania ${task.type}`);
    }
  }
});

test('zadania czytania mają niepusty fragment, a pisemne rubrykę — w każdym z 4 działów', () => {
  const READING_WRITING_CHAPTERS = ['pol_ch01', 'pol_ch07', 'eng_ch05', 'eng_ch06'] as const;

  const passageTasks = allTasks().filter(([, task]) => task.passage);
  const writingTasks = allTasks().filter(([, task]) => task.writingRubric);

  assert.equal(passageTasks.length, 10, 'oczekiwano 10 zadań czytania ze fragmentem');
  assert.equal(writingTasks.length, 6, 'oczekiwano 6 zadań pisemnych z rubryką');

  for (const [, task] of passageTasks) {
    assert.ok(task.passage!.text.trim().length >= 200, `${task.id}: fragment czytania zbyt krótki`);
    assert.ok(task.passage!.title.trim().length > 0, `${task.id}: fragment bez tytułu`);
    assert.equal(task.type, 'abcd', `${task.id}: zadanie czytania ma być zamknięte (abcd)`);
    assert.ok(!task.writingRubric, `${task.id}: zadanie czytania nie może mieć rubryki pisemnej`);
  }

  for (const [, task] of writingTasks) {
    assert.equal(task.type, 'open', `${task.id}: zadanie pisemne ma być typu open`);
    assert.ok(!task.passage, `${task.id}: zadanie pisemne nie powinno mieć fragmentu czytania`);
  }

  for (const chapterId of READING_WRITING_CHAPTERS) {
    assert.ok(
      passageTasks.some(([c]) => c === chapterId),
      `${chapterId}: brak zadania czytania ze fragmentem`
    );
    assert.ok(
      writingTasks.some(([c]) => c === chapterId),
      `${chapterId}: brak zadania pisemnego z rubryką`
    );
  }
});

test('zadania słuchania mają nagranie i transkrypcję — po jednym w 3 działach EN', () => {
  const LISTENING_CHAPTERS = ['eng_ch01', 'eng_ch02', 'eng_ch05'] as const;

  const audioTasks = allTasks().filter(([, task]) => task.audioUrl);
  assert.equal(audioTasks.length, 3, 'oczekiwano 3 zadań ze słuchaniem');

  for (const [, task] of audioTasks) {
    assert.match(
      task.audioUrl!,
      /^\/assets\/audio\/english\/eng-listen-0\d\.mp3$/,
      `${task.id}: niewłaściwa ścieżka nagrania`
    );
    assert.ok(
      task.audioTranscript && task.audioTranscript.trim().length >= 100,
      `${task.id}: transkrypcja zbyt krótka lub brak`
    );
    assert.ok(!task.passage, `${task.id}: zadanie słuchania nie powinno mieć fragmentu czytania`);
  }

  for (const chapterId of LISTENING_CHAPTERS) {
    assert.ok(
      audioTasks.some(([c]) => c === chapterId),
      `${chapterId}: brak zadania ze słuchaniem`
    );
  }
});

test('zadania specjalistyczne mają spójny kontekst (text_evidence, dialogue_reply, glossary)', () => {
  const specialized = allTasks().filter(([, task]) => task.specializedMode);

  assert.equal(specialized.length, 6, 'oczekiwano 6 zadań z trybem specjalistycznym');

  const textEvidence = specialized.filter(([, task]) => task.specializedMode === 'text_evidence');
  assert.equal(textEvidence.length, 3);
  for (const [, task] of textEvidence) {
    assert.equal(task.subjectId, 'polish', 'text_evidence jest trybem polskim');
    assert.ok(task.passage, `${task.id}: text_evidence bez fragmentu`);
    assert.ok((task.options ?? []).length >= 2, `${task.id}: text_evidence bez opcji`);
    assert.ok(
      (task.options ?? []).some((option) => option.id === task.correctAnswer),
      `${task.id}: poprawne zdanie-dowód spoza opcji`
    );
  }

  const dialogueReply = specialized.filter(([, task]) => task.specializedMode === 'dialogue_reply');
  assert.equal(dialogueReply.length, 3);
  for (const [, task] of dialogueReply) {
    assert.equal(task.subjectId, 'english', 'dialogue_reply jest trybem angielskim');
    assert.ok(
      (task.dialogueContext ?? []).length >= 2,
      `${task.id}: rozmowa ma mieć co najmniej 2 wypowiedzi`
    );
    assert.ok(
      (task.glossary ?? []).length >= 2,
      `${task.id}: słówka z kontekstu mają mieć co najmniej 2 pozycje`
    );
    for (const entry of task.glossary ?? []) {
      assert.ok(entry.term.trim() && entry.pl.trim(), `${task.id}: puste słówko w słowniku`);
    }
  }
});

test('zadania dual_choice: po 2 dla PL i EN, za 1 punkt', () => {
  const dualTasks = allTasks().filter(([, task]) => task.type === 'dual_choice');
  assert.equal(dualTasks.length, 4, 'oczekiwano 4 zadań dual_choice');
  assert.equal(dualTasks.filter(([, task]) => task.subjectId === 'polish').length, 2);
  assert.equal(dualTasks.filter(([, task]) => task.subjectId === 'english').length, 2);
  for (const [, task] of dualTasks) {
    assert.equal(task.maxPoints, 1, `${task.id}: dual_choice jest za 1 punkt`);
    assert.ok(task.explanation.startsWith(`${task.correctAnswer} `), `${task.id}: wyjaśnienie bez klucza`);
  }
});

test('zadania pisemne z rubryką: po 3 w PL i EN', () => {
  const writing = allTasks().filter(([, task]) => task.writingRubric);
  assert.equal(writing.filter(([, task]) => task.subjectId === 'polish').length, 3);
  assert.equal(writing.filter(([, task]) => task.subjectId === 'english').length, 3);
});
