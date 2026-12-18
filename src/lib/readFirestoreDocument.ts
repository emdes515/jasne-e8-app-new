import { isFirebaseConfigured } from './firebaseCore';

export async function readFirestoreDocument(path: string, ...segments: string[]) {
  if (!isFirebaseConfigured()) return null;

  const { getDb, doc, getDoc } = await import('./firestoreClient');
  const db = getDb();
  return db ? getDoc(doc(db, path, ...segments)) : null;
}
