'use client';

// src/components/lesson/useLessonChatAccess.ts
// Odczytuje status `Pass E8 Pro` z claimów Firebase Auth oraz z dokumentu
// `users/{uid}/private/entitlements` w Firestore (zgodnie z BFF `/api/ai/lesson-chat`).
// Klient nie może przyznać sobie Pro — brak obu oznacza bezpieczny wariant darmowy.

import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getDb } from '../../lib/firebase';
import { useCloudAuthUser } from '../auth/useCloudAuthUser';
import {
  isPassE8ProClaim,
  isPassE8ProEntitlement,
  resolveLessonChatAccess,
  type LessonChatAccess,
} from '../../lib/lessonChat';

export interface LessonChatAccessState {
  access: LessonChatAccess;
  /** `true`, dopóki nie wiadomo, czy konto ma aktywny Pass E8 Pro. */
  checking: boolean;
  uid: string | null;
}

interface AccessSnapshot {
  user: User;
  hasProPass: boolean;
}

export function useLessonChatAccess(): LessonChatAccessState {
  const { user, loading } = useCloudAuthUser();
  const [snapshot, setSnapshot] = useState<AccessSnapshot | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const claimsPromise = user
      .getIdTokenResult()
      .then((result) => isPassE8ProClaim(result.claims))
      .catch(() => false);

    const db = getDb();
    const entitlementPromise = db
      ? getDoc(doc(db, 'users', user.uid, 'private', 'entitlements'))
          .then((snap) => (snap.exists() ? isPassE8ProEntitlement(snap.data()) : false))
          .catch(() => false)
      : Promise.resolve(false);

    void Promise.all([claimsPromise, entitlementPromise]).then(
      ([hasClaimPro, hasEntitlementPro]) => {
        if (!cancelled) {
          setSnapshot({
            user,
            hasProPass: hasClaimPro || hasEntitlementPro,
          });
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [user]);

  const resolved = snapshot !== null && snapshot.user === user;
  const hasProPass = resolved && snapshot.hasProPass;

  return {
    access: resolveLessonChatAccess({ hasStudentAccount: Boolean(user), hasProPass }),
    checking: loading || (Boolean(user) && !resolved),
    uid: user?.uid ?? null,
  };
}
