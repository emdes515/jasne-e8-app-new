// src/data/games/memoryGames.ts
// Flagowa gra #2: Memory Matematyczne (`game_memory_e8`) z pulą 8 par na każdy
// z 7 działów E8 (`math_ch01..math_ch07`) oraz funkcją `buildMemoryConfigForChapter`.

import {
  ALL_MATH_CHAPTER_IDS,
  type MathChapterId,
  type MathGameDefinition,
  type MemoryMatchConfig,
} from '../../types/games';
import { createSeededRng, shuffleItems, takeWithoutConflicts } from './shuffle';
import { GAME_DIFFICULTY_PROFILES, memoryPresetFor, type GameDifficulty } from './difficulty';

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
      // W Miksie „przyprostokątne 5 i 12” też pasowałyby do karty 13.
      conflictKey: 'value-13',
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
      // W Miksie „zdarzenie pewne” też pasowałoby do karty 1.
      conflictKey: 'value-1',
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
      left: { kind: 'math', value: '$3x - 6 = 15$', ariaLabel: 'równanie trzy x minus sześć równa się piętnaście' },
      right: { kind: 'math', value: '$x = 7$', ariaLabel: 'x równe siedem' },
      hint: '3x = 21, więc x = 7.',
    },
    {
      id: 'ch03_p6',
      left: { kind: 'text', value: 'Cena po rabacie $15\\%$', ariaLabel: 'cena x po rabacie 15 procent' },
      right: { kind: 'math', value: '$0{,}85x$', ariaLabel: 'zero osiemdziesiąt pięć x' },
      hint: 'Po odjęciu 15% zostaje 85% ceny, czyli 0,85x.',
    },
    {
      id: 'ch03_p7',
      left: { kind: 'math', value: '$\\frac{x}{3} = 9$', ariaLabel: 'x przez trzy równa się dziewięć' },
      right: { kind: 'math', value: '$x = 27$', ariaLabel: 'x równe dwadzieścia siedem' },
      hint: 'Mnożymy obie strony przez 3: x = 27.',
    },
    {
      id: 'ch03_p8',
      left: { kind: 'math', value: '$5a-2a+3$', ariaLabel: 'pięć a minus dwa a plus trzy' },
      right: { kind: 'math', value: '$3a+3$', ariaLabel: 'trzy a plus trzy' },
      hint: '5a - 2a = 3a.',
    },
  ],

  // Bez ogólnych wzorów (P = a·h/2, a² + b² = c²): pasowałyby też do każdego innego trójkąta w dziale.
  math_ch04: [
    {
      id: 'ch04_p1',
      left: { kind: 'math', value: 'Pole trójkąta: $a = 9$, $h = 4$', ariaLabel: 'pole trójkąta o podstawie 9 i wysokości 4' },
      right: { kind: 'math', value: '$P = 18$', ariaLabel: 'pole równe 18' },
      hint: 'P = a · h / 2 = 9 · 4 / 2 = 18.',
    },
    {
      id: 'ch04_p2',
      left: { kind: 'math', value: 'Trójkąt o bokach $2, 3, 6$', ariaLabel: 'trójkąt o bokach 2, 3 i 6' },
      right: { kind: 'text', value: 'Nie istnieje', ariaLabel: 'taki trójkąt nie istnieje' },
      hint: 'Najdłuższy bok musi być krótszy od sumy dwóch pozostałych, a 2 + 3 < 6.',
    },
    {
      id: 'ch04_p3',
      left: {
        kind: 'svg',
        value:
          '<svg viewBox="0 0 48 48" width="48" height="48"><polygon points="24,8 40,38 8,38" fill="var(--info)" fill-opacity="0.2" stroke="var(--text-secondary)" stroke-width="2"/><line x1="24" y1="8" x2="24" y2="38" stroke="var(--accent-primary)" stroke-width="2" stroke-dasharray="4 3"/></svg>',
        ariaLabel: 'trójkąt równoboczny o boku a z zaznaczoną wysokością',
      },
      right: { kind: 'math', value: '$h=\\frac{a\\sqrt{3}}{2}$', ariaLabel: 'wysokość trójkąta równobocznego' },
      hint: 'Wysokość trójkąta równobocznego o boku a to a√3 / 2.',
    },
    {
      id: 'ch04_p4',
      left: { kind: 'math', value: 'Kąt przyległy do $40^\\circ$', ariaLabel: 'kąt przyległy do kąta 40 stopni' },
      right: { kind: 'math', value: '$140^\\circ$', ariaLabel: 'sto czterdzieści stopni' },
      hint: 'Kąty przyległe dają razem 180°: 180° − 40° = 140°.',
    },
    {
      id: 'ch04_p5',
      left: { kind: 'math', value: 'Trzeci kąt: $50^\\circ$ i $60^\\circ$', ariaLabel: 'trzeci kąt trójkąta, gdy dwa mają 50 i 60 stopni' },
      right: { kind: 'math', value: '$70^\\circ$', ariaLabel: 'siedemdziesiąt stopni' },
      hint: 'Suma kątów trójkąta to 180°: 180° − 50° − 60° = 70°.',
    },
    {
      id: 'ch04_p6',
      left: { kind: 'math', value: 'Przyprostokątne $3$ i $4$', ariaLabel: 'trójkąt prostokątny o przyprostokątnych 3 i 4' },
      right: { kind: 'math', value: '$c = 5$', ariaLabel: 'przeciwprostokątna równa 5' },
      hint: 'Klasyczna trójka pitagorejska: 3² + 4² = 25 = 5².',
    },
    {
      id: 'ch04_p7',
      left: { kind: 'math', value: 'Przyprostokątne $5$ i $12$', ariaLabel: 'trójkąt prostokątny o przyprostokątnych 5 i 12' },
      right: { kind: 'math', value: '$c = 13$', ariaLabel: 'przeciwprostokątna równa 13' },
      hint: '5² + 12² = 25 + 144 = 169 = 13².',
      conflictKey: 'value-13',
    },
    {
      id: 'ch04_p8',
      left: { kind: 'math', value: 'Kąty $30^\\circ, 60^\\circ, 90^\\circ$', ariaLabel: 'trójkąt o kątach 30, 60 i 90 stopni' },
      right: { kind: 'math', value: '$a,\\ a\\sqrt{3},\\ 2a$', ariaLabel: 'proporcje boków a, a pierwiastek z 3, 2a' },
      hint: 'Naprzeciw 30° leży a, naprzeciw 60° leży a√3, a przeciwprostokątna to 2a.',
    },
  ],

  // Pola na liczbach, nie ogólne wzory: kwadrat jest też rombem, równoległobokiem i trapezem,
  // więc wzór „P = a·h” czy „P = e·f/2” pasowałby do kilku figur naraz.
  math_ch05: [
    {
      id: 'ch05_p1',
      left: { kind: 'math', value: 'Trapez: $a = 6$, $b = 4$, $h = 3$', ariaLabel: 'trapez o podstawach 6 i 4 oraz wysokości 3' },
      right: { kind: 'math', value: '$P = 15$', ariaLabel: 'pole równe 15' },
      hint: 'P = (a + b) · h / 2 = (6 + 4) · 3 / 2 = 15.',
    },
    {
      id: 'ch05_p2',
      left: { kind: 'math', value: 'Romb o przekątnych $6$ i $10$', ariaLabel: 'romb o przekątnych 6 i 10' },
      right: { kind: 'math', value: '$P = 30$', ariaLabel: 'pole równe 30' },
      hint: 'Pole rombu to połowa iloczynu przekątnych: 6 · 10 / 2 = 30.',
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
      left: { kind: 'math', value: 'Równoległobok: $a = 7$, $h = 4$', ariaLabel: 'równoległobok o boku 7 i wysokości 4 opuszczonej na ten bok' },
      right: { kind: 'math', value: '$P = 28$', ariaLabel: 'pole równe 28' },
      hint: 'Pole równoległoboku to bok razy wysokość opuszczona na ten bok: 7 · 4 = 28.',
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
      left: { kind: 'math', value: 'Odcinek $(0,0)$ do $(6,8)$', ariaLabel: 'długość odcinka od początku układu do 6 i 8' },
      right: { kind: 'math', value: '$d = 10$', ariaLabel: 'długość równa 10' },
      hint: '√(6² + 8²) = √100 = 10.',
    },
    {
      id: 'ch05_p8',
      left: { kind: 'text', value: 'Suma kątów czworokąta', ariaLabel: 'suma kątów wewnętrznych czworokąta' },
      right: { kind: 'math', value: '$360^\\circ$', ariaLabel: 'trzysta sześćdziesiąt stopni' },
      hint: 'Każdy czworokąt można podzielić przekątną na 2 trójkąty (2 · 180° = 360°).',
    },
  ],

  // Sam rysunek sześcianu pasowałby do V = a³, 6a², a√3 i 12 krawędzi — rysunek zostaje tylko
  // przy przekątnej, którą wyróżnia.
  math_ch06: [
    {
      id: 'ch06_p1',
      left: { kind: 'text', value: 'Objętość sześcianu', ariaLabel: 'objętość sześcianu o krawędzi a' },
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
          '<svg viewBox="0 0 48 48" width="48" height="48"><rect x="10" y="16" width="20" height="20" fill="var(--accent-primary)" fill-opacity="0.18" stroke="var(--text-secondary)" stroke-width="2"/><polygon points="10,16 18,8 38,8 30,16" fill="var(--accent-primary)" fill-opacity="0.28" stroke="var(--text-secondary)" stroke-width="2"/><polygon points="30,16 38,8 38,28 30,36" fill="var(--accent-primary)" fill-opacity="0.12" stroke="var(--text-secondary)" stroke-width="2"/><line x1="10" y1="36" x2="38" y2="8" stroke="var(--accent-primary)" stroke-width="2.5"/></svg>',
        ariaLabel: 'sześcian o krawędzi a z zaznaczoną przekątną sześcianu',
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
      // Nie „parzyste oczka” (½): pasowałoby też do karty 50% przy orle.
      left: { kind: 'text', value: 'Szóstka na kostce', ariaLabel: 'prawdopodobieństwo wyrzucenia szóstki na kostce' },
      right: { kind: 'math', value: '$\\frac{1}{6}$', ariaLabel: 'jedna szósta' },
      hint: 'Jeden sprzyjający wynik (6) spośród 6 możliwych.',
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
      conflictKey: 'value-1',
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
  rng: () => number = Math.random,
  difficulty: GameDifficulty = 'medium'
): MemoryMatchConfig {
  const { gridPreset, pairCount } = memoryPresetFor(difficulty, 8);
  const mismatchDelayMs = GAME_DIFFICULTY_PROFILES[difficulty].memoryMismatchMs;
  if (isMathChapterId(chapterId)) {
    const pairs = takeWithoutConflicts(shuffleItems(MEMORY_PAIRS_BY_CHAPTER[chapterId], rng), pairCount);
    return {
      gridPreset,
      showTimer: true,
      mismatchDelayMs,
      pairs,
    };
  }

  const used = new Set<string>();
  const chosenChapters = shuffleItems(ALL_MATH_CHAPTER_IDS, rng).slice(0, pairCount);
  const mixPairs: MemoryPair[] = chosenChapters.flatMap((ch) => {
    const pool = MEMORY_PAIRS_BY_CHAPTER[ch];
    const start = Math.floor(rng() * pool.length);
    // Od wylosowanej pary w kolejności — pierwsza, która nie koliduje z już wybranymi.
    const rotated = pool.map((_, k) => pool[(start + k) % pool.length]);
    return takeWithoutConflicts(rotated, 1, used);
  });
  // 4×4 potrzebuje 8 par, a działów jest 7 — dobieramy resztę z całej puli.
  if (mixPairs.length < pairCount) {
    const rest = ALL_MATH_CHAPTER_IDS.flatMap((ch) => MEMORY_PAIRS_BY_CHAPTER[ch]).filter(
      (pair) => !mixPairs.includes(pair)
    );
    mixPairs.push(...takeWithoutConflicts(shuffleItems(rest, rng), pairCount - mixPairs.length, used));
  }

  return {
    gridPreset,
    showTimer: true,
    mismatchDelayMs,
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
