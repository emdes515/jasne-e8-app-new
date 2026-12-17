// src/data/lessonMiniGames.ts
// Lokalne presety krótkich rozgrzewek wplecionych w lekcję Bento (PR-06A).
// Celowo nie zależą od katalogu `src/data/games/*` — to mikro-gry 30–45 s
// dopasowane do rozdziału bieżącej lekcji, a nie pełne gry z Games Hub.

import type { LessonDefinition } from '../types/domain';
import type { GameTileContent, PairConnectConfig } from '../types/games';

export type LessonMiniGameTrigger = 'after_formulas' | 'after_trap' | 'after_task_2';

export interface LessonMiniGame {
  /** Stabilny identyfikator presetu, np. `lesson_mini_math_ch01`. */
  id: string;
  /** Dział E8, do którego przypisana jest rozgrzewka. */
  chapterId: string;
  title: string;
  intro: string;
  /** Sugerowany czas rundy — comunikowany przed startem, bez presji zegara. */
  durationSec: number;
  trigger: LessonMiniGameTrigger;
  engineType: 'pair_connect';
  config: PairConnectConfig;
}

function math(value: string): GameTileContent {
  return { kind: 'math', value };
}

function text(value: string): GameTileContent {
  return { kind: 'text', value };
}

function pairGame(params: {
  id: string;
  chapterId: string;
  title: string;
  intro: string;
  pairs: PairConnectConfig['pairs'];
  durationSec?: number;
  trigger?: LessonMiniGameTrigger;
}): LessonMiniGame {
  return {
    id: params.id,
    chapterId: params.chapterId,
    title: params.title,
    intro: params.intro,
    durationSec: params.durationSec ?? 40,
    trigger: params.trigger ?? 'after_trap',
    engineType: 'pair_connect',
    config: {
      pairs: params.pairs,
      checkMode: 'instant',
    },
  };
}

