// src/lib/surfer/pool.ts
// Wersjonowana, lokalna pula zadań szybkiego rachunku E8 dla Lumi Math Surfer
// (zero odczytów pojedynczych dokumentów Firestore; 3 poziomy trudności;
// wszystkie 7 działów matematyki E8).

import { SURFER_POOL_VERSION } from '../../data/games/surferGame';
import { answerValueKey } from '../../data/games/shuffle';
import { SURFER_ENGLISH_POOL, SURFER_POLISH_POOL } from './languagePools';
import { SURFER_EXTRA_POOL } from './poolExtra';

export { SURFER_POOL_VERSION };

export type SurferDifficultyTier = 1 | 2 | 3;

export interface SurferPoolItem {
  id: string;
  chapterId: string;
  tier: SurferDifficultyTier;
  /** Treść wyświetlana w warstwie DOM przez MathText. */
  prompt: string;
  /** Czytelny zapis dla czytników ekranu (bez surowego TeX-a). */
  promptAria: string;
  /** Poprawna odpowiedź (MathText). */
  correctAnswer: string;
  /** Dwa różne, wiarygodne dystraktory (MathText). */
  distractors: [string, string];
  /** Krótka wskazówka (1 zdanie) wyświetlana po pomyłce. */
  hint: string;
}

