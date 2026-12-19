import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { chargeOpenEvaluation } from '../../../../src/lib/aiOpenEvalGate';
import { LESSON_CHAT_FREE_DAILY_AI_CHECKS } from '../../../../src/lib/lessonChat';

const walletPath = 'users/uczen/private/entitlements';
const freeWallet = { plan: 'free', planStatus: 'none', planExpiresAt: null, aiQuota: { dailyFreeUsed: 0 } };
const proWallet = {
  plan: 'pro_monthly',
  planStatus: 'active',
  planExpiresAt: Timestamp.fromMillis(Date.now() + 86_400_000),
  aiQuota: { monthlyPlanRemaining: 1, purchasedPackCredits: 0 },
};

function setup(wallet: Record<string, unknown>) {
  const documents = new Map<string, Record<string, unknown>>([[walletPath, { ...wallet }]]);
  const db = {
    doc: (path: string) => path,
    runTransaction: async (run: (transaction: unknown) => Promise<unknown>) => {
      const changes: Array<() => void> = [];
      const result = await run({
        getAll: async (...paths: string[]) =>
          paths.map((path) => ({ data: () => documents.get(path), exists: documents.has(path) })),
        create: (path: string, value: Record<string, unknown>) => {
          assert.equal(documents.has(path), false);
          changes.push(() => documents.set(path, value));
        },
        update: (path: string, ...pairs: unknown[]) => {
          changes.push(() => {
            const existing = documents.get(path)!;
            const quota = { ...((existing.aiQuota as Record<string, unknown> | undefined) ?? {}) };
            for (let i = 0; i < pairs.length; i += 2) quota[(pairs[i] as string).split('.')[1]] = pairs[i + 1];
            documents.set(path, { ...existing, aiQuota: quota });
          });
        },
        set: (path: string, value: Record<string, unknown>) => {
          changes.push(() => documents.set(path, { ...documents.get(path), ...value }));
        },
      });
      for (const change of changes) change();
      return result;
    },
  } as unknown as Firestore;
  return { db, documents };
}

const quotaOf = (documents: Map<string, Record<string, unknown>>) =>
  documents.get(walletPath)!.aiQuota as Record<string, unknown>;

test('Darmowe konto dostaje 1 ocenę AI zadania otwartego dziennie, kolejna to 403 pro_required z fallbackiem', async () => {
  assert.equal(LESSON_CHAT_FREE_DAILY_AI_CHECKS, 1);
  const { db, documents } = setup(freeWallet);
  const first = await chargeOpenEvaluation(db, 'uczen', { estimatedTokens: 500, idempotencyKey: 'a' });
  assert.equal(first.allowed, true);
  assert.equal(quotaOf(documents).dailyFreeUsed, 1);
  const ledger = documents.get('users/uczen/ledger/evaluate_open_a');
  assert.equal(ledger?.type, 'ai_check');
  assert.equal(ledger?.refId, 'evaluate_open');

  const second = await chargeOpenEvaluation(db, 'uczen', { estimatedTokens: 500, idempotencyKey: 'b' });
  assert.equal(second.allowed, false);
  if (second.allowed) return;
  assert.equal(second.status, 403);
  assert.equal(second.body.code, 'pro_required');
  assert.equal(second.body.fallback, true);
  assert.equal(documents.has('users/uczen/ledger/evaluate_open_b'), false);
  assert.equal(quotaOf(documents).dailyFreeUsed, 1);
});

test('Brak dokumentu uprawnień blokuje ocenę AI jako pro_required', async () => {
  const { db, documents } = setup(freeWallet);
  documents.delete(walletPath);
  const gate = await chargeOpenEvaluation(db, 'uczen', { estimatedTokens: 500 });
  assert.equal(gate.allowed, false);
  if (!gate.allowed) assert.equal(gate.status, 403);
});

test('Pass E8 Pro pobiera z puli miesięcznej, a po wyczerpaniu puli zwraca 402', async () => {
  const { db, documents } = setup(proWallet);
  const first = await chargeOpenEvaluation(db, 'uczen', { estimatedTokens: 500, idempotencyKey: 'p1' });
  assert.equal(first.allowed, true);
  assert.equal(quotaOf(documents).monthlyPlanRemaining, 0);
  assert.equal(documents.get('users/uczen/ledger/evaluate_open_p1')?.quotaSource, 'monthly_plan');
  const second = await chargeOpenEvaluation(db, 'uczen', { estimatedTokens: 500, idempotencyKey: 'p2' });
  assert.equal(second.allowed, false);
  if (!second.allowed) {
    assert.equal(second.status, 402);
    assert.equal(second.body.fallback, true);
  }
});

test('Zwrot po nieudanej ocenie przywraca darmowe sprawdzenie i jest idempotentny', async () => {
  const { db, documents } = setup(freeWallet);
  const gate = await chargeOpenEvaluation(db, 'uczen', { estimatedTokens: 500, idempotencyKey: 'r' });
  assert.equal(gate.allowed, true);
  if (!gate.allowed) return;
  await gate.refund();
  await gate.refund();
  assert.equal(quotaOf(documents).dailyFreeUsed, 0);
  assert.equal(documents.get('users/uczen/ledger/refund_evaluate_open_r')?.deltaAiCredits, 1);
  const again = await chargeOpenEvaluation(db, 'uczen', { estimatedTokens: 500, idempotencyKey: 'r2' });
  assert.equal(again.allowed, true);
});

