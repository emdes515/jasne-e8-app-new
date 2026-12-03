import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateExamPredictor,
  warsawDayKey,
  type ExamPredictorInput,
  type PredictorAttempt,
} from './examPredictor';

const NOW = Date.parse('2027-01-15T12:00:00+01:00');
const DAY = 86_400_000;

const CHAPTERS = [
  { chapterId: 'math_ch01', title: 'Liczby, ułamki i procenty' },
  { chapterId: 'math_ch02', title: 'Potęgi i pierwiastki' },
  { chapterId: 'math_ch03', title: 'Geometria' },
  { chapterId: 'math_ch04', title: 'Statystyka' },
];

const LESSONS = [
  { id: 'lesson:1.1', chapterId: 'math_ch01' },
  { id: 'lesson:2.1', chapterId: 'math_ch02' },
  { id: 'lesson:3.1', chapterId: 'math_ch03' },
  { id: 'lesson:4.1', chapterId: 'math_ch04' },
];

const TASKS = [
  { id: 'task:ch01-a', chapterId: 'math_ch01' },
  { id: 'task:ch02-a', chapterId: 'math_ch02' },
  { id: 'task:ch03-a', chapterId: 'math_ch03' },
  { id: 'task:ch03-b', chapterId: 'math_ch03' },
  { id: 'task:ch04-a', chapterId: 'math_ch04' },
];

const FULL_SHEETS = [
  { id: 'sheet:2023-maj', maxPoints: 30 },
  { id: 'sheet:2024-maj', maxPoints: 30 },
  { id: 'sheet:2025-maj', maxPoints: 30 },
];

function attempt(overrides: Partial<PredictorAttempt> & { id: string }): PredictorAttempt {
  return {
    completedAt: NOW - 10 * DAY,
    subjectId: 'math',
    pointsEarned: 18,
    pointsMax: 30,
    mode: 'mini_exam',
    ...overrides,
  };
}

function baseInput(overrides: Partial<ExamPredictorInput> = {}): ExamPredictorInput {
  return {
    now: NOW,
    totalTasksSolved: 15,
    examHistory: [],
    completedLessonIds: [],
    mistakeBank: [],
    chapters: CHAPTERS,
    tasks: TASKS,
    lessons: LESSONS,
    fullSheets: FULL_SHEETS,
    calibrationConfirmed: false,
    ...overrides,
  };
}

test('blokuje predyktor przy 14/15 zarejestrowanych zadaniach', () => {
  const result = evaluateExamPredictor(
    baseInput({
      totalTasksSolved: 14,
      examHistory: [attempt({ id: 'a1' })],
    }),
  );

  assert.equal(result.status, 'locked');
  if (result.status !== 'locked') return;
  assert.equal(result.solvedTasks, 14);
  assert.equal(result.requiredTasks, 15);
  assert.equal(result.progress.taskRatio, 14 / 15);
  assert.equal(result.reason, 'tasks');
});

test('blokuje predyktor przy 15 zadaniach, ale bez punktowanego arkusza', () => {
  const result = evaluateExamPredictor(baseInput({ totalTasksSolved: 15 }));

  assert.equal(result.status, 'locked');
  if (result.status !== 'locked') return;
  assert.equal(result.qualifyingSheets, 0);
  assert.equal(result.requiredSheets, 1);
  assert.equal(result.reason, 'sheet');
});

test('pusty arkusz i zbyt mała punktacja nie odblokowują prognozy', () => {
  for (const history of [
    [attempt({ id: 'empty', pointsEarned: 0 })],
    [attempt({ id: 'small', pointsMax: 4, pointsEarned: 4 })],
    [attempt({ id: 'over', pointsEarned: 31 })],
  ]) {
    const result = evaluateExamPredictor(baseInput({ examHistory: history }));
    assert.equal(result.status, 'locked', JSON.stringify(history));
  }
});

