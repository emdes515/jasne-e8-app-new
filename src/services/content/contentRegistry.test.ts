import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import { MATH_MINI_EXAM_TASKS } from '../../data/mathExamMock';
import { MATH_LESSON_1_1 } from '../../data/mathLessonMock';
import { ALL_TASKS_BY_ID } from '../../data/mathExamMock';
import { POLISH_LEKTURY_PASSPORTS } from '../../data/polishLekturyPassports';
import type {
  RemoteChapterPack,
  RemoteCkeSheet,
  RemoteCkeSheetsPack,
  RemoteTaskRecord,
} from '../../types/contentPacks';
import type { ActiveTaskSession, SubjectId } from '../../types/domain';
import { createInitialAppState } from '../storage/localStateRepo';
import { contentPackService } from './contentPackService';
import { contentRegistry, SUBJECT_CHAPTERS } from './contentRegistry';

const ContentRegistry = contentRegistry.constructor as new () => typeof contentRegistry;

test('Po błędzie pobierania lekcje, powtórki i egzamin korzystają z tych samych 96 zadań PL i EN', async () => {
  const registry = new ContentRegistry();
  const chapters = mock.method(contentPackService, 'loadChapterPack', async () => {
    throw new Error('HTTP 402');
  });
  const sheets = mock.method(contentPackService, 'loadCkeSheetsPack', async () => null);
  const ids = new Set<string>();
  const answers = new Set<string>();
  try {
    for (const subject of ['polish', 'english'] as const) {
      await registry.ensureSubjectLoaded(subject);
      for (const { chapterId } of SUBJECT_CHAPTERS[subject]) {
        const [lesson] = registry.getLessonsForChapter(subject, chapterId);
        assert.equal(lesson.theory.length, 4);
        const tasks = registry.getFilteredTasks(subject, { chapterId });
        assert.ok(tasks.length >= 5, `${chapterId}: co najmniej 5 zadań, znaleziono ${tasks.length}`);
        assert.deepEqual(tasks, lesson.tasks);
        for (const task of tasks) {
          ids.add(task.id);
          assert.equal(registry.getTaskById(task.id), task);
          assert.equal(task.subjectId, subject);
          if (task.type === 'open') {
            assert.ok(task.writingRubric, `${task.id}: zadanie otwarte bez rubryki pisemnej`);
            continue;
          }
          const key = String(task.correctAnswer);
          if (task.type === 'true_false_multi') {
            assert.equal(key.length, task.statements?.length);
            assert.equal(task.explanation.replace(/[^PF]/g, ''), key);
          } else {
            assert.ok(task.options?.some((option) => option.id === key[0]));
            if (task.type === 'choice_with_reason' || task.type === 'dual_choice') {
              assert.ok(task.reasons?.some((reason) => reason.id === key[1]));
            } else {
              assert.equal(task.type, 'abcd');
              answers.add(key);
            }
            assert.ok(task.explanation.startsWith(key + ' —'));
          }
        }
      }
    }
    assert.equal(ids.size, 96);
    assert.deepEqual([...answers].sort(), ['A', 'B', 'C', 'D']);
    const savedId = 'local:eng_ch01:check';
    assert.equal(registry.getTaskById(savedId)?.subjectId, 'english');
    assert.ok(!ids.has(savedId));
    assert.equal(registry.getLessonById('lesson:e1.1')?.tasks.length, 6);
  } finally {
    sheets.mock.restore();
    chapters.mock.restore();
  }
});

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
    taxonomy: { primaryChapterId: chapterId, lessonIds, skillTags: ['czytanie-ze_zrozumieniem'] },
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

