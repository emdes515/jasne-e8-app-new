import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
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

test('Bez jawnej zgody trasa pomija Gemini mimo obecności kluczy i korzysta z Mistrala lub oceny lokalnej', () => {
  // Osobny proces izoluje atrapy modułów Bun i zmienne środowiskowe od pozostałych testów.
  const script = `
    import { mock } from 'bun:test';
    const calls = [];
    mock.module('./src/lib/firebaseAdmin', () => ({
      getFirebaseAdminApp: () => ({}), getFirebaseAdminFirestore: () => ({}),
    }));
    mock.module('firebase-admin/auth', () => ({
      getAuth: () => ({ verifyIdToken: async () => ({ uid: 'uczen' }) }),
    }));
    mock.module('./src/lib/waitlistRateLimit', () => ({ checkSharedWaitlistRateLimit: async () => true }));
    mock.module('./src/lib/aiOpenEvalGate', () => ({
      chargeOpenEvaluation: async () => {
        calls.push('charge');
        return { allowed: true, refund: async () => {} };
      },
    }));
    mock.module('@google/genai', () => ({
      GoogleGenAI: class { constructor() { calls.push('gemini'); throw new Error(); } },
    }));
    mock.module('./src/lib/mistralAi', () => ({
      getMistralApiKey: () => process.env.MISTRAL_API_KEY,
      evaluateWithMistral: async () => {
        calls.push('mistral');
        return { score: 2, feedback: 'Dobrze', expectedResultFound: true };
      },
    }));
    const { POST } = await import('./app/api/ai/evaluate-open/route.ts');
    const evaluate = () => POST(new Request('http://localhost/api/ai/evaluate-open', {
      method: 'POST', headers: { authorization: 'Bearer test' },
      body: JSON.stringify({ subjectId: 'math', prompt: '1+1', studentAnswer: '2', expectedResult: '2', explanationSteps: [] }),
    }));
    process.env.GEMINI_API_KEY = process.env.GOOGLE_API_KEY = 'test';
    delete process.env.ALLOW_DIRECT_GEMINI_API;
    delete process.env.MISTRAL_API_KEY;
    const local = await evaluate();
    console.log(JSON.stringify([local.status, await local.json(), calls.splice(0)]));
    process.env.MISTRAL_API_KEY = 'test';
    for (const flag of [undefined, '1', 'true']) {
      if (flag) process.env.ALLOW_DIRECT_GEMINI_API = flag;
      console.log(JSON.stringify([(await evaluate()).status, calls.splice(0)]));
    }
  `;
  const child = spawnSync(process.execPath, ['-e', script], {
    cwd: fileURLToPath(new URL('../../../..', import.meta.url)),
    encoding: 'utf8',
  });
  assert.equal(child.status, 0, child.stderr);
  assert.deepEqual(child.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line)), [
    [503, { fallback: true }, []],
    [200, ['charge', 'mistral']],
    [200, ['charge', 'mistral']],
    [200, ['charge', 'gemini', 'mistral']],
  ]);
});

test('Trasa evaluate-open pobiera kredyt przed wywołaniem dostawców AI i zwraca go po porażce', () => {
  const source = readFileSync(new URL('./route.ts', import.meta.url), 'utf8');
  const charge = source.indexOf('chargeOpenEvaluation(');
  const providers = source.indexOf('await evaluateWithProviders(');
  assert.ok(charge > 0 && providers > charge, 'bramka musi poprzedzać dostawców AI');
  assert.match(source, /if \(!gate\.allowed\) return json\(gate\.body, gate\.status\)/);
  assert.match(source, /gate\.refund\(\)/);
});
