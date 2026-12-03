import type {
  CkeOccurrence,
  ExamBadge,
  ExamSession,
  SubjectId,
  TaskDefinition,
  TaskOption,
  TaskOrigin,
  TaskType,
} from './domain';

export type TaskOriginKind = 'cke_official' | 'jasne_cke_variant' | 'jasne_original';

/** Etykiety odznaki CKE wg sesji (wystąpienia oryginalne; wariant JASNE ich nie dostaje). */
const EXAM_BADGE_SESSION_LABELS: Record<ExamSession, string> = {
  main: 'CKE',
  additional: 'CKE · sesja dodatkowa',
  mock: 'CKE · materiał próbny',
};

/**
 * Normalizuje surową sesję z rekordu zdalnego. Niepotwierdzone wartości
 * (np. „próbny”, „diagnostyczny”) traktujemy jak materiał próbny — rekord
 * z niespójną sesją nigdy nie dostaje odznaki terminu głównego.
 */
export function normalizeExamSession(rawSession?: string): ExamSession | undefined {
  if (!rawSession) return undefined;
  if (rawSession === 'main' || rawSession === 'additional' || rawSession === 'mock') {
    return rawSession;
  }
  return undefined;
}

function parseSheetIdMeta(sheetId?: string): { year?: number; session?: ExamSession } {
  if (!sheetId) return {};
  const yearMatch = sheetId.match(/\b(20\d{2})\b|_(20\d{2})(?:_|$)/);
  const yearStr = yearMatch?.[1] ?? yearMatch?.[2];
  const year = yearStr ? Number(yearStr) : undefined;
  const lower = sheetId.toLowerCase();
  const session: ExamSession | undefined =
    lower.includes('add') || lower.includes('dodatk') || lower.includes('jun') || lower.includes('czerw')
      ? 'additional'
      : lower.includes('mock') || lower.includes('probn') || lower.includes('diag') || lower.includes('pokaz')
        ? 'mock'
        : lower.includes('main') || lower.includes('may') || lower.includes('maj')
          ? 'main'
          : undefined;
  return { year, session };
}

export function resolveCkeOriginMeta(origin?: TaskOrigin): {
  year?: number;
  session?: ExamSession;
  occurrenceYears: number[];
} {
  if (!origin || origin.kind !== 'cke_official') {
    return { occurrenceYears: [] };
  }
  const years = new Set<number>();
  if (typeof origin.year === 'number') years.add(origin.year);
  const directSheetMeta = parseSheetIdMeta(origin.sheetId);
  if (typeof directSheetMeta.year === 'number') years.add(directSheetMeta.year);

  let firstOccMeta: { year?: number; session?: ExamSession } = {};
  for (const occ of origin.occurrences ?? []) {
    const meta = parseSheetIdMeta(occ.sheetId);
    if (typeof meta.year === 'number') years.add(meta.year);
    if (firstOccMeta.year === undefined && meta.year !== undefined) {
      firstOccMeta = meta;
    }
  }

  const resolvedYear =
    typeof origin.year === 'number' ? origin.year : directSheetMeta.year ?? firstOccMeta.year;
  const resolvedSession =
    normalizeExamSession(origin.session) ?? directSheetMeta.session ?? firstOccMeta.session;

  return {
    year: resolvedYear,
    session: origin.session !== undefined && normalizeExamSession(origin.session) === undefined
      ? undefined
      : resolvedSession,
    occurrenceYears: Array.from(years),
  };
}

/**
 * Buduje odznakę źródła wyłącznie dla potwierdzonych zadań `cke_official`
 * z rocznikiem (cke-audit-and-data-plan.md §3.1).
 */
export function buildExamBadge(origin: TaskOrigin): ExamBadge | undefined {
  if (origin.kind !== 'cke_official') {
    return undefined;
  }
  const { year, session } = resolveCkeOriginMeta(origin);
  if (typeof year !== 'number' || !session) return undefined;
  return {
    label: `${EXAM_BADGE_SESSION_LABELS[session]} ${year}`,
    year,
    session,
  };
}

