import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialAppState } from '../storage/localStateRepo';
import type { ExamAttemptRecord, TaskDefinition } from '../../types/domain';
import type { OpenTaskEvaluation } from '../ai/aiTutorClient';
import {
  applyAsyncOpenEvaluationToState,
  buildFallbackOpenTaskRubric,
  createExamAsyncAttemptTracker,
  createOpenTaskGradingQueue,
  OPEN_TASK_GRADING_STORAGE_PREFIX,
  type GradedOpenTaskResult,
  type OpenTaskGradingJob,
  type OpenTaskGradingStorage,
} from './openTaskGradingQueue';

function makeOpenTask(
  id: string,
  openKind: 'open_calculation' | 'open_proof' = 'open_calculation',
  maxPoints = 2
): TaskDefinition {
  return {
    id,
    subjectId: 'math',
    type: 'open',
    openKind,
    topicTag: 'Zadanie otwarte',
    prompt: `Oblicz lub uzasadnij (${id}).`,
    correctAnswer: '30',
    maxPoints,
    rubric: {
      keywords: ['obliczenia', 'wynik', '30'],
      expectedResult: '30',
      resultOnly: false,
    },
    explanation: 'Krok po kroku wynik to 30.',
    explanationSteps: ['Policz koszt', 'Odejmij od 50'],
    hints: ['Wskazówka 1', 'Wskazówka 2', 'Wskazówka 3'],
  };
}

function makeAiEval(score: 0 | 1 | 2, feedback = 'Świetny tok rozumowania.'): OpenTaskEvaluation {
  return {
    score,
    maxScore: 2,
    feedback,
    matchedKeywords: [],
    expectedResultFound: score === 2,
    isSimulatedPhase1: false,
    label: 'Ocena AI Tutora',
  };
}

test('kolejka ogranicza równoległość do 2 żądań i przekazuje openKind do ewaluatora', async () => {
  let active = 0;
  let maxActive = 0;
  const seenOpenKinds: Array<string | undefined> = [];

  const queue = createOpenTaskGradingQueue({
    concurrency: 2,
    timeoutMs: 2_000,
    evaluateRemote: async (request) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      seenOpenKinds.push(request.openKind);
      await new Promise((resolve) => setTimeout(resolve, 25));
      active -= 1;
      return makeAiEval(2);
    },
  });

  const jobs: OpenTaskGradingJob[] = [
    { attemptId: 'att-1', task: makeOpenTask('t1', 'open_calculation'), userAnswer: '3 * 4,50 + 6,50 = 20, 50 - 20 = 30', pointsMax: 2 },
    { attemptId: 'att-1', task: makeOpenTask('t2', 'open_proof'), userAnswer: 'Niech n będzie liczbą całkowitą...', pointsMax: 2 },
    { attemptId: 'att-1', task: makeOpenTask('t3', 'open_calculation'), userAnswer: 'Obliczenia wynik 30', pointsMax: 2 },
    { attemptId: 'att-1', task: makeOpenTask('t4', 'open_proof'), userAnswer: 'Dowód ogólny dla każdego k', pointsMax: 3 },
  ];

  const added = queue.enqueueJobs(jobs);
  assert.equal(added, 4);

  // Ponowne dodanie tych samych zadań (attemptId + taskId) jest idempotentne
  assert.equal(queue.enqueueJobs(jobs), 0);

  const snapshot = await queue.waitForAttempt('att-1');
  assert.equal(maxActive, 2);
  assert.equal(snapshot?.completedCount, 4);
  assert.equal(snapshot?.pendingCount, 0);
  assert.equal(snapshot?.isGrading, false);
  assert.deepEqual(seenOpenKinds, [
    'open_calculation',
    'open_proof',
    'open_calculation',
    'open_proof',
  ]);
  assert.equal(snapshot?.tasks.t4?.result?.pointsEarned, 3);
  assert.equal(snapshot?.tasks.t4?.result?.source, 'ai');
});

