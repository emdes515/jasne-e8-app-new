import { getFirebaseAdminApp, getFirebaseAdminFirestore } from '../../../../src/lib/firebaseAdmin';
import {
  createSurferHandler,
  settleSurferSession,
  startSurferSession,
} from '../../../../src/lib/surfer/server';
import { checkSharedWaitlistRateLimit } from '../../../../src/lib/waitlistRateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = createSurferHandler(() => {
  const app = getFirebaseAdminApp();
  if (!app) return null;
  const db = getFirebaseAdminFirestore(app);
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
      checkSharedWaitlistRateLimit('games:surfer', uid, 30, windowSeconds * 1000, {
        failClosed: true,
      }),
    startSession: (uid, variant, difficulty) =>
      startSurferSession(db, uid, Date.now(), variant, difficulty),
    finishSession: (uid, sessionId, actions) =>
      settleSurferSession(db, uid, sessionId, actions),
  };
});
