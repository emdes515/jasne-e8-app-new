// src/data/e8Requirements.ts
// Wymagania i zasady egzaminu ósmoklasisty 2027.
// Źródła: komunikat dyrektora CKE z 20.08.2026 (harmonogram, czasy pracy) i „Informacja o sposobie
// organizacji i przeprowadzania egzaminu ósmoklasisty 2026/2027” (przybory, zasady na sali).
// Budowa arkuszy pochodzi z egzaminu 2026 i jest orientacyjna.

export type E8SubjectKey = 'polish' | 'math' | 'english';

/** Start pierwszego egzaminu (język polski) — czas polski (CEST). */
export const E8_2027_START_ISO = '2027-05-10T09:00:00+02:00';

export interface E8ScheduleEntry {
  date: string;
  weekday: string;
  label: string;
  detail: string;
  kind: 'exam' | 'extra' | 'results';
}

export const E8_SCHEDULE: E8ScheduleEntry[] = [
  { date: '10 maja 2027', weekday: 'poniedziałek', label: 'Język polski', detail: 'godz. 9:00 · 150 min', kind: 'exam' },
  { date: '11 maja 2027', weekday: 'wtorek', label: 'Matematyka', detail: 'godz. 9:00 · 125 min', kind: 'exam' },
  { date: '12 maja 2027', weekday: 'środa', label: 'Język obcy nowożytny', detail: 'godz. 9:00 · 110 min', kind: 'exam' },
  { date: '9–11 czerwca 2027', weekday: 'śr.–pt.', label: 'Termin dodatkowy', detail: 'dla osób, które nie mogły pisać w maju (choroba, zdarzenie losowe)', kind: 'extra' },
  { date: '6 lipca 2027', weekday: 'wtorek', label: 'Wyniki i zaświadczenia', detail: 'wyniki w systemie ZIU, zaświadczenie w szkole tego samego dnia', kind: 'results' },
];

export interface E8RequirementGroup {
  title: string;
  items: string[];
}

export interface E8SubjectInfo {
  key: E8SubjectKey;
  name: string;
  minutes: number;
  extendedMinutes: number;
  tools: string[];
  /** Budowa arkusza z 2026 r. — orientacyjnie. */
  sheet: string[];
  generalGoals: string[];
  groups: E8RequirementGroup[];
  tips: string[];
}

