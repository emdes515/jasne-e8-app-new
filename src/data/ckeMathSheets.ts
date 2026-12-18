// src/data/ckeMathSheets.ts

import type {
  ExamSession,
  TaskDefinition,
  TaskOrigin,
} from '../types/domain';
import { buildExamBadge } from '../types/contentPacks';

/**
 * Lokalny, zawsze dostępny zestaw zadań z arkuszy CKE.
 *
 * Każdy arkusz zawiera wybrane, realne zadania z oficjalnego arkusza CKE
 * (treść, odpowiedzi i punktacja). Pełny arkusz ma osobne metadane
 * `official*`. Karta w UI pokazuje zarówno rozmiar zestawu ćwiczeniowego,
 * jak i rozmiar oryginalnego arkusza.
 */
export interface CkeMathSheet {
  id: string;
  year: number;
  session: ExamSession;
  title: string;
  examDateLabel: string;
  /** Czas przeznaczony na ten zestaw ćwiczeniowy. */
  durationMinutes: number;
  /** Liczba zadań w tym zestawie ćwiczeniowym. */
  taskCount: number;
  /** Punkty możliwe do zdobycia w tym zestawie ćwiczeniowym. */
  maxPoints: number;
  /** Metadane pełnego, oficjalnego arkusza CKE. */
  officialTaskCount: number;
  officialMaxPoints: number;
  officialDurationMinutes: number;
  tasks: TaskDefinition[];
}

type CkeTaskSeed = Omit<
  TaskDefinition,
  'origin' | 'year' | 'session' | 'examBadge' | 'subjectId'
>;

interface SheetMeta {
  sheetId: string;
  year: number;
  session: ExamSession;
}

function ckeTask(meta: SheetMeta, taskNumber: number, seed: CkeTaskSeed): TaskDefinition {
  const origin: TaskOrigin = {
    kind: 'cke_official',
    sheetId: meta.sheetId,
    year: meta.year,
    session: meta.session,
    taskNumber,
  };

  return {
    ...seed,
    subjectId: 'math',
    origin,
    year: meta.year,
    session: meta.session,
    examBadge: buildExamBadge(origin),
  };
}

const SHEET_2023: SheetMeta = {
  sheetId: 'cke_e8_math_2023_main',
  year: 2023,
  session: 'main',
};

const SHEET_2024: SheetMeta = {
  sheetId: 'cke_e8_math_2024_main',
  year: 2024,
  session: 'main',
};

const SHEET_2025: SheetMeta = {
  sheetId: 'cke_e8_math_2025_main',
  year: 2025,
  session: 'main',
};

