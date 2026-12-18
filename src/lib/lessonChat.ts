// src/lib/lessonChat.ts
// Kontrakt czatu z Lumi (PR-06A / PR-12) dopasowany do BFF `/api/ai/lesson-chat`
// (PR-06B / PR-12). Moduł jest czysty: waliduje i buduje zapytanie dla trybów
// `theory`, `tasks` oraz `general`, buduje bezpieczny kontekst zadania/karty
// (bez klucza odpowiedzi) i rozpoznaje odpowiedź serwera.

import type {
  BentoTheoryCard,
  OpenTaskKind,
  TaskDefinition,
  TaskType,
} from '../types/domain';

export const LESSON_CHAT_ENDPOINT = '/api/ai/lesson-chat';
/**
 * Dzienny limit darmowych sprawdzeń AI dla zalogowanego użytkownika bez Pass E8 Pro
 * (licznik `aiQuota.dailyFreeUsed` + `aiQuota.dailyFreeDay` w `users/{uid}/private/entitlements`).
 */
export const LESSON_CHAT_FREE_DAILY_AI_CHECKS = 1;

/** Polska odmiana „N pytanie / pytania / pytań” dla komunikatów o dziennym limicie. */
export function formatFreeQuestionCount(count: number): string {
  if (count === 1) return '1 pytanie';
  const lastTwo = count % 100;
  const last = count % 10;
  return last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)
    ? `${count} pytania`
    : `${count} pytań`;
}
export const LESSON_CHAT_MIN_QUESTION_LENGTH = 3;
export const LESSON_CHAT_MAX_QUESTION_LENGTH = 500;
export const LESSON_CHAT_MAX_ANSWER_LENGTH = 4_000;
export const LESSON_CHAT_MAX_HISTORY_MESSAGES = 6;
export const LESSON_CHAT_MAX_HISTORY_TEXT = 600;

export const LESSON_CHAT_MAX_TASK_PROMPT_LENGTH = 1_500;
export const LESSON_CHAT_MAX_CHAPTER_TITLE_LENGTH = 140;
export const LESSON_CHAT_MAX_TOPIC_TAG_LENGTH = 120;
export const LESSON_CHAT_MAX_OPTIONS = 8;
export const LESSON_CHAT_MAX_OPTION_LENGTH = 220;
export const LESSON_CHAT_MAX_STATEMENTS = 6;
export const LESSON_CHAT_MAX_STATEMENT_LENGTH = 240;
export const LESSON_CHAT_MAX_REASONS = 6;
export const LESSON_CHAT_MAX_REASON_LENGTH = 220;
export const LESSON_CHAT_MAX_EXAM_BADGE_LENGTH = 40;

export const LESSON_CHAT_MAX_CARD_TITLE_LENGTH = 160;
export const LESSON_CHAT_MAX_CARD_SUBTITLE_LENGTH = 300;
export const LESSON_CHAT_MAX_CARD_SUMMARY_LENGTH = 1_500;

const IDEMPOTENCY_KEY_PATTERN = /^[a-zA-Z0-9_:-]{1,128}$/;
const CONTENT_ID_PATTERN = /^[a-zA-Z0-9_.:-]{1,128}$/;
const PRO_PLANS = new Set(['pro_monthly', 'pro_season', 'pro_year']);

const TASK_TYPES = new Set<TaskType>([
  'abcd',
  'true_false',
  'true_false_multi',
  'dual_choice',
  'choice_with_reason',
  'numeric',
  'open',
]);

const OPEN_TASK_KINDS = new Set<OpenTaskKind>(['open_calculation', 'open_proof']);

const ALLOWED_TASK_CONTEXT_KEYS = new Set([
  'prompt',
  'taskType',
  'openKind',
  'chapterTitle',
  'topicTag',
  'options',
  'statements',
  'reasons',
  'examBadgeLabel',
]);

const ALLOWED_CARD_CONTEXT_KEYS = new Set(['title', 'subtitle', 'summary']);

