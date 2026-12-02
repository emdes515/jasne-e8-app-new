'use client';

// src/components/lesson/useLessonChatAccess.ts
// Odczytuje z tokenu Firebase Auth wyłącznie atrybut `Pass E8 Pro` ustawiony
// serwerowo. Klient nie może przyznać sobie Pro — brak claimu oznacza
// bezpieczny wariant darmowy (statyczna wskazówka + karta Pass E8 Pro).

import { useEffect, useState } from 'react';
import { useAppState } from '../../context/AppStateContext';
import { useCloudAuthUser } from '../auth/useCloudAuthUser';
import {
  isPassE8ProClaim,
  resolveLessonChatAccess,
  type LessonChatAccess,
} from '../../lib/lessonChat';

export interface LessonChatAccessState {
  access: LessonChatAccess;
  /** `true`, dopóki nie wiadomo, czy konto ma aktywny Pass E8 Pro. */
  checking: boolean;
}

interface ClaimsSnapshot {
  uid: string | null;
  hasProPass: boolean;
}

export function useLessonChatAccess(): LessonChatAccessState {
  const { hasStudentAccount } = useAppState();
  const { user, loading } = useCloudAuthUser();
  const [claims, setClaims] = useState<ClaimsSnapshot>({ uid: null, hasProPass: false });

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    user
      .getIdTokenResult()
      .then((result) => {
        if (!cancelled) {
          setClaims({ uid: user.uid, hasProPass: isPassE8ProClaim(result.claims) });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setClaims({ uid: user.uid, hasProPass: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const claimsResolved = Boolean(user) && claims.uid === user?.uid;
  const hasProPass = claimsResolved ? claims.hasProPass : false;

  return {
    access: resolveLessonChatAccess({ hasStudentAccount, hasProPass }),
    checking: loading || (Boolean(user) && !claimsResolved),
  };
}
