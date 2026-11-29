import { NextResponse } from 'next/server';
import { PurchaseError, purchaseWithCoins, validatePurchaseRequest } from '../../../../src/lib/economyServer';

export const runtime = 'nodejs';

function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return json({ error: 'Wymagana jest aktywna sesja.' }, 401);

  try {
    const { getFirebaseAdminApp } = await import('../../../../src/lib/firebaseAdmin');
    const adminApp = getFirebaseAdminApp();
    if (!adminApp) return json({ error: 'Zakupy są teraz niedostępne.' }, 503);

    const { getAuth } = await import('firebase-admin/auth');
    const identity = await getAuth(adminApp).verifyIdToken(token, true).catch(() => null);
    if (!identity) return json({ error: 'Sesja jest nieprawidłowa lub wygasła.' }, 401);

    const appCheckToken = request.headers.get('X-Firebase-AppCheck');
    if (!appCheckToken) return json({ error: 'Weryfikacja aplikacji nie powiodła się.' }, 401);
    const { getAppCheck } = await import('firebase-admin/app-check');
    const appIdentity = await getAppCheck(adminApp).verifyToken(appCheckToken).catch(() => null);
    if (!appIdentity) return json({ error: 'Weryfikacja aplikacji nie powiodła się.' }, 401);

    const purchase = validatePurchaseRequest(await request.json().catch(() => null));
    const { getFirestore } = await import('firebase-admin/firestore');
    const databaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || '(default)';
    const receipt = await purchaseWithCoins(getFirestore(adminApp, databaseId), identity.uid, purchase);
    return json(receipt);
  } catch (error) {
    if (error instanceof PurchaseError) {
      return json({ error: error.message, code: error.code }, error.status);
    }
    return json({ error: 'Zakupy są teraz niedostępne. Spróbuj ponownie.' }, 503);
  }
}