test('Każdy przedmiot ma pełną, kolejno numerowaną listę działów z unikatowymi identyfikatorami', () => {
  const expected = [
    { subjectId: 'math', prefix: 'math', count: 7 },
    { subjectId: 'polish', prefix: 'pol', count: 7 },
    { subjectId: 'english', prefix: 'eng', count: 6 },
  ] as const;
  assert.deepEqual(Object.keys(SUBJECT_CHAPTERS).sort(), ['english', 'math', 'polish']);
  const chapterIds = new Set<string>();
  for (const { subjectId, prefix, count } of expected) {
    const chapters = SUBJECT_CHAPTERS[subjectId];
    assert.equal(chapters.length, count, subjectId);
    chapters.forEach((chapter, index) => {
      assert.equal(chapter.subjectId, subjectId);
      assert.equal(chapter.chapterNumber, index + 1);
      assert.equal(chapter.chapterId, `${prefix}_ch${String(index + 1).padStart(2, '0')}`);
      assert.ok(chapter.title.trim());
      assert.ok(chapter.subtitle.trim());
      assert.ok(!chapterIds.has(chapter.chapterId));
      chapterIds.add(chapter.chapterId);
    });
  }
});

test('Paczka tworzy uporządkowane lekcje, przypisuje zadania i buduje teorię z danych zadania', async () => {
  const chapterId = 'pol_ch04';
  const first = makeTask('pol-first', 'polish', chapterId, ['lesson:p4.10', 'lesson:p4.2'], {
    estimatedSec: 180,
    staticHints: [{ level: 1, title: 'Wskazówka', body: 'Przeczytaj fragment.' }],
    explanation: { steps: ['Przeczytaj polecenie.', 'Wskaż właściwy fragment.'], finalAnswerDisplay: 'A' },
  });
  const second = makeTask('pol-second', 'polish', chapterId, ['lesson:p4.2'], { estimatedSec: 120 });
  const unassigned = makeTask('pol-unassigned', 'polish', chapterId, []);
  const examOnly = makeTask('pol-exam', 'polish', chapterId, ['lesson:p4.3'], { lessonEligible: false });
  const registry = await loadRegistry(makePack(chapterId, 'polish', [first, second, unassigned, examOnly]));

  const lessons = registry.getLessonsForChapter('polish', chapterId);
  assert.deepEqual(lessons.map((lesson) => lesson.id), ['lesson:4.1', 'lesson:p4.2', 'lesson:p4.10']);
  assert.deepEqual(lessons.map((lesson) => lesson.tasks.map((task) => task.id)), [
    [unassigned.id], [first.id, second.id], [first.id],
  ]);
  assert.deepEqual(registry.getLessonsForSubject('polish'), lessons);
  assert.deepEqual(registry.getLessonsForChapter('polish', 'pol_ch05'), []);
  assert.equal(registry.getChapterTaskCount(chapterId), 4);
  assert.equal(registry.getTaskById(examOnly.id)?.id, examOnly.id);
  assert.equal(registry.getLessonById('lesson:p4.3'), undefined);

  const [, lesson] = lessons;
  assert.equal(registry.getLessonById(lesson.id), lesson);
  assert.equal(lesson.nodeNumber, '4.2');
  assert.equal(lesson.subjectId, 'polish');
  assert.equal(lesson.chapterNumber, 4);
  assert.equal(lesson.chapterTitle, SUBJECT_CHAPTERS.polish[3].title);
  assert.equal(lesson.title, 'Czytanie ze zrozumieniem');
  assert.equal(lesson.subtitle, '2 zadań, ok. 5 min');
  assert.deepEqual(lesson.theory.map((card) => card.id), ['essence', 'formulas', 'example', 'trap']);
  assert.equal(
    lesson.theory[0].bullets?.some((b) => b.includes('Czytanie ze zrozumieniem')),
    true
  );
  assert.equal(
    lesson.theory[0].bullets?.some((b) => b.includes('Przeczytaj fragment.')),
    true
  );
  assert.deepEqual(lesson.theory[2].steps, [
    { stepNumber: 1, title: 'Krok 1', content: 'Przeczytaj polecenie.' },
    { stepNumber: 2, title: 'Krok 2', content: 'Wskaż właściwy fragment.' },
  ]);
});

