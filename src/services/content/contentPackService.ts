import { readFirestoreDocument } from '../../lib/readFirestoreDocument';
import { getFirebaseApp } from '../../lib/firebaseCore';
import type { SubjectId } from '../../types/domain';
import type {
  ContentManifest,
  ContentPackEntry,
  RemoteChapterPack,
  RemoteCkeSheetsPack,
} from '../../types/contentPacks';
import {
  clearAllPackCache,
  clearMiss,
  hasRecentMiss,
  recordMiss,
  getCachedManifest,
  getCachedPack,
  setCachedManifest,
  setCachedPack,
} from './packCache';

const DEFAULT_PROJECT_ID = 'jasne-e8-app';
export const DEFAULT_MANIFEST_TTL_MS = 12 * 60 * 60 * 1000; // 12 godzin bez Remote Config
const MANIFEST_SYNC_META_PACK_ID = '__content_manifest_sync_meta__';
const STORAGE_PACKS_ENV_FLAG = 'NEXT_PUBLIC_ENABLE_FIREBASE_STORAGE_PACKS';

/** Snapshot paczki z dokumentu Firestore `content/packs/{packId}` (1 read na paczkę). */
export interface FirestorePackSnapshot<T = unknown> {
  data: T;
  packVersion?: number;
  contentManifestVersion?: number;
}

/**
 * Short-circuit sesyjny: po pierwszym HTTP 402 (limit planu Spark) Storage nie
 * jest więcej pytany — darmowe wdrożenia nie spamują konsoli błędami 402.
 */
let storagePacksDisabledBy402 = false;

const MISS_TTL_MS = 5 * 60 * 1000;
const PACK_DENIED = 'packs-denied';
const MANIFEST_MISS = 'manifest';
let inFlightManifest: Promise<ContentManifest | null> | null = null;
let inFlightForcedManifest: Promise<ContentManifest | null> | null = null;
const inFlightPacks = new Map<string, Promise<unknown>>();

/**
 * Współdzielony "probe" pierwszej paczki: równoległe `Promise.all` przy starcie
 * czekają na wynik pierwszego odczytu, więc sesja gościa (403) generuje dokładnie
 * 1 odczyt Firestore zamiast N równoległych błędów permission-denied.
 */
let inFlightFirestorePackProbe: Promise<FirestorePackSnapshot | null> | null = null;

function isPermissionDeniedError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  if (code === 'permission-denied' || code === 'ERR_PERMISSION_DENIED') return true;
  if ((err as { status?: unknown } | null)?.status === 403) return true;
  return (
    err instanceof Error &&
    /permission-denied|Missing or insufficient permissions/i.test(err.message)
  );
}

function isMissingError(err: unknown): boolean {
  const error = err as { code?: string; status?: number } | null;
  return error?.status === 404 || error?.code === 'not-found';
}

const SUBJECT_CHAPTER_IDS: Record<SubjectId, readonly string[]> = {
  math: [
    'math_ch01',
    'math_ch02',
    'math_ch03',
    'math_ch04',
    'math_ch05',
    'math_ch06',
    'math_ch07',
  ],
  polish: [
    'pol_ch01',
    'pol_ch02',
    'pol_ch03',
    'pol_ch04',
    'pol_ch05',
    'pol_ch06',
    'pol_ch07',
  ],
  english: [
    'eng_ch01',
    'eng_ch02',
    'eng_ch03',
    'eng_ch04',
    'eng_ch05',
    'eng_ch06',
  ],
};

export interface ContentPackDependencies {
  getRemoteManifestVersion: () => Promise<number | null>;
  fetchManifestFromFirestore: () => Promise<ContentManifest | null>;
  fetchPackFromFirestore: (packId: string) => Promise<FirestorePackSnapshot | null>;
  fetchPackJson: <T>(url: string) => Promise<T>;
  isStoragePacksEnabled: () => boolean;
  now: () => number;
  manifestTtlMs: number;
}