export const SURFER_E8_POOL: readonly SurferPoolItem[] = [
  // =========================================================================
  // TIER 1 — Szybka rozgrzewka E8 (bramki 1–4)
  // =========================================================================
  {
    id: 's1_pct_10_240',
    chapterId: 'math_ch01',
    tier: 1,
    prompt: 'Ile wynosi $10\\%$ z liczby $240$?',
    promptAria: 'Ile wynosi 10 procent z liczby 240?',
    correctAnswer: '$24$',
    distractors: ['$2{,}4$', '$48$'],
    hint: '$10\\%$ liczby to jedna dziesiąta: $240 : 10 = 24$.',
  },
  {
    id: 's1_pct_25_80',
    chapterId: 'math_ch01',
    tier: 1,
    prompt: 'Oblicz $25\\%$ z liczby $80$.',
    promptAria: 'Oblicz 25 procent z liczby 80.',
    correctAnswer: '$20$',
    distractors: ['$16$', '$25$'],
    hint: '$25\\%$ to dokładnie $\\frac{1}{4}$, więc $80 : 4 = 20$.',
  },
  {
    id: 's1_frac_3_4_pct',
    chapterId: 'math_ch01',
    tier: 1,
    prompt: 'Zapisz ułamek $\\frac{3}{4}$ jako procent.',
    promptAria: 'Zapisz ułamek trzy czwarte jako procent.',
    correctAnswer: '$75\\%$',
    distractors: ['$34\\%$', '$60\\%$'],
    hint: '$\\frac{3}{4} = \\frac{75}{100} = 75\\%$.',
  },
  {
    id: 's1_frac_1_5_dec',
    chapterId: 'math_ch01',
    tier: 1,
    prompt: 'Jaka liczba dziesiętna odpowiada ułamkowi $\\frac{1}{5}$?',
    promptAria: 'Jaka liczba dziesiętna odpowiada ułamkowi jedna piąta?',
    correctAnswer: '$0{,}2$',
    distractors: ['$0{,}5$', '$0{,}15$'],
    hint: '$\\frac{1}{5} = \\frac{2}{10} = 0{,}2$.',
  },
  {
    id: 's1_order_ops',
    chapterId: 'math_ch01',
    tier: 1,
    prompt: 'Oblicz wartość wyrażenia $4 + 3 \\cdot 5$.',
    promptAria: 'Oblicz wartość wyrażenia 4 plus 3 razy 5.',
    correctAnswer: '$19$',
    distractors: ['$35$', '$12$'],
    hint: 'Mnożenie wykonujemy przed dodawaniem: $4 + 15 = 19$.',
  },
  {
    id: 's1_div_3',
    chapterId: 'math_ch01',
    tier: 1,
    prompt: 'Która z liczb dzieli się przez $3$?',
    promptAria: 'Która z liczb dzieli się przez 3?',
    correctAnswer: '$123$',
    distractors: ['$124$', '$131$'],
    hint: 'Suma cyfr liczby $123$ wynosi $1+2+3=6$, a $6$ dzieli się przez $3$.',
  },
  {
    id: 's1_pow_2_5',
    chapterId: 'math_ch02',
    tier: 1,
    prompt: 'Ile wynosi potęga $2^5$?',
    promptAria: 'Ile wynosi 2 do potęgi 5?',
    correctAnswer: '$32$',
    distractors: ['$10$', '$64$'],
    hint: '$2^5 = 2 \\cdot 2 \\cdot 2 \\cdot 2 \\cdot 2 = 32$.',
  },
  {
    id: 's1_sqrt_144',
    chapterId: 'math_ch02',
    tier: 1,
    prompt: 'Oblicz pierwiastek $\\sqrt{144}$.',
    promptAria: 'Oblicz pierwiastek kwadratowy ze 144.',
    correctAnswer: '$12$',
    distractors: ['$14$', '$72$'],
    hint: 'Ponieważ $12^2 = 144$, to $\\sqrt{144} = 12$.',
  },
  {
    id: 's1_pow_10_3',
    chapterId: 'math_ch02',
    tier: 1,
    prompt: 'Ile wynosi $10^3$?',
    promptAria: 'Ile wynosi 10 do potęgi 3?',
    correctAnswer: '$1000$',
    distractors: ['$30$', '$100$'],
    hint: '$10^3$ to jedynka i trzy zera, czyli $1000$.',
  },
  {
    id: 's1_sqrt_81',
    chapterId: 'math_ch02',
    tier: 1,
    prompt: 'Ile wynosi $\\sqrt{81}$?',
    promptAria: 'Ile wynosi pierwiastek kwadratowy z 81?',
    correctAnswer: '$9$',
    distractors: ['$8$', '$27$'],
    hint: 'Bo $9 \\cdot 9 = 81$.',
  },
  {
    id: 's1_eq_3x_27',
    chapterId: 'math_ch03',
    tier: 1,
    prompt: 'Rozwiąż równanie $3x = 27$.',
    promptAria: 'Rozwiąż równanie 3 x równa się 27.',
    correctAnswer: '$x = 9$',
    distractors: ['$x = 8$', '$x = 24$'],
    hint: 'Dzielimy obie strony przez $3$: $x = 27 : 3 = 9$.',
  },
  {
    id: 's1_eq_x_plus_7',
    chapterId: 'math_ch03',
    tier: 1,
    prompt: 'Dla jakiego $x$ zachodzi $x + 7 = 15$?',
    promptAria: 'Dla jakiego x zachodzi x plus 7 równa się 15?',
    correctAnswer: '$8$',
    distractors: ['$22$', '$7$'],
    hint: 'Odejmujemy $7$ od obu stron: $x = 15 - 7 = 8$.',
  },
  {
    id: 's1_tri_angle',
    chapterId: 'math_ch04',
    tier: 1,
    prompt: 'Dwa kąty trójkąta mają $50^\\circ$ i $60^\\circ$. Ile ma trzeci kąt?',
    promptAria: 'Dwa kąty trójkąta mają 50 stopni i 60 stopni. Ile ma trzeci kąt?',
    correctAnswer: '$70^\\circ$',
    distractors: ['$80^\\circ$', '$110^\\circ$'],
    hint: 'Suma kątów w trójkącie to $180^\\circ$, więc $180^\\circ - 110^\\circ = 70^\\circ$.',
  },
  {
    id: 's1_rect_perim',
    chapterId: 'math_ch05',
    tier: 1,
    prompt: 'Obwód prostokąta o bokach $4\\text{ cm}$ i $6\\text{ cm}$ wynosi:',
    promptAria: 'Obwód prostokąta o bokach 4 centymetry i 6 centymetrów wynosi:',
    correctAnswer: '$20\\text{ cm}$',
    distractors: ['$24\\text{ cm}$', '$10\\text{ cm}$'],
    hint: 'Obwód prostokąta to $2 \\cdot (4 + 6) = 20\\text{ cm}$.',
  },
  {
    id: 's1_sq_area',
    chapterId: 'math_ch05',
    tier: 1,
    prompt: 'Pole kwadratu o boku $7\\text{ cm}$ to:',
    promptAria: 'Pole kwadratu o boku 7 centymetrów to:',
    correctAnswer: '$49\\text{ cm}^2$',
    distractors: ['$28\\text{ cm}^2$', '$14\\text{ cm}^2$'],
    hint: 'Pole kwadratu wynosi $a^2 = 7^2 = 49\\text{ cm}^2$.',
  },
  {
    id: 's1_cube_edges',
    chapterId: 'math_ch06',
    tier: 1,
    prompt: 'Ile krawędzi ma sześcian?',
    promptAria: 'Ile krawędzi ma sześcian?',
    correctAnswer: '$12$',
    distractors: ['$8$', '$6$'],
    hint: 'Sześcian ma $6$ ścian, $8$ wierzchołków i $12$ krawędzi.',
  },
  {
    id: 's1_avg_4_8_12',
    chapterId: 'math_ch07',
    tier: 1,
    prompt: 'Średnia arytmetyczna liczb $4$, $8$ i $12$ to:',
    promptAria: 'Średnia arytmetyczna liczb 4, 8 i 12 to:',
    correctAnswer: '$8$',
    distractors: ['$6$', '$10$'],
    hint: 'Suma $4 + 8 + 12 = 24$, dzielimy przez $3$: $24 : 3 = 8$.',
  },
  {
    id: 's1_neg_add',
    chapterId: 'math_ch01',
    tier: 1,
    prompt: 'Oblicz $-6 + 11$.',
    promptAria: 'Oblicz minus 6 plus 11.',
    correctAnswer: '$5$',
    distractors: ['$-5$', '$17$'],
    hint: 'Zaczynamy od $-6$ i idziemy $11$ jednostek w prawo, czyli $11 - 6 = 5$.',
  },

  // =========================================================================
  // TIER 2 — Rdzeń E8 (bramki 5–8)
  // =========================================================================
  {
    id: 's2_pct_15_200',
    chapterId: 'math_ch01',
    tier: 2,
    prompt: 'Ile wynosi $15\\%$ z liczby $200$?',
    promptAria: 'Ile wynosi 15 procent z liczby 200?',
    correctAnswer: '$30$',
    distractors: ['$15$', '$45$'],
    hint: '$10\\%$ z $200$ to $20$, a $5\\%$ to $10$, razem $30$.',
  },
  {
    id: 's2_frac_add',
    chapterId: 'math_ch01',
    tier: 2,
    prompt: 'Oblicz sumę $\\frac{1}{2} + \\frac{1}{4}$.',
    promptAria: 'Oblicz sumę jedna druga plus jedna czwarta.',
    correctAnswer: '$\\frac{3}{4}$',
    distractors: ['$\\frac{2}{6}$', '$\\frac{1}{6}$'],
    hint: 'Sprowadzamy do wspólnego mianownika $4$: $\\frac{2}{4} + \\frac{1}{4} = \\frac{3}{4}$.',
  },
  {
    id: 's2_ratio_map',
    chapterId: 'math_ch01',
    tier: 2,
    prompt: 'Na mapie w skali $1:100\\,000$ odcinek $2\\text{ cm}$ oznacza w terenie:',
    promptAria: 'Na mapie w skali 1 do 100000 odcinek 2 centymetry oznacza w terenie:',
    correctAnswer: '$2\\text{ km}$',
    distractors: ['$200\\text{ m}$', '$20\\text{ km}$'],
    hint: 'Skala $1:100\\,000$ to $1\\text{ cm} = 1\\text{ km}$, więc $2\\text{ cm} = 2\\text{ km}$.',
  },
  {
    id: 's2_pow_mul',
    chapterId: 'math_ch02',
    tier: 2,
    prompt: 'Zapisz w postaci jednej potęgi: $2^3 \\cdot 2^4$.',
    promptAria: 'Zapisz w postaci jednej potęgi: 2 do 3 razy 2 do 4.',
    correctAnswer: '$2^7$',
    distractors: ['$2^{12}$', '$4^7$'],
    hint: 'Przy mnożeniu potęg o tej samej podstawie dodajemy wykładniki: $3 + 4 = 7$.',
  },
  {
    id: 's2_pow_div',
    chapterId: 'math_ch02',
    tier: 2,
    prompt: 'Uprość iloraz $5^6 : 5^2$.',
    promptAria: 'Uprość iloraz 5 do 6 podzielone przez 5 do 2.',
    correctAnswer: '$5^4$',
    distractors: ['$5^3$', '$1^4$'],
    hint: 'Przy dzieleniu potęg o tej samej podstawie odejmujemy wykładniki: $6 - 2 = 4$.',
  },
  {
    id: 's2_sqrt_sum_sep',
    chapterId: 'math_ch02',
    tier: 2,
    prompt: 'Oblicz $\\sqrt{49} + \\sqrt{16}$.',
    promptAria: 'Oblicz pierwiastek z 49 plus pierwiastek z 16.',
    correctAnswer: '$11$',
    distractors: ['$\\sqrt{65}$', '$13$'],
    hint: '$\\sqrt{49} = 7$ i $\\sqrt{16} = 4$, więc $7 + 4 = 11$.',
  },
  {
    id: 's2_cbrt_27',
    chapterId: 'math_ch02',
    tier: 2,
    prompt: 'Ile wynosi pierwiastek sześcienny $\\sqrt[3]{27}$?',
    promptAria: 'Ile wynosi pierwiastek sześcienny z 27?',
    correctAnswer: '$3$',
    distractors: ['$9$', '$6$'],
    hint: 'Ponieważ $3^3 = 27$, to $\\sqrt[3]{27} = 3$.',
  },
  {
    id: 's2_eq_2x_minus_5',
    chapterId: 'math_ch03',
    tier: 2,
    prompt: 'Rozwiąż równanie $2x - 5 = 11$.',
    promptAria: 'Rozwiąż równanie 2 x minus 5 równa się 11.',
    correctAnswer: '$x = 8$',
    distractors: ['$x = 3$', '$x = 6$'],
    hint: 'Dodajemy $5$: $2x = 16$, a potem dzielimy przez $2$: $x = 8$.',
  },
  {
    id: 's2_alg_reduce',
    chapterId: 'math_ch03',
    tier: 2,
    prompt: 'Zredukuj wyrazy podobne: $5a - 2a + a$.',
    promptAria: 'Zredukuj wyrazy podobne: 5a minus 2a plus a.',
    correctAnswer: '$4a$',
    distractors: ['$3a$', '$4a^3$'],
    hint: '$5a - 2a + 1a = (5 - 2 + 1)a = 4a$.',
  },
  {
    id: 's2_alg_sub',
    chapterId: 'math_ch03',
    tier: 2,
    prompt: 'Oblicz wartość $3x - 2$ dla $x = 4$.',
    promptAria: 'Oblicz wartość 3 x minus 2 dla x równego 4.',
    correctAnswer: '$10$',
    distractors: ['$6$', '$14$'],
    hint: 'Podstawiamy $x = 4$: $3 \\cdot 4 - 2 = 12 - 2 = 10$.',
  },
  {
    id: 's2_tri_area',
    chapterId: 'math_ch04',
    tier: 2,
    prompt: 'Pole trójkąta o podstawie $8$ i wysokości $5$ wynosi:',
    promptAria: 'Pole trójkąta o podstawie 8 i wysokości 5 wynosi:',
    correctAnswer: '$20$',
    distractors: ['$40$', '$13$'],
    hint: 'Pole trójkąta to $P = \\frac{1}{2} \\cdot a \\cdot h = \\frac{8 \\cdot 5}{2} = 20$.',
  },
  {
    id: 's2_pythagoras_3_4',
    chapterId: 'math_ch04',
    tier: 2,
    prompt: 'Przyprostokątne mają długości $3$ i $4$. Ile ma przeciwprostokątna?',
    promptAria: 'Przyprostokątne mają długości 3 i 4. Ile ma przeciwprostokątna?',
    correctAnswer: '$5$',
    distractors: ['$7$', '$6$'],
    hint: 'Z twierdzenia Pitagorasa: $c = \\sqrt{3^2 + 4^2} = \\sqrt{25} = 5$.',
  },
  {
    id: 's2_sq_diag',
    chapterId: 'math_ch05',
    tier: 2,
    prompt: 'Przekątna kwadratu o boku $4$ ma długość:',
    promptAria: 'Przekątna kwadratu o boku 4 ma długość:',
    correctAnswer: '$4\\sqrt{2}$',
    distractors: ['$8$', '$4\\sqrt{3}$'],
    hint: 'Przekątna kwadratu o boku $a$ ma długość $a\\sqrt{2}$.',
  },
  {
    id: 's2_quad_angles',
    chapterId: 'math_ch05',
    tier: 2,
    prompt: 'Suma miar kątów wewnętrznych każdego czworokąta to:',
    promptAria: 'Suma miar kątów wewnętrznych każdego czworokąta to:',
    correctAnswer: '$360^\\circ$',
    distractors: ['$180^\\circ$', '$270^\\circ$'],
    hint: 'Przekątna dzieli czworokąt na dwa trójkąty: $2 \\cdot 180^\\circ = 360^\\circ$.',
  },
  {
    id: 's2_xy_origin_sym',
    chapterId: 'math_ch05',
    tier: 2,
    prompt: 'Punkt symetryczny do $A(3, -2)$ względem osi $OX$ to:',
    promptAria: 'Punkt symetryczny do A o współrzędnych 3 i minus 2 względem osi OX to:',
    correctAnswer: '$(3, 2)$',
    distractors: ['$(-3, -2)$', '$(-3, 2)$'],
    hint: 'Symetria względem osi $OX$ zmienia znak tylko drugiej współrzędnej ($y$).',
  },
  {
    id: 's2_cube_vol',
    chapterId: 'math_ch06',
    tier: 2,
    prompt: 'Objętość sześcianu o krawędzi $3\\text{ cm}$ wynosi:',
    promptAria: 'Objętość sześcianu o krawędzi 3 centymetry wynosi:',
    correctAnswer: '$27\\text{ cm}^3$',
    distractors: ['$9\\text{ cm}^3$', '$54\\text{ cm}^3$'],
    hint: 'Objętość sześcianu to $V = a^3 = 3^3 = 27\\text{ cm}^3$.',
  },
  {
    id: 's2_prism_vol',
    chapterId: 'math_ch06',
    tier: 2,
    prompt: 'Prostopadłościan ma wymiary $2 \\times 3 \\times 5$. Jego objętość to:',
    promptAria: 'Prostopadłościan ma wymiary 2 na 3 na 5. Jego objętość to:',
    correctAnswer: '$30$',
    distractors: ['$10$', '$62$'],
    hint: 'Objętość prostopadłościanu to iloczyn wymiarów: $2 \\cdot 3 \\cdot 5 = 30$.',
  },
  {
    id: 's2_prob_die_even',
    chapterId: 'math_ch07',
    tier: 2,
    prompt: 'Prawdopodobieństwo wyrzucenia parzystej liczby oczek na kostce to:',
    promptAria: 'Prawdopodobieństwo wyrzucenia parzystej liczby oczek na kostce to:',
    correctAnswer: '$\\frac{1}{2}$',
    distractors: ['$\\frac{1}{3}$', '$\\frac{1}{6}$'],
    hint: 'Są $3$ wyniki parzyste ($2, 4, 6$) z $6$ możliwych: $\\frac{3}{6} = \\frac{1}{2}$.',
  },

  // =========================================================================
  // TIER 3 — Wyzwanie egzaminacyjne CKE (bramki 9–12)
  // =========================================================================
  {
    id: 's3_trap_neg_sq',
    chapterId: 'math_ch02',
    tier: 3,
    prompt: 'Oblicz $(-3)^2 - 3^2$.',
    promptAria: 'Oblicz nawias minus 3 do kwadratu minus 3 do kwadratu.',
    correctAnswer: '$0$',
    distractors: ['$-18$', '$18$'],
    hint: '$(-3)^2 = 9$ oraz $3^2 = 9$, więc $9 - 9 = 0$.',
  },
  {
    id: 's3_trap_sqrt_sum',
    chapterId: 'math_ch02',
    tier: 3,
    prompt: 'Ile wynosi $\\sqrt{9 + 16}$?',
    promptAria: 'Ile wynosi pierwiastek z sumy 9 plus 16?',
    correctAnswer: '$5$',
    distractors: ['$7$', '$12{,}5$'],
    hint: 'Najpierw dodajemy pod pierwiastkiem: $\\sqrt{25} = 5$ (nie $3 + 4$!).',
  },
  {
    id: 's3_pow_zero',
    chapterId: 'math_ch02',
    tier: 3,
    prompt: 'Oblicz $10^0 + 2^3$.',
    promptAria: 'Oblicz 10 do potęgi 0 plus 2 do potęgi 3.',
    correctAnswer: '$9$',
    distractors: ['$8$', '$18$'],
    hint: 'Każda niezerowa liczba do potęgi $0$ daje $1$, więc $1 + 8 = 9$.',
  },
  {
    id: 's3_pow_pow',
    chapterId: 'math_ch02',
    tier: 3,
    prompt: 'Zapisz jako jedną potęgę: $(3^2)^4$.',
    promptAria: 'Zapisz jako jedną potęgę: 3 do potęgi 2 w nawiasie do potęgi 4.',
    correctAnswer: '$3^8$',
    distractors: ['$3^6$', '$3^{16}$'],
    hint: 'Potęgowanie potęgi mnoży wykładniki: $2 \\cdot 4 = 8$.',
  },
  {
    id: 's3_discount_20',
    chapterId: 'math_ch01',
    tier: 3,
    prompt: 'Kurtka za $150\\text{ zł}$ staniała o $20\\%$. Nowa cena to:',
    promptAria: 'Kurtka za 150 złotych staniała o 20 procent. Nowa cena to:',
    correctAnswer: '$120\\text{ zł}$',
    distractors: ['$130\\text{ zł}$', '$125\\text{ zł}$'],
    hint: '$20\\%$ ze $150$ to $30\\text{ zł}$, więc $150 - 30 = 120\\text{ zł}$.',
  },
  {
    id: 's3_frac_div',
    chapterId: 'math_ch01',
    tier: 3,
    prompt: 'Oblicz iloraz $\\frac{3}{4} : \\frac{1}{2}$.',
    promptAria: 'Oblicz iloraz trzy czwarte podzielone przez jedna druga.',
    correctAnswer: '$\\frac{3}{2}$',
    distractors: ['$\\frac{3}{8}$', '$\\frac{2}{3}$'],
    hint: 'Dzielenie przez ułamek to mnożenie przez odwrotność: $\\frac{3}{4} \\cdot 2 = \\frac{3}{2}$.',
  },
  {
    id: 's3_eq_brackets',
    chapterId: 'math_ch03',
    tier: 3,
    prompt: 'Rozwiąż równanie $3(x - 2) = 12$.',
    promptAria: 'Rozwiąż równanie 3 razy nawias x minus 2 równa się 12.',
    correctAnswer: '$x = 6$',
    distractors: ['$x = 4$', '$x = 2$'],
    hint: 'Dzielimy przez $3$: $x - 2 = 4$, więc $x = 6$.',
  },
  {
    id: 's3_alg_minus_paren',
    chapterId: 'math_ch03',
    tier: 3,
    prompt: 'Uprość wyrażenie $5x - (2x - 3)$.',
    promptAria: 'Uprość wyrażenie 5x minus nawias 2x minus 3.',
    correctAnswer: '$3x + 3$',
    distractors: ['$3x - 3$', '$7x - 3$'],
    hint: 'Minus przed nawiasem zmienia znaki w środku: $5x - 2x + 3 = 3x + 3$.',
  },
  {
    id: 's3_pythagoras_6_8',
    chapterId: 'math_ch04',
    tier: 3,
    prompt: 'Przeciwprostokątna ma $10$, a jedna przyprostokątna $6$. Ile ma druga?',
    promptAria: 'Przeciwprostokątna ma 10, a jedna przyprostokątna 6. Ile ma druga?',
    correctAnswer: '$8$',
    distractors: ['$4$', '$7$'],
    hint: 'Z Pitagorasa: $b = \\sqrt{10^2 - 6^2} = \\sqrt{64} = 8$.',
  },
  {
    id: 's3_equilateral_h',
    chapterId: 'math_ch04',
    tier: 3,
    prompt: 'Wysokość trójkąta równobocznego o boku $6$ wynosi:',
    promptAria: 'Wysokość trójkąta równobocznego o boku 6 wynosi:',
    correctAnswer: '$3\\sqrt{3}$',
    distractors: ['$6\\sqrt{3}$', '$3\\sqrt{2}$'],
    hint: 'Wzór na wysokość to $h = \\frac{a\\sqrt{3}}{2} = \\frac{6\\sqrt{3}}{2} = 3\\sqrt{3}$.',
  },
  {
    id: 's3_rhombus_area',
    chapterId: 'math_ch05',
    tier: 3,
    prompt: 'Pole rombu o przekątnych $6$ i $8$ wynosi:',
    promptAria: 'Pole rombu o przekątnych 6 i 8 wynosi:',
    correctAnswer: '$24$',
    distractors: ['$48$', '$14$'],
    hint: 'Pole rombu z przekątnych to $P = \\frac{e \\cdot f}{2} = \\frac{6 \\cdot 8}{2} = 24$.',
  },
  {
    id: 's3_trapezoid_area',
    chapterId: 'math_ch05',
    tier: 3,
    prompt: 'Trapez ma podstawy $4$ i $8$ oraz wysokość $5$. Jego pole to:',
    promptAria: 'Trapez ma podstawy 4 i 8 oraz wysokość 5. Jego pole to:',
    correctAnswer: '$30$',
    distractors: ['$60$', '$20$'],
    hint: 'Pole trapezu to $\\frac{a + b}{2} \\cdot h = \\frac{12}{2} \\cdot 5 = 30$.',
  },
  {
    id: 's3_cube_surface',
    chapterId: 'math_ch06',
    tier: 3,
    prompt: 'Pole powierzchni całkowitej sześcianu o krawędzi $4$ wynosi:',
    promptAria: 'Pole powierzchni całkowitej sześcianu o krawędzi 4 wynosi:',
    correctAnswer: '$96$',
    distractors: ['$64$', '$48$'],
    hint: 'Sześcian ma $6$ jednakowych kwadratów: $P_c = 6 \\cdot 4^2 = 6 \\cdot 16 = 96$.',
  },
  {
    id: 's3_median_5',
    chapterId: 'math_ch07',
    tier: 3,
    prompt: 'Mediana zestawu liczb $2, 7, 3, 9, 4$ wynosi:',
    promptAria: 'Mediana zestawu liczb 2, 7, 3, 9, 4 wynosi:',
    correctAnswer: '$4$',
    distractors: ['$3$', '$5$'],
    hint: 'Po uporządkowaniu rosnąco ($2, 3, 4, 7, 9$) środkowa liczba to $4$.',
  },
  {
    id: 's3_prob_balls',
    chapterId: 'math_ch07',
    tier: 3,
    prompt: 'W pudełku są $3$ kule białe i $7$ czarnych. Szansa wylosowania białej to:',
    promptAria: 'W pudełku są 3 kule białe i 7 czarnych. Szansa wylosowania białej to:',
    correctAnswer: '$0{,}3$',
    distractors: ['$\\frac{3}{7}$', '$0{,}7$'],
    hint: 'Wszystkich kul jest $3 + 7 = 10$, więc prawdopodobieństwo wynosi $\\frac{3}{10} = 0{,}3$.',
  },
  {
    id: 's3_speed_dist',
    chapterId: 'math_ch01',
    tier: 3,
    prompt: 'Rowerzysta jedzie $24\\text{ km/h}$ przez $15\\text{ min}$. Przejedzie:',
    promptAria: 'Rowerzysta jedzie 24 kilometry na godzinę przez 15 minut. Przejedzie:',
    correctAnswer: '$6\\text{ km}$',
    distractors: ['$8\\text{ km}$', '$4\\text{ km}$'],
    hint: '$15\\text{ min}$ to $\\frac{1}{4}$ godziny, więc $24 : 4 = 6\\text{ km}$.',
  },

  // --- Rozszerzenie puli (poolExtra.ts) ---
  ...SURFER_EXTRA_POOL,
];

