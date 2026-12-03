import type { RemoteCkeSheet } from '../types/contentPacks';
import type { ExamSession, SubjectId } from '../types/domain';

export type NormalizedSheetSession = ExamSession;

export interface SheetPresentation {
  title: string;
  sessionSubtitle: string;
  sessionShortLabel: string;
  yearBadge: string;
  normalizedSession: NormalizedSheetSession;
  taskCount: number;
  maxPoints: number;
  durationMinutes: number;
  tasksCountLabel: string;
  metaSummary: string;
}

const SUBJECT_EXAM_TITLES: Record<SubjectId, string> = {
  math: 'Matematyka E8',
  polish: 'Język polski E8',
  english: 'Język angielski E8',
};

const SESSION_SORT_ORDER: Record<NormalizedSheetSession, number> = {
  main: 0,
  additional: 1,
  mock: 2,
};

const TECHNICAL_SHEET_CODE_PATTERNS: RegExp[] = [
  /\b(?:TE)?O(?:MAP|POP|JAP|JNP|JFP|JHP|JRP|JWP|UAP|EAP|MAP)[-\s_]?\d{2,4}(?:[-\s_]\d{2,6}|\s+z\s+\d{1,4})?\b/gi,
  /\b[A-Z]{3,6}-\d{2,4}-\d{3,6}\b/g,
  /\bcke_e8_[a-z0-9_-]+\b/gi,
];

function stripPolishDiacritics(value: string): string {
  return value
    .replaceAll('ą', 'a')
    .replaceAll('ć', 'c')
    .replaceAll('ę', 'e')
    .replaceAll('ł', 'l')
    .replaceAll('ń', 'n')
    .replaceAll('ó', 'o')
    .replaceAll('ś', 's')
    .replaceAll('ź', 'z')
    .replaceAll('ż', 'z');
}

function classifySessionText(raw?: string): NormalizedSheetSession | undefined {
  if (!raw) return undefined;
  const normalized = stripPolishDiacritics(raw.trim().toLowerCase());
  if (!normalized) return undefined;

  if (
    normalized === 'additional' ||
    normalized.includes('dodatk') ||
    normalized.includes('czerwiec') ||
    normalized.includes('czerw') ||
    normalized === 'jun' ||
    normalized === 'june' ||
    normalized.includes('_add')
  ) {
    return 'additional';
  }

  if (
    normalized === 'mock' ||
    normalized.includes('probn') ||
    normalized.includes('diagnost') ||
    normalized.includes('pokaz') ||
    normalized.includes('informator') ||
    normalized.includes('grudzien') ||
    normalized.includes('marzec') ||
    normalized.includes('listopad') ||
    normalized.includes('styczen') ||
    normalized.includes('kwiecien')
  ) {
    return 'mock';
  }

  if (
    normalized === 'main' ||
    normalized === 'maj' ||
    normalized === 'may' ||
    normalized.includes('glown') ||
    normalized.includes('_maj') ||
    normalized.includes('_may')
  ) {
    return 'main';
  }

  return undefined;
}

/**
 * Normalizuje nazwę sesji arkusza (angielskie i polskie warianty z CMS, np. `maj`, `czerwiec`, `probny`).
 */
export function normalizeSheetSession(
  rawSession?: string,
  fallbackHint?: string
): NormalizedSheetSession {
  return classifySessionText(rawSession) ?? classifySessionText(fallbackHint) ?? 'main';
}

export function getSheetSessionRank(rawSession?: string, fallbackHint?: string): number {
  return SESSION_SORT_ORDER[normalizeSheetSession(rawSession, fallbackHint)];
}

/**
 * Deterministyczne sortowanie arkuszy CKE: `year DESC`, sesja `main -> additional -> mock`, następnie `id ASC`.
 */
export function sortCkeSheets<T extends Pick<RemoteCkeSheet, 'id' | 'year' | 'session'>>(
  sheets: readonly T[]
): T[] {
  return [...sheets].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    const rankDiff =
      getSheetSessionRank(a.session, a.id) - getSheetSessionRank(b.session, b.id);
    if (rankDiff !== 0) return rankDiff;
    return a.id.localeCompare(b.id, 'pl');
  });
}

/**
 * Usuwa techniczne kody CKE i identyfikatory wewnętrzne (np. `OMAP-100-2505`, `TEOMAP 100 z 265`).
 */
export function stripTechnicalSheetCodes(text: string): string {
  let cleaned = text;
  for (const pattern of TECHNICAL_SHEET_CODE_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }
  return cleaned.replace(/\s{2,}/g, ' ').replace(/^[\s·—–-]+|[\s·—–-]+$/g, '').trim();
}

export function formatPolishTaskCount(count: number): string {
  const safe = Math.max(0, Math.round(count));
  const mod10 = safe % 10;
  const mod100 = safe % 100;
  if (safe === 1) return '1 zadanie';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${safe} zadania`;
  }
  return `${safe} zadań`;
}

export function formatPolishSheetCount(count: number): string {
  const safe = Math.max(0, Math.round(count));
  const mod10 = safe % 10;
  const mod100 = safe % 100;
  if (safe === 1) return '1 arkusz';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${safe} arkusze`;
  }
  return `${safe} arkuszy`;
}

export function formatSheetPresentation(
  sheet: Pick<
    RemoteCkeSheet,
    'id' | 'subjectId' | 'year' | 'session' | 'durationMinutes' | 'maxPoints' | 'taskCount' | 'taskIds'
  > & { title?: string },
  resolvedTaskCount?: number
): SheetPresentation {
  const cleanedTitleHint = sheet.title ? stripTechnicalSheetCodes(sheet.title) : '';
  const sessionFallbackHint = cleanedTitleHint ? `${sheet.id} ${cleanedTitleHint}` : sheet.id;
  const normalizedSession = normalizeSheetSession(sheet.session, sessionFallbackHint);
  const year = Number.isFinite(sheet.year) && sheet.year > 0 ? Math.round(sheet.year) : 0;
  const subjectTitle = SUBJECT_EXAM_TITLES[sheet.subjectId] ?? 'Matematyka E8';

  const taskCount =
    typeof resolvedTaskCount === 'number' && resolvedTaskCount > 0
      ? resolvedTaskCount
      : sheet.taskCount > 0
        ? sheet.taskCount
        : sheet.taskIds.length;
  const durationMinutes = sheet.durationMinutes > 0 ? sheet.durationMinutes : 100;
  const maxPoints = sheet.maxPoints > 0 ? sheet.maxPoints : taskCount;
  const tasksCountLabel = formatPolishTaskCount(taskCount);

  let sessionShortLabel = 'Termin główny';
  let sessionSubtitle = year > 0 ? `Maj ${year} · Termin główny` : 'Maj · Termin główny';

  if (normalizedSession === 'additional') {
    sessionShortLabel = 'Termin dodatkowy';
    sessionSubtitle =
      year > 0 ? `Czerwiec ${year} · Termin dodatkowy` : 'Czerwiec · Termin dodatkowy';
  } else if (normalizedSession === 'mock') {
    sessionShortLabel = 'Arkusz próbny';
    sessionSubtitle = year > 0 ? `Arkusz próbny ${year}` : 'Arkusz próbny';
  }

  return {
    title: `Arkusz CKE · ${subjectTitle}`,
    sessionSubtitle,
    sessionShortLabel,
    yearBadge: year > 0 ? `CKE ${year}` : 'CKE',
    normalizedSession,
    taskCount,
    maxPoints,
    durationMinutes,
    tasksCountLabel,
    metaSummary: `${tasksCountLabel} · ${durationMinutes} min · ${maxPoints} pkt`,
  };
}