test('timeout lub błąd sieci uruchamia automatyczny fallback lokalny bez blokowania kolejki', async () => {
  const queue = createOpenTaskGradingQueue({
    concurrency: 2,
    timeoutMs: 60,
    evaluateRemote: async (request) => {
      if (request.prompt.includes('t-timeout')) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return makeAiEval(2);
      }
      throw new Error('Brak połączenia z internetem');
    },
  });

  const jobs: OpenTaskGradingJob[] = [
    {
      attemptId: 'att-fallback',
      task: makeOpenTask('t-timeout', 'open_calculation'),
      userAnswer: '30',
      pointsMax: 2,
    },
    {
      attemptId: 'att-fallback',
      task: makeOpenTask('t-error', 'open_proof'),
      userAnswer: 'Zapis obliczenia i wynik końcowy to zdecydowanie liczba 30 zł dla zadania.',
      pointsMax: 2,
    },
  ];

  queue.enqueueJobs(jobs);
  const snapshot = await queue.waitForAttempt('att-fallback');

  assert.equal(snapshot?.pendingCount, 0);
  assert.equal(snapshot?.tasks['t-timeout']?.result?.source, 'fallback');
  assert.equal(snapshot?.tasks['t-timeout']?.result?.evaluation.isSimulatedPhase1, true);
  assert.equal(snapshot?.tasks['t-timeout']?.result?.outcome, 'partial');
  assert.equal(snapshot?.tasks['t-error']?.result?.source, 'fallback');
  assert.equal(snapshot?.tasks['t-error']?.result?.outcome, 'correct');
});

test('opuszczenie podsumowania (odpięcie subskrybenta UI) nie przerywa sprawdzania i dostarcza wynik do odbiorcy stanu', async () => {
  const received: GradedOpenTaskResult[] = [];
  const queue = createOpenTaskGradingQueue({
    concurrency: 2,
    timeoutMs: 1_000,
    evaluateRemote: async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return makeAiEval(1, 'Poprawna metoda, drobny błąd w rachunkach.');
    },
  });

  const unsubscribeResults = queue.subscribeResults((res) => {
    received.push(res);
  });

  // Symulujemy otwarcie ExamSummaryView i szybkie wyjście z widoku przed zakończeniem żądania
  const unsubscribeUi = queue.subscribe(() => {});
  queue.enqueueJobs([
    {
      attemptId: 'att-nav',
      task: makeOpenTask('t-bg', 'open_calculation'),
      userAnswer: 'Krok 1: 2x = 60',
      pointsMax: 2,
    },
  ]);
  unsubscribeUi();

  const snapshot = await queue.waitForAttempt('att-nav');
  unsubscribeResults();

  assert.equal(snapshot?.completedCount, 1);
  assert.equal(received.length, 1);
  assert.equal(received[0]?.taskId, 't-bg');
  assert.equal(received[0]?.outcome, 'partial');
  assert.equal(received[0]?.pointsEarned, 1);
});

test('praca odręczna (draw) korzysta z lokalnej oceny wizualnej bez wywoływania API AI', async () => {
  let remoteCalled = false;
  const queue = createOpenTaskGradingQueue({
    evaluateRemote: async () => {
      remoteCalled = true;
      return makeAiEval(2);
    },
  });

  queue.enqueueJobs([
    {
      attemptId: 'att-draw',
      task: makeOpenTask('t-draw', 'open_calculation'),
      userAnswer: '30',
      pointsMax: 2,
      work: {
        mode: 'draw',
        strokes: ['M 0 0 L 10 10'],
        photo: null,
        result: '30',
      },
    },
  ]);

  const snapshot = await queue.waitForAttempt('att-draw');
  assert.equal(remoteCalled, false);
  assert.equal(snapshot?.tasks['t-draw']?.result?.source, 'fallback');
  assert.equal(snapshot?.tasks['t-draw']?.result?.pointsEarned, 1);
});