export const SURFER_CHAPTER_BONUS_POOL: readonly SurferPoolItem[] = [
  // --- math_ch03 (Algebra i równania) ---
  {
    id: 'sb_ch03_t1_1',
    chapterId: 'math_ch03',
    tier: 1,
    prompt: 'Dla jakiego $x$ zachodzi $4x = 36$?',
    promptAria: 'Dla jakiego x zachodzi 4 x równa się 36?',
    correctAnswer: '$9$',
    distractors: ['$8$', '$32$'],
    hint: 'Dzielimy obie strony przez $4$: $36 : 4 = 9$.',
  },
  {
    id: 'sb_ch03_t1_2',
    chapterId: 'math_ch03',
    tier: 1,
    prompt: 'Uprość wyrażenie $3x + 4x$.',
    promptAria: 'Uprość wyrażenie 3 x plus 4 x.',
    correctAnswer: '$7x$',
    distractors: ['$7x^2$', '$12x$'],
    hint: 'Dodajemy współczynniki przy tej samej zmiennej: $(3 + 4)x = 7x$.',
  },
  {
    id: 'sb_ch03_t2_1',
    chapterId: 'math_ch03',
    tier: 2,
    prompt: 'Rozwiąż równanie $5x + 3 = 23$.',
    promptAria: 'Rozwiąż równanie 5 x plus 3 równa się 23.',
    correctAnswer: '$x = 4$',
    distractors: ['$x = 5$', '$x = 20$'],
    hint: 'Odejmujemy $3$: $5x = 20$, stąd $x = 4$.',
  },
  {
    id: 'sb_ch03_t3_1',
    chapterId: 'math_ch03',
    tier: 3,
    prompt: 'Wyznacz $x$ z równania $\\frac{x}{3} + 2 = 6$.',
    promptAria: 'Wyznacz x z równania x przez 3 plus 2 równa się 6.',
    correctAnswer: '$x = 12$',
    distractors: ['$x = 4$', '$x = 18$'],
    hint: 'Najpierw odejmij $2$: $\\frac{x}{3} = 4$, a potem pomnóż przez $3$.',
  },
  {
    id: 'sb_ch03_t3_2',
    chapterId: 'math_ch03',
    tier: 3,
    prompt: 'Rozwiń iloczyn $2(3x - 4) + 5$.',
    promptAria: 'Rozwiń iloczyn 2 razy nawias 3 x minus 4 plus 5.',
    correctAnswer: '$6x - 3$',
    distractors: ['$6x + 1$', '$6x - 9$'],
    hint: 'Mnożymy przez nawias: $6x - 8 + 5 = 6x - 3$.',
  },

  // --- math_ch04 (Kąty, trójkąty i Pitagoras) ---
  {
    id: 'sb_ch04_t1_1',
    chapterId: 'math_ch04',
    tier: 1,
    prompt: 'Kąt przyległy do kąta $65^\\circ$ ma miarę:',
    promptAria: 'Kąt przyległy do kąta 65 stopni ma miarę:',
    correctAnswer: '$115^\\circ$',
    distractors: ['$25^\\circ$', '$125^\\circ$'],
    hint: 'Suma kątów przyległych wynosi $180^\\circ$, więc $180^\\circ - 65^\\circ = 115^\\circ$.',
  },
  {
    id: 'sb_ch04_t1_2',
    chapterId: 'math_ch04',
    tier: 1,
    prompt: 'Kąt przy podstawie trójkąta równoramiennego ma $70^\\circ$. Kąt przy wierzchołku ma:',
    promptAria: 'Kąt przy podstawie trójkąta równoramiennego ma 70 stopni. Kąt przy wierzchołku ma:',
    correctAnswer: '$40^\\circ$',
    distractors: ['$70^\\circ$', '$55^\\circ$'],
    hint: 'Oba kąty przy podstawie mają po $70^\\circ$, więc zostaje $180^\\circ - 140^\\circ = 40^\\circ$.',
  },
  {
    id: 'sb_ch04_t1_3',
    chapterId: 'math_ch04',
    tier: 1,
    prompt: 'Obwód trójkąta równobocznego o boku $8\\text{ cm}$ wynosi:',
    promptAria: 'Obwód trójkąta równobocznego o boku 8 centymetrów wynosi:',
    correctAnswer: '$24\\text{ cm}$',
    distractors: ['$16\\text{ cm}$', '$32\\text{ cm}$'],
    hint: 'Trzy równe boki po $8\\text{ cm}$ dają $3 \\cdot 8 = 24\\text{ cm}$.',
  },
  {
    id: 'sb_ch04_t2_1',
    chapterId: 'math_ch04',
    tier: 2,
    prompt: 'Kąt wierzchołkowy do kąta $42^\\circ$ ma miarę:',
    promptAria: 'Kąt wierzchołkowy do kąta 42 stopni ma miarę:',
    correctAnswer: '$42^\\circ$',
    distractors: ['$138^\\circ$', '$48^\\circ$'],
    hint: 'Kąty wierzchołkowe są zawsze równe.',
  },
  {
    id: 'sb_ch04_t2_2',
    chapterId: 'math_ch04',
    tier: 2,
    prompt: 'Przyprostokątne trójkąta to $5$ i $12$. Ile ma przeciwprostokątna?',
    promptAria: 'Przyprostokątne trójkąta to 5 i 12. Ile ma przeciwprostokątna?',
    correctAnswer: '$13$',
    distractors: ['$17$', '$15$'],
    hint: '$c = \\sqrt{5^2 + 12^2} = \\sqrt{25 + 144} = \\sqrt{169} = 13$.',
  },
  {
    id: 'sb_ch04_t3_1',
    chapterId: 'math_ch04',
    tier: 3,
    prompt: 'Pole trójkąta równobocznego o boku $4$ wynosi:',
    promptAria: 'Pole trójkąta równobocznego o boku 4 wynosi:',
    correctAnswer: '$4\\sqrt{3}$',
    distractors: ['$8\\sqrt{3}$', '$16\\sqrt{3}$'],
    hint: 'Wzór na pole: $P = \\frac{a^2\\sqrt{3}}{4} = \\frac{16\\sqrt{3}}{4} = 4\\sqrt{3}$.',
  },
  {
    id: 'sb_ch04_t3_2',
    chapterId: 'math_ch04',
    tier: 3,
    prompt: 'Trójkąt $30^\\circ$-$60^\\circ$-$90^\\circ$, najdłuższy bok $10$. Krótsza przyprostokątna:',
    promptAria: 'Trójkąt 30, 60, 90 stopni, najdłuższy bok 10. Krótsza przyprostokątna:',
    correctAnswer: '$5$',
    distractors: ['$5\\sqrt{3}$', '$5\\sqrt{2}$'],
    hint: 'Bok naprzeciw kąta $30^\\circ$ jest równy połowie przeciwprostokątnej: $10 : 2 = 5$.',
  },

  // --- math_ch05 (Czworokąty, pola figur i układ XY) ---
  {
    id: 'sb_ch05_t1_1',
    chapterId: 'math_ch05',
    tier: 1,
    prompt: 'Obwód rombu o boku $9\\text{ cm}$ wynosi:',
    promptAria: 'Obwód rombu o boku 9 centymetrów wynosi:',
    correctAnswer: '$36\\text{ cm}$',
    distractors: ['$18\\text{ cm}$', '$81\\text{ cm}$'],
    hint: 'Romb ma cztery równe boki: $4 \\cdot 9 = 36\\text{ cm}$.',
  },
  {
    id: 'sb_ch05_t1_2',
    chapterId: 'math_ch05',
    tier: 1,
    prompt: 'Pole równoległoboku o boku $6$ i wysokości $4$ to:',
    promptAria: 'Pole równoległoboku o boku 6 i wysokości 4 to:',
    correctAnswer: '$24$',
    distractors: ['$12$', '$20$'],
    hint: 'Pole równoległoboku to $P = a \\cdot h = 6 \\cdot 4 = 24$.',
  },
  {
    id: 'sb_ch05_t2_1',
    chapterId: 'math_ch05',
    tier: 2,
    prompt: 'Środek odcinka łączącego punkty $A(2, 4)$ i $B(6, 8)$ to:',
    promptAria: 'Środek odcinka łączącego punkty A 2 i 4 oraz B 6 i 8 to:',
    correctAnswer: '$(4, 6)$',
    distractors: ['$(4, 4)$', '$(8, 12)$'],
    hint: 'Średnia współrzędnych: $(\\frac{2+6}{2}, \\frac{4+8}{2}) = (4, 6)$.',
  },
  {
    id: 'sb_ch05_t3_1',
    chapterId: 'math_ch05',
    tier: 3,
    prompt: 'Pole kwadratu o przekątnej $6$ wynosi:',
    promptAria: 'Pole kwadratu o przekątnej 6 wynosi:',
    correctAnswer: '$18$',
    distractors: ['$36$', '$12$'],
    hint: 'Z przekątnej: $P = \\frac{d^2}{2} = \\frac{36}{2} = 18$.',
  },
  {
    id: 'sb_ch05_t3_2',
    chapterId: 'math_ch05',
    tier: 3,
    prompt: 'Odległość między punktami $P(0, 0)$ i $Q(6, 8)$ wynosi:',
    promptAria: 'Odległość między punktami P 0, 0 i Q 6, 8 wynosi:',
    correctAnswer: '$10$',
    distractors: ['$14$', '$7$'],
    hint: 'Z Pitagorasa w układzie $XY$: $\\sqrt{6^2 + 8^2} = \\sqrt{100} = 10$.',
  },

  // --- math_ch06 (Bryły — graniastosłupy i ostrosłupy) ---
  {
    id: 'sb_ch06_t1_1',
    chapterId: 'math_ch06',
    tier: 1,
    prompt: 'Ile ścian bocznych ma graniastosłup pięciokątny?',
    promptAria: 'Ile ścian bocznych ma graniastosłup pięciokątny?',
    correctAnswer: '$5$',
    distractors: ['$7$', '$10$'],
    hint: 'Liczba ścian bocznych graniastosłupa równa się liczbie boków podstawy ($5$).',
  },
  {
    id: 'sb_ch06_t1_2',
    chapterId: 'math_ch06',
    tier: 1,
    prompt: 'Ile wierzchołków ma ostrosłup czworokątny?',
    promptAria: 'Ile wierzchołków ma ostrosłup czworokątny?',
    correctAnswer: '$5$',
    distractors: ['$4$', '$8$'],
    hint: 'Cztery wierzchołki w podstawie plus wierzchołek ostrosłupa daje $5$.',
  },
  {
    id: 'sb_ch06_t1_3',
    chapterId: 'math_ch06',
    tier: 1,
    prompt: 'Suma długości wszystkich krawędzi sześcianu o boku $2\\text{ cm}$ to:',
    promptAria: 'Suma długości wszystkich krawędzi sześcianu o boku 2 centymetry to:',
    correctAnswer: '$24\\text{ cm}$',
    distractors: ['$12\\text{ cm}$', '$16\\text{ cm}$'],
    hint: 'Sześcian ma $12$ jednakowych krawędzi: $12 \\cdot 2 = 24\\text{ cm}$.',
  },
  {
    id: 'sb_ch06_t2_1',
    chapterId: 'math_ch06',
    tier: 2,
    prompt: 'Ile krawędzi ma graniastosłup sześciokątny?',
    promptAria: 'Ile krawędzi ma graniastosłup sześciokątny?',
    correctAnswer: '$18$',
    distractors: ['$12$', '$8$'],
    hint: 'Graniastosłup o podstawie $n$-kąta ma $3n$ krawędzi: $3 \\cdot 6 = 18$.',
  },
  {
    id: 'sb_ch06_t2_2',
    chapterId: 'math_ch06',
    tier: 2,
    prompt: 'Objętość ostrosłupa o polu podstawy $12$ i wysokości $5$ wynosi:',
    promptAria: 'Objętość ostrosłupa o polu podstawy 12 i wysokości 5 wynosi:',
    correctAnswer: '$20$',
    distractors: ['$60$', '$30$'],
    hint: 'Objętość ostrosłupa: $V = \\frac{1}{3} P_p \\cdot H = \\frac{12 \\cdot 5}{3} = 20$.',
  },
  {
    id: 'sb_ch06_t3_1',
    chapterId: 'math_ch06',
    tier: 3,
    prompt: 'Graniastosłup ma $14$ wierzchołków. Ile krawędzi ma jego podstawa?',
    promptAria: 'Graniastosłup ma 14 wierzchołków. Ile krawędzi ma jego podstawa?',
    correctAnswer: '$7$',
    distractors: ['$14$', '$6$'],
    hint: 'Liczba wierzchołków to $2n$, więc $2n = 14 \\Rightarrow n = 7$.',
  },
  {
    id: 'sb_ch06_t3_2',
    chapterId: 'math_ch06',
    tier: 3,
    prompt: 'Przekątna sześcianu o krawędzi $3$ ma długość:',
    promptAria: 'Przekątna sześcianu o krawędzi 3 ma długość:',
    correctAnswer: '$3\\sqrt{3}$',
    distractors: ['$3\\sqrt{2}$', '$9$'],
    hint: 'Przekątna sześcianu o boku $a$ wynosi $a\\sqrt{3}$.',
  },
  {
    id: 'sb_ch06_t3_3',
    chapterId: 'math_ch06',
    tier: 3,
    prompt: 'Ostrosłup czworokątny: bok podstawy $4$, wysokość ściany $5$. Pole boczne:',
    promptAria: 'Ostrosłup czworokątny: bok podstawy 4, wysokość ściany 5. Pole boczne:',
    correctAnswer: '$40$',
    distractors: ['$80$', '$20$'],
    hint: 'Cztery przystające trójkąty o polu $\\frac{4 \\cdot 5}{2} = 10$ dają razem $40$.',
  },

  // --- math_ch07 (Statystyka i prawdopodobieństwo) ---
  {
    id: 'sb_ch07_t1_1',
    chapterId: 'math_ch07',
    tier: 1,
    prompt: 'Średnia ocen $3, 4, 5, 4$ wynosi:',
    promptAria: 'Średnia ocen 3, 4, 5, 4 wynosi:',
    correctAnswer: '$4$',
    distractors: ['$4{,}5$', '$3{,}5$'],
    hint: 'Suma $3+4+5+4 = 16$, dzielimy przez $4$: $16 : 4 = 4$.',
  },
  {
    id: 'sb_ch07_t1_2',
    chapterId: 'math_ch07',
    tier: 1,
    prompt: 'Rzucamy monetą. Jakie jest prawdopodobieństwo wyrzucenia orła?',
    promptAria: 'Rzucamy monetą. Jakie jest prawdopodobieństwo wyrzucenia orła?',
    correctAnswer: '$\\frac{1}{2}$',
    distractors: ['$\\frac{1}{4}$', '$1$'],
    hint: 'Są dwa jednakowo prawdopodobne wyniki (orzeł lub reszka), więc $\\frac{1}{2}$.',
  },
  {
    id: 'sb_ch07_t1_3',
    chapterId: 'math_ch07',
    tier: 1,
    prompt: 'W klasie jest $12$ dziewcząt i $8$ chłopców. Jaki procent stanowią chłopcy?',
    promptAria: 'W klasie jest 12 dziewcząt i 8 chłopców. Jaki procent stanowią chłopcy?',
    correctAnswer: '$40\\%$',
    distractors: ['$8\\%$', '$60\\%$'],
    hint: 'Wszystkich uczniów jest $20$, a $\\frac{8}{20} = \\frac{40}{100} = 40\\%$.',
  },
  {
    id: 'sb_ch07_t2_1',
    chapterId: 'math_ch07',
    tier: 2,
    prompt: 'Ile jest wszystkich możliwych wyników rzutu dwiema kostkami?',
    promptAria: 'Ile jest wszystkich możliwych wyników rzutu dwiema kostkami?',
    correctAnswer: '$36$',
    distractors: ['$12$', '$18$'],
    hint: 'Każda z $6$ ścian pierwszej kostki łączy się z $6$ ścianami drugiej: $6 \\cdot 6 = 36$.',
  },
  {
    id: 'sb_ch07_t2_2',
    chapterId: 'math_ch07',
    tier: 2,
    prompt: 'Szansa wylosowania asa z talii $52$ kart to:',
    promptAria: 'Szansa wylosowania asa z talii 52 kart to:',
    correctAnswer: '$\\frac{1}{13}$',
    distractors: ['$\\frac{1}{52}$', '$\\frac{4}{13}$'],
    hint: 'W talii są $4$ asy, więc $\\frac{4}{52} = \\frac{1}{13}$.',
  },
  {
    id: 'sb_ch07_t2_3',
    chapterId: 'math_ch07',
    tier: 2,
    prompt: 'Mediana uporządkowanych liczb $1, 3, 5, 9$ to:',
    promptAria: 'Mediana uporządkowanych liczb 1, 3, 5, 9 to:',
    correctAnswer: '$4$',
    distractors: ['$3$', '$5$'],
    hint: 'Dla parzystej liczby danych bierzemy średnią dwóch środkowych: $\\frac{3 + 5}{2} = 4$.',
  },
  {
    id: 'sb_ch07_t3_1',
    chapterId: 'math_ch07',
    tier: 3,
    prompt: 'Średnia trzech liczb to $10$. Dwie z nich to $7$ i $11$. Ile wynosi trzecia?',
    promptAria: 'Średnia trzech liczb to 10. Dwie z nich to 7 i 11. Ile wynosi trzecia?',
    correctAnswer: '$12$',
    distractors: ['$10$', '$9$'],
    hint: 'Suma trzech liczb musi wynosić $3 \\cdot 10 = 30$, więc $30 - 18 = 12$.',
  },
  {
    id: 'sb_ch07_t3_2',
    chapterId: 'math_ch07',
    tier: 3,
    prompt: 'Prawdopodobieństwo wyrzucenia liczby większej niż $4$ na kostce to:',
    promptAria: 'Prawdopodobieństwo wyrzucenia liczby większej niż 4 na kostce to:',
    correctAnswer: '$\\frac{1}{3}$',
    distractors: ['$\\frac{1}{2}$', '$\\frac{2}{3}$'],
    hint: 'Większe niż $4$ są oczka $5$ i $6$, czyli $2$ z $6$: $\\frac{2}{6} = \\frac{1}{3}$.',
  },
];