export type LessonChatSubjectId = 'math' | 'polish' | 'english';
export type LessonChatStage = 'theory' | 'tasks' | 'general';
export type LessonChatCardId = 'essence' | 'formulas' | 'example' | 'trap';
export type LessonChatRole = 'user' | 'assistant';
export type LessonChatTaskType = TaskType;
export type LessonChatOpenTaskKind = OpenTaskKind;

export interface LessonChatTaskContext {
  prompt: string;
  taskType: LessonChatTaskType;
  openKind?: LessonChatOpenTaskKind;
  chapterTitle?: string;
  topicTag?: string;
  options?: string[];
  statements?: string[];
  reasons?: string[];
  examBadgeLabel?: string;
}

export interface LessonChatCardContext {
  title: string;
  subtitle?: string;
  summary?: string;
}

export interface LessonChatContext {
  /** Stabilny identyfikator lekcji, np. `lesson:1.1` (pomijany w trybie `general`). */
  lessonId?: string;
  /** Tytuł rozdziału E8 lub trybu ogólnego, np. `Liczby, potęgi i pierwiastki`. */
  chapterTitle: string;
  /** Etykieta aktywnej karty/zadania lub trybu, np. `Przykład` albo `Zadanie 1 z 5`. */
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
  cardContext?: LessonChatCardContext;
  taskId?: string;
  taskContext?: LessonChatTaskContext;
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
  /**
   * Liczba wykorzystanych dziś darmowych sprawdzeń AI. `undefined` — stan nieznany
   * (przed odczytem uprawnień), `null` — dokument nieczytelny. Ostateczny limit
   * pilnuje serwer `/api/ai/lesson-chat` (403 `pro_required` po wyczerpaniu).
   */
  dailyFreeChecksUsed?: number | null;
}

const SUBJECT_LABELS: Record<LessonChatSubjectId, string> = {
  math: 'Matematyka',
  polish: 'Język polski',
  english: 'Język angielski',
};

const GENERAL_FREE_HINTS: Record<LessonChatSubjectId, string> = {
  math: 'Na E8 z matematyki w zadaniach otwartych zapisuj każdy krok obliczeń — nawet przy błędzie rachunkowym na końcu poprawna metoda daje punkty cząstkowe.',
  polish: 'W rozprawce na E8 postaw wyraźną tezę już we wstępie i odwołaj się szczegółowo do lektury obowiązkowej, pokazując losy bohatera zamiast samego streszczenia.',
  english: 'W wypowiedzi pisemnej na E8 z angielskiego odhacz wszystkie trzy kropki z polecenia — każdą rozwiń co najmniej w dwóch pełnych zdaniach.',
};

const STARTER_PROMPTS: Record<LessonChatStage, Record<LessonChatSubjectId, readonly string[]>> = {
  general: {
    math: [
      'Jak rozpoznać, kiedy użyć twierdzenia Pitagorasa na E8?',
      'Wytłumacz krok po kroku działania na potęgach o tej samej podstawie.',
      'Jak nie stracić punktów w zadaniach otwartych z matematyki?',
    ],
    polish: [
      'Jak zbudować mocny argument do rozprawki na E8?',
      'Przypomnij najważniejsze motywy z „Kamieni na szaniec”.',
      'Czym różni się zaproszenie od ogłoszenia na egzaminie?',
    ],
    english: [
      'Kiedy używać Present Perfect, a kiedy Past Simple na E8?',
      'Jak napisać e-mail na E8, żeby zdobyć komplet punktów za treść?',
      'Jakie zwroty przydają się w zadaniach na reagowanie językowe?',
    ],
  },
  tasks: {
    math: [
      'Od czego zacząć w tym zadaniu?',
      'Który wzór lub własność tu pomoże?',
      'Na jaką pułapkę CKE uważać w tym poleceniu?',
    ],
    polish: [
      'Na co zwrócić uwagę w poleceniu tego zadania?',
      'Daj mi pierwszą wskazówkę bez gotowej odpowiedzi.',
      'Jakie kryterium CKE jest tu najważniejsze?',
    ],
    english: [
      'Na jaką wskazówkę gramatyczną w zdaniu zwrócić uwagę?',
      'Daj mi podpowiedź bez zdradzania odpowiedzi.',
      'Jak wyeliminować błędne opcje w tym zadaniu?',
    ],
  },
  theory: {
    math: [
      'Wyjaśnij tę kartę prostszymi słowami na przykładzie.',
      'Kiedy dokładnie stosować ten wzór na egzaminie?',
      'Jaki jest najczęstszy błąd uczniów w tym temacie?',
    ],
    polish: [
      'Podsumuj najważniejszą zasadę z tej karty w 3 punktach.',
      'Jak wykorzystać tę wiedzę w wypracowaniu lub teście CKE?',
      'Na jaki błąd najczęściej łapią się tu ósmoklasiści?',
    ],
    english: [
      'Pokaż krótki przykład zdania z tą konstrukcją.',
      'Po jakich słowach kluczowych rozpoznam to na teście E8?',
      'Jaki błąd najczęściej popełnia się w tej strukturze?',
    ],
  },
};