const TASKS_2023: TaskDefinition[] = [
  ckeTask(SHEET_2023, 2, {
    id: 'cke-e8-math-2023-main-t2',
    type: 'abcd',
    chapterId: 'math_ch01',
    topicTag: 'Wspólny mianownik i potęgi',
    maxPoints: 1,
    prompt:
      'Hasło do pliku ma postać dwóch liczb dwucyfrowych oddzielonych literą $T$. Pierwsza liczba hasła to sześcian liczby $4$, a druga to najmniejszy wspólny mianownik ułamków $\\frac{1}{15}$ i $\\frac{1}{25}$. Jakie jest hasło do pliku?',
    options: [
      { id: 'A', label: '$24T45$' },
      { id: 'B', label: '$24T75$' },
      { id: 'C', label: '$64T45$' },
      { id: 'D', label: '$64T75$' },
    ],
    correctAnswer: 'D',
    explanation:
      'Sześcian liczby $4$ to $64$. Najmniejszym wspólnym mianownikiem jest $\\operatorname{NWW}(15,25)=75$, bo $\\frac{1}{15}=\\frac{5}{75}$ i $\\frac{1}{25}=\\frac{3}{75}$. Hasło to $64T75$.',
    hints: [
      'Policz $4^3$.',
      'Poszukaj najmniejszej dodatniej liczby podzielnej przez oba mianowniki.',
      'Połącz obie liczby literą $T$.',
    ],
  }),
  ckeTask(SHEET_2023, 3, {
    id: 'cke-e8-math-2023-main-t3',
    type: 'abcd',
    chapterId: 'math_ch03',
    topicTag: 'Wartość wyrażenia algebraicznego',
    maxPoints: 1,
    prompt:
      'Dane są wyrażenia: $G=2x^2+2$, $H=2x^2+2x$, $J=2x^2-2$, $K=2x^2-2x$. Jedno z tych wyrażeń przyjmuje wartość $0$ dla $x=1$ oraz dla $x=-1$. Które to wyrażenie?',
    options: [
      { id: 'A', label: '$G$' },
      { id: 'B', label: '$H$' },
      { id: 'C', label: '$J$' },
      { id: 'D', label: '$K$' },
    ],
    correctAnswer: 'C',
    explanation:
      'Podstawiamy $x=1$ oraz $x=-1$. Tylko wyrażenie $2x^2-2$ daje $0$ dla obu tych liczb.',
    hints: [
      'Podstaw najpierw $x=1$ do każdego wyrażenia.',
      'Sprawdź, które wyrażenie zeruje się także dla $x=-1$.',
      'Zwróć uwagę na znak przy wyrazie wolnym.',
    ],
  }),
  ckeTask(SHEET_2023, 6, {
    id: 'cke-e8-math-2023-main-t6',
    type: 'abcd',
    chapterId: 'math_ch01',
    topicTag: 'Procenty w zadaniach tekstowych',
    maxPoints: 1,
    prompt:
      'W sadzie rosną grusze i jabłonie. Liczba grusz jest o $40\\%$ większa od liczby jabłoni. Jabłoni jest o $50$ mniej niż grusz. Ile jabłoni rośnie w tym sadzie?',
    options: [
      { id: 'A', label: '$20$' },
      { id: 'B', label: '$30$' },
      { id: 'C', label: '$70$' },
      { id: 'D', label: '$125$' },
    ],
    correctAnswer: 'D',
    explanation:
      'Oznaczmy liczbę jabłoni przez $j$. Wtedy grusz jest $1{,}4j$. Z treści $j=1{,}4j-50$, więc $0{,}4j=50$, czyli $j=125$.',
    hints: [
      'Oznacz liczbę jabłoni literą $j$.',
      'Zapisz liczbę grusz jako $1{,}4j$.',
      'Ułóż równanie z różnicą $50$.',
    ],
  }),
  ckeTask(SHEET_2023, 9, {
    id: 'cke-e8-math-2023-main-t9',
    type: 'abcd',
    chapterId: 'math_ch06',
    topicTag: 'Bryły, wierzchołki i krawędzie',
    maxPoints: 1,
    prompt:
      'Pewien ostrosłup ma $16$ wierzchołków. Ile wierzchołków ma graniastosłup o takiej samej podstawie, jaką ma ten ostrosłup?',
    options: [
      { id: 'A', label: '$17$' },
      { id: 'B', label: '$30$' },
      { id: 'C', label: '$32$' },
      { id: 'D', label: '$45$' },
    ],
    correctAnswer: 'B',
    explanation:
      'Ostrosłup o $16$ wierzchołkach ma $15$ wierzchołków podstawy (i jeden wierzchołek). Graniastosłup o takiej podstawie ma $15+15=30$ wierzchołków.',
    hints: [
      'Jeden wierzchołek ostrosłupa nie należy do podstawy.',
      'Policz, ile wierzchołków ma podstawa.',
      'Graniastosłup ma dwie takie same podstawy.',
    ],
  }),
  ckeTask(SHEET_2023, 11, {
    id: 'cke-e8-math-2023-main-t11',
    type: 'true_false_multi',
    chapterId: 'math_ch07',
    topicTag: 'Prawdopodobieństwo klasyczne',
    maxPoints: 1,
    prompt:
      'Z urny, w której jest wyłącznie $18$ kul białych i $12$ kul czarnych, losujemy jedną kulę. Oceń prawdziwość podanych zdań.',
    statements: [
      {
        id: '1',
        text: 'Prawdopodobieństwo wylosowania kuli białej jest równe $\\frac{3}{5}$.',
      },
      {
        id: '2',
        text: 'Prawdopodobieństwo wylosowania kuli czarnej jest mniejsze od $\\frac{1}{3}$.',
      },
    ],
    correctAnswer: 'PF',
    explanation:
      'Wszystkich kul jest $30$. Prawdopodobieństwo wylosowania kuli białej to $\\frac{18}{30}=\\frac{3}{5}$ (prawda), a czarnej to $\\frac{12}{30}=\\frac{2}{5}$, czyli więcej niż $\\frac{1}{3}$ (fałsz).',
    hints: [
      'Policz łączną liczbę kul w urnie.',
      'Zapisz prawdopodobieństwa jako ułamki o mianowniku $30$.',
      'Porównaj $\\frac{2}{5}$ z $\\frac{1}{3}$.',
    ],
  }),
  ckeTask(SHEET_2023, 16, {
    id: 'cke-e8-math-2023-main-t16',
    type: 'open',
    chapterId: 'math_ch03',
    topicTag: 'Równania liniowe w zadaniu tekstowym',
    maxPoints: 2,
    prompt:
      'Cena biletu do teatru jest o $64\\text{ zł}$ większa od ceny biletu do kina. Za $4$ bilety do teatru i $5$ biletów do kina zapłacono łącznie $400\\text{ zł}$. Oblicz cenę jednego biletu do teatru. Zapisz obliczenia.',
    correctAnswer: '80',
    rubric: {
      keywords: ['80', '64', '400', '16', 'bilet', 'teatr'],
      expectedResult: '80',
      resultOnly: false,
    },
    explanation:
      'Niech $k$ oznacza cenę biletu do kina. Wtedy bilet do teatru kosztuje $k+64$. Równanie: $4(k+64)+5k=400$, czyli $9k=144$, więc $k=16$. Bilet do teatru kosztuje $16+64=80\\text{ zł}$.',
    hints: [
      'Oznacz cenę biletu do kina literą $k$.',
      'Zapisz cenę biletu do teatru jako $k+64$.',
      'Ułóż równanie dla łącznego kosztu $400$ zł.',
    ],
  }),
];

