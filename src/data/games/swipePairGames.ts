// src/data/games/swipePairGames.ts
// Gry #05–#11 (silniki SpeedSwipe i PairConnect, plan §3.3): błyskawiczne
// rozstrzyganie pułapek CKE, porównywanie wartości procentowych, nierówność
// trójkąta, łączenie własności figur, przekładanie zdań na równania,
// jednostki i skala mapy oraz bryły w 3D.

import type { MathGameDefinition } from '../../types/games';

export const gameSwipeCkeMyths: MathGameDefinition = {
  id: 'game_swipe_cke_myths',
  subjectId: 'math',
  name: 'Szybka Prawda / Fałsz: Mity E8',
  shortDescription:
    'Rozstrzygaj klasyczne pułapki egzaminacyjne w kilka sekund, bez liczenia na brudno.',
  chapterIds: [
    'math_ch01',
    'math_ch02',
    'math_ch03',
    'math_ch04',
    'math_ch05',
    'math_ch06',
    'math_ch07',
  ],
  engineType: 'speed_swipe',
  config: {
    secondsLimit: 90,
    cards: [
      {
        id: 'm1',
        prompt: 'Czy to prawda?',
        formula: '\\sqrt{9+16}=7',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'right',
        trapNote: 'Pierwiastek nie rozdziela się na sumę: wynik to 5, nie 7.',
      },
      {
        id: 'm2',
        prompt: 'Czy to prawda?',
        formula: '(-2)^4=-16',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'right',
        trapNote: 'Parzysta potęga liczby ujemnej daje wynik dodatni: 16.',
      },
      {
        id: 'm3',
        prompt: 'Czy to prawda?',
        formula: '0{,}2\\%=0{,}002',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'left',
        trapNote: 'Procent to setna część: 0,2% = 0,2/100 = 0,002.',
      },
      {
        id: 'm4',
        prompt: 'Czy to prawda?',
        formula: '2^3\\cdot 2^4=2^{12}',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'right',
        trapNote: 'Przy mnożeniu potęg o tej samej podstawie wykładniki się dodaje: 2^7.',
      },
      {
        id: 'm5',
        prompt: 'Czy to prawda?',
        formula: '|-5|=-5',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'right',
        trapNote: 'Wartość bezwzględna jest zawsze nieujemna: |-5| = 5.',
      },
      {
        id: 'm6',
        prompt: 'Czy to prawda?',
        formula: '\\frac{1}{2}+\\frac{1}{3}=\\frac{2}{5}',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'right',
        trapNote: 'Ułamki dodajesz po sprowadzeniu do wspólnego mianownika: 5/6.',
      },
      {
        id: 'm7',
        prompt: 'Czy to prawda?',
        formula: '(a+b)^2=a^2+b^2',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'right',
        trapNote: 'Zabrakło wyrażenia podwójnego: (a+b)^2 = a^2+2ab+b^2.',
      },
      {
        id: 'm8',
        prompt: 'Czy to prawda?',
        formula: '25\\%\\ z\\ 80=20',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'left',
        trapNote: '25% to jedna czwarta, a 80 : 4 = 20.',
      },
    ],
  },
};