export function getLessonChatSubjectLabel(subjectId: LessonChatSubjectId): string {
  return SUBJECT_LABELS[subjectId];
}

export function getGeneralChatContext(subjectId: LessonChatSubjectId): LessonChatContext {
  return {
    chapterTitle: `Tryb ogólny E8: ${SUBJECT_LABELS[subjectId]}`,
    activeTabTitle: 'Tryb ogólny E8',
  };
}

export function getGeneralChatFreeHint(subjectId: LessonChatSubjectId): string {
  return GENERAL_FREE_HINTS[subjectId];
}

export function getLessonChatStarterPrompts(
  subjectId: LessonChatSubjectId,
  stage: LessonChatStage
): readonly string[] {
  return STARTER_PROMPTS[stage][subjectId];
}

/**
 * Reguła anty-ściągawkowa AC-X4: globalny czat Lumi jest całkowicie ukryty
 * w `focusMode` (w trakcie egzaminu i lekcji) oraz podczas bezpośredniej rundy gry.
 */
export function shouldShowGlobalLumiTutor(input: {
  focusMode: boolean;
  isDirectGameSession?: boolean;
}): boolean {
  if (input.focusMode) return false;
  if (input.isDirectGameSession) return false;
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanSingleLine(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

function truncateCodepoints(value: string, maxLength: number): string {
  const chars = [...value];
  return chars.length <= maxLength ? value : chars.slice(0, maxLength).join('').trim();
}

function isSubjectId(value: unknown): value is LessonChatSubjectId {
  return value === 'math' || value === 'polish' || value === 'english';
}

function isStage(value: unknown): value is LessonChatStage {
  return value === 'theory' || value === 'tasks' || value === 'general';
}

function isCardId(value: unknown): value is LessonChatCardId {
  return (
    value === 'essence' ||
    value === 'formulas' ||
    value === 'example' ||
    value === 'trap'
  );
}

function isTaskType(value: unknown): value is LessonChatTaskType {
  return typeof value === 'string' && TASK_TYPES.has(value as LessonChatTaskType);
}

function isOpenTaskKind(value: unknown): value is LessonChatOpenTaskKind {
  return typeof value === 'string' && OPEN_TASK_KINDS.has(value as LessonChatOpenTaskKind);
}

function validateStringList(
  value: unknown,
  maxItems: number,
  maxItemLength: number
): string[] | undefined | null {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 0 || value.length > maxItems) return null;
  const items: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string') return null;
    const cleaned = cleanSingleLine(raw);
    if (!cleaned || [...cleaned].length > maxItemLength) return null;
    items.push(cleaned);
  }
  return items;
}

