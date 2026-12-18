// src/data/dailyChallengesPool.ts

import { playerDayToIndex } from '../lib/playerDay';
import type {
  ExamAttemptRecord,
  DailyChallengeDefinition,
  DailyChallengeProgress,
  SubjectId,
} from '../types/domain';

export const DAILY_CHALLENGES_POOL: DailyChallengeDefinition[] = [
  {
    id: 'ch_complete_lesson',
    kind: 'complete_lesson',
    title: 'Ukończ 1 lekcję Bento',
    description: 'Przejdź przez teorię i rozwiąż 5 zadań w lekcji.',
    target: 1,
    rewardCoins: 15,
  },
  {
    id: 'ch_sprint_5',
    kind: 'sprint_5_in_row',
    title: 'Traf 5 razy z rzędu',
    description: 'Przeczytaj każde polecenie do końca i utrzymaj serię w lekcji.',
    target: 5,
    rewardCoins: 20,
  },
  {
    id: 'ch_save_task',
    kind: 'save_task',
    title: 'Zapisz 1 zadanie do powtórki',
    description: 'Użyj ikony zakładki przy trudniejszym zadaniu.',
    target: 1,
    rewardCoins: 10,
  },
  {
    id: 'ch_open_task_ai',
    kind: 'open_task_ai',
    title: 'Rozwiąż 1 zadanie otwarte z AI Tutorem',
    description: 'Napisz obliczenia i odbierz ocenę CKE (co najmniej 1/2 pkt).',
    target: 1,
    rewardCoins: 20,
  },
  {
    id: 'ch_complete_exam',
    kind: 'complete_mini_exam',
    title: 'Ukończ trening E8',
    description: 'Wybierz zadanie lub arkusz w zakładce Egzamin i sprawdź wynik.',
    target: 1,
    rewardCoins: 20,
  },
  {
    id: 'ch_exam_80',
    kind: 'exam_80_percent',
    title: 'Zdobądź co najmniej 80% w treningu E8',
    description: 'Zdobądź co najmniej 80% punktów w arkuszu testowym.',
    target: 1,
    rewardCoins: 25,
  },
  {
    id: 'ch_practice_3',
    kind: 'practice_3_tasks',
    title: 'Powtórz 3 zadania w jednej sesji',
    description: 'Wróć do Banku Błędów lub Zapisanych. Sprawdź, gdzie wcześniej pojawił się błąd.',
    target: 3,
    rewardCoins: 15,
  },
  {
    id: 'ch_complete_game_round',
    kind: 'complete_game_round',
    title: 'Ukończ rundę w grze',
    description: 'Zagraj w dowolną grę w sekcji Gry i dograj rundę do końca.',
    target: 1,
    rewardCoins: 10,
  },
  {
    id: 'ch_surfer_round',
    kind: 'complete_game_round',
    title: 'Ukończ rundę gry',
    description: 'Wypróbuj bramki w Lumi Surferze albo wybierz inną grę.',
    target: 1,
    rewardCoins: 15,
  },
  {
    id: 'ch_lesson_pair',
    kind: 'complete_lesson',
    title: 'Ukończ dwie lekcje',
    description: 'Zacznij od powtórki, a potem sprawdź nowy temat.',
    target: 2,
    rewardCoins: 25,
  },
  {
    id: 'ch_streak_three',
    kind: 'sprint_5_in_row',
    title: 'Odpowiedz dobrze 3 razy z rzędu',
    description: 'Zacznij od znanego działu i sprawdź odpowiedzi przed wysłaniem.',
    target: 3,
    rewardCoins: 10,
  },
  {
    id: 'ch_memory_pair',
    kind: 'complete_game_round',
    title: 'Zagraj dwie rundy',
    description: 'Spróbuj Memory i zapamiętaj trudną parę. Liczy się każda gra.',
    target: 2,
    rewardCoins: 15,
  },
  {
    id: 'ch_blitz_three',
    kind: 'complete_game_round',
    title: 'Dokończ trzy rundy',
    description: 'Błyskawica to okazja do treningu refleksu. Możesz też wybrać inną grę.',
    target: 3,
    rewardCoins: 20,
  },
  {
    id: 'ch_exam_retry',
    kind: 'complete_mini_exam',
    title: 'Ukończ dwa treningi E8',
    description: 'Po pierwszym podejściu sprawdź rozwiązanie. Potem spróbuj jeszcze raz.',
    target: 2,
    rewardCoins: 25,
  },
  {
    id: 'ch_vault_retry',
    kind: 'practice_3_tasks',
    title: 'Wróć do trudnego zadania',
    description: 'Rozwiąż jedno zadanie z Banku Błędów lub Zapisanych. Porównaj oba podejścia.',
    target: 1,
    rewardCoins: 10,
  },
  {
    id: 'ch_vault_pair',
    kind: 'practice_3_tasks',
    title: 'Powtórz dwa zadania w jednej sesji',
    description: 'W Banku Błędów lub Zapisanych znajdź krok, który warto poprawić.',
    target: 2,
    rewardCoins: 15,
  },
];

/** Cele od poniedziałku do niedzieli korzystają z historii podejść wszystkich przedmiotów. */
export function getWeeklyExamGoals(
  playerDay: string,
  history: readonly Pick<ExamAttemptRecord, 'playerDay' | 'scorePercent'>[]
) {
  const today = playerDayToIndex(playerDay);
  // Indeks 0 w kalendarzu gracza przypada na czwartek.
  const monday = today - ((today + 3) % 7);
  const attempts = history.filter(attempt => {
    const day = playerDayToIndex(attempt.playerDay);
    return day >= monday && day <= today;
  });
  const days = new Set(attempts.map(attempt => attempt.playerDay)).size;
  const highScores = attempts.filter(attempt => attempt.scorePercent >= 80).length;
  return [
    { title: 'Ćwicz w 3 różne dni', current: Math.min(days, 3), target: 3 },
    { title: 'Zdobądź co najmniej 80% dwa razy', current: Math.min(highScores, 2), target: 2 },
  ];
}

const SURFER_CHALLENGE_BY_SUBJECT: Record<
  SubjectId,
  { title: string; description: string }
> = {
  math: {
    title: 'Zagraj rundę w Surferze (Matma)',
    description: 'Przebiegnij rundę w Lumi Surferze i zalicz matematyczne bramki E8.',
  },
  polish: {
    title: 'Zagraj rundę w Surferze (Polski)',
    description: 'Przebiegnij rundę po lekturach, ortografii i częściach mowy w Surferze.',
  },
  english: {
    title: 'Zagraj rundę w Surferze (Angielski)',
    description: 'Przebiegnij rundę ze słownictwem i gramatyką w angielskim Surferze.',
  },
};

/**
 * Zwraca treść wyzwania dopasowaną do aktywnego przedmiotu (dla Surfera).
 */
export function getSubjectAwareChallengeCopy(
  challenge: Pick<DailyChallengeProgress, 'challengeId' | 'title' | 'description'>,
  activeSubject: SubjectId
): { title: string; description: string } {
  if (challenge.challengeId === 'ch_surfer_round') {
    return SURFER_CHALLENGE_BY_SUBJECT[activeSubject];
  }
  return {
    title: challenge.title,
    description: challenge.description,
  };
}
