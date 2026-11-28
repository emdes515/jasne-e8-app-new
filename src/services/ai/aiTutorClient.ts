import type { OpenTaskRubric, SubjectId } from '../../types/domain';
import type { AiTutorEvaluationResult } from '../../types/repositories';
import { aiTutorService } from './aiTutorMock';

export interface EvaluateOpenRequest {
  subjectId: SubjectId;
  prompt: string;
  studentAnswer: string;
  expectedResult: string;
  explanationSteps: string[];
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

export async function evaluateOpenTask(
  request: Omit<EvaluateOpenRequest, 'expectedResult' | 'explanationSteps'> & {
    explanationSteps?: string[];
  },
  rubric: OpenTaskRubric,
): Promise<OpenTaskEvaluation> {
  const body: EvaluateOpenRequest = {
    ...request,
    expectedResult: rubric.expectedResult,
    explanationSteps: request.explanationSteps ?? [],
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const response = await fetch('/api/ai/evaluate-open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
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
    // W razie błędu sieci, przekroczenia czasu lub błędnego JSON użyj oceny lokalnej.
  } finally {
    clearTimeout(timeout);
  }

  return aiTutorService.evaluateOpenTaskSync(request.studentAnswer, rubric);
}
