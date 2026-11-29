import assert from 'node:assert/strict';
import test from 'node:test';
import type { TaskDefinition } from '../types/domain';
import { markTasksSeen, selectMicroLessonTaskIds } from './microLesson';

const ids = Array.from({ length: 20 }, (_, i) => `t${i}`);
const lesson = { id: 'lesson:1.4', tasks: ids.map((id) => ({ id }) as TaskDefinition) };

test('krótka lekcja pokazuje wszystkie zadania, a długa najwyżej 8', () => {
  assert.equal(selectMicroLessonTaskIds({ ...lesson, tasks: lesson.tasks.slice(0, 8) }, { mistakeBank: [] }).length, 8);
  assert.deepEqual(selectMicroLessonTaskIds(lesson, { mistakeBank: [] }), ids.slice(0, 8));
});

test('błędy wracają jako pierwsze', () => {
  const mistakeBank = [{ key: 't19:math', taskId: 't19', subjectId: 'math' as const, lastMistakeAt: 1, correctStreak: 0 as const }];
  assert.deepEqual(selectMicroLessonTaskIds(lesson, { mistakeBank }), ['t19', ...ids.slice(0, 7)]);
});

test('trzy podejścia pokazują wszystkie 20 zadań, potem runda zaczyna się od nowa', () => {
  let seen: string[] = [];
  const shown = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const done = selectMicroLessonTaskIds(lesson, { mistakeBank: [], lessonSeenTasks: { [lesson.id]: seen } });
    done.forEach((id) => shown.add(id));
    seen = markTasksSeen(ids, seen, done);
  }
  assert.equal(shown.size, 20);
  assert.deepEqual(seen, []);
});