export const gameSwipePercents: MathGameDefinition = {
  id: 'game_swipe_percents',
  subjectId: 'math',
  name: 'Wyzwanie Procentowe: Więcej czy Mniej?',
  shortDescription:
    'Porównuj wartości procentowe i podwyżki z rabatami — szacuj, zanim policzysz.',
  chapterIds: ['math_ch01'],
  engineType: 'speed_swipe',
  config: {
    secondsLimit: 100,
    cards: [
      {
        id: 'c1',
        prompt:
          'Cena wzrosła o 20%, a potem spadła o 20%. Czy cena końcowa jest równa początkowej?',
        leftChoice: 'Tak, równa',
        rightChoice: 'Nie, niższa',
        correctSide: 'right',
        trapNote:
          'Drugi procent liczysz od większej ceny: wzrost i spadek o tyle samo % nie wracają do startu.',
      },
      {
        id: 'c2',
        prompt: 'Co jest większe: 25% z 60 czy 60% z 25?',
        leftChoice: '25% z 60',
        middleChoice: 'Równe',
        rightChoice: '60% z 25',
        correctSide: 'middle',
        trapNote: 'Procenty są przemienne: 0,25 · 60 = 0,6 · 25 = 15.',
      },
      {
        id: 'c3',
        prompt:
          'Cena 120 zł po podwyżce o 10% i obniżce o 10% — czy to nadal 120 zł?',
        leftChoice: 'Tak, 120 zł',
        rightChoice: 'Nie, 118,80 zł',
        correctSide: 'right',
        trapNote: '120 · 1,1 = 132, a 132 · 0,9 = 118,80 zł.',
      },
      {
        id: 'c4',
        prompt:
          'Po rabacie 30% płacisz 70% ceny wyjściowej. Czy to zawsze prawda?',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'left',
        trapNote: 'Całość to 100%, więc po odjęciu 30% zostaje dokładnie 70%.',
      },
      {
        id: 'c5',
        prompt: 'Co jest większe: 15% z 200 czy 30% z 100?',
        leftChoice: '15% z 200',
        middleChoice: 'Równe',
        rightChoice: '30% z 100',
        correctSide: 'middle',
        trapNote: 'Oba zapisy to 30 — procenty z różnych podstaw mogą się równać.',
      },
      {
        id: 'c6',
        prompt:
          'Liczba wzrosła o 50%, a potem spadła o 50%. Czy jest teraz mniejsza niż na początku?',
        leftChoice: 'Tak, mniejsza',
        rightChoice: 'Nie, taka sama',
        correctSide: 'left',
        trapNote: 'Np. 100 → 150 → 75. Po takiej parze operacji tracisz 25%.',
      },
      {
        id: 'c7',
        prompt: 'Czy 0,5% z 1000 to 5?',
        leftChoice: 'Prawda',
        rightChoice: 'Fałsz',
        correctSide: 'left',
        trapNote: '0,5% = 0,005, a 0,005 · 1000 = 5.',
      },
    ],
  },
};

export const gameSwipeTriangles: MathGameDefinition = {
  id: 'game_swipe_triangles',
  subjectId: 'math',
  name: 'Detektyw Trójkątów i Kątów',
  shortDescription:
    'Oceniaj, czy z odcinków powstanie trójkąt, i rozpoznawaj rodzaje trójkątów.',
  chapterIds: ['math_ch04'],
  engineType: 'speed_swipe',
  config: {
    secondsLimit: 90,
    cards: [
      {
        id: 't1',
        prompt: 'Czy z odcinków 3, 4 i 8 można zbudować trójkąt?',
        leftChoice: 'Tak',
        rightChoice: 'Nie',
        correctSide: 'right',
        trapNote: 'Nierówność trójkąta: 3 + 4 = 7 < 8, więc najdłuższy odcinek za długi.',
      },
      {
        id: 't2',
        prompt: 'Czy z odcinków 5, 5 i 5 można zbudować trójkąt?',
        leftChoice: 'Tak',
        rightChoice: 'Nie',
        correctSide: 'left',
        trapNote: 'Trzy równe boki to trójkąt równoboczny.',
      },
      {
        id: 't3',
        prompt: 'Czy z odcinków 2, 3 i 6 można zbudować trójkąt?',
        leftChoice: 'Tak',
        rightChoice: 'Nie',
        correctSide: 'right',
        trapNote: '2 + 3 = 5 < 6 — suma dwóch boków musi być większa od trzeciego.',
      },
      {
        id: 't4',
        prompt: 'Czy trójkąt o bokach 6, 8 i 10 jest prostokątny?',
        leftChoice: 'Tak',
        rightChoice: 'Nie',
        correctSide: 'left',
        trapNote: '6^2 + 8^2 = 100 = 10^2 — odwrotność twierdzenia Pitagorasa.',
      },
      {
        id: 't5',
        prompt: 'Czy z odcinków 7, 10 i 16 można zbudować trójkąt?',
        leftChoice: 'Tak',
        rightChoice: 'Nie',
        correctSide: 'left',
        trapNote: '7 + 10 = 17 > 16 — warunek trójkąta jest spełniony.',
      },
      {
        id: 't6',
        prompt: 'Czy z odcinków 1, 2 i 3 można zbudować trójkąt?',
        leftChoice: 'Tak',
        rightChoice: 'Nie',
        correctSide: 'right',
        trapNote: '1 + 2 = 3 — odcinki złożą się w odcinek, nie w trójkąt.',
      },
      {
        id: 't7',
        prompt: 'Kąty trójkąta mają 50°, 60° i 70°. Czy to możliwe?',
        leftChoice: 'Tak',
        rightChoice: 'Nie',
        correctSide: 'left',
        trapNote: 'Suma kątów trójkąta to 180°, a 50° + 60° + 70° = 180°.',
      },
      {
        id: 't8',
        prompt:
          'Trójkąt ma kąty 40°, 50° i 90°. Czy jest prostokątny?',
        leftChoice: 'Tak',
        rightChoice: 'Nie',
        correctSide: 'left',
        trapNote: 'Wystarczy jeden kąt prosty 90°, by trójkąt był prostokątny.',
      },
    ],
  },
};

