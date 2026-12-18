import { doc, getDoc } from 'firebase/firestore';
import { getDb, getFirebaseApp } from '../../lib/firebase';
import type { SubjectId } from '../../types/domain';
import type {
  ContentManifest,
  ContentPackEntry,
  RemoteChapterPack,
  RemoteCkeSheetsPack,
} from '../../types/contentPacks';
import {
  clearAllPackCache,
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

/**
 * Short-circuit sesyjny: po pierwszym `permission-denied` (403) odczyty paczek
 * z Firestore są pomijane do końca sesji — sesje gościa/offline spadają czysto
 * do danych lokalnych zamiast spamować konsolę błędami 403.
 */
let firestorePacksDisabledBy403 = false;

/**
 * Współdzielony "probe" pierwszej paczki: równoległe `Promise.all` przy starcie
 * czekają na wynik pierwszego odczytu, więc sesja gościa (403) generuje dokładnie
 * 1 odczyt Firestore zamiast N równoległych błędów permission-denied.
 */
let inFlightFirestorePackProbe: Promise<{ denied: boolean }> | null = null;

function isPermissionDeniedError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  if (code === 'permission-denied' || code === 'ERR_PERMISSION_DENIED') return true;
  if ((err as { status?: unknown } | null)?.status === 403) return true;
  return (
    err instanceof Error &&
    /permission-denied|Missing or insufficient permissions/i.test(err.message)
  );
}

function noteFirestorePackDenied(): void {
  if (firestorePacksDisabledBy403) return;
  firestorePacksDisabledBy403 = true;
  console.warn(
    'Firestore paczek treści zwrócił permission-denied (403) — pomijam odczyty paczek do końca sesji.'
  );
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
  const db = getDb();
  if (db) {
    try {
      const snap = await getDoc(doc(db, 'meta', 'content_manifest'));
      if (snap.exists()) {
        return snap.data() as ContentManifest;
      }
    } catch {
      // Spróbuj fallbacku REST poniżej
    }
  }

  // Fallback REST (publiczny odczyt zgodnie z firestore.rules: allow read: if true)
  try {
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/meta/content_manifest`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const raw = (await res.json()) as { fields?: Record<string, unknown> };
    return raw.fields ? (decodeFsMap(raw.fields) as unknown as ContentManifest) : null;
  } catch {
    return null;
  }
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

/** Pojedynczy odczyt paczki (SDK, potem fallback REST). Nigdy nie rzuca. */
async function readFirestorePackOnce(
  packId: string
): Promise<{ snapshot: FirestorePackSnapshot | null; denied: boolean }> {
  const db = getDb();
  if (db) {
    try {
      const snap = await getDoc(doc(db, 'content', 'packs', packId));
      if (snap.exists()) {
        return { snapshot: decodeFsPackSnapshot(snap.data()), denied: false };
      }
      return { snapshot: null, denied: false };
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        noteFirestorePackDenied();
        return { snapshot: null, denied: true };
      }
      // Spróbuj fallbacku REST poniżej
    }
  }

  // Fallback REST (publiczny odczyt zgodnie z firestore.rules: allow read: if true)
  try {
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/content/packs/${packId}`;
    const res = await fetch(url);
    if (res.status === 403) {
      noteFirestorePackDenied();
      return { snapshot: null, denied: true };
    }
    if (!res.ok) return { snapshot: null, denied: false };
    const raw = (await res.json()) as { fields?: Record<string, unknown> };
    return {
      snapshot: raw.fields ? decodeFsPackSnapshot(decodeFsMap(raw.fields)) : null,
      denied: false,
    };
  } catch {
    return { snapshot: null, denied: false };
  }
}

async function defaultFetchPackFromFirestore(
  packId: string
): Promise<FirestorePackSnapshot | null> {
  if (firestorePacksDisabledBy403) return null;

  if (!inFlightFirestorePackProbe) {
    // Pierwszy równoległy caller wykonuje realny odczyt (probe).
    const probe = readFirestorePackOnce(packId);
    inFlightFirestorePackProbe = probe;
    void probe.finally(() => {
      if (inFlightFirestorePackProbe === probe) inFlightFirestorePackProbe = null;
    });
    const { snapshot, denied } = await probe;
    if (denied || firestorePacksDisabledBy403) return null;
    return snapshot;
  }

  // Pozostali callerzy czekają na probe: przy 403 nie dotykają Firestore w ogóle.
  const { denied } = await inFlightFirestorePackProbe;
  if (denied || firestorePacksDisabledBy403) return null;
  return (await readFirestorePackOnce(packId)).snapshot;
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
  manifest: ContentManifest | null | undefined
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

  let inFlightManifest: Promise<ContentManifest | null> | null = null;
  let inFlightForcedManifest: Promise<ContentManifest | null> | null = null;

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
    if (force) {
      if (inFlightForcedManifest) return inFlightForcedManifest;
    } else {
      if (inFlightForcedManifest) return inFlightForcedManifest;
      if (inFlightManifest) return inFlightManifest;
    }

    const task = (async () => {
      const local = await getCachedManifest();
      if (!force && local) {
        const remoteVer = await deps.getRemoteManifestVersion();
        if (remoteVer !== null && remoteVer <= local.contentManifestVersion) {
          return local;
        }
        // Gdy Remote Config nie zwraca wersji, korzystamy z lokalnego cache do wygaśnięcia TTL
        if (remoteVer === null) {
          const syncMeta = await getCachedPack<{ syncedAt: number }>(MANIFEST_SYNC_META_PACK_ID);
          const syncedAt = syncMeta?.data?.syncedAt ?? syncMeta?.cachedAt;
          if (
            typeof syncedAt === 'number' &&
            Number.isFinite(syncedAt) &&
            deps.now() - syncedAt < deps.manifestTtlMs
          ) {
            return local;
          }
        }
      }

      const fresh = await deps.fetchManifestFromFirestore();
      if (fresh) {
        await saveManifestWithTimestamp(fresh);
        return fresh;
      }
      return local;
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
    manifest?: ContentManifest | null
  ): Promise<T> {
    // 1) Cache lokalny (IndexedDB / pamięć) — dopasowanie po wersji (sha256) => 0 readów.
    const cached = await getCachedPack<T>(packId);
    if (cached && cached.sha256 === entry.sha256) {
      return cached.data;
    }

    // 2) Firestore: 1 dokument na paczkę (`content/packs/{packId}`), potem cache => 0 readów.
    //    Po pierwszym 403 (permission-denied) Firestore paczek jest pomijany do końca sesji.
    const fsPack = firestorePacksDisabledBy403
      ? null
      : await deps.fetchPackFromFirestore(packId).catch((err: unknown) => {
          if (isPermissionDeniedError(err)) noteFirestorePackDenied();
          return null;
        });
    if (fsPack && isPlausiblePack(fsPack.data) && !isStaleFirestorePack(fsPack, manifest)) {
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
  firestorePacksDisabledBy403 = false;
}

export const contentPackService = createContentPackService();