test('Paczka matematyki zachowuje kanoniczną lekcję startową i dodaje nową lekcję', async () => {
  const chapterId = 'math_ch01';
  const canonical = makeTask('math-existing', 'math', chapterId, [MATH_LESSON_1_1.id]);
  const generated = makeTask('math-new', 'math', chapterId, ['lesson:1.4']);
  const registry = await loadRegistry(makePack(chapterId, 'math', [canonical, generated]));
  const lessons = registry.getLessonsForChapter('math', chapterId);

  assert.equal(lessons[0], MATH_LESSON_1_1);
  assert.equal(lessons[1]?.id, 'lesson:1.4');
  assert.deepEqual(lessons[1]?.tasks.map((task) => task.id), [generated.id]);
  assert.equal(registry.getTaskById(canonical.id)?.id, canonical.id);
});

test('Mini egzamin łączy działy jednego przedmiotu i wybiera cztery zadania zamknięte oraz jedno otwarte', async () => {
  const closed = Array.from({ length: 8 }, (_, index) =>
    index < 5
      ? makeTask(`eng-closed-${index}`, 'english', 'eng_ch01', ['lesson:e1.1'])
      : makeTask(`eng-closed-${index}`, 'english', 'eng_ch02', ['lesson:e2.1'])
  );
  const open = makeTask('eng-open', 'english', 'eng_ch02', ['lesson:e2.1'], {
    kind: 'open_proof', correctAnswer: 'Przykładowa odpowiedź', options: undefined,
  });
  const polish = makeTask('pol-only', 'polish', 'pol_ch01', ['lesson:p1.1']);
  const registry = await loadRegistry(
    makePack('eng_ch01', 'english', closed.slice(0, 5)),
    makePack('eng_ch02', 'english', [...closed.slice(5), open]),
    makePack('pol_ch01', 'polish', [polish])
  );

  const selected = registry.getMiniExamTasksForSubject('english');
  assert.deepEqual(selected.map((task) => task.id), [
    closed[0].id, closed[2].id, closed[4].id, closed[6].id, open.id,
  ]);
  assert.deepEqual(selected.map((task) => task.type), ['abcd', 'abcd', 'abcd', 'abcd', 'open']);
  assert.ok(selected.every((task) => task.subjectId === 'english'));
  assert.deepEqual(registry.getMiniExamTasksForSubject('polish').map((task) => task.id), [polish.id]);
});

test('Mini egzamin uzupełnia piąte miejsce zadaniem zamkniętym i używa puli awaryjnej matematyki', async () => {
  const closed = Array.from({ length: 5 }, (_, index) =>
    makeTask(`pol-closed-${index}`, 'polish', 'pol_ch01', ['lesson:p1.1'])
  );
  const math = makeTask('math-small', 'math', 'math_ch02', ['lesson:2.1']);
  const registry = await loadRegistry(
    makePack('pol_ch01', 'polish', closed),
    makePack('math_ch02', 'math', [math])
  );
  assert.deepEqual(registry.getMiniExamTasksForSubject('polish').map((task) => task.id), closed.map((task) => task.id));
  assert.deepEqual(registry.getMiniExamTasksForSubject('math'), MATH_MINI_EXAM_TASKS);
  assert.deepEqual(registry.getMiniExamTasksForSubject('english'), []);
});

