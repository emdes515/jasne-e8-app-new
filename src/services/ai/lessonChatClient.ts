// src/services/ai/lessonChatClient.ts
// Klient czatu Lumi wysyła tokeny Firebase Auth i App Check.

import { getFirebaseAuthClient } from '../../lib/firebase';
import { getAppCheckToken } from '../../lib/appCheckClient';
import {
  LESSON_CHAT_ENDPOINT,
  classifyLessonChatHttpError,
  isLessonChatResponse,
  type LessonChatRequest,
  type LessonChatResult,
  type LessonChatStage,
} from '../../lib/lessonChat';

export type { LessonChatResult };

const REQUEST_TIMEOUT_MS = 12_000;

function offlineMessage(stage: LessonChatStage): string {
  return stage === 'general'
    ? 'Brak połączenia z internetem. Karty teorii i wzory E8 nadal działają offline.'
    : 'Brak połączenia z internetem. Wskazówki w teorii nadal są dostępne offline.';
}

function genericErrorMessage(): string {
  return 'Lumi nie może teraz odpowiedzieć. Spróbuj ponownie za chwilę.';
}

/**
 * Wysyła pytanie do `/api/ai/lesson-chat`. Bramka Pro i limity są po stronie
 * serwera — klient tylko przekazuje kontekst i pokazuje wynik.
 */
export async function sendLessonChatQuestion(
  request: LessonChatRequest,
  uid: string
): Promise<LessonChatResult> {
  const auth = getFirebaseAuthClient();
  const user = auth?.currentUser;
  if (!user || user.uid !== uid || user.isAnonymous) return { status: 'unauthenticated' };

  let idToken: string;
  try {
    idToken = await user.getIdToken();
  } catch (error) {
    if (
      typeof navigator !== 'undefined' &&
      (navigator.onLine === false ||
        (error as { code?: string })?.code === 'auth/network-request-failed')
    ) {
      return { status: 'unavailable', message: offlineMessage(request.stage) };
    }
    return { status: 'unauthenticated' };
  }

  const appCheckToken = await getAppCheckToken(auth.app);
  if (auth.currentUser !== user) return { status: 'unauthenticated' };
  if (!appCheckToken) {
    return classifyLessonChatHttpError(401, { code: 'invalid_app' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(LESSON_CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
        'X-Firebase-AppCheck': appCheckToken,
      },
      body: JSON.stringify(request),
      signal: controller.signal,
    });

    const body: unknown = await response.json().catch(() => null);
    if (auth.currentUser !== user) return { status: 'unauthenticated' };
    if (response.ok) {
      if (isLessonChatResponse(body)) {
        return { status: 'ok', answer: body.answer.trim() };
      }
      return { status: 'unavailable', message: genericErrorMessage() };
    }

    return classifyLessonChatHttpError(response.status, body);
  } catch {
    return {
      status: 'unavailable',
      message:
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? offlineMessage(request.stage)
          : genericErrorMessage(),
    };
  } finally {
    clearTimeout(timeout);
  }
}
