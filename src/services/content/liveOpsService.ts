import { doc, getDoc } from 'firebase/firestore';
import { getDb } from '../../lib/firebase';
import {
  DEFAULT_EXAM_DATE_ISO,
  fetchExamDateIso,
  parseExamDateIso,
} from '../../lib/remoteConfig';

export interface LiveOpsConfig {
  bannerEnabled: boolean;
  bannerTitlePl?: string;
  bannerBodyPl?: string;
  examDateIso?: string;
  examLabelPl?: string;
  doubleXpWeekend?: boolean;
}

export const EXAM_DATE_FALLBACK_ISO = DEFAULT_EXAM_DATE_ISO;
/** Początek roku szkolnego poprzedzającego egzamin E8 2027. */
export const PREPARATION_WINDOW_START_ISO = '2026-09-01T00:00:00+02:00';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const SESSION_CACHE_KEY = 'jasne-e8:live-ops-v1';
const SESSION_EXAM_DATE_KEY = 'jasne-e8:exam-date-v1';

function readSession<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeSession(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // sessionStorage jest opcjonalny.
  }
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

function sanitizeLiveOpsConfig(raw: unknown): LiveOpsConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { bannerEnabled: false };
  }
  const data = raw as Record<string, unknown>;
  return {
    bannerEnabled: data.bannerEnabled === true,
    bannerTitlePl: asOptionalString(data.bannerTitlePl),
    bannerBodyPl: asOptionalString(data.bannerBodyPl),
    examDateIso: parseExamDateIso(asOptionalString(data.examDateIso)) ?? undefined,
    examLabelPl: asOptionalString(data.examLabelPl),
    doubleXpWeekend: data.doubleXpWeekend === true,
  };
}

/**
 * Priorytet źródeł terminu: Remote Config → Firestore `config/live_ops`
 * → stała CKE 2027. Niepoprawne lub nieaktualne daty są pomijane.
 */
export function chooseExamDateIso(
  remoteIso?: string | null,
  firestoreIso?: string | null,
): string {
  return (
    parseExamDateIso(remoteIso) ??
    parseExamDateIso(firestoreIso) ??
    EXAM_DATE_FALLBACK_ISO
  );
}

function warsawDayKey(timestamp: number): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestamp));
  const pick = (type: 'year' | 'month' | 'day') =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

export interface ExamCountdown {
  targetIso: string;
  targetMs: number;
  days: number;
  hours: number;
  minutes: number;
  isLastHour: boolean;
  phase: 'upcoming' | 'started' | 'past';
  preparationPercent: number;
}

export function computeExamCountdown(
  examDateIso?: string | null,
  nowMs: number = Date.now(),
): ExamCountdown {
  const targetIso = chooseExamDateIso(examDateIso, null);
  const targetMs = Date.parse(targetIso);
  const remainingMs = Math.max(0, targetMs - nowMs);
  const phase: ExamCountdown['phase'] =
    targetMs > nowMs
      ? 'upcoming'
      : warsawDayKey(nowMs) === warsawDayKey(targetMs)
        ? 'started'
        : 'past';

  const preparationStartMs = Date.parse(PREPARATION_WINDOW_START_ISO);
  const preparationSpan = targetMs - preparationStartMs;
  const preparationPercent =
    preparationSpan > 0
      ? Math.round(
          Math.min(1, Math.max(0, (nowMs - preparationStartMs) / preparationSpan)) * 100,
        )
      : 100;

  return {
    targetIso,
    targetMs,
    days: Math.floor(remainingMs / DAY_MS),
    hours: Math.floor((remainingMs % DAY_MS) / HOUR_MS),
    minutes: Math.floor((remainingMs % HOUR_MS) / MINUTE_MS),
    isLastHour: targetMs > nowMs && targetMs - nowMs < HOUR_MS,
    phase,
    preparationPercent,
  };
}

export function computeDaysUntilExam(examDateIso?: string): number | null {
  const parsed = parseExamDateIso(examDateIso);
  if (!parsed) return null;
  const countdown = computeExamCountdown(parsed);
  return countdown.phase === 'upcoming' ? countdown.days : null;
}

let pendingFirestoreConfig: Promise<LiveOpsConfig | null> | undefined;

function loadFirestoreLiveOps(): Promise<LiveOpsConfig | null> {
  pendingFirestoreConfig ??= (async () => {
    const cached = readSession<LiveOpsConfig>(SESSION_CACHE_KEY);
    if (cached) return sanitizeLiveOpsConfig(cached);

    const db = getDb();
    if (!db) return null;

    try {
      const snap = await getDoc(doc(db, 'config', 'live_ops'));
      if (!snap.exists()) return null;
      const config = sanitizeLiveOpsConfig(snap.data());
      writeSession(SESSION_CACHE_KEY, config);
      return config;
    } catch {
      return null;
    }
  })().finally(() => {
    pendingFirestoreConfig = undefined;
  });
  return pendingFirestoreConfig;
}

let pendingExamDate: Promise<string> | undefined;

/**
 * Termin egzaminu dla lobby. Gdy Remote Config ma poprawną datę,
 * Firestore nie jest w ogóle odpytywany (0 nadmiarowych readów).
 */
export function resolveExamDateIso(): Promise<string> {
  const cached = parseExamDateIso(readSession<string>(SESSION_EXAM_DATE_KEY));
  if (cached) return Promise.resolve(cached);

  pendingExamDate ??= (async () => {
    const remote = await fetchExamDateIso();
    if (remote) {
      writeSession(SESSION_EXAM_DATE_KEY, remote);
      return remote;
    }

    const firestore = await loadFirestoreLiveOps();
    const resolved = chooseExamDateIso(null, firestore?.examDateIso);
    writeSession(SESSION_EXAM_DATE_KEY, resolved);
    return resolved;
  })().finally(() => {
    pendingExamDate = undefined;
  });
  return pendingExamDate;
}

let pendingConfig: Promise<LiveOpsConfig> | undefined;

/** Ogłoszenia LiveOps i rozstrzygnięta data egzaminu, wspólne dla widoków. */
export function fetchLiveOpsConfig(): Promise<LiveOpsConfig> {
  pendingConfig ??= Promise.all([fetchExamDateIso(), loadFirestoreLiveOps()])
    .then(([remoteIso, firestore]) => ({
      bannerEnabled: firestore?.bannerEnabled ?? false,
      bannerTitlePl: firestore?.bannerTitlePl,
      bannerBodyPl: firestore?.bannerBodyPl,
      examDateIso: chooseExamDateIso(remoteIso, firestore?.examDateIso),
      examLabelPl: firestore?.examLabelPl ?? 'Matematyka E8',
      doubleXpWeekend: firestore?.doubleXpWeekend,
    }))
    .finally(() => {
      pendingConfig = undefined;
    });
  return pendingConfig;
}
