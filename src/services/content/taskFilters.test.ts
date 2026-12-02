import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import {
  applyTaskFilter,
  contentRegistry,
  SUBJECT_CHAPTERS,
} from './contentRegistry';
import {
  mapRemoteTaskToTaskDefinition,
  type RemoteChapterPack,
  type RemoteTaskRecord,
} from '../../types/contentPacks';
import type { SubjectId, TaskDefinition, TaskFilter } from '../../types/domain';
import { contentPackService } from './contentPackService';

const ContentRegistry = contentRegistry.constructor as new () => typeof contentRegistry;

function makeTask(
  id: string,
  subjectId: SubjectId,
  chapterId: string,
  lessonIds: string[],
  overrides: Partial<RemoteTaskRecord> = {}
): RemoteTaskRecord {
  return {
    id,
    subjectId,
    kind: 'single_choice',
    origin: { kind: 'jasne_original' },
    taxonomy: { primaryChapterId: chapterId, lessonIds, skillTags: ['test-tag'] },
    difficulty: 2,
    maxPoints: 1,
    estimatedSec: 60,
    examEligible: true,
    lessonEligible: true,
    shuffleOptions: false,
    prompt: 'Wybierz poprawną odpowiedź.',
    options: [{ id: 'A', label: 'Odpowiedź A' }, { id: 'B', label: 'Odpowiedź B' }],
    correctAnswer: 'A',
    staticHints: [],
    allowAiTutorHint: false,
    explanation: { steps: [], finalAnswerDisplay: 'A' },
    status: 'active',
    version: 2,
    ...overrides,
  };
}

function makePack(chapterId: string, subjectId: SubjectId, tasks: RemoteTaskRecord[]): RemoteChapterPack {
  return {
    schemaVersion: 1,
    packVersion: 2,
    packId: chapterId,
    subjectId,
    chapterId,
    updatedAt: '2026-11-25T16:00:00Z',
    taskCount: tasks.length,
    tasks,
  };
}

async function loadRegistry(...packs: RemoteChapterPack[]) {
  const registry = new ContentRegistry();
  const chapters = mock.method(contentPackService, 'loadChapterPack', async (id: string) => (
    packs.find((pack) => pack.chapterId === id) ?? null
  ));
  const sheets = mock.method(contentPackService, 'loadCkeSheetsPack', async () => null);
  try {
    for (const subjectId of new Set(packs.map((pack) => pack.subjectId))) {
      await registry.ensureSubjectLoaded(subjectId);
      assert.equal(registry.getSubjectError(subjectId), undefined);
      assert.equal(registry.isSubjectLoaded(subjectId), true);
    }
    return registry;
  } finally {
    sheets.mock.restore();
    chapters.mock.restore();
  }
}

const cke2024 = makeTask('cke-e8-math-2024-main-t15', 'math', 'math_ch04', [], {
  origin: { kind: 'cke_official', sheetId: 'cke_e8_math_2024_main', year: 2024, session: 'main', taskNumber: 15 },
  maxPoints: 2,
});
const cke2025Additional = makeTask('cke-e8-math-2025-additional-t3', 'math', 'math_ch01', [], {
  origin: { kind: 'cke_official', sheetId: 'cke_e8_math_2025_additional', year: 2025, session: 'additional', taskNumber: 3 },
});
const jasneVariant = makeTask('jasne-variant-1', 'math', 'math_ch01', [], {
  origin: { kind: 'jasne_cke_variant', inspiredByTaskId: 'cke-e8-math-2025-additional-t3' },
});
const jasneOriginalCh01 = makeTask('jasne-original-1', 'math', 'math_ch01', [], {
  origin: { kind: 'jasne_original' },
});
const jasneOriginalCh03 = makeTask('jasne-original-2', 'math', 'math_ch03', [], {
  origin: { kind: 'jasne_original' },
});

const MATH_TASK_FIXTURES = [cke2024, cke2025Additional, jasneVariant, jasneOriginalCh01, jasneOriginalCh03];

function mappedTasks(): TaskDefinition[] {
  return MATH_TASK_FIXTURES.map(mapRemoteTaskToTaskDefinition);
}

test('mapRemoteTaskToTaskDefinition zachowuje origin, chapterId, rok, sesję, maxPoints i buduje odznakę CKE', () => {
  const mapped = mapRemoteTaskToTaskDefinition(cke2024);

  assert.deepEqual(mapped.origin, {
    kind: 'cke_official',
    sheetId: 'cke_e8_math_2024_main',
    year: 2024,
    session: 'main',
    taskNumber: 15,
  });
  assert.equal(mapped.chapterId, 'math_ch04');
  assert.equal(mapped.year, 2024);
  assert.equal(mapped.session, 'main');
  assert.equal(mapped.maxPoints, 2);
  assert.deepEqual(mapped.examBadge, { label: 'CKE 2024', year: 2024, session: 'main' });

  // 100% kompatybilność wsteczna: bazowe pola zadania treningowego pozostają nienaruszone
  const training = mapRemoteTaskToTaskDefinition(jasneOriginalCh01);
  assert.deepEqual(training.origin, { kind: 'jasne_original' });
  assert.equal(training.chapterId, 'math_ch01');
  assert.equal(training.year, undefined);
  assert.equal(training.session, undefined);
  assert.equal(training.examBadge, undefined);
  assert.equal(training.type, 'abcd');
  assert.equal(training.prompt, 'Wybierz poprawną odpowiedź.');
  assert.equal(training.explanation, 'A');
});

