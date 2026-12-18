export type GameMoveFeedbackKind = 'correct' | 'combo' | 'wrong';

export interface GameMoveFeedbackOptions {
  /** Pomija automatyczny impuls dotykowy dla wywołania pomocniczego (np. w pętli batch). */
  skipHaptic?: boolean;
}

/** Zdarzenia, które silnik raportuje do hosta podczas rundy. */
export interface GameEngineRoundController {
  /** Poprawny ruch (dopasowana para / poprawna decyzja). */
  onMoveCorrect(options?: GameMoveFeedbackOptions): void;
  /** Błąd — resetuje combo, nie zabiera serc. `whyNote` to 1-zdaniowe wyjaśnienie. */
  onMoveWrong(whyNote?: string, options?: GameMoveFeedbackOptions): void;
  /** Jawny impuls dotykowy dla pojedynczego ruchu lub sprawdzenia. */
  onFeedback?(kind: GameMoveFeedbackKind): void;
  /** Aktualizacja paska postępu (ukończone / docelowe ruchy). */
  onProgress(completed: number, total: number): void;
  /** Koniec rundy — host przechodzi do podsumowania i liczy wynik. */
  onFinish(): void;
}