test('odblokowuje prognozę dokładnie na granicy 15 zadań i 1 arkusza', () => {
  const result = evaluateExamPredictor(
    baseInput({
      totalTasksSolved: 15,
      examHistory: [attempt({ id: 'a1', pointsEarned: 18, pointsMax: 30 })],
    }),
  );

  assert.equal(result.status, 'ready');
  if (result.status !== 'ready') return;
  assert.equal(result.sample.attempts, 1);
  assert.equal(result.sample.days, 1);
  assert.equal(result.centerPercent, 60);
  assert.equal(result.lowPercent, 30);
  assert.equal(result.highPercent, 90);
  assert.ok(result.lowPercent < result.highPercent);
});

test('izoluje inne przedmioty i pojedyncze zadania od matematycznej próbki', () => {
  const result = evaluateExamPredictor(
    baseInput({
      examHistory: [
        attempt({ id: 'polish', subjectId: 'polish' }),
        attempt({ id: 'single', mode: 'task_bank_single' }),
        attempt({ id: 'unknown', mode: 'unknown_mode' }),
        attempt({ id: 'future', completedAt: NOW + DAY }),
      ],
      mistakeBank: [
        { taskId: 'task:ch03-a', subjectId: 'polish', correctStreak: 0, lastMistakeAt: NOW - DAY },
        { taskId: 'task:ch03-b', subjectId: 'english', correctStreak: 0, lastMistakeAt: NOW - DAY },
      ],
    }),
  );

  assert.equal(result.status, 'locked');
  if (result.status !== 'locked') return;
  assert.equal(result.qualifyingSheets, 0);
});

test('starszy wpis bez trybu liczy się tylko z rozpoznanym sheetId', () => {
  const legacy = attempt({
    id: 'legacy',
    mode: undefined,
    sheetId: 'sheet:2024-maj',
    pointsEarned: 18,
  });
  const recognized = evaluateExamPredictor(baseInput({ examHistory: [legacy] }));
  assert.equal(recognized.status, 'ready');

  const anonymous = evaluateExamPredictor(
    baseInput({ examHistory: [{ ...legacy, id: 'legacy-2', sheetId: undefined, mode: undefined }] }),
  );
  assert.equal(anonymous.status, 'locked');
});

test('świeższy zerowy arkusz tego samego zestawu blokuje starszy wynik', () => {
  const result = evaluateExamPredictor(
    baseInput({
      examHistory: [
        attempt({
          id: 'new-zero',
          sheetId: 'sheet:2024-maj',
          mode: 'cke_sheet',
          completedAt: NOW - DAY,
          pointsEarned: 0,
        }),
        attempt({
          id: 'old-good',
          sheetId: 'sheet:2024-maj',
          mode: 'cke_sheet',
          completedAt: NOW - 20 * DAY,
          pointsEarned: 25,
        }),
      ],
    }),
  );

  assert.equal(result.status, 'locked');
});

test('zachowuje jedno podejście na dzień dla prób bez sheetId', () => {
  const firstAt = Date.parse('2027-01-10T09:00:00+01:00');
  const secondAt = Date.parse('2027-01-10T20:00:00+01:00');
  const result = evaluateExamPredictor(
    baseInput({
      examHistory: [
        attempt({ id: 'evening-zero', completedAt: secondAt, pointsEarned: 0 }),
        attempt({ id: 'morning-good', completedAt: firstAt, pointsEarned: 24 }),
      ],
    }),
  );

  assert.equal(result.status, 'locked');
});

test('odrzuca wpisy starsze niż 90 dni i liczy świeżość 30/90 dni', () => {
  const tooOld = evaluateExamPredictor(
    baseInput({
      examHistory: [attempt({ id: 'old', completedAt: NOW - 91 * DAY, pointsEarned: 24 })],
    }),
  );
  assert.equal(tooOld.status, 'locked');

  const weighted = evaluateExamPredictor(
    baseInput({
      examHistory: [
        attempt({
          id: 'full',
          mode: 'cke_sheet',
          sheetId: 'sheet:2024-maj',
          completedAt: NOW - 10 * DAY,
          pointsEarned: 20,
          pointsMax: 30,
        }),
        attempt({
          id: 'mini',
          completedAt: NOW - 40 * DAY,
          pointsEarned: 15,
          pointsMax: 30,
        }),
      ],
    }),
  );

  assert.equal(weighted.status, 'ready');
  if (weighted.status !== 'ready') return;
  assert.equal(weighted.centerPercent, 63);
});

