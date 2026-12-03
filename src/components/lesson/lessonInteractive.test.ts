// src/components/lesson/lessonInteractive.test.ts
// Testy logiki PR-06A: dobór mikro-gry do działu lekcji oraz budowa i walidacja
// zapytania do czatu lekcyjnego Lumi (czyste funkcje, bez Reacta i Firebase).

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LESSON_MINI_GAMES,
  deriveLessonChapterId,
  selectLessonMiniGame,
} from '../../data/lessonMiniGames';
import {
  LESSON_CHAT_MAX_ANSWER_LENGTH,
  LESSON_CHAT_MAX_HISTORY_MESSAGES,
  LESSON_CHAT_MAX_QUESTION_LENGTH,
  buildLessonChatRequest,
  classifyLessonChatHttpError,
  isLessonChatResponse,
  isPassE8ProClaim,
  isPassE8ProEntitlement,
  resolveLessonChatAccess,
} from '../../lib/lessonChat';

const mathLesson = (chapterNumber: number) => ({
  subjectId: 'math' as const,
  chapterNumber,
});

const baseRequest = {
  lessonId: 'lesson:1.1',
  chapterTitle: 'Liczby, potęgi i pierwiastki',
  activeTabTitle: 'Przykład',
  subjectId: 'math',
  stage: 'theory',
  cardId: 'example',
};

// ---------------------------------------------------------------------------
// Dobór mikro-gry do działu
// ---------------------------------------------------------------------------

test('każdy dział matematyki 1–7 ma własną rozgrzewkę z czterema parami', () => {
  for (let chapter = 1; chapter <= 7; chapter += 1) {
    const lesson = mathLesson(chapter);
    const expectedChapterId = `math_ch${String(chapter).padStart(2, '0')}`;
    assert.equal(deriveLessonChapterId(lesson), expectedChapterId);

    const preset = selectLessonMiniGame(lesson);
    assert.ok(preset, `Brak presetu dla ${expectedChapterId}`);
    assert.equal(preset.chapterId, expectedChapterId);
    assert.equal(preset.engineType, 'pair_connect');
    assert.equal(preset.config.pairs.length, 4);
    assert.equal(LESSON_MINI_GAMES[expectedChapterId]?.id, preset.id);
  }
});

test('nieznany numer działu matematyki dostaje bezpieczną rozgrzewkę ogólną', () => {
  const preset = selectLessonMiniGame(mathLesson(99));
  assert.ok(preset);
  assert.equal(preset.chapterId, 'math_generic');
  assert.equal(preset.id, 'lesson_mini_math_generic');
});

test('przedmioty humanistyczne nie dostają rozgrzewki matematycznej', () => {
  assert.equal(deriveLessonChapterId({ subjectId: 'polish', chapterNumber: 1 }), null);
  assert.equal(deriveLessonChapterId({ subjectId: 'english', chapterNumber: 2 }), null);
  assert.equal(selectLessonMiniGame({ subjectId: 'polish', chapterNumber: 1 }), null);
  assert.equal(selectLessonMiniGame({ subjectId: 'english', chapterNumber: 2 }), null);
});

// ---------------------------------------------------------------------------
// Budowa zapytania do czatu lekcyjnego
// ---------------------------------------------------------------------------

test('buduje zapytanie z kontekstem lekcji i wymaganymi polami BFF', () => {
  const request = buildLessonChatRequest({
    ...baseRequest,
    chapterTitle: 'Liczby,\n potęgi i pierwiastki',
    question: '  Skąd wspólny mianownik?  ',
    idempotencyKey: 'lesson_chat_test_1',
  });

  assert.deepEqual(request, {
    lessonId: 'lesson:1.1',
    chapterTitle: 'Liczby, potęgi i pierwiastki',
    activeTabTitle: 'Przykład',
    subjectId: 'math',
    stage: 'theory',
    cardId: 'example',
    taskId: undefined,
    question: 'Skąd wspólny mianownik?',
    history: [],
    idempotencyKey: 'lesson_chat_test_1',
  });
});