test('Rekomendacja wznawia teorię lub sesję i wybiera kolejną lekcję danego przedmiotu', async () => {
  const chapterId = 'eng_ch01';
  const ids = ['lesson:e1.1', 'lesson:e1.2', 'lesson:e1.3', 'lesson:e1.4'];
  const registry = await loadRegistry(makePack(chapterId, 'english', ids.map((id) =>
    makeTask(`task-${id}`, 'english', chapterId, [id])
  )));
  const [first, second, third, fourth] = ids;
  const session: ActiveTaskSession = {
    sessionId: 'sesja-testowa',
    source: 'lesson',
    contentId: third,
    subjectId: 'english',
    title: 'Lekcja testowa',
    taskIds: [`task-${third}`],
    currentIndex: 0,
    answers: {},
    comboCount: 0,
    lastAnsweredAt: null,
    interruptedByZeroHearts: false,
  };
  const initial = createInitialAppState();
  const recommend = (state: typeof initial) => registry.getRecommendedLesson(state, 'english').id;
  const withProgress = { ...initial, completedLessonIds: [first] };
  const withSaved = { ...withProgress, pausedLessons: { [second]: { ...session, contentId: second } } };
  const withActive = { ...withSaved, activeSession: session };

  assert.equal(recommend(initial), first);
  assert.equal(recommend(withProgress), second);
  assert.equal(recommend({ ...withProgress, pausedLessonSession: session }), third);
  assert.equal(recommend({ ...withProgress, theoryCards: { [fourth]: 'essence' } }), fourth);
  assert.equal(recommend({ ...withSaved, completedLessonIds: [first, second] }), second);
  assert.equal(recommend(withActive), third);
  assert.equal(recommend({ ...withActive, openTheory: { lessonId: fourth, review: false } }), fourth);
  assert.equal(recommend({ ...withActive, openTheory: { lessonId: MATH_LESSON_1_1.id, review: false } }), third);
  assert.equal(recommend({ ...withSaved, activeSession: { ...session, source: 'bank' } }), second);
  assert.equal(recommend({ ...initial, completedLessonIds: ids }), first);
  assert.equal(registry.getRecommendedLesson(initial, 'polish'), MATH_LESSON_1_1);
});

test('Polskie działy lekturowe (pol_ch01..03) grupują zadania w Paszporty Lektur bez gubienia zadań', async () => {
  const kamienie1 = makeTask('pol-kam-1', 'polish', 'pol_ch01', ['lesson:p1.1'], {
    taxonomy: { primaryChapterId: 'pol_ch01', lessonIds: ['lesson:p1.1'], skillTags: ['Kamienie na szaniec'] },
  });
  const kamienie2 = makeTask('pol-kam-2', 'polish', 'pol_ch01', ['lesson:p1.2'], {
    taxonomy: { primaryChapterId: 'pol_ch01', lessonIds: ['lesson:p1.2'], skillTags: ['kamienie_na_szaniec'] },
  });
  const malyKsiaze = makeTask('pol-mk-1', 'polish', 'pol_ch01', ['lesson:p1.1'], {
    taxonomy: { primaryChapterId: 'pol_ch01', lessonIds: ['lesson:p1.1'], skillTags: ['maly-ksiaze'] },
  });
  const unmapped = makeTask('pol-other-1', 'polish', 'pol_ch01', ['lesson:p1.9'], {
    taxonomy: { primaryChapterId: 'pol_ch01', lessonIds: ['lesson:p1.9'], skillTags: ['motyw_ogolny'] },
  });
  const examOnly = makeTask('pol-exam-only', 'polish', 'pol_ch01', ['lesson:p1.1'], {
    lessonEligible: false,
    taxonomy: { primaryChapterId: 'pol_ch01', lessonIds: ['lesson:p1.1'], skillTags: ['opowiesc_wigilijna'] },
  });

  const registry = await loadRegistry(
    makePack('pol_ch01', 'polish', [kamienie1, kamienie2, malyKsiaze, unmapped, examOnly])
  );

  const lessons = registry.getLessonsForChapter('polish', 'pol_ch01');
  assert.deepEqual(
    lessons.map((l) => l.id),
    ['pol_lektura_kamienie_na_szaniec', 'pol_lektura_maly_ksiaze', 'pol_ch01_inne']
  );
  assert.deepEqual(lessons.map((l) => l.nodeNumber), ['1.1', '1.2', '1.3']);
  assert.deepEqual(lessons[0].tasks.map((t) => t.id), [kamienie1.id, kamienie2.id]);
  assert.deepEqual(lessons[1].tasks.map((t) => t.id), [malyKsiaze.id]);
  assert.deepEqual(lessons[2].tasks.map((t) => t.id), [unmapped.id]);

  // Wszystkie zadania kwalifikujące się do lekcji trafiły do lekcji (0 zgubionych zadań), a examOnly pozostaje w rejestrze
  const lessonTaskIds = new Set(lessons.flatMap((l) => l.tasks.map((t) => t.id)));
  assert.equal(lessonTaskIds.size, 4);
  assert.equal(registry.getChapterTaskCount('pol_ch01'), 5);
  assert.equal(registry.getTaskById(examOnly.id)?.id, examOnly.id);
  assert.equal(registry.getLessonById('pol_lektura_opowiesc_wigilijna'), undefined);
});

