import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { findMathLesson } from '../data/mathLessonMock';
import { scrubAiPii } from './aiPiiScrubber';

const MAX_BODY_BYTES = 32_768;
export const LESSON_CHAT_MAX_OUTPUT_TOKENS = 384;
const MODEL_TIMEOUT_MS = 7_000;
const warsawDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' });
const idempotencyKeyPattern = /^[a-zA-Z0-9_:-]{1,128}$/;
const contentIdPattern = /^[a-zA-Z0-9_.:-]{1,128}$/;

const errors = {
  invalid_request: [400, 'Sprawdź dane pytania do Lumi.'],
  unauthorized: [401, 'Wymagana jest ważna sesja.'],
  invalid_app: [401, 'Weryfikacja aplikacji nie powiodła się.'],
  pro_required: [403, 'Czat Lumi wymaga zalogowanego konta z aktywnym Pass E8 Pro.'],
  quota_exhausted: [402, 'Pula pytań do Lumi została wyczerpana.'],
  duplicate_request: [409, 'Pytanie z tym identyfikatorem zostało już przyjęte.'],
  payload_too_large: [413, 'Żądanie przekracza dozwolony rozmiar.'],
  rate_limited: [429, 'Zbyt wiele pytań do Lumi. Spróbuj ponownie za kilka minut.'],
  ai_failed: [502, 'Lumi nie może teraz odpowiedzieć. Spróbuj ponownie.'],
  ai_unavailable: [503, 'Usługa czatu Lumi jest chwilowo niedostępna.'],
} as const;

export class LessonChatError extends Error {
  constructor(readonly code: keyof typeof errors) {
    super(errors[code][1]);
  }
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface LessonChatRequest {
  idempotencyKey: string;
  subjectId: 'math' | 'polish' | 'english';
  lessonId: string;
  stage: 'theory' | 'tasks';
  cardId?: 'essence' | 'formulas' | 'example' | 'trap';
  taskId?: string;
  question: string;
  history: ChatMessage[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isContentId(value: unknown): value is string {
  return typeof value === 'string' && contentIdPattern.test(value);
}

function isBoundedText(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && [...value].length <= limit;
}

export function validateLessonChatRequest(value: unknown): LessonChatRequest {
  if (!isRecord(value)) throw new LessonChatError('invalid_request');
  const { idempotencyKey, subjectId, lessonId, stage, cardId, taskId, question, history } = value;
  if (
    typeof idempotencyKey !== 'string' || !idempotencyKeyPattern.test(idempotencyKey) ||
    !isContentId(lessonId) || (taskId !== undefined && !isContentId(taskId)) ||
    (subjectId !== 'math' && subjectId !== 'polish' && subjectId !== 'english') ||
    (stage !== 'theory' && stage !== 'tasks') ||
    (cardId !== undefined && cardId !== 'essence' && cardId !== 'formulas' && cardId !== 'example' && cardId !== 'trap') ||
    !isBoundedText(question, 500) || !Array.isArray(history) || history.length > 6
  ) throw new LessonChatError('invalid_request');

  const messages = history.map((message): ChatMessage => {
    if (!isRecord(message) || (message.role !== 'user' && message.role !== 'assistant') ||
        !isBoundedText(message.text, 600)) throw new LessonChatError('invalid_request');
    return { role: message.role, text: message.text.trim() };
  });
  return { idempotencyKey, subjectId, lessonId, stage, cardId, taskId, question: question.trim(), history: messages };
}

async function readRequest(request: Request): Promise<LessonChatRequest> {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
    throw new LessonChatError('payload_too_large');
  }
  const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (!request.body || contentType !== 'application/json') throw new LessonChatError('invalid_request');

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      bytes += chunk.value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        throw new LessonChatError('payload_too_large');
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return validateLessonChatRequest(JSON.parse(text + decoder.decode()));
  } catch (error) {
    if (error instanceof LessonChatError) throw error;
    throw new LessonChatError('invalid_request');
  } finally {
    reader.releaseLock();
  }
}

function buildModelInput(input: LessonChatRequest): string {
  const lesson = input.subjectId === 'math' ? findMathLesson(input.lessonId) : undefined;
  const task = input.stage === 'tasks' ? lesson?.tasks.find(({ id }) => id === input.taskId) : undefined;
  const card = input.stage === 'theory' ? lesson?.theory.find(({ id }) => id === input.cardId) : undefined;
  const cardText = card && JSON.stringify({
    title: card.title,
    subtitle: card.subtitle,
    bullets: card.bullets,
    formulas: card.formulas,
    steps: card.steps,
    trap: card.trap,
  });
  return JSON.stringify({
    subjectId: input.subjectId,
    stage: input.stage,
    cardId: input.cardId,
    lessonTitle: lesson && scrubAiPii(lesson.title).slice(0, 200),
    cardText: cardText && scrubAiPii(cardText).slice(0, 1800),
    taskPrompt: task && scrubAiPii(task.prompt).slice(0, 1800),
    question: scrubAiPii(input.question),
    history: input.history.map(({ role, text }) => ({ role, text: scrubAiPii(text) })),
  });
}

const quotaFields = {
  monthly_plan: 'monthlyPlanRemaining',
  purchased_pack: 'purchasedPackCredits',
} as const;

interface Charge {
  quotaSource: keyof typeof quotaFields;
  monthlyPlanResetAt: number | null;
  quotaRemaining: {
    monthlyPlanRemaining: number;
    purchasedPackCredits: number;
  };
}

function toMillis(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (value instanceof Timestamp) return value.toMillis();
  throw new LessonChatError('ai_unavailable');
}

function counter(value: unknown): number {
  if (value === undefined) return 0;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new LessonChatError('ai_unavailable');
  }
  return value;
}