async function defaultGetRemoteManifestVersion(): Promise<number | null> {
  if (typeof window === 'undefined') return null;
  const app = getFirebaseApp();
  if (!app) return null;

  try {
    const { getRemoteConfig, fetchAndActivate, getValue } = await import(
      'firebase/remote-config'
    );
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = 5 * 60 * 1000;
    await fetchAndActivate(rc);
    const num = getValue(rc, 'contentManifestVersion').asNumber();
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

async function defaultFetchManifestFromFirestore(): Promise<ContentManifest | null> {
  try {
    const snap = await readFirestoreDocument('meta', 'content_manifest');
    if (snap) return snap.exists() ? (snap.data() as ContentManifest) : null;
  } catch (err) {
    if (isPermissionDeniedError(err) || isMissingError(err)) throw err;
    // REST zastępuje niedostępny SDK, bez powtarzania rozstrzygniętego odczytu.
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/meta/content_manifest`;
  const res = await fetch(url);
  if (!res.ok) throw res;
  const raw = (await res.json()) as { fields?: Record<string, unknown> };
  return raw.fields ? (decodeFsMap(raw.fields) as unknown as ContentManifest) : null;
}

function decodeFsValue(val: Record<string, unknown>): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Array<Record<string, unknown>> })?.values ?? [];
    return arr.map(decodeFsValue);
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields ?? {};
    return decodeFsMap(fields);
  }
  return undefined;
}

function decodeFsMap(fields: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v && typeof v === 'object') {
      out[k] = decodeFsValue(v as Record<string, unknown>);
    }
  }
  return out;
}

function asPositiveNumber(val: unknown): number | undefined {
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function isPlausiblePack(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const rec = data as Record<string, unknown>;
  return Array.isArray(rec.tasks) || Array.isArray(rec.sheets) || typeof rec.packId === 'string';
}

/** Akceptuje zarówno dokument-opakowanie `{ data, packVersion }`, jak i samą paczkę w polach dokumentu. */
function decodeFsPackSnapshot(raw: unknown): FirestorePackSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const candidate =
    rec.data && typeof rec.data === 'object' && !Array.isArray(rec.data) ? rec.data : rec;
  if (!isPlausiblePack(candidate)) return null;
  const candidateRec = candidate as Record<string, unknown>;
  return {
    data: candidate,
    packVersion: asPositiveNumber(rec.packVersion ?? candidateRec.packVersion),
    contentManifestVersion: asPositiveNumber(
      rec.contentManifestVersion ?? candidateRec.contentManifestVersion
    ),
  };
}

/** Pojedynczy odczyt paczki przez SDK lub REST. Błędy obsługuje wspólna próba dostępu. */
async function defaultFetchPackFromFirestore(
  packId: string
): Promise<FirestorePackSnapshot | null> {
  try {
    const snap = await readFirestoreDocument('content', 'packs', packId);
    if (snap) return snap.exists() ? decodeFsPackSnapshot(snap.data()) : null;
  } catch (err) {
    if (isPermissionDeniedError(err) || isMissingError(err)) throw err;
    // Spróbuj odczytu przez REST poniżej.
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/content/packs/${packId}`;
  const res = await fetch(url);
  if (!res.ok) throw res;
  const raw = (await res.json()) as { fields?: Record<string, unknown> };
  return raw.fields ? decodeFsPackSnapshot(decodeFsMap(raw.fields)) : null;
}

async function fetchPackWithSessionProbe(
  packId: string,
  hash: string,
  manifest: ContentManifest | null,
  deps: ContentPackDependencies
): Promise<FirestorePackSnapshot | null> {
  const denied = () => hasRecentMiss(PACK_DENIED, '', deps.now(), MISS_TTL_MS);
  const key = `pack:${packId}`;
  if (denied() || hasRecentMiss(key, hash, deps.now(), MISS_TTL_MS)) return null;

  async function readPack() {
    try {
      const pack = await deps.fetchPackFromFirestore(packId);
      if (!pack || !isPlausiblePack(pack.data) || isStaleFirestorePack(pack, manifest)) {
        recordMiss(key, hash, deps.now());
        return null;
      }
      return pack;
    } catch (err) {
      if (isPermissionDeniedError(err)) recordMiss(PACK_DENIED, '', deps.now());
      else if (isMissingError(err)) recordMiss(key, hash, deps.now());
      return null;
    }
  }

  if (inFlightFirestorePackProbe) {
    // Współdzielimy decyzję o dostępie, ale każda paczka ma własną treść.
    await inFlightFirestorePackProbe;
    return denied() ? null : readPack();
  }

  const probe = readPack();
  inFlightFirestorePackProbe = probe;
  try {
    return await probe;
  } finally {
    if (inFlightFirestorePackProbe === probe) inFlightFirestorePackProbe = null;
  }
}

function defaultIsStoragePacksEnabled(): boolean {
  if (storagePacksDisabledBy402) return false;
  return process.env[STORAGE_PACKS_ENV_FLAG] === 'true';
}

async function defaultFetchPackJson<T>(url: string): Promise<T> {
  const res = await fetch(url).catch((cause: unknown) => {
    throw new Error('Nie udało się połączyć z chmurą po paczkę treści.', { cause });
  });
  if (!res.ok) {
    const err = new Error(`Paczka treści w chmurze jest niedostępna (HTTP ${res.status}).`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

function isPaymentRequiredError(err: unknown): boolean {
  if ((err as { status?: unknown } | null)?.status === 402) return true;
  return err instanceof Error && /HTTP 402\b/.test(err.message);
}

/** Dokument Firestore starszy niż manifest => pomijamy go, by nie cache'ować nieaktualnej paczki. */
function isStaleFirestorePack(
  snapshot: FirestorePackSnapshot,
  manifest: ContentManifest | null
): boolean {
  if (!manifest || typeof snapshot.contentManifestVersion !== 'number') return false;
  return snapshot.contentManifestVersion < manifest.contentManifestVersion;
}

export function createContentPackService(
  overrides: Partial<ContentPackDependencies> = {}
) {
  const deps: ContentPackDependencies = {
    getRemoteManifestVersion:
      overrides.getRemoteManifestVersion ?? defaultGetRemoteManifestVersion,
    fetchManifestFromFirestore:
      overrides.fetchManifestFromFirestore ?? defaultFetchManifestFromFirestore,
    fetchPackFromFirestore:
      overrides.fetchPackFromFirestore ?? defaultFetchPackFromFirestore,
    fetchPackJson: overrides.fetchPackJson ?? defaultFetchPackJson,
    isStoragePacksEnabled: overrides.isStoragePacksEnabled ?? defaultIsStoragePacksEnabled,
    now: overrides.now ?? (() => Date.now()),
    manifestTtlMs: overrides.manifestTtlMs ?? DEFAULT_MANIFEST_TTL_MS,
  };

  async function saveManifestWithTimestamp(manifest: ContentManifest): Promise<void> {
    const syncedAt = deps.now();
    await setCachedManifest(manifest);
    await setCachedPack({
      packId: MANIFEST_SYNC_META_PACK_ID,
      sha256: String(manifest.contentManifestVersion),
      cachedAt: syncedAt,
      data: { syncedAt },
    });
  }

  /**
   * Synchronizuje `meta/content_manifest` tylko wtedy, gdy wersja w Remote Config
   * jest wyższa od lokalnej (0 readów Firestore przy braku zmian), a przy braku
   * Remote Config odświeża manifest dopiero po upływie bezpiecznego TTL (12 h).
   */
  async function syncContentManifest(force = false): Promise<ContentManifest | null> {
    if (inFlightForcedManifest) return inFlightForcedManifest;
    if (!force && inFlightManifest) return inFlightManifest;

    const task = (async () => {
      const local = await getCachedManifest();
      const remoteVer = !force && local ? await deps.getRemoteManifestVersion() : null;
      if (!force && local) {
        if (remoteVer !== null && remoteVer <= local.contentManifestVersion) {
          return local;
        }
        // Gdy Remote Config nie zwraca wersji, korzystamy z lokalnego cache do wygaśnięcia TTL
        if (remoteVer === null) {
          const syncMeta = await getCachedPack<{ syncedAt: number }>(MANIFEST_SYNC_META_PACK_ID);
          const syncedAt = syncMeta?.data?.syncedAt ?? syncMeta?.cachedAt;
          const now = deps.now();
          if (
            syncMeta?.sha256 === String(local.contentManifestVersion) &&
            typeof syncedAt === 'number' &&
            Number.isFinite(syncedAt) &&
            syncedAt <= now &&
            now - syncedAt < deps.manifestTtlMs
          ) {
            return local;
          }
        }
      }

      const version = String(remoteVer ?? '');
      if (!force && hasRecentMiss(MANIFEST_MISS, version, deps.now(), MISS_TTL_MS)) return local;
      let fresh: ContentManifest | null;
      try {
        fresh = await deps.fetchManifestFromFirestore();
      } catch (err) {
        if (!isPermissionDeniedError(err) && !isMissingError(err)) return local;
        fresh = null;
      }
      if (!fresh || (remoteVer !== null && fresh.contentManifestVersion < remoteVer)) {
        // Remote Config może wskazać publikację, której dokument jeszcze nie zawiera.
        recordMiss(MANIFEST_MISS, version, deps.now());
      } else {
        clearMiss(MANIFEST_MISS);
      }
      if (!fresh) return local;
      await saveManifestWithTimestamp(fresh);
      return fresh;
    })();

    if (force) {
      inFlightForcedManifest = task;
    } else {
      inFlightManifest = task;
    }

    try {
      return await task;
    } finally {
      if (force) {
        if (inFlightForcedManifest === task) inFlightForcedManifest = null;
      } else {
        if (inFlightManifest === task) inFlightManifest = null;
      }
    }
  }

  async function loadPackByEntry<T>(
    packId: string,
    entry: ContentPackEntry,
    manifest: ContentManifest | null
  ): Promise<T> {
    const key = JSON.stringify([packId, entry.sha256]);
    const pending = inFlightPacks.get(key);
    if (pending) return pending as Promise<T>;

    const task = readPackByEntry<T>(packId, entry, manifest);
    inFlightPacks.set(key, task);
    try {
      return await task;
    } finally {
      inFlightPacks.delete(key);
    }
  }

  async function readPackByEntry<T>(
    packId: string,
    entry: ContentPackEntry,
    manifest: ContentManifest | null
  ): Promise<T> {
    // 1) Zgodność skrótu z manifestem pozwala użyć lokalnej paczki.
    const cached = await getCachedPack<T>(packId);
    if (cached && cached.sha256 === entry.sha256) {
      return cached.data;
    }

    // 2) Firestore: 1 dokument na paczkę (`content/packs/{packId}`), potem cache => 0 readów.
    const fsPack = await fetchPackWithSessionProbe(packId, entry.sha256, manifest, deps);
    if (fsPack) {
      const data = fsPack.data as T;
      await setCachedPack({
        packId,
        sha256: entry.sha256,
        cachedAt: deps.now(),
        data,
      });
      return data;
    }

    // 3) Storage wyłącznie po wyraźnym włączeniu flagą; HTTP 402 wyłącza go do końca sesji.
    if (deps.isStoragePacksEnabled()) {
      try {
        const data = await deps.fetchPackJson<T>(entry.url);
        await setCachedPack({
          packId,
          sha256: entry.sha256,
          cachedAt: deps.now(),
          data,
        });
        return data;
      } catch (err) {
        if (isPaymentRequiredError(err)) {
          storagePacksDisabledBy402 = true;
        }
        console.warn('Paczka treści w chmurze jest niedostępna.', {
          packId,
          reason: err instanceof Error ? err.message : undefined,
          usingCachedPack: Boolean(cached),
        });
        if (cached) {
          return cached.data;
        }
        throw err;
      }
    }

    if (cached) {
      return cached.data;
    }
    throw new Error(`Paczka treści "${packId}" jest niedostępna (brak w Firestore i cache).`);
  }

  async function loadChapterPack(
    chapterId: string,
    forceManifest = false
  ): Promise<RemoteChapterPack | null> {
    const manifest = await syncContentManifest(forceManifest);
    const entry = manifest?.packs?.[chapterId];
    if (!entry) return null;
    return loadPackByEntry<RemoteChapterPack>(chapterId, entry, manifest);
  }

  async function loadCkeSheetsPack(
    subjectId: SubjectId,
    forceManifest = false
  ): Promise<RemoteCkeSheetsPack | null> {
    const packId = `cke_sheets_${subjectId}`;
    const manifest = await syncContentManifest(forceManifest);
    const entry = manifest?.packs?.[packId];
    if (!entry) return null;
    return loadPackByEntry<RemoteCkeSheetsPack>(packId, entry, manifest);
  }

  async function prefetchSubjectPacks(subjectId: SubjectId): Promise<number> {
    const manifest = await syncContentManifest(false);
    if (!manifest) return 0;

    const ids = [...SUBJECT_CHAPTER_IDS[subjectId], `cke_sheets_${subjectId}`];
    let loaded = 0;
    await Promise.all(
      ids.map(async (id) => {
        const entry = manifest.packs[id];
        if (!entry) return;
        try {
          await loadPackByEntry(id, entry, manifest);
          loaded += 1;
        } catch {
          // Prefetch w tle nie przerywa pracy
        }
      })
    );
    return loaded;
  }

  return {
    syncContentManifest,
    loadChapterPack,
    loadCkeSheetsPack,
    prefetchSubjectPacks,
    clearCache: clearAllPackCache,
  };
}

/** Wyłącznie do testów: czyści sesyjny short-circuit po HTTP 402. */
export function __resetStoragePacksShortCircuitForTests(): void {
  storagePacksDisabledBy402 = false;
}

/** Wyłącznie do testów: czyści sesyjny short-circuit po 403 (permission-denied). */
export function __resetFirestorePacksShortCircuitForTests(): void {
  clearMiss(PACK_DENIED);
  inFlightFirestorePackProbe = null;
}

export const contentPackService = createContentPackService();
