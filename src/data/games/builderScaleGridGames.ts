// src/data/games/builderScaleGridGames.ts
// Gry #12–#20 (silniki StepBuilder, InteractiveScaleAndAxis i
// QuickCalculationGrid, plan §3.3): układanki kolejności działań i dowodów,
// NWD/NWW, waga algebraiczna, oś liczbowa, układ współrzędnych oraz siatki
// dzielników, notacji wykładniczej i statystyki.

import type { MathGameDefinition } from '../../types/games';

export const gameStepOrderOps: MathGameDefinition = {
  id: 'game_step_order_ops',
  subjectId: 'math',
  name: 'Układanka Kolejności Działań',
  shortDescription:
    'Ułóż kroki obliczania wyrażenia z nawiasem, potęgą i mnożeniem we właściwej kolejności.',
  chapterIds: ['math_ch01', 'math_ch02'],
  engineType: 'step_builder',
  config: {
    prompt:
      'Uporządkuj kroki obliczania wartości wyrażenia $2\\cdot(5+3)^2-10$.',
    steps: [
      {
        id: 'k1',
        content: {
          kind: 'math',
          value: 'Najpierw nawias: $5+3=8$',
          ariaLabel: 'najpierw nawias: pięć plus trzy równa się osiem',
        },
      },
      {
        id: 'k2',
        content: {
          kind: 'math',
          value: 'Potem potęga: $8^2=64$',
          ariaLabel: 'potem potęga: osiem do kwadratu równa się sześćdziesiąt cztery',
        },
      },
      {
        id: 'k3',
        content: {
          kind: 'math',
          value: 'Mnożenie: $2\\cdot 64=128$',
          ariaLabel: 'mnożenie: dwa razy sześćdziesiąt cztery równa się sto dwadzieścia osiem',
        },
      },
      {
        id: 'k4',
        content: {
          kind: 'math',
          value: 'Na końcu odejmowanie: $128-10=118$',
          ariaLabel: 'na końcu odejmowanie: sto dwadzieścia osiem minus dziesięć równa się sto osiemnaście',
        },
      },
    ],
    distractorSteps: [
      {
        id: 'd1',
        content: {
          kind: 'math',
          value: 'Odejmij $10$ od $5$ przed nawiasem',
          ariaLabel: 'fałszywy krok: odejmij dziesięć od pięciu przed nawiasem',
        },
      },
    ],
  },
};

export const gameStepProofBuilder: MathGameDefinition = {
  id: 'game_step_proof_builder',
  subjectId: 'math',
  name: 'Konstruktor Dowodu E8',
  shortDescription:
    'Ułóż pełny dowód podzielności sumy trzech kolejnych liczb naturalnych przez 3.',
  chapterIds: ['math_ch03', 'math_ch04'],
  engineType: 'step_builder',
  config: {
    prompt:
      'Ułóż dowód twierdzenia: „Suma trzech kolejnych liczb naturalnych jest podzielna przez 3”.',
    steps: [
      {
        id: 'd1',
        content: {
          kind: 'math',
          value: 'Zapisz liczby jako $n,\\ n+1,\\ n+2$',
          ariaLabel: 'zapisz liczby jako n, n plus jeden, n plus dwa',
        },
      },
      {
        id: 'd2',
        content: {
          kind: 'math',
          value: 'Ułóż sumę: $n+(n+1)+(n+2)$',
          ariaLabel: 'ułóż sumę trzech wyrazów',
        },
      },
      {
        id: 'd3',
        content: {
          kind: 'math',
          value: 'Zredukuj wyrazy: $3n+3$',
          ariaLabel: 'zredukuj wyrazy do trzyn plus trzy',
        },
      },
      {
        id: 'd4',
        content: {
          kind: 'math',
          value: 'Wyłącz czynnik: $3(n+1)$',
          ariaLabel: 'wyłącz wspólny czynnik trzy przed nawias',
        },
      },
      {
        id: 'd5',
        content: {
          kind: 'text',
          value: 'Wniosek: suma ma czynnik 3, więc jest podzielna przez 3.',
          ariaLabel: 'wniosek: suma ma czynnik trzy, więc jest podzielna przez trzy',
        },
      },
    ],
  },
};