const VALID_CHAPTER_IDS = new Set([
  'math_ch01',
  'math_ch02',
  'math_ch03',
  'math_ch04',
  'math_ch05',
  'math_ch06',
  'math_ch07',
]);

function hasBalancedDollarDelimiters(text: string): boolean {
  return (text.match(/\$/g)?.length ?? 0) % 2 === 0;
}

/**
 * Waliduje spójność puli pytań Surfera: unikalne ID, 3 różne odpowiedzi,
 * zbalansowane znaczniki KaTeX `$`, opisy dostępności i pokrycie poziomów 1–3.
 */
export function validateSurferPool(
  pool: readonly SurferPoolItem[] = SURFER_E8_POOL,
  validChapters: ReadonlySet<string> = VALID_CHAPTER_IDS
): string[] {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const tierCounts: Record<SurferDifficultyTier, number> = { 1: 0, 2: 0, 3: 0 };

  for (const item of pool) {
    if (!item.id.trim()) {
      errors.push('Element puli ma puste ID.');
    } else if (seenIds.has(item.id)) {
      errors.push(`Zduplikowane ID w puli Surfera: ${item.id}`);
    }
    seenIds.add(item.id);

    if (!validChapters.has(item.chapterId)) {
      errors.push(`${item.id}: nieznany dział ${item.chapterId}`);
    }
    if (!item.prompt.trim() || !hasBalancedDollarDelimiters(item.prompt)) {
      errors.push(`${item.id}: niepoprawna treść pytania.`);
    }
    if (!item.promptAria.trim()) {
      errors.push(`${item.id}: brak opisu dostępności promptAria.`);
    }
    if (!item.hint.trim() || !hasBalancedDollarDelimiters(item.hint)) {
      errors.push(`${item.id}: niepoprawna wskazówka hint.`);
    }

    const allAnswers = [item.correctAnswer, item.distractors[0], item.distractors[1]];
    const normalized = new Set<string>();
    for (const ans of allAnswers) {
      if (!ans.trim() || !hasBalancedDollarDelimiters(ans)) {
        errors.push(`${item.id}: niepoprawna odpowiedź "${ans}".`);
      }
      normalized.add(answerValueKey(ans));
    }
    // Równoważne zapisy (0,5 i ½, 25% i ¼) to dwie poprawne bramki — też odrzucamy.
    if (normalized.size !== 3) {
      errors.push(`${item.id}: odpowiedzi nie są parami różne (także co do wartości).`);
    }

    tierCounts[item.tier] += 1;
  }

  for (const tier of [1, 2, 3] as const) {
    if (tierCounts[tier] < 12) {
      errors.push(`Za mało pytań w poziomie trudności ${tier}: ${tierCounts[tier]}.`);
    }
  }

  return errors;
}

