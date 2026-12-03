// src/data/games/memoryGames.ts
// Gry #01–#04 (silnik MemoryMatch, plan §3.3): łączenie równoważnych zapisów
// ułamków, potęg i pierwiastków, figur ze wzorami na pola oraz wyrażeń
// algebraicznych z postacią uproszczoną.

import type { MathGameDefinition } from '../../types/games';

export const gameMemoryFractions: MathGameDefinition = {
  id: 'game_memory_fractions',
  subjectId: 'math',
  name: 'Memory: Ułamki, Dziesiętne i Procenty',
  shortDescription:
    'Łącz równoważne zapisy liczb: ułamek zwykły, ułamek dziesiętny i procent.',
  chapterIds: ['math_ch01'],
  engineType: 'memory_match',
  config: {
    gridPreset: '3x4',
    showTimer: true,
    pairs: [
      {
        id: 'f1',
        left: { kind: 'math', value: '$\\frac{3}{4}$', ariaLabel: 'trzy czwarte' },
        right: { kind: 'math', value: '$75\\%$', ariaLabel: 'siedemdziesiąt pięć procent' },
        hint: 'Trzy czwarte to 0,75, czyli 75%.',
      },
      {
        id: 'f2',
        left: { kind: 'math', value: '$\\frac{1}{8}$', ariaLabel: 'jedna ósma' },
        right: { kind: 'math', value: '$0{,}125$', ariaLabel: 'zero i sto dwadzieścia pięć tysięcznych' },
        hint: '1 : 8 = 0,125.',
      },
      {
        id: 'f3',
        left: { kind: 'math', value: '$\\frac{1}{5}$', ariaLabel: 'jedna piąta' },
        right: { kind: 'math', value: '$20\\%$', ariaLabel: 'dwadzieścia procent' },
        hint: 'Piąta część całości to 20%.',
      },
      {
        id: 'f4',
        left: { kind: 'math', value: '$\\frac{1}{2}$', ariaLabel: 'jedna druga' },
        right: { kind: 'math', value: '$0{,}5$', ariaLabel: 'zero przecinek pięć' },
        hint: 'Połowa to 0,5, czyli 50%.',
      },
      {
        id: 'f5',
        left: { kind: 'math', value: '$\\frac{3}{5}$', ariaLabel: 'trzy piąte' },
        right: { kind: 'math', value: '$60\\%$', ariaLabel: 'sześćdziesiąt procent' },
        hint: 'Jedna piąta to 20%, więc trzy piąte to 60%.',
      },
      {
        id: 'f6',
        left: { kind: 'math', value: '$\\frac{7}{10}$', ariaLabel: 'siedem dziesiątych' },
        right: { kind: 'math', value: '$0{,}7$', ariaLabel: 'zero i siedem dziesiątych' },
        hint: 'Dziesiątki zamieniasz przesuwając przecinek o jedno miejsce.',
      },
    ],
  },
};