export const LESSON_MINI_GAMES: Record<string, LessonMiniGame> = {
  math_ch01: pairGame({
    id: 'lesson_mini_math_ch01',
    chapterId: 'math_ch01',
    title: 'Ułamki i procenty',
    intro: 'Połącz zapis z jego wartością. Cztery pary, około 40 sekund.',
    pairs: [
      {
        id: 'ch01_p1',
        left: math('$\\frac{1}{2}$'),
        right: math('$50\\%$'),
        explanation: 'Połowa całości to 50%.',
      },
      {
        id: 'ch01_p2',
        left: math('$\\frac{3}{4}$'),
        right: math('$75\\%$'),
        explanation: 'Trzy czwarte to 75%, bo 100% dzielone na 4 części daje 25%.',
      },
      {
        id: 'ch01_p3',
        left: math('$\\frac{1}{5}$'),
        right: math('$20\\%$'),
        explanation: 'Jedna piąta to 20%, bo 100% : 5 = 20%.',
      },
      {
        id: 'ch01_p4',
        left: math('$0{,}6$'),
        right: math('$\\frac{3}{5}$'),
        explanation: '0,6 to sześć dziesiątych, czyli po skróceniu trzy piąte.',
      },
    ],
  }),
  math_ch02: pairGame({
    id: 'lesson_mini_math_ch02',
    chapterId: 'math_ch02',
    title: 'Potęgi i pierwiastki',
    intro: 'Dopasuj działanie do wyniku. Pilnuj znaku przy potędze ujemnej.',
    pairs: [
      {
        id: 'ch02_p1',
        left: math('$\\sqrt{49}$'),
        right: math('$7$'),
        explanation: '7 · 7 = 49, więc pierwiastek z 49 to 7.',
      },
      {
        id: 'ch02_p2',
        left: math('$2^5$'),
        right: math('$32$'),
        explanation: '2 · 2 · 2 · 2 · 2 = 32.',
      },
      {
        id: 'ch02_p3',
        left: math('$\\sqrt{16\\cdot 9}$'),
        right: math('$12$'),
        explanation: 'Pierwiastek z iloczynu to 4 · 3 = 12.',
      },
      {
        id: 'ch02_p4',
        left: math('$(-3)^2$'),
        right: math('$9$'),
        explanation: 'Minus w nawiasie znika przy parzystym wykładniku: (-3)² = 9.',
      },
    ],
  }),
  math_ch03: pairGame({
    id: 'lesson_mini_math_ch03',
    chapterId: 'math_ch03',
    title: 'Równania i proporcje',
    intro: 'Połącz równanie z rozwiązaniem. Sprawdź wynik, podstawiając go w myślach.',
    pairs: [
      {
        id: 'ch03_p1',
        left: math('$2x+3=11$'),
        right: math('$x=4$'),
        explanation: 'Odejmij 3 od obu stron, potem podziel przez 2.',
      },
      {
        id: 'ch03_p2',
        left: math('$\\frac{x}{3}=5$'),
        right: math('$x=15$'),
        explanation: 'Pomnóż obie strony przez 3.',
      },
      {
        id: 'ch03_p3',
        left: math('$3(x-2)=9$'),
        right: math('$x=5$'),
        explanation: 'Podziel przez 3, dodaj 2: x - 2 = 3, więc x = 5.',
      },
      {
        id: 'ch03_p4',
        left: math('$\\frac{2}{5}=\\frac{x}{20}$'),
        right: math('$x=8$'),
        explanation: 'Mnożysz na krzyż: 2 · 20 = 5x, czyli 40 = 5x.',
      },
    ],
  }),
  math_ch04: pairGame({
    id: 'lesson_mini_math_ch04',
    chapterId: 'math_ch04',
    title: 'Kąty i twierdzenie Pitagorasa',
    intro: 'Dopasuj pojęcie lub obliczenie do wyniku. To najczęstsze punkty za geometrię.',
    pairs: [
      {
        id: 'ch04_p1',
        left: math('$a^2+b^2$'),
        right: math('$c^2$'),
        explanation: 'W trójkącie prostokątnym suma kwadratów przyprostokątnych równa się kwadratowi przeciwprostokątnej.',
      },
      {
        id: 'ch04_p2',
        left: math('$\\sqrt{6^2+8^2}$'),
        right: math('$10$'),
        explanation: '36 + 64 = 100, a pierwiastek ze 100 to 10.',
      },
      {
        id: 'ch04_p3',
        left: text('Suma kątów trójkąta'),
        right: math('$180^\\circ$'),
        explanation: 'W każdym trójkącie suma kątów wewnętrznych wynosi 180°.',
      },
      {
        id: 'ch04_p4',
        left: text('Kąt prosty'),
        right: math('$90^\\circ$'),
        explanation: 'Kąt prosty ma 90° — dlatego trójkąt z tym kątem nazywamy prostokątnym.',
      },
    ],
  }),
  math_ch05: pairGame({
    id: 'lesson_mini_math_ch05',
    chapterId: 'math_ch05',
    title: 'Pola czworokątów',
    intro: 'Połącz wielkość z jej wzorem. Uważaj na romb i trapez.',
    pairs: [
      // Nie „pole kwadratu”: kwadrat jest też prostokątem i rombem, więc a · b i e · f / 2 też by pasowały.
      {
        id: 'ch05_p1',
        left: text('Obwód kwadratu'),
        right: math('$4a$'),
        explanation: 'Kwadrat ma cztery boki tej samej długości, więc obwód to 4 · a.',
      },
      {
        id: 'ch05_p2',
        left: text('Pole rombu'),
        right: math('$\\frac{e\\cdot f}{2}$'),
        explanation: 'Pole rombu to połowa iloczynu jego przekątnych.',
      },
      {
        id: 'ch05_p3',
        left: text('Pole trapezu'),
        right: math('$\\frac{(a+b)\\cdot h}{2}$'),
        explanation: 'Dodajesz obie podstawy, mnożysz przez wysokość i dzielisz przez 2.',
      },
      {
        id: 'ch05_p4',
        left: text('Pole prostokąta'),
        right: math('$a\\cdot b$'),
        explanation: 'Pole prostokąta to iloczyn długości dwóch sąsiednich boków.',
      },
    ],
  }),
  math_ch06: pairGame({
    id: 'lesson_mini_math_ch06',
    chapterId: 'math_ch06',
    title: 'Bryły i objętość',
    intro: 'Dopasuj wielkość do wzoru lub wyniku. Pamiętaj o jednej trzeciej przy ostrosłupie.',
    pairs: [
      {
        id: 'ch06_p1',
        left: text('Objętość graniastosłupa'),
        right: math('$P_p\\cdot H$'),
        explanation: 'Pole podstawy mnożysz przez wysokość bryły.',
      },
      {
        id: 'ch06_p2',
        left: text('Objętość ostrosłupa'),
        right: math('$\\frac{1}{3}P_p\\cdot H$'),
        explanation: 'Ostrosłup ma jedną trzecią objętości graniastosłupa o tej samej podstawie i wysokości.',
      },
      // Nie „objętość sześcianu”: sześcian to graniastosłup, więc P_p · H też by pasowało.
      {
        id: 'ch06_p3',
        left: text('Liczba krawędzi sześcianu'),
        right: math('$12$'),
        explanation: '4 krawędzie w dolnej podstawie, 4 w górnej i 4 boczne.',
      },
      {
        id: 'ch06_p4',
        left: text('Pole powierzchni sześcianu'),
        right: math('$6a^2$'),
        explanation: 'Sześcian ma sześć identycznych kwadratowych ścian.',
      },
    ],
  }),
  math_ch07: pairGame({
    id: 'lesson_mini_math_ch07',
    chapterId: 'math_ch07',
    title: 'Statystyka i prawdopodobieństwo',
    intro: 'Połącz pojęcie z opisem. To szybkie punkty w zadaniach z danymi.',
    pairs: [
      {
        id: 'ch07_p1',
        left: text('Średnia arytmetyczna'),
        right: text('suma wartości podzielona przez ich liczbę'),
        explanation: 'Dodajesz wszystkie wartości i dzielisz przez liczbę obserwacji.',
      },
      {
        id: 'ch07_p2',
        left: text('Mediana'),
        right: text('wartość środkowa lub średnia dwóch środkowych'),
        explanation: 'Uporządkuj dane rosnąco. Przy nieparzystej liczbie wartości wybierz środkową, a przy parzystej oblicz średnią arytmetyczną dwóch środkowych wartości.',
      },
      {
        id: 'ch07_p3',
        left: math('$P(A)=\\frac{\\text{sprzyjające}}{\\text{wszystkie}}$'),
        right: text('prawdopodobieństwo zdarzenia'),
        explanation: 'Licznik to wyniki sprzyjające, mianownik — wszystkie równie możliwe wyniki.',
      },
      {
        id: 'ch07_p4',
        left: text('Rozstęp'),
        right: text('największa wartość minus najmniejsza'),
        explanation: 'Rozstęp pokazuje, jak szeroko rozłożone są dane.',
      },
    ],
  }),
  math_generic: pairGame({
    id: 'lesson_mini_math_generic',
    chapterId: 'math_generic',
    title: 'Szybka rozgrzewka E8',
    intro: 'Krótka powtórka najczęstszych zamian i wzorów. Cztery pary, bez presji czasu.',
    pairs: [
      {
        id: 'gen_p1',
        left: math('$50\\%$'),
        right: math('$\\frac{1}{2}$'),
        explanation: '50% to dokładnie połowa, czyli jedna druga.',
      },
      {
        id: 'gen_p2',
        left: math('$\\sqrt{81}$'),
        right: math('$9$'),
        explanation: '9 · 9 = 81.',
      },
      {
        id: 'gen_p3',
        left: text('Pole kwadratu'),
        right: math('$a^2$'),
        explanation: 'Pole kwadratu to bok podniesiony do kwadratu.',
      },
      {
        id: 'gen_p4',
        left: math('$\\frac{3}{4}$'),
        right: math('$75\\%$'),
        explanation: 'Trzy czwarte całości to 75%.',
      },
    ],
  }),
};

export function deriveLessonChapterId(
  lesson: Pick<LessonDefinition, 'subjectId' | 'chapterNumber'>
): string | null {
  if (lesson.subjectId !== 'math') return null;
  if (
    Number.isInteger(lesson.chapterNumber) &&
    lesson.chapterNumber >= 1 &&
    lesson.chapterNumber <= 7
  ) {
    return `math_ch${String(lesson.chapterNumber).padStart(2, '0')}`;
  }
  return 'math_generic';
}

/**
 * Dobiera mikro-grę do działu lekcji. Zwraca `null` dla przedmiotów
 * humanistycznych — rozgrzewki są na razie wyłącznie matematyczne.
 */
export function selectLessonMiniGame(
  lesson: Pick<LessonDefinition, 'subjectId' | 'chapterNumber'>
): LessonMiniGame | null {
  const chapterId = deriveLessonChapterId(lesson);
  if (!chapterId) return null;
  return LESSON_MINI_GAMES[chapterId] ?? LESSON_MINI_GAMES.math_generic ?? null;
}
