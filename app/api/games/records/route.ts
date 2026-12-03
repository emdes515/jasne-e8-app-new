import { getFirebaseAdminApp, getFirebaseAdminFirestore } from '../../../../src/lib/firebaseAdmin';
import { createGameRecordsHandler, recordGameEvents } from '../../../../src/lib/gameRecordsServer';
import { checkSharedWaitlistRateLimit } from '../../../../src/lib/waitlistRateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = createGameRecordsHandler(() => {
  const app = getFirebaseAdminApp();
  if (!app) return null;
  return {
    verifyIdToken: async (token, checkRevoked) => {
      const { getAuth } = await import('firebase-admin/auth');
      return getAuth(app).verifyIdToken(token, checkRevoked);
    },
    verifyAppCheck: async (token) => {
      const { getAppCheck } = await import('firebase-admin/app-check');
      return getAppCheck(app).verifyToken(token);
    },
    checkRateLimit: (uid, windowSeconds) =>
      checkSharedWaitlistRateLimit('games:records', uid, 24, windowSeconds * 1000, { failClosed: true }),
    record: (uid, events) => recordGameEvents(getFirebaseAdminFirestore(app), uid, events),
  };
});
