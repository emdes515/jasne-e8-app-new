import { getFirebaseAuthClient, isFirebaseConfigured } from '../../lib/firebaseCore';
import { getAppCheckToken } from '../../lib/appCheckClient';

interface PurchaseRequest {
  type: 'streak_shield' | 'shop_item';
  itemId: string;
  idempotencyKey: string;
}

type PurchaseResult =
  | { status: 'confirmed' }
  | { status: 'unavailable' }
  | { status: 'rejected'; message: string };

export function watchCoinBalance(uid: string, onBalance: (balance: number | null) => void) {
  if (!isFirebaseConfigured()) return () => {};

  let cancelled = false;
  let unsubscribe: (() => void) | undefined;
  void import('../../lib/firestoreClient').then(({ getDb, doc, onSnapshot }) => {
    if (cancelled) return;
    const db = getDb();
    if (!db) return;
    unsubscribe = onSnapshot(doc(db, 'users', uid, 'private', 'entitlements'), { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache) return;
        const coins: unknown = snapshot.get('coins');
        onBalance(typeof coins === 'number' && Number.isSafeInteger(coins) && coins >= 0 ? coins : 0);
      },
      () => onBalance(null),
    );
  }).catch(() => {
    if (!cancelled) onBalance(null);
  });

  return () => {
    cancelled = true;
    unsubscribe?.();
  };
}

function verificationFailed(): PurchaseResult {
  return { status: 'rejected', message: 'Nie udało się zweryfikować sesji zakupu.' };
}

export async function purchaseItemInCloud(request: PurchaseRequest): Promise<PurchaseResult> {
  const auth = getFirebaseAuthClient();
  const user = auth?.currentUser;
  if (!user || user.isAnonymous) return verificationFailed();

  let idToken: string;
  try {
    idToken = await user.getIdToken();
  } catch (error) {
    if (navigator.onLine === false || (error as { code?: string })?.code === 'auth/network-request-failed') {
      return { status: 'unavailable' };
    }
    return verificationFailed();
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${idToken}`,
    'Content-Type': 'application/json',
  };
  const siteKey = process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY;
  const appCheckToken = await getAppCheckToken(auth.app);
  if (appCheckToken) {
    headers['X-Firebase-AppCheck'] = appCheckToken;
  } else if (siteKey && navigator.onLine === false) {
    return { status: 'unavailable' };
  }

  if (auth.currentUser !== user) return verificationFailed();

  let response: Response;
  try {
    response = await fetch('/api/economy/purchase', {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
    });
  } catch {
    return { status: 'unavailable' };
  }
  if (response.status === 503) return { status: 'unavailable' };

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    return {
      status: 'rejected',
      message: typeof body?.error === 'string' ? body.error : 'Serwer odrzucił zakup.',
    };
  }
  return typeof body?.txId === 'string' && body.refId === request.itemId
    ? { status: 'confirmed' }
    : { status: 'unavailable' };
}
