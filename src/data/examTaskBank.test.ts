import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMiniExamSelection, filterTaskBank } from '../components/exam/examFilters';
import { CKE_MATH_TASKS } from './ckeMathSheets';
import { DAILY_CHALLENGES_POOL, getWeeklyExamGoals } from './dailyChallengesPool';
import { ALL_TASKS_BY_ID, MATH_MINI_EXAM_TASKS, MATH_PRACTICE_TASKS, orderPracticeTasks } from './mathExamMock';

test('Baza E8 zachowuje unikalne zadania i prawidłowe klucze odpowiedzi', () => {
  const tasks = [...MATH_PRACTICE_TASKS, ...MATH_MINI_EXAM_TASKS, ...CKE_MATH_TASKS];
  assert.equal(new Set(tasks.map(t => t.id)).size, tasks.length);
  assert.equal(new Set(tasks.map(t => t.prompt)).size, tasks.length);
  for (const task of tasks) {
    assert.equal(ALL_TASKS_BY_ID[task.id], task);
    assert.ok(task.explanation && task.hints.every(hint => hint.trim()));
    const answer = task.correctAnswer;
    assert.ok(answer.trim(), task.id);
    if (task.type === 'open') {
      assert.equal(task.rubric?.expectedResult, answer);
      assert.ok(task.rubric?.keywords.length);
    } else if (task.type === 'numeric') {
      assert.ok(Number.isFinite(Number(answer)));
    } else if (task.type === 'true_false_multi') {
      assert.match(answer, /^[PF]+$/);
      assert.equal(answer.length, task.statements?.length);
    } else if (task.reasons) {
      assert.ok(task.options?.some(o => o.id === answer[0]));
      assert.ok(task.reasons.some(o => o.id === answer[1]));
    } else {
      assert.equal(task.options?.filter(o => o.id === answer).length, 1, task.id);
      assert.equal(new Set(task.options?.map(o => o.label)).size, task.options?.length);
    }
  }
});

test('Każdy dział daje osiem zadań, w tym dwa otwarte, i zmienne propozycje', () => {
  assert.ok(MATH_PRACTICE_TASKS.every(t => t.origin?.kind === 'jasne_original'));
  const pool = orderPracticeTasks(MATH_PRACTICE_TASKS, 1);
  assert.deepEqual(pool, orderPracticeTasks(MATH_PRACTICE_TASKS, 1));
  assert.deepEqual(new Set(pool), new Set(MATH_PRACTICE_TASKS));
  for (let i = 1; i <= 7; i++) {
    const chapterId = 'math_ch0' + i;
    const chapter = filterTaskBank(pool, { chapterId });
    assert.ok(chapter.filter(t => t.type === 'open').length >= 2, chapterId);
    const options = { chapterId, origin: 'all', length: 8 } as const;
    assert.equal(buildMiniExamSelection(pool, options).tasks.length, 8);
    const quick = { ...options, length: 5 } as const;
    assert.notDeepEqual(buildMiniExamSelection(pool, quick).tasks,
      buildMiniExamSelection(orderPracticeTasks(pool, 2), quick).tasks);
  }
});

test('Misje dzienne mają unikalne identyfikatory, osiągalne cele i nagrody', () => {
  const pool = DAILY_CHALLENGES_POOL;
  assert.ok(pool.length >= 16);
  assert.equal(new Set(pool.map(m => m.id)).size, pool.length);
  for (const m of pool) {
    assert.ok(Number.isInteger(m.target) && m.target > 0);
    assert.ok(Number.isInteger(m.rewardCoins) && m.rewardCoins > 0);
    assert.doesNotMatch(m.title + m.description, /[\p{Extended_Pictographic}\u2013\u2014]/u);
  }
  for (const name of ['Memory', 'Błyskawica', 'Surfer', 'Banku Błędów']) {
    assert.ok(pool.some(m => (m.title + m.description).includes(name)), name);
  }
});

test('Tydzień misji zaczyna się w poniedziałek i ignoruje przyszłe podejścia', () => {
  const history = ['2026-12-13', '2026-12-14', '2026-12-14', '2026-12-18', '2026-12-19']
    .map(playerDay => ({ playerDay, scorePercent: playerDay === '2026-12-18' ? 80 : 60 }));
  const goals = getWeeklyExamGoals('2026-12-18', history);
  assert.deepEqual(goals.map(goal => goal.current), [2, 1]);
  assert.ok(getWeeklyExamGoals('2026-12-21', history).every(goal => !goal.current));
});

test('Pula ćwiczeń zawiera cztery zadania dowodowe E8 z trzema krótkimi wskazówkami', () => {
  const proofs = MATH_PRACTICE_TASKS.filter(t => t.openKind === 'open_proof');
  assert.deepEqual(proofs.map(t => t.id).sort(), [
    'math_practice_dowod_kolejne',
    'math_practice_dowod_nieparzysta',
    'math_practice_dowod_prostokat',
    'math_practice_dowod_rownoramienny',
  ]);
  for (const task of proofs) {
    assert.equal(task.type, 'open');
    assert.equal(task.maxPoints, 2);
    assert.equal(task.origin?.kind, 'jasne_original');
    assert.equal(task.hints.length, 3, task.id);
    assert.match(task.prompt, /Wykaż|Uzasadnij/);
    assert.match(task.prompt, /Zapisz uzasadnienie\.$/);
    assert.doesNotMatch(task.prompt + task.explanation + task.hints.join(''),
      /[\p{Extended_Pictographic}\u2013\u2014\u2022]/u);
  }
});
