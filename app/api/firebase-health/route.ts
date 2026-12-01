import { getFirebaseAdminApp, getFirebaseAdminFirestore } from '../../../src/lib/firebaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEALTH_CACHE_TTL_MS = 15_000;

let cachedHealth: { healthy: boolean; expiresAt: number } | null = null;
let inFlightHealthCheck: Promise<boolean> | null = null;

async function checkFirebaseHealth(): Promise<boolean> {
  const now = Date.now();
  if (cachedHealth && cachedHealth.expiresAt > now) {
    return cachedHealth.healthy;
  }

  if (inFlightHealthCheck) {
    return inFlightHealthCheck;
  }

  inFlightHealthCheck = (async () => {
    let healthy = false;
    try {
      const adminApp = getFirebaseAdminApp();
      if (adminApp) {
        const db = getFirebaseAdminFirestore(adminApp);
        healthy = (await db.doc('meta/content_manifest').get()).exists;
      }
    } catch {
      // Szczegóły połączenia nie należą do publicznej odpowiedzi.
    }

    cachedHealth = {
      healthy,
      expiresAt: Date.now() + HEALTH_CACHE_TTL_MS,
    };
    return healthy;
  })().finally(() => {
    inFlightHealthCheck = null;
  });

  return inFlightHealthCheck;
}

export async function GET() {
  const healthy = await checkFirebaseHealth();

  return Response.json(
    { status: healthy ? 'ok' : 'degraded' },
    { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