test('Zadanie z tagami dwóch lektur nie duplikuje się w pol_ch02 i działa poprawnie w pol_ch03', async () => {
  const dualTag = makeTask('pol-dual-1', 'polish', 'pol_ch02', ['lesson:p2.1'], {
    taxonomy: { primaryChapterId: 'pol_ch02', lessonIds: ['lesson:p2.1'], skillTags: ['Pan Tadeusz', 'Dziady cz. II'] },
  });
  const balladyna = makeTask('pol-bal-1', 'polish', 'pol_ch02', ['lesson:p2.2'], {
    taxonomy: { primaryChapterId: 'pol_ch02', lessonIds: ['lesson:p2.2'], skillTags: ['balladyna'] },
  });
  const mity = makeTask('pol-mit-1', 'polish', 'pol_ch03', ['lesson:p3.1'], {
    taxonomy: { primaryChapterId: 'pol_ch03', lessonIds: ['lesson:p3.1'], skillTags: ['mity_greckie'] },
  });
  const ch3Other = makeTask('pol-ch3-other', 'polish', 'pol_ch03', ['lesson:p3.2'], {
    taxonomy: { primaryChapterId: 'pol_ch03', lessonIds: ['lesson:p3.2'], skillTags: ['inne_motywy'] },
  });

  const registry = await loadRegistry(
    makePack('pol_ch02', 'polish', [dualTag, balladyna]),
    makePack('pol_ch03', 'polish', [mity, ch3Other])
  );

  const ch2Lessons = registry.getLessonsForChapter('polish', 'pol_ch02');
  const ch2AssignedIds = ch2Lessons.flatMap((l) => l.tasks.map((t) => t.id));
  assert.equal(ch2AssignedIds.filter((id) => id === dualTag.id).length, 1);
  assert.equal(ch2AssignedIds.length, 2);

  const ch3Lessons = registry.getLessonsForChapter('polish', 'pol_ch03');
  assert.deepEqual(
    ch3Lessons.map((l) => l.id),
    ['pol_lektura_mity_greckie', 'pol_ch03_inne']
  );
  assert.deepEqual(ch3Lessons[0].tasks.map((t) => t.id), [mity.id]);
  assert.deepEqual(ch3Lessons[1].tasks.map((t) => t.id), [ch3Other.id]);
});

test('Wszystkie Paszporty Lektur E8 mają unikatowe ID, 4 karty Bento i brak matematycznych wrapperów \\text{}', () => {
  assert.equal(POLISH_LEKTURY_PASSPORTS.length, 13);
  const ids = new Set<string>();

  for (const passport of POLISH_LEKTURY_PASSPORTS) {
    assert.ok(!ids.has(passport.id), `Duplikat ID: ${passport.id}`);
    ids.add(passport.id);
    assert.ok(['pol_ch01', 'pol_ch02', 'pol_ch03'].includes(passport.chapterId));
    assert.deepEqual(passport.theory.map((c) => c.id), ['essence', 'formulas', 'example', 'trap']);

    const serialized = JSON.stringify(passport.theory);
    assert.equal(serialized.includes('\\text{'), false, `Znaleziono \\text{} w ${passport.id}`);
  }
});

