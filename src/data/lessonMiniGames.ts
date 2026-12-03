// src/data/lessonMiniGames.ts
// Lokalne presety krÃ³tkich rozgrzewek wplecionych w lekcjÄ™ Bento (PR-06A).
// Celowo nie zaleÅ¼Ä… od katalogu `src/data/games/*` â€” to mikro-gry 30â€“45 s
// dopasowane do rozdziaÅ‚u bieÅ¼Ä…cej lekcji, a nie peÅ‚ne gry z Games Hub.

import type { LessonDefinition } from '../types/domain';
import type { GameTileContent, PairConnectConfig } from '../types/games';

export type LessonMiniGameTrigger = 'after_formulas' | 'after_trap' | 'after_task_2';

export interface LessonMiniGame {
  /** Stabilny identyfikator presetu, np. `lesson_mini_math_ch01`. */
  id: string;
  /** DziaÅ‚ E8, do ktÃ³rego przypisana jest rozgrzewka. */
  chapterId: string;
  title: string;
  intro: string;
  /** Sugerowany czas rundy â€” comunikowany przed startem, bez presji zegara. */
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
    title: 'UÅ‚amki i procenty',
    intro: 'PoÅ‚Ä…cz zapis z jego wartoÅ›ciÄ…. Cztery pary, okoÅ‚o 40 sekund.',
    pairs: [
      {
        id: 'ch01_p1',
        left: math('$\\frac{1}{2}$'),
        right: math('$50\\%$'),
        explanation: 'PoÅ‚owa caÅ‚oÅ›ci to 50%.',
      },
      {
        id: 'ch01_p2',
        left: math('$\\frac{3}{4}$'),
        right: math('$75\\%$'),
        explanation: 'Trzy czwarte to 75%, bo 100% dzielone na 4 czÄ™Å›ci daje 25%.',
      },
      {
        id: 'ch01_p3',
        left: math('$\\frac{1}{5}$'),
        right: math('$20\\%$'),
        explanation: 'Jedna piÄ…ta to 20%, bo 100% : 5 = 20%.',
      },
      {
        id: 'ch01_p4',
        left: math('$0{,}6$'),
        right: math('$\\frac{3}{5}$'),
        explanation: '0,6 to szeÅ›Ä‡ dziesiÄ…tych, czyli po skrÃ³ceniu trzy piÄ…te.',
      },
    ],
  }),
  math_ch02: pairGame({
    id: 'lesson_mini_math_ch02',
    chapterId: 'math_ch02',
    title: 'PotÄ™gi i pierwiastki',
    intro: 'Dopasuj dziaÅ‚anie do wyniku. Pilnuj znaku przy potÄ™dze ujemnej.',
    pairs: [
      {
        id: 'ch02_p1',
        left: math('$\\sqrt{49}$'),
        right: math('$7$'),
        explanation: '7 Â· 7 = 49, wiÄ™c pierwiastek z 49 to 7.',
      },
      {
        id: 'ch02_p2',
        left: math('$2^5$'),
        right: math('$32$'),
        explanation: '2 Â· 2 Â· 2 Â· 2 Â· 2 = 32.',
      },
      {
        id: 'ch02_p3',
        left: math('$\\sqrt{16\\cdot 9}$'),
        right: math('$12$'),
        explanation: 'Pierwiastek z iloczynu to 4 Â· 3 = 12.',
      },
      {
        id: 'ch02_p4',
        left: math('$(-3)^2$'),
        right: math('$9$'),
        explanation: 'Minus w nawiasie znika przy parzystym wykÅ‚adniku: (-3)Â² = 9.',
      },
    ],
  }),
  math_ch03: pairGame({
    id: 'lesson_mini_math_ch03',
    chapterId: 'math_ch03',
    title: 'RÃ³wnania i proporcje',
    intro: 'PoÅ‚Ä…cz rÃ³wnanie z rozwiÄ…zaniem. SprawdÅº wynik, podstawiajÄ…c go w myÅ›lach.',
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
        explanation: 'PomnÃ³Å¼ obie strony przez 3.',
      },
      {
        id: 'ch03_p3',
        left: math('$3(x-2)=9$'),
        right: math('$x=5$'),
        explanation: 'Podziel przez 3, dodaj 2: x - 2 = 3, wiÄ™c x = 5.',
      },
      {
        id: 'ch03_p4',
        left: math('$\\frac{2}{5}=\\frac{x}{20}$'),
        right: math('$x=8$'),
        explanation: 'MnoÅ¼ysz na krzyÅ¼: 2 Â· 20 = 5x, czyli 40 = 5x.',
      },
    ],
  }),
  math_ch04: pairGame({
    id: 'lesson_mini_math_ch04',
    chapterId: 'math_ch04',
    title: 'KÄ…ty i twierdzenie Pitagorasa',
    intro: 'Dopasuj pojÄ™cie lub obliczenie do wyniku. To najczÄ™stsze punkty za geometriÄ™.',
    pairs: [
      {
        id: 'ch04_p1',
        left: math('$a^2+b^2$'),
        right: math('$c^2$'),
        explanation: 'W trÃ³jkÄ…cie prostokÄ…tnym suma kwadratÃ³w przyprostokÄ…tnych rÃ³wna siÄ™ kwadratowi przeciwprostokÄ…tnej.',
      },
      {
        id: 'ch04_p2',
        left: math('$\\sqrt{6^2+8^2}$'),
        right: math('$10$'),
        explanation: '36 + 64 = 100, a pierwiastek ze 100 to 10.',
      },
      {
        id: 'ch04_p3',
        left: text('Suma kÄ…tÃ³w trÃ³jkÄ…ta'),
        right: math('$180^\\circ$'),
        explanation: 'W kaÅ¼dym trÃ³jkÄ…cie suma kÄ…tÃ³w wewnÄ™trznych wynosi 180Â°.',
      },
      {
        id: 'ch04_p4',
        left: text('KÄ…t prosty'),
        right: math('$90^\\circ$'),
        explanation: 'KÄ…t prosty ma 90Â° â€” dlatego trÃ³jkÄ…t z tym kÄ…tem nazywamy prostokÄ…tnym.',
      },
    ],
  }),
  math_ch05: pairGame({
    id: 'lesson_mini_math_ch05',
    chapterId: 'math_ch05',
    title: 'Pola czworokÄ…tÃ³w',
    intro: 'PoÅ‚Ä…cz figurÄ™ z wzorem na pole. UwaÅ¼aj na romb i trapez.',
    pairs: [
      {
        id: 'ch05_p1',
        left: text('Pole kwadratu'),
        right: math('$a^2$'),
        explanation: 'Kwadrat ma dwa boki tej samej dÅ‚ugoÅ›ci, wiÄ™c pole to a Â· a.',
      },
      {
        id: 'ch05_p2',
        left: text('Pole rombu'),
        right: math('$\\frac{e\\cdot f}{2}$'),
        explanation: 'Pole rombu to poÅ‚owa iloczynu jego przekÄ…tnych.',
      },
      {
        id: 'ch05_p3',
        left: text('Pole trapezu'),
        right: math('$\\frac{(a+b)\\cdot h}{2}$'),
        explanation: 'Dodajesz obie podstawy, mnoÅ¼ysz przez wysokoÅ›Ä‡ i dzielisz przez 2.',
      },
      {
        id: 'ch05_p4',
        left: text('Pole prostokÄ…ta'),
        right: math('$a\\cdot b$'),
        explanation: 'Pole prostokÄ…ta to iloczyn dÅ‚ugoÅ›ci dwÃ³ch sÄ…siednich bokÃ³w.',
      },
    ],
  }),
  math_ch06: pairGame({
    id: 'lesson_mini_math_ch06',
    chapterId: 'math_ch06',
    title: 'BryÅ‚y i objÄ™toÅ›Ä‡',
    intro: 'Dopasuj bryÅ‚Ä™ lub wielkoÅ›Ä‡ do wzoru. PamiÄ™taj o jednej trzeciej przy ostrosÅ‚upie.',
    pairs: [
      {
        id: 'ch06_p1',
        left: text('ObjÄ™toÅ›Ä‡ graniastosÅ‚upa'),
        right: math('$P_p\\cdot H$'),
        explanation: 'Pole podstawy mnoÅ¼ysz przez wysokoÅ›Ä‡ bryÅ‚y.',
      },
      {
        id: 'ch06_p2',
        left: text('ObjÄ™toÅ›Ä‡ ostrosÅ‚upa'),
        right: math('$\\frac{1}{3}P_p\\cdot H$'),
        explanation: 'OstrosÅ‚up ma jednÄ… trzeciÄ… objÄ™toÅ›ci graniastosÅ‚upa o tej samej podstawie i wysokoÅ›ci.',
      },
      {
        id: 'ch06_p3',
        left: text('ObjÄ™toÅ›Ä‡ szeÅ›cianu'),
        right: math('$a^3$'),
        explanation: 'SzeÅ›cian ma trzy rÃ³wne wymiary, wiÄ™c V = a Â· a Â· a.',
      },
      {
        id: 'ch06_p4',
        left: text('Pole powierzchni szeÅ›cianu'),
        right: math('$6a^2$'),
        explanation: 'SzeÅ›cian ma szeÅ›Ä‡ identycznych kwadratowych Å›cian.',
      },
    ],
  }),
  math_ch07: pairGame({
    id: 'lesson_mini_math_ch07',
    chapterId: 'math_ch07',
    title: 'Statystyka i prawdopodobieÅ„stwo',
    intro: 'PoÅ‚Ä…cz pojÄ™cie z opisem. To szybkie punkty w zadaniach z danymi.',
    pairs: [
      {
        id: 'ch07_p1',
        left: text('Åšrednia arytmetyczna'),
        right: text('suma wartoÅ›ci podzielona przez ich liczbÄ™'),
        explanation: 'Dodajesz wszystkie wartoÅ›ci i dzielisz przez liczbÄ™ obserwacji.',
      },
      {
        id: 'ch07_p2',
        left: text('Mediana'),
        right: text('Å›rodkowa wartoÅ›Ä‡ uporzÄ…dkowanego zbioru'),
        explanation: 'Najpierw porzÄ…dkujesz dane, potem bierzesz wartoÅ›Ä‡ ze Å›rodka.',
      },
      {
        id: 'ch07_p3',
        left: math('$P(A)=\\frac{\\text{sprzyjajÄ…ce}}{\\text{wszystkie}}$'),
        right: text('prawdopodobieÅ„stwo zdarzenia'),
        explanation: 'Licznik to wyniki sprzyjajÄ…ce, mianownik â€” wszystkie rÃ³wnie moÅ¼liwe wyniki.',
      },
      {
        id: 'ch07_p4',
        left: text('RozstÄ™p'),
        right: text('najwiÄ™ksza wartoÅ›Ä‡ minus najmniejsza'),
        explanation: 'RozstÄ™p pokazuje, jak szeroko rozÅ‚oÅ¼one sÄ… dane.',
      },
    ],
  }),
  math_generic: pairGame({
    id: 'lesson_mini_math_generic',
    chapterId: 'math_generic',
    title: 'Szybka rozgrzewka E8',
    intro: 'KrÃ³tka powtÃ³rka najczÄ™stszych zamian i wzorÃ³w. Cztery pary, bez presji czasu.',
    pairs: [
      {
        id: 'gen_p1',
        left: math('$50\\%$'),
        right: math('$\\frac{1}{2}$'),
        explanation: '50% to dokÅ‚adnie poÅ‚owa, czyli jedna druga.',
      },
      {
        id: 'gen_p2',
        left: math('$\\sqrt{81}$'),
        right: math('$9$'),
        explanation: '9 Â· 9 = 81.',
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
        explanation: 'Trzy czwarte caÅ‚oÅ›ci to 75%.',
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
 * Dobiera mikro-grÄ™ do dziaÅ‚u lekcji. Zwraca `null` dla przedmiotÃ³w
 * humanistycznych â€” rozgrzewki sÄ… na razie wyÅ‚Ä…cznie matematyczne.
 */
export function selectLessonMiniGame(
  lesson: Pick<LessonDefinition, 'subjectId' | 'chapterNumber'>
): LessonMiniGame | null {
  const chapterId = deriveLessonChapterId(lesson);
  if (!chapterId) return null;
  return LESSON_MINI_GAMES[chapterId] ?? LESSON_MINI_GAMES.math_generic ?? null;
}