export type MathTaskKind =
  | 'single_choice'
  | 'true_false_multi'
  | 'dual_choice'
  | 'choice_with_reason'
  | 'numeric_input'
  | 'open_calculation'
  | 'open_proof';

export interface TaskVisualAsset {
  kind: 'svg_inline' | 'storage_image' | 'chart_spec' | 'table' | 'audio_clip';
  ref: string;
  alt: string;
  aspectRatio?: number;
  transcript?: string;
}

export interface StaticHint {
  level: 1 | 2 | 3;
  title: string;
  body: string;
}

export interface RemoteTaskRecord {
  id: string;
  subjectId: SubjectId;
  kind: MathTaskKind;
  origin: {
    kind: TaskOriginKind;
    sheetId?: string;
    year?: number;
    session?: string;
    taskNumber?: string | number;
    inspiredByTaskId?: string;
    /** Potwierdzone wystąpienia w arkuszach (para `sheetId + taskNumber` jest unikalna). */
    occurrences?: CkeOccurrence[];
  };
  taxonomy: {
    primaryChapterId: string;
    secondaryChapterIds?: string[];
    lessonIds: string[];
    skillTags: string[];
    ckeRequirementCodes?: string[];
  };
  difficulty: 1 | 2 | 3;
  maxPoints: 1 | 2 | 3;
  estimatedSec: number;
  examEligible: boolean;
  lessonEligible: boolean;
  shuffleOptions?: boolean;
  prompt: string;
  visual?: TaskVisualAsset;
  options?: Array<{ id: string; label?: string; text?: string }>;
  statements?: Array<{ id: string; text: string }>;
  reasons?: Array<{ id: string; label?: string; text?: string }>;
  correctAnswer: unknown;
  staticHints: StaticHint[];
  allowAiTutorHint: boolean;
  explanation: {
    steps: string[];
    finalAnswerDisplay: string;
    ckeTrapNote?: string;
  };
  status: 'active' | 'archived';
  version: number;
}

export interface RemoteChapterPack {
  schemaVersion: number;
  packVersion: number;
  packId: string;
  subjectId: SubjectId;
  chapterId: string;
  updatedAt: string;
  taskCount: number;
  tasks: RemoteTaskRecord[];
}

export interface RemoteCkeSheet {
  id: string;
  sheetCode: string;
  subjectId: SubjectId;
  year: number;
  session: string;
  title: string;
  durationMinutes: number;
  maxPoints: number;
  taskIds: string[];
  taskCount: number;
  status: 'published' | 'draft';
  notes?: string;
  updatedAt: string;
}

export interface RemoteCkeSheetsPack {
  schemaVersion: number;
  packVersion: number;
  packId: string;
  subjectId: SubjectId;
  updatedAt: string;
  sheetCount: number;
  sheets: RemoteCkeSheet[];
}

export interface ContentPackEntry {
  path: string;
  url: string;
  sha256: string;
  sizeBytes: number;
  kind: 'chapter' | 'cke_sheets';
  subjectId: SubjectId;
  chapterId?: string;
  taskCount?: number;
  sheetCount?: number;
}

export interface ContentManifest {
  schemaVersion: number;
  contentManifestVersion: number;
  totalTasks: number;
  totalSheets: number;
  updatedAt: string;
  updatedBy: string;
  packs: Record<string, ContentPackEntry>;
}

function mapKindToTaskType(kind: MathTaskKind): TaskType {
  if (kind === 'single_choice') return 'abcd';
  if (kind === 'true_false_multi') return 'true_false_multi';
  if (kind === 'dual_choice') return 'dual_choice';
  if (kind === 'choice_with_reason') return 'choice_with_reason';
  if (kind === 'numeric_input') return 'numeric';
  return 'open';
}

function normalizeOptions(
  raw?: Array<{ id: string; label?: string; text?: string }>
): TaskOption[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  return raw.map((o) => ({
    id: o.id,
    label: o.label ?? o.text ?? o.id,
  }));
}