/** Zwraca pulę Surfera przefiltrowaną pod wskazany dział (lub pełną pulę dla Miksu E8). */
export function getSurferPoolForChapter(
  chapterId?: string | null
): readonly SurferPoolItem[] {
  if (!chapterId || !VALID_CHAPTER_IDS.has(chapterId)) {
    return SURFER_E8_POOL;
  }
  return [
    ...SURFER_E8_POOL.filter((item) => item.chapterId === chapterId),
    ...SURFER_CHAPTER_BONUS_POOL.filter((item) => item.chapterId === chapterId),
  ];
}

export function getSurferPoolByVersion(
  poolVersion: string
): readonly SurferPoolItem[] | null {
  if (poolVersion === SURFER_POOL_VERSION) {
    return SURFER_E8_POOL;
  }
  const prefix = `${SURFER_POOL_VERSION}:`;
  if (poolVersion === `${prefix}polish`) return SURFER_POLISH_POOL;
  if (poolVersion === `${prefix}english`) return SURFER_ENGLISH_POOL;
  if (poolVersion.startsWith(prefix)) {
    const chapterId = poolVersion.slice(prefix.length);
    if (VALID_CHAPTER_IDS.has(chapterId)) {
      return getSurferPoolForChapter(chapterId);
    }
  }
  return null;
}