test('ContentRegistry sortuje arkusze deterministycznie i pomija szkice oraz arkusze bez rozstrzygniętych zadań', async () => {
  const registry = new ContentRegistry();
  const t2025 = makeTask('cloud_t_2025', 'math', 'math_ch01', ['lesson:1.4']);
  const t2024 = makeTask('cloud_t_2024', 'math', 'math_ch01', ['lesson:1.4']);
  const pack = makePack('math_ch01', 'math', [t2025, t2024]);

  const makeSheet = (overrides: Partial<RemoteCkeSheet>): RemoteCkeSheet => ({
    id: 'sheet-default',
    sheetCode: 'OMAP-100-2505',
    subjectId: 'math',
    year: 2025,
    session: 'maj',
    title: 'TEOMAP 100 z 265',
    durationMinutes: 100,
    maxPoints: 25,
    taskIds: [t2025.id],
    taskCount: 1,
    status: 'published',
    updatedAt: '2026-11-25T16:00:00Z',
    ...overrides,
  });

  const sheetsPack: RemoteCkeSheetsPack = {
    schemaVersion: 1,
    packVersion: 3,
    packId: 'cke_sheets_math',
    subjectId: 'math',
    updatedAt: '2026-11-25T16:00:00Z',
    sheetCount: 6,
    sheets: [
      makeSheet({ id: 'sheet-2024-main', year: 2024, session: 'main', taskIds: [t2024.id] }),
      makeSheet({ id: 'sheet-2025-mock', year: 2025, session: 'probny', taskIds: [t2025.id] }),
      makeSheet({ id: 'sheet-2025-add', year: 2025, session: 'czerwiec', taskIds: [t2025.id] }),
      makeSheet({ id: 'sheet-2025-main', year: 2025, session: 'maj', taskIds: [t2025.id] }),
      makeSheet({ id: 'sheet-draft', year: 2026, session: 'main', status: 'draft', taskIds: [t2025.id] }),
      makeSheet({ id: 'sheet-empty-tasks', year: 2026, session: 'main', taskIds: ['missing_task_id'] }),
    ],
  };

  const chapterMock = mock.method(contentPackService, 'loadChapterPack', async (id: string) =>
    id === 'math_ch01' ? pack : null
  );
  const sheetMock = mock.method(contentPackService, 'loadCkeSheetsPack', async () => sheetsPack);

  try {
    await registry.ensureSubjectLoaded('math');
    const sheets = registry.getCkeSheetsForSubject('math');
    assert.deepEqual(
      sheets.map((s) => s.id),
      ['sheet-2025-main', 'sheet-2025-add', 'sheet-2025-mock', 'sheet-2024-main']
    );
  } finally {
    sheetMock.mock.restore();
    chapterMock.mock.restore();
  }
});

test('refreshSubject wymusza sprawdzenie manifestu (forceManifest=true) i czyści błąd po udanym ponowieniu', async () => {
  const registry = new ContentRegistry();
  const t1 = makeTask('cloud_ref_1', 'english', 'eng_ch01', ['lesson:e1.1']);
  const pack = makePack('eng_ch01', 'english', [t1]);
  const forceFlags: boolean[] = [];
  let shouldFail = true;

  const chapterMock = mock.method(
    contentPackService,
    'loadChapterPack',
    async (id: string, force?: boolean) => {
      if (id === 'eng_ch01') forceFlags.push(Boolean(force));
      if (shouldFail) throw new Error('Błąd sieci');
      return id === 'eng_ch01' ? pack : null;
    }
  );
  const sheetMock = mock.method(
    contentPackService,
    'loadCkeSheetsPack',
    async (_sub: SubjectId, force?: boolean) => {
      forceFlags.push(Boolean(force));
      if (shouldFail) throw new Error('Błąd sieci');
      return {
        schemaVersion: 1,
        packVersion: 1,
        packId: 'cke_sheets_english',
        subjectId: 'english',
        updatedAt: '2026-11-25T16:00:00Z',
        sheetCount: 1,
        sheets: [
          {
            id: 'cke_e8_eng_2025_main',
            sheetCode: 'OJAP-100-2505',
            subjectId: 'english',
            year: 2025,
            session: 'maj',
            title: 'Angielski 2025',
            durationMinutes: 90,
            maxPoints: 55,
            taskIds: [t1.id],
            taskCount: 1,
            status: 'published',
            updatedAt: '2026-11-25T16:00:00Z',
          },
        ],
      };
    }
  );

  try {
    await registry.ensureSubjectLoaded('english');
    assert.equal(registry.getSubjectError('english'), 'Błąd sieci');
    assert.equal(registry.getCkeSheetsForSubject('english').length, 0);

    shouldFail = false;
    await registry.refreshSubject('english');
    assert.equal(registry.getSubjectError('english'), undefined);
    assert.equal(registry.getCkeSheetsForSubject('english').length, 1);
    assert.ok(forceFlags.includes(true));
  } finally {
    sheetMock.mock.restore();
    chapterMock.mock.restore();
  }
});