export const E8_SUBJECTS: E8SubjectInfo[] = [
  {
    key: 'polish',
    name: 'Język polski',
    minutes: 150,
    extendedMinutes: 195,
    tools: ['długopis lub pióro z czarnym tuszem'],
    sheet: [
      'Część I: zadania do tekstu literackiego i nieliterackiego (zamknięte, z luką, krótkiej odpowiedzi).',
      'Część II: wypracowanie — wybierasz 1 z 2 tematów (np. rozprawka, przemówienie albo opowiadanie twórcze).',
      'Wypracowanie: min. 200 wyrazów; krótsze tracą punkty w części kryteriów.',
      'W 2026 r.: 18 zadań, 45 pkt, z czego 20 pkt za wypracowanie.',
    ],
    generalGoals: [
      'Kształcenie literackie i kulturowe',
      'Kształcenie językowe',
      'Tworzenie wypowiedzi',
      'Samokształcenie',
    ],
    groups: [
      {
        title: 'Czytanie i literatura',
        items: [
          'Rozpoznaję rodzaje i gatunki literackie (epika, liryka, dramat; ballada, fraszka, tren, komedia, tragedia, powieść, nowela).',
          'Nazywam i objaśniam środki stylistyczne (epitet, porównanie, metafora, personifikacja, ożywienie, anafora, apostrofa, pytanie retoryczne).',
          'Określam narratora, podmiot liryczny, bohatera i jego motywacje.',
          'Odczytuję sens dosłowny i przenośny, symbol, alegorię i ironię.',
          'Porównuję teksty kultury i wykorzystuję lektury obowiązkowe jako argumenty.',
        ],
      },
      {
        title: 'Tekst nieliteracki',
        items: [
          'Wyszukuję informacje wyrażone wprost i pośrednio.',
          'Odróżniam fakty od opinii i rozpoznaję intencję autora.',
          'Rozpoznaję perswazję i manipulację językową.',
        ],
      },
      {
        title: 'Gramatyka i język',
        items: [
          'Części mowy (odmienne i nieodmienne) oraz ich formy.',
          'Części zdania, rodzaje zdań złożonych i ich przekształcanie (np. imiesłowowy równoważnik zdania).',
          'Słowotwórstwo: wyraz podstawowy i pochodny, rodzina wyrazów, rodzaje formantów.',
          'Frazeologia, synonimy, homonimy, odmiany polszczyzny i styl wypowiedzi.',
          'Ortografia i interpunkcja (oceniane też w wypracowaniu).',
        ],
      },
      {
        title: 'Pisanie',
        items: [
          'Rozprawka: teza, argumenty z przykładami, wniosek.',
          'Przemówienie: zwroty do słuchaczy, środki retoryczne, logiczny wywód.',
          'Opowiadanie twórcze: fabuła, dialog, elementy opisu i charakterystyki.',
          'Krótkie formy użytkowe: ogłoszenie, zaproszenie, notatka, list, wywiad, opis, charakterystyka.',
        ],
      },
    ],
    tips: [
      'Pełna lista lektur obowiązkowych jest wydrukowana na początku arkusza.',
      'Zaplanuj ok. 60–70 min na wypracowanie — to 20 z 45 punktów.',
    ],
  },
  {
    key: 'math',
    name: 'Matematyka',
    minutes: 125,
    extendedMinutes: 165,
    tools: ['długopis lub pióro z czarnym tuszem', 'linijka', 'kalkulator — tylko gdy przyznano go jako dostosowanie'],
    sheet: [
      'Zadania zamknięte (wybór odpowiedzi, prawda/fałsz, dobieranie) i otwarte z pełnym rozwiązaniem.',
      'Rozwiązania zadań otwartych zapisujesz na osobnej karcie rozwiązań.',
      'W 2026 r.: 20 zadań — 14 zamkniętych (14 pkt) i 6 otwartych (16 pkt), razem 30 pkt.',
      'Rysunki wykonujesz długopisem, nie ołówkiem.',
    ],
    generalGoals: [
      'Sprawność obliczeniowa',
      'Wykorzystanie i tworzenie informacji',
      'Wykorzystanie i interpretowanie reprezentacji',
      'Rozumowanie i argumentacja',
    ],
    groups: [
      {
        title: 'Liczby i działania',
        items: [
          'Działania na liczbach całkowitych, ułamkach zwykłych i dziesiętnych.',
          'Podzielność, NWD i NWW, liczby pierwsze, zapis rzymski.',
          'Potęgi o wykładniku naturalnym i pierwiastki — działania i szacowanie.',
          'Oś liczbowa, zaokrąglanie, porównywanie liczb.',
        ],
      },
      {
        title: 'Algebra i procenty',
        items: [
          'Wyrażenia algebraiczne: zapisywanie, upraszczanie, wartość wyrażenia.',
          'Równania pierwszego stopnia z jedną niewiadomą i zadania tekstowe.',
          'Procenty: procent z liczby, liczba z procentu, podwyżki i obniżki.',
          'Proporcjonalność prosta, prędkość, droga i czas.',
        ],
      },
      {
        title: 'Geometria',
        items: [
          'Kąty, proste prostopadłe i równoległe, kąty w trójkącie i czworokącie.',
          'Pola i obwody wielokątów oraz koła.',
          'Twierdzenie Pitagorasa i jego zastosowania.',
          'Układ współrzędnych: punkty, odcinki, środek odcinka.',
          'Graniastosłupy i ostrosłupy: siatki, pole powierzchni, objętość.',
        ],
      },
      {
        title: 'Dane i prawdopodobieństwo',
        items: [
          'Odczytywanie danych z tabel, diagramów i wykresów.',
          'Średnia arytmetyczna.',
          'Proste zadania z kombinatoryki i prawdopodobieństwa.',
        ],
      },
    ],
    tips: [
      'W zadaniach otwartych liczy się tok rozumowania — zapisuj każdy krok.',
      'Na 10 minut przed końcem nauczyciel przypomni o przeniesieniu odpowiedzi na kartę.',
    ],
  },
  {
    key: 'english',
    name: 'Język angielski',
    minutes: 110,
    extendedMinutes: 145,
    tools: ['długopis lub pióro z czarnym tuszem'],
    sheet: [
      'Rozumienie ze słuchu (nagrania odtwarzane dwa razy).',
      'Rozumienie tekstów pisanych i znajomość funkcji językowych (reakcje w sytuacjach).',
      'Znajomość środków językowych: słownictwo i gramatyka w kontekście.',
      'Krótka wypowiedź pisemna, np. e-mail.',
      'W 2026 r.: 46 zadań w 14 wiązkach, 55 pkt.',
    ],
    generalGoals: [
      'Znajomość środków językowych',
      'Rozumienie wypowiedzi',
      'Tworzenie wypowiedzi',
      'Reagowanie na wypowiedzi',
      'Przetwarzanie wypowiedzi',
    ],
    groups: [
      {
        title: 'Słuchanie i czytanie',
        items: [
          'Określam główną myśl tekstu i intencję autora.',
          'Znajduję konkretne informacje i rozpoznaję związki między częściami tekstu.',
          'Rozpoznaję kontekst sytuacji (miejsce, osoby, relacje).',
        ],
      },
      {
        title: 'Reagowanie i pisanie',
        items: [
          'Przekazuję informacje, proszę o nie, proponuję, zapraszam, odmawiam, przepraszam.',
          'Wyrażam opinie, upodobania i uczucia; uzasadniam zdanie.',
          'Piszę e-mail realizujący wszystkie punkty polecenia.',
        ],
      },
      {
        title: 'Gramatyka',
        items: [
          'Czasy: Present Simple/Continuous, Past Simple/Continuous, Present Perfect, formy przyszłe (will, going to).',
          'Czasowniki nieregularne i modalne (can, must, have to, should).',
          'Stopniowanie przymiotników, przyimki, liczebniki, przedimki.',
          'Pytania, przeczenia i krótkie odpowiedzi.',
        ],
      },
      {
        title: 'Słownictwo (obszary tematyczne)',
        items: [
          'Człowiek, dom, szkoła, praca, życie prywatne.',
          'Żywienie, zakupy i usługi, podróże i turystyka.',
          'Kultura, sport, zdrowie, nauka i technika.',
          'Świat przyrody i życie społeczne.',
        ],
      },
    ],
    tips: [
      'Do wyboru są też: niemiecki, francuski, hiszpański, rosyjski i włoski — zdajesz język, którego uczysz się w szkole.',
      'Nie ma osobnego czasu na przeniesienie odpowiedzi na kartę — zrób to przed końcem.',
    ],
  },
];

