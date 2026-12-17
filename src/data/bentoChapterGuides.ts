import type { BentoTheoryCard } from '../types/domain';

export const CHAPTER_BENTO_GUIDES: Record<string, BentoTheoryCard[]> = {
  // =========================================================================
  // MATEMATYKA (math_ch01 .. math_ch07)
  // =========================================================================
  math_ch01: [
    {
      id: 'essence',
      title: 'Liczby, ułamki i procenty w pigułce',
      subtitle: 'Fundament punktów pewnych na arkuszu E8',
      bullets: [
        '**Kolejność działań:** nawiasy $\\rightarrow$ potęgi i pierwiastki $\\rightarrow$ mnożenie i dzielenie (od lewej do prawej) $\\rightarrow$ dodawanie i odejmowanie.',
        '**Ułamki:** przy dodawaniu i odejmowaniu sprowadź do wspólnego mianownika; przy dzieleniu pomnóż przez odwrotność dzielnika.',
        '**Podzielność i NWD/NWW:** liczba dzieli się przez $3$ (lub $9$), gdy suma jej cyfr dzieli się przez $3$ (lub $9$); przez $4$, gdy dwie ostatnie cyfry tworzą liczbę podzielną przez $4$.',
        '**Procenty i prędkość:** $p\\% = \\frac{p}{100}$, a w zadaniach z ruchem pamiętaj o zamianie minut na godziny (np. $15\\text{ min} = \\frac{1}{4}\\text{ h}$).',
      ],
    },
    {
      id: 'formulas',
      title: 'Kluczowe wzory arytmetyczne',
      subtitle: 'Zapisz w głowie przed każdym zadaniem tekstowym',
      formulas: [
        {
          name: 'Procent danej liczby i zmiana procentowa',
          latex: 'p\\% \\text{ z } a = \\frac{p}{100} \\cdot a \\quad \\text{oraz} \\quad a_{\\text{nowe}} = a \\cdot \\left(1 \\pm \\frac{p}{100}\\right)',
          whenToUse: 'Gdy liczysz podwyżkę, obniżkę ceny lub szukasz części całości.',
        },
        {
          name: 'Droga, prędkość i czas',
          latex: 'v = \\frac{s}{t} \\quad \\Longleftrightarrow \\quad s = v \\cdot t \\quad \\Longleftrightarrow \\quad t = \\frac{s}{v}',
          whenToUse: 'W zadaniach o pociągach, rowerzystach i pieszych (zawsze uzgodnij jednostki!).',
        },
        {
          name: 'Związek NWD i NWW dwóch liczb',
          latex: '\\text{NWD}(a, b) \\cdot \\text{NWW}(a, b) = a \\cdot b',
          whenToUse: 'Gdy zadania dotyczą dzielenia zestawów po równo (NWD) lub wspólnych spotkań w cyklach (NWW).',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Cenę kurtki $240\\text{ zł}$ obniżono o $25\\%$, a potem podwyższono o $10\\%$. Jaka jest cena końcowa?',
      steps: [
        {
          stepNumber: 1,
          title: 'Oblicz cenę po obniżce o 25%',
          content: 'Po obniżce o $25\\%$ zostaje $75\\%$ ceny początkowej.',
          equations: ['240 \\cdot 0{,}75 = 180\\text{ zł}'],
        },
        {
          stepNumber: 2,
          title: 'Podwyższ nową cenę o 10%',
          content: 'Podwyżkę $10\\%$ liczysz od aktualnej ceny ($180\\text{ zł}$), a nie od $240\\text{ zł}$.',
          equations: ['180 \\cdot 1{,}1 = 198\\text{ zł}'],
        },
        {
          stepNumber: 3,
          title: 'Zinterpretuj wynik',
          content: 'Cena końcowa wynosi $198\\text{ zł}$ (spadek łączny o $17{,}5\\%$, a nie o $15\\%$).',
          equations: ['\\text{Odpowiedź: } 198\\text{ zł}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Kolejność zmian procentowych',
      subtitle: 'Najczęstszy błąd przy podwójnych obniżkach i podwyżkach',
      trap: {
        wrongTitle: 'ŹLE (dodawanie procentów)',
        wrongMath: '-25\\% + 10\\% = -15\\% \\implies 240 \\cdot 0{,}85 = 204\\text{ zł}',
        wrongNote: 'Procentów z kolejnych etapów nie wolno dodawać ani odejmować, bo każdy dotyczy innej podstawy.',
        rightTitle: 'DOBRZE (mnożenie kolejnych czynników)',
        rightMath: '240 \\cdot 0{,}75 \\cdot 1{,}10 = 198\\text{ zł}',
        rightNote: 'Każdą zmianę zapisuj jako mnożenie przez $(1 \\pm \\frac{p}{100})$ i wykonuj kolejno.',
      },
    },
  ],

  math_ch02: [
    {
      id: 'essence',
      title: 'Potęgi, pierwiastki i notacja wykładnicza',
      subtitle: 'Szybkie upraszczanie wyrażeń bez liczenia wielkich liczb',
      bullets: [
        '**Zero i jeden w wykładniku:** $a^0 = 1$ dla każdego $a \\neq 0$, oraz $a^1 = a$. Ujemna liczba do potęgi parzystej daje wynik dodatni, a do nieparzystej — ujemny.',
        '**Sprowadzanie do wspólnej podstawy:** zamieniaj $4 = 2^2$, $8 = 2^3$, $9 = 3^2$, $27 = 3^3$, $25 = 5^2$, aby połączyć potęgi.',
        '**Pierwiastki:** $\\sqrt{a}$ istnieje dla $a \\ge 0$ i wynik jest nieujemny; $\\sqrt[3]{a}$ istnieje również dla liczb ujemnych (np. $\\sqrt[3]{-8} = -2$).',
        '**Notacja wykładnicza:** $a \\cdot 10^k$, gdzie $1 \\le a < 10$ oraz $k \\in \\mathbb{Z}$ (np. $0{,}0045 = 4{,}5 \\cdot 10^{-3}$).',
      ],
    },
    {
      id: 'formulas',
      title: 'Prawa działań na potęgach i pierwiastkach',
      subtitle: 'Zestaw wzorów z karty E8',
      formulas: [
        {
          name: 'Mnożenie i dzielenie potęg o tej samej podstawie',
          latex: 'a^m \\cdot a^n = a^{m+n} \\qquad \\frac{a^m}{a^n} = a^{m-n} \\qquad (a^m)^n = a^{m \\cdot n}',
          whenToUse: 'Gdy podstawy potęg są równe lub da się je zapisać jako potęgi tej samej liczby.',
        },
        {
          name: 'Ten sam wykładnik',
          latex: 'a^n \\cdot b^n = (a \\cdot b)^n \\qquad \\frac{a^n}{b^n} = \\left(\\frac{a}{b}\\right)^n',
          whenToUse: 'Gdy podstawy są różne, ale wykładniki takie same (np. $2^5 \\cdot 5^5 = 10^5$).',
        },
        {
          name: 'Pierwiastek z iloczynu i ilorazu',
          latex: '\\sqrt{a \\cdot b} = \\sqrt{a} \\cdot \\sqrt{b} \\qquad \\sqrt{\\frac{a}{b}} = \\frac{\\sqrt{a}}{\\sqrt{b}} \\quad (a \\ge 0, b > 0)',
          whenToUse: 'Do wyłączania czynnika przed znak pierwiastka, np. $\\sqrt{72} = \\sqrt{36 \\cdot 2} = 6\\sqrt{2}$.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Uprość wyrażenie $\\frac{8^4 \\cdot 2^3}{4^5}$ i podaj wynik w postaci potęgi liczby $2$',
      steps: [
        {
          stepNumber: 1,
          title: 'Zamień podstawy na potęgi liczby 2',
          content: 'Zauważ, że $8 = 2^3$ oraz $4 = 2^2$.',
          equations: ['8^4 = (2^3)^4 = 2^{12}', '4^5 = (2^2)^5 = 2^{10}'],
        },
        {
          stepNumber: 2,
          title: 'Połącz potęgi w liczniku',
          content: 'Przy mnożeniu o tej samej podstawie dodaj wykładniki.',
          equations: ['2^{12} \\cdot 2^3 = 2^{15}'],
        },
        {
          stepNumber: 3,
          title: 'Podziel licznik przez mianownik',
          content: 'Odejmij wykładnik mianownika od wykładnika licznika.',
          equations: ['\\frac{2^{15}}{2^{10}} = 2^{15-10} = 2^5 = 32'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Minus bez nawiasu i suma pod pierwiastkiem',
      subtitle: 'Dwa błędy, które kosztują najwięcej punktów',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '-3^2 = 9 \\quad \\text{oraz} \\quad \\sqrt{9 + 16} = 3 + 4 = 7',
        wrongNote: 'Brak nawiasu w $-3^2$ oznacza $-(3^2) = -9$, a pierwiastek nie rozdziela się na sumę!',
        rightTitle: 'DOBRZE',
        rightMath: '(-3)^2 = 9, \\; -3^2 = -9 \\quad \\text{oraz} \\quad \\sqrt{9 + 16} = \\sqrt{25} = 5',
        rightNote: 'Zawsze sprawdzaj, czy minus jest w nawiasie, a pod pierwiastkiem najpierw dodaj lub odejmij liczby.',
      },
    },
  ],

  math_ch03: [
    {
      id: 'essence',
      title: 'Wyrażenia algebraiczne, równania i proporcje',
      subtitle: 'Przekładanie tekstu zadania na język algebry',
      bullets: [
        '**Wyrazy podobne:** możesz dodawać i odejmować tylko jednomiany z dokładnie taką samą częścią literową (np. $3x^2 + 5x^2 = 8x^2$, ale $3x^2 + 5x$ już nie uprościsz).',
        '**Opuszczanie nawiasów:** minus przed nawiasem zmienia znak KAŻDEGO wyrazu w środku: $-(2x - 5) = -2x + 5$.',
        '**Równania liniowe:** przenosząc wyraz na drugą stronę znaku $=$, zmień jego znak na przeciwny; na końcu podziel przez współczynnik przy niewiadomej.',
        '**Proporcje:** z równości $\\frac{a}{b} = \\frac{c}{d}$ wynika mnożenie „na krzyż”: $a \\cdot d = b \\cdot c$.',
      ],
    },
    {
      id: 'formulas',
      title: 'Kluczowe schematy algebraiczne',
      subtitle: 'Narzędzia do równań i przekształcania wzorów',
      formulas: [
        {
          name: 'Mnożenie sumy przez jednomian i sumy przez sumę',
          latex: 'a(b + c) = ab + ac \\qquad (a + b)(c + d) = ac + ad + bc + bd',
          whenToUse: 'Gdy upraszczasz wyrażenie przed podstawieniem liczby lub rozwiązaniem równania.',
        },
        {
          name: 'Mnożenie na krzyż w proporcji',
          latex: '\\frac{a}{b} = \\frac{c}{d} \\iff a \\cdot d = b \\cdot c \\quad (b \\neq 0, d \\neq 0)',
          whenToUse: 'W zadaniach ze skalą, przepisami kulinarnymi, podobieństwem i procentami.',
        },
        {
          name: 'Średnia i równania z treścią',
          latex: '\\text{liczba o } p\\% \\text{ większa od } x: \\; x + \\frac{p}{100}x',
          whenToUse: 'Gdy w zadaniu tekstowym jedna wielkość jest opisana względem drugiej.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Rozwiąż równanie $\\frac{x - 1}{3} = \\frac{x + 5}{6}$',
      steps: [
        {
          stepNumber: 1,
          title: 'Pomnóż obustronnie przez wspólny mianownik (lub na krzyż)',
          content: 'Mnożymy obie strony przez $6$, aby pozbyć się ułamków.',
          equations: ['2(x - 1) = x + 5'],
        },
        {
          stepNumber: 2,
          title: 'Opuść nawiasy i przenieś niewiadome na jedną stronę',
          content: 'Wykonaj mnożenie, a następnie przenieś $x$ na lewo i $-2$ na prawo.',
          equations: ['2x - 2 = x + 5', '2x - x = 5 + 2'],
        },
        {
          stepNumber: 3,
          title: 'Podaj wynik i sprawdź',
          content: 'Podstaw $x = 7$ do równania wyjściowego: $\\frac{6}{3} = 2$ i $\\frac{12}{6} = 2$.',
          equations: ['x = 7'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Minus przed ułamkiem i nawiasem',
      subtitle: 'Uważaj na zmianę znaków wszystkich wyrazów w liczniku',
      trap: {
        wrongTitle: 'ŹLE (zmiana znaku tylko pierwszego wyrazu)',
        wrongMath: '1 - \\frac{x - 3}{2} = \\frac{2 - x - 3}{2}',
        wrongNote: 'Kreska ułamkowa działa jak nawias! Minus przed ułamkiem zmienia znak całego licznika.',
        rightTitle: 'DOBRZE (kreska ułamkowa jak nawias)',
        rightMath: '1 - \\frac{x - 3}{2} = \\frac{2 - (x - 3)}{2} = \\frac{2 - x + 3}{2} = \\frac{5 - x}{2}',
        rightNote: 'Zawsze wstawiaj licznik w nawias, gdy przed ułamkiem stoi minus.',
      },
    },
  ],

  math_ch04: [
    {
      id: 'essence',
      title: 'Kąty, trójkąty i twierdzenie Pitagorasa',
      subtitle: 'Geometria płaska na egzaminie ósmoklasisty',
      bullets: [
        '**Kąty:** przyległe dają w sumie $180^\\circ$, wierzchołkowe są równe, a przy prostych równoległych kąty odpowiadające i naprzemianległe mają równe miary.',
        '**Trójkąt:** suma kątów wewnętrznych wynosi zawsze $180^\\circ$, a najdłuższy bok musi być krótszy od sumy dwóch pozostałych ($a + b > c$).',
        '**Twierdzenie Pitagorasa:** działa wyłącznie w trójkącie prostokątnym; przeciwprostokątna $c$ leży naprzeciw kąta $90^\\circ$.',
        '**Trójki pitagorejskie:** zapamiętaj $(3, 4, 5)$, $(6, 8, 10)$, $(5, 12, 13)$ — oszczędzają mnóstwo czasu w zadaniach zamkniętych!',
      ],
    },
    {
      id: 'formulas',
      title: 'Wzory na trójkąty i kąty',
      subtitle: 'Twierdzenie Pitagorasa i trójkąty szczególne',
      formulas: [
        {
          name: 'Twierdzenie Pitagorasa',
          latex: 'a^2 + b^2 = c^2',
          whenToUse: 'Gdy znasz dwa boki trójkąta prostokątnego i szukasz trzeciego.',
        },
        {
          name: 'Trójkąt równoboczny o boku a',
          latex: 'h = \\frac{a\\sqrt{3}}{2} \\qquad P = \\frac{a^2\\sqrt{3}}{4}',
          whenToUse: 'W zadaniach z trójkątem równobocznym lub połową takiego trójkąta ($30^\\circ\\text{-}60^\\circ\\text{-}90^\\circ$).',
        },
        {
          name: 'Trójkąt 45°-45°-90° i przekątna kwadratu',
          latex: 'd = a\\sqrt{2} \\qquad \\text{oraz boki } 30^\\circ\\text{-}60^\\circ\\text{-}90^\\circ: \\; a, \\; a\\sqrt{3}, \\; 2a',
          whenToUse: 'Gdy znasz kąty $45^\\circ$ lub $30^\\circ, 60^\\circ$ i wystarczy jeden bok, by znaleźć pozostałe.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Przeciwprostokątna trójkąta prostokątnego ma długość $13\\text{ cm}$, a jedna przyprostokątna $5\\text{ cm}$. Oblicz pole tego trójkąta.',
      steps: [
        {
          stepNumber: 1,
          title: 'Wyznacz drugą przyprostokątną z Pitagorasa',
          content: 'Podstaw $c = 13$ i $a = 5$ do wzoru $a^2 + b^2 = c^2$.',
          equations: ['5^2 + b^2 = 13^2', 'b^2 = 169 - 25 = 144', 'b = 12\\text{ cm}'],
        },
        {
          stepNumber: 2,
          title: 'Oblicz pole trójkąta prostokątnego',
          content: 'Przyprostokątne są jednocześnie podstawą i wysokością.',
          equations: ['P = \\frac{1}{2} \\cdot 5 \\cdot 12 = 30\\text{ cm}^2'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Mylenie przyprostokątnej z przeciwprostokątną',
      subtitle: 'Nie każda szukana krawędź stoi po prawej stronie wzoru',
      trap: {
        wrongTitle: 'ŹLE (dodawanie kwadratu przeciwprostokątnej)',
        wrongMath: 'b^2 = 5^2 + 13^2 = 194',
        wrongNote: 'Najdłuższy bok ($c = 13$) zawsze stoi sam po stronie $= c^2$. Gdy szukasz przyprostokątnej, musisz ODEJMOWAĆ.',
        rightTitle: 'DOBRZE (odejmowanie od kwadratu c)',
        rightMath: 'b^2 = 13^2 - 5^2 = 169 - 25 = 144 \\implies b = 12',
        rightNote: 'Zawsze najpierw wskaż kąt $90^\\circ$ i bok naprzeciwko niego — to jest Twoje $c$.',
      },
    },
  ],

  math_ch05: [
    {
      id: 'essence',
      title: 'Czworokąty, pola figur i układ współrzędnych',
      subtitle: 'Własności figur i punkty na płaszczyźnie XY',
      bullets: [
        '**Równoległobok i romb:** przeciwległe boki są równe i równoległe, a suma kątów przy jednym boku to $180^\\circ$. Przekątne rombu przecinają się pod kątem prostym.',
        '**Trapez:** ma co najmniej jedną parę boków równoległych (podstawy); suma kątów przy każdym ramieniu wynosi $180^\\circ$.',
        '**Układ współrzędnych:** pierwsza współrzędna to $x$ (poziomo), druga to $y$ (pionowo). Punkt na osi $OX$ ma $y = 0$, a na osi $OY$ ma $x = 0$.',
        '**Symetrie:** odbicie względem osi $OX$ zmienia znak $y$: $(x, y) \\mapsto (x, -y)$; względem osi $OY$ zmienia znak $x$: $(x, y) \\mapsto (-x, y)$.',
      ],
    },
    {
      id: 'formulas',
      title: 'Pola czworokątów i wzory w układzie XY',
      subtitle: 'Najważniejsze wzory na figury płaskie',
      formulas: [
        {
          name: 'Pole trapezu i pole rombu',
          latex: 'P_{\\text{trapez}} = \\frac{(a + b) \\cdot h}{2} \\qquad P_{\\text{romb}} = \\frac{e \\cdot f}{2} = a \\cdot h',
          whenToUse: 'Pole rombu policzysz z przekątnych $e, f$ lub z boku i wysokości.',
        },
        {
          name: 'Środek odcinka AB',
          latex: 'S = \\left(\\frac{x_A + x_B}{2}, \\; \\frac{y_A + y_B}{2}\\right)',
          whenToUse: 'Gdy znasz końce odcinka (lub przeciwległe wierzchołki prostokąta/równoległoboku).',
        },
        {
          name: 'Długość odcinka w układzie współrzędnych',
          latex: '|AB| = \\sqrt{(x_B - x_A)^2 + (y_B - y_A)^2}',
          whenToUse: 'To po prostu twierdzenie Pitagorasa zastosowane do różnicy współrzędnych $\\Delta x$ i $\\Delta y$.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Wyznacz pole rombu o przekątnych $10\\text{ cm}$ i $24\\text{ cm}$ oraz długość jego boku',
      steps: [
        {
          stepNumber: 1,
          title: 'Oblicz pole z przekątnych',
          content: 'Podstaw $e = 10$ i $f = 24$ do wzoru na pole rombu.',
          equations: ['P = \\frac{10 \\cdot 24}{2} = 120\\text{ cm}^2'],
        },
        {
          stepNumber: 2,
          title: 'Policz połowy przekątnych',
          content: 'Przekątne rombu dzielą się na połowy pod kątem prostym.',
          equations: ['\\frac{e}{2} = 5\\text{ cm}, \\qquad \\frac{f}{2} = 12\\text{ cm}'],
        },
        {
          stepNumber: 3,
          title: 'Zastosuj twierdzenie Pitagorasa',
          content: 'Bok rombu $a$ jest przeciwprostokątną utworzonego trójkąta.',
          equations: ['a^2 = 5^2 + 12^2 = 169 \\implies a = 13\\text{ cm}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Wysokość a ramię i kolejność współrzędnych',
      subtitle: 'Dwa klasyczne potknięcia w zadaniach z geometrii',
      trap: {
        wrongTitle: 'ŹLE (ramię jako wysokość lub zamiana x z y)',
        wrongMath: 'P_{\\text{równoległoboku}} = a \\cdot b \\quad \\text{lub} \\quad S = (y, x)',
        wrongNote: 'W równoległoboku i trapezie mnożymy przez wysokość prostopadłą do podstawy, a w punkcie $(x, y)$ najpierw jest oś pozioma!',
        rightTitle: 'DOBRZE',
        rightMath: 'P_{\\text{równoległoboku}} = a \\cdot h \\quad \\text{oraz} \\quad P(x, y)',
        rightNote: 'Zawsze sprawdź kąt prosty przy wysokości i kolejność $(x, y)$ na osiach.',
      },
    },
  ],

  math_ch06: [
    {
      id: 'essence',
      title: 'Bryły — graniastosłupy i ostrosłupy',
      subtitle: 'Stereometria na egzaminie ósmoklasisty',
      bullets: [
        '**Graniastosłup prosty:** ma dwie równoległe, przystające podstawy i ściany boczne będące prostokątami; liczba krawędzi podstawy $n$ daje $3n$ krawędzi i $2n$ wierzchołków.',
        '**Ostrosłup:** ma jedną podstawę i ściany boczne będące trójkątami zbiegającymi się w wierzchołku; dla podstawy $n$-kąta ma $2n$ krawędzi i $n+1$ wierzchołków.',
        '**Pitagoras w bryłach:** w ostrosłupie prawidłowym wysokość bryły $H$, wysokość ściany bocznej $h_b$ oraz odcinek w podstawie tworzą trójkąt prostokątny.',
        '**Zamiana jednostek objętości:** $1\\text{ dm}^3 = 1\\text{ litr} = 1000\\text{ cm}^3$, a $1\\text{ m}^3 = 1000\\text{ dm}^3$.',
      ],
    },
    {
      id: 'formulas',
      title: 'Objętości i pola powierzchni brył',
      subtitle: 'Wzory na graniastosłupy, sześcian i ostrosłupy',
      formulas: [
        {
          name: 'Graniastosłup prosty',
          latex: 'V = P_p \\cdot H \\qquad P_c = 2P_p + P_b',
          whenToUse: 'Dla każdego graniastosłupa (prostopadłościanu, trójkątnego, sześciokątnego).',
        },
        {
          name: 'Ostrosłup',
          latex: 'V = \\frac{1}{3} P_p \\cdot H \\qquad P_c = P_p + P_b',
          whenToUse: 'Pamiętaj o czynniku $\\frac{1}{3}$ przy objętości i o tym, że jest tylko JEDNA podstawa!',
        },
        {
          name: 'Sześcian o krawędzi a',
          latex: 'V = a^3 \\qquad P_c = 6a^2 \\qquad d_{\\text{ściany}} = a\\sqrt{2} \\qquad D_{\\text{sześcianu}} = a\\sqrt{3}',
          whenToUse: 'Gdy w zadaniu pojawia się sześcian lub jego przekątna.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'W ostrosłupie prawidłowym czworokątnym krawędź podstawy ma $6\\text{ cm}$, a wysokość ściany bocznej $5\\text{ cm}$. Oblicz objętość.',
      steps: [
        {
          stepNumber: 1,
          title: 'Oblicz pole podstawy (kwadratu)',
          content: 'Podstawą ostrosłupa prawidłowego czworokątnego jest kwadrat o boku $a = 6\\text{ cm}$.',
          equations: ['P_p = 6^2 = 36\\text{ cm}^2'],
        },
        {
          stepNumber: 2,
          title: 'Wyznacz wysokość bryły H z Pitagorasa',
          content: 'Połowa krawędzi podstawy to $\\frac{a}{2} = 3\\text{ cm}$, a wysokość ściany bocznej $h_b = 5\\text{ cm}$ to przeciwprostokątna.',
          equations: ['H^2 + 3^2 = 5^2', 'H^2 = 25 - 9 = 16 \\implies H = 4\\text{ cm}'],
        },
        {
          stepNumber: 3,
          title: 'Oblicz objętość ostrosłupa',
          content: 'Użyj wzoru z czynnikiem $\\frac{1}{3}$.',
          equations: ['V = \\frac{1}{3} \\cdot 36 \\cdot 4 = 48\\text{ cm}^3'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Brak 1/3 w ostrosłupie i jednostki objętości',
      subtitle: 'Dwa najczęstsze powody utraty punktów w stereometrii',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: 'V_{\\text{ostrosłupa}} = P_p \\cdot H \\quad \\text{lub} \\quad 1\\text{ dm}^3 = 100\\text{ cm}^3',
        wrongNote: 'Zapominanie o $\\frac{1}{3}$ oraz przeliczanie objętości jak pola ($10^2$ zamiast $10^3$).',
        rightTitle: 'DOBRZE',
        rightMath: 'V_{\\text{ostrosłupa}} = \\frac{1}{3} P_p \\cdot H \\quad \\text{oraz} \\quad 1\\text{ dm}^3 = 10^3\\text{ cm}^3 = 1000\\text{ cm}^3',
        rightNote: 'Dla objętości zawsze podnoś przelicznik długości do sześcianu ($10^3 = 1000$).',
      },
    },
  ],

  math_ch07: [
    {
      id: 'essence',
      title: 'Statystyka, wykresy i prawdopodobieństwo',
      subtitle: 'Analiza danych i klasyczne zadania losowe',
      bullets: [
        '**Średnia arytmetyczna:** suma wszystkich danych podzielona przez ich liczbę. Jeśli znasz średnią $n$ liczb, od razu znasz ich sumę: $S = \\bar{x} \\cdot n$.',
        '**Wykresy i diagramy:** sprawdzaj dokładnie legendę, jednostki na osiach (np. tysiące, procenty) i skalę słupków.',
        '**Diagram kołowy:** cały okrąg to $100\\%$ i jednocześnie $360^\\circ$ — czyli $1\\% = 3{,}6^\\circ$, a $10\\% = 36^\\circ$.',
        '**Prawdopodobieństwo:** wartość $P(A)$ zawsze spełnia $0 \\le P(A) \\le 1$; wynik podawaj w ułamku nieskracalnym (lub zgodnie z poleceniem).',
      ],
    },
    {
      id: 'formulas',
      title: 'Wzory statystyczne i kombinatoryczne',
      subtitle: 'Szybkie obliczenia dla średniej i losowania',
      formulas: [
        {
          name: 'Średnia arytmetyczna',
          latex: '\\bar{x} = \\frac{x_1 + x_2 + \\dots + x_n}{n} \\iff x_1 + \\dots + x_n = \\bar{x} \\cdot n',
          whenToUse: 'Gdy dopisujesz lub usuwasz element ze zbioru o znanej średniej.',
        },
        {
          name: 'Prawdopodobieństwo klasyczne',
          latex: 'P(A) = \\frac{|A|}{|\\Omega|} = \\frac{\\text{liczba wyników sprzyjających}}{\\text{liczba wszystkich wyników}}',
          whenToUse: 'Gdy możliwych wyników jest skończenie wiele i wszystkie zdarzenia elementarne są jednakowo prawdopodobne, np. przy rzucie symetryczną kostką.',
        },
        {
          name: 'Przelicznik na diagramie kołowym',
          latex: '\\alpha = \\frac{p}{100} \\cdot 360^\\circ = p \\cdot 3{,}6^\\circ',
          whenToUse: 'Gdy zamieniasz procent wycinka na miarę kąta środkowego (i odwrotnie).',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Średnia wieku $4$ osób wynosi $15$ lat. Do grupy dołączyła $5$. osoba i średnia wzrosła do $17$ lat. Ile lat ma nowa osoba?',
      steps: [
        {
          stepNumber: 1,
          title: 'Policz sumę wieku pierwszych 4 osób',
          content: 'Pomnóż średnią przez liczbę osób.',
          equations: ['S_4 = 4 \\cdot 15 = 60\\text{ lat}'],
        },
        {
          stepNumber: 2,
          title: 'Policz sumę wieku wszystkich 5 osób',
          content: 'Nowa średnia dla $5$ osób to $17$ lat.',
          equations: ['S_5 = 5 \\cdot 17 = 85\\text{ lat}'],
        },
        {
          stepNumber: 3,
          title: 'Odejmij sumy',
          content: 'Różnica to dokładnie wiek dołączonej osoby.',
          equations: ['x_5 = 85 - 60 = 25\\text{ lat}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Średnia ze średnich i wynik > 1',
      subtitle: 'Nie uśredniaj średnich o różnych liczebnościach!',
      trap: {
        wrongTitle: 'ŹLE (średnia z samych średnich)',
        wrongMath: '\\bar{x} = \\frac{4{,}0 + 5{,}0}{2} = 4{,}5 \\quad \\text{gdy grupy mają różną liczbę osób}',
        wrongNote: 'Jeśli w jednej klasie jest 10 osób, a w drugiej 20, zwykła średnia z dwóch średnich jest błędna.',
        rightTitle: 'DOBRZE (średnia ważona przez sumy)',
        rightMath: '\\bar{x} = \\frac{10 \\cdot 4{,}0 + 20 \\cdot 5{,}0}{10 + 20} = \\frac{140}{30} = 4\\frac{2}{3}',
        rightNote: 'Zawsze najpierw oblicz łączną sumę punktów/wartości, a dopiero potem podziel przez łączną liczbę obiektów.',
      },
    },
  ],

  // =========================================================================
  // JĘZYK POLSKI (pol_ch01 .. pol_ch07)
  // Kontekst i Lektura → Klucz CKE → Wzorcowy przykład → Typowy błąd
  // =========================================================================
  pol_ch01: [
    {
      id: 'essence',
      title: 'Cztery lektury, które załatwią ci rozprawkę',
      subtitle: 'Opowieść wigilijna, Kamienie na szaniec, Mały Książę, Artysta',
      bullets: [
        '**Opowieść wigilijna (Ch. Dickens):** Scrooge, największy skąpiec w literaturze, w jedną noc widzi swoją przeszłość, teraźniejszość i przyszłość. Po co? Żeby dostać drugą szansę. Idealna lektura na każdy temat o przemianie człowieka.',
        '**Kamienie na szaniec (A. Kamiński):** to nie fikcja, tylko literatura faktu. Trzej prawdziwi koledzy z Szarych Szeregów (Rudy, Alek, Zośka) robią Mały Sabotaż w organizacji „Wawer”, a gdy Gestapo łapie Rudego, pozostali ruszają go odbić spod Arsenału (26 III 1943).',
        '**Mały Książę (A. de Saint-Exupéry):** powiastka filozoficzna, czyli bajka dla dorosłych. Lis przekazuje najważniejsze zdanie lektury: *„Stajesz się odpowiedzialny na zawsze za to, co oswoiłeś”*. Róża to nie kwiatek, tylko wyjątkowa relacja.',
        '**Artysta (S. Mrożek):** groteska o Kogucie, który próbuje udawać lwa, zamiast być sobą. Świetnie kontrastuje z Lisem z Małego Księcia: jeden oswaja, drugi blaguje.',
      ],
    },
    {
      id: 'formulas',
      title: 'Klucz CKE: lektura → gotowy temat rozprawki',
      subtitle: 'Trzy pary, które pokrywają większość tematów o człowieku',
      formulas: [
        {
          name: 'Opowieść wigilijna → druga szansa i wpływ innych',
          latex: 'Przemiana wewnętrzna: Scrooge z chciwego samotnika staje się hojnym opiekunem rodziny Cratchitów',
          whenToUse: 'Tematy o drugiej szansie, wpływie innych ludzi, pieniądzach i samotności.',
        },
        {
          name: 'Kamienie na szaniec → przyjaźń ponad strach',
          latex: 'Braterstwo i odwaga: odbicie Rudego spod Arsenału (26 III 1943), Alek ginie od ran odniesionych w akcji',
          whenToUse: 'Tematy o poświęceniu, przyjaźni w trudnych czasach, honorze i młodości.',
        },
        {
          name: 'Mały Książę → odpowiedzialność za relacje',
          latex: 'Prawdziwa wartość: „Dobrze widzi się tylko sercem” (rozmowa Lisa o Róży)',
          whenToUse: 'Tematy o przyjaźni, miłości, odpowiedzialności i krytyce świata dorosłych.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Wzorcowy przykład: akapit argumentacyjny',
      subtitle: 'Teza: „Prawdziwa przyjaźń wymaga poświęcenia”. Proszę bardzo:',
      steps: [
        {
          stepNumber: 1,
          title: 'Twierdzenie (T): konkretna obietnica',
          content: 'Prawdziwi przyjaciele nie opuszczają się nawet wtedy, gdy ratowanie kolegi zagraża własnemu życiu.',
          equations: ['Funkcja: zapowiadasz dokładnie to, co zaraz udowodnisz.'],
        },
        {
          stepNumber: 2,
          title: 'Przykład (P): konkret z lektury',
          content: 'Gdy Gestapo aresztowało Rudego, Zośka i Alek zaplanowali i przeprowadzili akcję pod Arsenałem, choć ryzykowali życiem. Alek został śmiertelnie ranny.',
          equations: ['Funkcja: egzaminator widzi, że lekturę znasz, a nie zarywasz.'],
        },
        {
          stepNumber: 3,
          title: 'Wniosek częściowy (W): spinamy z tezą',
          content: 'Czyn Zośki i Alka dowodzi, że przyjaźń bywa dla nich ważniejsza niż własne bezpieczeństwo.',
          equations: ['Funkcja: akapit jest domknięty i wraca do tezy.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Typowy błąd: pomylenie bohaterów i duchów',
      subtitle: 'Błąd rzeczowy w rozprawce kosztuje punkty za treść',
      trap: {
        wrongTitle: 'ŹLE (fatalne pomyłki)',
        wrongMath: '„Zośka był katowany przez Gestapo” / „Duch Przyszłości pokazał dzieciństwo Scrooge’a”',
        wrongNote: 'Katowanym był Rudy (Jan Bytnar), a dzieciństwo ukazał Duch Wigilijnej Przeszłości.',
        rightTitle: 'DOBRZE (fakty na wylot)',
        rightMath: 'Rudy = Jan Bytnar, Alek = Maciej Aleksy Dawidowski, Zośka = Tadeusz Zawadzki',
        rightNote: 'Nie jesteś pewien imienia? Pisz pewnym pseudonimem albo nazwiskiem autora. Pomyłka personelu to najtańszy błąd do uniknięcia.',
      },
    },
  ],

  pol_ch02: [
    {
      id: 'essence',
      title: 'Spór o mur, malinowe morderstwo i księga w wierszu',
      subtitle: 'Zemsta, Balladyna, Pan Tadeusz, Dziady cz. II i Kochanowski',
      bullets: [
        '**Zemsta (A. Fredro):** dwaj sąsiedzi, Cześnik Raptusiewicz i Rejent Milczek, prowadzą wojnę o pół muru, w której więcej ginie honoru niż cegieł. W środku krąży Papkin ze swoim „Mocium panie”, a finałową zgodę przypieczętowuje ślub Klary i Wacława.',
        '**Balladyna (J. Słowacki):** tragedia romantyczna z żądzą władzy w tle. Balladyna zabija siostrę Alinę podczas zbierania malin, a potem kolejnych świadków, aż piorun kończy tę listę. Wina zawsze domyka się karą.',
        '**Pan Tadeusz (A. Mickiewicz):** epopeja pisana trzynastozgłoskowcem (7+6). Spór o zamek Horeszków, Jacek Soplica ukryty jako ksiądz Robak, koncert Jankiela i polonez jako symbol jedności narodu.',
        '**Dziady cz. II i Kochanowski:** w *Dziadach* duchy uczą żywych (Zosia, Widmo Złego Pana, Józio i Rózia: *„kto nie doznał goryczy ni razu...”*). U Kochanowskiego: fraszki to krótkie zdania o życiu, pieśni o cnotie i ojczyźnie, a *Treny* to ojciec po stracie Urszulki.',
      ],
    },
    {
      id: 'formulas',
      title: 'Klucz CKE: pojęcia, o które pytają w teście',
      subtitle: 'Komizm, epopeja i moralność duchów w trzech ściągach',
      formulas: [
        {
          name: 'Zemsta: trzy rodzaje komizmu',
          latex: 'Komizm postaci (Papkin) + komizm sytuacyjny (pisanie listu) + komizm słowny („Mocium panie”)',
          whenToUse: 'Gdy pytanie pyta, JAK utwór wywołuje śmiech, a nie tylko gdzie.',
        },
        {
          name: 'Pan Tadeusz: cechy epopei',
          latex: 'Trzynastozgłoskowiec (7+6) + Inwokacja („Litwo! Ojczyzno moja...”) + sceny zbiorowe i obyczajowe',
          whenToUse: 'Przy pytaniach o gatunek, budowę wiersza i rolę narratora.',
        },
        {
          name: 'Dziady cz. II: duchy i ich nauka',
          latex: 'Duchy lekkie (brak cierpienia) → ciężkie (brak litości) → pośrednie (brak miłości)',
          whenToUse: 'Gdy trzeba dopasować ducha do przestrogi, którą zostawia żywym.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Wzorcowy przykład: przemiana Jacka Soplicy',
      subtitle: 'Jak analizować przemianę bohatera na przykładzie spowiedzi Robaka',
      steps: [
        {
          stepNumber: 1,
          title: 'Nazwij winę',
          content: 'Jacek Soplica w gniewie po „czarnej polewce” od Stolnika zastrzelił Horeszkę podczas ataku Moskali. Do tego naród uważał go za zdrajcę.',
          equations: ['Wina: zbrodnia w afekcie + społeczne oskarżenie o zdradę.'],
        },
        {
          stepNumber: 2,
          title: 'Pokaż drogę pokuty',
          content: 'Zmienia nazwisko, zakłada habit bernardyna i jako ksiądz Robak działa dla niepodległości, aż ginie ratując Gerwazego i Tadeusza.',
          equations: ['Pokuta: służba ojczyźnie w ukryciu.'],
        },
        {
          stepNumber: 3,
          title: 'Domknij sens',
          content: 'Przed śmiercią dostaje przebaczenie Gerwazego i zostaje zrehabilitowany. To romantyczny wzorzec odkupienia win przez poświęcenie.',
          equations: ['Wniosek: przemiana ma sens tylko wtedy, gdy potwierdza ją czyn.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Typowy błąd: Cześnik vs Rejent i gatunek Tadeusza',
      subtitle: 'Dwie pomyłki, które najłatwiej wkradają się do wypracowania',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '„Pan Tadeusz to powieść historyczna, a Mocium panie mówi Rejent”',
        wrongNote: '*Pan Tadeusz* to epopeja narodowa pisana wierszem, a „Mocium panie” to znak firmowy Cześnika.',
        rightTitle: 'DOBRZE',
        rightMath: 'Pan Tadeusz = epopeja; Cześnik = „Mocium panie”; Rejent = „Niech się dzieje wola nieba”',
        rightNote: 'Dopilnuj też par: *Treny* to żal ojca po śmierci córki, a fraszki to krótkie, często żartobliwe utwory.',
      },
    },
  ],

  pol_ch03: [
    {
      id: 'essence',
      title: 'Chłopcy z Placu Broni, Hobbit, komiks i mity',
      subtitle: 'Klasyka dla młodszych klas, fantasy i frazeologia z mitologii',
      bullets: [
        '**Chłopcy z Placu Broni (F. Molnár):** chłopcy bronią swojego placu przed Czerwonymi Koszulami. Bohaterem nie jest najsilniejszy, tylko cichy Erno Nemeczek, który płaci za wierność chorobą i niesprawiedliwym oskarżeniem.',
        '**Hobbit (J.R.R. Tolkien):** Bilbo Baggins jest domatorem, który niechętnie wykręca się z drzwi. Za krasnoludami i Gandalfem dociera do Samotnej Góry i wraca jako ktoś zupełnie inny. To podróż, która zmienia bohatera od środka.',
        '**Kajko i Kokosz. Szkoła latania (J. Christa):** komiks, czyli obraz + dymki + tekst. Obrona Mirmiłowa przed Zbójcerzami, mnóstwo humoru i przyjaźń jako wartość.',
        '**Mity greckie:** Prometeusz oddaje ogień ludziom, Syzyf wtacza głaz w nieskończoność, Ikar lekceważy ostrzeżenie Dedala. Z tych historii pochodzą frazeologizmy, które regularnie pojawiają się na E8.',
      ],
    },
    {
      id: 'formulas',
      title: 'Klucz CKE: archetypy, komiks i motyw wędrówki',
      subtitle: 'Trzy pytania, na które musisz mieć gotową odpowiedź',
      formulas: [
        {
          name: 'Archetypy mitologiczne',
          latex: 'Prometeusz (bunt dla dobra ludzi) | Dedal (rozwaga) | Ikar (młodzieńczy zapał)',
          whenToUse: 'Gdy zadanie pyta o postawę bohatera albo uniwersalny wzorzec zachowania.',
        },
        {
          name: 'Cechy komiksu na przykładzie Kajka i Kokosza',
          latex: 'Kadr (rysunek) + dymek (dialog lub myśl) + onomatopeja (dźwiękonaśladownictwo)',
          whenToUse: 'W zadaniach o budowie tekstu ikoniczno-werbalnego.',
        },
        {
          name: 'Motyw wędrówki w Hobbicie',
          latex: 'Wyjście ze strefy komfortu → próby i zagrożenia → wewnętrzne dojrzewanie',
          whenToUse: 'Tematy o podróży, przygodzie i poznawaniu samego siebie.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Wzorcowy przykład: frazeologizm z mitu',
      subtitle: 'Wyjaśnij znaczenie frazeologizmu „syzyfowa praca” i podaj jego źródło',
      steps: [
        {
          stepNumber: 1,
          title: 'Wróć do mitu',
          content: 'Syzyf, król Koryntu, został skazany przez bogów na wtaczanie głazu pod górę. Tuż przed szczytem głaz zawsze staczał się w dół.',
          equations: ['Źródło: mit o Syzyfie z mitologii greckiej.'],
        },
        {
          stepNumber: 2,
          title: 'Przetłumacz na dziś',
          content: 'Dziś mówimy tak o wysiłku długotrwałym, męczącym i bezcelowym, który trzeba zaczynać od nowa.',
          equations: ['Znaczenie: daremny, bezowocny trud.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Typowy błąd: dosłowne czytanie frazeologizmu',
      subtitle: 'Frazeologizm zawsze tłumaczymy w znaczeniu przenośnym',
      trap: {
        wrongTitle: 'ŹLE (opis dosłowny)',
        wrongMath: '„Pięta Achillesa oznacza uraz stopy u biegacza”',
        wrongNote: 'Egzaminator czeka na znaczenie przenośne, nie opis kontuzji.',
        rightTitle: 'DOBRZE (znaczenie przenośne)',
        rightMath: '„Pięta Achillesa to czyjaś najsłabsza strona (np. niecierpliwość).”',
        rightNote: 'Kolejność: najpierw ogólne znaczenie, dopiero potem przykład z życia lub lektury.',
      },
    },
  ],

  pol_ch04: [
    {
      id: 'essence',
      title: 'Fakt, opinia i środki stylistyczne',
      subtitle: 'Jak precyzyjnie odpowiadać na pytania do tekstu i wiersza',
      bullets: [
        '**Fakt a opinia:** fakt możesz sprawdzić (daty, liczby, zdarzenia), opinii nie. Opinię wydają słowa takie jak *uważam, piękny, niestety, najlepszy*. Jeśli widzisz „moim zdaniem”, to na pewno opinia.',
        '**Rodzaje literackie:** **epika** ma narratora i fabułę, **liryka** ma podmiot liryczny i emocje w wierszu, **dramat** gra się w dialogach i didaskaliach.',
        '**Środki stylistyczne, które pojawiają się najczęściej:** epitet, porównanie (*jak, niczym*), metafora (przenośnia), uosobienie (cechy ludzkie), ożywienie (cechy istot żywych), apostrofa (bezpośredni zwrot).',
        '**Funkcje tekstu:** informacyjna podaje fakty, perswazyjna przekonuje (reklamy!), ekspresywna wyraża emocje.',
      ],
    },
    {
      id: 'formulas',
      title: 'Klucz CKE: środki stylistyczne na szybki test',
      subtitle: 'Pary, które mylą się najczęściej w zadaniach zamkniętych',
      formulas: [
        {
          name: 'Uosobienie vs ożywienie',
          latex: 'Uosobienie = cechy ludzkie (mówi, myśli) | Ożywienie = cechy istot żywych (biegnie, śpi)',
          whenToUse: 'Np. „las szepcze” to uosobienie, a „wiatr wyje” to ożywienie.',
        },
        {
          name: 'Porównanie vs metafora',
          latex: 'Porównanie ma łącznik: jak, niczym, niby | Metafora łączy bez łącznika',
          whenToUse: 'Np. „serce jak kamień” (porównanie) vs „kamienne serce” (metafora).',
        },
        {
          name: 'Budowa dramatu',
          latex: 'Tekst główny (dialogi i monologi) + tekst poboczny (didaskalia)',
          whenToUse: 'Przy zadaniach z *Zemsty*, *Balladyny* lub *Dziadów*.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Wzorcowy przykład: nazwij środek i jego funkcję',
      subtitle: 'Wers: „Smutny księżyc patrzył w okno”. Co to jest i po co?',
      steps: [
        {
          stepNumber: 1,
          title: 'Nazwij środek stylistyczny',
          content: 'Księżyc czuje („smutny”) i obserwuje („patrzył”). Nadano mu ludzkie cechy.',
          equations: ['Środek: uosobienie (personifikacja).'],
        },
        {
          stepNumber: 2,
          title: 'Powiedz, po co jest w utworze',
          content: 'Sama nazwa to za mało. Dopisz, co środek robi dla całości.',
          equations: ['Funkcja: nadaje przyrodzie ludzkie uczucia i buduje melancholijny nastrój sceny.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Typowy błąd: autor to nie narrator i nie podmiot liryczny',
      subtitle: 'Najczęstsze potknięcie w zadaniach otwartych do tekstu',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '„Autor w wierszu czuje smutek” / sam cytat bez komentarza',
        wrongNote: 'W wierszu mówi **podmiot liryczny**, w prozie **narrator**. Autor stoi obok tekstu, nie w nim.',
        rightTitle: 'DOBRZE',
        rightMath: '„Podmiot liryczny wyraża smutek, o czym świadczy epitet...”',
        rightNote: 'Gdy polecenie każe „wyjaśnić własnymi słowami”, nie przepisuj zdania z tekstu, tylko sparafrazuj je.',
      },
    },
  ],

  pol_ch05: [
    {
      id: 'essence',
      title: 'Części mowy, fleksja i słowotwórstwo',
      subtitle: 'Gramatyka wyrazu na arkuszu E8',
      bullets: [
        '**Części mowy odmienne:** rzeczownik, czasownik, przymiotnik, liczebnik, zaimek. **Nieodmienne:** przysłówek, przyimek, spójnik, partykuła, wykrzyknik.',
        '**Imiesłowy:** przymiotnikowe odmieniają się przez przypadki (czynny *-ący*, bierny *-ny/-ty*); przysłówkowe są nieodmienne (współczesny *-ąc*, uprzedni *-łszy/-wszy*).',
        '**Słowotwórstwo:** wyraz podstawowy → wyraz pochodny; część wspólna to **podstawa słowotwórcza**, a dodana cząstka (przedrostek, przyrostek, wrostek) to **formant**.',
        '**Relacje znaczeniowe:** synonimy (wyrazy bliskoznaczne), antonimy (przeciwstawne), homonimy (tak samo brzmiące o różnym znaczeniu, np. *zamek*).',
      ],
    },
    {
      id: 'formulas',
      title: 'Klucz CKE: rozpoznawanie form i analiza słowotwórcza',
      subtitle: 'Gotowe schematy pytań gramatycznych',
      formulas: [
        {
          name: 'Imiesłowy przymiotnikowe vs przysłówkowe',
          latex: 'jaki? (-ący, -ny, -ty) → odmienny | jak/kiedy? (-ąc, -łszy, -wszy) → nieodmienny',
          whenToUse: 'Gdy masz rozpoznać imiesłów w zdaniu lub poprawić błąd składniowy.',
        },
        {
          name: 'Budowa wyrazu pochodnego',
          latex: 'dom (podstawa) + -ek (formant przyrostkowy) = domek',
          whenToUse: 'Gdy zadanie każe wskazać wyraz podstawowy, formant lub członka tej samej rodziny wyrazów.',
        },
        {
          name: 'Formy bezosobowe czasownika',
          latex: 'zakończone na -no, -to (zrobiono, zamknięto) oraz bezokolicznik (-ć, -c)',
          whenToUse: 'Gdy szukasz w tekście zdań bezpodmiotowych lub nieosobowych form czasownika.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Wzorcowy przykład: analiza słowotwórcza',
      subtitle: 'Przeprowadź analizę wyrazu „nauczycielka” i wskaż formant',
      steps: [
        {
          stepNumber: 1,
          title: 'Znajdź wyraz podstawowy',
          content: 'Zadaj pytanie: kto to jest nauczycielka? To kobieta będąca nauczycielem.',
          equations: ['Wyraz podstawowy: nauczyciel'],
        },
        {
          stepNumber: 2,
          title: 'Oddziel podstawę od formantu',
          content: 'Część wspólna to „nauczyciel”, a cząstka tworząca nowy wyraz to przyrostek „-ka”.',
          equations: ['nauczyciel + -ka → formant: przyrostek -ka'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Typowy błąd: przymiotnik vs imiesłów',
      subtitle: 'Test jednego pytania: czy wyraz pochodzi od czasownika?',
      trap: {
        wrongTitle: 'ŹLE (mylenie przymiotnika z imiesłowem)',
        wrongMath: '„zielony” i „zmęczony” to ta sama część mowy',
        wrongNote: '„Zielony” nie pochodzi od czasownika, więc to przymiotnik. „Zmęczony” pochodzi od *zmęczyć*, więc to imiesłów przymiotnikowy bierny.',
        rightTitle: 'DOBRZE (test czasownika)',
        rightMath: 'zmęczony ← zmęczyć (imiesłów) | zielony (brak czasownika → przymiotnik)',
        rightNote: 'Zawsze sprawdzaj, czy za wyrazem stoi czynność lub stan pochodzący od czasownika.',
      },
    },
  ],

  pol_ch06: [
    {
      id: 'essence',
      title: 'Składnia, części zdania i interpunkcja',
      subtitle: 'Zdania pojedyncze, złożone i przecinki bez zgadywania',
      bullets: [
        '**Podmiot i orzeczenie** tworzą trzon zdania. Orzeczenie bywa **czasownikowe** (*czyta*) lub **imienne** (*jest uczniem* = łącznik + orzecznik).',
        '**Określenia:** **przydawka** (jaki? czyj? ile?), **dopełnienie** (kogo? czego? komu? o kim?), **okolicznik** (gdzie? kiedy? jak? dlaczego?).',
        '**Zdania złożone:** **współrzędnie** (zdania równorzędne: łączne, rozłączne, przeciwstawne, wynikowe) oraz **podrzędnie** (jedno zdanie odpowiada na pytanie drugiego).',
        '**Interpunkcja:** przecinek przed *ale, lecz, jednak, więc, dlatego, że, który, gdy, ponieważ*, a także przy **imiesłowowym równoważniku zdania** (*Idąc do szkoły, spotkałem kolegę*).',
      ],
    },
    {
      id: 'formulas',
      title: 'Klucz CKE: spójnik decyduje o przecinku',
      subtitle: 'Najpewniejsze reguły interpunkcyjne na E8',
      formulas: [
        {
          name: 'Kiedy NIE stawiamy przecinka (pojedyncze spójniki)',
          latex: 'i, oraz, tudzież, albo, lub, czy, ani, ni (gdy występują raz i łączą zdania współrzędne)',
          whenToUse: 'Uwaga: jeśli spójnik się powtarza („i..., i...”), przed drugim stawiasz przecinek!',
        },
        {
          name: 'Kiedy ZAWSZE stawiamy przecinek',
          latex: 'ale, lecz, jednak, więc, zatem, dlatego, że, iż, aby, ponieważ, który, gdzie',
          whenToUse: 'W zdaniach przeciwstawnych, wynikowych i wszystkich podrzędnych (także przed *ponieważ* i *że*).',
        },
        {
          name: 'Orzeczenie imienne',
          latex: 'łącznik (być, zostać, stać się) + orzecznik (rzeczownik lub przymiotnik)',
          whenToUse: 'Gdy w zadaniu szukasz rodzaju orzeczenia (np. „Marek został kapitanem”).',
        },
      ],
    },
    {
      id: 'example',
      title: 'Wzorcowy przykład: rodzaj zdania złożonego',
      subtitle: '„Zostałem w domu, ponieważ padał ulewny deszcz.” Analizujemy w trzech krokach',
      steps: [
        {
          stepNumber: 1,
          title: 'Policz orzeczenia i wskaż zdanie nadrzędne',
          content: 'Orzeczenia to „zostałem” i „padał”. Nadrzędne jest to, które nie odpowiada na pytanie innego zdania: „Zostałem w domu”.',
          equations: ['[1] Zostałem w domu (nadrzędne)'],
        },
        {
          stepNumber: 2,
          title: 'Zadaj pytanie od zdania nadrzędnego',
          content: 'Pytasz: *dlaczego* zostałem w domu? Odpowiada na to „ponieważ padał ulewny deszcz”.',
          equations: ['Pytanie: dlaczego? / z jakiego powodu?'],
        },
        {
          stepNumber: 3,
          title: 'Nazwij rodzaj zdania',
          content: 'To zdanie złożone podrzędnie okolicznikowe przyczyny.',
          equations: ['[1] → [2] (podrzędne okolicznikowe przyczyny)'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Typowy błąd: przecinek przed „i” oraz „jak”',
      subtitle: 'Nie stawiaj przecinka na wyczucie. Sprawdź funkcję wyrazu',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '„Wziął plecak, i poszedł.” / „Jest szybki, jak gepard.”',
        wrongNote: 'Przed pojedynczym „i” w zdaniu współrzędnym oraz przed porównawczym „jak” (bez orzeczenia) przecinka nie ma.',
        rightTitle: 'DOBRZE',
        rightMath: '„Wziął plecak i poszedł.” / „Zobaczył, jak gepard biegnie.”',
        rightNote: 'Przed „jak” postawisz przecinek tylko wtedy, gdy wprowadza ono zdanie z własnym orzeczeniem.',
      },
    },
  ],

  pol_ch07: [
    {
      id: 'essence',
      title: 'Formy wypowiedzi pisemnej E8',
      subtitle: 'Krótkie formy użytkowe + rozprawka lub opowiadanie (min. 200 słów)',
      bullets: [
        '**Zaproszenie / Ogłoszenie (3 pkt):** komplet **5 informacji**: KTO? KOGO/DO KOGO? NA CO/O CZYM? KIEDY? GDZIE? Plus zwrot grzecznościowy albo argument, który naprawdę zachęca.',
        '**Rozprawka (min. 200 słów):** wstęp z **tezą**, rozwinięcie z co najmniej **dwoma argumentami** popartymi przykładami (w tym z lektury obowiązkowej!) i zakończenie z podsumowaniem.',
        '**Opowiadanie twórcze (min. 200 słów):** fabuła (wstęp, rozwinięcie, punkt kulminacyjny, rozwiązanie), dialog, opis przeżyć lub miejsca i obowiązkowe nawiązanie do lektury z polecenia.',
        '**Struktura to punkty:** akapity i wyrazy łączące (*po pierwsze, z kolei, podsumowując*) pokazują egzaminatorowi, że plan masz w głowie, a nie w marzeniach.',
      ],
    },
    {
      id: 'formulas',
      title: 'Klucz CKE: schematy, które zbierają 100% punktów',
      subtitle: 'Rozprawka, zaproszenie i opowiadanie w trzech wzorach',
      formulas: [
        {
          name: 'Budowa rozprawki E8',
          latex: 'Wstęp (teza) → Argument 1 + lektura → Argument 2 + lektura → Wniosek',
          whenToUse: 'Gdy temat pyta „Czy zgadzasz się ze stwierdzeniem...?” albo wymaga uzasadnienia stanowiska.',
        },
        {
          name: 'Zasada 5 pytań w zaproszeniu i ogłoszeniu',
          latex: 'Nadawca + Odbiorca + Wydarzenie + Czas (data, godzina) + Miejsce',
          whenToUse: 'W krótkiej formie użytkowej: odhacz wszystkie 5 punktów na brudnopisie, zanim zaczniesz pisać.',
        },
        {
          name: 'Elementy twórcze w opowiadaniu',
          latex: 'Dialog + opis przeżyć wewnętrznych + zwrot akcji + znajomość lektury',
          whenToUse: 'Gdy wybierasz opowiadanie, np. o spotkaniu z bohaterem literackim.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Wzorcowy przykład: akapit rozprawki (T-P-W)',
      subtitle: 'Jeden akapit, który wygląda dokładnie tak, jak chce tego CKE',
      steps: [
        {
          stepNumber: 1,
          title: 'Twierdzenie (T)',
          content: 'Po pierwsze, prawdziwa odwaga polega na przezwyciężaniu własnego strachu w imię ważnych wartości.',
          equations: ['Funkcja: nazywasz myśl, którą za chwilę udowodnisz.'],
        },
        {
          stepNumber: 2,
          title: 'Przykład (P) z lektury obowiązkowej',
          content: 'Bilbo Baggins z „Hobbita” bał się nieznanego, ale wyruszył z krasnoludami i uratował towarzyszy w Mrocznej Puszczy.',
          equations: ['Funkcja: dowodzisz, że znasz lekturę.'],
        },
        {
          stepNumber: 3,
          title: 'Wniosek częściowy (W)',
          content: 'Jego zachowanie pokazuje, że bohaterstwo nie wymaga nadludzkiej siły, tylko gotowości do działania mimo obaw.',
          equations: ['Funkcja: zamykasz akapit i wracasz do tezy.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Typowy błąd: streszczenie zamiast argumentacji',
      subtitle: 'Najczęstsze przyczyny utraty punktów w wypracowaniu',
      trap: {
        wrongTitle: 'ŹLE (fabuła bez celu)',
        wrongMath: '„Scrooge był skąpy. Potem przyszły trzy duchy i na końcu kupił indyka.”',
        wrongNote: 'Samo opowiadanie fabuły bez powiązania z tezą to streszczenie. A praca wyraźnie za krótka (≤ 180 słów) dostaje 0 pkt za kompozycję, choć CKE nadal ocenia realizację tematu.',
        rightTitle: 'DOBRZE (przykład podporządkowany tezie)',
        rightMath: '„Przemiana Scrooge’a po wizycie duchów dowodzi, że każdy człowiek ma szansę naprawić swoje błędy.”',
        rightNote: 'Policz słowa na końcu (ok. 10-12 linijek to ok. 100 słów) i odhacz każdy warunek z polecenia.',
      },
    },
  ],

  // =========================================================================
  // JĘZYK ANGIELSKI (eng_ch01 .. eng_ch06)
  // Sytuacja z życia → Złota konstrukcja → Model → Pułapka PL-EN
  // =========================================================================
  eng_ch01: [
    {
      id: 'essence',
      title: 'Zanim wybierzesz czas, odpowiedz na jedno pytanie: KIEDY?',
      subtitle: 'Present Simple/Continuous, Past Simple/Continuous, Present Perfect, Future',
      bullets: [
        '**Rutyna czy teraz?** *I play football every Saturday* (rutyna, Present Simple) vs *I’m playing Fortnite right now* (w tej chwili, Present Continuous). Wskazówki: *always, every day, usually* vs *now, at the moment*.',
        '**Opowiadasz czy opisujesz tło?** *The phone rang while I was cooking.* Krótkie zdarzenie wchodzi przez Past Simple, dłuższe tło stoi w Past Continuous (*while, yesterday, ago*).',
        '**Czy liczy się skutek, nie data?** *I have lost my keys* (nie mam ich do teraz) to Present Perfect: *have/has + III forma* ze słówkami *ever, never, already, yet, just, since, for*.',
        '**Przyszłość ma trzy oblicza:** decyzja na świeżo (*will*), plan (*be going to*), termin z kalendarza (*Present Continuous*, np. *We’re meeting at 6*).',
      ],
    },
    {
      id: 'formulas',
      title: 'Złota konstrukcja: czasowniki i operatory w jednym miejscu',
      subtitle: 'Co stoi przed podmiotem w pytaniu i po podmiocie w przeczeniu',
      formulas: [
        {
          name: 'Present Simple (do/does) vs Past Simple (did)',
          latex: 'Pytanie: Do/Does/Did + S + V (podst.) | Przeczenie: S + don’t/doesn’t/didn’t + V (podst.)',
          whenToUse: 'Po *does* i *did* czasownik wraca do formy podstawowej (bez *-s* i bez *-ed*!).',
        },
        {
          name: 'Present Perfect (skutek widoczny teraz)',
          latex: 'S + have / has + V (III forma), np. have seen, has gone',
          whenToUse: 'Gdy nie podajesz konkretnego czasu w przeszłości, bo liczy się doświadczenie lub efekt teraz.',
        },
        {
          name: 'Past Continuous + Past Simple (when / while)',
          latex: 'While + Past Continuous (tło) | When + Past Simple (nagłe przerwanie)',
          whenToUse: 'Np. *While I was cooking, the phone rang.*',
        },
      ],
    },
    {
      id: 'example',
      title: 'Model: uzupełnij lukę w opowiadaniu',
      subtitle: '„While Tom ______ (walk) to school, he ______ (meet) his best friend.”',
      steps: [
        {
          stepNumber: 1,
          title: 'Rozpoznaj tło (while)',
          content: '*While* wprowadza dłuższą czynność trwającą w przeszłości, czyli Past Continuous. Tom to on/he, więc *was*.',
          equations: ['Tom → was walking'],
        },
        {
          stepNumber: 2,
          title: 'Rozpoznaj nagłe zdarzenie',
          content: 'Spotkanie kolegi to krótkie, jednorazowe zdarzenie: Past Simple z II formą (*meet – met*).',
          equations: ['he → met'],
        },
        {
          stepNumber: 3,
          title: 'Przeczytaj całość na głos',
          content: 'Zdanie brzmi naturalnie i ma spójną oś czasu. To twój najlepszy test końcowy.',
          equations: ['While Tom was walking to school, he met his best friend.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka PL-EN: „did you went” i „have seen yesterday”',
      subtitle: 'Dwa błędy, które bierze się prosto z polskiego kalkowania',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '„Did you went there?” / „I have seen him yesterday.”',
        wrongNote: 'Po *did* czasownik wraca do podstawy, a ze stałym czasem przeszłym (*yesterday, ago*) nie używamy Present Perfect.',
        rightTitle: 'DOBRZE',
        rightMath: '„Did you go there?” / „I saw him yesterday.”',
        rightNote: 'Zanim wybierzesz czas, znajdź w zdaniu określnik czasu: *yesterday, yet, now, every day*. Sam ci podpowiada odpowiedź.',
      },
    },
  ],

  eng_ch02: [
    {
      id: 'essence',
      title: 'Sklep online i zasady szkolne, czyli stopniowanie i modale w akcji',
      subtitle: 'Porównywanie cech oraz obowiązek, zakaz i brak przymusu',
      bullets: [
        '**Porównujesz kurtki w sklepie:** *This jacket is cheaper than that one*, ale *this is the cheapest here*. Krótkie przymiotniki biorą `-er/-est`, dłuższe *more/most* (*more interesting*).',
        '**Wyjątki, które warto znać na pamięć:** *good – better – the best*, *bad – worse – the worst*, *far – farther/further*.',
        '**Regulamin wycieczki:** *must / have to* = musisz, *don’t have to* = nie musisz (możesz, ale nie musisz!), *mustn’t* = nie wolno. Ta różnica decyduje o punktach.',
        '**Too vs enough:** *too expensive* = za drogo (źle), *big enough* = wystarczająco duży, *enough money* = dość pieniędzy.',
      ],
    },
    {
      id: 'formulas',
      title: 'Złota konstrukcja: porównania i modalne bez błędów',
      subtitle: 'Schematy do uzupełniania luk i transformacji',
      formulas: [
        {
          name: 'Porównanie równości (tak ... jak)',
          latex: 'as + przymiotnik (stopień równy!) + as | not as/so + przymiotnik + as',
          whenToUse: 'Między *as ... as* nigdy nie wstawiaj stopnia wyższego: *as tall as*, nie *as taller as*.',
        },
        {
          name: 'Pozycja „too” i „enough”',
          latex: 'too + adj. | adj. + enough | enough + rzeczownik',
          whenToUse: 'Np. *too cold*, *warm enough*, *enough money*. Kolejność to połowa punktów.',
        },
        {
          name: 'Rada, umiejętność i zakaz',
          latex: 'should (powinieneś) | can / be able to (umieć) | mustn’t (zakaz)',
          whenToUse: 'Po modalnych (*can, should, must*) czasownik jest zawsze bez *to* i bez *-s*!',
        },
      ],
    },
    {
      id: 'example',
      title: 'Model: transformacja ze słowem „enough”',
      subtitle: '„This jacket is too small for me.” Przekształć, używając „enough”',
      steps: [
        {
          stepNumber: 1,
          title: 'Znajdź antonim',
          content: '„Zbyt mała” znaczy dokładnie tyle co „niewystarczająco duża”. Zmieniasz przymiotnik na przeciwny.',
          equations: ['too small ⇔ not big enough'],
        },
        {
          stepNumber: 2,
          title: 'Ustaw „enough” po przymiotniku',
          content: 'Dodaj przeczenie *isn’t* i pilnuj kolejności: *big* + *enough*.',
          equations: ['This jacket isn’t big enough for me.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka PL-EN: „mustn’t” to nie „nie musisz”',
      subtitle: 'Najdroższa pomyłka znaczeniowa w całym arkuszu',
      trap: {
        wrongTitle: 'ŹLE (kalka z polskiego)',
        wrongMath: '„You mustn’t pay, it’s free!”',
        wrongNote: '*Mustn’t* to zakaz („nie wolno ci”), więc to zdanie zabraniałoby płacenia, a nie usprawiedliwiało!',
        rightTitle: 'DOBRZE (brak obowiązku = don’t have to)',
        rightMath: '„You don’t have to pay, it’s free!”',
        rightNote: 'Para na zawsze: *mustn’t* = nie wolno, *don’t have to / needn’t* = nie trzeba.',
      },
    },
  ],

  eng_ch03: [
    {
      id: 'essence',
      title: 'Zakupy, dom i codzienność: słówka, które mieszkają w arkuszu',
      subtitle: 'Kolokacje, przyimki czasu i phrasal verbs',
      bullets: [
        '**Make czy do?** *Make* = tworzysz coś nowego (*make a mistake, make breakfast, make friends*). *Do* = wykonujesz czynność albo obowiązek (*do homework, do the shopping, do your best*).',
        '**Przyimki czasu (AT / ON / IN):** **at** + godziny i *night* (*at 5 p.m., at night*), **on** + dni i daty (*on Monday, on 1st May*), **in** + miesiące, lata i pory dnia (*in July, in 2026, in the morning*).',
        '**Phrasal verbs: zmiana przyimka = zmiana sensu.** *look for* (szukać), *look after* (opiekować się), *look forward to + -ing* (nie móc się doczekać), *give up* (poddawać się), *put off* (odkładać na później).',
        '**W sklepie przydadzą się:** *receipt* (paragon), *discount* (zniżka), *fitting room* (przymierzalnia), *try on* (przymierzyć), *pay by card / in cash*.',
      ],
    },
    {
      id: 'formulas',
      title: 'Złota konstrukcja: pary i trójki, które są ze sobą związane',
      subtitle: 'Zestawienia najczęściej sprawdzane w zadaniach z lukami',
      formulas: [
        {
          name: 'Trójkąt przyimków czasu: AT – ON – IN',
          latex: 'AT (godziny, night) < ON (dni, daty) < IN (miesiące, lata)',
          whenToUse: 'Od najmniejszej jednostki czasu (*at 8:00*) do największej (*in 2026*).',
        },
        {
          name: 'Rodzina czasownika „look”',
          latex: 'look for (szukać) | look after (opiekować się) | look up (sprawdzić w słowniku)',
          whenToUse: 'W zadaniach na dobieranie przyimka do kontekstu zdania.',
        },
        {
          name: 'Konstrukcje z „interested / good / keen”',
          latex: 'interested in | good at | keen on | fond of (+ V-ing)',
          whenToUse: 'Przy opisywaniu hobby i umiejętności w zadaniach z lukami i w e-mailu.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Model: uzupełnij dwa przyimki w jednej wiadomości',
      subtitle: '„I’m really looking forward ______ seeing you ______ Saturday.”',
      steps: [
        {
          stepNumber: 1,
          title: 'Sprawdź stały zwrot',
          content: '*Look forward to* znaczy „nie móc się doczekać” i wymaga przyimka *to* (po nim czasownik dostaje *-ing*, tu: *seeing*).',
          equations: ['look forward to seeing you'],
        },
        {
          stepNumber: 2,
          title: 'Dobierz przyimek przed dniem tygodnia',
          content: 'Dni tygodnia zawsze stoją z *on*.',
          equations: ['on Saturday'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka PL-EN: false friends, czyli słowa-zdrajcy',
      subtitle: 'Brzmią jak po polsku, znaczą co innego',
      trap: {
        wrongTitle: 'ŹLE (dosłowne tłumaczenie)',
        wrongMath: '„actually” = aktualnie, „chef” = szef firmy, „sympathetic” = sympatyczny',
        wrongNote: 'Te słowa znaczą co innego niż sugeruje brzmienie i regularnie wpadają w nie uczniowie na czytaniu!',
        rightTitle: 'DOBRZE (prawdziwe znaczenie)',
        rightMath: 'actually = właściwie/tak naprawdę; currently = obecnie; chef = szef kuchni; sympathetic = współczujący',
        rightNote: 'Dorzuć do listy *library* (biblioteka, nie księgarnia; księgarnia to *bookshop*).',
      },
    },
  ],

  eng_ch04: [
    {
      id: 'essence',
      title: 'Kto to zrobił? Strona bierna i światy „if”',
      subtitle: 'Uzupełnianie luk, transformacje, passive voice i tryby warunkowe',
      bullets: [
        '**Strona bierna wchodzi, gdy wykonawca jest nieważny:** *The book was written in 1990*. Ważna jest czynność, nie autor. Wzór: *be* w odpowiednim czasie + *III forma*.',
        '**Trzy światy „if”:** **0** (prawdy ogólne: *If you heat ice, it melts*), **I** (realna przyszłość: *If it rains, we will stay home*), **II** (gdybanie: *If I had money, I would travel*).',
        '**Policzalne vs niepoliczalne:** *many / a few* dla policzalnych, *much / a little* dla niepoliczalnych (*information, advice, money, homework*, zawsze bez *-s*!).',
        '**Transformacje ze słowem kluczem:** nie zmieniasz podanego słowa i nie przekraczasz limitu wyrazów (zwykle 3-4 słowa w luce).',
      ],
    },
    {
      id: 'formulas',
      title: 'Złota konstrukcja: schematy transformacji E8',
      subtitle: 'Najczęściej sprawdzane konstrukcje w zadaniach otwartych',
      formulas: [
        {
          name: 'Strona bierna (Present & Past)',
          latex: 'Present: am/is/are + V (III forma) | Past: was/were + V (III forma)',
          whenToUse: 'Gdy podmiot nowego zdania to dopełnienie ze zdania wyjściowego (*They built it* → *It was built*).',
        },
        {
          name: 'I okres warunkowy (If / Unless)',
          latex: 'If + Present Simple, S + will + V (podst.) (unless = if not)',
          whenToUse: 'Warunek na przyszłość. Po *if* i *when* nie stawiamy *will*!',
        },
        {
          name: '„There is / There are” i „used to”',
          latex: 'S + used to + V (podst.) (kiedyś, dawniej) | How long (+ Present Perfect)',
          whenToUse: 'Dawne nawyki (*used to*) i czas trwania czynności (*since / for*).',
        },
      ],
    },
    {
      id: 'example',
      title: 'Model: zamiana na stronę bierną',
      subtitle: '„Someone stole my bike yesterday.” → „My bike ______ yesterday.” (max 4 słowa)',
      steps: [
        {
          stepNumber: 1,
          title: 'Określ czas i stronę',
          content: '*Yesterday* wskazuje Past Simple, a rower sam się nie ukradł. Potrzebna bierna strona.',
          equations: ['Past Simple Passive: was/were + V (III forma)'],
        },
        {
          stepNumber: 2,
          title: 'Dobierz formę „be” i III formę',
          content: '*My bike* to liczba pojedyncza (*was*), a *steal – stole – stolen* to czasownik nieregularny.',
          equations: ['My bike was stolen yesterday.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka PL-EN: „will” po „if” i „many advices”',
      subtitle: 'Dwie klasyczne pułapki w środkach językowych',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '„If it will rain, we stay home.” / „many advices / informations”',
        wrongNote: 'Po *if* w I trybie nie stawiamy *will*, a rzeczowniki niepoliczalne nie mają liczby mnogiej.',
        rightTitle: 'DOBRZE',
        rightMath: '„If it rains, we will stay home.” / „much advice / a lot of information”',
        rightNote: 'Chcesz policzyć radę albo informację? Użyj *a piece of advice / information*.',
      },
    },
  ],

  eng_ch05: [
    {
      id: 'essence',
      title: 'Dwa czytania i jedna zasada: odpowiedź mówi to samo, innymi słowami',
      subtitle: 'Krótkie teksty, dobieranie zdań do luk, spójność i parafrazy',
      bullets: [
        '**Pierwsze czytanie dla sensu (skimming):** o co chodzi w tekście? Drugie dla konkretów (scanning): gdzie leży odpowiedź na pytanie?',
        '**Parafraza, nie ksero:** poprawna odpowiedź prawie zawsze wyraża tę samą myśl innymi słowami. W tekście *affordable*, w odpowiedzi *not expensive*.',
        '**Dobieranie zdań do luk:** patrz na wyrazy tuż przed i tuż po luce. Zaimki (*it, they, this, there*) i spójniki (*However, Therefore, As a result*) to twoje punkty zaczepienia.',
        '**Cel tekstu:** ostrzega (*warn*), zaprasza (*invite*), reklamuje (*advertise*) czy doradza (*advise*)? Intencja autora często jest sama w sobie pytaniem.',
      ],
    },
    {
      id: 'formulas',
      title: 'Złota konstrukcja: słowa-klucze spójności',
      subtitle: 'Jak spójniki podpowiadają brakujące zdanie',
      formulas: [
        {
          name: 'Kontrast i zmiana kierunku myśli',
          latex: 'However, Although, Despite, On the other hand → zdanie przeciwstawne do poprzedniego',
          whenToUse: 'Jeśli po luce stoi *However*, zdanie przed luką musi mieć odwrotny wydźwięk.',
        },
        {
          name: 'Skutek i przyczyna',
          latex: 'Therefore, So, As a result (skutek) | Because, Since, As (przyczyna)',
          whenToUse: 'Pomaga spiąć dwa zdania w logiczny ciąg przyczynowo-skutkowy.',
        },
        {
          name: 'Odniesienie zaimkowe',
          latex: 'liczba mnoga (tourists) ↔ they / them / their | miejsce ↔ there',
          whenToUse: 'Dopasuj liczbę i rodzaj zaimka w brakującym zdaniu do rzeczownika przed luką.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Model: dobierz zdanie do luki',
      subtitle: '„We arrived at the museum at 10 a.m. ______. Luckily, there was a cosy café next door.”',
      steps: [
        {
          stepNumber: 1,
          title: 'Przeanalizuj kontekst po luce',
          content: '*Luckily* („na szczęście”) sugeruje, że w luce wydarzyło się coś nieprzyjemnego.',
          equations: ['Kontrast: problem w luce → „Luckily, ...”'],
        },
        {
          stepNumber: 2,
          title: 'Dopasuj spójne zdanie',
          content: 'Pasuje zdanie tłumaczące potrzebę kawiarni: *Unfortunately, it was closed for repairs.*',
          equations: ['Spójność: museum (l. poj.) ↔ it was closed.'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka PL-EN: słowo-pułapka z tekstu',
      subtitle: 'Identyczne słowo w opcji odpowiedzi często jest przynętą',
      trap: {
        wrongTitle: 'ŹLE (ślepe dopasowanie słowa)',
        wrongMath: 'Tekst: „I used to hate swimming, but now I love it.” → Wybór: „He hates swimming.”',
        wrongNote: 'Autorzy arkuszy wklejają do błędnych opcji dokładnie słowa z tekstu, ale zmieniają sens lub czas.',
        rightTitle: 'DOBRZE (szukanie parafrazy)',
        rightMath: '„used to hate, but now I love it” ⇔ „He enjoys swimming nowadays.”',
        rightNote: 'Czytaj całe zdanie z przeczeniami (*not, hardly, used to*) i wybieraj opcję o tym samym znaczeniu.',
      },
    },
  ],

  eng_ch06: [
    {
      id: 'essence',
      title: 'Kolega mówi: „I’ve just passed my driving test!” Co odpowiadasz?',
      subtitle: 'Funkcje i reakcje językowe: prośby, propozycje, zgoda, gratulacje',
      bullets: [
        '**Prośby grzecznościowe:** *Could you...?*, *Would you mind + V-ing?* (Czy masz coś przeciwko...?), *Can I borrow...?*.',
        '**Propozycje na wyjście:** *How about / What about + V-ing?*, *Why don’t we + V?*, *Shall we + V?*, *Let’s + V*.',
        '**Zgoda i odmowa:** *Sure, no problem / Good idea / I’d love to* vs *I’m afraid I can’t / Not really / Maybe another time*.',
        '**Reakcje na wieści:** gratulacje (*Congratulations!*), współczucie (*I’m sorry to hear that*), życzenia (*Good luck! / Enjoy your meal! / Have a safe trip!*).',
      ],
    },
    {
      id: 'formulas',
      title: 'Złota konstrukcja: gramatyka zwrotów komunikacyjnych',
      subtitle: 'Forma czasownika po najczęstszych początkach zdań',
      formulas: [
        {
          name: 'Propozycje: bezokolicznik vs -ing',
          latex: 'Why don’t we / Shall we / Let’s + V (podst.) | How about / What about + V-ing',
          whenToUse: 'Gdy składasz propozycję spotkania lub wspólnego wyjścia.',
        },
        {
          name: 'Zgoda na „Would you mind...?”',
          latex: '„Would you mind opening the window?” → Not at all! / No, go ahead.',
          whenToUse: 'Zgoda brzmi „nie, wcale” (*Not at all!*), a nie *Yes*!',
        },
        {
          name: 'Uprzejma prośba o pomoc lub informację',
          latex: 'Could you tell me where the station is? (szyk oznajmujący po where!)',
          whenToUse: 'W pytaniach pośrednich (*Could you tell me..., Do you know...*) czasownik wraca za podmiot.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Model: reaguj na wieść',
      subtitle: 'Kolega mówi: „I’ve just passed my driving test!” Twoja odpowiedź?',
      steps: [
        {
          stepNumber: 1,
          title: 'Rozpoznaj intencję',
          content: 'Kolega chwali się sukcesem: egzamin na prawo jazdy jest już za nim.',
          equations: ['Funkcja: gratulacje i radość dla drugiego człowieka.'],
        },
        {
          stepNumber: 2,
          title: 'Wybierz naturalną reakcję',
          content: 'Odpadają *Good luck!* (to życzenie PRZED egzaminem) i *I’m sorry* (to na złą wiadomość). Zostaje *Congratulations!*',
          equations: ['Reakcja: Congratulations! I’m so happy for you!'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka PL-EN: „Good luck” po fakcie i „Yes” na „Would you mind?”',
      subtitle: 'Dwie najczęstsze wpadki w dialogach na E8',
      trap: {
        wrongTitle: 'ŹLE (zły moment albo zła zgoda)',
        wrongMath: '„I passed!” → „Good luck!” | „Would you mind helping?” → „Yes, sure.”',
        wrongNote: '*Good luck* życzymy PRZED wydarzeniem, a *Yes* na *Would you mind?* oznacza „tak, mam coś przeciwko!”.',
        rightTitle: 'DOBRZE',
        rightMath: '„I passed!” → „Congratulations!” | „Would you mind...?” → „Not at all!”',
        rightNote: 'Zawsze sprawdź: sytuacja dopiero nadejdzie (życzenia) czy już się wydarzyła (gratulacje, współczucie)?',
      },
    },
  ],
};