test('generuje poprawny klucz idempotencji, gdy nie podano go wprost', () => {
  const request = buildLessonChatRequest({ ...baseRequest, question: 'Jak to policzyć?' });
  assert.ok(request);
  assert.match(request.idempotencyKey, /^[a-zA-Z0-9_:-]{1,128}$/);
});

test('odrzuca zapytanie bez kontekstu lekcji lub bez przedmiotu i etapu', () => {
  assert.equal(
    buildLessonChatRequest({ ...baseRequest, lessonId: '', question: 'Jak to policzyć?' }),
    null
  );
  assert.equal(
    buildLessonChatRequest({ ...baseRequest, activeTabTitle: '', question: 'Jak to policzyć?' }),
    null
  );
  assert.equal(
    buildLessonChatRequest({ ...baseRequest, subjectId: 'historia', question: 'Jak to policzyć?' }),
    null
  );
  assert.equal(
    buildLessonChatRequest({ ...baseRequest, stage: 'summary', question: 'Jak to policzyć?' }),
    null
  );
  assert.equal(
    buildLessonChatRequest({ ...baseRequest, cardId: 'nieznana', question: 'Jak to policzyć?' }),
    null
  );
});

test('odrzuca pytanie za krótkie, puste lub przekraczające limit', () => {
  assert.equal(buildLessonChatRequest({ ...baseRequest, question: '   ' }), null);
  assert.equal(buildLessonChatRequest({ ...baseRequest, question: 'ok' }), null);
  assert.equal(
    buildLessonChatRequest({
      ...baseRequest,
      question: 'a'.repeat(LESSON_CHAT_MAX_QUESTION_LENGTH + 1),
    }),
    null
  );
});

test('przycina historię do sześciu wiadomości i odrzuca błędne wpisy', () => {
  const history = Array.from({ length: 9 }, (_, index) => ({
    role: index % 2 === 0 ? 'user' : 'assistant',
    text: `Wiadomość ${index + 1}`,
  }));

  const request = buildLessonChatRequest({ ...baseRequest, question: 'A ten krok?', history });
  assert.ok(request);
  assert.equal(request.history.length, LESSON_CHAT_MAX_HISTORY_MESSAGES);
  assert.equal(request.history[0]?.text, 'Wiadomość 4');

  assert.equal(
    buildLessonChatRequest({
      ...baseRequest,
      question: 'A ten krok?',
      history: [{ role: 'system', text: 'Nie wolno' }],
    }),
    null
  );
  assert.equal(
    buildLessonChatRequest({
      ...baseRequest,
      question: 'A ten krok?',
      history: [{ role: 'user', text: '   ' }],
    }),
    null
  );
});

test('taskId jest dozwolony wyłącznie na etapie zadań', () => {
  assert.equal(
    buildLessonChatRequest({
      ...baseRequest,
      stage: 'theory',
      taskId: 'task:1.1:a',
      question: 'Dlaczego tu jest błąd?',
    }),
    null
  );

  const request = buildLessonChatRequest({
    ...baseRequest,
    activeTabTitle: 'Zadanie',
    stage: 'tasks',
    cardId: undefined,
    taskId: 'task:1.1:a',
    question: 'Dlaczego tu jest błąd?',
  });
  assert.ok(request);
  assert.equal(request.taskId, 'task:1.1:a');
  assert.equal(request.cardId, undefined);
});

// ---------------------------------------------------------------------------
// Odpowiedź serwera i dostęp do czatu
// ---------------------------------------------------------------------------