test('Trasa evaluate-open pobiera kredyt przed wywołaniem dostawców AI i zwraca go po porażce', () => {
  const source = readFileSync(new URL('./route.ts', import.meta.url), 'utf8');
  const charge = source.indexOf('chargeOpenEvaluation(');
  const providers = source.indexOf('await evaluateWithProviders(');
  assert.ok(charge > 0 && providers > charge, 'bramka musi poprzedzać dostawców AI');
  assert.match(source, /if \(!gate\.allowed\) return json\(gate\.body, gate\.status\)/);
  assert.match(source, /gate\.refund\(\)/);
});

/**
 * Uruchamia prawdziwy handler POST na atrapach Auth, Firestore i sieci.
 * Zwraca odpowiedź oraz hosty dostawców AI, z którymi połączyła się trasa.
 */
async function postWithProviders(env: Record<string, string | undefined>) {
  const { deleteApp, initializeApp } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  const { getFirebaseAdminApp, getFirebaseAdminFirestore } = await import(
    '../../../../src/lib/firebaseAdmin'
  );
  const { POST } = await import('./route');

  const managedEnv = {
    GEMINI_API_KEY: undefined,
    GOOGLE_API_KEY: undefined,
    MISTRAL_API_KEY: undefined,
    ALLOW_DIRECT_GEMINI_API: undefined,
    ...env,
  };
  const previousEnv = Object.fromEntries(Object.keys(managedEnv).map((key) => [key, process.env[key]]));
  const applyEnv = (values: Record<string, string | undefined>) => {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };

  const existingApp = getFirebaseAdminApp();
  const app = existingApp ?? initializeApp({ projectId: 'demo-evaluate-open' });
  const auth = getAuth(app);
  const firestore = getFirebaseAdminFirestore(app);
  const prevVerifyIdToken = auth.verifyIdToken;
  const prevDoc = firestore.doc;
  const prevRunTransaction = firestore.runTransaction;
  const originalFetch = globalThis.fetch;
  const hosts: string[] = [];
  const { db, documents } = setup(proWallet);
  try {
    applyEnv(managedEnv);
    Object.assign(auth, {
      verifyIdToken: async () => ({ uid: 'uczen', firebase: { sign_in_provider: 'password' } }),
    });
    Object.assign(firestore, { doc: db.doc, runTransaction: db.runTransaction });
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const { hostname } = new URL(input instanceof Request ? input.url : String(input));
      hosts.push(hostname);
      const text = JSON.stringify({ score: 2, feedback: 'Dobrze.', expectedResultFound: true });
      return hostname === 'api.mistral.ai'
        ? Response.json({ choices: [{ message: { content: text } }] })
        : Response.json({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] });
    }) as typeof fetch;

    const response = await POST(
      new Request('http://localhost/api/ai/evaluate-open', {
        method: 'POST',
        headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: 'math',
          prompt: 'Oblicz 2 + 2.',
          studentAnswer: '2 + 2 = 4',
          expectedResult: '4',
          explanationSteps: ['Dodaj liczby.'],
        }),
      })
    );
    return {
      status: response.status,
      body: (await response.json()) as Record<string, unknown>,
      hosts,
      remaining: quotaOf(documents).monthlyPlanRemaining,
    };
  } finally {
    globalThis.fetch = originalFetch;
    Object.assign(auth, { verifyIdToken: prevVerifyIdToken });
    Object.assign(firestore, { doc: prevDoc, runTransaction: prevRunTransaction });
    applyEnv(previousEnv);
    if (!existingApp) {
      await deleteApp(app);
    }
  }
}

const GEMINI_HOST = 'generativelanguage.googleapis.com';

test('Bezpośrednie Gemini API jest domyślnie wyłączone, a ocenę wykonuje Mistral', async () => {
  for (const flag of [undefined, '', 'false', '1', 'TRUE']) {
    const result = await postWithProviders({
      GEMINI_API_KEY: 'gemini-test',
      GOOGLE_API_KEY: 'google-test',
      MISTRAL_API_KEY: 'mistral-test',
      ALLOW_DIRECT_GEMINI_API: flag,
    });
    assert.equal(result.status, 200, String(flag));
    assert.equal(result.body.score, 2);
    assert.deepEqual(result.hosts, ['api.mistral.ai'], String(flag));
  }
});

test('Sam klucz Gemini bez zgody w ALLOW_DIRECT_GEMINI_API daje ocenę lokalną bez pobrania kredytu', async () => {
  const result = await postWithProviders({ GEMINI_API_KEY: 'gemini-test' });
  assert.equal(result.status, 503);
  assert.deepEqual(result.body, { fallback: true });
  assert.deepEqual(result.hosts, []);
  assert.equal(result.remaining, 1);
});

test('ALLOW_DIRECT_GEMINI_API=true włącza bezpośrednie Gemini API', async () => {
  const result = await postWithProviders({
    GEMINI_API_KEY: 'gemini-test',
    MISTRAL_API_KEY: 'mistral-test',
    ALLOW_DIRECT_GEMINI_API: 'true',
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.hosts, [GEMINI_HOST]);
});