test('pewność średnia wymaga trzech prób z dwóch dni i pełnego arkusza', () => {
  const result = evaluateExamPredictor(
    baseInput({
      completedLessonIds: ['lesson:1.1', 'lesson:2.1'],
      examHistory: [
        attempt({
          id: 'full',
          mode: 'cke_sheet',
          sheetId: 'sheet:2024-maj',
          completedAt: NOW - 5 * DAY,
        }),
        attempt({ id: 'mini-1', completedAt: NOW - 6 * DAY }),
        attempt({ id: 'mini-2', completedAt: NOW - 40 * DAY }),
      ],
    }),
  );

  assert.equal(result.status, 'ready');
  if (result.status !== 'ready') return;
  assert.equal(result.confidence, 'medium');
  assert.equal(result.confidenceLabelPl, 'Średnia');
});

test('blokuje pewność wysoką do potwierdzenia kalibracji', () => {
  const history = [
    attempt({
      id: 'full-1',
      mode: 'cke_sheet',
      sheetId: 'sheet:2023-maj',
      completedAt: NOW - 5 * DAY,
    }),
    attempt({
      id: 'full-2',
      mode: 'cke_sheet',
      sheetId: 'sheet:2024-maj',
      completedAt: NOW - 15 * DAY,
    }),
    attempt({
      id: 'full-3',
      mode: 'cke_sheet',
      sheetId: 'sheet:2025-maj',
      completedAt: NOW - 25 * DAY,
    }),
    attempt({ id: 'mini-1', completedAt: NOW - 35 * DAY }),
    attempt({ id: 'mini-2', completedAt: NOW - 45 * DAY }),
  ];
  const lessons = LESSONS.map((lesson) => lesson.id);

  const blocked = evaluateExamPredictor(
    baseInput({ examHistory: history, completedLessonIds: lessons, calibrationConfirmed: false }),
  );
  assert.equal(blocked.status, 'ready');
  if (blocked.status !== 'ready') return;
  assert.equal(blocked.confidence, 'medium');

  const confirmed = evaluateExamPredictor(
    baseInput({ examHistory: history, completedLessonIds: lessons, calibrationConfirmed: true }),
  );
  assert.equal(confirmed.status, 'ready');
  if (confirmed.status !== 'ready') return;
  assert.equal(confirmed.confidence, 'high');
  assert.equal(confirmed.confidenceLabelPl, 'Wysoka');
});

test('same mini-arkusze tematyczne dają pewność niską mimo wielu dni', () => {
  const result = evaluateExamPredictor(
    baseInput({
      completedLessonIds: LESSONS.map((lesson) => lesson.id),
      examHistory: [
        attempt({ id: 't1', mode: 'topic_mini_exam', completedAt: NOW - 5 * DAY }),
        attempt({ id: 't2', mode: 'topic_mini_exam', completedAt: NOW - 15 * DAY }),
        attempt({ id: 't3', mode: 'custom_topic', completedAt: NOW - 25 * DAY }),
        attempt({ id: 't4', mode: 'topic_mini_exam', completedAt: NOW - 35 * DAY }),
      ],
    }),
  );

  assert.equal(result.status, 'ready');
  if (result.status !== 'ready') return;
  assert.equal(result.confidence, 'low');
});

