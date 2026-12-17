import { applicationDefault, type Credential } from 'firebase-admin/app';
import {
  createLessonChatHandler,
  getLessonChatSystemInstruction,
  LessonChatError,
  LESSON_CHAT_MAX_OUTPUT_TOKENS,
  type LessonChatModel,
} from '../../../../src/lib/aiLessonChat';
import { getFirebaseAdminApp, getFirebaseAdminFirestore } from '../../../../src/lib/firebaseAdmin';
import {
  chatWithMistral,
  isMistralConfigured,
  MistralApiError,
} from '../../../../src/lib/mistralAi';
import { LESSON_CHAT_FREE_DAILY_AI_CHECKS } from '../../../../src/lib/lessonChat';
import { checkSharedWaitlistRateLimit } from '../../../../src/lib/waitlistRateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const safetySettings = [
  'HARM_CATEGORY_HATE_SPEECH',
  'HARM_CATEGORY_DANGEROUS_CONTENT',
  'HARM_CATEGORY_HARASSMENT',
  'HARM_CATEGORY_SEXUALLY_EXPLICIT',
].map((category) => ({ category, threshold: 'BLOCK_LOW_AND_ABOVE' }));

let cachedDefaultCredential: Credential | null = null;

function resolveVertexCredential(): Credential | null {
  const adminCred = getFirebaseAdminApp()?.options.credential;
  if (adminCred) return adminCred;
  if (!cachedDefaultCredential) {
    try {
      cachedDefaultCredential = applicationDefault();
    } catch {
      return null;
    }
  }
  return cachedDefaultCredential;
}

function getVertexModel(): LessonChatModel | null {
  const project = process.env.LESSON_CHAT_VERTEX_PROJECT?.trim();
  const location = process.env.LESSON_CHAT_VERTEX_LOCATION?.trim();
  const model = process.env.LESSON_CHAT_VERTEX_MODEL?.trim();
  if (
    !project ||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) ||
    (location !== 'eu' && location !== 'europe-central2' && location !== 'europe-west1') ||
    !model ||
    !/^gemini-[a-z0-9.-]+$/.test(model)
  ) {
    return null;
  }

  const credential = resolveVertexCredential();
  if (!credential) return null;

  const host =
    location === 'eu'
      ? 'aiplatform.eu.rep.googleapis.com'
      : `${location}-aiplatform.googleapis.com`;
  const url = `https://${host}/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`;
  return async (input, signal, stage = 'theory') => {
    const token = await credential.getAccessToken().catch(() => {
      throw new LessonChatError('ai_unavailable');
    });
    if (!token.access_token) throw new LessonChatError('ai_unavailable');
    signal.throwIfAborted();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.access_token}`,
        'Content-Type': 'application/json',
      },
      signal,
      redirect: 'error',
      cache: 'no-store',
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: getLessonChatSystemInstruction(stage) }] },
        contents: [{ role: 'user', parts: [{ text: input }] }],
        generationConfig: { maxOutputTokens: LESSON_CHAT_MAX_OUTPUT_TOKENS, temperature: 0.3 },
        safetySettings,
      }),
    });
    if ([401, 403, 404].includes(response.status)) throw new LessonChatError('ai_unavailable');
    if (!response.ok) throw new LessonChatError('ai_failed');
    const { candidates } = (await response.json()) as {
      candidates?: Array<{
        finishReason?: string;
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const candidate = candidates?.[0];
    if (candidate?.finishReason !== 'STOP') throw new LessonChatError('ai_failed');
    return (
      candidate.content?.parts
        ?.filter((part) => !part.thought)
        .map((part) => part.text)
        .join('') ?? ''
    );
  };
}

function getMistralLessonChatModel(): LessonChatModel | null {
  if (!isMistralConfigured()) return null;
  return async (input, signal, stage = 'theory') => {
    try {
      return await chatWithMistral({
        systemPrompt: getLessonChatSystemInstruction(stage),
        messages: [{ role: 'user', content: input }],
        signal,
        maxTokens: LESSON_CHAT_MAX_OUTPUT_TOKENS,
        temperature: 0.3,
      });
    } catch (error) {
      if (
        error instanceof MistralApiError &&
        error.status !== undefined &&
        [401, 403, 404].includes(error.status)
      ) {
        throw new LessonChatError('ai_unavailable');
      }
      throw new LessonChatError('ai_failed');
    }
  };
}

function getLessonChatModel(): LessonChatModel | null {
  return getVertexModel() ?? getMistralLessonChatModel();
}

export const POST = createLessonChatHandler({
  getServices: () => {
    const app = getFirebaseAdminApp();
    if (!app) return null;
    return {
      db: getFirebaseAdminFirestore(app),
      verifyIdToken: async (token, checkRevoked) => {
        const { getAuth } = await import('firebase-admin/auth');
        return getAuth(app).verifyIdToken(token, checkRevoked);
      },
      verifyAppCheck: async (token) => {
        const { getAppCheck } = await import('firebase-admin/app-check');
        return getAppCheck(app).verifyToken(token);
      },
    };
  },
  checkRateLimit: (uid) =>
    checkSharedWaitlistRateLimit('ai:lesson-chat', uid, 12, 10 * 60_000, { failClosed: true }),
  getModel: getLessonChatModel,
  // Darmowe dzienne sprawdzenia AI dla zalogowanych kont bez Pass E8 Pro (spec §5.3).
  freeDailyAiChecks: LESSON_CHAT_FREE_DAILY_AI_CHECKS,
});