const TASKS_2024: TaskDefinition[] = [
  ckeTask(SHEET_2024, 2, {
    id: 'cke-e8-math-2024-main-t2',
    type: 'abcd',
    chapterId: 'math_ch01',
    topicTag: 'Ułamki i nierówności',
    maxPoints: 1,
    prompt:
      'Wypisano ułamki spełniające łącznie następujące warunki: mianownik każdego z nich jest równy $4$; licznik każdego z nich jest liczbą naturalną większą od mianownika; każdy z tych ułamków jest większy od $3$ oraz mniejszy od $5$. Wszystkich ułamków spełniających powyższe warunki jest',
    options: [
      { id: 'A', label: 'sześć.' },
      { id: 'B', label: 'siedem.' },
      { id: 'C', label: 'osiem.' },
      { id: 'D', label: 'dziewięć.' },
    ],
    correctAnswer: 'B',
    explanation:
      'Szukamy liczb naturalnych $n>4$ takich, że $3<\\frac{n}{4}<5$. To równoważne $12<n<20$, czyli $n\\in\\{13,14,15,16,17,18,19\\}$. Jest siedem takich ułamków.',
    hints: [
      'Zamień warunek na nierówność dla licznika.',
      'Pomnóż wszystkie części nierówności przez $4$.',
      'Policz liczby naturalne w otrzymanym przedziale.',
    ],
  }),
  ckeTask(SHEET_2024, 3, {
    id: 'cke-e8-math-2024-main-t3',
    type: 'true_false_multi',
    chapterId: 'math_ch07',
    topicTag: 'Średnia arytmetyczna',
    maxPoints: 1,
    prompt:
      'Średnia arytmetyczna trzech liczb: $12$, $14$, $k$, jest równa $16$. Oceń prawdziwość podanych zdań.',
    statements: [
      { id: '1', text: 'Liczba $k$ jest równa $22$.' },
      {
        id: '2',
        text: 'Średnia arytmetyczna liczb: $12$, $14$, $k$, $11$, $17$, jest większa od $16$.',
      },
    ],
    correctAnswer: 'PF',
    explanation:
      'Z równania $\\frac{12+14+k}{3}=16$ otrzymujemy $k=22$ (prawda). Średnia pięciu liczb to $\\frac{12+14+22+11+17}{5}=15{,}2$, czyli mniej niż $16$ (fałsz).',
    hints: [
      'Zapisz równanie na średnią trzech liczb.',
      'Policz sumę $12+14+k$.',
      'Oblicz średnią pięciu liczb i porównaj ją z $16$.',
    ],
  }),
  ckeTask(SHEET_2024, 6, {
    id: 'cke-e8-math-2024-main-t6',
    type: 'abcd',
    chapterId: 'math_ch03',
    topicTag: 'Przekształcanie wzorów',
    maxPoints: 1,
    prompt:
      'Dane jest równanie $5x=\\frac{y}{w}$, gdzie $x$, $y$, $w$ są różne od $0$. Które z równań od I do III są poprawnymi przekształceniami tego równania? I. $x=\\frac{y}{5w}$ II. $y=\\frac{5x}{w}$ III. $w=\\frac{y}{5x}$',
    options: [
      { id: 'A', label: 'I i II' },
      { id: 'B', label: 'II i III' },
      { id: 'C', label: 'I i III' },
      { id: 'D', label: 'I, II, III' },
    ],
    correctAnswer: 'C',
    explanation:
      'Z $5x=\\frac{y}{w}$ otrzymujemy $x=\\frac{y}{5w}$ oraz $w=\\frac{y}{5x}$. Drugie przekształcenie jest błędne. Powinno być $y=5xw$.',
    hints: [
      'Pomnóż obie strony równania przez $w$.',
      'Sprawdź każde przekształcenie osobno.',
      'Pamiętaj, że mnożenie przez $w$ dotyczy całego iloczynu $5x$.',
    ],
  }),
  ckeTask(SHEET_2024, 8, {
    id: 'cke-e8-math-2024-main-t8',
    type: 'abcd',
    chapterId: 'math_ch07',
    topicTag: 'Prawdopodobieństwo bez zwracania',
    maxPoints: 1,
    prompt:
      'W pudełku jest $10$ balonów czerwonych, $8$ niebieskich, $6$ zielonych i $8$ żółtych. Karolina wyjmowała losowo po jednym balonie. Pierwsze dwa wyjęte balony były czerwone. Jakie jest prawdopodobieństwo, że trzeci wyjęty balon będzie czerwony?',
    options: [
      { id: 'A', label: '$\\frac{1}{3}$' },
      { id: 'B', label: '$\\frac{5}{16}$' },
      { id: 'C', label: '$\\frac{4}{15}$' },
      { id: 'D', label: '$\\frac{1}{4}$' },
    ],
    correctAnswer: 'C',
    explanation:
      'Po wyjęciu dwóch czerwonych balonów zostało $8$ czerwonych i $30$ balonów łącznie. Prawdopodobieństwo wynosi $\\frac{8}{30}=\\frac{4}{15}$.',
    hints: [
      'Policz, ile balonów zostało po dwóch losowaniach.',
      'Policz, ile czerwonych balonów pozostało.',
      'Zapisz stosunek pozostałych czerwonych do wszystkich pozostałych.',
    ],
  }),
  ckeTask(SHEET_2024, 14, {
    id: 'cke-e8-math-2024-main-t14',
    type: 'true_false_multi',
    chapterId: 'math_ch04',
    topicTag: 'Pole trójkąta prostokątnego',
    maxPoints: 1,
    prompt:
      'W trójkącie prostokątnym $ABC$ przyprostokątną $AC$ wydłużono o $7\\text{ cm}$, a przyprostokątną $AB$ wydłużono o $12\\text{ cm}$ i otrzymano trójkąt prostokątny równoramienny $ADE$ o polu $200\\text{ cm}^2$. Oceń prawdziwość podanych zdań.',
    statements: [
      { id: '1', text: 'Przyprostokątna trójkąta $ADE$ jest równa $20\\text{ cm}$.' },
      { id: '2', text: 'Pole trójkąta $ABC$ jest równe $52\\text{ cm}^2$.' },
    ],
    correctAnswer: 'PP',
    explanation:
      'Pole trójkąta równoramiennego to $\\frac{1}{2}a^2=200$, więc $a=20$. Wtedy $AC=20-7=13$ i $AB=20-12=8$, a pole $ABC$ wynosi $\\frac{1}{2}\\cdot13\\cdot8=52\\text{ cm}^2$.',
    hints: [
      'Zapisz pole trójkąta równoramiennego za pomocą długości przyprostokątnej.',
      'Oblicz długość przyprostokątnej $ADE$.',
      'Odejmij wydłużenia, aby odzyskać boki trójkąta $ABC$.',
    ],
  }),
  ckeTask(SHEET_2024, 16, {
    id: 'cke-e8-math-2024-main-t16',
    type: 'open',
    chapterId: 'math_ch01',
    topicTag: 'Ułamki w zadaniu tekstowym',
    maxPoints: 2,
    prompt:
      'Ela i Ania dostały w prezencie po jednym zestawie puzzli o takiej samej liczbie elementów. Ela ułożyła $\\frac{2}{5}$ swoich puzzli, a Ania $\\frac{1}{3}$ swoich. Dziewczynki ułożyły łącznie $440$ elementów. Oblicz, z ilu elementów składa się jeden zestaw puzzli. Zapisz obliczenia.',
    correctAnswer: '600',
    rubric: {
      keywords: ['600', '440', '2/5', '1/3', '15', 'element'],
      expectedResult: '600',
      resultOnly: false,
    },
    explanation:
      'Oznaczmy liczbę elementów jednego zestawu przez $x$. Wtedy $\\frac{2}{5}x+\\frac{1}{3}x=440$, czyli $\\frac{11}{15}x=440$. Stąd $x=600$.',
    hints: [
      'Oznacz liczbę elementów zestawu przez $x$.',
      'Dodaj ułamki $\\frac{2}{5}$ i $\\frac{1}{3}$.',
      'Podziel $440$ przez otrzymany ułamek.',
    ],
  }),
];