test('wskazuje dwa najsłabsze działy z otwartych błędów i rozstrzyga remis świeżością', () => {
  const result = evaluateExamPredictor(
    baseInput({
      examHistory: [attempt({ id: 'a1' })],
      mistakeBank: [
        { taskId: 'task:ch03-a', subjectId: 'math', correctStreak: 0, lastMistakeAt: NOW - 2 * DAY },
        { taskId: 'task:ch03-b', subjectId: 'math', correctStreak: 0, lastMistakeAt: NOW - 4 * DAY },
        { taskId: 'task:ch02-a', subjectId: 'math', correctStreak: 1, lastMistakeAt: NOW - 1 * DAY },
        { taskId: 'task:ch01-a', subjectId: 'math', correctStreak: 1, lastMistakeAt: NOW - 6 * DAY },
        { taskId: 'task:ch04-a', subjectId: 'polish', correctStreak: 0, lastMistakeAt: NOW - 1 * DAY },
      ],
    }),
  );

  assert.equal(result.status, 'ready');
  if (result.status !== 'ready') return;
  assert.deepEqual(
    result.weakestChapters.map((chapter) => chapter.chapterId),
    ['math_ch03', 'math_ch02'],
  );
  assert.equal(result.nextStep.kind, 'chapter');
});

test('korekta dolnej granicy nie podwaja tych samych błędów', () => {
  const covered = LESSONS.map((lesson) => lesson.id);
  const mistakes = [
    { taskId: 'task:ch03-a', subjectId: 'math' as const, correctStreak: 0, lastMistakeAt: NOW - DAY },
    { taskId: 'task:ch03-a', subjectId: 'math' as const, correctStreak: 0, lastMistakeAt: NOW - DAY },
    { taskId: 'task:ch03-b', subjectId: 'math' as const, correctStreak: 1, lastMistakeAt: NOW - DAY },
  ];
  const history = [attempt({ id: 'a1' })];

  const without = evaluateExamPredictor(
    baseInput({ examHistory: history, completedLessonIds: covered }),
  );
  const withMistakes = evaluateExamPredictor(
    baseInput({ examHistory: history, completedLessonIds: covered, mistakeBank: mistakes }),
  );

  assert.equal(without.status, 'ready');
  assert.equal(withMistakes.status, 'ready');
  if (without.status !== 'ready' || withMistakes.status !== 'ready') return;
  assert.ok(withMistakes.lowPercent <= without.lowPercent);
  assert.ok(without.lowPercent - withMistakes.lowPercent <= 6);
});

test('przedział zawsze mieści się w 0–100%', () => {
  const perfect = evaluateExamPredictor(
    baseInput({
      examHistory: [
        attempt({
          id: 'perfect',
          mode: 'cke_sheet',
          sheetId: 'sheet:2024-maj',
          pointsEarned: 30,
          pointsMax: 30,
        }),
      ],
    }),
  );

  assert.equal(perfect.status, 'ready');
  if (perfect.status !== 'ready') return;
  assert.ok(perfect.lowPercent >= 0);
  assert.ok(perfect.highPercent <= 100);
  assert.ok(perfect.lowPercent < perfect.highPercent);
  assert.ok(perfect.highPercent < 100 || perfect.lowPercent < 100);
});

test('bez otwartych błędów proponuje dział bez pokrycia', () => {
  const result = evaluateExamPredictor(
    baseInput({
      examHistory: [attempt({ id: 'a1' })],
      completedLessonIds: ['lesson:1.1', 'lesson:2.1', 'lesson:3.1'],
    }),
  );

  assert.equal(result.status, 'ready');
  if (result.status !== 'ready') return;
  assert.equal(result.weakestChapters.length, 0);
  assert.equal(result.nextStep.kind, 'chapter');
  assert.equal(result.nextStep.chapterId, 'math_ch04');
});

test('wyznacza warszawską dobę przy przełomie czasu letniego', () => {
  assert.equal(warsawDayKey(Date.parse('2027-03-27T23:30:00+01:00')), '2027-03-27');
  assert.equal(warsawDayKey(Date.parse('2027-03-28T23:30:00+02:00')), '2027-03-28');
  assert.equal(
    warsawDayKey(Date.parse('2027-03-28T22:30:00Z')),
    '2027-03-29',
  );
});