export interface E8Lektura {
  author: string;
  title: string;
  note?: string;
}

/** Lektury obowiązkowe z klas VII–VIII (pełna lista jest też drukowana w arkuszu). */
export const E8_LEKTURY: E8Lektura[] = [
  { author: 'Charles Dickens', title: 'Opowieść wigilijna' },
  { author: 'Aleksander Fredro', title: 'Zemsta' },
  { author: 'Aleksander Kamiński', title: 'Kamienie na szaniec' },
  { author: 'Adam Mickiewicz', title: 'Dziady cz. II' },
  { author: 'Antoine de Saint-Exupéry', title: 'Mały Książę' },
  { author: 'Juliusz Słowacki', title: 'Balladyna' },
  { author: 'Jan Kochanowski', title: 'Fraszki, pieśni, treny', note: 'wybór, m.in. Tren VII i VIII' },
  { author: 'Adam Mickiewicz', title: 'Pan Tadeusz', note: 'księgi I, II, IV, X, XI, XII' },
  { author: 'Adam Mickiewicz', title: 'Reduta Ordona, Świtezianka' },
  { author: 'Sławomir Mrożek', title: 'Artysta' },
  { author: 'Henryk Sienkiewicz', title: 'Latarnik', note: 'oraz fragmenty „Quo vadis”' },
  { author: 'Stefan Żeromski', title: 'Syzyfowe prace', note: 'fragmenty' },
];

export const E8_BRING = [
  { id: 'pen', label: 'Długopis lub pióro z czarnym tuszem', note: 'najlepiej dwa; zmazywalne są zakazane' },
  { id: 'ruler', label: 'Linijka', note: 'tylko na matematykę' },
  { id: 'id', label: 'Legitymacja szkolna', note: 'bez niej tożsamość potwierdzi nauczyciel' },
  { id: 'water', label: 'Mała butelka wody', note: 'stoi na podłodze przy nodze stolika' },
] as const;

export const E8_FORBIDDEN = [
  'Telefon, smartwatch i każde urządzenie łączące się z internetem',
  'Kalkulator i słownik (chyba że przyznano je jako dostosowanie)',
  'Korektor i ściągi (rysunki na matematyce robisz długopisem)',
] as const;

export const E8_ROOM_RULES = [
  'Wchodzisz pojedynczo i losujesz numer stolika.',
  'Nauczyciele odpowiadają tylko na pytania o kodowanie arkusza i instrukcję — nie o treść zadań.',
  'Wyjście do toalety tylko za zgodą przewodniczącego; praca zostaje zamknięta na stoliku.',
  'Oceniane są tylko odpowiedzi zaznaczone na karcie odpowiedzi — przenieś je przed końcem czasu.',
  'Ściąganie, wniesienie telefonu lub przeszkadzanie innym może skończyć się unieważnieniem egzaminu z danego przedmiotu.',
] as const;