export const gamePairAnglesQuads: MathGameDefinition = {
  id: 'game_pair_angles_quads',
  subjectId: 'math',
  name: 'Łączenie Własności Figur i Kątów',
  shortDescription:
    'Przyporządkuj nazwy kątów i czworokątów do ich kluczowych własności.',
  chapterIds: ['math_ch04', 'math_ch05'],
  engineType: 'pair_connect',
  config: {
    checkMode: 'instant',
    pairs: [
      {
        id: 'q1',
        left: { kind: 'text', value: 'Kąty wierzchołkowe', ariaLabel: 'kąty wierzchołkowe' },
        right: { kind: 'text', value: 'mają jednakową miarę', ariaLabel: 'mają jednakową miarę' },
        explanation: 'Kąty wierzchołkowe powstają z przecięcia dwóch prostych i zawsze są równe.',
      },
      {
        id: 'q2',
        left: { kind: 'text', value: 'Kąty przyległe', ariaLabel: 'kąty przyległe' },
        right: { kind: 'math', value: '$\\alpha+\\beta=180^{\\circ}$', ariaLabel: 'suma równa się 180 stopni' },
        explanation: 'Kąty przyległe razem tworzą kąt półpełny (rozpięty na prostej), więc sumują się do 180°.',
      },
      {
        id: 'q3',
        left: { kind: 'text', value: 'Kąty naprzemianległe', ariaLabel: 'kąty naprzemianległe' },
        right: { kind: 'text', value: 'są równe przy prostych równoległych', ariaLabel: 'są równe przy prostych równoległych' },
        explanation: 'Sekunda przecinająca proste równoległe daje równe kąty naprzemianległe.',
      },
      {
        id: 'q4',
        left: { kind: 'text', value: 'Romb', ariaLabel: 'romb' },
        right: { kind: 'text', value: 'przekątne prostopadłe i połowiące się', ariaLabel: 'przekątne prostopadłe i połowiące się' },
        explanation: 'W rombie przekątne przecinają się pod kątem prostym i dzielą się na połowy.',
      },
      {
        id: 'q5',
        left: { kind: 'text', value: 'Trapez równoramienny', ariaLabel: 'trapez równoramienny' },
        right: { kind: 'text', value: 'ramiona równe, kąty przy podstawie równe', ariaLabel: 'ramiona równe, kąty przy podstawie równe' },
        explanation: 'Równe ramiona wymuszają też równe przekątne i równe kąty przy podstawie.',
      },
    ],
  },
};

