import { getFirebaseAuthClient } from '../../lib/firebaseCore';
import type { OpenTaskKind, OpenTaskRubric, SubjectId, WritingRubric } from '../../types/domain';
import type { AiTutorEvaluationResult } from '../../types/repositories';
import { aiTutorService } from './aiTutorMock';

export const DEFAULT_OPEN_EVAL_TIMEOUT_MS = 9_000;

export interface EvaluateOpenRequest {
  subjectId: SubjectId;
  prompt: string;
  studentAnswer: string;
  expectedResult: string;
  explanationSteps: string[];
  openKind?: OpenTaskKind;
  writingRubric?: WritingRubric;
  /** Skompresowane zdjęcie rozwiązania jako data URL (JPG/PNG/WebP). */
  imageBase64?: string;
}

export interface EvaluateOpenOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

export type EvaluateOpenResponse = Pick<
  AiTutorEvaluationResult,
  'score' | 'feedback' | 'expectedResultFound'
>;

export type OpenTaskEvaluation = AiTutorEvaluationResult | (
  Omit<AiTutorEvaluationResult, 'isSimulatedPhase1' | 'label'> & {
    isSimulatedPhase1: false;
    label: 'Ocena AI Tutora';
  }
);

export function isEvaluateOpenResponse(value: unknown): value is EvaluateOpenResponse {
  if (!value || typeof value !== 'object') return false;
  const result = value as Partial<EvaluateOpenResponse>;
  return (result.score === 0 || result.score === 1 || result.score === 2) &&
    typeof result.feedback === 'string' && result.feedback.trim().length > 0 &&
    typeof result.expectedResultFound === 'boolean';
}

/** Deterministyczny scorer offline, gdy tryb AI jest wstrzymany w Remote Config. */
export function evaluateOpenTaskOffline(
  request: EvaluateOpenRequest,
  rubric: OpenTaskRubric,
): OpenTaskEvaluation {
  const local = aiTutorService.evaluateOpenTaskSync(request.studentAnswer, rubric, {
    subjectId: request.subjectId,
    writingRubric: request.writingRubric,
  });
  return { ...local, label: 'Sprawdzanie offline' };
}

export async function evaluateOpenTaskWithClient(
  request: EvaluateOpenRequest,
  rubric: OpenTaskRubric,
  options?: EvaluateOpenOptions,
): Promise<OpenTaskEvaluation> {
  const evaluateLocally = () =>
    aiTutorService.evaluateOpenTaskSync(request.studentAnswer, rubric, {
      subjectId: request.subjectId,
      writingRubric: request.writingRubric,
    });
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return evaluateLocally();
  }

  const timeoutMs = Math.max(
    1_000,
    Math.min(15_000, options?.timeoutMs ?? DEFAULT_OPEN_EVAL_TIMEOUT_MS)
  );
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = options?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeout);
      return evaluateLocally();
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const user = getFirebaseAuthClient()?.currentUser;
    if (!user || user.isAnonymous) return evaluateLocally();

    const token = await Promise.race([
      user.getIdToken(),
      new Promise<undefined>((resolve) => {
        controller.signal.addEventListener('abort', () => resolve(undefined), { once: true });
      }),
    ]);
    if (!token) return evaluateLocally();

    const response = await fetch('/api/ai/evaluate-open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(request),
      signal: controller.signal,
    });

    if (response.ok) {
      const result: unknown = await response.json();
      if (isEvaluateOpenResponse(result)) {
        return {
          score: result.score,
          feedback: result.feedback,
          expectedResultFound: result.expectedResultFound,
          maxScore: 2,
          matchedKeywords: [],
          isSimulatedPhase1: false,
          label: 'Ocena AI Tutora',
        };
      }
    }
  } catch {
    // Użyj oceny lokalnej, gdy zawiedzie uwierzytelnienie, sieć lub odczyt odpowiedzi.
  } finally {
    clearTimeout(timeout);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

  return evaluateLocally();
}
