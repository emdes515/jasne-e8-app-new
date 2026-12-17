// src/data/games/blitzGames.ts
// Flagowa gra #3: Błyskawica E8 (`game_blitz_e8`) z pulą 10 kart na każdy
// z 7 działów E8 (`math_ch01..math_ch07`) oraz funkcją `buildBlitzConfigForChapter`.

import {
  ALL_MATH_CHAPTER_IDS,
  type MathChapterId,
  type MathGameDefinition,
  type SpeedSwipeConfig,
} from '../../types/games';
import { createSeededRng, shuffleItems } from './shuffle';
import { GAME_DIFFICULTY_PROFILES, type GameDifficulty } from './difficulty';

type BlitzCard = SpeedSwipeConfig['cards'][number];

const CHAPTER_SET = new Set<string>(ALL_MATH_CHAPTER_IDS);

export const BLITZ_CARDS_BY_CHAPTER: Record<MathChapterId, BlitzCard[]> = {
  math_ch01: [
    {
      id: 'b_ch01_1',
      prompt: 'Czy to prawda?',
      formula: '0{,}2\\%=0{,}002',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Procent to setna część: 0,2% = 0,2 / 100 = 0,002.',
    },
    {
      id: 'b_ch01_2',
      prompt: 'Czy to prawda?',
      formula: '\\frac{1}{2}+\\frac{1}{3}=\\frac{2}{5}',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Ułamki dodajesz po sprowadzeniu do wspólnego mianownika: 5/6.',
    },
    {
      id: 'b_ch01_3',
      prompt: 'Cena wzrosła o $20\\%$, a potem spadła o $20\\%$. Czy wróciła do początkowej?',
      leftChoice: 'Tak, równa',
      rightChoice: 'Nie, niższa',
      correctSide: 'right',
      trapNote: 'Drugi procent liczysz od większej ceny: 100 → 120 → 96.',
    },
    {
      id: 'b_ch01_4',
      prompt: 'Co jest większe: $25\\%$ z $60$ czy $60\\%$ z $25$?',
      leftChoice: '25% z 60',
      middleChoice: 'Równe',
      rightChoice: '60% z 25',
      correctSide: 'middle',
      trapNote: 'Procenty są przemienne: 0,25 · 60 = 0,6 · 25 = 15.',
    },
    {
      id: 'b_ch01_5',
      prompt: 'Czy liczba $234$ dzieli się przez $9$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Suma cyfr 2 + 3 + 4 = 9 dzieli się przez 9.',
    },
    {
      id: 'b_ch01_6',
      prompt: 'Co jest większe: $\\frac{3}{4}$ czy $0{,}7$?',
      leftChoice: '3/4',
      middleChoice: 'Równe',
      rightChoice: '0,7',
      correctSide: 'left',
      trapNote: '3/4 = 0,75, a 0,75 > 0,70.',
    },
    {
      id: 'b_ch01_7',
      prompt: 'Czy to prawda?',
      formula: '25\\%\\text{ z }80=20',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: '25% to jedna czwarta, a 80 : 4 = 20.',
    },
    {
      id: 'b_ch01_8',
      prompt: 'Pociąg jedzie $90\\text{ km/h}$ przez $20\\text{ min}$. Czy pokona $30\\text{ km}$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: '20 min to 1/3 godziny, więc 90 : 3 = 30 km.',
    },
    {
      id: 'b_ch01_9',
      prompt: 'Czy $1$ jest liczbą pierwszą?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Liczba pierwsza ma dokładnie dwa dzielniki (1 i siebie), a 1 ma tylko jeden.',
    },
    {
      id: 'b_ch01_10',
      prompt: 'Czy to prawda?',
      formula: '|-7|=-7',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Wartość bezwzględna nigdy nie jest ujemna: |-7| = 7.',
    },
  ],

  math_ch02: [
    {
      id: 'b_ch02_1',
      prompt: 'Czy to prawda?',
      formula: '\\sqrt{9+16}=7',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Pierwiastek nie rozdziela się na sumę: √25 = 5, nie 3 + 4.',
    },
    {
      id: 'b_ch02_2',
      prompt: 'Czy to prawda?',
      formula: '(-2)^4=-16',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Parzysta potęga liczby ujemnej daje wynik dodatni: 16.',
    },
    {
      id: 'b_ch02_3',
      prompt: 'Czy to prawda?',
      formula: '2^3\\cdot 2^4=2^{12}',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Przy mnożeniu potęg o tej samej podstawie wykładniki dodajemy: 2⁷.',
    },
    {
      id: 'b_ch02_4',
      prompt: 'Co jest większe: $2^6$ czy $4^3$?',
      leftChoice: '2⁶',
      middleChoice: 'Równe',
      rightChoice: '4³',
      correctSide: 'middle',
      trapNote: '4³ = (2²)³ = 2⁶ = 64 — obie liczby są równe.',
    },
    {
      id: 'b_ch02_5',
      prompt: 'Czy to prawda?',
      formula: '7^0=1',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Każda liczba różna od zera do potęgi zerowej wynosi 1.',
    },
    {
      id: 'b_ch02_6',
      prompt: 'Czy to prawda?',
      formula: '\\sqrt{18}=3\\sqrt{2}',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: '√18 = √(9 · 2) = 3√2.',
    },
    {
      id: 'b_ch02_7',
      prompt: 'Czy zapis $12 \\cdot 10^5$ jest w notacji wykładniczej?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Współczynnik przed 10^n musi być z przedziału [1; 10), więc powinno być 1,2 · 10⁶.',
    },
    {
      id: 'b_ch02_8',
      prompt: 'Czy to prawda?',
      formula: '\\sqrt[3]{-27}=-3',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: '(-3) · (-3) · (-3) = -27.',
    },
    {
      id: 'b_ch02_9',
      prompt: 'Co jest większe: $\\sqrt{10}$ czy $3$?',
      leftChoice: '√10',
      middleChoice: 'Równe',
      rightChoice: '3',
      correctSide: 'left',
      trapNote: '3 = √9, a √10 > √9.',
    },
    {
      id: 'b_ch02_10',
      prompt: 'Czy to prawda?',
      formula: '-3^2=9',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Bez nawiasu minus zostaje przed potęgą: -3² = -9.',
    },
  ],

  math_ch03: [
    {
      id: 'b_ch03_1',
      prompt: 'Czy to prawda?',
      formula: '(a+b)^2=a^2+b^2',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Zabrakło podwojonego iloczynu: (a+b)² = a² + 2ab + b².',
    },
    {
      id: 'b_ch03_2',
      prompt: 'Czy to prawda?',
      formula: '-(2x-5)=-2x+5',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Minus przed nawiasem zmienia znaki obu składników w środku.',
    },
    {
      id: 'b_ch03_3',
      prompt: 'Czy $x = 4$ jest rozwiązaniem równania $2x - 3 = 5$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Podstawiamy 4: 2 · 4 - 3 = 8 - 3 = 5.',
    },
    {
      id: 'b_ch03_4',
      prompt: 'Czy równanie $x + 2 = x + 5$ ma rozwiązanie?',
      leftChoice: 'Tak, jedno',
      rightChoice: 'Nie, sprzeczne',
      correctSide: 'right',
      trapNote: 'Po odjęciu x zostaje 2 = 5 — równanie jest sprzeczne.',
    },
    {
      id: 'b_ch03_5',
      prompt: 'Czy to prawda?',
      formula: '3x+2x=5x^2',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Przy dodawaniu wyrazów podobnych wykładnik się nie zmienia: 5x.',
    },
    {
      id: 'b_ch03_6',
      prompt: 'Ze wzoru $s = v \\cdot t$ wyznaczono $t = \\frac{s}{v}$. Czy poprawnie?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Dzielimy obie strony przez v (dla v ≠ 0), otrzymując t = s / v.',
    },
    {
      id: 'b_ch03_7',
      prompt: 'Czy to prawda?',
      formula: '(x-3)(x+3)=x^2-9',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Iloczyn sumy i różnicy: x² - 3² = x² - 9.',
    },
    {
      id: 'b_ch03_8',
      prompt: 'Co jest większe dla $x = -2$: $x^2$ czy $2x$?',
      leftChoice: 'x²',
      middleChoice: 'Równe',
      rightChoice: '2x',
      correctSide: 'left',
      trapNote: '(-2)² = 4, a 2 · (-2) = -4.',
    },
    {
      id: 'b_ch03_9',
      prompt: 'Czy liczba o $10\\%$ mniejsza od $x$ to $0{,}9x$?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: '100% - 10% = 90% = 0,9x.',
    },
    {
      id: 'b_ch03_10',
      prompt: 'Czy z proporcji $\\frac{2}{x} = \\frac{6}{15}$ wynika $x = 5$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Na krzyż: 6x = 30, więc x = 5.',
    },
  ],

  math_ch04: [
    {
      id: 'b_ch04_1',
      prompt: 'Czy z odcinków $3$, $4$ i $8$ można zbudować trójkąt?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Nierówność trójkąta: 3 + 4 = 7 < 8, więc odcinki się nie zamkną.',
    },
    {
      id: 'b_ch04_2',
      prompt: 'Czy trójkąt o bokach $6$, $8$ i $10$ jest prostokątny?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: '6² + 8² = 36 + 64 = 100 = 10².',
    },
    {
      id: 'b_ch04_3',
      prompt: 'Czy z odcinków $2$, $3$ i $5$ powstanie trójkąt?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: '2 + 3 = 5 — suma dwóch boków musi być ostro większa od trzeciego.',
    },
    {
      id: 'b_ch04_4',
      prompt: 'Kąty trójkąta mają $50^\\circ$, $60^\\circ$ i $70^\\circ$. Czy to możliwe?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Suma kątów trójkąta to dokładnie 180°: 50 + 60 + 70 = 180°.',
    },
    {
      id: 'b_ch04_5',
      prompt: 'Czy kąty przyległe mogą być oba rozwarte ($> 90^\\circ$)?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Suma dwóch kątów rozwartych przekracza 180°, a przyległe mają sumę 180°.',
    },
    {
      id: 'b_ch04_6',
      prompt: 'Czy każdy trójkąt równoboczny ma wszystkie kąty po $60^\\circ$?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: '180° : 3 = 60°.',
    },
    {
      id: 'b_ch04_7',
      prompt: 'Trójkąt ma kąty $35^\\circ$ i $55^\\circ$. Czy jest prostokątny?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Trzeci kąt wynosi 180° - (35° + 55°) = 90°.',
    },
    {
      id: 'b_ch04_8',
      prompt: 'Co jest dłuższe w trójkącie o bokach $a, a\\sqrt{3}, 2a$: $a\\sqrt{3}$ czy $2a$?',
      leftChoice: 'a√3',
      rightChoice: '2a',
      correctSide: 'right',
      trapNote: '√3 ≈ 1,73 < 2, więc przeciwprostokątna 2a jest najdłuższa.',
    },
    {
      id: 'b_ch04_9',
      prompt: 'Czy trójkąt równoramienny o kącie $60^\\circ$ przy wierzchołku jest równoboczny?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: '(180° - 60°) : 2 = 60° przy każdym z pozostałych kątów.',
    },
    {
      id: 'b_ch04_10',
      prompt: 'Czy przyprostokątna może być dłuższa od przeciwprostokątnej?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Naprzeciw największego kąta (90°) zawsze leży najdłuższy bok.',
    },
  ],

  math_ch05: [
    {
      id: 'b_ch05_1',
      prompt: 'Czy każdy kwadrat jest rombem?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Kwadrat ma wszystkie boki równe, więc spełnia definicję rombu.',
    },
    {
      id: 'b_ch05_2',
      prompt: 'Czy przekątne każdego prostokąta przecinają się pod kątem prostym?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Przekątne prostokąta są równe i dzielą się na połowy, ale są prostopadłe tylko w kwadracie.',
    },
    {
      id: 'b_ch05_3',
      prompt: 'Czy przekątne rombu dzielą się na połowy pod kątem prostym?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'To kluczowa własność każdego rombu.',
    },
    {
      id: 'b_ch05_4',
      prompt: 'Co ma większe pole: kwadrat o boku $5$ czy prostokąt $4 \\times 6$?',
      leftChoice: 'Kwadrat (25)',
      middleChoice: 'Równe',
      rightChoice: 'Prostokąt (24)',
      correctSide: 'left',
      trapNote: '5² = 25, natomiast 4 · 6 = 24.',
    },
    {
      id: 'b_ch05_5',
      prompt: 'Czy w trapezie równoramiennym kąty przy tej samej podstawie są równe?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Równe ramiona dają równe kąty przy każdej podstawie — to cecha trapezu równoramiennego.',
    },
    {
      id: 'b_ch05_6',
      prompt: 'Czy punkt $P(0, 5)$ leży na osi $OX$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Pierwsza współrzędna x = 0 oznacza, że punkt leży na osi OY.',
    },
    {
      id: 'b_ch05_7',
      prompt: 'Czy punkt $A(-3, 4)$ leży w drugiej ćwiartce układu $XY$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'W II ćwiartce x < 0 i y > 0.',
    },
    {
      id: 'b_ch05_8',
      prompt: 'Czy $1\\text{ ha}$ to dokładnie $10\\,000\\text{ m}^2$?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Hektar to pole kwadratu 100 m × 100 m = 10 000 m².',
    },
    {
      id: 'b_ch05_9',
      prompt: 'Czy obwód prostokąta o polu $24$ musi być równy $20$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Prostokąty 4×6 (obwód 20) i 3×8 (obwód 22) mają to samo pole 24.',
    },
    {
      id: 'b_ch05_10',
      prompt: 'Czy symetria punktu $(2, -3)$ względem osi $OY$ daje $(-2, -3)$?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Odbicie względem osi OY zmienia znak współrzędnej x, y pozostaje bez zmian.',
    },
  ],

  math_ch06: [
    {
      id: 'b_ch06_1',
      prompt: 'Czy sześcian ma $8$ wierzchołków i $12$ krawędzi?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Sześcian ma 6 ścian, 8 wierzchołków i 12 krawędzi.',
    },
    {
      id: 'b_ch06_2',
      prompt: 'Czy ostrosłup o podstawie kwadratu ma $4$ ściany boczne?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Każdy bok podstawy ma jedną ścianę boczną (trójkąt).',
    },
    {
      id: 'b_ch06_3',
      prompt: 'Czy graniastosłup trójkątny ma $6$ krawędzi?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Graniastosłup n-kątny ma 3n krawędzi: 3 · 3 = 9 krawędzi.',
    },
    {
      id: 'b_ch06_4',
      prompt: 'Co ma większą objętość: sześcian $a=4$ czy prostopadłościan $2 \\times 4 \\times 8$?',
      leftChoice: 'Sześcian',
      middleChoice: 'Równe',
      rightChoice: 'Prostopadłościan',
      correctSide: 'middle',
      trapNote: '4³ = 64 oraz 2 · 4 · 8 = 64 — objętości są równe.',
    },
    {
      id: 'b_ch06_5',
      prompt: 'Czy po podwojeniu krawędzi sześcianu jego objętość rośnie $8$ razy?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: '(2a)³ = 8a³, więc objętość rośnie 2³ = 8 razy.',
    },
    {
      id: 'b_ch06_6',
      prompt: 'Czy $1\\text{ m}^3$ mieści $100$ litrów wody?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: '1 m³ = 1000 dm³ = 1000 litrów (nie 100!).',
    },
    {
      id: 'b_ch06_7',
      prompt: 'Czy wszystkie ściany boczne graniastosłupa prostego są prostokątami?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Krawędzie boczne graniastosłupa prostego są prostopadłe do podstaw.',
    },
    {
      id: 'b_ch06_8',
      prompt: 'Czy w ostrosłupie prawidłowym wysokość ściany bocznej jest dłuższa od wysokości ostrosłupa?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Wysokość ściany bocznej (h_b) jest przeciwprostokątną w trójkącie z H.',
    },
    {
      id: 'b_ch06_9',
      prompt: 'Czy ostrosłup może mieć nieparzystą liczbę krawędzi?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Ostrosłup n-kątny ma 2n krawędzi (n w podstawie i n bocznych), zawsze parzystą liczbę.',
    },
    {
      id: 'b_ch06_10',
      prompt: 'Czy przekątna sześcianu o boku $2$ ma długość $2\\sqrt{2}$?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: '2√2 to przekątna ściany; przekątna sześcianu wynosi 2√3.',
    },
  ],

  math_ch07: [
    {
      id: 'b_ch07_1',
      prompt: 'Czy mediana liczb $2, 9, 4$ wynosi $9$?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Przed szukaniem mediany trzeba uporządkować zestaw: 2, 4, 9 → mediana to 4.',
    },
    {
      id: 'b_ch07_2',
      prompt: 'Prawdopodobieństwo zdarzenia niemożliwego wynosi:',
      leftChoice: '0',
      rightChoice: '1',
      correctSide: 'left',
      trapNote: 'Zdarzenie niemożliwe nie zachodzi nigdy, więc P = 0.',
    },
    {
      id: 'b_ch07_3',
      prompt: 'Co jest większe: szansa na parzyste oczko na kostce czy szansa na reszkę?',
      leftChoice: 'Kostka',
      middleChoice: 'Równe',
      rightChoice: 'Moneta',
      correctSide: 'middle',
      trapNote: '3/6 = 1/2 oraz 1/2 = 0,5 — obie szanse wynoszą dokładnie 50%.',
    },
    {
      id: 'b_ch07_4',
      prompt: 'Czy przy rzucie dwiema kostkami suma oczek może wynieść $1$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'right',
      trapNote: 'Minimalna suma oczek na dwóch kostkach to 1 + 1 = 2.',
    },
    {
      id: 'b_ch07_5',
      prompt: 'Czy zdarzenie „wyrzucenie $7$ na zwykłej kostce” ma prawdopodobieństwo $0$?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'left',
      trapNote: 'Na kostce są oczka 1..6, więc 7 jest zdarzeniem niemożliwym.',
    },
    {
      id: 'b_ch07_6',
      prompt: 'Średnia $4$ liczb to $5$. Czy ich suma musi wynosić $20$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Suma = średnia × liczba elementów = 5 · 4 = 20.',
    },
    {
      id: 'b_ch07_7',
      prompt: 'Na diagramie kołowym wycinek ma $72^\\circ$. Czy to dokładnie $20\\%$?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: '72° / 360° = 1/5 = 20%.',
    },
    {
      id: 'b_ch07_8',
      prompt: 'W urnie są $2$ kule zielone i $8$ czerwonych. Czy szansa na zieloną to $\\frac{1}{4}$?',
      leftChoice: 'Prawda',
      rightChoice: 'Fałsz',
      correctSide: 'right',
      trapNote: 'Wszystkich kul jest 2 + 8 = 10, więc szansa wynosi 2/10 = 1/5 (nie 2/8!).',
    },
    {
      id: 'b_ch07_9',
      prompt: 'Czy po dopisaniu liczby większej od średniej średnia arytmetyczna zestawu wzrośnie?',
      leftChoice: 'Tak',
      rightChoice: 'Nie',
      correctSide: 'left',
      trapNote: 'Element większy od dotychczasowej średniej zawsze podnosi nową średnią.',
    },
    {
      id: 'b_ch07_10',
      prompt: 'Czy przy czterech rzutach orła z rzędu w piątym rzucie „należy się” reszka?',
      leftChoice: 'Tak, większa szansa',
      rightChoice: 'Nie, nadal 50%',
      correctSide: 'right',
      trapNote: 'Moneta nie ma pamięci — każdy rzut jest niezależny (szansa 1/2).',
    },
  ],
};