export const gamePairWordToEq: MathGameDefinition = {
  id: 'game_pair_word_to_eq',
  subjectId: 'math',
  name: 'Tłumacz Zadań na Równania',
  shortDescription:
    'Zamieniaj zdania z treści zadań CKE na gotowe zapisy algebraiczne.',
  chapterIds: ['math_ch03'],
  engineType: 'pair_connect',
  config: {
    checkMode: 'instant',
    pairs: [
      {
        id: 'w1',
        left: {
          kind: 'text',
          value: 'Suma liczby $x$ i liczby o 4 większej wynosi 18',
          ariaLabel: 'suma liczby x i liczby o cztery większej wynosi osiemnaście',
        },
        right: { kind: 'math', value: '$x+(x+4)=18$', ariaLabel: 'iks plus iks plus cztery równa się osiemnaście' },
        explanation: '„Liczba o 4 większa” to x+4, a suma obu wynosi 18.',
      },
      {
        id: 'w2',
        left: { kind: 'text', value: 'Cena po obniżce o 15%', ariaLabel: 'cena po obniżce o piętnaście procent' },
        right: { kind: 'math', value: '$0{,}85x$', ariaLabel: 'zero przecinek osiemdziesiąt pięć iks' },
        explanation: 'Zostaje 85% ceny wyjściowej, czyli 0,85x.',
      },
      {
        id: 'w3',
        left: { kind: 'text', value: 'Trzy kolejne liczby naturalne', ariaLabel: 'trzy kolejne liczby naturalne' },
        right: { kind: 'math', value: '$x,\\ x+1,\\ x+2$', ariaLabel: 'iks, iks plus jeden, iks plus dwa' },
        explanation: 'Kolejne liczby naturalne różnią się dokładnie o 1.',
      },
      {
        id: 'w4',
        left: { kind: 'text', value: 'Obwód kwadratu o boku $x$', ariaLabel: 'obwód kwadratu o boku iks' },
        right: { kind: 'math', value: '$4x$', ariaLabel: 'cztery iks' },
        explanation: 'Kwadrat ma cztery równe boki, więc obwód to 4x.',
      },
      {
        id: 'w5',
        left: { kind: 'text', value: 'Liczba o 20% większa od $x$', ariaLabel: 'liczba o dwadzieścia procent większa od iks' },
        right: { kind: 'math', value: '$1{,}2x$', ariaLabel: 'jeden przecinek dwa iks' },
        explanation: 'Do 100% dochodzi 20%, więc razem 120% = 1,2x.',
      },
    ],
  },
};

export const gamePairUnitsScale: MathGameDefinition = {
  id: 'game_pair_units_scale',
  subjectId: 'math',
  name: 'Jednostki, Czas i Skala Mapy',
  shortDescription:
    'Konwertuj jednostki powierzchni, objętości, czasu i pracuj ze skalą mapy.',
  chapterIds: ['math_ch01', 'math_ch05'],
  engineType: 'pair_connect',
  config: {
    checkMode: 'instant',
    pairs: [
      {
        id: 'u1',
        left: { kind: 'math', value: '$1\\ \\text{ha}$', ariaLabel: 'jeden hektar' },
        right: { kind: 'math', value: '$10\\,000\\ \\text{m}^2$', ariaLabel: 'dziesięć tysięcy metrów kwadratowych' },
        explanation: 'Hektar to kwadrat 100 m × 100 m, czyli 10 000 m².',
      },
      {
        id: 'u2',
        left: { kind: 'math', value: '$1\\ \\text{dm}^3$', ariaLabel: 'jeden decymetr sześcienny' },
        right: { kind: 'math', value: '$1\\ \\text{l}$', ariaLabel: 'jeden litr' },
        explanation: 'Litr to dokładnie jeden decymetr sześcienny.',
      },
      {
        id: 'u3',
        left: { kind: 'math', value: '$1{,}5\\ \\text{h}$', ariaLabel: 'półtorej godziny' },
        right: { kind: 'math', value: '$90\\ \\text{min}$', ariaLabel: 'dziewięćdziesiąt minut' },
        explanation: '0,5 godziny to 30 minut, więc 1,5 h = 90 min.',
      },
      {
        id: 'u4',
        left: { kind: 'math', value: '$1:50\\,000$', ariaLabel: 'skala jeden do pięćdziesięciu tysięcy' },
        right: { kind: 'math', value: '$1\\ \\text{cm}=500\\ \\text{m}$', ariaLabel: 'jeden centymetr to pięćset metrów' },
        explanation: '50 000 cm = 500 m — tyle w terenie odpowiada 1 cm na mapie.',
      },
      {
        id: 'u5',
        left: { kind: 'math', value: '$2{,}5\\ \\text{t}$', ariaLabel: 'dwa i pół tony' },
        right: { kind: 'math', value: '$2500\\ \\text{kg}$', ariaLabel: 'dwa tysiące pięćset kilogramów' },
        explanation: '1 tona to 1000 kg, więc 2,5 t = 2500 kg.',
      },
    ],
  },
};