export const E8_FAQ: Array<{ q: string; a: string }> = [
  {
    q: 'Czy można nie zdać egzaminu ósmoklasisty?',
    a: 'Nie. Egzamin nie ma progu zaliczenia, ale trzeba do niego przystąpić, żeby ukończyć szkołę. Wynik liczy się w rekrutacji do szkoły średniej.',
  },
  {
    q: 'Jak wygląda wynik?',
    a: 'Dostajesz wynik procentowy z każdego przedmiotu i wynik centylowy, czyli jaki odsetek zdających w kraju napisał tak samo lub gorzej od ciebie.',
  },
  {
    q: 'Na jakiej podstawie są zadania?',
    a: 'Zadania sprawdzają wymagania z podstawy programowej szkoły podstawowej z 2024 r. (ta sama co w 2025 i 2026 r.). Aktualne są informatory CKE „od roku szkolnego 2024/2025”.',
  },
  {
    q: 'Co jeśli zachoruję w maju?',
    a: 'Piszesz w terminie dodatkowym (9–11 czerwca 2027) we własnej szkole. Rodzic składa wniosek do dyrektora szkoły.',
  },
  {
    q: 'Czy mogę zobaczyć swoją pracę?',
    a: 'Tak. Po ogłoszeniu wyników możesz obejrzeć sprawdzoną pracę (wgląd) i w razie wątpliwości wnioskować o weryfikację sumy punktów.',
  },
  {
    q: 'Jestem laureatem olimpiady — co wtedy?',
    a: 'Laureat lub finalista olimpiady przedmiotowej albo laureat konkursu wojewódzkiego/ponadwojewódzkiego jest zwolniony z egzaminu z tego przedmiotu i dostaje 100%.',
  },
  {
    q: 'Mam dysleksję lub inne trudności — czy dostanę więcej czasu?',
    a: 'Na podstawie opinii lub orzeczenia możesz mieć dostosowania, m.in. dłuższy czas: polski do 195 min, matematyka do 165 min, język obcy do 145 min.',
  },
];

export const E8_SOURCES = [
  {
    label: 'CKE — komunikat o harmonogramie egzaminów w 2027 r.',
    url: 'https://cke.gov.pl/images/_EGZAMIN_OSMOKLASISTY/2026_2027/komunikaty/20260820_E8_EM_Komunikat_o_harmonogramie_2027_fin.pdf',
  },
  {
    label: 'CKE — informacja o organizacji egzaminu 2026/2027',
    url: 'https://bip.cke.gov.pl/attachments/download/10428',
  },
  {
    label: 'CKE — informatory, arkusze i zestawy powtórzeniowe',
    url: 'https://egzaminy.gov.pl/cke/egzamin-osmoklasisty/o-egzaminie',
  },
] as const;

// ---- Kalkulator punktów rekrutacyjnych (rozporządzenie z 3.04.2025, Dz.U. 2025 poz. 464) ----

export type SchoolGrade = 2 | 3 | 4 | 5 | 6;

export const GRADE_POINTS: Record<SchoolGrade, number> = { 6: 18, 5: 17, 4: 14, 3: 8, 2: 2 };

export const GRADE_LABELS: Record<SchoolGrade, string> = {
  6: 'celujący',
  5: 'bardzo dobry',
  4: 'dobry',
  3: 'dostateczny',
  2: 'dopuszczający',
};

export interface RecruitmentInput {
  polishPercent: number;
  mathPercent: number;
  foreignPercent: number;
  /** Polski, matematyka i dwa przedmioty wybrane przez szkołę średnią. */
  grades: [SchoolGrade, SchoolGrade, SchoolGrade, SchoolGrade];
  honours: boolean;
  volunteering: boolean;
  /** Osiągnięcia konkursowe (max 18). */
  contestPoints: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : 0));

export function computeRecruitmentPoints(input: RecruitmentInput) {
  const exam =
    clamp(input.polishPercent, 0, 100) * 0.35 +
    clamp(input.mathPercent, 0, 100) * 0.35 +
    clamp(input.foreignPercent, 0, 100) * 0.3;
  const grades = input.grades.reduce((sum, grade) => sum + GRADE_POINTS[grade], 0);
  const extras =
    (input.honours ? 7 : 0) + (input.volunteering ? 3 : 0) + clamp(Math.round(input.contestPoints), 0, 18);
  const round = (value: number) => Math.round(value * 100) / 100;
  return { exam: round(exam), certificate: grades + extras, total: round(exam + grades + extras) };
}