function references(db: Firestore, uid: string, key: string) {
  const txId = `lesson_chat_${key}`;
  return {
    txId,
    wallet: db.doc(`users/${uid}/private/entitlements`),
    debit: db.doc(`users/${uid}/ledger/${txId}`),
    refund: db.doc(`users/${uid}/ledger/refund_${txId}`),
  };
}

async function chargeCredit(
  db: Firestore, uid: string, input: LessonChatRequest, estimatedTokens: number,
): Promise<Charge> {
  const { wallet, debit } = references(db, uid, input.idempotencyKey);
  const dailyLimit = Number(process.env.AI_DAILY_LIMIT_REQUESTS ?? 2000);
  if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 1) throw new LessonChatError('ai_unavailable');

  return db.runTransaction(async (tx) => {
    const now = Date.now();
    const day = warsawDate.format(now);
    const budget = db.doc(`server_config/ai_budget_${day}`);
    const [entitlements, debitEntry, globalBudget] = await tx.getAll(wallet, debit, budget);
    const data = entitlements.data();
    if (!data || !['pro_monthly', 'pro_season', 'pro_year'].includes(data.plan) || data.planStatus !== 'active') {
      throw new LessonChatError('pro_required');
    }
    const expiresAt = toMillis(data.planExpiresAt);
    if (expiresAt !== null && expiresAt <= now) throw new LessonChatError('pro_required');
    if (debitEntry.exists) throw new LessonChatError('duplicate_request');

    const quota = data.aiQuota;
    const monthlyPlanResetAt = toMillis(quota?.monthlyPlanResetAt);
    const monthlyPlanRemaining = monthlyPlanResetAt === null || monthlyPlanResetAt > now
      ? counter(quota?.monthlyPlanRemaining) : 0;
    const purchasedPackCredits = counter(quota?.purchasedPackCredits);
    const quotaSource = monthlyPlanRemaining > 0 ? 'monthly_plan' : 'purchased_pack';
    const quotaRemaining = { monthlyPlanRemaining, purchasedPackCredits };
    const field = quotaFields[quotaSource];
    if (quotaRemaining[field] === 0) throw new LessonChatError('quota_exhausted');

    const budgetData = globalBudget.data();
    const requestsCount = counter(budgetData?.requestsCount);
    if (requestsCount >= dailyLimit) throw new LessonChatError('ai_unavailable');

    quotaRemaining[field] -= 1;
    tx.update(wallet, `aiQuota.${field}`, quotaRemaining[field]);
    tx.create(debit, {
      type: 'ai_check',
      deltaCoins: 0,
      deltaAiCredits: -1,
      quotaSource,
      refId: 'lesson_chat',
      idempotencyKey: input.idempotencyKey,
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.set(budget, {
      day,
      requestsCount: requestsCount + 1,
      estimatedTokens: counter(budgetData?.estimatedTokens) + estimatedTokens,
      dailyLimitRequests: dailyLimit,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return { quotaSource, monthlyPlanResetAt, quotaRemaining };
  });
}

async function refundCredit(db: Firestore, uid: string, key: string, charge: Charge) {
  const { txId, wallet, refund } = references(db, uid, key);
  await db.runTransaction(async (tx) => {
    const [entitlements, existingRefund] = await tx.getAll(wallet, refund);
    if (existingRefund.exists) return;
    const quota = entitlements.data()?.aiQuota;
    // Po odnowieniu puli miesięcznej zwrot nie może zwiększyć limitu nowego okresu.
    const samePeriod = charge.quotaSource !== 'monthly_plan' ||
      toMillis(quota?.monthlyPlanResetAt) === charge.monthlyPlanResetAt;
    const restored = entitlements.exists && samePeriod;
    const field = quotaFields[charge.quotaSource];
    if (restored) tx.update(wallet, `aiQuota.${field}`, counter(quota?.[field]) + 1);
    tx.create(refund, {
      type: 'refund',
      deltaCoins: 0,
      deltaAiCredits: restored ? 1 : 0,
      quotaSource: charge.quotaSource,
      refId: txId,
      idempotencyKey: key,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

export type LessonChatModel = (input: string, signal: AbortSignal) => Promise<string>;

interface Dependencies {
  getServices: () => {
    db: Firestore;
    verifyIdToken: (token: string, checkRevoked: true) => Promise<{
      uid: string;
      firebase: { sign_in_provider: string };
    }>;
    verifyAppCheck: (token: string) => Promise<unknown>;
  } | null;
  checkRateLimit: (uid: string) => Promise<boolean | null>;
  getModel: () => LessonChatModel | null;
}

async function answerWithTimeout(model: LessonChatModel, input: string, requestSignal: AbortSignal) {
  const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(MODEL_TIMEOUT_MS)]);
  signal.throwIfAborted();
  let onAbort: (() => void) | undefined;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    const answer = (await Promise.race([model(input, signal), aborted])).trim();
    if (!isBoundedText(answer, 4000)) throw new LessonChatError('ai_failed');
    return scrubAiPii(answer);
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function failure(error: LessonChatError, refunded?: boolean) {
  return json({ error: error.message, code: error.code, refunded }, errors[error.code][0]);
}

export function createLessonChatHandler(dependencies: Dependencies) {
  return async (request: Request): Promise<Response> => {
    try {
      const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
      if (!token) throw new LessonChatError('unauthorized');
      const services = dependencies.getServices();
      if (!services) throw new LessonChatError('ai_unavailable');
      const identity = await services.verifyIdToken(token, true).catch(() => null);
      if (!identity?.uid || identity.uid.includes('/')) throw new LessonChatError('unauthorized');
      if (identity.firebase.sign_in_provider === 'anonymous') throw new LessonChatError('pro_required');
      const appCheckToken = request.headers.get('X-Firebase-AppCheck');
      if (!appCheckToken) throw new LessonChatError('invalid_app');
      await services.verifyAppCheck(appCheckToken).catch(() => { throw new LessonChatError('invalid_app'); });

      const input = await readRequest(request);
      const allowed = await dependencies.checkRateLimit(identity.uid);
      if (allowed === null) throw new LessonChatError('ai_unavailable');
      if (!allowed) throw new LessonChatError('rate_limited');
      const model = dependencies.getModel();
      if (!model || request.signal.aborted) throw new LessonChatError('ai_unavailable');

      const modelInput = buildModelInput(input);
      const { db } = services;
      const { uid } = identity;
      const estimatedTokens = Buffer.byteLength(modelInput) + LESSON_CHAT_MAX_OUTPUT_TOKENS;
      const charge = await chargeCredit(db, uid, input, estimatedTokens);
      try {
        const answer = await answerWithTimeout(model, modelInput, request.signal);
        return json({ answer, quotaRemaining: charge.quotaRemaining });
      } catch (error) {
        const aiError = error instanceof LessonChatError ? error : new LessonChatError('ai_failed');
        const refund = () => refundCredit(db, uid, input.idempotencyKey, charge);
        try {
          await refund().catch(refund);
        } catch {
          console.error('[lesson-chat] Nie udało się potwierdzić zwrotu kredytu.');
          return failure(new LessonChatError('ai_unavailable'), false);
        }
        return failure(aiError, true);
      }
    } catch (error) {
      return failure(error instanceof LessonChatError ? error : new LessonChatError('ai_unavailable'));
    }
  };
}