export const gamePairSolids3d: MathGameDefinition = {
  id: 'game_pair_solids_3d',
  subjectId: 'math',
  name: 'Bryły, Siatki i Krawędzie 3D',
  shortDescription:
    'Dopasuj bryły do liczby ścian, krawędzi i wierzchołków — wzory dla graniastosłupów i ostrosłupów.',
  chapterIds: ['math_ch06'],
  engineType: 'pair_connect',
  config: {
    checkMode: 'instant',
    pairs: [
      {
        id: 's1',
        left: { kind: 'text', value: 'Graniastosłup sześciokątny', ariaLabel: 'graniastosłup sześciokątny' },
        right: { kind: 'math', value: '$8$ ścian', ariaLabel: 'osiem ścian' },
        explanation: 'Dwie podstawy sześciokątne plus 6 ścian bocznych daje 8 ścian.',
      },
      {
        id: 's2',
        left: { kind: 'text', value: 'Ostrosłup prawidłowy czworokątny', ariaLabel: 'ostrosłup prawidłowy czworokątny' },
        right: { kind: 'math', value: '$5$ wierzchołków', ariaLabel: 'pięć wierzchołków' },
        explanation: 'Cztery wierzchołki podstawy plus wierzchołek ostrosłupa.',
      },
      {
        id: 's3',
        left: { kind: 'text', value: 'Graniastosłup o podstawie $n$-kąta', ariaLabel: 'graniastosłup o podstawie n-kąta' },
        right: { kind: 'math', value: '$3n$ krawędzi', ariaLabel: 'trzy n krawędzi' },
        explanation: 'n krawędzi w każdej podstawie plus n krawędzi bocznych, razem 3n.',
      },
      {
        id: 's4',
        left: { kind: 'text', value: 'Sześcian', ariaLabel: 'sześcian' },
        right: { kind: 'math', value: '$6$ ścian kwadratowych', ariaLabel: 'sześć ścian kwadratowych' },
        explanation: 'Sześcian to graniastosłup, którego wszystkie 6 ścian to kwadraty.',
      },
      {
        id: 's5',
        left: { kind: 'text', value: 'Ostrosłup o podstawie $n$-kąta', ariaLabel: 'ostrosłup o podstawie n-kąta' },
        right: { kind: 'math', value: '$n+1$ wierzchołków', ariaLabel: 'n plus jeden wierzchołków' },
        explanation: 'n wierzchołków podstawy plus jeden wierzchołek wierzchołkowy.',
      },
    ],
  },
};

export const SWIPE_PAIR_GAMES: MathGameDefinition[] = [
  gameSwipeCkeMyths,
  gameSwipePercents,
  gameSwipeTriangles,
  gamePairAnglesQuads,
  gamePairWordToEq,
  gamePairUnitsScale,
  gamePairSolids3d,
];
