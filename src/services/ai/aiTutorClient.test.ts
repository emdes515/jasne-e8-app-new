import assert from 'node:assert/strict';
import test from 'node:test';
import type { OpenTaskRubric } from '../../types/domain';

interface FakeUser {
  uid: string;
  isAnonymous: boolean;
  getIdToken: () => Promise<string>;
}

const authState: { currentUser: FakeUser | null } = { currentUser: null };

const { mock } = await import('bun:test');

mock.module('../../lib/firebaseCore', () => ({
  getFirebaseAuthClient: () =>
    authState.currentUser ? { currentUser: authState.currentUser } : null,
}));

const { evaluateOpenTaskOffline, evaluateOpenTaskWithClient } = await import(
  './aiTutorClient'
);

const mathRubric: OpenTaskRubric = {
  keywords: ['obwod', 'pole'],
  expectedResult: '24',
  resultOnly: false,
};

test('evaluateOpenTaskOffline ocenia odpowiedź matematyczną rubryką wyniku i słów kluczowych', () => {
  const result = evaluateOpenTaskOffline(
    {
      subjectId: 'math',
      prompt: 'Oblicz obwód prostokąta.',
      studentAnswer:
        'Obliczam obwód: dodaję długości wszystkich boków, sprawdzam pole i otrzymuję wynik 24.',
      expectedResult: '24',
      explanationSteps: [],
    },
    mathRubric,
  );

  assert.equal(result.score, 2);
  assert.equal(result.maxScore, 2);
  assert.equal(result.label, 'Sprawdzanie offline');
  assert.equal(result.expectedResultFound, true);
  assert.ok(result.matchedKeywords.length >= 2);
});

test('evaluateOpenTaskOffline ocenia pracę pisemną wg rubryki językowej', () => {
  const answer = [
    'Hello Miss Anna,',
    '',
    'I am writing because I would like to join the school trip.',
    'Firstly, in my opinion the museum is the best choice.',
    'For example, we can learn history there.',
    '',
    'Best regards,',
    'Kasia',
  ].join('\n');

  const result = evaluateOpenTaskOffline(
    {
      subjectId: 'english',
      prompt: 'Napisz e-mail do nauczycielki.',
      studentAnswer: answer,
      expectedResult: '',
      explanationSteps: [],
      writingRubric: { criteria: ['treść'], maxPoints: 5, minWords: 30 },
    },
    { keywords: [], expectedResult: '', resultOnly: false },
  );

  assert.equal(result.score, 2);
  assert.equal(result.maxScore, 2);
  assert.equal(result.label, 'Sprawdzanie offline');
  assert.match(result.feedback, /długość OK/);
});

test('evaluateOpenTaskOffline odrzuca zbyt krótką pracę pisemną', () => {
  const result = evaluateOpenTaskOffline(
    {
      subjectId: 'polish',
      prompt: 'Napisz rozprawkę.',
      studentAnswer: 'Uważam, że tak.',
      expectedResult: '',
      explanationSteps: [],
    },
    { keywords: [], expectedResult: '', resultOnly: false },
  );

  assert.equal(result.score, 0);
  assert.match(result.feedback, /zbyt krótka/i);
});

test('evaluateOpenTaskWithClient przekazuje imageBase64 i openKind do /api/ai/evaluate-open', async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(
      JSON.stringify({ score: 2, feedback: 'Poprawne rozwiązanie.', expectedResultFound: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    authState.currentUser = {
      uid: 'u1',
      isAnonymous: false,
      getIdToken: async () => 'token-123',
    };

    const result = await evaluateOpenTaskWithClient(
      {
        subjectId: 'math',
        prompt: 'Rozwiąż równanie.',
        studentAnswer: 'Zdjęcie odręcznych obliczeń.',
        expectedResult: 'x = 2',
        explanationSteps: [],
        openKind: 'open_calculation',
        imageBase64: 'data:image/jpeg;base64,QUJD',
      },
      mathRubric,
    );

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/ai/evaluate-open');

    const body = JSON.parse(String(calls[0].init.body)) as Record<string, unknown>;
    assert.equal(body.openKind, 'open_calculation');
    assert.equal(body.imageBase64, 'data:image/jpeg;base64,QUJD');
    assert.equal(body.subjectId, 'math');

    const headers = calls[0].init.headers as Record<string, string>;
    assert.equal(headers.Authorization, 'Bearer token-123');

    assert.equal(result.score, 2);
    assert.equal(result.label, 'Ocena AI Tutora');
    assert.equal(result.isSimulatedPhase1, false);
  } finally {
    globalThis.fetch = originalFetch;
    authState.currentUser = null;
  }
});

test('evaluateOpenTaskWithClient gościa i anonimowego konta kieruje na ocenę offline', async () => {
  const calls: string[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: unknown) => {
    calls.push(String(url));
    throw new Error('fetch should not be called');
  }) as typeof fetch;

  try {
    authState.currentUser = null;
    const guest = await evaluateOpenTaskWithClient(
      {
        subjectId: 'math',
        prompt: 'Oblicz obwód prostokąta.',
        studentAnswer:
          'Obliczam obwód: dodaję długości wszystkich boków, sprawdzam pole i otrzymuję wynik 24.',
        expectedResult: '24',
        explanationSteps: [],
      },
      mathRubric,
    );
    assert.equal(guest.score, 2);
    assert.equal(guest.label, 'Ocena symulowana (Faza 1)');

    authState.currentUser = {
      uid: 'anon',
      isAnonymous: true,
      getIdToken: async () => 'anon-token',
    };
    const anonymous = await evaluateOpenTaskWithClient(
      {
        subjectId: 'math',
        prompt: 'Oblicz obwód prostokąta.',
        studentAnswer:
          'Obliczam obwód: dodaję długości wszystkich boków, sprawdzam pole i otrzymuję wynik 24.',
        expectedResult: '24',
        explanationSteps: [],
      },
      mathRubric,
    );
    assert.equal(anonymous.score, 2);
    assert.equal(calls.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    authState.currentUser = null;
  }
});

test('evaluateOpenTaskWithClient przy 403 pro_required płynnie wraca do oceny lokalnej', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(
      JSON.stringify({ error: 'Wymagany Pass E8 Pro.', code: 'pro_required', fallback: true }),
      { status: 403, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    authState.currentUser = {
      uid: 'free',
      isAnonymous: false,
      getIdToken: async () => 'free-token',
    };
    const result = await evaluateOpenTaskWithClient(
      {
        subjectId: 'math',
        prompt: 'Oblicz obwód prostokąta.',
        studentAnswer:
          'Obliczam obwód: dodaję długości wszystkich boków, sprawdzam pole i otrzymuję wynik 24.',
        expectedResult: '24',
        explanationSteps: [],
      },
      mathRubric,
    );
    assert.equal(calls, 1);
    assert.equal(result.score, 2);
    assert.notEqual(result.label, 'Ocena AI Tutora');
    assert.equal(result.isSimulatedPhase1, true);
  } finally {
    globalThis.fetch = originalFetch;
    authState.currentUser = null;
  }
});