/**
 * Waliduje `taskContext` po stronie klienta i serwera. Odrzuca nieznane klucze
 * (w tym `correctAnswer` i `rubric`), przekroczenia limitów oraz pola sprzeczne z typem CKE.
 */
export function validateLessonTaskContext(value: unknown): LessonChatTaskContext | null {
  if (!isRecord(value)) return null;
  for (const key of Object.keys(value)) {
    if (!ALLOWED_TASK_CONTEXT_KEYS.has(key)) return null;
  }

  if (typeof value.prompt !== 'string') return null;
  const prompt = value.prompt.trim();
  if (!prompt || [...prompt].length > LESSON_CHAT_MAX_TASK_PROMPT_LENGTH) return null;

  if (!isTaskType(value.taskType)) return null;
  const { taskType } = value;

  let openKind: LessonChatOpenTaskKind | undefined;
  if (value.openKind !== undefined) {
    if (taskType !== 'open' || !isOpenTaskKind(value.openKind)) return null;
    openKind = value.openKind;
  }

  let chapterTitle: string | undefined;
  if (value.chapterTitle !== undefined) {
    if (typeof value.chapterTitle !== 'string') return null;
    chapterTitle = cleanSingleLine(value.chapterTitle);
    if (!chapterTitle || [...chapterTitle].length > LESSON_CHAT_MAX_CHAPTER_TITLE_LENGTH) return null;
  }

  let topicTag: string | undefined;
  if (value.topicTag !== undefined) {
    if (typeof value.topicTag !== 'string') return null;
    topicTag = cleanSingleLine(value.topicTag);
    if (!topicTag || [...topicTag].length > LESSON_CHAT_MAX_TOPIC_TAG_LENGTH) return null;
  }

  const options = validateStringList(
    value.options,
    LESSON_CHAT_MAX_OPTIONS,
    LESSON_CHAT_MAX_OPTION_LENGTH
  );
  if (options === null) return null;

  const statements = validateStringList(
    value.statements,
    LESSON_CHAT_MAX_STATEMENTS,
    LESSON_CHAT_MAX_STATEMENT_LENGTH
  );
  if (statements === null) return null;
  if (statements !== undefined && taskType !== 'true_false_multi') return null;

  const reasons = validateStringList(
    value.reasons,
    LESSON_CHAT_MAX_REASONS,
    LESSON_CHAT_MAX_REASON_LENGTH
  );
  if (reasons === null) return null;
  if (
    reasons !== undefined &&
    taskType !== 'dual_choice' &&
    taskType !== 'choice_with_reason'
  ) {
    return null;
  }

  let examBadgeLabel: string | undefined;
  if (value.examBadgeLabel !== undefined) {
    if (typeof value.examBadgeLabel !== 'string') return null;
    examBadgeLabel = cleanSingleLine(value.examBadgeLabel);
    if (!examBadgeLabel || [...examBadgeLabel].length > LESSON_CHAT_MAX_EXAM_BADGE_LENGTH) {
      return null;
    }
  }

  return {
    prompt,
    taskType,
    ...(openKind ? { openKind } : {}),
    ...(chapterTitle ? { chapterTitle } : {}),
    ...(topicTag ? { topicTag } : {}),
    ...(options ? { options } : {}),
    ...(statements ? { statements } : {}),
    ...(reasons ? { reasons } : {}),
    ...(examBadgeLabel ? { examBadgeLabel } : {}),
  };
}

/**
 * Waliduje lekki `cardContext` dla chmurowych kart teorii w `stage === 'theory'`.
 */
