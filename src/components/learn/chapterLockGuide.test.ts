import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatLockGuideSummary,
  formatRemainingMissions,
  resolveChapterLockGuide,
  type LockGuideChapter,
} from './chapterLockGuide';

const SAMPLE_CHAPTERS: readonly LockGuideChapter[] = [
  {
    chapterId: 'math_ch01',
    chapterNumber: 1,
    title: 'Liczby i ułamki',
    lessons: [
      { id: 'lesson:1.1', title: 'Ułamki zwykłe i dziesiętne' },
      { id: 'lesson:1.2', title: 'Procenty w zadaniach' },
      { id: 'lesson:1.3', title: 'Podzielność liczb' },
    ],
  },
  {
    chapterId: 'math_ch02',
    chapterNumber: 2,
    title: 'Potęgi i pierwiastki',
    lessons: [
      { id: 'lesson:2.1', title: 'Działania na potęgach' },
      { id: 'lesson:2.2', title: 'Pierwiastki kwadratowe' },
    ],
  },
  {
    chapterId: 'math_ch03',
    chapterNumber: 3,
    title: 'Algebra i równania',
    lessons: [{ id: 'lesson:3.1', title: 'Równania liniowe' }],
  },
];

test('poprawnie odmienia liczbę brakujących misji bez dekoratorów i myślników', () => {
  assert.equal(formatRemainingMissions(1), 'została 1 misja');
  assert.equal(formatRemainingMissions(2), 'zostały 2 misje');
  assert.equal(formatRemainingMissions(4), 'zostały 4 misje');
  assert.equal(formatRemainingMissions(5), 'zostało 5 misji');
  assert.equal(formatRemainingMissions(12), 'zostało 12 misji');
  assert.equal(formatRemainingMissions(22), 'zostały 22 misje');

  const summary = formatLockGuideSummary(1, 1);
  assert.equal(summary, 'Dokończ Dział 1: została 1 misja');
  assert.doesNotMatch(summary, /[—–·•]/);
});

test('wskazuje jedną konkretną zaległość i pierwszą nieukończoną lekcję z poprzedniego działu', () => {
  const guide = resolveChapterLockGuide({
    lockedChapterIndex: 1,
    chapters: SAMPLE_CHAPTERS,
    completedLessonIds: ['lesson:1.1'],
    isLessonOpen: (id) => id.startsWith('lesson:1.'),
  });

  assert.ok(guide);
  assert.equal(guide.prerequisiteChapterId, 'math_ch01');
  assert.equal(guide.prerequisiteChapterNumber, 1);
  assert.equal(guide.remainingCount, 2);
  assert.equal(guide.summaryText, 'Dokończ Dział 1: zostały 2 misje');
  assert.deepEqual(guide.targetLesson, {
    id: 'lesson:1.2',
    title: 'Procenty w zadaniach',
  });
  assert.equal(guide.canOpenMissingLesson, true);
  assert.equal(guide.unavailableLabel, null);
});

test('przy jednej brakującej lekcji używa liczby pojedynczej', () => {
  const guide = resolveChapterLockGuide({
    lockedChapterIndex: 1,
    chapters: SAMPLE_CHAPTERS,
    completedLessonIds: ['lesson:1.1', 'lesson:1.2'],
    isLessonOpen: (id) => id.startsWith('lesson:1.'),
  });

  assert.ok(guide);
  assert.equal(guide.remainingCount, 1);
  assert.equal(guide.summaryText, 'Dokończ Dział 1: została 1 misja');
  assert.equal(guide.targetLesson?.id, 'lesson:1.3');
  assert.equal(guide.canOpenMissingLesson, true);
});

test('dla odległego zablokowanego działu prowadzi do najbliższego działu z otwartą brakującą lekcją', () => {
  const guide = resolveChapterLockGuide({
    lockedChapterIndex: 2,
    chapters: SAMPLE_CHAPTERS,
    completedLessonIds: ['lesson:1.1'],
    // Dział 2 jest nadal zablokowany sekwencją, otwarty jest tylko Dział 1.
    isLessonOpen: (id) => id.startsWith('lesson:1.'),
  });

  assert.ok(guide);
  assert.equal(guide.prerequisiteChapterId, 'math_ch01');
  assert.equal(guide.summaryText, 'Dokończ Dział 1: zostały 2 misje');
  assert.equal(guide.targetLesson?.id, 'lesson:1.2');
  assert.equal(guide.canOpenMissingLesson, true);
});

test('kryterium zabicia: gdy brak otwartej lekcji w poprzednim dziale, ukrywa CTA i pokazuje W przygotowaniu', () => {
  const emptyPrev: readonly LockGuideChapter[] = [
    {
      chapterId: 'pol_ch01',
      chapterNumber: 1,
      title: 'Lektury część 1',
      lessons: [],
    },
    {
      chapterId: 'pol_ch02',
      chapterNumber: 2,
      title: 'Lektury część 2',
      lessons: [{ id: 'lesson:p2.1', title: 'Zemsta' }],
    },
  ];

  const guideEmpty = resolveChapterLockGuide({
    lockedChapterIndex: 1,
    chapters: emptyPrev,
    completedLessonIds: [],
    isLessonOpen: () => true,
  });

  assert.ok(guideEmpty);
  assert.equal(guideEmpty.canOpenMissingLesson, false);
  assert.equal(guideEmpty.targetLesson, null);
  assert.equal(guideEmpty.unavailableLabel, 'W przygotowaniu');
  assert.doesNotMatch(guideEmpty.summaryText, /[—–·•]/);

  const guideAllLocked = resolveChapterLockGuide({
    lockedChapterIndex: 1,
    chapters: SAMPLE_CHAPTERS,
    completedLessonIds: [],
    isLessonOpen: () => false,
  });

  assert.ok(guideAllLocked);
  assert.equal(guideAllLocked.canOpenMissingLesson, false);
  assert.equal(guideAllLocked.targetLesson, null);
  assert.equal(guideAllLocked.unavailableLabel, 'W przygotowaniu');
  assert.equal(guideAllLocked.summaryText, 'Dokończ Dział 1: zostały 3 misje');
});

test('dla pierwszego działu lub indeksu spoza zakresu zwraca null', () => {
  assert.equal(
    resolveChapterLockGuide({
      lockedChapterIndex: 0,
      chapters: SAMPLE_CHAPTERS,
      completedLessonIds: [],
      isLessonOpen: () => true,
    }),
    null
  );
  assert.equal(
    resolveChapterLockGuide({
      lockedChapterIndex: 99,
      chapters: SAMPLE_CHAPTERS,
      completedLessonIds: [],
      isLessonOpen: () => true,
    }),
    null
  );
});
