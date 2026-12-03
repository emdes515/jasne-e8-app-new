// src/lib/appCheckClient.ts
// Wspólna inicjalizacja Firebase App Check dla wywołań BFF.
// Jeden egzemplarz na aplikację — współdzielą go ekonomia i czat lekcyjny.

import {
  getToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from 'firebase/app-check';
import type { FirebaseApp } from 'firebase/app';

let appCheck: AppCheck | undefined;

/**
 * Zwraca token App Check albo `null`, gdy weryfikacja nie jest skonfigurowana
 * lub chwilowo niedostępna. Bramka serwera decyduje o odrzuceniu żądania.
 */
export async function getAppCheckToken(app: FirebaseApp): Promise<string | null> {
  const siteKey = process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY;
  if (!siteKey) return null;
  try {
    appCheck ??= initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
    });
    return (await getToken(appCheck)).token;
  } catch {
    return null;
  }
}