const TASKS_2025: TaskDefinition[] = [
  ckeTask(SHEET_2025, 2, {
    id: 'cke-e8-math-2025-main-t2',
    type: 'abcd',
    chapterId: 'math_ch01',
    topicTag: 'Działania na liczbach wymiernych',
    maxPoints: 1,
    prompt:
      'Dane jest wyrażenie $\\left(2{,}4-5\\frac{1}{3}\\right):(-2)$. Wartość tego wyrażenia jest równa',
    options: [
      { id: 'A', label: '$-1\\frac{8}{15}$' },
      { id: 'B', label: '$-1\\frac{7}{15}$' },
      { id: 'C', label: '$1\\frac{7}{15}$' },
      { id: 'D', label: '$1\\frac{8}{15}$' },
    ],
    correctAnswer: 'C',
    explanation:
      '$2{,}4-5\\frac{1}{3}=\\frac{12}{5}-\\frac{16}{3}=-\\frac{44}{15}$. Dzielenie przez $-2$ daje $\\frac{22}{15}=1\\frac{7}{15}$.',
    hints: [
      'Zamień liczby na ułamki zwykłe.',
      'Sprowadź ułamki do wspólnego mianownika.',
      'Pamiętaj, że dzielenie przez liczbę ujemną zmienia znak.',
    ],
  }),
  ckeTask(SHEET_2025, 3, {
    id: 'cke-e8-math-2025-main-t3',
    type: 'abcd',
    chapterId: 'math_ch01',
    topicTag: 'Podzielność z resztą',
    maxPoints: 1,
    prompt:
      'Dane są liczby: $91$, $92$, $95$, $97$. Która z podanych liczb przy dzieleniu przez $7$ daje resztę $1$?',
    options: [
      { id: 'A', label: '$91$' },
      { id: 'B', label: '$92$' },
      { id: 'C', label: '$95$' },
      { id: 'D', label: '$97$' },
    ],
    correctAnswer: 'B',
    explanation:
      '$92=7\\cdot13+1$, więc reszta z dzielenia $92$ przez $7$ wynosi $1$.',
    hints: [
      'Podziel każdą liczbę przez $7$.',
      'Porównaj reszty z dzielenia.',
      'Reszta musi być równa $1$.',
    ],
  }),
  ckeTask(SHEET_2025, 4, {
    id: 'cke-e8-math-2025-main-t4',
    type: 'dual_choice',
    chapterId: 'math_ch07',
    topicTag: 'Średnia arytmetyczna',
    maxPoints: 1,
    prompt:
      'Średnia arytmetyczna czterech liczb $a$, $b$, $c$, $d$ jest równa $9$, a średnia arytmetyczna dwóch liczb $e$ i $f$ jest równa $6$. Uzupełnij zdania. Suma liczb $a$, $b$, $c$, $d$ jest o ___ większa od sumy liczb $e$ i $f$ oraz średnia arytmetyczna liczb $a$, $b$, $c$, $d$, $e$, $f$ jest równa ___.',
    options: [
      { id: 'A', label: '$3$' },
      { id: 'B', label: '$24$' },
    ],
    reasons: [
      { id: 'C', label: '$8$' },
      { id: 'D', label: '$7{,}5$' },
    ],
    correctAnswer: 'BC',
    explanation:
      'Suma $a+b+c+d=4\\cdot9=36$, a $e+f=2\\cdot6=12$. Różnica to $24$. Średnia wszystkich sześciu liczb to $\\frac{36+12}{6}=8$.',
    hints: [
      'Suma liczb to iloczyn średniej i liczby składników.',
      'Oblicz osobno sumę czterech i sumę dwóch liczb.',
      'Podziel łączną sumę przez $6$.',
    ],
  }),
  ckeTask(SHEET_2025, 6, {
    id: 'cke-e8-math-2025-main-t6',
    type: 'abcd',
    chapterId: 'math_ch03',
    topicTag: 'Wyrażenia algebraiczne',
    maxPoints: 1,
    prompt:
      'W pudełku są wyłącznie piłki białe, fioletowe i czarne. Piłek białych jest $4$ razy więcej niż fioletowych i o $3$ mniej niż czarnych. Liczbę piłek fioletowych oznaczymy przez $x$. Łączną liczbę wszystkich piłek w pudełku opisuje wyrażenie',
    options: [
      { id: 'A', label: '$9x+3$' },
      { id: 'B', label: '$9x-3$' },
      { id: 'C', label: '$6x+3$' },
      { id: 'D', label: '$6x-3$' },
    ],
    correctAnswer: 'A',
    explanation:
      'Fioletowych jest $x$, białych $4x$, a czarnych $4x+3$. Razem: $x+4x+4x+3=9x+3$.',
    hints: [
      'Zapisz liczbę białych piłek za pomocą $x$.',
      'Czarnych jest o $3$ więcej niż białych.',
      'Dodaj liczby piłek wszystkich trzech kolorów.',
    ],
  }),
  ckeTask(SHEET_2025, 11, {
    id: 'cke-e8-math-2025-main-t11',
    type: 'true_false_multi',
    chapterId: 'math_ch04',
    topicTag: 'Pole trójkąta i własności środkowej',
    maxPoints: 1,
    prompt:
      'W trójkącie prostokątnym $ABC$ o kącie prostym przy wierzchołku $A$ punkt $D$ jest środkiem boku $AB$. Odcinek $DC$ dzieli trójkąt na trójkąty $ADC$ i $DBC$. Wiadomo, że $|AD|=|DB|=30\\text{ cm}$ oraz $|DC|=50\\text{ cm}$. Oceń prawdziwość podanych zdań.',
    statements: [
      { id: '1', text: 'Pole trójkąta $DBC$ jest równe $600\\text{ cm}^2$.' },
      {
        id: '2',
        text: 'Pole trójkąta $ABC$ jest dwa razy większe od pola trójkąta $ADC$.',
      },
    ],
    correctAnswer: 'PP',
    explanation:
      'W trójkącie $ADC$: $|AC|=\\sqrt{50^2-30^2}=40\\text{ cm}$. Trójkąt $DBC$ ma podstawę $|DB|=30$ i wysokość $|AC|=40$, więc jego pole to $\\frac{1}{2}\\cdot30\\cdot40=600\\text{ cm}^2$. Trójkąt $ABC$ ma podstawę $|AB|=60$ i tę samą wysokość, więc jego pole jest dwa razy większe od pola $ADC$.',
    hints: [
      'Zwróć uwagę, że $AD=DB=30\\text{ cm}$.',
      'Oblicz długość boku $AC$ z twierdzenia Pitagorasa w trójkącie $ADC$.',
      'Porównaj podstawy trójkątów $ABC$ i $ADC$ przy wspólnej wysokości.',
    ],
  }),
  ckeTask(SHEET_2025, 19, {
    id: 'cke-e8-math-2025-main-t19',
    type: 'open',
    chapterId: 'math_ch05',
    topicTag: 'Skala i pola figur',
    maxPoints: 2,
    prompt:
      'Mała kwadratowa tablica narysowana w skali $1:20$ jest kwadratem o boku $3\\text{ cm}$. Rzeczywiste wymiary dużej prostokątnej tablicy są równe $240\\text{ cm}$ i $90\\text{ cm}$. Oblicz, ile razy pole dużej tablicy jest większe od pola małej tablicy. Zapisz obliczenia.',
    correctAnswer: '6',
    rubric: {
      keywords: ['6', '60', '3600', '21600', 'pole', 'skala'],
      expectedResult: '6',
      resultOnly: false,
    },
    explanation:
      'Bok małej tablicy w rzeczywistości ma $3\\cdot20=60\\text{ cm}$, więc jej pole to $3600\\text{ cm}^2$. Pole dużej tablicy to $240\\cdot90=21600\\text{ cm}^2$. Stosunek pól wynosi $21600:3600=6$.',
    hints: [
      'Przelicz bok małej tablicy ze skali na wymiar rzeczywisty.',
      'Oblicz pole małej i dużej tablicy.',
      'Podziel większe pole przez mniejsze.',
    ],
  }),
];