test('applyAsyncOpenEvaluationToState aktualizuje scorePercent, mistakeBank i gwarantuje dokładnie 1 zapis append-only do exam_attempts', () => {
  const base = createInitialAppState(new Date('2026-12-03T10:00:00+01:00'));
  const initialAttempt: ExamAttemptRecord = {
    id: 'exam-100',
    completedAt: 1_700_000_000_000,
    playerDay: '2026-12-03',
    subjectId: 'math',
    scorePercent: 60, // 6/10 z części zamkniętej
    pointsEarned: 6,
    pointsMax: 10,
    xpEarned: 60,
    coinsEarned: 40,
    mode: 'cke_sheet',
    sheetId: 'cke_e8_math_2025_main',
    durationSeconds: 1800,
    pendingOpenCount: 2,
  };

  let state = {
    ...base,
    accuracyPointsEarned: 6,
    accuracyPointsPossible: 10,
    examHistory: [initialAttempt],
  };

  let tracker = createExamAsyncAttemptTracker({
    challengeOpenTaskAiCredited: false,
    challengeExam80Credited: false,
    cloudRecorded: false,
    isRepeatToday: false,
  });

  // Zadanie otwarte 1: 2/2 pkt (correct) -> pendingOpenCount spada z 2 do 1 -> NIE zapisujemy jeszcze do Firestore!
  const firstResult: GradedOpenTaskResult = {
    attemptId: 'exam-100',
    taskId: 'open-1',
    subjectId: 'math',
    evaluation: makeAiEval(2),
    source: 'ai',
    pointsEarned: 2,
    pointsMax: 2,
    outcome: 'correct',
    aiScore: 2,
    xpEarned: 25,
  };

  const step1 = applyAsyncOpenEvaluationToState(state, firstResult, tracker, 1_700_000_001_000);
  assert.equal(step1.newlyApplied, true);
  assert.equal(step1.updatedAttempt?.pointsEarned, 8);
  assert.equal(step1.updatedAttempt?.scorePercent, 80);
  assert.equal(step1.updatedAttempt?.pendingOpenCount, 1);
  assert.equal(step1.allOpenTasksSettled, false);
  assert.equal(step1.shouldRecordAttemptInCloud, false);
  assert.equal(step1.nextState.mistakeBank.length, 0);
  assert.equal(step1.nextState.accuracyPointsEarned, 8);
  assert.equal(step1.nextState.accuracyPointsPossible, 10);

  state = step1.nextState;
  tracker = step1.nextTracker;

  // Duplikat zadania 1 -> kompletny no-op
  const dupStep = applyAsyncOpenEvaluationToState(state, firstResult, tracker, 1_700_000_002_000);
  assert.equal(dupStep.newlyApplied, false);
  assert.equal(dupStep.shouldRecordAttemptInCloud, false);
  assert.equal(dupStep.nextState.examHistory[0]?.pointsEarned, 8);

  // Zadanie otwarte 2: 0/2 pkt (wrong) -> trafia do mistakeBank, pendingOpenCount -> undefined, 1 zapis do Firestore!
  const secondResult: GradedOpenTaskResult = {
    attemptId: 'exam-100',
    taskId: 'open-2',
    subjectId: 'math',
    evaluation: makeAiEval(0, 'Brak uzasadnienia.'),
    source: 'ai',
    pointsEarned: 0,
    pointsMax: 2,
    outcome: 'wrong',
    aiScore: 0,
    xpEarned: 0,
  };

  const step2 = applyAsyncOpenEvaluationToState(state, secondResult, tracker, 1_700_000_003_000);
  assert.equal(step2.newlyApplied, true);
  assert.equal(step2.updatedAttempt?.pointsEarned, 8);
  assert.equal(step2.updatedAttempt?.scorePercent, 80);
  assert.equal(step2.updatedAttempt?.pendingOpenCount, undefined);
  assert.equal(step2.allOpenTasksSettled, true);
  assert.equal(step2.shouldRecordAttemptInCloud, true);
  assert.equal(step2.nextState.mistakeBank.length, 1);
  assert.equal(step2.nextState.mistakeBank[0]?.taskId, 'open-2');
  assert.equal(step2.nextTracker.cloudRecorded, true);

  // Kolejne wywołanie (np. powtórzony event) nigdy nie zapisze drugi raz do exam_attempts
  const step3 = applyAsyncOpenEvaluationToState(
    step2.nextState,
    secondResult,
    step2.nextTracker,
    1_700_000_004_000
  );
  assert.equal(step3.newlyApplied, false);
  assert.equal(step3.shouldRecordAttemptInCloud, false);
});