export const gameMemoryPowers: MathGameDefinition = {
  id: 'game_memory_powers',
  subjectId: 'math',
  name: 'Memory: Potęgi i Pierwiastki',
  shortDescription:
    'Dopasuj potęgi, pierwiastki i ich wartości — łącznie z ujemnymi wykładnikami.',
  chapterIds: ['math_ch02'],
  engineType: 'memory_match',
  config: {
    gridPreset: '3x4',
    showTimer: true,
    pairs: [
      {
        id: 'p1',
        left: { kind: 'math', value: '$2^5$', ariaLabel: 'dwa do piątej' },
        right: { kind: 'math', value: '$32$', ariaLabel: 'trzydzieści dwa' },
        hint: '2 · 2 · 2 · 2 · 2 = 32.',
      },
      {
        id: 'p2',
        left: { kind: 'math', value: '$\\sqrt{169}$', ariaLabel: 'pierwiastek ze 169' },
        right: { kind: 'math', value: '$13$', ariaLabel: 'trzynaście' },
        hint: '13 · 13 = 169.',
      },
      {
        id: 'p3',
        left: { kind: 'math', value: '$\\sqrt[3]{-8}$', ariaLabel: 'pierwiastek sześcienny z minus osiem' },
        right: { kind: 'math', value: '$-2$', ariaLabel: 'minus dwa' },
        hint: '(-2) · (-2) · (-2) = -8.',
      },
      {
        id: 'p4',
        left: { kind: 'math', value: '$5^0$', ariaLabel: 'pięć do zera' },
        right: { kind: 'math', value: '$1$', ariaLabel: 'jeden' },
        hint: 'Każda liczba różna od zera do potęgi zerowej równa się 1.',
      },
      {
        id: 'p5',
        left: { kind: 'math', value: '$3^{-2}$', ariaLabel: 'trzy do minus drugiej' },
        right: { kind: 'math', value: '$\\frac{1}{9}$', ariaLabel: 'jedna dziewiąta' },
        hint: 'Ujemny wykładnik odwraca ułamek: 3^{-2} = 1/3^2.',
      },
      {
        id: 'p6',
        left: { kind: 'math', value: '$10^6$', ariaLabel: 'dziesięć do szóstej' },
        right: { kind: 'math', value: '$1\\,000\\,000$', ariaLabel: 'milion' },
        hint: 'Wykładnik przy 10 mówi, ile zer ma wynik.',
      },
    ],
  },
};

export const gameMemoryGeometry: MathGameDefinition = {
  id: 'game_memory_geometry',
  subjectId: 'math',
  name: 'Memory: Figury i Wzory na Pola',
  shortDescription:
    'Dopasuj rysunki figur do wzorów na pole lub długość przekątnych.',
  chapterIds: ['math_ch04', 'math_ch05'],
  engineType: 'memory_match',
  config: {
    gridPreset: '3x4',
    showTimer: true,
    pairs: [
      {
        id: 'g1',
        left: {
          kind: 'svg',
          value:
            '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="10,38 14,14 44,14 40,38" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="14" y1="14" x2="44" y2="14" stroke="var(--accent-primary)" stroke-width="3"/></svg>',
          ariaLabel: 'trapez z zaznaczoną górną podstawą a i dolną podstawą b',
        },
        right: { kind: 'math', value: '$P=\\frac{(a+b)\\cdot h}{2}$', ariaLabel: 'pole trapezu' },
        hint: 'Pole trapezu: średnia podstaw razy wysokość.',
      },
      {
        id: 'g2',
        left: {
          kind: 'svg',
          value:
            '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="24,6 42,24 24,42 6,24" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="6" y1="24" x2="42" y2="24" stroke="var(--accent-primary)" stroke-width="2"/><line x1="24" y1="6" x2="24" y2="42" stroke="var(--accent-primary)" stroke-width="2"/></svg>',
          ariaLabel: 'romb z zaznaczonymi przekątnymi e i f',
        },
        right: { kind: 'math', value: '$P=\\frac{e\\cdot f}{2}$', ariaLabel: 'pole rombu z przekątnych' },
        hint: 'Pole rombu: połowa iloczynu przekątnych.',
      },
      {
        id: 'g3',
        left: {
          kind: 'svg',
          value:
            '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="8,40 40,40 24,8" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="24" y1="8" x2="24" y2="40" stroke="var(--accent-primary)" stroke-width="2" stroke-dasharray="4 3"/></svg>',
          ariaLabel: 'trójkąt z zaznaczoną wysokością h i podstawą a',
        },
        right: { kind: 'math', value: '$P=\\frac{a\\cdot h}{2}$', ariaLabel: 'pole trójkąta' },
        hint: 'Pole trójkąta: połowa podstawy razy wysokość.',
      },
      {
        id: 'g4',
        left: {
          kind: 'svg',
          value:
            '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="12,40 8,12 36,8 40,36" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="12" y1="40" x2="40" y2="36" stroke="var(--accent-primary)" stroke-width="3"/></svg>',
          ariaLabel: 'równoległobok z zaznaczonym bokiem a',
        },
        right: { kind: 'math', value: '$P=a\\cdot h$', ariaLabel: 'pole równoległoboku' },
        hint: 'Pole równoległoboku: bok razy wysokość opuszczona na ten bok.',
      },
      {
        id: 'g5',
        left: {
          kind: 'svg',
          value:
            '<svg viewBox="0 0 48 48" width="48" height="48"><rect x="8" y="12" width="32" height="24" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="8" y1="12" x2="40" y2="12" stroke="var(--accent-primary)" stroke-width="3"/></svg>',
          ariaLabel: 'prostokąt z zaznaczonymi bokami a i b',
        },
        right: { kind: 'math', value: '$P=a\\cdot b$', ariaLabel: 'pole prostokąta' },
        hint: 'Pole prostokąta: iloczyn dwóch sąsiednich boków.',
      },
      {
        id: 'g6',
        left: {
          kind: 'svg',
          value:
            '<svg viewBox="0 0 48 48" width="48" height="48"><rect x="10" y="10" width="28" height="28" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="10" y1="10" x2="38" y2="38" stroke="var(--accent-primary)" stroke-width="2" stroke-dasharray="4 3"/></svg>',
          ariaLabel: 'kwadrat z zaznaczoną przekątną',
        },
        right: { kind: 'math', value: '$d=a\\sqrt{2}$', ariaLabel: 'przekątna kwadratu' },
        hint: 'Przekątna kwadratu: z Pitagorasa a razy pierwiastek z dwóch.',
      },
    ],
  },
};

