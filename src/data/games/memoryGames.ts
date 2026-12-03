// src/data/games/memoryGames.ts
// Flagowa gra #2: Memory Matematyczne (`game_memory_e8`) z pulą 8 par na każdy
// z 7 działów E8 (`math_ch01..math_ch07`) oraz funkcją `buildMemoryConfigForChapter`.

import {
  ALL_MATH_CHAPTER_IDS,
  type MathChapterId,
  type MathGameDefinition,
  type MemoryMatchConfig,
} from '../../types/games';
import { createSeededRng, shuffleItems } from './shuffle';

type MemoryPair = MemoryMatchConfig['pairs'][number];

const CHAPTER_SET = new Set<string>(ALL_MATH_CHAPTER_IDS);

export const MEMORY_PAIRS_BY_CHAPTER: Record<MathChapterId, MemoryPair[]> = {
  math_ch01: [
    {
      id: 'ch01_p1',
      left: { kind: 'math', value: '$\\frac{3}{4}$', ariaLabel: 'trzy czwarte' },
      right: { kind: 'math', value: '$75\\%$', ariaLabel: 'siedemdziesiąt pięć procent' },
      hint: 'Trzy czwarte to 0,75, czyli 75%.',
    },
    {
      id: 'ch01_p2',
      left: { kind: 'math', value: '$\\frac{1}{8}$', ariaLabel: 'jedna ósma' },
      right: { kind: 'math', value: '$0{,}125$', ariaLabel: 'zero i sto dwadzieścia pięć tysięcznych' },
      hint: '1 : 8 = 0,125.',
    },
    {
      id: 'ch01_p3',
      left: { kind: 'math', value: '$\\frac{1}{5}$', ariaLabel: 'jedna piąta' },
      right: { kind: 'math', value: '$20\\%$', ariaLabel: 'dwadzieścia procent' },
      hint: 'Piąta część całości to 20%.',
    },
    {
      id: 'ch01_p4',
      left: { kind: 'math', value: '$\\frac{3}{5}$', ariaLabel: 'trzy piąte' },
      right: { kind: 'math', value: '$60\\%$', ariaLabel: 'sześćdziesiąt procent' },
      hint: 'Jedna piąta to 20%, więc trzy piąte to 60%.',
    },
    {
      id: 'ch01_p5',
      left: { kind: 'math', value: '$1{,}5\\text{ h}$', ariaLabel: 'półtorej godziny' },
      right: { kind: 'math', value: '$90\\text{ min}$', ariaLabel: 'dziewięćdziesiąt minut' },
      hint: '0,5 h to 30 min, więc 1,5 h = 90 min.',
    },
    {
      id: 'ch01_p6',
      left: { kind: 'math', value: '$\\text{NWD}(18, 24)$', ariaLabel: 'największy wspólny dzielnik 18 i 24' },
      right: { kind: 'math', value: '$6$', ariaLabel: 'sześć' },
      hint: 'Największa liczba dzieląca jednocześnie 18 i 24 to 6.',
    },
    {
      id: 'ch01_p7',
      left: { kind: 'math', value: '$\\text{NWW}(6, 8)$', ariaLabel: 'najmniejsza wspólna wielokrotność 6 i 8' },
      right: { kind: 'math', value: '$24$', ariaLabel: 'dwadzieścia cztery' },
      hint: 'Wielokrotności 8: 8, 16, 24 — pierwsza podzielna przez 6 to 24.',
    },
    {
      id: 'ch01_p8',
      left: { kind: 'math', value: '$0{,}4\\%$', ariaLabel: 'zero przecinek cztery procenta' },
      right: { kind: 'math', value: '$0{,}004$', ariaLabel: 'cztery tysięczne' },
      hint: 'Procent dzielimy przez 100, przesuwając przecinek o 2 miejsca w lewo.',
    },
  ],

  math_ch02: [
    {
      id: 'ch02_p1',
      left: { kind: 'math', value: '$2^5$', ariaLabel: 'dwa do piątej' },
      right: { kind: 'math', value: '$32$', ariaLabel: 'trzydzieści dwa' },
      hint: '2 · 2 · 2 · 2 · 2 = 32.',
    },
    {
      id: 'ch02_p2',
      left: { kind: 'math', value: '$\\sqrt{169}$', ariaLabel: 'pierwiastek ze 169' },
      right: { kind: 'math', value: '$13$', ariaLabel: 'trzynaście' },
      hint: '13 · 13 = 169.',
    },
    {
      id: 'ch02_p3',
      left: { kind: 'math', value: '$\\sqrt[3]{-8}$', ariaLabel: 'pierwiastek sześcienny z minus osiem' },
      right: { kind: 'math', value: '$-2$', ariaLabel: 'minus dwa' },
      hint: '(-2) · (-2) · (-2) = -8.',
    },
    {
      id: 'ch02_p4',
      left: { kind: 'math', value: '$5^0$', ariaLabel: 'pięć do zera' },
      right: { kind: 'math', value: '$1$', ariaLabel: 'jeden' },
      hint: 'Każda niezerowa liczba do potęgi 0 wynosi 1.',
    },
    {
      id: 'ch02_p5',
      left: { kind: 'math', value: '$3^{-2}$', ariaLabel: 'trzy do minus drugiej' },
      right: { kind: 'math', value: '$\\frac{1}{9}$', ariaLabel: 'jedna dziewiąta' },
      hint: 'Ujemny wykładnik odwraca liczbę: 1 / 3² = 1/9.',
    },
    {
      id: 'ch02_p6',
      left: { kind: 'math', value: '$\\sqrt{50}$', ariaLabel: 'pierwiastek z pięćdziesięciu' },
      right: { kind: 'math', value: '$5\\sqrt{2}$', ariaLabel: 'pięć pierwiastków z dwóch' },
      hint: '√50 = √(25 · 2) = 5√2.',
    },
    {
      id: 'ch02_p7',
      left: { kind: 'math', value: '$4{,}2 \\cdot 10^4$', ariaLabel: 'cztery i dwie dziesiąte razy dziesięć do czwartej' },
      right: { kind: 'math', value: '$42\\,000$', ariaLabel: 'czterdzieści dwa tysiące' },
      hint: 'Mnożenie przez 10⁴ przesuwa przecinek o 4 miejsca w prawo.',
    },
    {
      id: 'ch02_p8',
      left: { kind: 'math', value: '$(2^3)^2$', ariaLabel: 'dwa do trzeciej do kwadratu' },
      right: { kind: 'math', value: '$64$', ariaLabel: 'sześćdziesiąt cztery' },
      hint: 'Potęgowanie potęgi mnoży wykładniki: 2⁶ = 64.',
    },
  ],

  math_ch03: [
    {
      id: 'ch03_p1',
      left: { kind: 'math', value: '$2(x-3)+4$', ariaLabel: 'dwa razy nawias x minus trzy plus cztery' },
      right: { kind: 'math', value: '$2x-2$', ariaLabel: 'dwa x minus dwa' },
      hint: 'Rozprowadzamy 2: 2x - 6 + 4 = 2x - 2.',
    },
    {
      id: 'ch03_p2',
      left: { kind: 'math', value: '$3x+5-x$', ariaLabel: 'trzy x plus pięć minus x' },
      right: { kind: 'math', value: '$2x+5$', ariaLabel: 'dwa x plus pięć' },
      hint: 'Redukujemy wyrazy z x: 3x - x = 2x.',
    },
    {
      id: 'ch03_p3',
      left: { kind: 'math', value: '$-(x-4)$', ariaLabel: 'minus nawias x minus cztery' },
      right: { kind: 'math', value: '$-x+4$', ariaLabel: 'minus x plus cztery' },
      hint: 'Minus przed nawiasem zmienia znaki na przeciwne.',
    },
    {
      id: 'ch03_p4',
      left: { kind: 'math', value: '$(x+2)(x-2)$', ariaLabel: 'iloczyn sumy i różnicy x i dwóch' },
      right: { kind: 'math', value: '$x^2-4$', ariaLabel: 'x kwadrat minus cztery' },
      hint: 'Wzór skróconego mnożenia: (a+b)(a-b) = a² - b².',
    },
    {
      id: 'ch03_p5',
      left: { kind: 'math', value: '$3x - 6 = 9$', ariaLabel: 'równanie trzy x minus sześć równa się dziewięć' },
      right: { kind: 'math', value: '$x = 5$', ariaLabel: 'x równe pięć' },
      hint: '3x = 15, więc x = 5.',
    },
    {
      id: 'ch03_p6',
      left: { kind: 'text', value: 'Cena po rabacie $15\\%$', ariaLabel: 'cena x po rabacie 15 procent' },
      right: { kind: 'math', value: '$0{,}85x$', ariaLabel: 'zero osiemdziesiąt pięć x' },
      hint: 'Po odjęciu 15% zostaje 85% ceny, czyli 0,85x.',
    },
    {
      id: 'ch03_p7',
      left: { kind: 'math', value: '$\\frac{x}{4} = 3$', ariaLabel: 'x przez cztery równa się trzy' },
      right: { kind: 'math', value: '$x = 12$', ariaLabel: 'x równe dwanaście' },
      hint: 'Mnożymy obie strony przez 4: x = 12.',
    },
    {
      id: 'ch03_p8',
      left: { kind: 'math', value: '$5a-2a+3$', ariaLabel: 'pięć a minus dwa a plus trzy' },
      right: { kind: 'math', value: '$3a+3$', ariaLabel: 'trzy a plus trzy' },
      hint: '5a - 2a = 3a.',
    },
  ],

  math_ch04: [
    {
      id: 'ch04_p1',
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
      id: 'ch04_p2',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="10,38 10,12 38,38" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><rect x="10" y="32" width="6" height="6" fill="none" stroke="var(--accent-primary)" stroke-width="2"/></svg>',
        ariaLabel: 'trójkąt prostokątny z zaznaczonym kątem prostym',
      },
      right: { kind: 'math', value: '$a^2+b^2=c^2$', ariaLabel: 'twierdzenie Pitagorasa' },
      hint: 'Suma kwadratów przyprostokątnych równa się kwadratowi przeciwprostokątnej.',
    },
    {
      id: 'ch04_p3',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="24,8 40,38 8,38" fill="var(--info)" fill-opacity="0.2" stroke="var(--text-secondary)" stroke-width="2"/><circle cx="24" cy="18" r="2" fill="var(--accent-primary)"/></svg>',
        ariaLabel: 'trójkąt równoboczny o boku a',
      },
      right: { kind: 'math', value: '$h=\\frac{a\\sqrt{3}}{2}$', ariaLabel: 'wysokość trójkąta równobocznego' },
      hint: 'Wysokość trójkąta równobocznego o boku a to a√3 / 2.',
    },
    {
      id: 'ch04_p4',
      left: { kind: 'text', value: 'Kąty przyległe', ariaLabel: 'kąty przyległe' },
      right: { kind: 'math', value: '$\\alpha+\\beta=180^\\circ$', ariaLabel: 'suma sto osiemdziesiąt stopni' },
      hint: 'Kąty przyległe tworzą razem kąt półpełny (180°).',
    },
    {
      id: 'ch04_p5',
      left: { kind: 'text', value: 'Kąty wierzchołkowe', ariaLabel: 'kąty wierzchołkowe' },
      right: { kind: 'math', value: '$\\alpha=\\beta$', ariaLabel: 'kąty są równe' },
      hint: 'Kąty wierzchołkowe powstałe z przecięcia dwóch prostych są równe.',
    },
    {
      id: 'ch04_p6',
      left: { kind: 'math', value: 'Trójkąt $3, 4, c$', ariaLabel: 'trójkąt prostokątny o przyprostokątnych 3 i 4' },
      right: { kind: 'math', value: '$c = 5$', ariaLabel: 'przeciwprostokątna równa 5' },
      hint: 'Klasyczna trójka pitagorejska: 3² + 4² = 25 = 5².',
    },
    {
      id: 'ch04_p7',
      left: { kind: 'math', value: 'Trójkąt $5, 12, c$', ariaLabel: 'trójkąt prostokątny o przyprostokątnych 5 i 12' },
      right: { kind: 'math', value: '$c = 13$', ariaLabel: 'przeciwprostokątna równa 13' },
      hint: '5² + 12² = 25 + 144 = 169 = 13².',
    },
    {
      id: 'ch04_p8',
      left: { kind: 'math', value: 'Kąty $30^\\circ, 60^\\circ, 90^\\circ$', ariaLabel: 'trójkąt o kątach 30, 60 i 90 stopni' },
      right: { kind: 'math', value: '$a,\\ a\\sqrt{3},\\ 2a$', ariaLabel: 'proporcje boków a, a pierwiastek z 3, 2a' },
      hint: 'Naprzeciw 30° leży a, naprzeciw 60° leży a√3, a przeciwprostokątna to 2a.',
    },
  ],

  math_ch05: [
    {
      id: 'ch05_p1',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="10,38 14,14 44,14 40,38" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="14" y1="14" x2="44" y2="14" stroke="var(--accent-primary)" stroke-width="3"/></svg>',
        ariaLabel: 'trapez z zaznaczonymi podstawami a i b',
      },
      right: { kind: 'math', value: '$P=\\frac{(a+b)\\cdot h}{2}$', ariaLabel: 'pole trapezu' },
      hint: 'Pole trapezu: średnia arytmetyczna podstaw razy wysokość.',
    },
    {
      id: 'ch05_p2',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="24,6 42,24 24,42 6,24" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="6" y1="24" x2="42" y2="24" stroke="var(--accent-primary)" stroke-width="2"/><line x1="24" y1="6" x2="24" y2="42" stroke="var(--accent-primary)" stroke-width="2"/></svg>',
        ariaLabel: 'romb z przekątnymi e i f',
      },
      right: { kind: 'math', value: '$P=\\frac{e\\cdot f}{2}$', ariaLabel: 'pole rombu z przekątnych' },
      hint: 'Pole rombu: połowa iloczynu długości przekątnych.',
    },
    {
      id: 'ch05_p3',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><rect x="10" y="10" width="28" height="28" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="10" y1="10" x2="38" y2="38" stroke="var(--accent-primary)" stroke-width="2" stroke-dasharray="4 3"/></svg>',
        ariaLabel: 'kwadrat z zaznaczoną przekątną',
      },
      right: { kind: 'math', value: '$d=a\\sqrt{2}$', ariaLabel: 'przekątna kwadratu' },
      hint: 'Przekątna kwadratu o boku a ma długość a√2.',
    },
    {
      id: 'ch05_p4',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="12,38 8,12 36,10 40,36" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--text-secondary)" stroke-width="2"/><line x1="12" y1="38" x2="40" y2="36" stroke="var(--accent-primary)" stroke-width="3"/></svg>',
        ariaLabel: 'równoległobok z podstawą a',
      },
      right: { kind: 'math', value: '$P=a\\cdot h$', ariaLabel: 'pole równoległoboku' },
      hint: 'Pole równoległoboku to iloczyn boku i wysokości opuszczonej na ten bok.',
    },
    {
      id: 'ch05_p5',
      left: { kind: 'math', value: 'Środek $A(0,0), B(6,4)$', ariaLabel: 'środek odcinka o końcach 0,0 i 6,4' },
      right: { kind: 'math', value: '$S=(3, 2)$', ariaLabel: 'punkt 3 i 2' },
      hint: 'Średnia współrzędnych: (0+6)/2 = 3 oraz (0+4)/2 = 2.',
    },
    {
      id: 'ch05_p6',
      left: { kind: 'math', value: 'Symetria $(4,-5)$ wzgl. $OX$', ariaLabel: 'punkt symetryczny do 4 i minus 5 względem osi OX' },
      right: { kind: 'math', value: '$(4, 5)$', ariaLabel: 'punkt 4 i 5' },
      hint: 'Odbicie względem osi OX zmienia znak drugiej współrzędnej (y).',
    },
    {
      id: 'ch05_p7',
      left: { kind: 'math', value: 'Odcinek $(0,0)$ do $(3,4)$', ariaLabel: 'długość odcinka od początku układu do 3 i 4' },
      right: { kind: 'math', value: '$d = 5$', ariaLabel: 'długość równa 5' },
      hint: '√(3² + 4²) = √25 = 5.',
    },
    {
      id: 'ch05_p8',
      left: { kind: 'text', value: 'Suma kątów czworokąta', ariaLabel: 'suma kątów wewnętrznych czworokąta' },
      right: { kind: 'math', value: '$360^\\circ$', ariaLabel: 'trzysta sześćdziesiąt stopni' },
      hint: 'Każdy czworokąt można podzielić przekątną na 2 trójkąty (2 · 180° = 360°).',
    },
  ],

  math_ch06: [
    {
      id: 'ch06_p1',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><rect x="10" y="16" width="20" height="20" fill="var(--accent-primary)" fill-opacity="0.22" stroke="var(--text-secondary)" stroke-width="2"/><polygon points="10,16 18,8 38,8 30,16" fill="var(--accent-primary)" fill-opacity="0.35" stroke="var(--text-secondary)" stroke-width="2"/><polygon points="30,16 38,8 38,28 30,36" fill="var(--accent-primary)" fill-opacity="0.15" stroke="var(--text-secondary)" stroke-width="2"/></svg>',
        ariaLabel: 'sześcian o krawędzi a',
      },
      right: { kind: 'math', value: '$V = a^3$', ariaLabel: 'objętość sześcianu' },
      hint: 'Objętość sześcianu to sześcian długości jego krawędzi.',
    },
    {
      id: 'ch06_p2',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="8,36 24,42 40,36 24,8" fill="var(--info)" fill-opacity="0.22" stroke="var(--text-secondary)" stroke-width="2"/><line x1="24" y1="8" x2="24" y2="34" stroke="var(--accent-primary)" stroke-width="2" stroke-dasharray="3 3"/></svg>',
        ariaLabel: 'ostrosłup z wysokością H',
      },
      right: { kind: 'math', value: '$V=\\frac{1}{3}P_p\\cdot H$', ariaLabel: 'objętość ostrosłupa' },
      hint: 'Objętość ostrosłupa to jedna trzecia pola podstawy razy wysokość.',
    },
    {
      id: 'ch06_p3',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="14,12 34,12 38,34 10,34" fill="var(--accent-primary)" fill-opacity="0.18" stroke="var(--text-secondary)" stroke-width="2"/><line x1="14" y1="12" x2="38" y2="34" stroke="var(--accent-primary)" stroke-width="2.5"/></svg>',
        ariaLabel: 'przekątna sześcianu',
      },
      right: { kind: 'math', value: '$D = a\\sqrt{3}$', ariaLabel: 'przekątna sześcianu a pierwiastek z trzech' },
      hint: 'Przekątna sześcianu ma długość a√3 (ściany ma a√2).',
    },
    {
      id: 'ch06_p4',
      left: { kind: 'text', value: 'Krawędzie sześcianu', ariaLabel: 'liczba krawędzi sześcianu' },
      right: { kind: 'math', value: '$12$', ariaLabel: 'dwanaście' },
      hint: '4 krawędzie w dolnej podstawie, 4 w górnej i 4 boczne = 12.',
    },
    {
      id: 'ch06_p5',
      left: { kind: 'text', value: 'Ściany graniastosłupa $n$-kątnego', ariaLabel: 'liczba ścian graniastosłupa o podstawie n-kąta' },
      right: { kind: 'math', value: '$n + 2$', ariaLabel: 'n plus dwa' },
      hint: 'n ścian bocznych oraz 2 podstawy dają razem n + 2 ściany.',
    },
    {
      id: 'ch06_p6',
      left: { kind: 'text', value: 'Wierzchołki ostrosłupa $n$-kątnego', ariaLabel: 'liczba wierzchołków ostrosłupa o podstawie n-kąta' },
      right: { kind: 'math', value: '$n + 1$', ariaLabel: 'n plus jeden' },
      hint: 'n wierzchołków podstawy plus wierzchołek ostrosłupa.',
    },
    {
      id: 'ch06_p7',
      left: { kind: 'math', value: 'Pole całkowite sześcianu', ariaLabel: 'wzór na pole całkowite sześcianu' },
      right: { kind: 'math', value: '$P_c = 6a^2$', ariaLabel: 'sześć a kwadrat' },
      hint: 'Sześcian składa się z 6 przystających kwadratów o polu a².',
    },
    {
      id: 'ch06_p8',
      left: { kind: 'math', value: '$1\\text{ dm}^3$', ariaLabel: 'jeden decymetr sześcienny' },
      right: { kind: 'math', value: '$1\\text{ litr}$', ariaLabel: 'jeden litr' },
      hint: '1 dm³ mieści dokładnie 1 litr cieczy.',
    },
  ],

  math_ch07: [
    {
      id: 'ch07_p1',
      left: { kind: 'math', value: 'Średnia $4, 8, 12$', ariaLabel: 'średnia arytmetyczna liczb 4, 8 i 12' },
      right: { kind: 'math', value: '$8$', ariaLabel: 'osiem' },
      hint: '(4 + 8 + 12) : 3 = 24 : 3 = 8.',
    },
    {
      id: 'ch07_p2',
      left: { kind: 'math', value: 'Mediana $2, 7, 3, 9, 4$', ariaLabel: 'mediana zestawu liczb 2, 7, 3, 9, 4' },
      right: { kind: 'math', value: '$4$', ariaLabel: 'cztery' },
      hint: 'Po uporządkowaniu (2, 3, 4, 7, 9) środkowa wartość to 4.',
    },
    {
      id: 'ch07_p3',
      left: { kind: 'text', value: 'Parzyste oczka na kostce', ariaLabel: 'prawdopodobieństwo parzystej liczby oczek na kostce' },
      right: { kind: 'math', value: '$\\frac{1}{2}$', ariaLabel: 'jedna druga' },
      hint: 'Są 3 parzyste wyniki (2, 4, 6) spośród 6 możliwych.',
    },
    {
      id: 'ch07_p4',
      left: { kind: 'text', value: 'Orzeł przy rzucie monetą', ariaLabel: 'prawdopodobieństwo wyrzucenia orła' },
      right: { kind: 'math', value: '$50\\%$', ariaLabel: 'pięćdziesiąt procent' },
      hint: '1 sprzyjający wynik z 2 możliwych to 1/2 = 50%.',
    },
    {
      id: 'ch07_p5',
      left: { kind: 'text', value: 'Rzut dwiema kostkami $|\\Omega|$', ariaLabel: 'liczba wszystkich wyników rzutu dwiema kostkami' },
      right: { kind: 'math', value: '$36$', ariaLabel: 'trzydzieści sześć' },
      hint: '6 wyników na pierwszej kostce × 6 na drugiej = 36 par.',
    },
    {
      id: 'ch07_p6',
      left: { kind: 'text', value: 'Zdarzenie pewne', ariaLabel: 'prawdopodobieństwo zdarzenia pewnego' },
      right: { kind: 'math', value: '$P(A) = 1$', ariaLabel: 'prawdopodobieństwo równe jeden' },
      hint: 'Zdarzenie pewne zachodzi zawsze, więc jego szansa to 1.',
    },
    {
      id: 'ch07_p7',
      left: { kind: 'text', value: '3 białe i 7 czarnych kul', ariaLabel: 'szansa wylosowania kuli białej spośród 3 białych i 7 czarnych' },
      right: { kind: 'math', value: '$0{,}3$', ariaLabel: 'zero przecinek trzy' },
      hint: 'Wszystkich kul jest 10, więc 3 / 10 = 0,3.',
    },
    {
      id: 'ch07_p8',
      left: { kind: 'math', value: 'Kąt kołowy dla $25\\%$', ariaLabel: 'kąt na diagramie kołowym dla 25 procent' },
      right: { kind: 'math', value: '$90^\\circ$', ariaLabel: 'dziewięćdziesiąt stopni' },
      hint: '25% z pełnego kąta 360° to jedna czwarta, czyli 90°.',
    },
  ],
};