export function validateLessonCardContext(value: unknown): LessonChatCardContext | null {
  if (!isRecord(value)) return null;
  for (const key of Object.keys(value)) {
    if (!ALLOWED_CARD_CONTEXT_KEYS.has(key)) return null;
  }

  if (typeof value.title !== 'string') return null;
  const title = cleanSingleLine(value.title);
  if (!title || [...title].length > LESSON_CHAT_MAX_CARD_TITLE_LENGTH) return null;

  let subtitle: string | undefined;
  if (value.subtitle !== undefined) {
    if (typeof value.subtitle !== 'string') return null;
    subtitle = cleanSingleLine(value.subtitle);
    if (!subtitle || [...subtitle].length > LESSON_CHAT_MAX_CARD_SUBTITLE_LENGTH) return null;
  }

  let summary: string | undefined;
  if (value.summary !== undefined) {
    if (typeof value.summary !== 'string') return null;
    summary = value.summary.trim();
    if (!summary || [...summary].length > LESSON_CHAT_MAX_CARD_SUMMARY_LENGTH) return null;
  }

  return {
    title,
    ...(subtitle ? { subtitle } : {}),
    ...(summary ? { summary } : {}),
  };
}

/**
 * Buduje z `TaskDefinition` bezpieczny obiekt `taskContext` (bez `correctAnswer`,
 * `rubric`, `explanation` ani `explanationSteps`), przycięty do limitów kontraktu BFF.
 */
export function buildLessonTaskContext(
  task: TaskDefinition,
  chapterTitle?: string
): LessonChatTaskContext {
  const prompt = truncateCodepoints(
    task.prompt.trim() || task.topicTag.trim() || 'Zadanie E8',
    LESSON_CHAT_MAX_TASK_PROMPT_LENGTH
  );
  const cleanChapter = chapterTitle
    ? truncateCodepoints(cleanSingleLine(chapterTitle), LESSON_CHAT_MAX_CHAPTER_TITLE_LENGTH)
    : '';
  const cleanTopic = truncateCodepoints(
    cleanSingleLine(task.topicTag),
    LESSON_CHAT_MAX_TOPIC_TAG_LENGTH
  );
  const cleanBadge = task.examBadge?.label
    ? truncateCodepoints(cleanSingleLine(task.examBadge.label), LESSON_CHAT_MAX_EXAM_BADGE_LENGTH)
    : '';

  const options = task.options
    ?.slice(0, LESSON_CHAT_MAX_OPTIONS)
    .map((opt) =>
      truncateCodepoints(
        cleanSingleLine(`${opt.id}. ${opt.label}`),
        LESSON_CHAT_MAX_OPTION_LENGTH
      )
    )
    .filter(Boolean);

  const statements =
    task.type === 'true_false_multi'
      ? task.statements
          ?.slice(0, LESSON_CHAT_MAX_STATEMENTS)
          .map((st) =>
            truncateCodepoints(
              cleanSingleLine(`${st.id}. ${st.text}`),
              LESSON_CHAT_MAX_STATEMENT_LENGTH
            )
          )
          .filter(Boolean)
      : undefined;

  const reasons =
    task.type === 'dual_choice' || task.type === 'choice_with_reason'
      ? task.reasons
          ?.slice(0, LESSON_CHAT_MAX_REASONS)
          .map((r) =>
            truncateCodepoints(
              cleanSingleLine(`${r.id}. ${r.label}`),
              LESSON_CHAT_MAX_REASON_LENGTH
            )
          )
          .filter(Boolean)
      : undefined;

  return {
    prompt,
    taskType: task.type,
    ...(task.type === 'open' && task.openKind ? { openKind: task.openKind } : {}),
    ...(cleanChapter ? { chapterTitle: cleanChapter } : {}),
    ...(cleanTopic ? { topicTag: cleanTopic } : {}),
    ...(options && options.length > 0 ? { options } : {}),
    ...(statements && statements.length > 0 ? { statements } : {}),
    ...(reasons && reasons.length > 0 ? { reasons } : {}),
    ...(cleanBadge ? { examBadgeLabel: cleanBadge } : {}),
  };
}

/**
 * Buduje lekki `cardContext` dla karty teorii Bento (bez odpowiedzi `checkpoint`).
 */
