// app/api/promo/redeem/route.ts
import { createPromoRedeemHandler, type PromoRedeemDependencies } from '../../../../src/lib/promoRedeem';
import { checkSharedWaitlistRateLimit } from '../../../../src/lib/waitlistRateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RATE_LIMIT_SCOPE = 'promo:redeem';
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

function getDefaultDependencies(): PromoRedeemDependencies {
  return {
    verifyIdToken: async (token, checkRevoked) => {
      const { getFirebaseAdminApp } = await import('../../../../src/lib/firebaseAdmin');
      const app = getFirebaseAdminApp();
      if (!app) return null;
      const { getAuth } = await import('firebase-admin/auth');
      return getAuth(app).verifyIdToken(token, checkRevoked).catch(() => null);
    },
    checkRateLimit: (uid) =>
      checkSharedWaitlistRateLimit(RATE_LIMIT_SCOPE, uid, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS, {
        failClosed: true,
      }),
    getDb: async () => {
      const { getFirebaseAdminApp, getFirebaseAdminFirestore } = await import(
        '../../../../src/lib/firebaseAdmin'
      );
      const app = getFirebaseAdminApp();
      return app ? getFirebaseAdminFirestore(app) : null;
    },
    now: () => Date.now(),
  };
}

export const POST = createPromoRedeemHandler(getDefaultDependencies());
