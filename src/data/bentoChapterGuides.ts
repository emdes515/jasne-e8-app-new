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
          latex: 'P(A) = \\frac{|A|}{|\\Omega|} = \\frac{\\text{liczba zdarzeń sprzyjających}}{\\text{liczba wszystkich zdarzeń}}',
          whenToUse: 'W zadaniach z rzutem kostką, monetą lub losowaniem kul z pudełka.',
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
      subtitle: 'Średnia wieku $4$ osób wynosi $15$ lat. Do grupy dołączyła $5.$ osoba i średnia wzrosła do $17$ lat. Ile lat ma nowa osoba?',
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
  // =========================================================================
  pol_ch01: [
    {
      id: 'essence',
      title: 'Lektury obowiązkowe — część 1',
      subtitle: 'Opowieść wigilijna, Kamienie na szaniec, Mały Książę, Artysta',
      bullets: [
        '**Opowieść wigilijna (Ch. Dickens):** przemiana wewnętrzna Ebenezera Scrooge’a pod wpływem Ducha Marleya oraz Duchów Wigilijnej Przeszłości, Teraźniejszości i Przyszłości; motyw empatii i samotności.',
        '**Kamienie na szaniec (A. Kamiński):** literatura faktu o Szarych Szeregach (Rudy, Alek, Zośka); akcja pod Arsenałem, Mały Sabotaż (Organizacja „Wawer”), braterstwo i honor.',
        '**Mały Książę (A. de Saint-Exupéry):** powiastka filozoficzna; motyw oswojenia (Lis: *„Stajesz się odpowiedzialny na zawsze za to, co oswoiłeś”*), Róża jako symbol wyjątkowej relacji, dorośli skupieni na liczbach i pozorach.',
        '**Artysta (S. Mrożek):** groteskowe opowiadanie o Kogucie, który ma wygórowaną ambicję i udaje lwa, zamiast pozostać autentycznym (kontrast z mądrym Lisem).',
      ],
    },
    {
      id: 'formulas',
      title: 'Motywy i gatunki — szybka ściąga',
      subtitle: 'Jak łączyć te lektury z tematami rozprawki E8',
      formulas: [
        {
          name: 'Opowieść wigilijna — przemiana i pomoc',
          latex: '\\text{Przemiana wewnętrzna} \\rightarrow \\text{Scrooge z chciwego skąpca staje się hojnym opiekunem rodziny Cratchitów}',
          whenToUse: 'Do tematów o drugiej szansie, wpływie innych ludzi, pieniądzach i samotności.',
        },
        {
          name: 'Kamienie na szaniec — przyjaźń i patriotyzm',
          latex: '\\text{Braterstwo i odwaga} \\rightarrow \\text{odbicie Rudego pod Arsenałem (26 III 1943)}',
          whenToUse: 'Do tematów o poświęceniu, przyjaźni w trudnych czasach, honorze i młodości.',
        },
        {
          name: 'Mały Książę — odpowiedzialność i dorastanie',
          latex: '\\text{Prawdziwa wartość} \\rightarrow \\text{„Dobrze widzi się tylko sercem” (Lis i Róża)}',
          whenToUse: 'Do tematów o miłości, przyjaźni, odpowiedzialności i krytyce konsumpcjonizmu.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład analizy na E8',
      subtitle: 'Jak udowodnić tezę: „Prawdziwa przyjaźń wymaga poświęcenia” na podstawie Kamieni na szaniec?',
      steps: [
        {
          stepNumber: 1,
          title: 'Postaw konkretny argument',
          content: 'Wskaż, że przyjaciele nie opuszczają się nawet w sytuacji zagrożenia życia.',
          equations: ['\\text{Argument: Przyjaciele ryzykują życiem, by ratować bliskiego z rąk oprawców.}'],
        },
        {
          stepNumber: 2,
          title: 'Przywołaj dokładne wydarzenie z lektury',
          content: 'Opisz aresztowanie Jana Bytnara (Rudego) przez Gestapo i przygotowanie akcji pod Arsenałem przez Zośkę i Alka.',
          equations: ['\\text{Przykład: Akcja pod Arsenałem — odbicie skatowanego Rudego z rąk Niemców.}'],
        },
        {
          stepNumber: 3,
          title: 'Sformułuj wniosek częściowy',
          content: 'Połącz przykład z tezą — Alek ginie od ran odniesionych w akcji, co dowodzi gotowości do najwyższego poświęcenia.',
          equations: ['\\text{Wniosek: Czyn Zośki i Alka potwierdza, że przyjaźń bywa ważniejsza niż własne bezpieczeństwo.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Mylenie pseudonimów i kolejności duchów',
      subtitle: 'Błąd rzeczowy w rozprawce obniża punktację treści',
      trap: {
        wrongTitle: 'ŹLE (błędy rzeczowe)',
        wrongMath: '$\\text{„Zośka był katowany przez Gestapo” / „Duch Przyszłości pokazał dzieciństwo Scrooge’a”}$',
        wrongNote: 'Torturowany był Rudy (Jan Bytnar), a dzieciństwo ukazał Duch Wigilijnej Przeszłości.',
        rightTitle: 'DOBRZE (precyzyjne fakty)',
        rightMath: '$\\text{Rudy (Jan Bytnar) — odbity pod Arsenałem; Alek (Maciej Aleksy Dawidowski); Zośka (Tadeusz Zawadzki)}$',
        rightNote: 'Jeśli nie masz pewności co do imienia, użyj pewnego pseudonimu lub nazwiska autora.',
      },
    },
  ],

  pol_ch02: [
    {
      id: 'essence',
      title: 'Lektury obowiązkowe — część 2 i liryka',
      subtitle: 'Zemsta, Balladyna, Pan Tadeusz, Dziady cz. II, Kochanowski',
      bullets: [
        '**Zemsta (A. Fredro):** komedia o sporze o mur graniczny między Cześnikiem Raptusiewiczem (porywczy, prostolinijny) a Rejentem Milczkiem (obłudny, cichy); finałowa zgoda dzięki małżeństwu Klary i Wacława oraz słynny Papkin.',
        '**Balladyna (J. Słowacki):** tragedia romantyczna o żądzy władzy; Balladyna zabija siostrę Alinę dla malin, a potem kolejnych świadków, aż ginie od pioruna (wina i kara, brak zbrodni bez kary).',
        '**Pan Tadeusz (A. Mickiewicz):** epopeja narodowa (trzynastozgłoskowiec); spór o zamek Horeszków, przemiana Jacka Soplicy w pokornego księdza Robaka, koncert Jankiela, polonez.',
        '**Dziady cz. II i Kochanowski:** w *Dziadach* ludowy obrzęd i przestrogi duchów (Zosia, Widmo Złego Pana, Józio i Rózia — *„kto nie doznał goryczy ni razu...”*); u Kochanowskiego fraszki (życiowa mądrość), pieśni (cnota, patriotyzm) i *Treny* (ból ojca po śmierci Urszulki).',
      ],
    },
    {
      id: 'formulas',
      title: 'Kluczowe pojęcia i motywy lekturowe',
      subtitle: 'Co musisz umieć nazwać w zadaniach z części testowej',
      formulas: [
        {
          name: 'Zemsta — rodzaje komizmu',
          latex: '\\text{Komizm postaci (Papkin)} + \\text{komizm sytuacyjny (pisanie listu)} + \\text{komizm słowny („Mocium panie”)}',
          whenToUse: 'Gdy pytanie dotyczy sposobu wywołania efektu komicznego w utworze Fredry.',
        },
        {
          name: 'Pan Tadeusz — cechy epopei i inwokacja',
          latex: '\\text{Trzynastozgłoskowiec} \\; (7 + 6) \\quad + \\quad \\text{Inwokacja} \\; (\\text{„Litwo! Ojczyzno moja...”})',
          whenToUse: 'Przy pytaniach o budowę wiersza, gatunek i rolę narratora.',
        },
        {
          name: 'Dziady cz. II — moralność ludowa',
          latex: '\\text{Duchy lekkie (brak cierpienia)} \\rightarrow \\text{ciężkie (brak litości)} \\rightarrow \\text{pośrednie (brak miłości)}',
          whenToUse: 'Gdy trzeba przyporządkować ducha do nauki moralnej dla żywych.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład analizy na E8',
      subtitle: 'Jak wyjaśnić przemianę Jacka Soplicy w rozmowie z Gerwazym (spowiedź księdza Robaka)?',
      steps: [
        {
          stepNumber: 1,
          title: 'Określ winę bohatera',
          content: 'Jacek Soplica w gniewie i poczuciu krzywdy (czarna polewka od Stolnika) zastrzelił Stolnika Horeszkę podczas ataku Moskali.',
          equations: ['\\text{Wina: Zbrodnia w afekcie i posądzenie o zdradę narodową.}'],
        },
        {
          stepNumber: 2,
          title: 'Wskaż drogę pokuty',
          content: 'Porzucił dawne nazwisko, przywdział habit bernardyna jako ksiądz Robak, działał jako emisariusz niepodległościowy.',
          equations: ['\\text{Pokuta: Służba ojczyźnie w ukryciu i ocalenie Gerwazego oraz Tadeusza.}'],
        },
        {
          stepNumber: 3,
          title: 'Podsumuj sens przemiany',
          content: 'Przed śmiercią zyskuje przebaczenie Gerwazego i zostaje pośmiertnie zrehabilitowany.',
          equations: ['\\text{Wniosek: Pokazuje romantyczny wzorzec odkupienia winy przez poświęcenie.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Cześnik vs Rejent oraz Pan Tadeusz jako powieść',
      subtitle: 'Uważaj na gatunek i cechy bohaterów',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '$\\text{„Pan Tadeusz to powieść historyczna, a Rejent mówił Mocium panie”}$',
        wrongNote: '*Pan Tadeusz* to epopeja narodowa (pisana wierszem!), a powiedzonko „Mocium panie” należy do Cześnika.',
        rightTitle: 'DOBRZE',
        rightMath: '$\\text{Pan Tadeusz = epopeja narodowa; Cześnik = „Mocium panie”; Rejent = „Niech się dzieje wola nieba”}$',
        rightNote: 'Zapamiętaj też różnicę między *Trenami* (żal po śmierci córki) a *Fraszkami* (krótkie utwory żartobliwe lub refleksyjne).',
      },
    },
  ],

  pol_ch03: [
    {
      id: 'essence',
      title: 'Lektury kl. IV–VI, mity i motywy literackie',
      subtitle: 'Chłopcy z Placu Broni, Hobbit, Kajko i Kokosz, mitologia',
      bullets: [
        '**Chłopcy z Placu Broni (F. Molnár):** obrona Placu przed Czerwonymi Koszulami; Erno Nemeczek jako cichy bohater, który mimo choroby i niesprawiedliwego oskarżenia dowodzi odwagi i wierności.',
        '**Hobbit (J.R.R. Tolkien):** powieść fantasy o podróży Bilba Bagginsa z krasnoludami i Gandalfem do Samotnej Góry; motyw przemiany z domatora w odważnego towarzysza.',
        '**Kajko i Kokosz. Szkoła latania (J. Christa):** komiks (połączenie obrazu i dymków z tekstem); obrona Mirmiłowa przed Zbójcerzami, humor i wartość przyjaźni.',
        '**Mity greckie:** archetypy i związki frazeologiczne — Prometeusz (poświęcenie dla ludzi), Syzyf (syzyfowa praca), Ikar i Dedal (marzenia vs rozwaga), Demeter i Kora (pory roku), nić Ariadny, pięta Achillesa.',
      ],
    },
    {
      id: 'formulas',
      title: 'Najczęstsze motywy i frazeologizmy mitologiczne',
      subtitle: 'Pewniaki na test i wypracowanie',
      formulas: [
        {
          name: 'Archetypy mitologiczne',
          latex: '\\text{Prometeusz (bunt dla dobra ludzi)} \\quad | \\quad \\text{Dedal (rozwaga)} \\quad | \\quad \\text{Ikar (młodzieńczy zapał)}',
          whenToUse: 'Gdy zadanie pyta o postawę bohatera lub uniwersalny wzorzec zachowania.',
        },
        {
          name: 'Cechy komiksu na przykładzie Kajka i Kokosza',
          latex: '\\text{Kadr (rysunek)} + \\text{dymek (dialog/myśl)} + \\text{onomatopeja (dźwiękonaśladownictwo)}',
          whenToUse: 'W zadaniach sprawdzających znajomość budowy tekstu ikoniczno-werbalnego.',
        },
        {
          name: 'Motyw wędrówki w Hobbicie',
          latex: '\\text{Wyjście ze strefy komfortu} \\rightarrow \\text{próby i zagrożenia} \\rightarrow \\text{wewnętrzne dojrzewanie}',
          whenToUse: 'Do tematów o podróży, przygodzie i poznawaniu samego siebie.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład analizy na E8',
      subtitle: 'Wyjaśnij znaczenie frazeologizmu „syzyfowa praca” i wskaż jego źródło',
      steps: [
        {
          stepNumber: 1,
          title: 'Odwołaj się do mitu',
          content: 'Król Koryntu Syzyf został skazany przez bogów na wtaczanie ciężkiego głazu pod górę, który tuż przed szczytem zawsze staczał się w dół.',
          equations: ['\\text{Źródło: Mit o Syzyfie z mitologii greckiej.}'],
        },
        {
          stepNumber: 2,
          title: 'Podaj współczesne znaczenie przenośne',
          content: 'Określamy tak wysiłek długotrwały, męczący i całkowicie bezcelowy lub nieprzynoszący efektów.',
          equations: ['\\text{Znaczenie: Daremny, bezowocny trud, który trzeba ciągle zaczynać od nowa.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Dosłowne rozumienie frazeologizmu i mylenie motywów',
      subtitle: 'Frazeologizm zawsze tłumacz w znaczeniu przenośnym',
      trap: {
        wrongTitle: 'ŹLE (opis dosłowny)',
        wrongMath: '$\\text{„Pięta Achillesa oznacza uraz stopy u biegacza”}$',
        wrongNote: 'Egzaminator oczekuje znaczenia przenośnego: słaby punkt, wrażliwe miejsce człowieka lub przedsięwzięcia.',
        rightTitle: 'DOBRZE (znaczenie przenośne)',
        rightMath: '$\\text{„Pięta Achillesa to czyjaś najsłabsza strona lub słaby punkt (np. niecierpliwość).”}$',
        rightNote: 'W odpowiedzi zawsze podaj sens ogólny, a dopiero potem ewentualny przykład z życia lub lektury.',
      },
    },
  ],

  pol_ch04: [
    {
      id: 'essence',
      title: 'Czytanie ze zrozumieniem, środki stylistyczne i gatunki',
      subtitle: 'Jak precyzyjnie odpowiadać na pytania do tekstu nieliterackiego i wiersza',
      bullets: [
        '**Fakt a opinia:** fakt można sprawdzić i udowodnić (daty, liczby, zdarzenia); opinia wyraża ocenę lub uczucie (słowa: *uważam, piękny, niestety, najlepszy*).',
        '**Rodzaje literackie:** **epika** (narrator, fabuła), **liryka** (podmiot liryczny, przeżycia, wiersz), **dramat** (podział na role, dialogi, didaskalia).',
        '**Kluczowe środki stylistyczne:** epitet (określenie rzeczownika), porównanie (*jak, jakby, niczym*), metafora (przenośnia), uosobienie (cechy ludzkie), ożywienie (cechy istot żywych), apostrofa (bezpośredni zwrot).',
        '**Funkcja tekstu:** informacyjna (podaje fakty), perswazyjna (przekonuje do poglądu lub zakupu), ekspresywna (wyraża emocje).',
      ],
    },
    {
      id: 'formulas',
      title: 'Rozróżnianie środków i rodzajów literackich',
      subtitle: 'Szybki test rozpoznawczy w zadaniach zamkniętych',
      formulas: [
        {
          name: 'Uosobienie (personifikacja) vs Ożywienie (animizacja)',
          latex: '\\text{Uosobienie} = \\text{cechy ludzkie (mówi, myśli)} \\quad | \\quad \\text{Ożywienie} = \\text{cechy istot żywych (biegnie, śpi)}',
          whenToUse: 'Gdy w wierszu pojawia się np. „las szepcze” (uosobienie) vs „wiatr wyje” (ożywienie).',
        },
        {
          name: 'Porównanie vs Metafora',
          latex: '\\text{Porównanie ma łącznik: } \\textbf{jak, niczym, niby} \\quad | \\quad \\text{Metafora łączy bez łącznika}',
          whenToUse: 'Np. „serce jak kamień” (porównanie) vs „kamienne serce” (metafora/epitet metaforyczny).',
        },
        {
          name: 'Elementy dramatu',
          latex: '\\text{Tekst główny (dialogi i monologi)} + \\text{tekst poboczny (didaskalia)}',
          whenToUse: 'Przy zadaniach z *Zemsty*, *Balladyny* lub *Dziadów*.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład analizy na E8',
      subtitle: 'Wskaż środek stylistyczny w wersie „Smutny księżyc patrzył w okno” i określ jego funkcję',
      steps: [
        {
          stepNumber: 1,
          title: 'Nazwij środek stylistyczny',
          content: 'Księżyc odczuwa ludzką emocję („smutny”) i wykonuje czynność obserwacji („patrzył”).',
          equations: ['\\text{Środek: Uosobienie (personifikacja).}'],
        },
        {
          stepNumber: 2,
          title: 'Opisz jego funkcję w utworze',
          content: 'Wskazanie samej nazwy często nie wystarcza — dopisz, jaki nastrój buduje.',
          equations: ['\\text{Funkcja: Nadaje przyrodzie ludzkie uczucia i podkreśla melancholijny nastrój sceny.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Cytowanie bez wyjaśnienia i mylenie autora z narratorem',
      subtitle: 'Dwa częste błędy przy zadaniach otwartych do tekstu',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '$\\text{„Autor w wierszu czuje smutek” / sam cytat bez komentarza}$',
        wrongNote: 'W wierszu mówi **podmiot liryczny**, a w prozie **narrator** — nie utożsamiaj ich automatycznie z autorem.',
        rightTitle: 'DOBRZE',
        rightMath: '$\\text{„Podmiot liryczny wyraża smutek, o czym świadczy epitet...”}$',
        rightNote: 'Gdy pytanie prosi o „wyjaśnienie własnymi słowami”, nie przepisuj samego zdania z tekstu — sparafrazuj je.',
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
        '**Słowotwórstwo:** wyraz podstawowy $\\rightarrow$ wyraz pochodny; część wspólna to **podstawa słowotwórcza**, a dodana cząstka (przedrostek, przyrostek, wrostek) to **formant**.',
        '**Relacje znaczeniowe:** synonimy (wyrazy bliskoznaczne), antonimy (przeciwstawne), homonimy (tak samo brzmiące o różnym znaczeniu, np. *zamek*).',
      ],
    },
    {
      id: 'formulas',
      title: 'Rozpoznawanie form i analiza słowotwórcza',
      subtitle: 'Gotowe schematy pytań gramatycznych',
      formulas: [
        {
          name: 'Imiesłowy przymiotnikowe vs przysłówkowe',
          latex: '\\text{jaki? (-ący, -ny, -ty)} \\rightarrow \\text{odmienny} \\quad | \\quad \\text{jak/kiedy? (-ąc, -łszy, -wszy)} \\rightarrow \\text{nieodmienny}',
          whenToUse: 'Gdy masz rozpoznać imiesłów w zdaniu lub poprawić błąd składniowy.',
        },
        {
          name: 'Budowa wyrazu pochodnego',
          latex: '\\text{dom} \\; (\\text{podstawa}) + \\text{-ek} \\; (\\text{formant przyrostkowy}) = \\text{domek}',
          whenToUse: 'Gdy zadanie każe wskazać wyraz podstawowy, formant lub wyraz należący do tej samej rodziny.',
        },
        {
          name: 'Formy bezosobowe czasownika',
          latex: '\\text{zakończone na } \\textbf{-no, -to} \\; (\\text{zrobiono, zamknięto}) \\quad \\text{oraz bezokolicznik } (-\\text{ć, -c})',
          whenToUse: 'Gdy szukasz w tekście zdań bezpodmiotowych lub nieosobowych form czasownika.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład analizy na E8',
      subtitle: 'Przeprowadź analizę słowotwórczą wyrazu „nauczycielka” i wskaż formant',
      steps: [
        {
          stepNumber: 1,
          title: 'Znajdź wyraz podstawowy',
          content: 'Zapytaj: kto to jest nauczycielka? To kobieta będąca nauczycielem.',
          equations: ['\\text{Wyraz podstawowy: nauczyciel}'],
        },
        {
          stepNumber: 2,
          title: 'Oddziel podstawę słowotwórczą od formantu',
          content: 'Wspólna część to „nauczyciel”, a cząstka tworząca nowy wyraz to przyrostek „-ka”.',
          equations: ['\\text{nauczyciel} + \\text{-ka} \\implies \\text{formant: przyrostek -ka}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Różne rodzaje „to” i wykrycie imiesłowu',
      subtitle: 'Uwaga na pułapki z przymiotnikiem, przysłówkiem i imiesłowem',
      trap: {
        wrongTitle: 'ŹLE (mylenie przymiotnika z imiesłowem)',
        wrongMath: '$\\text{„zielony” i „zmęczony” to ta sama część mowy}$',
        wrongNote: '„Zielony” to przymiotnik (nie pochodzi od czasownika), a „zmęczony” pochodzi od czasownika *zmęczyć* — to imiesłów przymiotnikowy bierny.',
        rightTitle: 'DOBRZE (test czasownika)',
        rightMath: '$\\text{zmęczony} \\leftarrow \\text{zmęczyć (imiesłów)} \\quad | \\quad \\text{zielony (brak czasownika} \\rightarrow \\text{przymiotnik)}$',
        rightNote: 'Zawsze sprawdzaj, czy wyraz nazywa czynność/stan pochodzący bezpośrednio od czasownika.',
      },
    },
  ],

  pol_ch06: [
    {
      id: 'essence',
      title: 'Składnia, części zdania i interpunkcja',
      subtitle: 'Zdania pojedyncze, złożone i zasady stawiania przecinków',
      bullets: [
        '**Podmiot i orzeczenie:** tworzą trzon zdania. Orzeczenie bywa **czasownikowe** (*czyta*) lub **imienne** (*jest uczniem* = łącznik + orzecznik).',
        '**Określenia:** **przydawka** (jaki? czyj? ile?), **dopełnienie** (kogo? czego? komu? o kim?), **okolicznik** (gdzie? kiedy? jak? dlaczego?).',
        '**Zdania złożone:** **współrzędnie** (zdania równorzędne: łączne, rozłączne, przeciwstawne, wynikowe) oraz **podrzędnie** (jedno zdanie odpowiada na pytanie drugiego).',
        '**Interpunkcja:** przecinek stawiamy przed *ale, lecz, jednak, więc, dlatego, że, który, gdy, ponieważ*, a także wokół **imiesłowowego równoważnika zdania** (*Idąc do szkoły, spotkałem kolegę*).',
      ],
    },
    {
      id: 'formulas',
      title: 'Spójniki a przecinek na wykresie zdania',
      subtitle: 'Najpewniejsze reguły interpunkcyjne E8',
      formulas: [
        {
          name: 'Kiedy NIE stawiamy przecinka (pojedyncze spójniki)',
          latex: '\\textbf{i, oraz, tudzież, albo, lub, czy, ani, ni} \\; \\text{(gdy występują raz i łączą zdania współrzędne)}',
          whenToUse: 'Uwaga: jeśli spójnik się powtarza (np. „i..., i...”), przed drugim stawiasz przecinek!',
        },
        {
          name: 'Kiedy ZAWSZE stawiamy przecinek',
          latex: '\\textbf{ale, lecz, jednak, więc, zatem, dlatego, że, iż, aby, ponieważ, który, gdzie}',
          whenToUse: 'W zdaniach przeciwstawnych, wynikowych i wszystkich podrzędnych (także przed *ponieważ* i *że*).',
        },
        {
          name: 'Orzeczenie imienne',
          latex: '\\text{łącznik (być, zostać, stać się)} + \\text{orzecznik (rzeczownik lub przymiotnik)}',
          whenToUse: 'Gdy w zadaniu szukasz rodzaju orzeczenia (np. „Marek został kapitanem”).',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład analizy na E8',
      subtitle: 'Określ rodzaj zdania złożonego: „Zostałem w domu, ponieważ padał ulewny deszcz.”',
      steps: [
        {
          stepNumber: 1,
          title: 'Policz orzeczenia i wskaż zdanie nadrzędne',
          content: 'Orzeczenia to „zostałem” (1) i „padał” (2). Zdanie główne to „Zostałem w domu”.',
          equations: ['1\\text{ (nadrzędne): Zostałem w domu}'],
        },
        {
          stepNumber: 2,
          title: 'Zadaj pytanie od zdania nadrzędnego',
          content: 'Pytamy: *dlaczego* zostałem w domu? Odpowiedź: *ponieważ padał ulewny deszcz*.',
          equations: ['\\text{Pytanie: dlaczego? / z jakiego powodu?}'],
        },
        {
          stepNumber: 3,
          title: 'Nazwij rodzaj zdania',
          content: 'Jest to zdanie złożone podrzędnie okolicznikowe przyczyny.',
          equations: ['\\text{Wykres: } [1] \\longrightarrow [2] \\; (\\text{podrzędne okolicznikowe przyczyny})'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Przecinek przy spójniku „i” oraz „jak”',
      subtitle: 'Nie stawiaj przecinka na wyczucie — sprawdź funkcję wyrazu',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '$\\text{„Wziął plecak, i poszedł.” / „Jest szybki, jak gepard.”}$',
        wrongNote: 'Przed pojedynczym „i” w zdaniu współrzędnym oraz przed porównawczym „jak” (bez orzeczenia) nie stawiamy przecinka.',
        rightTitle: 'DOBRZE',
        rightMath: '$\\text{„Wziął plecak i poszedł.” / „Zobaczył, jak gepard biegnie.”}$',
        rightNote: 'Przed „jak” stawiasz przecinek tylko wtedy, gdy wprowadza ono zdanie z własnym orzeczeniem.',
      },
    },
  ],

  pol_ch07: [
    {
      id: 'essence',
      title: 'Formy wypowiedzi pisemnej E8',
      subtitle: 'Krótkie formy użytkowe + rozprawka lub opowiadanie (min. 200 słów)',
      bullets: [
        '**Zaproszenie / Ogłoszenie (3 pkt):** musi zawierać komplet **5 informacji**: KTO? KOGO/DO KOGO? NA CO/O CZYM? KIEDY? GDZIE? + zwrot grzecznościowy lub argument zachęcający.',
        '**Rozprawka (min. 200 słów):** wstęp z **tezą** (lub hipotezą), rozwinięcie z co najmniej **dwoma argumentami** popartymi konkretnymi przykładami (w tym z lektury obowiązkowej!) i zakończenie z podsumowaniem.',
        '**Opowiadanie twórcze (min. 200 słów):** fabuła (wstęp, rozwinięcie, punkt kulminacyjny, rozwiązanie), dialog, opis przeżyć/miejsca oraz obowiązkowe nawiązanie do lektury z polecenia.',
        '**Akcja i spójność:** stosuj akapity i wyrazy łączące (*po pierwsze, z kolei, podsumowując*), żeby egzaminator widział wyraźną strukturę.',
      ],
    },
    {
      id: 'formulas',
      title: 'Schemat idealnej rozprawki i zaproszenia',
      subtitle: 'Gotowa konstrukcja punktowana na 100%',
      formulas: [
        {
          name: 'Budowa rozprawki E8',
          latex: '\\text{Wstęp (teza)} \\rightarrow \\text{Argument 1 + lektura} \\rightarrow \\text{Argument 2 + lektura} \\rightarrow \\text{Wniosek}',
          whenToUse: 'Gdy temat pyta „Czy zgadzasz się ze stwierdzeniem...?” lub wymaga uzasadnienia stanowiska.',
        },
        {
          name: 'Zasada 5 pytań w zaproszeniu i ogłoszeniu',
          latex: '\\text{Nadawca} + \\text{Odbiorca} + \\text{Wydarzenie} + \\text{Czas (data, godzina)} + \\text{Miejsce}',
          whenToUse: 'W krótkiej formie użytkowej (zawsze odhacz wszystkie 5 punktów na brudnopisie!).',
        },
        {
          name: 'Elementy twórcze w opowiadaniu',
          latex: '\\text{Dialog} + \\text{opis przeżyć wewnętrznych} + \\text{zwrot akcji} + \\text{znajomość lektury}',
          whenToUse: 'Gdy wybierasz opowiadanie np. o spotkaniu z bohaterem literackim.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład akapitu rozprawki',
      subtitle: 'Jak poprawnie napisać akapit argumentacyjny (Zasada T-P-W)?',
      steps: [
        {
          stepNumber: 1,
          title: 'Twierdzenie (Argument)',
          content: 'Po pierwsze, prawdziwa odwaga polega na przezwyciężaniu własnego strachu w imię wyższych wartości.',
          equations: ['\\text{Funkcja: Jasno nazywa myśl, którą za chwilę udowodnisz.}'],
        },
        {
          stepNumber: 2,
          title: 'Przykład z lektury obowiązkowej',
          content: 'Przykładem takiej postawy jest Bilbo Baggins z powieści „Hobbit”. Mimo lęku przed nieznanym wyruszył z krasnoludami i uratował towarzyszy w Mrocznej Puszczy.',
          equations: ['\\text{Funkcja: Dowodzi, że naprawdę znasz treść lektury.}'],
        },
        {
          stepNumber: 3,
          title: 'Wniosek częściowy',
          content: 'Jego zachowanie dowodzi, że bohaterstwo nie wymaga nadludzkiej siły, lecz gotowości do działania mimo obaw.',
          equations: ['\\text{Funkcja: Zamyka akapit i wraca do tezy ze wstępu.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Streszczenie zamiast argumentacji i za mało słów',
      subtitle: 'Najczęstsze przyczyny utraty punktów w wypracowaniu',
      trap: {
        wrongTitle: 'ŹLE (suche streszczenie lektury)',
        wrongMath: '$\\text{„Scrooge był skąpy. Potem przyszły trzy duchy i na końcu kupił indyka.”}$',
        wrongNote: 'Samo opowiadanie fabuły bez powiązania z tezą to streszczenie, a praca wyraźnie za krótka (≤ 180 słów) otrzymuje 0 pkt za kompozycję (CKE nadal ocenia realizację tematu).',
        rightTitle: 'DOBRZE (przykład podporządkowany tezie)',
        rightMath: '$\\text{„Przemiana Scrooge’a po wizycie duchów dowodzi, że każdy człowiek ma szansę naprawić swoje błędy.”}$',
        rightNote: 'Policz słowa na koniec (ok. 10–12 linijek to ok. 100 słów) i sprawdź, czy nie pominięto żadnego warunku z polecenia.',
      },
    },
  ],

  // =========================================================================
  // JĘZYK ANGIELSKI (eng_ch01 .. eng_ch06)
  // =========================================================================
  eng_ch01: [
    {
      id: 'essence',
      title: 'Czasy gramatyczne i struktury E8',
      subtitle: 'Present Simple/Continuous, Past Simple/Continuous, Present Perfect, Future',
      bullets: [
        '**Present Simple vs Continuous:** rutyna i fakty (*always, every day, usually* + `-s/-es` w *he/she/it*) vs czynność w tej chwili (*now, at the moment* + `am/is/are + -ing`).',
        '**Past Simple vs Continuous:** zakończone wydarzenie w przeszłości (*yesterday, ago, in 2022* + `II forma / -ed`) vs tło dłuższej czynności (*while* + `was/were + -ing`).',
        '**Present Perfect:** doświadczenia życiowe i skutek widoczny teraz (`have/has + III forma`, słówka: *ever, never, already, yet, just, since, for*).',
        '**Przyszłość:** szybka decyzja / obietnica (`will + V`), plan na przyszłość (`be going to + V`), ustalony termin w kalendarzu (`Present Continuous`).',
      ],
    },
    {
      id: 'formulas',
      title: 'Szybkie wzory czasów i operatorów',
      subtitle: 'Co stoi przed podmiotem w pytaniu i po podmiocie w przeczeniu',
      formulas: [
        {
          name: 'Present Simple (do/does) vs Past Simple (did)',
          latex: '\\text{Pytanie: } \\textbf{Do/Does/Did} + S + V_{\\text{podst.}} \\quad | \\quad \\text{Przeczenie: } S + \\textbf{don’t/doesn’t/didn’t} + V_{\\text{podst.}}',
          whenToUse: 'Po *does* oraz *did* czasownik wraca do formy podstawowej (bez *-s* i bez *-ed*!).',
        },
        {
          name: 'Present Perfect (skutek / doświadczenie)',
          latex: 'S + \\textbf{have / has} + V_{\\text{III forma}} \\quad (\\text{np. } \\textit{have seen, has gone})',
          whenToUse: 'Gdy nie podajesz konkretnego czasu w przeszłości, lecz liczy się doświadczenie lub efekt teraz.',
        },
        {
          name: 'Past Continuous + Past Simple (when / while)',
          latex: '\\text{While } + \\text{Past Continuous (tło)} \\quad | \\quad \\text{When } + \\text{Past Simple (nagłe przerwanie)}',
          whenToUse: 'Np. *While I was cooking, the phone rang.*',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Uzupełnij: „While Tom ______ (walk) to school, he ______ (meet) his best friend.”',
      steps: [
        {
          stepNumber: 1,
          title: 'Rozpoznaj czynność stanowiącą tło (While)',
          content: 'Słówko *while* wprowadza dłuższą czynność trwającą w przeszłości — użyj *Past Continuous*.',
          equations: ['\\text{Tom (l. poj.)} \\implies \\textbf{was walking}'],
        },
        {
          stepNumber: 2,
          title: 'Rozpoznaj nagłe wydarzenie, które ją przerwało',
          content: 'Spotkanie kolegi to krótkie, jednorazowe zdarzenie w przeszłości — użyj *Past Simple* (czasownik nieregularny *meet – met*).',
          equations: ['\\text{he } \\implies \\textbf{met}'],
        },
        {
          stepNumber: 3,
          title: 'Sprawdź całość',
          content: 'Zdanie brzmi naturalnie i zachowuje spójność czasową.',
          equations: ['\\text{While Tom } \\textbf{was walking} \\text{ to school, he } \\textbf{met} \\text{ his best friend.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — Podwójna przeszłość po „did” i Present Perfect z „ago”',
      subtitle: 'Dwa błędy gramatyczne najczęściej sprawdzane w zadaniach',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '$\\text{„Did you went there?” / „I have seen him yesterday.”}$',
        wrongNote: 'Po *did* nie dajemy II formy, a z określonym czasem przeszłym (*yesterday, ago*) nie używamy *Present Perfect*.',
        rightTitle: 'DOBRZE',
        rightMath: '$\\text{„Did you go there?” / „I saw him yesterday.”}$',
        rightNote: 'Zawsze szukaj w zdaniu „określnika czasu” (*yesterday, yet, now, every day*) zanim wybierzesz czas.',
      },
    },
  ],

  eng_ch02: [
    {
      id: 'essence',
      title: 'Stopniowanie i czasowniki modalne',
      subtitle: 'Porównywanie cech oraz wyrażanie obowiązku, zakazu i rady',
      bullets: [
        '**Stopniowanie krótkie (1 sylaba lub 2 na -y):** `-er` + *than* (wyższy), `the` + `-est` (najwyższy), np. *taller than, the happiest*.',
        '**Stopniowanie opisowe i nieregularne:** *more ... than / the most ...* (np. *more interesting*); wyjątki: *good – better – the best*, *bad – worse – the worst*, *far – farther/further*.',
        '**Obowiązek vs brak przymusu vs zakaz:** *must / have to* (musieć), *don’t have to* (nie musieć — brak przymusu!), *mustn’t* (nie wolno — ZAKAZ!).',
        '**Too vs Enough:** *too + przymiotnik* (zbyt duży = źle), *przymiotnik + enough* lub *enough + rzeczownik* (wystarczająco).',
      ],
    },
    {
      id: 'formulas',
      title: 'Konstrukcje porównawcze i modalne',
      subtitle: 'Schematy do uzupełniania luk i transformacji',
      formulas: [
        {
          name: 'Porównanie równości (tak ... jak)',
          latex: '\\textbf{as} + \\text{przymiotnik (stopień równy!)} + \\textbf{as} \\quad | \\quad \\textbf{not as/so} + \\text{przymiotnik} + \\textbf{as}',
          whenToUse: 'Między *as ... as* nigdy nie wstawiaj stopnia wyższego (*as tall as*, nie *as taller as*).',
        },
        {
          name: 'Pozycja „too” i „enough”',
          latex: '\\textbf{too} + \\text{adj.} \\quad | \\quad \\text{adj.} + \\textbf{enough} \\quad | \\quad \\textbf{enough} + \\text{rzeczownik}',
          whenToUse: 'Np. *too cold* (za zimno), *warm enough* (wystarczająco ciepło), *enough money* (dość pieniędzy).',
        },
        {
          name: 'Rada, umiejętność i zakaz',
          latex: '\\textbf{should} \\; (\\text{powinieneś}) \\quad | \\quad \\textbf{can / be able to} \\; (\\text{umieć}) \\quad | \\quad \\textbf{mustn’t} \\; (\\text{zakaz})',
          whenToUse: 'Po czasownikach modalnych (*can, should, must*) czasownik jest ZAWSZE bez *to* i bez *-s*!',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Przekształć zdanie: „This jacket is too small for me.” (użyj słowa „enough”)',
      steps: [
        {
          stepNumber: 1,
          title: 'Znajdź antonim przymiotnika „small”',
          content: '„Zbyt mała” oznacza dokładnie to samo co „niewystarczająco duża”.',
          equations: ['\\text{too small} \\iff \\text{not big enough}'],
        },
        {
          stepNumber: 2,
          title: 'Ustaw „enough” po przymiotniku',
          content: 'Pamiętaj o przeczeniu *isn’t* oraz kolejności: *big* + *enough*.',
          equations: ['\\text{This jacket } \\textbf{isn’t big enough} \\text{ for me.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — „mustn’t” to NIE „nie musisz”!',
      subtitle: 'Najczęstsza pułapka znaczeniowa w języku angielskim',
      trap: {
        wrongTitle: 'ŹLE (kalkowanie z polskiego)',
        wrongMath: '$\\text{„You mustn’t pay — it’s free!”}$',
        wrongNote: '*Mustn’t* oznacza **zakaz** („nie wolno ci”), więc w tym zdaniu zabraniałoby płacenia!',
        rightTitle: 'DOBRZE (brak obowiązku = don’t have to)',
        rightMath: '$\\text{„You don’t have to pay — it’s free!”}$',
        rightNote: 'Zapamiętaj parę: *mustn’t* = zakaz (nie wolno), *don’t have to / needn’t* = brak przymusu (nie trzeba).',
      },
    },
  ],

  eng_ch03: [
    {
      id: 'essence',
      title: 'Słownictwo i kolokacje E8',
      subtitle: 'Dom, szkoła, praca, zakupy, życie codzienne i phrasal verbs',
      bullets: [
        '**Make vs Do:** *make* = tworzyć/wytwarzać (*make a mistake, make a decision, make breakfast, make friends*); *do* = wykonywać czynność/obowiązek (*do homework, do the shopping, do sport, do your best*).',
        '**Przyimki czasu (AT / ON / IN):** **at** + godzina/święta (*at 5 p.m., at night, at the weekend*); **on** + dzień/data (*on Monday, on 1st May*); **in** + miesiąc/rok/pora dnia (*in July, in 2026, in the morning*).',
        '**Phrasal verbs (czasowniki frazowe):** zmiana przyimka zmienia sens: *look for* (szukać), *look after* (opiekować się), *look forward to* (nie móc się doczekać + `-ing`), *give up* (poddać się), *put off* (odłożyć na później).',
        '**Zakupy i usługi:** *receipt* (paragon), *discount* (zniżka), *fitting room* (przymierzalnia), *try on* (przymierzyć), *pay by card / in cash*.',
      ],
    },
    {
      id: 'formulas',
      title: 'Kluczowe zestawienia kolokacji',
      subtitle: 'Pary słów, które najczęściej pojawiają się w testach',
      formulas: [
        {
          name: 'Trójkąt przyimków czasu: AT – ON – IN',
          latex: '\\textbf{AT} \\; (\\text{godziny, } \\textit{night}) \\quad \\subset \\quad \\textbf{ON} \\; (\\text{dni, daty}) \\quad \\subset \\quad \\textbf{IN} \\; (\\text{miesiące, lata})',
          whenToUse: 'Od najmniejszej jednostki czasu (*at 8:00*) do największej (*in 2026*).',
        },
        {
          name: 'Rodzina czasownika „look”',
          latex: '\\textit{look for} \\; (\\text{szukać}) \\quad | \\quad \\textit{look after} \\; (\\text{opiekować się}) \\quad | \\quad \\textit{look up} \\; (\\text{sprawdzić w słowniku})',
          whenToUse: 'W zadaniach na dobieranie przyimka do kontekstu zdania.',
        },
        {
          name: 'Konstrukcje z „interested / good / keen”',
          latex: '\\textit{interested } \\textbf{in} \\quad | \\quad \\textit{good } \\textbf{at} \\quad | \\quad \\textit{keen } \\textbf{on} \\quad | \\quad \\textit{fond } \\textbf{of} \\; (+ \\text{V-ing})',
          whenToUse: 'Przy opisywaniu hobby i umiejętności w zadaniach z lukami i w e-mailu.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Dobierz właściwy przyimek: „I’m really looking forward ______ seeing you ______ Saturday.”',
      steps: [
        {
          stepNumber: 1,
          title: 'Sprawdź stały zwrot „look forward to”',
          content: 'Wyrażenie oznacza „nie móc się czegoś doczekać” i wymaga przyimka *to* (po którym czasownik ma końcówkę *-ing*, tu: *seeing*).',
          equations: ['\\text{look forward } \\textbf{to} \\text{ seeing you}'],
        },
        {
          stepNumber: 2,
          title: 'Dobierz przyimek przed dniem tygodnia',
          content: 'Przed nazwami dni tygodnia zawsze używamy *on*.',
          equations: ['\\textbf{on} \\text{ Saturday}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — „False friends” (fałszywi przyjaciele)',
      subtitle: 'Słowa brzmiące podobnie do polskich, ale o innym znaczeniu',
      trap: {
        wrongTitle: 'ŹLE (dosłowne tłumaczenie)',
        wrongMath: '$\\text{„actually” = aktualnie, „chef” = szef firmy, „sympathetic” = sympatyczny}$',
        wrongNote: 'Te słowa znaczą coś zupełnie innego i często są pułapką w czytaniu oraz tłumaczeniu!',
        rightTitle: 'DOBRZE (prawdziwe znaczenie)',
        rightMath: '$\\text{actually = właściwie/tak naprawdę; currently = obecnie; chef = szef kuchni; sympathetic = współczujący}$',
        rightNote: 'Uważaj też na *library* (biblioteka, nie księgarnia — księgarnia to *bookshop*).',
      },
    },
  ],

  eng_ch04: [
    {
      id: 'essence',
      title: 'Środki językowe i transformacje',
      subtitle: 'Uzupełnianie luk, transformacje zdań, strona bierna i tryby warunkowe',
      bullets: [
        '**Strona bierna (Passive Voice):** `be` (w odpowiednim czasie) + `III forma` (*The book was written in 1990*). Używasz, gdy ważniejsza jest czynność niż wykonawca.',
        '**Tryby warunkowe (Conditionals):** **0** (prawdy ogólne: *If + Present Simple, Present Simple*), **I** (realna przyszłość: *If + Present Simple, will + V*), **II** (gdybanie: *If + Past Simple, would + V*).',
        '**Rzeczowniki policzalne i niepoliczalne:** *many / a few* (policzalne w l. mn.) vs *much / a little* (niepoliczalne: *information, advice, money, homework* — zawsze bez *-s* i w l. poj.!).',
        '**Transformacje ze słowem kluczem:** nie wolno zmieniać podanego słowa ani przekroczyć limitu wyrazów (zazwyczaj do 3 lub 4 słów w luce).',
      ],
    },
    {
      id: 'formulas',
      title: 'Złote schematy transformacji E8',
      subtitle: 'Najczęściej sprawdzane konstrukcje w zadaniach otwartych',
      formulas: [
        {
          name: 'Strona bierna (Present & Past)',
          latex: '\\text{Present: } \\textbf{am/is/are} + V_{\\text{III}} \\quad | \\quad \\text{Past: } \\textbf{was/were} + V_{\\text{III}}',
          whenToUse: 'Gdy podmiot w nowym zdaniu jest dopełnieniem ze zdania wyjściowego (*They built it* $\\rightarrow$ *It was built*).',
        },
        {
          name: 'I okres warunkowy (If / Unless)',
          latex: '\\textbf{If} + \\text{Present Simple}, \\; S + \\textbf{will} + V_{\\text{podst.}} \\quad (\\text{unless} = \\text{if not})',
          whenToUse: 'W zdaniach z warunkiem na przyszłość — pamiętaj, że po *if* i *when* nie wstawiamy *will*!',
        },
        {
          name: 'Konstrukcja „There is / There are” i „used to”',
          latex: 'S + \\textbf{used to} + V_{\\text{podst.}} \\; (\\text{kiedyś, dawniej}) \\quad | \\quad \\textbf{How long} \\; (+ \\text{Present Perfect})',
          whenToUse: 'Przy opisie dawnych nawyków (*used to*) oraz czasu trwania czynności (*since / for*).',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Uzupełnij lukę (max 4 słowa): „Someone stole my bike yesterday.” $\\rightarrow$ „My bike ______ yesterday.”',
      steps: [
        {
          stepNumber: 1,
          title: 'Określ czas i stronę zdania',
          content: 'Słówko *yesterday* wskazuje *Past Simple*, a rower nie ukradł się sam — potrzebna jest strona bierna.',
          equations: ['\\text{Past Simple Passive: was/were} + V_{\\text{III}}'],
        },
        {
          stepNumber: 2,
          title: 'Dobierz formę „be” i III formę czasownika „steal”',
          content: '*My bike* to liczba pojedyncza (*was*), a czasownik nieregularny: *steal – stole – stolen*.',
          equations: ['\\text{My bike } \\textbf{was stolen} \\text{ yesterday.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — „will” po „if” oraz liczba mnoga od „advice/information”',
      subtitle: 'Dwie klasyczne pułapki w środkach językowych',
      trap: {
        wrongTitle: 'ŹLE',
        wrongMath: '$\\text{„If it will rain, we stay home.” / „many advices / informations”}$',
        wrongNote: 'Po *if* w I trybie warunkowym nie używamy *will*, a rzeczowniki niepoliczalne nie mają liczby mnogiej.',
        rightTitle: 'DOBRZE',
        rightMath: '$\\text{„If it rains, we will stay home.” / „much advice / a lot of information”}$',
        rightNote: 'Jeśli chcesz policzyć radę lub informację, użyj zwrotu *a piece of advice / information*.',
      },
    },
  ],

  eng_ch05: [
    {
      id: 'essence',
      title: 'Rozumienie tekstów pisanych',
      subtitle: 'Krótkie teksty, dobieranie zdań do luk, spójność i parafrazy',
      bullets: [
        '**Strategia dwóch czytań:** najpierw przeczytaj tekst szybko dla głównego sensu (*skimming*), a potem szukaj konkretów pod pytania (*scanning*).',
        '**Parafraza, nie identyczne słowo:** poprawna odpowiedź niemal zawsze wyraża tę samą myśl innymi słowami (np. w tekście *affordable* $\\rightarrow$ w odpowiedzi *not expensive*).',
        '**Dobieranie zdań do luk:** sprawdzaj wyrazy przed luką i zaraz po luce — szukaj zaimków (*it, they, this, there*) oraz spójników logicznych (*However, Therefore, As a result*).',
        '**Intencja autora i cel tekstu:** zwróć uwagę, czy tekst ostrzega (*warn*), zaprasza (*invite*), reklamuje (*advertise*), czy doradza (*advise*).',
      ],
    },
    {
      id: 'formulas',
      title: 'Słowa-klucze spójności tekstu',
      subtitle: 'Jak spójniki podpowiadają brakujące zdanie',
      formulas: [
        {
          name: 'Kontrast i zmiana kierunku myśli',
          latex: '\\textbf{However, Although, Despite, On the other hand} \\implies \\text{zdanie przeciwstawne do poprzedniego}',
          whenToUse: 'Gdy po luce widzisz np. *However*, zdanie przed luką musi mieć odwrotny wydźwięk.',
        },
        {
          name: 'Skutek i przyczyna',
          latex: '\\textbf{Therefore, So, As a result} \\; (\\text{skutek}) \\quad | \\quad \\textbf{Because, Since, As} \\; (\\text{przyczyna})',
          whenToUse: 'Pomaga połączyć dwa kolejne zdania w logiczny ciąg przyczynowo-skutkowy.',
        },
        {
          name: 'Odniesienie zaimkowe',
          latex: '\\text{liczba mnoga (}\\textit{tourists}\\text{)} \\leftrightarrow \\textbf{they / them / their} \\quad | \\quad \\text{miejsce} \\leftrightarrow \\textbf{there}',
          whenToUse: 'Zawsze dopasuj liczbę i rodzaj zaimka w brakującym zdaniu do rzeczownika przed luką.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Dobierz zdanie do luki: „We arrived at the museum at 10 a.m. ______. Luckily, there was a cosy café next door.”',
      steps: [
        {
          stepNumber: 1,
          title: 'Przeanalizuj kontekst po luce',
          content: 'Słówko *Luckily* („Na szczęście”) sugeruje, że w luce wydarzyło się coś niekorzystnego lub rozczarowującego.',
          equations: ['\\text{Kontrast: problem w luce} \\longrightarrow \\text{„Luckily, ...” (pocieszenie)}'],
        },
        {
          stepNumber: 2,
          title: 'Dopasuj spójne zdanie',
          content: 'Pasuje zdanie wyjaśniające, dlaczego potrzebowali kawiarni: *Unfortunately, it was closed for repairs.*',
          equations: ['\\text{Spójność: museum (l. poj.)} \\leftrightarrow \\textbf{it} \\text{ was closed.}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — „Słowo-pułapka” z tekstu (keyword trap)',
      subtitle: 'Identyczne słowo w odpowiedzi często bywa przynętą!',
      trap: {
        wrongTitle: 'ŹLE (ślepe dopasowanie słowa)',
        wrongMath: '$\\text{Tekst: „I used to hate swimming, but now I love it.”} \\rightarrow \\text{Wybór: „He hates swimming.”}$',
        wrongNote: 'Autorzy arkuszy często umieszczają w błędnych opcjach dokładnie te same słowa co w tekście, zmieniając sens lub czas.',
        rightTitle: 'DOBRZE (szukanie parafrazy i sensu)',
        rightMath: '$\\text{„used to hate, but now I love it”} \\iff \\text{„He enjoys swimming nowadays.”}$',
        rightNote: 'Czytaj całe zdanie z przeczeniami (*not, hardly, used to*) i wybieraj opcję o tym samym znaczeniu.',
      },
    },
  ],

  eng_ch06: [
    {
      id: 'essence',
      title: 'Funkcje i reakcje językowe',
      subtitle: 'Pytanie o informację, prośby, propozycje, zgoda i uprzejme reakcje',
      bullets: [
        '**Prośby i pytania grzecznościowe:** *Could you...?*, *Would you mind + V-ing?* (Czy miałbyś coś przeciwko...?), *Can I borrow...?*.',
        '**Propozycje (suggestions):** *How about / What about + V-ing?*, *Why don’t we + V?*, *Shall we + V?*, *Let’s + V*.',
        '**Zgoda i odmowa:** *Sure, no problem / Good idea / I’d love to* vs *I’m afraid I can’t / Not really / Maybe another time*.',
        '**Reakcje na sytuacje:** gratulacje (*Congratulations!*), współczucie (*I’m sorry to hear that*), życzenia (*Good luck! / Enjoy your meal! / Have a safe trip!*).',
      ],
    },
    {
      id: 'formulas',
      title: 'Gramatyka zwrotów komunikacyjnych',
      subtitle: 'Forma czasownika po najczęstszych początkach zdań',
      formulas: [
        {
          name: 'Propozycje: bezokolicznik vs -ing',
          latex: '\\textbf{Why don’t we / Shall we / Let’s} + V_{\\text{podst.}} \\quad | \\quad \\textbf{How about / What about} + V_{\\textbf{-ing}}',
          whenToUse: 'Gdy składasz propozycję spotkania lub wspólnego wyjścia.',
        },
        {
          name: 'Zgoda na „Would you mind...?”',
          latex: '\\text{„Would you mind opening the window?”} \\implies \\textbf{Not at all! / No, go ahead.}',
          whenToUse: 'Uwaga: „Czy miałbyś coś przeciwko?” — zgoda brzmi „Nie, wcale” (*Not at all!*), a nie *Yes*!',
        },
        {
          name: 'Uprzejma prośba o pomoc lub informację',
          latex: '\\textbf{Could you tell me where the station is?} \\; (\\text{szyk oznajmujący po } \\textit{where}\\text{!})',
          whenToUse: 'W pytaniach pośrednich (*Could you tell me..., Do you know...*) czasownik wraca za podmiot.',
        },
      ],
    },
    {
      id: 'example',
      title: 'Przykład krok po kroku',
      subtitle: 'Kolega mówi: „I’ve just passed my driving test!” Jak zareagujesz?',
      steps: [
        {
          stepNumber: 1,
          title: 'Rozpoznaj intencję wypowiedzi',
          content: 'Kolega chwali się sukcesem (zdany egzamin na prawo jazdy).',
          equations: ['\\text{Funkcja: Gratulacje i okazanie radości.}'],
        },
        {
          stepNumber: 2,
          title: 'Wybierz naturalną reakcję po angielsku',
          content: 'Odrzuć odpowiedzi typu *Good luck!* (to przed egzaminem) i wybierz *Congratulations! Well done!*',
          equations: ['\\text{Reakcja: } \\textbf{Congratulations! I’m so happy for you!}'],
        },
      ],
    },
    {
      id: 'trap',
      title: 'Pułapka E8 — „Good luck!” po sukcesie i „Yes” na „Would you mind?”',
      subtitle: 'Dwie najczęstsze pułapki w dialogach E8',
      trap: {
        wrongTitle: 'ŹLE (zła kolejność czasu lub zła zgoda)',
        wrongMath: '$\\text{„I passed!”} \\rightarrow \\text{„Good luck!”} \\quad | \\quad \\text{„Would you mind helping?”} \\rightarrow \\text{„Yes, sure.”}$',
        wrongNote: '*Good luck* życzymy PRZED wydarzeniem, a *Yes* na *Would you mind?* oznacza „Tak, mam coś przeciwko!”.',
        rightTitle: 'DOBRZE',
        rightMath: '$\\text{„I passed!”} \\rightarrow \\text{„Congratulations!”} \\quad | \\quad \\text{„Would you mind...?”} \\rightarrow \\text{„Not at all!”}$',
        rightNote: 'Zawsze sprawdź, czy sytuacja dopiero będzie miała miejsce (życzenia), czy już się wydarzyła (gratulacje/współczucie).',
      },
    },
  ],
};
