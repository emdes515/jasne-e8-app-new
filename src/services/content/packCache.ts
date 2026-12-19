import type { ContentManifest } from '../../types/contentPacks';

const DB_NAME = 'jasne-e8-content-packs';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_PACKS = 'packs';
const MANIFEST_KEY = 'content_manifest';
const SESSION_PREFIX = `${DB_NAME}:v1:`;

export interface CachedPackRecord<T = unknown> {
  packId: string;
  sha256: string;
  cachedAt: number;
  data: T;
}

interface ProbeMiss {
  at: number;
  version: string;
}

const misses = new Map<string, ProbeMiss>();
let memoryManifest: ContentManifest | null = null;
const memoryPacks = new Map<string, CachedPackRecord>();

function hasIndexedDb(): boolean {
  try {
    return typeof indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

function readSession<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSession(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) window.sessionStorage.removeItem(SESSION_PREFIX + key);
    else window.sessionStorage.setItem(SESSION_PREFIX + key, JSON.stringify(value));
  } catch {
    // Tryb prywatny lub przekroczony limit miejsca. Dane pozostają w pamięci.
  }
}

/** Wyniki nieudanych prób dotyczą tylko bieżącej karty. Nie trafiają do IndexedDB. */
export function hasRecentMiss(key: string, version: string, now: number, ttl: number): boolean {
  const id = `miss:${key}`;
  const miss = misses.get(id) ?? readSession<ProbeMiss>(id);
  if (!miss) return false;
  if (miss.version !== version || !Number.isFinite(miss.at) || now < miss.at || now - miss.at >= ttl) {
    clearMiss(key);
    return false;
  }
  misses.set(id, miss);
  return true;
}

export function recordMiss(key: string, version: string, at: number): void {
  const id = `miss:${key}`;
  const miss = { at, version };
  misses.set(id, miss);
  writeSession(id, miss);
}

export function clearMiss(key: string): void {
  const id = `miss:${key}`;
  misses.delete(id);
  writeSession(id, null);
}

function openPackDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
      if (!db.objectStoreNames.contains(STORE_PACKS)) {
        db.createObjectStore(STORE_PACKS, { keyPath: 'packId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openPackDb();
  try {
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB get failed'));
    });
  } finally {
    db.close();
  }
}

async function idbPut<T>(storeName: string, value: T, key?: string): Promise<void> {
  const db = await openPackDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      if (key !== undefined) store.put(value, key);
      else store.put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB put failed'));
    });
  } finally {
    db.close();
  }
}

async function idbClear(storeName: string): Promise<void> {
  const db = await openPackDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'));
    });
  } finally {
    db.close();
  }
}

async function readLocal<T>(store: string, key: string, memory: T | null): Promise<T | null> {
  if (hasIndexedDb()) {
    try {
      const saved = await idbGet<T>(store, key);
      if (saved) return saved;
    } catch {
      // Tryb prywatny może blokować otwarcie bazy mimo dostępnego API.
    }
  }
  return memory ?? readSession<T>(`${store}:${key}`);
}

async function writeLocal(store: string, key: string, value: unknown): Promise<void> {
  if (hasIndexedDb()) {
    try {
      await idbPut(store, value, store === STORE_META ? key : undefined);
      return;
    } catch {
      // Zapis sesyjny zastępuje niedostępną bazę. Nie powielamy dużych paczek po udanym zapisie.
    }
  }
  writeSession(`${store}:${key}`, value);
}

export async function getCachedManifest(): Promise<ContentManifest | null> {
  const local = await readLocal(STORE_META, MANIFEST_KEY, memoryManifest);
  if (!local?.packs || !Number.isFinite(local.contentManifestVersion)) return null;
  memoryManifest = local;
  return local;
}

export async function setCachedManifest(manifest: ContentManifest): Promise<void> {
  memoryManifest = manifest;
  await writeLocal(STORE_META, MANIFEST_KEY, manifest);
}

export async function getCachedPack<T>(packId: string): Promise<CachedPackRecord<T> | null> {
  const local = await readLocal(STORE_PACKS, packId, memoryPacks.get(packId) ?? null);
  if (local?.packId !== packId || typeof local.sha256 !== 'string' || local.data == null) return null;
  memoryPacks.set(packId, local);
  return local as CachedPackRecord<T>;
}

export async function setCachedPack<T>(record: CachedPackRecord<T>): Promise<void> {
  memoryPacks.set(record.packId, record);
  await writeLocal(STORE_PACKS, record.packId, record);
}

export async function clearAllPackCache(): Promise<void> {
  misses.clear();
  memoryManifest = null;
  memoryPacks.clear();
  if (typeof window !== 'undefined') {
    try {
      const storage = window.sessionStorage;
      for (let i = storage.length - 1; i >= 0; i--) {
        const key = storage.key(i);
        if (key?.startsWith(SESSION_PREFIX)) storage.removeItem(key);
      }
    } catch {
      // Przeglądarka może blokować dostęp do sessionStorage.
    }
  }
  if (!hasIndexedDb()) return;
  try {
    await Promise.all([idbClear(STORE_META), idbClear(STORE_PACKS)]);
  } catch {
    // Ignoruj błąd czyszczenia IDB
  }
}