function extractEmbeddedLetterOptions(
  prompt: string,
  correctAnswer: string
): TaskOption[] | null {
  if (!/^[A-E]$/.test(correctAnswer.trim())) return null;
  const matches = Array.from(
    prompt.matchAll(/(?:^|\n|\s{2,})([A-E])\.\s+([^\n]+?)(?=(?:\s{2,}[A-E]\.|\n[A-E]\.|$))/g)
  );
  if (matches.length < 4) return null;
  const options = matches.map((m) => ({ id: m[1], label: m[2].trim() }));
  return options.some((o) => o.id === correctAnswer.trim()) ? options : null;
}

/**
 * Konwertuje zdalny rekord zadania (7 typów CKE) na bazowy typ `TaskDefinition`
 * kompatybilny z obecnym `TaskRunner` i `VaultView`.
 */
export function mapRemoteTaskToTaskDefinition(remote: RemoteTaskRecord): TaskDefinition {
  const hintsList = remote.staticHints.map((h) => h.body);
  const hints: [string, string, string] = [
    hintsList[0] ?? 'Przeczytaj uważnie polecenie i wypisz dane.',
    hintsList[1] ?? hintsList[0] ?? 'Sprawdź jednostki oraz warunki zadania.',
    hintsList[2] ?? hintsList[1] ?? hintsList[0] ?? 'Zweryfikuj wynik z treścią pytania.',
  ];

  const correctAnswerStr =
    typeof remote.correctAnswer === 'string'
      ? remote.correctAnswer
      : typeof remote.correctAnswer === 'number'
      ? String(remote.correctAnswer)
      : JSON.stringify(remote.correctAnswer ?? '');

  const embeddedOptions =
    remote.kind === 'open_calculation'
      ? extractEmbeddedLetterOptions(remote.prompt, correctAnswerStr)
      : null;

  const isOpen =
    !embeddedOptions &&
    (remote.kind === 'open_calculation' || remote.kind === 'open_proof');

  // Pochodzenie CKE: zachowujemy pełny obiekt origin i metadane projekcji (w tym wystąpienia)
  const remoteOrigin: TaskOrigin | undefined = remote.origin ? { ...remote.origin } : undefined;
  const resolvedMeta = resolveCkeOriginMeta(remoteOrigin);
  const examBadge = remoteOrigin ? buildExamBadge(remoteOrigin) : undefined;

  return {
    id: remote.id,
    subjectId: remote.subjectId,
    type: embeddedOptions ? 'abcd' : mapKindToTaskType(remote.kind),
    openKind: isOpen ? (remote.kind as 'open_calculation' | 'open_proof') : undefined,
    topicTag: remote.taxonomy.skillTags[0] ?? remote.taxonomy.primaryChapterId,
    prompt: remote.prompt,
    visual: remote.visual,
    options: embeddedOptions ?? normalizeOptions(remote.options),
    statements: Array.isArray(remote.statements) && remote.statements.length > 0
      ? remote.statements.map((s) => ({ id: s.id, text: s.text }))
      : undefined,
    reasons: normalizeOptions(remote.reasons),
    maxPoints: remote.maxPoints,
    correctAnswer: correctAnswerStr,
    rubric: isOpen
      ? {
          keywords: remote.taxonomy.skillTags,
          expectedResult: correctAnswerStr || remote.explanation?.finalAnswerDisplay || '',
          resultOnly: false,
        }
      : undefined,
    explanation: remote.explanation?.finalAnswerDisplay ?? '',
    explanationSteps: remote.explanation?.steps,
    ckeTrapNote: remote.explanation?.ckeTrapNote,
    hints,
    origin: remoteOrigin,
    chapterId: remote.taxonomy.primaryChapterId,
    year: remoteOrigin?.kind === 'cke_official' ? resolvedMeta.year : undefined,
    session: remoteOrigin?.kind === 'cke_official' ? resolvedMeta.session : undefined,
    examBadge,
  };
}
