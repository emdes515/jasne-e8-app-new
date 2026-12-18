import { type Firestore, getFirestore } from 'firebase/firestore';
import { FIRESTORE_DATABASE_ID, getFirebaseApp } from './firebaseCore';

export * from './firebaseCore';

export function getDb(): Firestore | null {
  const app = getFirebaseApp();
  return app ? getFirestore(app, FIRESTORE_DATABASE_ID) : null;
}
