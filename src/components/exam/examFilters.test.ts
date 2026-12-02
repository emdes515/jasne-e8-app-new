import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMiniExamSelection,
  collectAvailableYears,
  filterTaskBank,
  getTaskOriginLabel,
  getTaskPoints,
  mergeCkeSheets,
  scoreOpenTaskEvaluation,
  selectMiniExamTasks,
} from './examFilters';
import { CKE_MATH_SHEETS } from '../../data/ckeMathSheets';
import { MATH_MINI_EXAM_TASKS } from '../../data/mathExamMock';
import { buildExamBadge } from '../../types/contentPacks';
import type { TaskDefinition, TaskOrigin, TaskType } from '../../types/domain';

type FixtureOrigin = 'cke_official' | 'jasne_cke_variant' | 'jasne_original';

function makeTask(
  id: string,
  chapterId: string,
  type: TaskType,
  originKind: FixtureOrigin,
  year?: number
): TaskDefinition {
  const origin: TaskOrigin =
    originKind === 'cke_official'
      ? {
          kind: 'cke_official',
          sheetId: `cke_e8_math_${year}_main`,
          year,
          session: 'main',
        }
      : { kind: originKind };

  return {
    id,
    subjectId: 'math',
    type,
    chapterId,
    topicTag: `Temat ${id}`,
    prompt: `Treść zadania ${id}`,
    correctAnswer: 'A',
    explanation: `Wyjaśnienie ${id}`,
    hints: ['Podpowiedź 1', 'Podpowiedź 2', 'Podpowiedź 3'],
    maxPoints: type === 'open' ? 2 : 1,
    origin,
    year,
    session: year ? 'main' : undefined,
    examBadge: originKind === 'cke_official' ? buildExamBadge(origin) : undefined,
  };
}

const MATH_POOL: TaskDefinition[] = [
  makeTask('ch01-cke-2024-closed', 'math_ch01', 'abcd', 'cke_official', 2024),
  makeTask('ch01-cke-2025-closed', 'math_ch01', 'abcd', 'cke_official', 2025),
  makeTask('ch01-jasne-original', 'math_ch01', 'abcd', 'jasne_original'),
  makeTask('ch01-jasne-variant', 'math_ch01', 'numeric', 'jasne_cke_variant'),
  makeTask('ch01-cke-2024-open', 'math_ch01', 'open', 'cke_official', 2024),
  makeTask('ch01-jasne-open', 'math_ch01', 'open', 'jasne_original'),
  makeTask('ch04-cke-2023-closed', 'math_ch04', 'abcd', 'cke_official', 2023),
  makeTask('ch04-jasne-original', 'math_ch04', 'abcd', 'jasne_original'),
  makeTask('ch07-cke-2024-tf', 'math_ch07', 'true_false_multi', 'cke_official', 2024),
];

test('buildMiniExamSelection wybiera 5 zadań tylko z wybranego działu', () => {
  const selection = buildMiniExamSelection(MATH_POOL, {
    chapterId: 'math_ch01',
    length: 5,
    origin: 'all',
  });

  assert.equal(selection.tasks.length, 5);
  assert.equal(selection.availableCount, 6);
  assert.ok(selection.tasks.every((task) => task.chapterId === 'math_ch01'));
  assert.ok(selection.tasks.some((task) => task.type === 'open'));
});

test('buildMiniExamSelection respektuje filtr „Tylko prawdziwe CKE”', () => {
  const selection = buildMiniExamSelection(MATH_POOL, {
    chapterId: 'math_ch01',
    length: 5,
    origin: 'cke_official',
  });

  assert.equal(selection.availableCount, 3);
  assert.equal(selection.tasks.length, 3);
  assert.ok(selection.tasks.every((task) => task.origin?.kind === 'cke_official'));
});

test('buildMiniExamSelection zwraca dostępne zadania, gdy dział ma ich mniej niż 8', () => {
  const selection = buildMiniExamSelection(MATH_POOL, {
    chapterId: 'math_ch04',
    length: 8,
    origin: 'all',
  });

  assert.equal(selection.availableCount, 2);
  assert.deepEqual(selection.tasks.map((task) => task.id), [
    'ch04-cke-2023-closed',
    'ch04-jasne-original',
  ]);
});

test('selectMiniExamTasks nie mutuje puli i nie duplikuje zadań', () => {
  const before = MATH_POOL.map((task) => task.id);
  const selected = selectMiniExamTasks(MATH_POOL, 8);

  assert.deepEqual(MATH_POOL.map((task) => task.id), before);
  assert.equal(selected.length, 8);
  assert.equal(new Set(selected.map((task) => task.id)).size, selected.length);
});