export function buildLessonCardContext(card: BentoTheoryCard): LessonChatCardContext {
  const title = truncateCodepoints(
    cleanSingleLine(card.title) || 'Karta teorii',
    LESSON_CHAT_MAX_CARD_TITLE_LENGTH
  );
  const subtitle = truncateCodepoints(
    cleanSingleLine(card.subtitle),
    LESSON_CHAT_MAX_CARD_SUBTITLE_LENGTH
  );

  const parts: string[] = [];
  if (card.bullets?.length) {
    parts.push(...card.bullets.map((b) => cleanSingleLine(b)).filter(Boolean));
  }
  if (card.formulas?.length) {
    parts.push(
      ...card.formulas
        .map((f) => cleanSingleLine(`${f.name}: ${f.latex} (${f.whenToUse})`))
        .filter(Boolean)
    );
  }
  if (card.steps?.length) {
    parts.push(
      ...card.steps
        .map((s) =>
          cleanSingleLine(
            `${s.stepNumber}. ${s.title}: ${s.content}${s.equations?.length ? ` [${s.equations.join('; ')}]` : ''}`
          )
        )
        .filter(Boolean)
    );
  }
  if (card.trap) {
    parts.push(
      cleanSingleLine(
        `Pułapka: ${card.trap.wrongTitle} (${card.trap.wrongMath}) — ${card.trap.wrongNote}. Poprawnie: ${card.trap.rightTitle} (${card.trap.rightMath}) — ${card.trap.rightNote}.`
      )
    );
  }

  const summary = truncateCodepoints(parts.join('\n').trim(), LESSON_CHAT_MAX_CARD_SUMMARY_LENGTH);

  return {
    title,
    ...(subtitle ? { subtitle } : {}),
    ...(summary ? { summary } : {}),
  };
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
 * Buduje zapytanie do `/api/ai/lesson-chat` dla etapów `theory`, `tasks` oraz `general`.
 * Zwraca `null`, gdy brakuje wymaganego kontekstu, pytanie przekracza limity albo
 * pola są niedozwolone dla wybranego etapu.
 */
export function buildLessonChatRequest(input: {
  lessonId?: unknown;
  chapterTitle?: unknown;
  activeTabTitle?: unknown;
  subjectId?: unknown;
  stage?: unknown;
  cardId?: unknown;
  cardContext?: unknown;
  taskId?: unknown;
  taskContext?: unknown;
  question?: unknown;
  history?: unknown;
  idempotencyKey?: unknown;
}): LessonChatRequest | null {
  if (!isSubjectId(input.subjectId) || !isStage(input.stage)) return null;
  const { subjectId, stage } = input;

  const question = cleanSingleLine(input.question);
  const questionLength = [...question].length;
  if (questionLength < LESSON_CHAT_MIN_QUESTION_LENGTH) return null;
  if (questionLength > LESSON_CHAT_MAX_QUESTION_LENGTH) return null;

  let lessonId: string | undefined;
  if (stage === 'general') {
    if (input.lessonId !== undefined) {
      if (
        typeof input.lessonId !== 'string' ||
        /\s/.test(input.lessonId) ||
        !CONTENT_ID_PATTERN.test(input.lessonId)
      ) {
        return null;
      }
    }
    lessonId = undefined;
  } else {
    if (
      typeof input.lessonId !== 'string' ||
      /\s/.test(input.lessonId) ||
      !CONTENT_ID_PATTERN.test(input.lessonId)
    ) {
      return null;
    }
    lessonId = input.lessonId;
  }

  const defaults = stage === 'general' ? getGeneralChatContext(subjectId) : null;
  const chapterTitle =
    stage === 'general' && input.chapterTitle === undefined
      ? defaults!.chapterTitle
      : cleanSingleLine(input.chapterTitle);
  const activeTabTitle =
    stage === 'general' && input.activeTabTitle === undefined
      ? defaults!.activeTabTitle
      : cleanSingleLine(input.activeTabTitle);
  if (!chapterTitle || !activeTabTitle) return null;

  const cardId = input.cardId === undefined ? undefined : input.cardId;
  if (cardId !== undefined && (stage !== 'theory' || !isCardId(cardId))) return null;

  let cardContext: LessonChatCardContext | undefined;
  if (input.cardContext !== undefined) {
    if (stage !== 'theory') return null;
    const parsedCard = validateLessonCardContext(input.cardContext);
    if (!parsedCard) return null;
    cardContext = parsedCard;
  }

  const taskId = input.taskId === undefined ? undefined : cleanSingleLine(input.taskId);
  if (taskId !== undefined && (stage !== 'tasks' || !CONTENT_ID_PATTERN.test(taskId))) {
    return null;
  }

  let taskContext: LessonChatTaskContext | undefined;
  if (input.taskContext !== undefined) {
    if (stage !== 'tasks') return null;
    const parsedTask = validateLessonTaskContext(input.taskContext);
    if (!parsedTask) return null;
    taskContext = parsedTask;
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
    subjectId,
    stage,
    cardId,
    ...(cardContext !== undefined ? { cardContext } : {}),
    taskId,
    ...(taskContext !== undefined ? { taskContext } : {}),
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
 *
 * Zalogowany użytkownik bez Pass E8 Pro korzysta z dziennego limitu darmowych
 * sprawdzeń (`LESSON_CHAT_FREE_DAILY_AI_CHECKS`): dopóki licznik nie jest znany
 * albo zostały wolne pytania, dostaje pełny czat — serwer BFF i tak ostatecznie
 * rozstrzyga i po wyczerpaniu limitu zwraca 403 `pro_required`.
 */
export function resolveLessonChatAccess({
  hasStudentAccount,
  hasProPass,
  dailyFreeChecksUsed,
}: LessonChatAccessInput): LessonChatAccess {
  if (hasStudentAccount && hasProPass) return 'pro_chat';
  if (!hasStudentAccount) return 'sign_in';
  if (dailyFreeChecksUsed === undefined || dailyFreeChecksUsed === null) return 'pro_chat';
  return dailyFreeChecksUsed < LESSON_CHAT_FREE_DAILY_AI_CHECKS ? 'pro_chat' : 'upgrade';
}

const warsawDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' });

/**
 * Bieżący dzień w strefie `Europe/Warsaw` w formacie `YYYY-MM-DD` — ten sam klucz,
 * którym serwer BFF znacznikuje `aiQuota.dailyFreeDay`.
 */
export function lessonChatWarsawDay(nowMs: number = Date.now()): string {
  return warsawDay.format(nowMs);
}

/**
 * Odczytuje liczbę wykorzystanych dziś darmowych sprawdzeń AI z dokumentu
 * `users/{uid}/private/entitlements` (reguła serwera: licznik `dailyFreeUsed`
 * jest ważny wyłącznie w dniu `dailyFreeDay`). Zwraca `null`, gdy dokument jest
 * nieczytelny, `0`, gdy licznik nie istnieje albo dotyczy innego dnia.
 */
export function readDailyFreeChecksUsed(data: unknown, nowMs: number = Date.now()): number | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const quota = (data as Record<string, unknown>).aiQuota;
  if (quota === undefined) return 0;
  if (!quota || typeof quota !== 'object' || Array.isArray(quota)) return null;
  const record = quota as Record<string, unknown>;
  if (record.dailyFreeDay !== lessonChatWarsawDay(nowMs)) return 0;
  const used = record.dailyFreeUsed;
  if (used === undefined) return 0;
  if (typeof used !== 'number' || !Number.isSafeInteger(used) || used < 0) return null;
  return used;
}

/**
 * Subtelna, uczciwa informacja o dziennym limicie darmowych pytań do Lumi
 * dla zalogowanego użytkownika bez Pass E8 Pro.
 */
export function formatLessonChatFreeBadge(
  remaining: number,
  limit: number = LESSON_CHAT_FREE_DAILY_AI_CHECKS
): string {
  return `Darmowe pytania dziś: ${remaining} z ${limit}. Pass E8 Pro bez limitu`;
}
