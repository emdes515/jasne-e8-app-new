import { randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { chargeAiCredit, LessonChatError, refundAiCredit, type Charge } from './aiLessonChat';
import { LESSON_CHAT_FREE_DAILY_AI_CHECKS } from './lessonChat';

export interface OpenEvalGateInput {
  estimatedTokens: number;
  /** Domyślnie wspólny dzienny limit darmowych sprawdzeń AI (`LESSON_CHAT_FREE_DAILY_AI_CHECKS`). */
  freeDailyAiChecks?: number;
  /** Do testów; w produkcji klucz generuje serwer, bo klient nie przesyła idempotencji. */
  idempotencyKey?: string;
}

export type OpenEvalGate =
  | { allowed: true; refund: () => Promise<void> }
  | { allowed: false; status: 402 | 403 | 503; body: { error: string; code: string; fallback: true } };

const denials = {
  pro_required: [403, 'Ocena AI zadań otwartych wymaga Pass E8 Pro albo darmowego sprawdzenia z dzisiejszej puli.'],
  quota_exhausted: [402, 'Pula sprawdzeń AI została wyczerpana.'],
  ai_unavailable: [503, 'Usługa oceny AI jest chwilowo niedostępna.'],
} as const;

/**
 * Bramka monetyzacji dla `/api/ai/evaluate-open`: obciąża tę samą pulę co czat Lumi
 * (`dailyFreeUsed` -> `monthlyPlanRemaining` -> `purchasedPackCredits`). Każda odmowa
 * niesie `fallback: true`, więc klient ocenia odpowiedź lokalnie zamiast pokazywać błąd.
 */
export async function chargeOpenEvaluation(
  db: Firestore,
  uid: string,
  { estimatedTokens, freeDailyAiChecks = LESSON_CHAT_FREE_DAILY_AI_CHECKS, idempotencyKey }: OpenEvalGateInput
): Promise<OpenEvalGate> {
  const key = idempotencyKey ?? randomUUID();
  let charge: Charge;
  try {
    charge = await chargeAiCredit(db, uid, key, 'evaluate_open', estimatedTokens, freeDailyAiChecks);
  } catch (error) {
    const code = error instanceof LessonChatError ? error.code : 'ai_unavailable';
    const [status, message] = code in denials ? denials[code as keyof typeof denials] : denials.ai_unavailable;
    return { allowed: false, status, body: { error: message, code, fallback: true } };
  }

  const refund = async () => {
    const run = () => refundAiCredit(db, uid, key, 'evaluate_open', charge);
    try {
      await run().catch(run);
    } catch {
      console.error('[evaluate-open] Nie udało się potwierdzić zwrotu kredytu.');
    }
  };
  return { allowed: true, refund };
}