test('filterTaskBank łączy origin, dział i rocznik operatorem AND', () => {
  assert.deepEqual(
    filterTaskBank(MATH_POOL, { origin: 'cke_official' }).map((task) => task.id),
    [
      'ch01-cke-2024-closed',
      'ch01-cke-2025-closed',
      'ch01-cke-2024-open',
      'ch04-cke-2023-closed',
      'ch07-cke-2024-tf',
    ]
  );

  assert.deepEqual(
    filterTaskBank(MATH_POOL, { chapterId: 'math_ch01', year: 2024 }).map((task) => task.id),
    ['ch01-cke-2024-closed', 'ch01-cke-2024-open']
  );

  assert.deepEqual(filterTaskBank(MATH_POOL, { origin: 'jasne_original', year: 2024 }), []);
});

test('collectAvailableYears zwraca roczniki CKE od najnowszego', () => {
  assert.deepEqual(collectAvailableYears(MATH_POOL), [2025, 2024, 2023]);
  assert.deepEqual(collectAvailableYears([]), []);
});

test('getTaskOriginLabel korzysta z odznaki CKE i rozróżnia źródła JASNE', () => {
  assert.equal(getTaskOriginLabel(MATH_POOL[0]), 'CKE 2024');
  assert.equal(getTaskOriginLabel(MATH_POOL[2]), 'Autorskie JASNE');
  assert.equal(getTaskOriginLabel(MATH_POOL[3]), 'Wariant JASNE');
});

test('lokalne arkusze CKE mają spójne metadane, odznaki i unikalne zadania', () => {
  const ids = new Set<string>();

  assert.deepEqual(
    CKE_MATH_SHEETS.map((sheet) => sheet.year),
    [2023, 2024, 2025]
  );

  for (const sheet of CKE_MATH_SHEETS) {
    assert.equal(sheet.taskCount, sheet.tasks.length);
    assert.equal(
      sheet.maxPoints,
      sheet.tasks.reduce((sum, task) => sum + (task.maxPoints ?? 1), 0)
    );
    assert.ok(sheet.tasks.length >= 5);

    for (const task of sheet.tasks) {
      assert.equal(ids.has(task.id), false, `Zduplikowane ID: ${task.id}`);
      ids.add(task.id);
      assert.equal(task.origin?.kind, 'cke_official');
      assert.equal(task.year, sheet.year);
      assert.equal(task.session, sheet.session);
      assert.equal(task.examBadge?.year, sheet.year);
      assert.equal(task.examBadge?.label, `CKE ${sheet.year}`);
      assert.equal(task.hints.length, 3);
      assert.ok(task.maxPoints === 1 || task.maxPoints === 2);
    }
  }
});

test('getTaskPoints i scoreOpenTaskEvaluation obsługują zadania otwarte za 3 pkt', () => {
  const open3pt: TaskDefinition = {
    ...makeTask('open-3pt', 'math_ch06', 'open', 'cke_official', 2025),
    maxPoints: 3,
  };
  const openDefault: TaskDefinition = {
    ...makeTask('open-default', 'math_ch01', 'open', 'jasne_original'),
    maxPoints: undefined,
  };

  assert.equal(getTaskPoints(open3pt), 3);
  assert.equal(getTaskPoints(openDefault), 2);
  assert.deepEqual(scoreOpenTaskEvaluation(2, getTaskPoints(open3pt)), {
    pointsEarned: 3,
    outcome: 'correct',
  });
  assert.deepEqual(scoreOpenTaskEvaluation(1, getTaskPoints(open3pt)), {
    pointsEarned: 1,
    outcome: 'partial',
  });
  assert.deepEqual(scoreOpenTaskEvaluation(0, getTaskPoints(open3pt)), {
    pointsEarned: 0,
    outcome: 'wrong',
  });
});

test('mergeCkeSheets daje pierwszeństwo pełniejszemu arkuszowi z chmury przy tym samym sheetId', () => {
  const local = [
    { id: 'cke_e8_math_2025_main', taskCount: 6 },
    { id: 'cke_e8_math_2024_main', taskCount: 6 },
  ];
  const remote = [
    {
      id: 'cke_e8_math_2025_main',
      taskCount: 21,
      taskIds: Array.from({ length: 21 }, (_, idx) => `t-${idx}`),
    },
    {
      id: 'cke_e8_math_2024_main',
      taskCount: 4,
      taskIds: ['t-1', 't-2', 't-3', 't-4'],
    },
    {
      id: 'cke_e8_math_2022_main',
      taskCount: 19,
      taskIds: Array.from({ length: 19 }, (_, idx) => `t22-${idx}`),
    },
  ];

  const merged = mergeCkeSheets(local, remote);
  assert.deepEqual(merged.localSheets.map((s) => s.id), ['cke_e8_math_2024_main']);
  assert.deepEqual(merged.remoteSheets.map((s) => s.id), [
    'cke_e8_math_2025_main',
    'cke_e8_math_2022_main',
  ]);
});

test('MATH_MINI_EXAM_TASKS mają przypisane chapterId do filtrowania po działach', () => {
  assert.equal(MATH_MINI_EXAM_TASKS.length, 5);
  for (const task of MATH_MINI_EXAM_TASKS) {
    assert.match(task.chapterId ?? '', /^math_ch0[1-7]$/);
  }
});
