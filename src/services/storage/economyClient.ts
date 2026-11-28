import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from 'firebase/app-check';
import { getFirebaseAuthClient } from '../../lib/firebase';

interface PurchaseRequest {
  type: 'streak_shield' | 'shop_item';
  itemId: string;
  idempotencyKey: string;
}

type PurchaseResult =
  | { status: 'confirmed'; price?: number }
  | { status: 'unavailable' }
  | { status: 'rejected'; message: string };

let appCheck: AppCheck | undefined;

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
  if (siteKey) {
    try {
      appCheck ??= initializeAppCheck(auth.app, {
        provider: new ReCaptchaEnterpriseProvider(siteKey),
      });
      headers['X-Firebase-AppCheck'] = (await getToken(appCheck)).token;
    } catch {
      if (navigator.onLine === false) return { status: 'unavailable' };
      // Bramka serwera rozróżnia brak Admin SDK od nieudanej weryfikacji aplikacji.
    }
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
  const price: unknown = body?.price;
  return {
    status: 'confirmed',
    price: typeof price === 'number' && Number.isSafeInteger(price) && price > 0 ? price : undefined,
  };
}
