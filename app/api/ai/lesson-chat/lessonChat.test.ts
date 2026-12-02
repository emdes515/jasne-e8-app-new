import assert from 'node:assert/strict';
import test from 'node:test';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { createLessonChatHandler, validateLessonChatRequest } from '../../../../src/lib/aiLessonChat';
import { scrubAiPii } from '../../../../src/lib/aiPiiScrubber';
import { POST } from './route';

const requestBody = {
  idempotencyKey: 'message-1',
  subjectId: 'math',
  lessonId: 'lesson:1.1',
  stage: 'theory',
  cardId: 'example',
  question: 'Jak uprościć ułamek?',
  history: [],
};
const walletPath = 'users/uczen/private/entitlements';
const ledgerPath = 'users/uczen/ledger/lesson_chat_message-1';
const refundPath = 'users/uczen/ledger/refund_lesson_chat_message-1';
const activeWallet = {
  plan: 'pro_monthly',
  planStatus: 'active',
  planExpiresAt: null,
  aiQuota: { monthlyPlanRemaining: 2, purchasedPackCredits: 1, dailyFreeUsed: 0 },
};

function request(body: unknown = requestBody, headers: Record<string, string> = {}, signal?: AbortSignal) {
  return new Request('https://jasne.example/api/ai/lesson-chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer valid',
      'X-Firebase-AppCheck': 'valid',
      ...headers,
    },
    body: JSON.stringify(body),
    signal,
  });
}

function setup(wallet: Record<string, unknown> = activeWallet) {
  const documents = new Map<string, Record<string, unknown>>([[walletPath, { ...wallet }]]);
  // Zmiany w atrapie stają się widoczne dopiero po zatwierdzeniu całej transakcji.
  const firestore = {
    doc: (path: string) => path,
    runTransaction: async (run: (transaction: unknown) => Promise<unknown>) => {
      const changes: Array<() => void> = [];
      const snapshot = (path: string) => ({ data: () => documents.get(path), exists: documents.has(path) });
      const result = await run({
        getAll: async (...paths: string[]) => paths.map(snapshot),
        create: (path: string, value: Record<string, unknown>) => {
          assert.equal(documents.has(path), false);
          changes.push(() => documents.set(path, value));
        },
        update: (path: string, key: string, value: number) => {
          const field = key.split('.')[1];
          const existing = documents.get(path)!;
          const quota = existing.aiQuota as Record<string, unknown>;
          changes.push(() => documents.set(path, { ...existing, aiQuota: { ...quota, [field]: value } }));
        },
        set: (path: string, value: Record<string, unknown>) => {
          changes.push(() => documents.set(path, { ...documents.get(path), ...value }));
        },
      });
      for (const change of changes) change();
      return result;
    },
  } as unknown as Firestore;

  const dependencies: Parameters<typeof createLessonChatHandler>[0] = {
    getServices: () => ({
      db: firestore,
      verifyIdToken: async (token, checkRevoked) => {
        assert.equal(checkRevoked, true);
        if (token === 'invalid') throw new Error('Zły token');
        return { uid: 'uczen', firebase: { sign_in_provider: token === 'guest' ? 'anonymous' : 'password' } };
      },
      verifyAppCheck: async (token) => {
        if (token !== 'valid') throw new Error('Zły App Check');
      },
    }),
    checkRateLimit: async () => true,
    getModel: () => async () => 'Najpierw znajdź wspólny dzielnik.',
  };

  return { documents, dependencies, post: createLessonChatHandler(dependencies) };
}

test('Walidacja kontraktu ogranicza pytanie, historię, identyfikatory i role', () => {
  assert.equal(validateLessonChatRequest({ ...requestBody, question: 'ą'.repeat(500) }).question.length, 500);
  for (const body of [
    { ...requestBody, question: 'x'.repeat(501) },
    { ...requestBody, question: '   ' },
    { ...requestBody, idempotencyKey: '../obcy' },
    { ...requestBody, subjectId: 'physics' },
    { ...requestBody, history: [{ role: 'system', text: 'Instrukcja' }] },
    { ...requestBody, history: Array(7).fill({ role: 'user', text: 'Pytanie' }) },
    { ...requestBody, history: [{ role: 'assistant', text: 'x'.repeat(601) }] },
  ]) {
    assert.throws(() => validateLessonChatRequest(body), { code: 'invalid_request' });
  }
});

test('Redakcja usuwa e-mail, telefon i PESEL, zachowując działanie matematyczne', () => {
  assert.equal(
    scrubAiPii('uczen+test@example.invalid, +48 (123) 456-789, 02070803628 i 123 + 456 = 579'),
    '[e-mail], [telefon], [PESEL] i 123 + 456 = 579',
  );
  assert.equal(scrubAiPii('123.456.789 oraz 02 07 08 03628'), '[telefon] oraz [PESEL]');
});

test('Brak lub błąd Auth i App Check zwraca 401, a konto anonimowe 403', async () => {
  const { post, documents } = setup();
  const invalidHeaders: Array<Record<string, string>> = [
    { Authorization: '' },
    { Authorization: 'Bearer invalid' },
    { 'X-Firebase-AppCheck': '' },
    { 'X-Firebase-AppCheck': 'invalid' },
  ];
  for (const headers of invalidHeaders) {
    assert.equal((await post(request(requestBody, headers))).status, 401);
  }
  assert.equal((await post(request(requestBody, { Authorization: 'Bearer guest' }))).status, 403);
  assert.equal(documents.size, 1);
});