export const gameMemoryAlgebra: MathGameDefinition = {
  id: 'game_memory_algebra',
  subjectId: 'math',
  name: 'Memory: Wyrażenia i Redukcja',
  shortDescription:
    'Dopasuj rozwinięte wyrażenia do postaci uproszczonej — bez zgadywania.',
  chapterIds: ['math_ch03'],
  engineType: 'memory_match',
  config: {
    gridPreset: '3x4',
    showTimer: true,
    pairs: [
      {
        id: 'a1',
        left: { kind: 'math', value: '$2(x-3)+4$', ariaLabel: 'dwa razy x minus trzy plus cztery' },
        right: { kind: 'math', value: '$2x-2$', ariaLabel: 'dwa iks minus dwa' },
        hint: 'Rozprowadź 2: 2x-6+4 = 2x-2.',
      },
      {
        id: 'a2',
        left: { kind: 'math', value: '$3x+5-x$', ariaLabel: 'trzy iks plus pięć minus iks' },
        right: { kind: 'math', value: '$2x+5$', ariaLabel: 'dwa iks plus pięć' },
        hint: '3x - x = 2x, a 5 zostaje.',
      },
      {
        id: 'a3',
        left: { kind: 'math', value: '$-(x-4)$', ariaLabel: 'minus nawias iks minus cztery' },
        right: { kind: 'math', value: '$-x+4$', ariaLabel: 'minus iks plus cztery' },
        hint: 'Minus przed nawiasem zmienia znaki obu wyrazów.',
      },
      {
        id: 'a4',
        left: { kind: 'math', value: '$(x+2)(x-2)$', ariaLabel: 'iloczyn sumy i różnicy' },
        right: { kind: 'math', value: '$x^2-4$', ariaLabel: 'iks kwadrat minus cztery' },
        hint: 'Wzór skróconego mnożenia: (a-b)(a+b) = a^2-b^2.',
      },
      {
        id: 'a5',
        left: { kind: 'math', value: '$5a-2a+3$', ariaLabel: 'pięć a minus dwa a plus trzy' },
        right: { kind: 'math', value: '$3a+3$', ariaLabel: 'trzy a plus trzy' },
        hint: 'Redukcja wyrazów podobnych: 5a-2a = 3a.',
      },
      {
        id: 'a6',
        left: { kind: 'math', value: '$x+x+x$', ariaLabel: 'iks plus iks plus iks' },
        right: { kind: 'math', value: '$3x$', ariaLabel: 'trzy iks' },
        hint: 'Trzy jednakowe wyrazy to jeden wyraz z współczynnikiem 3.',
      },
    ],
  },
};

export const MEMORY_GAMES: MathGameDefinition[] = [
  gameMemoryFractions,
  gameMemoryPowers,
  gameMemoryGeometry,
  gameMemoryAlgebra,
];