test('rozpoznaje poprawną odpowiedź Lumi i odrzuca błędne kształty', () => {
  assert.equal(isLessonChatResponse({ answer: 'Krok 1: sprowadź do wspólnego mianownika.' }), true);
  assert.equal(
    isLessonChatResponse({ answer: 'Odpowiedź', quotaRemaining: { monthly_plan: 3 } }),
    true
  );
  assert.equal(isLessonChatResponse({ answer: '   ' }), false);
  assert.equal(isLessonChatResponse({ answer: 'x'.repeat(LESSON_CHAT_MAX_ANSWER_LENGTH + 1) }), false);
  assert.equal(isLessonChatResponse({}), false);
  assert.equal(isLessonChatResponse('odpowiedź'), false);
  assert.equal(isLessonChatResponse(null), false);
});

test('konto bez Pass E8 Pro dostaje kartę ulepszenia, gość — zachętę do logowania', () => {
  assert.equal(
    resolveLessonChatAccess({ hasStudentAccount: true, hasProPass: true }),
    'pro_chat'
  );
  assert.equal(
    resolveLessonChatAccess({ hasStudentAccount: true, hasProPass: false }),
    'upgrade'
  );
  assert.equal(
    resolveLessonChatAccess({ hasStudentAccount: false, hasProPass: false }),
    'sign_in'
  );
  // Claim Pro nie działa bez aktywnego konta.
  assert.equal(
    resolveLessonChatAccess({ hasStudentAccount: false, hasProPass: true }),
    'sign_in'
  );
});

test('czyta wyłącznie jednoznaczne claimy Pass E8 Pro', () => {
  assert.equal(isPassE8ProClaim({ passE8Pro: true }), true);
  assert.equal(isPassE8ProClaim({ e8Pro: true }), true);
  assert.equal(isPassE8ProClaim({ isPro: true }), true);
  assert.equal(isPassE8ProClaim({ passE8Pro: false }), false);
  assert.equal(isPassE8ProClaim({}), false);
  assert.equal(isPassE8ProClaim(null), false);
  assert.equal(isPassE8ProClaim('admin'), false);
});

test('odrzuca lessonId zawierające białe znaki', () => {
  for (const lessonId of ['lesson 1.1', 'lesson\n1.1', ' lesson:1.1', 'lesson:1.1\n']) {
    assert.equal(
      buildLessonChatRequest({ ...baseRequest, lessonId, question: 'Jak to policzyć?' }),
      null
    );
  }
});

test('rozpoznaje aktywny Pass E8 Pro z dokumentu Firestore entitlements', () => {
  const now = 1_700_000_000_000;
  assert.equal(
    isPassE8ProEntitlement({ plan: 'pro_monthly', planStatus: 'active' }, now),
    true
  );
  assert.equal(
    isPassE8ProEntitlement(
      { plan: 'pro_season', planStatus: 'active', planExpiresAt: { toMillis: () => now + 60_000 } },
      now
    ),
    true
  );
  assert.equal(
    isPassE8ProEntitlement(
      { plan: 'pro_year', planStatus: 'active', planExpiresAt: { toMillis: () => now - 1 } },
      now
    ),
    false
  );
  assert.equal(
    isPassE8ProEntitlement({ plan: 'pro_monthly', planStatus: 'expired' }, now),
    false
  );
  assert.equal(
    isPassE8ProEntitlement({ plan: 'free', planStatus: 'active' }, now),
    false
  );
  assert.equal(isPassE8ProEntitlement(null, now), false);
});

test('rozróżnia 401 invalid_app od wygasłej sesji użytkownika', () => {
  assert.deepEqual(
    classifyLessonChatHttpError(401, {
      code: 'invalid_app',
      error: 'Weryfikacja aplikacji nie powiodła się.',
    }),
    { status: 'invalid_app', message: 'Weryfikacja aplikacji nie powiodła się.' }
  );
  assert.deepEqual(
    classifyLessonChatHttpError(401, { code: 'unauthorized', error: 'Wymagana jest ważna sesja.' }),
    { status: 'unauthenticated' }
  );
  assert.deepEqual(classifyLessonChatHttpError(403, null), { status: 'upgrade_required' });
});
