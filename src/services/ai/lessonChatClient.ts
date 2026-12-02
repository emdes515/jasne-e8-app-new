// src/services/ai/lessonChatClient.ts
// Klient BFF czatu lekcyjnego Lumi. Odświeża token Firebase Auth, dokłada
// opcjonalny token App Check i normalizuje odpowiedzi do wyniku dla UI.

import { getFirebaseAuthClient } from '../../lib/firebase';
import { getAppCheckToken } from '../../lib/appCheckClient';
import {
  LESSON_CHAT_ENDPOINT,
  isLessonChatResponse,
  type LessonChatRequest,
} from '../../lib/lessonChat';

export type LessonChatResult =
  | { status: 'ok'; answer: string }
  | { status: 'upgrade_required' }
  | { status: 'auth_required' }
  | { status: 'unavailable'; message: string };

const REQUEST_TIMEOUT_MS = 12_000;

function offlineMessage(): string {
  return 'Brak połączenia z internetem. Wskazówki w teorii nadal są dostępne offline.';
}

function genericErrorMessage(): string {
  return 'Lumi nie może teraz odpowiedzieć. Spróbuj ponownie za chwilę.';
}

function messageFromBody(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const error = (body as { error?: unknown }).error;
    if (typeof error === 'string' && error.trim()) return error.trim();
  }
  return fallback;
}

/**
 * Wysyła pytanie do `/api/ai/lesson-chat`. Bramka Pro i limity są po stronie
 * serwera — klient tylko przekazuje kontekst i pokazuje wynik.
 */
export async function sendLessonChatQuestion(
  request: LessonChatRequest
): Promise<LessonChatResult> {
  const auth = getFirebaseAuthClient();
  const user = auth?.currentUser;
  if (!user || user.isAnonymous) return { status: 'auth_required' };

  let idToken: string;
  try {
    idToken = await user.getIdToken();
  } catch (error) {
    if (
      typeof navigator !== 'undefined' &&
      (navigator.onLine === false ||
        (error as { code?: string })?.code === 'auth/network-request-failed')
    ) {
      return { status: 'unavailable', message: offlineMessage() };
    }
    return { status: 'auth_required' };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${idToken}`,
    'Content-Type': 'application/json',
  };

  const appCheckToken = await getAppCheckToken(auth.app);
  if (appCheckToken) headers['X-Firebase-AppCheck'] = appCheckToken;

  if (auth.currentUser !== user) return { status: 'auth_required' };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(LESSON_CHAT_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
      signal: controller.signal,
    });

    if (response.ok) {
      const body: unknown = await response.json().catch(() => null);
      if (isLessonChatResponse(body)) {
        return { status: 'ok', answer: body.answer.trim() };
      }
      return { status: 'unavailable', message: genericErrorMessage() };
    }

    const body: unknown = await response.json().catch(() => null);

    if (response.status === 401) return { status: 'auth_required' };
    if (response.status === 403) return { status: 'upgrade_required' };
    if (response.status === 402) {
      return {
        status: 'unavailable',
        message: messageFromBody(
          body,
          'Pula pytań do Lumi na ten miesiąc została wyczerpana.'
        ),
      };
    }
    if (response.status === 429) {
      return {
        status: 'unavailable',
        message: messageFromBody(
          body,
          'Lumi potrzebuje krótkiej przerwy. Spróbuj ponownie za kilka minut.'
        ),
      };
    }

    return { status: 'unavailable', message: messageFromBody(body, genericErrorMessage()) };
  } catch {
    return {
      status: 'unavailable',
      message:
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? offlineMessage()
          : genericErrorMessage(),
    };
  } finally {
    clearTimeout(timeout);
  }
}
