// src/lib/lessonChat.ts
// Kontrakt lekkiego czatu lekcyjnego z Lumi (PR-06A) dopasowany do BFF
// `/api/ai/lesson-chat` (PR-06B). Moduł jest czysty: waliduje i buduje
// zapytanie oraz rozpoznaje odpowiedź serwera, więc testy nie potrzebują
// przeglądarki ani Firebase.

export const LESSON_CHAT_ENDPOINT = '/api/ai/lesson-chat';
export const LESSON_CHAT_MIN_QUESTION_LENGTH = 3;
export const LESSON_CHAT_MAX_QUESTION_LENGTH = 500;
export const LESSON_CHAT_MAX_ANSWER_LENGTH = 4_000;
export const LESSON_CHAT_MAX_HISTORY_MESSAGES = 6;
export const LESSON_CHAT_MAX_HISTORY_TEXT = 600;

const IDEMPOTENCY_KEY_PATTERN = /^[a-zA-Z0-9_:-]{1,128}$/;
const CONTENT_ID_PATTERN = /^[a-zA-Z0-9_.:-]{1,128}$/;
const PRO_PLANS = new Set(['pro_monthly', 'pro_season', 'pro_year']);

export type LessonChatSubjectId = 'math' | 'polish' | 'english';
export type LessonChatStage = 'theory' | 'tasks';
export type LessonChatCardId = 'essence' | 'formulas' | 'example' | 'trap';
export type LessonChatRole = 'user' | 'assistant';

export interface LessonChatContext {
  /** Stabilny identyfikator lekcji, np. `lesson:1.1`. */
  lessonId: string;
  /** Tytuł rozdziału E8, np. `Liczby, potęgi i pierwiastki`. */
  chapterTitle: string;
  /** Etykieta aktywnej karty teorii, np. `Przykład`. */
  activeTabTitle: string;
}

export interface LessonChatHistoryMessage {
  role: LessonChatRole;
  text: string;
}

export interface LessonChatRequest extends LessonChatContext {
  idempotencyKey: string;
  subjectId: LessonChatSubjectId;
  stage: LessonChatStage;
  cardId?: LessonChatCardId;
  taskId?: string;
  question: string;
  history: LessonChatHistoryMessage[];
}

export interface LessonChatResponse {
  answer: string;
  quotaRemaining?: unknown;
}

/** Wynik bramki dostępu do czatu Lekcyjnego Lumi. */
export type LessonChatAccess = 'pro_chat' | 'upgrade' | 'sign_in';

export interface LessonChatAccessInput {
  hasStudentAccount: boolean;
  /** Dostęp ustalony z dokumentu uprawnień lub claimów konta. */
  hasProPass: boolean;
}

