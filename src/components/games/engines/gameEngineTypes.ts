/** Zdarzenia, które silnik raportuje do hosta podczas rundy. */
export interface GameEngineRoundController {
  /** Poprawny ruch (dopasowana para / poprawna decyzja). */
  onMoveCorrect(): void;
  /** Błąd — resetuje combo, nie zabiera serc. `whyNote` to 1-zdaniowe wyjaśnienie. */
  onMoveWrong(whyNote?: string): void;
  /** Aktualizacja paska postępu (ukończone / docelowe ruchy). */
  onProgress(completed: number, total: number): void;
  /** Koniec rundy — host przechodzi do podsumowania i liczy wynik. */
  onFinish(): void;
}
