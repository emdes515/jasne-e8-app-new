import { isFirebaseConfigured } from './firebaseCore';

/**
 * Błąd programisty: ścieżka nie wskazuje dokumentu Firestore. `code` jest zgodny
 * z kodami Firestore, więc wywołujący nie pomylą go z `permission-denied` ani `not-found`.
 */
export class FirestoreDocumentPathError extends Error {
  readonly code = 'invalid-argument';

  constructor(segments: readonly string[], reason: string) {
    super(`Nieprawidłowa ścieżka dokumentu Firestore "${segments.join('/')}": ${reason}.`);
    this.name = 'FirestoreDocumentPathError';
  }
}

/**
 * Dokument Firestore to zawsze para kolekcja/dokument, więc ścieżka musi mieć
 * parzystą liczbę niepustych segmentów bez ukośników (np. `meta/content_manifest`).
 * `content/packs/{packId}` ma 3 segmenty: to ścieżka kolekcji i `doc()` ją odrzuca.
 */
export function assertFirestoreDocumentPath(segments: readonly string[]): void {
  if (segments.length === 0 || segments.length % 2 !== 0) {
    throw new FirestoreDocumentPathError(
      segments,
      `wymagana parzysta liczba segmentów, otrzymano ${segments.length}`
    );
  }
  if (segments.some((segment) => !segment || segment.includes('/'))) {
    throw new FirestoreDocumentPathError(segments, 'segment jest pusty lub zawiera "/"');
  }
}

export async function readFirestoreDocument(path: string, ...segments: string[]) {
  assertFirestoreDocumentPath([path, ...segments]);
  if (!isFirebaseConfigured()) return null;

  const { getDb, doc, getDoc } = await import('./firestoreClient');
  const db = getDb();
  return db ? getDoc(doc(db, path, ...segments)) : null;
}