function cleanSingleLine(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

function isSubjectId(value: unknown): value is LessonChatSubjectId {
  return value === 'math' || value === 'polish' || value === 'english';
}

function isStage(value: unknown): value is LessonChatStage {
  return value === 'theory' || value === 'tasks';
}

function isCardId(value: unknown): value is LessonChatCardId {
  return (
    value === 'essence' ||
    value === 'formulas' ||
    value === 'example' ||
    value === 'trap'
  );
}

/** Generuje klucz idempotencji zgodny z walidacją BFF. */
export function createLessonChatIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `lesson_chat_${crypto.randomUUID()}`;
  }
  return `lesson_chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function readHistory(value: unknown): LessonChatHistoryMessage[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;

  const messages: LessonChatHistoryMessage[] = [];
  for (const raw of value.slice(-LESSON_CHAT_MAX_HISTORY_MESSAGES)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const record = raw as Record<string, unknown>;
    if (record.role !== 'user' && record.role !== 'assistant') return null;
    const text = cleanSingleLine(record.text);
    if (!text || [...text].length > LESSON_CHAT_MAX_HISTORY_TEXT) return null;
    messages.push({ role: record.role, text });
  }
  return messages;
}

/**
 * Buduje zapytanie do `/api/ai/lesson-chat`. Poza czytelnym kontekstem lekcji
 * (`chapterTitle`, `activeTabTitle`) wysyła pola wymagane przez BFF:
 * `subjectId`, `stage`, `cardId`, `question`, `history` i `idempotencyKey`.
 *
 * Zwraca `null`, gdy brakuje kontekstu, pytanie jest za krótkie lub za długie,
 * albo historia rozmowy ma niepoprawny kształt.
 */
export function buildLessonChatRequest(input: {
  lessonId?: unknown;
  chapterTitle?: unknown;
  activeTabTitle?: unknown;
  subjectId?: unknown;
  stage?: unknown;
  cardId?: unknown;
  taskId?: unknown;
  question?: unknown;
  history?: unknown;
  idempotencyKey?: unknown;
}): LessonChatRequest | null {
  const { lessonId } = input;
  const chapterTitle = cleanSingleLine(input.chapterTitle);
  const activeTabTitle = cleanSingleLine(input.activeTabTitle);
  const question = cleanSingleLine(input.question);

  if (typeof lessonId !== 'string' || /\s/.test(lessonId) || !CONTENT_ID_PATTERN.test(lessonId)) return null;
  if (!chapterTitle || !activeTabTitle) return null;
  if (!isSubjectId(input.subjectId) || !isStage(input.stage)) return null;
  const questionLength = [...question].length;
  if (questionLength < LESSON_CHAT_MIN_QUESTION_LENGTH) return null;
  if (questionLength > LESSON_CHAT_MAX_QUESTION_LENGTH) return null;

  const cardId = input.cardId === undefined ? undefined : input.cardId;
  if (cardId !== undefined && !isCardId(cardId)) return null;

  const taskId = input.taskId === undefined ? undefined : cleanSingleLine(input.taskId);
  if (taskId !== undefined && (input.stage !== 'tasks' || !CONTENT_ID_PATTERN.test(taskId))) {
    return null;
  }

  const history = readHistory(input.history);
  if (!history) return null;

  const key =
    input.idempotencyKey === undefined
      ? createLessonChatIdempotencyKey()
      : cleanSingleLine(input.idempotencyKey);
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) return null;

  return {
    lessonId,
    chapterTitle,
    activeTabTitle,
    subjectId: input.subjectId,
    stage: input.stage,
    cardId,
    taskId,
    question,
    history,
    idempotencyKey: key,
  };
}

/** Rozpoznaje poprawną odpowiedź Lumi (niepusta, w rozsądnym limicie długości). */
export function isLessonChatResponse(value: unknown): value is LessonChatResponse {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const answer = (value as Partial<LessonChatResponse>).answer;
  return (
    typeof answer === 'string' &&
    answer.trim().length > 0 &&
    [...answer].length <= LESSON_CHAT_MAX_ANSWER_LENGTH
  );
}

/**
 * Czy konto ma aktywny Pass E8 Pro na podstawie custom claims Firebase Auth.
 * Claim ustawia wyłącznie backend po zakupie — klient go tylko odczytuje.
 */
export function isPassE8ProClaim(claims: unknown): boolean {
  if (!claims || typeof claims !== 'object' || Array.isArray(claims)) return false;
  const record = claims as Record<string, unknown>;
  return record.passE8Pro === true || record.e8Pro === true || record.isPro === true;
}

function readEntitlementMillis(value: unknown): number | null | 'invalid' {
  if (value === undefined || value === null) return null;
  if (typeof value === 'object' && typeof (value as { toMillis?: unknown }).toMillis === 'function') {
    const ms = (value as { toMillis: () => unknown }).toMillis();
    return typeof ms === 'number' && Number.isFinite(ms) ? ms : 'invalid';
  }
  return 'invalid';
}

/**
 * Czy dokument `users/{uid}/private/entitlements` potwierdza aktywny Pass E8 Pro
 * zgodnie z walidacją backendu `/api/ai/lesson-chat`.
 */
export function isPassE8ProEntitlement(data: unknown, nowMs = Date.now()): boolean {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const record = data as Record<string, unknown>;
  if (typeof record.plan !== 'string' || !PRO_PLANS.has(record.plan)) return false;
  if (record.planStatus !== 'active') return false;
  const expiresAt = readEntitlementMillis(record.planExpiresAt);
  if (expiresAt === 'invalid') return false;
  if (expiresAt !== null && expiresAt <= nowMs) return false;
  return true;
}

export type LessonChatResult =
  | { status: 'ok'; answer: string }
  | { status: 'upgrade_required' }
  | { status: 'unauthenticated' }
  | { status: 'invalid_app'; message: string }
  | { status: 'unavailable'; message: string };

function messageFromErrorBody(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const error = (body as { error?: unknown }).error;
    if (typeof error === 'string' && error.trim()) return error.trim();
  }
  return fallback;
}

/** Rozróżnia wygasłą sesję użytkownika (`401`) od błędu weryfikacji App Check (`invalid_app`). */
export function classifyLessonChatHttpError(
  status: number,
  body: unknown
): Exclude<LessonChatResult, { status: 'ok' }> {
  if (status === 401) {
    const code =
      body && typeof body === 'object' && !Array.isArray(body)
        ? (body as { code?: unknown }).code
        : undefined;
    if (code === 'invalid_app') {
      return {
        status: 'invalid_app',
        message: messageFromErrorBody(
          body,
          'Weryfikacja aplikacji nie powiodła się. Odśwież stronę i spróbuj ponownie.'
        ),
      };
    }
    return { status: 'unauthenticated' };
  }
  if (status === 403) return { status: 'upgrade_required' };
  if (status === 402) {
    return {
      status: 'unavailable',
      message: messageFromErrorBody(
        body,
        'Pula pytań do Lumi na ten miesiąc została wyczerpana.'
      ),
    };
  }
  if (status === 429) {
    return {
      status: 'unavailable',
      message: messageFromErrorBody(
        body,
        'Lumi potrzebuje krótkiej przerwy. Spróbuj ponownie za kilka minut.'
      ),
    };
  }
  return {
    status: 'unavailable',
    message: messageFromErrorBody(
      body,
      'Lumi nie może teraz odpowiedzieć. Spróbuj ponownie za chwilę.'
    ),
  };
}

/**
 * Decyduje, co pokazać po dotknięciu „Zapytaj Lumi”:
 * pełny czat Pro, kartę Pass E8 Pro albo łagodną zachętę do logowania.
 */
export function resolveLessonChatAccess({
  hasStudentAccount,
  hasProPass,
}: LessonChatAccessInput): LessonChatAccess {
  if (hasStudentAccount && hasProPass) return 'pro_chat';
  if (!hasStudentAccount) return 'sign_in';
  return 'upgrade';
}