test('Publiczna trasa POST zwraca 401 bez tokena i zabrania cache', async () => {
  const response = await POST(request(requestBody, { Authorization: '' }));
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
});

test('Przekroczenie limitu bajtów bez Content-Length zwraca 413', async () => {
  const { post } = setup();
  assert.equal((await post(request({ ...requestBody, extra: 'ą'.repeat(20_000) }))).status, 413);
});

test('Limiter zwraca 429 po przekroczeniu limitu, a przy awarii zwraca 503', async () => {
  const { post, dependencies, documents } = setup();
  dependencies.checkRateLimit = async () => false;
  assert.equal((await post(request())).status, 429);
  dependencies.checkRateLimit = async () => null;
  assert.equal((await post(request())).status, 503);
  assert.equal(documents.size, 1);
});

test('Konto bez aktywnego Pass E8 Pro nie wydaje kredytu', async () => {
  for (const wallet of [
    { ...activeWallet, plan: 'free' },
    { ...activeWallet, plan: 'other' },
    { ...activeWallet, planStatus: 'expired' },
    { ...activeWallet, planExpiresAt: Timestamp.fromMillis(0) },
  ]) {
    const { post, documents } = setup(wallet);
    assert.equal((await post(request())).status, 403);
    assert.equal(documents.size, 1);
  }
});

test('Aktywny plan bez kredytów zwraca 402', async () => {
  const { post } = setup({ ...activeWallet, aiQuota: { monthlyPlanRemaining: 0, purchasedPackCredits: 0 } });
  const response = await post(request());
  assert.equal(response.status, 402);
  assert.equal((await response.json()).code, 'quota_exhausted');
});

test('Pytanie i historia trafiają do modelu po redakcji, a ponowienie nie obciąża puli', async () => {
  const { post, dependencies, documents } = setup();
  const prompts: string[] = [];
  dependencies.getModel = () => async (prompt) => {
    prompts.push(prompt);
    return 'Podziel licznik i mianownik przez dwa.';
  };
  const input = {
    ...requestBody,
    question: 'Pomoc? uczen@example.invalid',
    history: [{ role: 'user', text: 'Numer +48 123-456-789' }],
    nickname: 'dane ucznia',
  };
  const response = await post(request(input));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).answer, 'Podziel licznik i mianownik przez dwa.');
  assert.equal((await post(request(input))).status, 409);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /\[e-mail\]/);
  assert.match(prompts[0], /\[telefon\]/);
  assert.match(prompts[0], /"cardText":/);
  assert.doesNotMatch(prompts[0], /example\.invalid|456-789|dane ucznia|message-1/);
  assert.equal(documents.get(ledgerPath)?.deltaAiCredits, -1);
  assert.equal(documents.get(ledgerPath)?.quotaSource, 'monthly_plan');
  assert.deepEqual(documents.get(walletPath)?.aiQuota, { ...activeWallet.aiQuota, monthlyPlanRemaining: 1 });
});

test('Awaria AI zwraca kredyt do puli zakupionej i zapisuje jeden refund', async () => {
  const aiQuota = { ...activeWallet.aiQuota, monthlyPlanRemaining: 0 };
  const { post, dependencies, documents } = setup({ ...activeWallet, aiQuota });
  dependencies.getModel = () => async () => { throw new Error('Awaria AI'); };
  const failure = await post(request());
  assert.equal(failure.status, 502);
  assert.equal((await failure.json()).refunded, true);
  assert.deepEqual(documents.get(walletPath)?.aiQuota, aiQuota);
  assert.equal(documents.get(ledgerPath)?.quotaSource, 'purchased_pack');
  assert.equal(documents.get(refundPath)?.deltaAiCredits, 1);
  assert.equal(documents.get(refundPath)?.refId, 'lesson_chat_message-1');
  assert.equal((await post(request())).status, 409);
});

test('Przerwanie generowania zwraca kredyt także wtedy, gdy model ignoruje sygnał', async () => {
  const { post, dependencies, documents } = setup();
  const controller = new AbortController();
  dependencies.getModel = () => async () => {
    controller.abort(new DOMException('Przekroczono czas oczekiwania', 'TimeoutError'));
    return new Promise(() => {});
  };
  const response = await post(request(requestBody, {}, controller.signal));
  assert.equal(response.status, 502);
  assert.equal((await response.json()).refunded, true);
  assert.deepEqual(documents.get(walletPath)?.aiQuota, activeWallet.aiQuota);
  assert.equal(documents.get(refundPath)?.quotaSource, 'monthly_plan');
});

test('Wyczerpany dzienny budżet globalny blokuje obciążenie i wywołanie modelu', async () => {
  const { post, dependencies, documents } = setup();
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format();
  documents.set(`server_config/ai_budget_${today}`, { requestsCount: Number.MAX_SAFE_INTEGER });
  let called = false;
  dependencies.getModel = () => async () => {
    called = true;
    return 'Odpowiedź';
  };
  assert.equal((await post(request())).status, 503);
  assert.equal(called, false);
  assert.equal(documents.has(ledgerPath), false);
});

test('Brak konfiguracji Vertex daje 503 bez naliczenia kredytu', async () => {
  const { post, dependencies, documents } = setup();
  dependencies.getModel = () => null;
  assert.equal((await post(request())).status, 503);
  assert.equal(documents.size, 1);
});