test('kolejka zapisuje oczekujące zadania w localStorage per uid/guest i wznawia je po odświeżeniu', async () => {
  const backing = new Map<string, string>();
  const memoryStorage: OpenTaskGradingStorage = {
    getItem: (key) => backing.get(key) ?? null,
    setItem: (key, value) => {
      backing.set(key, value);
    },
    removeItem: (key) => {
      backing.delete(key);
    },
  };

  // Pierwsza instancja (przed reloadem): żądanie AI nie zdąży się zakończyć przed odświeżeniem
  const queueBeforeReload = createOpenTaskGradingQueue({
    storage: memoryStorage,
    timeoutMs: 5_000,
    evaluateRemote: () => new Promise(() => {}),
  });
  queueBeforeReload.setStorageScope('user-42');
  queueBeforeReload.enqueueJobs([
    {
      attemptId: 'exam-reload-1',
      task: makeOpenTask('open-reload-1', 'open_calculation', 2),
      userAnswer: 'Obliczenia i wynik 30',
      pointsMax: 2,
    },
  ]);

  const storageKey = `${OPEN_TASK_GRADING_STORAGE_PREFIX}user-42`;
  assert.ok(backing.has(storageKey), 'Zadanie powinno zostać zapisane w storage pod kluczem uid');

  // Symulujemy reload aplikacji: nowa pusta instancja kolejki podpięta pod to samo storage
  const receivedAfterReload: GradedOpenTaskResult[] = [];
  const queueAfterReload = createOpenTaskGradingQueue({
    storage: memoryStorage,
    timeoutMs: 1_000,
    evaluateRemote: async () => makeAiEval(2, 'Oceniono po wznowieniu!'),
  });
  queueAfterReload.subscribeResults((res) => {
    receivedAfterReload.push(res);
  });

  // Inny użytkownik / guest nie widzi kolejki user-42
  const guestRestore = queueAfterReload.restoreFromStorage(null, new Set(['exam-reload-1']));
  assert.equal(guestRestore.restoredCount, 0);

  // Wznowienie dla user-42 odtwarza oczekujące zadanie i kończy ocenę
  const restored = queueAfterReload.restoreFromStorage('user-42', new Set(['exam-reload-1']));
  assert.equal(restored.restoredCount, 1);
  assert.equal(restored.pendingAttemptIds.has('exam-reload-1'), true);

  const snapshot = await queueAfterReload.waitForAttempt('exam-reload-1');
  assert.equal(snapshot?.completedCount, 1);
  assert.equal(snapshot?.pendingCount, 0);
  assert.equal(receivedAfterReload.length, 1);
  assert.equal(receivedAfterReload[0]?.pointsEarned, 2);
  assert.equal(backing.has(storageKey), false, 'Po zakończeniu oceny klucz w storage powinien zostać wyczyszczony');
});

test('buildFallbackOpenTaskRubric zwraca rubric zadania albo domyślny fallback z correctAnswer/explanation', () => {
  const withRubric = makeOpenTask('t-rubric');
  assert.deepEqual(buildFallbackOpenTaskRubric(withRubric), withRubric.rubric);

  const withoutRubric: TaskDefinition = {
    ...withRubric,
    rubric: undefined,
    correctAnswer: '42',
  };
  assert.deepEqual(buildFallbackOpenTaskRubric(withoutRubric), {
    keywords: [],
    expectedResult: '42',
    resultOnly: false,
  });
});