export const gameStepGcdLcm: MathGameDefinition = {
  id: 'game_step_gcd_lcm',
  subjectId: 'math',
  name: 'Rozkład na Czynniki i NWD/NWW',
  shortDescription:
    'Ułóż kroki wyznaczania NWW liczb 12 i 18 z rozkładu na czynniki pierwsze.',
  chapterIds: ['math_ch01'],
  engineType: 'step_builder',
  config: {
    prompt:
      'Ułóż kroki wyznaczania $\\text{NWW}(12, 18)$: zacznij od rozkładu $12$, potem $18$, wybierz największe potęgi i oblicz wynik.',
    steps: [
      {
        id: 'n1',
        content: {
          kind: 'math',
          value: 'Rozłóż $12$: $2^2\\cdot 3$',
          ariaLabel: 'rozkład dwunastu: dwa do kwadratu razy trzy',
        },
      },
      {
        id: 'n2',
        content: {
          kind: 'math',
          value: 'Rozłóż $18$: $2\\cdot 3^2$',
          ariaLabel: 'rozkład osiemnastu: dwa razy trzy do kwadratu',
        },
      },
      {
        id: 'n3',
        content: {
          kind: 'math',
          value: 'Weź każdy czynnik z największą potęgą: $2^2\\cdot 3^2$',
          ariaLabel: 'weź każdy czynnik z największą potęgą: dwa do kwadratu razy trzy do kwadratu',
        },
      },
      {
        id: 'n4',
        content: {
          kind: 'math',
          value: 'Oblicz NWW: $4\\cdot 9=36$',
          ariaLabel: 'oblicz najmniejszą wspólną wielokrotność: trzydzieści sześć',
        },
      },
    ],
  },
};

export const gameScaleAlgebra: MathGameDefinition = {
  id: 'game_scale_algebra',
  subjectId: 'math',
  name: 'Waga Algebraiczna (Równowaga Równań)',
  shortDescription:
    'Rozwiąż równanie 3x + 5 = 26, wykonując operacje obustronnie na wadze szalkowej.',
  chapterIds: ['math_ch03'],
  engineType: 'scale_and_axis',
  config: {
    mode: 'balance',
    prompt: 'Wyznacz $x$ z równania $3x + 5 = 26$, wykonując operacje obustronnie na wadze.',
    initialState: { left: { x: 3, c: 5 }, right: { x: 0, c: 26 } },
    allowedOperations: ['-5', '+5', '-3', '+3', ':3', '-x'],
    targetCheck: (state) => {
      const left = state.left as { x?: number; c?: number };
      const right = state.right as { x?: number; c?: number };
      return (
        left?.x === 1 &&
        left?.c === 0 &&
        right?.x === 0 &&
        typeof right?.c === 'number'
      );
    },
    explanation:
      'Odejmij 5 od obu szalek, a potem podziel obie strony przez 3 — na lewej zostanie czyste x.',
  },
};

export const gameAxisSniper: MathGameDefinition = {
  id: 'game_axis_sniper',
  subjectId: 'math',
  name: 'Snajper Osi Liczbowej',
  shortDescription:
    'Wskaż na osi przybliżenie pierwiastka z 11, szacując między kwadratami sąsiadów.',
  chapterIds: ['math_ch01', 'math_ch02'],
  engineType: 'scale_and_axis',
  config: {
    mode: 'number_line',
    prompt: 'Wskaż na osi liczbowej przybliżenie liczby $\\sqrt{11}$ (szacując między kwadratami sąsiadów).',
    initialState: { step: 0.5, marker: 2 },
    bounds: { min: 2, max: 5 },
    targetCheck: (state) => state.marker === 3.5,
    explanation:
      '3^2 = 9, a 4^2 = 16, więc √11 leży między 3 a 4 — najbliżej połówki 3,5.',
  },
};

