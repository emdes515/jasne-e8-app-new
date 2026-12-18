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
  LESSON_CHAT_FREE_DAILY_AI_CHECKS,
  LESSON_CHAT_MAX_ANSWER_LENGTH,
  LESSON_CHAT_MAX_HISTORY_MESSAGES,
  LESSON_CHAT_MAX_QUESTION_LENGTH,
  buildLessonCardContext,
  buildLessonChatRequest,
  buildLessonTaskContext,
  classifyLessonChatHttpError,
  formatFreeQuestionCount,
  formatLessonChatFreeBadge,
  getLessonChatStarterPrompts,
  isLessonChatResponse,
  isPassE8ProClaim,
  isPassE8ProEntitlement,
  lessonChatWarsawDay,
  readDailyFreeChecksUsed,
  resolveLessonChatAccess,
  shouldShowGlobalLumiTutor,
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

test('zalogowane konto bez Pro czatuje w dziennym limicie, gość — zachęta do logowania', () => {
  assert.equal(
    resolveLessonChatAccess({ hasStudentAccount: true, hasProPass: true }),
    'pro_chat'
  );
  // Darmowe codzienne pytania: licznik znany i poniżej limitu.
  assert.equal(
    resolveLessonChatAccess({
      hasStudentAccount: true,
      hasProPass: false,
      dailyFreeChecksUsed: 0,
    }),
    'pro_chat'
  );
  assert.equal(
    resolveLessonChatAccess({
      hasStudentAccount: true,
      hasProPass: false,
      dailyFreeChecksUsed: LESSON_CHAT_FREE_DAILY_AI_CHECKS - 1,
    }),
    'pro_chat'
  );
  // Limit wyczerpany — karta Pass E8 Pro.
  assert.equal(
    resolveLessonChatAccess({
      hasStudentAccount: true,
      hasProPass: false,
      dailyFreeChecksUsed: LESSON_CHAT_FREE_DAILY_AI_CHECKS,
    }),
    'upgrade'
  );
  // Nieznany stan przed odczytem uprawnień — czat optymistycznie, limit pilnuje serwer.
  assert.equal(
    resolveLessonChatAccess({ hasStudentAccount: true, hasProPass: false }),
    'pro_chat'
  );
  assert.equal(
    resolveLessonChatAccess({
      hasStudentAccount: true,
      hasProPass: false,
      dailyFreeChecksUsed: null,
    }),
    'pro_chat'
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

test('czyta dzienny licznik darmowych sprawdzeń z dokumentu entitlements', () => {
  const now = 1_700_000_000_000;
  const day = lessonChatWarsawDay(now);
  assert.equal(
    readDailyFreeChecksUsed({ aiQuota: { dailyFreeUsed: 2, dailyFreeDay: day } }, now),
    2
  );
  // Licznik z innego dnia (albo bez dnia) nie liczy się do dzisiejszego limitu.
  assert.equal(
    readDailyFreeChecksUsed({ aiQuota: { dailyFreeUsed: 5, dailyFreeDay: '2020-01-01' } }, now),
    0
  );
  assert.equal(readDailyFreeChecksUsed({ aiQuota: { dailyFreeDay: day } }, now), 0);
  assert.equal(readDailyFreeChecksUsed({}, now), 0);
  // Nieczytelny dokument albo licznik — stan nieznany.
  assert.equal(readDailyFreeChecksUsed(null, now), null);
  assert.equal(readDailyFreeChecksUsed({ aiQuota: 'x' }, now), null);
  assert.equal(
    readDailyFreeChecksUsed({ aiQuota: { dailyFreeUsed: -1, dailyFreeDay: day } }, now),
    null
  );
});

test('polska odmiana licznika darmowych pytań', () => {
  assert.equal(formatFreeQuestionCount(1), '1 pytanie');
  assert.equal(formatFreeQuestionCount(3), '3 pytania');
  assert.equal(formatFreeQuestionCount(5), '5 pytań');
  assert.equal(formatFreeQuestionCount(12), '12 pytań');
});

test('plakietka dziennego limitu podaje pozostałe pytania i opcję Pro', () => {
  assert.equal(
    formatLessonChatFreeBadge(LESSON_CHAT_FREE_DAILY_AI_CHECKS),
    `Darmowe pytania dziś: ${LESSON_CHAT_FREE_DAILY_AI_CHECKS} z ${LESSON_CHAT_FREE_DAILY_AI_CHECKS}. Pass E8 Pro bez limitu`
  );
  assert.equal(
    formatLessonChatFreeBadge(1),
    `Darmowe pytania dziś: 1 z ${LESSON_CHAT_FREE_DAILY_AI_CHECKS}. Pass E8 Pro bez limitu`
  );
  assert.equal(
    formatLessonChatFreeBadge(0),
    `Darmowe pytania dziś: 0 z ${LESSON_CHAT_FREE_DAILY_AI_CHECKS}. Pass E8 Pro bez limitu`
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

// ---------------------------------------------------------------------------
// PR-12: Tryb ogólny (general), pełny kontekst zadania i reguła focusMode
// ---------------------------------------------------------------------------

test('buduje zapytanie w trybie general bez lessonId i odrzuca niedozwolone pola lekcji', () => {
  const general = buildLessonChatRequest({
    subjectId: 'polish',
    stage: 'general',
    question: 'Jak napisać rozprawkę na E8 bez błędu kardynalnego?',
    idempotencyKey: 'general_test_1',
  });

  assert.ok(general);
  assert.equal(general.stage, 'general');
  assert.equal(general.subjectId, 'polish');
  assert.equal(general.lessonId, undefined);
  assert.equal(general.chapterTitle, 'Tryb ogólny E8: Język polski');
  assert.equal(general.cardId, undefined);
  assert.equal(general.taskId, undefined);

  for (const invalid of [
    { subjectId: 'math', stage: 'general', cardId: 'essence', question: 'Pytanie testowe?' },
    { subjectId: 'math', stage: 'general', taskId: 'task:1.1:a', question: 'Pytanie testowe?' },
    {
      subjectId: 'math',
      stage: 'general',
      taskContext: { prompt: 'Treść', taskType: 'abcd' },
      question: 'Pytanie testowe?',
    },
    {
      subjectId: 'math',
      stage: 'general',
      cardContext: { title: 'Esencja' },
      question: 'Pytanie testowe?',
    },
  ]) {
    assert.equal(buildLessonChatRequest(invalid), null);
  }
});

test('buduje pełny taskContext bez klucza odpowiedzi oraz lekki cardContext bez poprawnej opcji checkpointu', () => {
  const taskContext = buildLessonTaskContext(
    {
      id: 'remote_task_ch02_7',
      subjectId: 'math',
      type: 'choice_with_reason',
      topicTag: 'Potęgi o wykładniku całkowitym',
      prompt: 'Czy liczba $2^3 \\cdot 2^4$ jest równa $2^7$? Wybierz odpowiedź i uzasadnienie.',
      options: [
        { id: 'T', label: 'Tak' },
        { id: 'N', label: 'Nie' },
      ],
      reasons: [
        { id: '1', label: 'przy mnożeniu potęg o tej samej podstawie dodajemy wykładniki' },
        { id: '2', label: 'przy mnożeniu potęg mnożymy wykładniki' },
      ],
      correctAnswer: 'T:1',
      explanation: '2^3 * 2^4 = 2^(3+4) = 2^7.',
      hints: ['Sprawdź podstawy potęg.', 'Zastosuj wzór a^m * a^n.', 'Dodaj wykładniki 3 i 4.'],
      examBadge: { label: 'CKE 2025', year: 2025, session: 'main' },
    },
    'Potęgi, pierwiastki i notacja wykładnicza'
  );

  assert.equal('correctAnswer' in (taskContext as unknown as Record<string, unknown>), false);
  assert.equal(taskContext.taskType, 'choice_with_reason');
  assert.deepEqual(taskContext.options, ['T. Tak', 'N. Nie']);
  assert.equal(taskContext.reasons?.length, 2);
  assert.equal(taskContext.examBadgeLabel, 'CKE 2025');

  const req = buildLessonChatRequest({
    lessonId: 'cloud_lesson_2_1',
    chapterTitle: 'Potęgi, pierwiastki i notacja wykładnicza',
    activeTabTitle: 'Zadanie 2 z 5',
    subjectId: 'math',
    stage: 'tasks',
    taskId: 'remote_task_ch02_7',
    taskContext,
    question: 'Które prawo działań na potęgach tu działa?',
    idempotencyKey: 'task_ctx_req_1',
  });
  assert.ok(req);
  assert.deepEqual(req.taskContext, taskContext);

  const cardContext = buildLessonCardContext({
    id: 'example',
    title: 'Przykład krok po kroku',
    subtitle: 'Dodawanie wykładników',
    steps: [{ stepNumber: 1, title: 'Wspólna podstawa', content: 'Zapisz $2^{3+4} = 2^7$.' }],
    checkpoint: {
      question: 'Ile to $5^2 \\cdot 5^3$?',
      options: [
        { id: 'A', label: '$5^5$' },
        { id: 'B', label: '$5^6$' },
      ],
      correctOptionId: 'A',
    },
  });
  assert.equal(JSON.stringify(cardContext).includes('correctOptionId'), false);
});

test('zwraca dopasowane pytania startowe dla przedmiotów i ukrywa globalny czat w focusMode', () => {
  for (const subjectId of ['math', 'polish', 'english'] as const) {
    const starters = getLessonChatStarterPrompts(subjectId, 'general');
    assert.ok(starters.length >= 2 && starters.length <= 3);
  }
  assert.equal(shouldShowGlobalLumiTutor({ focusMode: true }), false);
  assert.equal(shouldShowGlobalLumiTutor({ focusMode: false }), true);
  assert.equal(
    shouldShowGlobalLumiTutor({ focusMode: false, isDirectGameSession: true }),
    false
  );
});