test('ContentRegistry nie dopuszcza arkusza chmurowego opartego wyłącznie o lokalne mocki ALL_TASKS_BY_ID', async () => {
  const registry = new ContentRegistry();
  const localOnlyTaskId = Object.keys(ALL_TASKS_BY_ID)[0];
  assert.ok(localOnlyTaskId, 'Powinno istnieć lokalne zadanie mockowe');

  const sheetsPack: RemoteCkeSheetsPack = {
    schemaVersion: 1,
    packVersion: 1,
    packId: 'cke_sheets_math',
    subjectId: 'math',
    updatedAt: '2026-12-01T12:00:00Z',
    sheetCount: 1,
    sheets: [
      {
        id: 'sheet-local-mock-only',
        sheetCode: 'OMAP-100-2505',
        subjectId: 'math',
        year: 2025,
        session: 'maj',
        title: 'Matematyka 2025',
        durationMinutes: 100,
        maxPoints: 25,
        taskIds: [localOnlyTaskId],
        taskCount: 1,
        status: 'published',
        updatedAt: '2026-12-01T12:00:00Z',
      },
    ],
  };

  const chapterMock = mock.method(contentPackService, 'loadChapterPack', async () => null);
  const sheetMock = mock.method(contentPackService, 'loadCkeSheetsPack', async () => sheetsPack);

  try {
    await registry.ensureSubjectLoaded('math');
    assert.equal(registry.getCkeSheetsForSubject('math').length, 0);
    assert.equal(registry.getResolvedTasksForSheet(sheetsPack.sheets[0]).length, 0);
  } finally {
    sheetMock.mock.restore();
    chapterMock.mock.restore();
  }
});

test('refreshSubject(force=true) wywołany w trakcie trwającego ensureSubjectLoaded ponawia ładowanie z forceManifest=true', async () => {
  const registry = new ContentRegistry();
  const seenForceFlags: boolean[] = [];
  let releaseFirstLoad: () => void = () => {};
  let callIndex = 0;

  const chapterMock = mock.method(
    contentPackService,
    'loadChapterPack',
    async () => null
  );
  const sheetMock = mock.method(
    contentPackService,
    'loadCkeSheetsPack',
    async (_sub: SubjectId, force?: boolean) => {
      seenForceFlags.push(Boolean(force));
      callIndex += 1;
      if (callIndex === 1) {
        await new Promise<void>((resolve) => {
          releaseFirstLoad = resolve;
        });
      }
      return null;
    }
  );

  try {
    const firstPromise = registry.ensureSubjectLoaded('polish');
    const forcePromise = registry.refreshSubject('polish');
    releaseFirstLoad();
    await Promise.all([firstPromise, forcePromise]);

    assert.deepEqual(seenForceFlags, [false, true]);
  } finally {
    sheetMock.mock.restore();
    chapterMock.mock.restore();
  }
});