export const gameXyHunter: MathGameDefinition = {
  id: 'game_xy_hunter',
  subjectId: 'math',
  name: 'Łowca Współrzędnych XY',
  shortDescription:
    'Znajdź brakujący wierzchołek D prostokąta ABCD na układzie współrzędnych.',
  chapterIds: ['math_ch05'],
  engineType: 'scale_and_axis',
  config: {
    mode: 'xy_grid',
    prompt: 'Zaznacz brakujący wierzchołek $D$ prostokąta $ABCD$: $A(1, 1)$, $B(5, 1)$, $C(5, 4)$.',
    referencePoints: [
      { label: 'A', x: 1, y: 1 },
      { label: 'B', x: 5, y: 1 },
      { label: 'C', x: 5, y: 4 },
    ],
    initialState: { x: 0, y: 0 },
    bounds: { min: -6, max: 6 },
    targetCheck: (state) => state.x === 1 && state.y === 4,
    explanation:
      'Prostokąt ma wierzchołki A(1,1), B(5,1), C(5,4). Wierzchołek D współdzieli x z punktem A i y z punktem C, czyli leży w (1, 4).',
  },
};

export const gameGridDivisors: MathGameDefinition = {
  id: 'game_grid_divisors',
  subjectId: 'math',
  name: 'Sito Dzielników i Liczb Pierwszych',
  shortDescription:
    'Wyłap z planszy wszystkie liczby podzielne przez 4 — uważaj na pułapki.',
  chapterIds: ['math_ch01'],
  engineType: 'quick_calculation_grid',
  config: {
    instruction: 'Zaznacz wszystkie liczby podzielne przez 4.',
    targetCount: 5,
    instantFeedback: true,
    tiles: [
      { id: 't1', content: { kind: 'math', value: '$12$' }, isTarget: true, note: '12 : 4 = 3.' },
      { id: 't2', content: { kind: 'math', value: '$14$' }, isTarget: false, note: '14 = 2 · 7, nie dzieli się przez 4.' },
      { id: 't3', content: { kind: 'math', value: '$18$' }, isTarget: false, note: '18 dzieli się przez 3 i 6, ale nie przez 4.' },
      { id: 't4', content: { kind: 'math', value: '$24$' }, isTarget: true, note: '24 : 4 = 6.' },
      { id: 't5', content: { kind: 'math', value: '$22$' }, isTarget: false, note: '22 = 2 · 11 — tylko przez 2.' },
      { id: 't6', content: { kind: 'math', value: '$36$' }, isTarget: true, note: '36 : 4 = 9.' },
      { id: 't7', content: { kind: 'math', value: '$26$' }, isTarget: false, note: '26 = 2 · 13.' },
      { id: 't8', content: { kind: 'math', value: '$48$' }, isTarget: true, note: '48 : 4 = 12.' },
      { id: 't9', content: { kind: 'math', value: '$34$' }, isTarget: false, note: '34 = 2 · 17.' },
      { id: 't10', content: { kind: 'math', value: '$56$' }, isTarget: true, note: '56 : 4 = 14.' },
      { id: 't11', content: { kind: 'math', value: '$38$' }, isTarget: false, note: '38 = 2 · 19.' },
      { id: 't12', content: { kind: 'math', value: '$46$' }, isTarget: false, note: '46 = 2 · 23.' },
    ],
  },
};