function isMathChapterId(value: string | null | undefined): value is MathChapterId {
  return Boolean(value && CHAPTER_SET.has(value));
}

/**
 * Buduje konfigurację Memory `3×4` (6 par) dla konkretnego działu lub
 * przekrojowego Miksu E8 (maksymalnie 1 para z każdego działu).
 */
export function buildMemoryConfigForChapter(
  chapterId?: string | null,
  rng: () => number = Math.random
): MemoryMatchConfig {
  if (isMathChapterId(chapterId)) {
    const pairs = shuffleItems(MEMORY_PAIRS_BY_CHAPTER[chapterId], rng).slice(0, 6);
    return {
      gridPreset: '3x4',
      showTimer: true,
      pairs,
    };
  }

  const chosenChapters = shuffleItems(ALL_MATH_CHAPTER_IDS, rng).slice(0, 6);
  const mixPairs: MemoryPair[] = chosenChapters.map((ch) => {
    const pool = MEMORY_PAIRS_BY_CHAPTER[ch];
    const index = Math.floor(rng() * pool.length);
    return pool[index];
  });

  return {
    gridPreset: '3x4',
    showTimer: true,
    pairs: mixPairs,
  };
}

export const GAME_MEMORY_E8: Extract<
  MathGameDefinition,
  { engineType: 'memory_match' }
> = {
  id: 'game_memory_e8',
  subjectId: 'math',
  name: 'Memory Matematyczne',
  shortDescription:
    'Odsłaniaj pary 3D: łącz równoważne zapisy, wzory figur i wartości ze wszystkich 7 działów.',
  chapterIds: [...ALL_MATH_CHAPTER_IDS],
  engineType: 'memory_match',
  config: buildMemoryConfigForChapter(null, createSeededRng(202701)),
};
