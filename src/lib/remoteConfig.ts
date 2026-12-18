'use client';

import { getFirebaseApp } from './firebaseCore';

export const CURRENT_APP_VERSION = '1.0.0';
export const CURRENT_WEB_BUILD =
  process.env.NEXT_PUBLIC_APP_BUILD || '2026.11.22.1';

const REMOTE_CONFIG_CACHE_MS = 5 * 60 * 1000;

/** Edycja egzaminu ósmoklasisty obsługiwana przez ten build. */
export const EXAM_EDITION_YEAR = 2027;
export const EXAM_DATE_REMOTE_CONFIG_KEY = 'exam_date_iso';
export const DEFAULT_EXAM_DATE_ISO = '2027-05-11T09:00:00+02:00';

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_WITH_ZONE_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function warsawYear(timestamp: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
  }).formatToParts(new Date(timestamp));
  return Number(parts.find((part) => part.type === 'year')?.value);
}

/**
 * Waliduje datę egzaminu. Przyjmuje ISO ze strefą albo `YYYY-MM-DD`,
 * interpretowany jako 09:00 w Europe/Warsaw. Odrzuca inne edycje i błędne daty.
 */
export function parseExamDateIso(raw?: string | null): string | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return null;

  const dateOnly = DATE_ONLY_RE.exec(value);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (year !== EXAM_EDITION_YEAR) return null;
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${value}T09:00:00+02:00`;
  }

  const full = ISO_WITH_ZONE_RE.exec(value);
  if (!full) return null;
  const year = Number(full[1]);
  const month = Number(full[2]);
  const day = Number(full[3]);
  const hour = Number(full[4]);
  const minute = Number(full[5]);
  const second = full[6] === undefined ? 0 : Number(full[6]);
  if (!isValidCalendarDate(year, month, day)) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;

  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return null;
  if (warsawYear(timestamp) !== EXAM_EDITION_YEAR) return null;
  return value;
}

export interface FeatureFlags {
  aiTutorEnabled: boolean;
  offlinePacksEnabled: boolean;
  rankingEnabled: boolean;
  polishEnabled: boolean;
  englishEnabled: boolean;
  aiPhotoEvalEnabled: boolean;
  shopPaymentsEnabled: boolean;
  fullCkeSheetsEnabled: boolean;
}

export interface EconomyConfig {
  streakShieldPrice: number;
  lessonRewardCoins: number;
  miniExamRewardCoins: number;
  maxHearts: number;
  heartRefillMinutes: number;
  heartRefillPrice: number;
  freeDailyAiChecks: number;
  proMonthlyAiSoftCap: number;
}

export interface RuntimeRemoteConfig {
  featureFlags: FeatureFlags;
  economyConfig: EconomyConfig;
}

const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  aiTutorEnabled: false,
  offlinePacksEnabled: true,
  rankingEnabled: true,
  polishEnabled: false,
  englishEnabled: false,
  aiPhotoEvalEnabled: false,
  shopPaymentsEnabled: false,
  fullCkeSheetsEnabled: true,
};

const DEFAULT_ECONOMY_CONFIG: EconomyConfig = {
  streakShieldPrice: 450,
  lessonRewardCoins: 20,
  miniExamRewardCoins: 40,
  maxHearts: 5,
  heartRefillMinutes: 30,
  heartRefillPrice: 80,
  freeDailyAiChecks: 3,
  proMonthlyAiSoftCap: 150,
};

function parseJsonObject(raw?: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Niepoprawny parametr jest traktowany jak brak konfiguracji.
  }
  return {};
}

function parseConfig<Key extends string, Value>(
  raw: string | null | undefined,
  defaults: Record<Key, Value>,
  isValid: (value: unknown, key: Key) => value is Value,
): Record<Key, Value> {
  const parsed = parseJsonObject(raw);
  const config = { ...defaults };
  for (const key in defaults) {
    const value = parsed[key];
    if (isValid(value, key)) config[key] = value;
  }
  return config;
}

export function parseFeatureFlags(raw?: string | null): FeatureFlags {
  return parseConfig(raw, DEFAULT_FEATURE_FLAGS, (value): value is boolean =>
    typeof value === 'boolean',
  );
}

export function parseEconomyConfig(raw?: string | null): EconomyConfig {
  return parseConfig(raw, DEFAULT_ECONOMY_CONFIG, (value, key): value is number => {
    const minimum = key === 'maxHearts' || key === 'heartRefillMinutes' ? 1 : 0;
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum;
  });
}

async function loadRuntimeRemoteConfig(): Promise<RuntimeRemoteConfig> {
  let featureFlags: string | undefined;
  let economyConfig: string | undefined;

  try {
    const app = typeof window === 'undefined' ? null : getFirebaseApp();
    if (app) {
      const { getRemoteConfig, ensureInitialized, fetchAndActivate, getValue } =
        await import('firebase/remote-config');
      const rc = getRemoteConfig(app);
      rc.settings.minimumFetchIntervalMillis = REMOTE_CONFIG_CACHE_MS;
      await ensureInitialized(rc);
      // Gdy pobranie się nie powiedzie, SDK nadal udostępnia ostatnio aktywowane wartości.
      await fetchAndActivate(rc).catch(() => undefined);
      featureFlags = getValue(rc, 'feature_flags').asString();
      economyConfig = getValue(rc, 'economy_config').asString();
    }
  } catch {
    // Brak konfiguracji lub obsługi SDK pozwala użyć wartości domyślnych.
  }

  return {
    featureFlags: parseFeatureFlags(featureFlags),
    economyConfig: parseEconomyConfig(economyConfig),
  };
}

let pendingRuntimeConfig: Promise<RuntimeRemoteConfig> | undefined;

/** Zwraca publiczne ustawienia aplikacji, które nie zastępują rozliczeń serwerowych. */
export function fetchRuntimeRemoteConfig(): Promise<RuntimeRemoteConfig> {
  pendingRuntimeConfig ??= loadRuntimeRemoteConfig().finally(() => {
    pendingRuntimeConfig = undefined;
  });
  return pendingRuntimeConfig;
}

export interface AppUpdatePolicy {
  ios?: {
    minSupportedVersion?: string;
    latestVersion?: string;
    storeUrl?: string;
  };
  android?: {
    minSupportedVersion?: string;
    latestVersion?: string;
    storeUrl?: string;
  };
  web?: {
    minSupportedBuild?: string;
    latestBuild?: string;
  };
  titlePl?: string;
  highlightsPl?: string[];
  remindAfterHours?: number;
}

export type UpdateCheckMode = 'none' | 'soft' | 'force';

export interface UpdateCheckResult {
  mode: UpdateCheckMode;
  policy: AppUpdatePolicy | null;
  latestLabel?: string;
}

/**
 * Porównuje wersje kropkowe typu `1.2.0` lub `2026.11.25.1`.
 * Zwraca < 0 gdy a < b, 0 gdy równe, > 0 gdy a > b.
 */
export function compareDottedVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da - db;
  }
  return 0;
}

export function evaluateUpdatePolicy(policy: AppUpdatePolicy | null): UpdateCheckResult {
  if (!policy || typeof policy !== 'object') return { mode: 'none', policy: null };

  const web = policy.web;
  const minBuild = typeof web?.minSupportedBuild === 'string' ? web.minSupportedBuild : undefined;
  const latestBuild = typeof web?.latestBuild === 'string' ? web.latestBuild : undefined;
  if (minBuild && compareDottedVersions(CURRENT_WEB_BUILD, minBuild) < 0) {
    return {
      mode: 'force',
      policy,
      latestLabel: latestBuild ?? minBuild,
    };
  }
  if (latestBuild && compareDottedVersions(CURRENT_WEB_BUILD, latestBuild) < 0) {
    return {
      mode: 'soft',
      policy,
      latestLabel: latestBuild,
    };
  }

  return { mode: 'none', policy };
}

/**
 * Data egzaminu E8 z Remote Config. Priorytet ma parametr `exam_date_iso`,
 * a starsze wdrożenia mogą trzymać datę w JSON-ie `live_ops`.
 */
export async function fetchExamDateIso(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const app = getFirebaseApp();
  if (!app) return null;

  try {
    const { getRemoteConfig, ensureInitialized, fetchAndActivate, getValue } =
      await import('firebase/remote-config');
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = REMOTE_CONFIG_CACHE_MS;
    await ensureInitialized(rc);
    await fetchAndActivate(rc).catch(() => undefined);

    const direct = parseExamDateIso(getValue(rc, EXAM_DATE_REMOTE_CONFIG_KEY).asString());
    if (direct) return direct;

    const liveOps = parseJsonObject(getValue(rc, 'live_ops').asString());
    return parseExamDateIso(
      typeof liveOps.examDateIso === 'string' ? liveOps.examDateIso : null,
    );
  } catch {
    return null;
  }
}

export async function fetchAppUpdatePolicy(): Promise<UpdateCheckResult> {
  if (typeof window === 'undefined') return { mode: 'none', policy: null };
  const app = getFirebaseApp();
  if (!app) return { mode: 'none', policy: null };

  try {
    const { getRemoteConfig, fetchAndActivate, getValue } = await import('firebase/remote-config');
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = REMOTE_CONFIG_CACHE_MS;
    await fetchAndActivate(rc);
    const raw = getValue(rc, 'app_update_policy').asString();
    if (!raw) return { mode: 'none', policy: null };
    const parsed = JSON.parse(raw) as AppUpdatePolicy;
    return evaluateUpdatePolicy(parsed);
  } catch {
    return { mode: 'none', policy: null };
  }
}