test('applyTaskFilter bez filtrów zwraca wszystkie zadania w niezmienionej kolejności', () => {
  const tasks = mappedTasks();
  const emptyFilter: TaskFilter = {};
  assert.deepEqual(applyTaskFilter(tasks, emptyFilter).map((t) => t.id), tasks.map((t) => t.id));
});

test('applyTaskFilter filtruje po pochodzeniu (tylko prawdziwe CKE)', () => {
  const result = applyTaskFilter(mappedTasks(), { origin: 'cke_official' });
  assert.deepEqual(result.map((t) => t.id), [cke2024.id, cke2025Additional.id]);
});

test('applyTaskFilter filtruje po dziale (chapterId)', () => {
  const result = applyTaskFilter(mappedTasks(), { chapterId: 'math_ch01' });
  assert.deepEqual(result.map((t) => t.id), [cke2025Additional.id, jasneVariant.id, jasneOriginalCh01.id]);
});

test('applyTaskFilter filtruje po roku CKE — wariant inspirowany danym rokiem nie wchodzi do wyniku', () => {
  const result = applyTaskFilter(mappedTasks(), { year: 2025 });
  assert.deepEqual(result.map((t) => t.id), [cke2025Additional.id]);

  const result2024 = applyTaskFilter(mappedTasks(), { year: 2024 });
  assert.deepEqual(result2024.map((t) => t.id), [cke2024.id]);
});

test('applyTaskFilter łączy filtry operatorem AND', () => {
  const result = applyTaskFilter(mappedTasks(), {
    origin: 'cke_official',
    chapterId: 'math_ch01',
    year: 2025,
  });
  assert.deepEqual(result.map((t) => t.id), [cke2025Additional.id]);

  const empty = applyTaskFilter(mappedTasks(), {
    origin: 'jasne_original',
    year: 2024,
  });
  assert.deepEqual(empty, []);
});

test('getFilteredTasks(subjectId, filter) używa puli zadań danego przedmiotu z rejestru', async () => {
  const registry = await loadRegistry(
    makePack('math_ch01', 'math', [cke2025Additional, jasneVariant, jasneOriginalCh01]),
    makePack('math_ch03', 'math', [jasneOriginalCh03]),
    makePack('math_ch04', 'math', [cke2024])
  );

  assert.deepEqual(
    registry.getFilteredTasks('math', {}).map((t) => t.id),
    [cke2025Additional.id, jasneVariant.id, jasneOriginalCh01.id, jasneOriginalCh03.id, cke2024.id]
  );
  assert.deepEqual(
    registry.getFilteredTasks('math', { origin: 'cke_official' }).map((t) => t.id),
    [cke2025Additional.id, cke2024.id]
  );
  assert.deepEqual(
    registry.getFilteredTasks('math', { chapterId: 'math_ch03' }).map((t) => t.id),
    [jasneOriginalCh03.id]
  );

  // Przedmiot bez wczytanych paczek ma pustą pulę zadań
  assert.deepEqual(registry.getFilteredTasks('polish', {}), []);
  assert.deepEqual(SUBJECT_CHAPTERS.math.length, 7);
});

test('mapRemoteTaskToTaskDefinition i applyTaskFilter obsługują origin.occurrences oraz odrzucają błędną sesję', () => {
  const fromOccurrence: RemoteTaskRecord = {
    ...cke2024,
    id: 'math_cke_occ_2024',
    origin: {
      kind: 'cke_official',
      occurrences: [{ sheetId: 'cke_math_2024_may', taskNumber: 4 }],
    },
  };
  const typoSession: RemoteTaskRecord = {
    ...cke2024,
    id: 'math_cke_typo',
    origin: { kind: 'cke_official', year: 2024, session: 'typo' as unknown as 'main' },
  };

  const mappedOcc = mapRemoteTaskToTaskDefinition(fromOccurrence);
  assert.equal(mappedOcc.year, 2024);
  assert.equal(mappedOcc.examBadge?.label, 'CKE 2024');
  assert.deepEqual(applyTaskFilter([mappedOcc], { year: 2024 }).map((t) => t.id), ['math_cke_occ_2024']);

  const mappedTypo = mapRemoteTaskToTaskDefinition(typoSession);
  assert.equal(mappedTypo.examBadge, undefined);
  assert.equal(applyTaskFilter([mappedOcc], undefined as unknown as TaskFilter).length, 1);
});