function isMathChapterId(value: string | null | undefined): value is MathChapterId {
  return Boolean(value && CHAPTER_SET.has(value));
}

/**
 * Buduje rundę Błyskawicy E8 (10 kart, limit 60 s) dla wybranego działu
 * lub przekrojowy Miks E8 obejmujący wszystkie 7 działów.
 */
export function buildBlitzConfigForChapter(
  chapterId?: string | null,
  rng: () => number = Math.random,
  difficulty: GameDifficulty = 'medium'
): SpeedSwipeConfig {
  const { blitzCards, blitzSeconds } = GAME_DIFFICULTY_PROFILES[difficulty];
  if (isMathChapterId(chapterId)) {
    return {
      secondsLimit: blitzSeconds,
      // Dział ma 10 kart — na trudnym runda jest krótsza w czasie, nie dłuższa.
      cards: shuffleItems(BLITZ_CARDS_BY_CHAPTER[chapterId], rng).slice(0, blitzCards),
    };
  }

  // Miks E8: po 1 karcie z każdego z 7 działów + 3 dodatkowe z losowych działów bez duplikatów
  const shuffledChapters = shuffleItems(ALL_MATH_CHAPTER_IDS, rng);
  const picked: BlitzCard[] = [];
  const usedIds = new Set<string>();

  for (const ch of shuffledChapters) {
    const pool = BLITZ_CARDS_BY_CHAPTER[ch];
    const card = pool[Math.floor(rng() * pool.length)];
    picked.push(card);
    usedIds.add(card.id);
  }

  const remainingPool = shuffleItems(
    ALL_MATH_CHAPTER_IDS.flatMap((ch) => BLITZ_CARDS_BY_CHAPTER[ch]).filter(
      (card) => !usedIds.has(card.id)
    ),
    rng
  );
  picked.push(...remainingPool.slice(0, blitzCards - picked.length));

  return {
    secondsLimit: blitzSeconds,
    cards: shuffleItems(picked, rng),
  };
}

export const GAME_BLITZ_E8: Extract<
  MathGameDefinition,
  { engineType: 'speed_swipe' }
> = {
  id: 'game_blitz_e8',
  subjectId: 'math',
  name: 'Błyskawica E8',
  shortDescription:
    'Dynamiczny arcade Prawda/Fałsz i pułapki CKE na czas — 10 decyzji w 60 sekund.',
  chapterIds: [...ALL_MATH_CHAPTER_IDS],
  engineType: 'speed_swipe',
  config: buildBlitzConfigForChapter(null, createSeededRng(202702)),
};
