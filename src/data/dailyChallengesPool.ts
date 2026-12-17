// src/data/dailyChallengesPool.ts

import type {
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
    title: 'Codzienny Sprint: 5 poprawnych z rzędu',
    description: 'Osiągnij serię 5 poprawnych odpowiedzi bez błędu (Combo x2.0).',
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
    title: 'Ukończ Mini-Arkusz E8',
    description: 'Sprawdź się w 5-zadaniowym arkuszu bez utraty serc.',
    target: 1,
    rewardCoins: 20,
  },
  {
    id: 'ch_exam_80',
    kind: 'exam_80_percent',
    title: 'Osiągnij ≥ 80% w Mini-Arkuszu',
    description: 'Zdobądź co najmniej 80% punktów w arkuszu testowym.',
    target: 1,
    rewardCoins: 25,
  },
  {
    id: 'ch_practice_3',
    kind: 'practice_3_tasks',
    title: 'Sesja powtórkowa: ≥ 3 zadania',
    description: 'Rozwiąż co najmniej 3 zadania w Zapisanych lub Banku Błędów.',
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
    title: 'Zagraj rundę w Lumi Surferze',
    description: 'Przebiegnij rundę w Surferze dla aktualnego przedmiotu.',
    target: 1,
    rewardCoins: 15,
  },
];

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
