'use client';

// src/components/lesson/useLessonChatAccess.ts
// Odczytuje status `Pass E8 Pro` z claimów Firebase Auth oraz z dokumentu
// `users/{uid}/private/entitlements` w Firestore (zgodnie z BFF `/api/ai/lesson-chat`).
// Klient nie może przyznać sobie Pro — bez Pass E8 Pro zalogowane konto dostaje
// dzienny limit darmowych pytań, którego ostateczne pilnowanie należy do serwera.

import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getDb } from '../../lib/firebase';
import { useCloudAuthUser } from '../auth/useCloudAuthUser';
import {
  LESSON_CHAT_FREE_DAILY_AI_CHECKS,
  isPassE8ProClaim,
  isPassE8ProEntitlement,
  readDailyFreeChecksUsed,
  resolveLessonChatAccess,
  type LessonChatAccess,
} from '../../lib/lessonChat';

export interface LessonChatAccessState {
  access: LessonChatAccess;
  /** `true`, dopóki nie wiadomo, czy konto ma aktywny Pass E8 Pro. */
  checking: boolean;
  uid: string | null;
  /** Potwierdzony aktywny Pass E8 Pro (claim lub dokument entitlements). */
  hasProPass: boolean;
  /**
   * Pozostałe dziś darmowe pytania do Lumi; `null` — konto Pro albo stan nieznany
   * (gość, błąd odczytu, konto anonimowe).
   */
  dailyFreeChecksRemaining: number | null;
}

interface AccessSnapshot {
  user: User;
  hasProPass: boolean;
  /** `null` — dokument entitlements nieczytelny albo nie istnieje. */
  dailyFreeChecksUsed: number | null;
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
          .then((snap) => {
            if (!snap.exists()) return { hasProPass: false, dailyFreeChecksUsed: null };
            const data = snap.data();
            return {
              hasProPass: isPassE8ProEntitlement(data),
              dailyFreeChecksUsed: readDailyFreeChecksUsed(data),
            };
          })
          .catch(() => ({ hasProPass: false, dailyFreeChecksUsed: null }))
      : Promise.resolve({ hasProPass: false, dailyFreeChecksUsed: null });

    void Promise.all([claimsPromise, entitlementPromise]).then(
      ([hasClaimPro, entitlement]) => {
        if (!cancelled) {
          setSnapshot({
            user,
            hasProPass: hasClaimPro || entitlement.hasProPass,
            dailyFreeChecksUsed: entitlement.dailyFreeChecksUsed,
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
  // Konto anonimowe nie dostaje darmowych pytań (serwer odrzuca je 403),
  // a zalogowany nie-anonimowy przed odczytem licznika czatuje optymistycznie.
  const dailyFreeChecksUsed = !user || user.isAnonymous
    ? LESSON_CHAT_FREE_DAILY_AI_CHECKS
    : resolved
      ? snapshot.dailyFreeChecksUsed
      : undefined;

  return {
    access: resolveLessonChatAccess({
      hasStudentAccount: Boolean(user),
      hasProPass,
      dailyFreeChecksUsed,
    }),
    checking: loading || (Boolean(user) && !resolved),
    uid: user?.uid ?? null,
    hasProPass,
    dailyFreeChecksRemaining:
      hasProPass || dailyFreeChecksUsed === undefined || dailyFreeChecksUsed === null
        ? null
        : Math.max(0, LESSON_CHAT_FREE_DAILY_AI_CHECKS - dailyFreeChecksUsed),
  };
}