export const gameGridScientific: MathGameDefinition = {
  id: 'game_grid_scientific',
  subjectId: 'math',
  name: 'Notacja Wykładnicza i Potęgi',
  shortDescription:
    'Znajdź wszystkie zapisy o wartości 64 — potęgi, iloczyny potęg i pierwiastek.',
  chapterIds: ['math_ch02'],
  engineType: 'quick_calculation_grid',
  config: {
    instruction: 'Wybierz wszystkie zapisy, których wartość równa się 64.',
    targetCount: 5,
    instantFeedback: false,
    tiles: [
      { id: 't1', content: { kind: 'math', value: '$8^2$' }, isTarget: true, note: '8 · 8 = 64.' },
      { id: 't2', content: { kind: 'math', value: '$2^6$' }, isTarget: true, note: 'Sześć kolejnych dwójek daje 64.' },
      { id: 't3', content: { kind: 'math', value: '$4^3$' }, isTarget: true, note: '4 · 4 · 4 = 64.' },
      { id: 't4', content: { kind: 'math', value: '$2^3\\cdot 2^3$' }, isTarget: true, note: '2^3 · 2^3 = 2^6 = 64.' },
      { id: 't5', content: { kind: 'math', value: '$\\sqrt{4096}$' }, isTarget: true, note: '64 · 64 = 4096, więc pierwiastek to 64.' },
      { id: 't6', content: { kind: 'math', value: '$2^5$' }, isTarget: false, note: '2^5 = 32.' },
      { id: 't7', content: { kind: 'math', value: '$6^2$' }, isTarget: false, note: '6^2 = 36.' },
      { id: 't8', content: { kind: 'math', value: '$3^4$' }, isTarget: false, note: '3^4 = 81.' },
      { id: 't9', content: { kind: 'math', value: '$2^4$' }, isTarget: false, note: '2^4 = 16.' },
      { id: 't10', content: { kind: 'math', value: '$\\sqrt[3]{64}$' }, isTarget: false, note: '4 · 4 · 4 = 64, więc pierwiastek sześcienny to 4.' },
      { id: 't11', content: { kind: 'math', value: '$10^2$' }, isTarget: false, note: '10^2 = 100.' },
      { id: 't12', content: { kind: 'math', value: '$5^3$' }, isTarget: false, note: '5^3 = 125.' },
    ],
  },
};

export const gameGridProbStat: MathGameDefinition = {
  id: 'game_grid_prob_stat',
  subjectId: 'math',
  name: 'Radar Statystyki i Prawdopodobieństwa',
  shortDescription:
    'Wyłap wszystkie pary wyników rzutu dwiema kostkami o sumie większej niż 9.',
  chapterIds: ['math_ch07'],
  engineType: 'quick_calculation_grid',
  config: {
    instruction:
      'Zaznacz wszystkie wyniki rzutu dwiema kostkami, w których suma oczek jest większa niż 9.',
    targetCount: 6,
    instantFeedback: false,
    tiles: [
      { id: 't1', content: { kind: 'text', value: '(5, 5)' }, isTarget: true, note: '5 + 5 = 10 > 9.' },
      { id: 't2', content: { kind: 'text', value: '(1, 3)' }, isTarget: false, note: '1 + 3 = 4.' },
      { id: 't3', content: { kind: 'text', value: '(6, 4)' }, isTarget: true, note: '6 + 4 = 10 > 9.' },
      { id: 't4', content: { kind: 'text', value: '(2, 4)' }, isTarget: false, note: '2 + 4 = 6.' },
      { id: 't5', content: { kind: 'text', value: '(6, 5)' }, isTarget: true, note: '6 + 5 = 11 > 9.' },
      { id: 't6', content: { kind: 'text', value: '(3, 3)' }, isTarget: false, note: '3 + 3 = 6.' },
      { id: 't7', content: { kind: 'text', value: '(6, 6)' }, isTarget: true, note: '6 + 6 = 12 > 9.' },
      { id: 't8', content: { kind: 'text', value: '(4, 5)' }, isTarget: false, note: '4 + 5 = 9 — to nie jest więcej niż 9 (pułapka!).' },
      { id: 't9', content: { kind: 'text', value: '(4, 6)' }, isTarget: true, note: '4 + 6 = 10 > 9.' },
      { id: 't10', content: { kind: 'text', value: '(2, 6)' }, isTarget: false, note: '2 + 6 = 8.' },
      { id: 't11', content: { kind: 'text', value: '(5, 6)' }, isTarget: true, note: '5 + 6 = 11 > 9.' },
      { id: 't12', content: { kind: 'text', value: '(1, 6)' }, isTarget: false, note: '1 + 6 = 7.' },
    ],
  },
};

export const BUILDER_SCALE_GRID_GAMES: MathGameDefinition[] = [
  gameStepOrderOps,
  gameStepProofBuilder,
  gameStepGcdLcm,
  gameScaleAlgebra,
  gameAxisSniper,
  gameXyHunter,
  gameGridDivisors,
  gameGridScientific,
  gameGridProbStat,
];