function buildSheet(
  meta: SheetMeta,
  title: string,
  examDateLabel: string,
  officialTaskCount: number,
  officialMaxPoints: number,
  officialDurationMinutes: number,
  tasks: TaskDefinition[],
  durationMinutes: number
): CkeMathSheet {
  const maxPoints = tasks.reduce((sum, task) => sum + (task.maxPoints ?? 1), 0);
  return {
    id: meta.sheetId,
    year: meta.year,
    session: meta.session,
    title,
    examDateLabel,
    durationMinutes,
    taskCount: tasks.length,
    maxPoints,
    officialTaskCount,
    officialMaxPoints,
    officialDurationMinutes,
    tasks,
  };
}

export const CKE_MATH_SHEETS: CkeMathSheet[] = [
  buildSheet(SHEET_2023, 'CKE Maj 2023', '24 maja 2023', 19, 25, 100, TASKS_2023, 30),
  buildSheet(SHEET_2024, 'CKE Maj 2024', '15 maja 2024', 19, 25, 100, TASKS_2024, 30),
  buildSheet(SHEET_2025, 'CKE Maj 2025', '14 maja 2025', 21, 30, 125, TASKS_2025, 30),
];

export const CKE_MATH_TASKS: TaskDefinition[] = CKE_MATH_SHEETS.flatMap(
  (sheet) => sheet.tasks
);
