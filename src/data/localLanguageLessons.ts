import type { LessonDefinition, SubjectId, TaskDefinition } from '../types/domain';
import { mapRemoteTaskToTaskDefinition } from '../types/contentPacks';
import type { RemoteTaskRecord, StaticHint } from '../types/contentPacks';
import { CHAPTER_BENTO_GUIDES } from './bentoChapterGuides';

/**
 * Lokalny zapas treści PL/EN (fallback HTTP 402 / brak paczek w chmurze i cache).
 * Dla każdego z 13 działów (pol_ch01..07, eng_ch01..06) dostarcza 5 zróżnicowanych
 * zadań w formacie CKE: wybór ABCD, zestaw P/F oraz wybór podwójny (odpowiedź + uzasadnienie).
 * Wszystkie zadania mają stabilne ID, `origin: 'jasne_original'`, statyczne wskazówki
 * i wyjaśnienie krok po kroku — dzięki temu Mini-Egzamin i Baza Zadań działają od razu.
 */

type LocalTaskKind = 'single_choice' | 'true_false_multi' | 'dual_choice';

interface LocalTaskSeed {
  tag: string;
  prompt: string;
  kind: LocalTaskKind;
  options?: Array<[string, string]>;
  statements?: string[];
  reasons?: Array<[string, string]>;
  correctAnswer: string;
  steps: [string, string];
  finalAnswer: string;
  hints: [string, string, string];
  difficulty?: 1 | 2 | 3;
}

const HINT_TITLES = ['Jak podejść do zadania', 'Na co uważać', 'Zanim zatwierdzisz'] as const;

function toStaticHints(bodies: [string, string, string]): StaticHint[] {
  return bodies.map((body, index) => ({
    level: (index + 1) as 1 | 2 | 3,
    title: HINT_TITLES[index],
    body,
  }));
}

function toOptions(pairs: Array<[string, string]> | undefined) {
  return pairs?.map(([id, label]) => ({ id, label }));
}

function buildLocalTask(chapterId: string, seq: number, seed: LocalTaskSeed): RemoteTaskRecord {
  return {
    id: `local:${chapterId}:${String(seq).padStart(2, '0')}`,
    subjectId: chapterId.startsWith('pol') ? 'polish' : 'english',
    kind: seed.kind,
    origin: { kind: 'jasne_original' },
    taxonomy: { primaryChapterId: chapterId, lessonIds: [chapterId], skillTags: [seed.tag] },
    difficulty: seed.difficulty ?? 2,
    maxPoints: seed.kind === 'single_choice' ? 1 : 2,
    estimatedSec: 75,
    examEligible: true,
    lessonEligible: true,
    shuffleOptions: false,
    prompt: seed.prompt,
    options: toOptions(seed.options),
    statements: seed.statements?.map((text, index) => ({ id: `S${index + 1}`, text })),
    reasons: toOptions(seed.reasons),
    correctAnswer: seed.correctAnswer,
    staticHints: toStaticHints(seed.hints),
    allowAiTutorHint: true,
    explanation: { steps: seed.steps, finalAnswerDisplay: seed.finalAnswer },
    status: 'active',
    version: 1,
  };
}

function buildChapterTasks(chapterId: string, seeds: LocalTaskSeed[]): TaskDefinition[] {
  return seeds.map((seed, index) =>
    mapRemoteTaskToTaskDefinition(buildLocalTask(chapterId, index + 1, seed))
  );
}

const POL_CH01: LocalTaskSeed[] = [
  {
    tag: 'opowiesc_wigilijna',
    prompt: 'Które zdarzenie z „Opowieści wigilijnej” najlepiej dowodzi przemiany Scrooge’a?',
    kind: 'single_choice',
    options: [
      ['A', 'Wysyła rodzinie Cratchitów indyka i podnosi Bobowi pensję.'],
      ['B', 'Zamyka kantor w wigilię i wraca do domu.'],
      ['C', 'Odmawia udziału w wieczerzy u siostrzeńca.'],
      ['D', 'Zostawia Bobowi bez wypłaty za pracę w święto.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Przemiana Scrooge’a pokazana jest przez hojne uczynki na końcu opowiadania.',
      'Odmowa wieczerzy czy zamknięcie kantoru to zachowania „starego” Scrooge’a.',
    ],
    finalAnswer: 'A — hojne gesty wobec Cratchitów dowodzą przemiany.',
    hints: [
      'Skup się na finale — przemianę pokazują czyny.',
      'Trzy odpowiedzi opisują skąpca sprzed przemiany.',
      'Zapytaj: które zachowanie świadczy o trosce o innych?',
    ],
  },
  {
    tag: 'kamienie_na_szaniec',
    prompt: 'Co dowodzi, że Rudy nie załamał się podczas przesłuchania w Alei Szucha?',
    kind: 'single_choice',
    options: [
      ['A', 'Mimo tortur nie wydał nikogo ze swojej grupy konspiracyjnej.'],
      ['B', 'Podpisał zeznania obciążające Aleka i Zośkę.'],
      ['C', 'Zgodził się pracować w niemieckim warsztacie.'],
      ['D', 'Odmówił przyjmowania paczek od rodziny.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Alei Szucha to miejsce przesłuchań Gestapo, w którym Rudy był torturowany.',
      'Bohaterstwo Rudy to milczenie i lojalność — nikogo nie zdradził mimo cierpienia.',
    ],
    finalAnswer: 'A — Rudy przetrwał tortury, nie wydając nikogo z konspiracji.',
    hints: [
      'Przypomnij sobie lojalność harcerską w „Kamieniach na szaniec”.',
      'Zdrada nie świadczy o bohaterstwie.',
      'Szukaj odpowiedzi o wierności mimo cierpienia.',
    ],
  },
  {
    tag: 'maly_ksiaze',
    prompt: 'Wybierz poprawną interpretację rozmowy Małego Księcia z lisem, a potem uzasadnienie.',
    kind: 'dual_choice',
    options: [
      ['A', 'Oswajanie czyni kogoś wyjątkowym i zobowiązuje do odpowiedzialności.'],
      ['B', 'Warto znać jak najwięcej ludzi, bo liczba znajomych daje siłę.'],
    ],
    reasons: [
      ['1', 'bo lisek tłumaczy, że oswajanie czyni różę wyjątkową na całym świecie.'],
      ['2', 'bo lisek doradza pożegnanie z różą i szukanie nowych planet.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Lisek uczy, że „oswajać” znaczy „tworzyć więzi” — dzięki temu róża jest wyjątkowa.',
      'Lisek dodaje: „stajesz się odpowiedzialny na zawsze za to, co oswoiłeś”.',
    ],
    finalAnswer: 'A1 — przyjaźń rodzi się z oswojenia i zobowiązuje do odpowiedzialności.',
    hints: [
      'Przypomnij sobie definicję oswajania u liska.',
      'Zwróć uwagę na słowa o odpowiedzialności.',
      'Odrzuć interpretacje, gdzie liczy się ilość, nie więź.',
    ],
  },
  {
    tag: 'opowiesc_wigilijna',
    prompt: 'Zdecyduj, czy zdania o „Opowieści wigilijnej” są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Jakub Marley nie żyje od siedmiu lat, gdy ukazuje się Scrooge’owi.',
      'Duch Teraźniejszości prowadzi Scrooge’a do domu Cratchitów.',
      'Scrooge od początku opowiadania jest hojnym i życzliwym człowiekiem.',
      'Belle odchodzi od Scrooge’a, bo wybrał bogactwo ponad miłość.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Marley zmarł siedem lat przed akcją; Duch Teraźniejszości pokazuje dom Cratchitów.',
      'Na początku Scrooge jest skąpcem; Belle porzuca go, gdy bogactwo staje się jego idolem.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Rozpatrz każde zdanie osobno, sięgnij po konkretną scenę.',
      'Uważaj na zdania o Scrooge’u przed przemianą.',
      'Sprawdź liczbę liter względem liczby zdań.',
    ],
  },
  {
    tag: 'artysta',
    prompt: 'Jaka cecha świata w „Arcieście” Słonimskiego jest kluczowa dla losów bohatera?',
    kind: 'single_choice',
    options: [
      ['A', 'Dyskryminacja ze względu na kolor skóry zamyka drogę do kariery.'],
      ['B', 'Niski wzrost uniemożliwia mu pracę artysty.'],
      ['C', 'Brak talentu sprawia, że galerie odrzucają jego prace.'],
      ['D', 'Konkurencja malarzy niszczy jego galerię.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Czarny artysta spotyka odrzucenie wyłącznie ze względu na kolor skóry.',
      'Satyra celuje w uprzedzenia — talent i wygląd bohatera nie mają znaczenia.',
    ],
    finalAnswer: 'A — o losach artysty decyduje dyskryminacja rasowa.',
    hints: [
      'Przypomnij sobie, czym bohater różni się od innych mieszkańców.',
      'Satyra celuje w uprzedzenia, nie w wady bohatera.',
      'Zapytaj: co przeszkadza mu, gdyby był „taki jak wszyscy”?',
    ],
    difficulty: 3,
  },
];

const POL_CH02: LocalTaskSeed[] = [
  {
    tag: 'zemsta',
    prompt: 'Skąd bierze się konflikt między Częstochowskim a Rejentem w „Zemście” Fredry?',
    kind: 'single_choice',
    options: [
      ['A', 'Ze sporu o mur graniczny między ich majątkami.'],
      ['B', 'Z rywalizacji o rękę Klary.'],
      ['C', 'Z niezapłaconego długu u notariusza.'],
      ['D', 'Z kłótni o pierwszeństwo w tańcu na balu.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Częstochowski i Rejent to sąsiedzi skłóceni o przebieg muru granicznego.',
      'Spor o mur prowadzi do sceny „zulusowego” kresu i serii intryg.',
    ],
    finalAnswer: 'A — konflikt dotyczy granicznego muru.',
    hints: [
      'Przypomnij sobie scenę rozgraniczenia majątków.',
      'Sprawa muru łączy się z intrygą papieru wartościowego.',
      'Odrzuć wątki ślubne — to one nie rozpoczynają konfliktu.',
    ],
    difficulty: 1,
  },
  {
    tag: 'balladyna',
    prompt: 'W jaki sposób Balladyna pozbywa się siostry Aliny w „Balladynie” Słowackiego?',
    kind: 'single_choice',
    options: [
      ['A', 'Zaszywa jej szpilkę z trucizną podczas zbierania malin.'],
      ['B', 'Utopi ją w jeziorze podczas nocnej kąpieli.'],
      ['C', 'Podaje truciznę w napoju ziołowym.'],
      ['D', 'Odbiera jej siły zaklęciem przy lesie.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Balladyna planuje zbrodnię, by poślubić Kirkora i zdobyć bogactwo.',
      'Podczas zbierania malin wzbija zatrutą szpilę w śpiącą siostrę; znak winy to plama na czole.',
    ],
    finalAnswer: 'A — Alina ginie od zatrutej szpilki w lesie.',
    hints: [
      'Przypomnij sobie scenę zbierania malin.',
      'Broń zbrodni jest drobna i pozornie niegroźna.',
      'Zweryfikuj odpowiedź ze znakiem winy — plamą na czole.',
    ],
    difficulty: 1,
  },
  {
    tag: 'pan_tadeusz',
    prompt: 'Zdecyduj, czy zdania o „Panu Tadeuszu” są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Akcja toczy się w latach 1811–1812, u progu wyprawy Napoleona na Moskwę.',
      'Ksiądz Robak jest inicjatorem spisku mającego przygotować powstanie na Litwie.',
      'Hrabia jest głównym organizatorem konspiracji napoleońskiej w Soplicowie.',
      'Koncert Wojskiego przywołuje słuchaczom historię Polski.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Kluczowe lata akcji to 1811 (spór o zamek) i 1812 (wojska napoleońskie).',
      'Za spiskiem stoi Robak (Jacek Soplica); Hrabia tylko marzy o zamku, a koncert ma wymowę patriotyczną.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Powiąż każde zdanie z konkretną postacią lub sceną.',
      'Uważaj na zdania przypisujące inicjatywę złej osobie.',
      'Sprawdź kolejność liter przed zatwierdzeniem.',
    ],
  },
  {
    tag: 'dziady_cz_ii',
    prompt: 'Wybierz poprawną interpretację scen z „Dziadów cz. II” wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'Dusza Zosi jest niewinna — ludzie współczują jej i pomagają jej wejść do raju.'],
      ['B', 'Wszystkie dusze są potępione i nie mogą liczyć na pomoc żywych.'],
    ],
    reasons: [
      ['1', 'bo chłopi modlą się za dziecięcą duszę i ułatwiają jej przejście do nieba.'],
      ['2', 'bo obrzęd dziadów jedynie przestrzega ludzi przed gniewem zmarłych.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Dusza Zosi — dziecka bez grzechów — nie cierpi i zostaje poprowadzona do raju.',
      'Przeciwieństwem jest dusza złoczyńcy, której nikt nie może pomóc; obrzęd łączy żywych i umarłych.',
    ],
    finalAnswer: 'A1 — niewinna dusza Zosi dostaje pomoc od wspólnoty.',
    hints: [
      'Porównaj losy duszy Zosi i duszy złoczyńcy.',
      'Przypomnij sobie reakcję chłopów na wieści o Zosi.',
      'Odrzuć odpowiedzi odbierające ludziom wpływ na los dusz.',
    ],
  },
  {
    tag: 'kochanowski',
    prompt: 'Które stwierdzenie o twórczości Jana Kochanowskiego jest poprawne?',
    kind: 'single_choice',
    options: [
      ['A', 'W cyklu Trenów opłakuje śmierć córki Urszulki.'],
      ['B', 'Jest autorem „Pana Tadeusza” i „Dziadów”.'],
      ['C', 'Tworzył wyłącznie komedie polityczne dla dworu.'],
      ['D', 'Napisał „Balladynę”.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Treny to cykl poświęcony zmarłej córce poety.',
      '„Pan Tadeusz” i „Dziady” to Mickiewicz, „Balladyna” — Słowacki; Kochanowski to renesans.',
    ],
    finalAnswer: 'A — Treny opłakują Urszulkę, córkę poety.',
    hints: [
      'Powiąż autora z epoką: Kochanowski to renesans.',
      'Przypomnij sobie, komu poeta poświęca Treny.',
      'Odrzuć tytuły z romantyzmu.',
    ],
    difficulty: 1,
  },
];

const POL_CH03: LocalTaskSeed[] = [
  {
    tag: 'chlopcy_z_placu_broni',
    prompt: 'Co czyni Nemeczka bohaterem finału „Chłopców z Placu Broni” Molnára?',
    kind: 'single_choice',
    options: [
      ['A', 'Broni sztandaru drużyny i ginie postrzelony podczas strajku.'],
      ['B', 'Wygrywa pojedynek z Boką siłą fizyczną.'],
      ['C', 'Ucieka z placu, żeby uratować własne życie.'],
      ['D', 'Zdradza plany drużyny, by zemścić się na kolegach.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Podczas strajku czerwonoszytych Nemeczek chowa się z sztandarem, by go uratować.',
      'Jego wyczyn pokazuje lojalność i odwagę; śmierć chłopca zamyka powieść żałobą.',
    ],
    finalAnswer: 'A — Nemeczek ginie, broniąc sztandaru drużyny.',
    hints: [
      'Przypomnij sobie finałową scenę strajku.',
      'Bohaterstwo wynika z wierności kolegom, nie z siły.',
      'Sprawdź, która odpowiedź pasuje do zakończenia.',
    ],
    difficulty: 1,
  },
  {
    tag: 'hobbit',
    prompt: 'Jak zmienia się Bilbo Baggins w trakcie podróży w „Hobbicie” Tolkiena?',
    kind: 'single_choice',
    options: [
      ['A', 'Z ostrożnego hobbita wyrośnie odważny i sprytny towarzysz wyprawy.'],
      ['B', 'Staje się chciwym zdobyczą łowcą, który bierze skarb siłą.'],
      ['C', 'Odzyskuje spokój domowy, nie podejmując żadnego ryzyka.'],
      ['D', 'Zostaje królem pod Górą i przemawia do elfów.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Bilbo na początku boi się wyjść z domu, ale stopniowo pokonuje strach.',
      'Rozmowa ze Smaugiem i oddanie Arkenstone’a dowodzą jego sprytu i honoru.',
    ],
    finalAnswer: 'A — Bilbo rozwija odwagę i spryt, pozostając honorowym towarzyszem.',
    hints: [
      'Porównaj Bilbo z pierwszego rozdziału z Bilbo z finału.',
      'Przypomnij sobie rozmowę ze Smaugiem.',
      'Odrzuć odpowiedzi przypisujące Bilbo okrucieństwo lub bierność.',
    ],
  },
  {
    tag: 'mity_greckie',
    prompt: 'Wybierz poprawną interpretację postaci Prometeusza wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'Prometeusz jest dobroczyńcą ludzkości, który płaci za pomoc cierpieniem.'],
      ['B', 'Prometeusz działa wyłącznie z pychy, chcąc przewyższyć bogów.'],
    ],
    reasons: [
      ['1', 'bo wykrada ogień dla ludzi, a Zeus skazuje go na przykucie do skały.'],
      ['2', 'bo jego jedynym celem jest udowodnienie przewagi nad Zeusem.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Prometeusz daje ludziom ogień — symbol wiedzy i cywilizacji.',
      'Kara Zeusa (orzeł dziobający wątrobę) pokazuje ofiarę poniesioną dla dobra innych.',
    ],
    finalAnswer: 'A1 — Prometeusz cierpi za dar ognia dla ludzi.',
    hints: [
      'Przypomnij sobie, co Prometeusz daje ludziom.',
      'Zwróć uwagę na karę, którą ponosi.',
      'Odrzuć interpretacje sprowadzające mit do rywalizacji.',
    ],
  },
  {
    tag: 'mity_ikar',
    prompt: 'Jaka cecha Ikara doprowadza go do katastrofy w locie nad morzem?',
    kind: 'single_choice',
    options: [
      ['A', 'Przechwalstwo i lekceważenie ostrzeżeń ojca o locie blisko słońca.'],
      ['B', 'Brak umiejętności pływania, gdy skrzydła zamokły.'],
      ['C', 'Złość na Dedala, który nie zabrał go na wyspę.'],
      ['D', 'Przekleństwo za kradzież skrzydeł.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Dedal przestrzega syna: leć środkową drogą — niżej zrosi skrzydła, wyżej topi je słońce.',
      'Ikar w zachwycie wznosi się coraz wyżej, aż wosk topnieje; to przestroga przed pychą.',
    ],
    finalAnswer: 'A — Ikar ginie z powodu przechwalstwa i braku posłuszeństwa.',
    hints: [
      'Przypomnij sobie ostrzeżenie Dedala przed startem.',
      'Mit czyni z Ikara przykład pychy.',
      'Sprawdź, czy odpowiedź wskazuje winę bohatera.',
    ],
    difficulty: 1,
  },
  {
    tag: 'kajko_i_kokosz',
    prompt: 'Zdecyduj, czy zdania o „Kajku i Kokoszu” są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Kajko i Kokosz to komiks fantasy osadzony w czasach słowiańskich.',
      'Łamignat to rozbójnik, który pod wpływem przyjaźni zmienia się na lepsze.',
      'Slavia jest potężną i zawsze życzliwą czarownicą.',
      'Komiks żartobliwie gra z konwencją opowieści rycerskich i legend.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Akcja osadzona jest w fikcyjnej wsi słowiańskiej z elementami fantastyki.',
      'Łamignat z przeciwnika staje się przyjacielem; Slavia bywa kapryśna, a humor parodiuje konwencje.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Rozpatrz każde zdanie osobno, przypomnij sobie sceny.',
      'Uważaj na zdanie o zawsze życzliwej czarownicy.',
      'Sprawdź liczbę liter względem liczby zdań.',
    ],
  },
];

const POL_CH04: LocalTaskSeed[] = [
  {
    tag: 'srodki_stylistyczne',
    prompt: 'Który środek stylistyczny wykorzystano w wyrażeniu „serce jak studnia”?',
    kind: 'single_choice',
    options: [
      ['A', 'Porównanie, bo łączy dwa obrazy słowem „jak”.'],
      ['B', 'Metafora, bo łączy obrazy bez łącznika.'],
      ['C', 'Uosobienie, bo nadaje sercu cechy ludzkie.'],
      ['D', 'Epitet, bo określa cechę rzeczownika.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Porównanie ma łącznik: jak, jakby, niczym, niby.',
      'Metafora zrównuje obrazy bezpośrednio (np. „kamienne serce”) — bez łącznika.',
    ],
    finalAnswer: 'A — „jak” to łącznik porównania.',
    hints: [
      'Szukaj słowa-łącznika między dwoma obrazami.',
      'Porównanie i metafora różnią się łącznikiem.',
      'Uosobienie wymaga cech ludzkich, epitet — przymiotnika.',
    ],
    difficulty: 1,
  },
  {
    tag: 'ozywienie',
    prompt: 'Wyrażenie „wiatr wyje za oknem” jest przykładem:',
    kind: 'single_choice',
    options: [
      ['A', 'Ożywienia, bo przypisuje zjawisku cechę istoty żywej.'],
      ['B', 'Uosobienia, bo przypisuje zjawisku cechę ludzką.'],
      ['C', 'Przesady, bo nie oddaje realnego dźwięku wiatru.'],
      ['D', 'Onomatopei, bo naśladuje dźwięk natury.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Wyć potrafi pies lub wilk — to cecha istoty żywej, nie człowieka.',
      'Uosobienie przypisuje cechy ludzkie („las szepcze”); onomatopeja to dźwiękonaśladownictwo.',
    ],
    finalAnswer: 'A — „wyje” to cecha istoty żywej, więc jest to ożywienie.',
    hints: [
      'Zapytaj, kto w rzeczywistości może „wić”.',
      'Rozróżnij cechy istot żywych (ożywienie) i ludzkie (uosobienie).',
      'Sprawdź, czy wyrażenie naśladuje dźwięk, czy opisuje obrazowo.',
    ],
    difficulty: 2,
  },
  {
    tag: 'fakt_a_opinia',
    prompt: 'Wybierz zdanie, które jest faktem, a potem uzasadnienie.',
    kind: 'dual_choice',
    options: [
      ['A', 'Lód topnieje przy zerze stopni Celsjusza.'],
      ['B', 'Zima jest najgorszą porą roku.'],
    ],
    reasons: [
      ['1', 'bo to twierdzenie, które można sprawdzić i udowodnić.'],
      ['2', 'bo wyraża wyłącznie subiektywną ocenę mówiącego.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Fakt da się zweryfikować — punkt topnienia lodu to stała wielkość fizyczna.',
      'Opinia zawiera ocenę („najgorsza”) i zależy od uczuć mówiącego.',
    ],
    finalAnswer: 'A1 — zdanie o topnieniu lodu da się sprawdzić.',
    hints: [
      'Szukaj słów oceniających — sygnalizują opinię.',
      'Zapytaj, czy twierdzenie da się udowodnić niezależnie od uczuć.',
      'Sprawdź parowanie odpowiedzi z uzasadnieniem.',
    ],
    difficulty: 1,
  },
  {
    tag: 'rodzaje_literackie',
    prompt: 'Zdecyduj, czy zdania o rodzajach literackich są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'W epice zdarzenia opisuje narrator, a fabuła podzielona jest na wydarzenia.',
      'W dramacie fabułę realizują role i dialogi, a tekst poboczny to didaskalia.',
      'W liryce podmiot liryczny wyraża wyłącznie uczucia całego narodu.',
      'Rodzaj epicki obejmuje m.in. powieść, nowelę i opowiadanie.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Narrator i fabuła to wyznaczniki epiki; dramat zbudowany jest z dialogów i didaskaliów.',
      'Liryka wyraża przeżycia podmiotu lirycznego; powieść, nowela i opowiadanie to gatunki epickie.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Przypomnij sobie wyznaczniki trzech rodzajów literackich.',
      'Uważaj na zdanie zawężające lirykę do uczuć narodowych.',
      'Sprawdź kolejność liter przed zatwierdzeniem.',
    ],
  },
  {
    tag: 'frazeologia',
    prompt: 'Co oznacza zwrot „kamień spadł mi z serca”?',
    kind: 'single_choice',
    options: [
      ['A', 'Odczułem ulgę po ustaniu zmartwienia.'],
      ['B', 'Otrzymałem bolesną wiadomość od bliskiej osoby.'],
      ['C', 'Zachowałem kamień na pamiątkę ważnego dnia.'],
      ['D', 'Straciłem odwagę w kluczowym momencie.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Frazeologizm opisuje ulgę, gdy przestajemy się o coś martwić.',
      'Znaczenie całościowe nie wynika ze znaczeń pojedynczych słów.',
    ],
    finalAnswer: 'A — „kamień spadł z serca” znaczy „odczułem ulgę”.',
    hints: [
      'Frazeologizm ma znaczenie przenośne, nie dosłowne.',
      'Wyobraź sobie sytuację, gdy przestajesz się martwić.',
      'Odrzuć odczytania dosłowne.',
    ],
    difficulty: 1,
  },
];

const POL_CH05: LocalTaskSeed[] = [
  {
    tag: 'czesci_mowy',
    prompt: 'Który wyraz w zdaniu „Bardzo szybko pobiegliśmy do domu” jest przysłówkiem?',
    kind: 'single_choice',
    options: [
      ['A', 'bardzo'],
      ['B', 'pobiegliśmy'],
      ['C', 'do'],
      ['D', 'domu'],
    ],
    correctAnswer: 'A',
    steps: [
      'Przysłówek określa czasownik (jak? gdzie? kiedy?) i nie odmienia się.',
      '„Bardzo” i „szybko” to przysłówki; „pobiegliśmy” to czasownik, „do” przyimek, „domu” rzeczownik.',
    ],
    finalAnswer: 'A — „bardzo” to przysłówek.',
    hints: [
      'Przysłówek nie odmienia się przez przypadki.',
      'Zadaj pytanie „jak?” do czasownika „pobiegliśmy”.',
      'Odrzuć wyrazy odmieniające się lub przyimki.',
    ],
    difficulty: 1,
  },
  {
    tag: 'fleksja',
    prompt: 'Przez ile przypadków odmieniamy polskie rzeczowniki?',
    kind: 'single_choice',
    options: [
      ['A', 'Przez siedem.'],
      ['B', 'Przez sześć.'],
      ['C', 'Przez cztery.'],
      ['D', 'Przez trzy.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Przypadki: mianownik, dopełniacz, celownik, biernik, narzędnik, miejscownik, wołacz.',
      'Raz daje to siedem przypadków.',
    ],
    finalAnswer: 'A — przez siedem przypadków.',
    hints: [
      'Wypisz pytania przypadków: kto? co? kogo? czego?…',
      'Policz formy rzeczownika „dom”.',
      'Nie pomijaj wołacza.',
    ],
    difficulty: 1,
  },
  {
    tag: 'imieslowy',
    prompt: 'Wybierz poprawną parę imiesłów i jego określenie wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', '„czytający” — imiesłów przymiotnikowy czynny.'],
      ['B', '„czytany” — imiesłów przymiotnikowy czynny.'],
    ],
    reasons: [
      ['1', 'bo tworzymy go od czasownika niedokonanego końcówką -ący i oznacza sprawcę czynności.'],
      ['2', 'bo forma na -any oznacza czynność wykonywaną na przedmiocie.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Imiesłów czynny: czyta → czytający (kto czyta?); bierny: czytany (co jest czytane?).',
      '„Czytający chłopiec” wykonuje czynność, „czytana książka” ją przyjmuje.',
    ],
    finalAnswer: 'A1 — „czytający” to imiesłów czynny.',
    hints: [
      'Końcówka -ący wskazuje imiesłów czynny.',
      'Zastanów się, kto wykonuje czynność: osoba czy przedmiot?',
      'Przyporządkuj uzasadnienie do właściwej formy.',
    ],
    difficulty: 2,
  },
  {
    tag: 'slowotworstwo',
    prompt: 'Zdecyduj, czy zdania o słowotwórstwie są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Wyraz pochodny powstaje od podstawy słowotwórczej za pomocą formantu.',
      'Rodzina wyrazów to grupa wyrazów o wspólnej podstawie i powiązanym znaczeniu.',
      'Formant to zawsze końcówka gramatyczna wyrazu.',
      'Wyrazy pokrewne dzielą podstawę słowotwórczą i rdzeń znaczeniowy.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Podstawa + formant = wyraz pochodny (las → lasek); rodzina: las, lasek, leśnik, leśny.',
      'Formant to cząstka słowotwórcza (np. sufiks), a nie końcówka fleksyjna.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Rozróżnij formant słowotwórczy od końcówki fleksyjnej.',
      'Zbuduj rodzinę wyrazów dla „las”.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'liczebniki',
    prompt: 'Które wyrazy to liczebniki główne?',
    kind: 'single_choice',
    options: [
      ['A', 'pięć, dwanaście'],
      ['B', 'pierwszy, drugi'],
      ['C', 'podwójny, trojaki'],
      ['D', 'oboje, dwoje'],
    ],
    correctAnswer: 'A',
    steps: [
      'Liczebniki główne odpowiadają na pytanie „ile?” (pięć, dwanaście).',
      'Pierwszy/drugi — porządkowe; podwójny/trojaki — mnożne; oboje/dwoje — zbiorowe.',
    ],
    finalAnswer: 'A — „pięć” i „dwanaście” to liczebniki główne.',
    hints: [
      'Przypomnij sobie pytania: ile? który z kolei? ile razy?',
      'Zwróć uwagę na końcówki porządkowe (-szy, -ty).',
      'Zbiorowe łączą się z rzeczownikami typu „dzieci”.',
    ],
    difficulty: 2,
  },
];

const POL_CH06: LocalTaskSeed[] = [
  {
    tag: 'podmiot',
    prompt: 'Jaki jest podmiot w zdaniu „W ogrodzie śpiewały wróble”?',
    kind: 'single_choice',
    options: [
      ['A', 'wróble'],
      ['B', 'ogrodzie'],
      ['C', 'śpiewały'],
      ['D', 'podmiot domyślny — my'],
    ],
    correctAnswer: 'A',
    steps: [
      'Podmiot odpowiada na pytanie „kto? co?” wykonywał czynność orzeczenia.',
      'Śpiewały wróble — podmiotem jest „wróble”, a „w ogrodzie” to okoliczność miejsca.',
    ],
    finalAnswer: 'A — podmiotem są „wróble”.',
    hints: [
      'Zadaj pytanie „kto? co?” do orzeczenia „śpiewały”.',
      'Podmiot zwykle stoi w mianowniku.',
      'Odrzuć wyrazy z przyimkami — to okoliczności.',
    ],
    difficulty: 1,
  },
  {
    tag: 'orzeczenie',
    prompt: 'Ile orzeczeń ma zdanie „Poszedłem do sklepu i kupiłem chleb”?',
    kind: 'single_choice',
    options: [
      ['A', 'Dwa — „poszedłem” i „kupiłem”.'],
      ['B', 'Jedno — „poszedłem kupiłem”.'],
      ['C', 'Trzy — wraz z „do sklepu”.'],
      ['D', 'Zero, bo nie ma jawnego podmiotu.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Orzeczenie to czynność podmiotu; tu mamy dwie: poszedłem i kupiłem.',
      'Dwa orzeczenia łączone spójnikiem „i” to jednorodne orzeczenia.',
    ],
    finalAnswer: 'A — dwa jednorodne orzeczenia.',
    hints: [
      'Policz czasowniki w formie osobowej.',
      'Spójnik „i” łączy orzeczenia tego samego podmiotu.',
      'Okoliczność nie jest orzeczeniem.',
    ],
    difficulty: 1,
  },
  {
    tag: 'interpunkcja',
    prompt: 'Wybierz zdanie z poprawnie postawionymi przecinkami wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'Marek, który lubi sport, trenuje codziennie.'],
      ['B', 'Marek który lubi sport trenuje codziennie.'],
    ],
    reasons: [
      ['1', 'bo zdanie podrzędne przydawkowe wydziela się przecinkami z obu stron.'],
      ['2', 'bo brak przecinków zlewa wypowiedź i utrudnia odczytanie.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Zdanie podrzędne „który lubi sport” to wtrącenie wymagające przecinków z obu stron.',
      'Pominięcie przecinka zlewa zdania i psuje czytelność.',
    ],
    finalAnswer: 'A1 — zdanie przydawkowe wydzielamy przecinkami z obu stron.',
    hints: [
      'Przeczytaj zdanie bez wtrącenia — jeśli sens się zachowuje, wydziel je przecinkami.',
      'Sprawdź, czy przecinki otwierają i zamykają zdanie podrzędne.',
      'Przyporządkuj uzasadnienie do właściwej wersji.',
    ],
    difficulty: 2,
  },
  {
    tag: 'zdania_zlozone',
    prompt: 'Zdecyduj, czy zdania o składni są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Zdania współrzędne łączą się spójnikami: i, a, ale, lub.',
      'W zdaniu „Myślę, że zdążysz” zdanie podrzędne jest dopełnieniowe.',
      'W zdaniu złożonym współrzędnie przed pojedynczym „i” zawsze stawiamy przecinek.',
      'Pytanie do zdania podrzędnego pomaga określić jego funkcję.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Spójniki i, a, ale, lub łączą zdania współrzędne; „że zdążysz” odpowiada na pytanie „co myślę?”.',
      'Przed pojedynczym „i” przecinka nie stawiamy; pytanie do zdania podrzędnego określa jego rodzaj.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Przypomnij sobie zasady stawiania przecinków przed spójnikami.',
      'Zadaj pytanie do zdania podrzędnego, by określić jego rodzaj.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
  },
  {
    tag: 'mowa_zalezna',
    prompt: 'Które zdanie poprawnie przekazuje mowę zależną: „Wracam jutro” — powiedział Tomek?',
    kind: 'single_choice',
    options: [
      ['A', 'Tomek powiedział, że wraca następnego dnia.'],
      ['B', 'Tomek powiedział: wracam jutro, że tak.'],
      ['C', 'Tomek powiedział, że wracam jutro.'],
      ['D', 'Tomek powiedział wracam jutro bez cudzysłowu.'],
    ],
    correctAnswer: 'A',
    steps: [
      'W mowie zależnej zmieniamy osobę (wracam → wraca) i czas (jutro → następnego dnia).',
      'Zdanie zależne łączymy spójnikiem „że” i przecinkiem przed nim.',
    ],
    finalAnswer: 'A — mowa zależna zmienia osobę i określenie czasu.',
    hints: [
      'Zwróć uwagę na zmianę osoby czasownika.',
      '„Jutro” staje się „następnego dnia”.',
      'Sprawdź interpunkcję przed spójnikiem „że”.',
    ],
    difficulty: 2,
  },
];

const POL_CH07: LocalTaskSeed[] = [
  {
    tag: 'zaproszenie',
    prompt: 'Którego elementu nie wolno pominąć w zaproszeniu na E8?',
    kind: 'single_choice',
    options: [
      ['A', 'Informacji, kiedy i gdzie odbędzie się wydarzenie.'],
      ['B', 'Wierszyka na początku tekstu.'],
      ['C', 'Zdjęcia osoby zapraszanej.'],
      ['D', 'Listy prezentów dla gości.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Zaproszenie odpowiada na pytania: kto? kogo? na co? kiedy? gdzie?',
      'Elementy ozdobne są opcjonalne, a lista prezentów nie należy do tej formy.',
    ],
    finalAnswer: 'A — data i miejsce wydarzenia są obowiązkowe.',
    hints: [
      'Zaproszenie odpowiada na pięć pytań szczegółowych.',
      'Elementy dekoracyjne są opcjonalne.',
      'Zastanów się, bez czego gość nie trafi na wydarzenie.',
    ],
    difficulty: 1,
  },
  {
    tag: 'ogloszenie',
    prompt: 'Wybierz ogłoszenie zgodne z wymogami E8 wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'Sprzedam rower górski w dobrym stanie. Kontakt: 500 100 200 po godz. 17.'],
      ['B', 'Sprzedam rower. Super okazja, odezwij się!'],
    ],
    reasons: [
      ['1', 'bo ogłoszenie musi podawać przedmiot oraz konkretny sposób i czas kontaktu.'],
      ['2', 'bo zachęta „odezwij się” nie mówi kupującemu, jak to zrobić.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Ogłoszenie zawiera: co, warunki oraz sposób i czas kontaktu.',
      'Konkretny telefon i godziny ułatwiają odpowiedź; oceny nie zastąpią faktów.',
    ],
    finalAnswer: 'A1 — ogłoszenie musi zawierać przedmiot i sposób kontaktu.',
    hints: [
      'Sprawdź, czy ogłoszenie odpowiada na pytania: co? jak się kontaktować?',
      'Oceny typu „super okazja” nie zastępują faktów.',
      'Przyporządkuj uzasadnienie do właściwego ogłoszenia.',
    ],
    difficulty: 1,
  },
  {
    tag: 'rozprawka',
    prompt: 'Czym różni się teza od argumentu w rozprawce?',
    kind: 'single_choice',
    options: [
      ['A', 'Teza to główna myśl rozprawki, a argumenty ją uzasadniają.'],
      ['B', 'Teza to przykład z lektury, a argumenty to przypisy.'],
      ['C', 'Teza pojawia się tylko w zakończeniu, argumenty we wstępie.'],
      ['D', 'Teza i argument to określenia tej samej części rozprawki.'],
    ],
    correctAnswer: 'A',
    steps: [
      'We wstępie formułujemy tezę — stanowisko, które dowodzimy.',
      'W rozwinięciu każdy akapit wnosi argument poparty przykładem; zakończenie podsumowuje.',
    ],
    finalAnswer: 'A — teza to stanowisko, argumenty je dowodzą.',
    hints: [
      'Przypomnij sobie trzyczęściową budowę rozprawki.',
      'Argument odwołuje się do przykładu (lektura, tekst kultury).',
      'Odrzuć odpowiedzi mieszające kolejność części.',
    ],
    difficulty: 2,
  },
  {
    tag: 'opowiadanie',
    prompt: 'Zdecyduj, czy zdania o opowiadaniu są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Opowiadanie ma wyraźny początek, rozwinięcie i zakończenie.',
      'Narrator pierwszoosobowy opowiada zdarzenia z perspektywy „ja”.',
      'Dialogi są niedozwolone w opowiadaniu twórczym na E8.',
      'Opowiadanie twórcze można osadzić w fikcyjnym świecie.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Opowiadanie ma układ wstęp–rozwinięcie–zakończenie; narracja pierwszoosobowa używa form „ja”.',
      'Dialogi są dozwolone i uatrakcyjniają narrację; fikcja też, o ile zachowuje logikę zdarzeń.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Przypomnij sobie wymagania kompozycyjne opowiadania.',
      'Dialog uatrakcyjnia narrację i podnosi ocenę.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
  },
  {
    tag: 'kompozycja_rozprawki',
    prompt: 'Która kolejność elementów jest poprawna dla rozprawki na E8?',
    kind: 'single_choice',
    options: [
      ['A', 'Wstęp z tezą → rozwinięcie z argumentami → zakończenie z podsumowaniem.'],
      ['B', 'Rozwinięcie z argumentami → wstęp z tezą → zakończenie.'],
      ['C', 'Zakończenie z tezą → wstęp z przykładami → rozwinięcie.'],
      ['D', 'Teza → przykłady → przypisy → podsumowanie bez wniosków.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Wstęp przedstawia problem i formułuje tezę.',
      'Rozwinięcie dowodzi tezy argumentami, a zakończenie wraca do tezy.',
    ],
    finalAnswer: 'A — teza, argumenty, podsumowanie.',
    hints: [
      'Przypomnij sobie funkcję każdej z trzech części.',
      'Teza otwiera wywód, zakończenie go zamyka.',
      'Odrzuć wersje naruszające kolejność.',
    ],
    difficulty: 1,
  },
];

const ENG_CH01: LocalTaskSeed[] = [
  {
    tag: 'present_simple',
    prompt: 'Complete the sentence: „She ___ to school every day.”',
    kind: 'single_choice',
    options: [
      ['A', 'goes'],
      ['B', 'go'],
      ['C', 'going'],
      ['D', 'gone'],
    ],
    correctAnswer: 'A',
    steps: [
      '„Every day” sygnalizuje Present Simple (czynności powtarzające się).',
      'W 3. osobie l.poj. dodajemy -s/-es: go → goes.',
    ],
    finalAnswer: 'A — „goes” (Present Simple, 3. os. l.poj.).',
    hints: [
      'Szukaj określenia częstotliwości (every day, usually).',
      'W 3. osobie l.poj. czasownik dostaje końcówkę -s.',
      'Odrzuć formy bezokolicznika i imiesłowu.',
    ],
    difficulty: 1,
  },
  {
    tag: 'past_simple',
    prompt: 'Complete the sentence: „Yesterday we ___ to the cinema.”',
    kind: 'single_choice',
    options: [
      ['A', 'went'],
      ['B', 'go'],
      ['C', 'have gone'],
      ['D', 'are going'],
    ],
    correctAnswer: 'A',
    steps: [
      '„Yesterday” to przeszłość zamknięta — potrzebny Past Simple.',
      'Go jest nieregularne: go — went — gone; Present Perfect nie łączy się z „yesterday”.',
    ],
    finalAnswer: 'A — „went” (Past Simple).',
    hints: [
      'Przypomnij sobie drugą formę czasownika go.',
      'Zwróć uwagę na określenie „yesterday”.',
      'Present Perfect nie łączy się z przeszłością zamkniętą.',
    ],
    difficulty: 1,
  },
  {
    tag: 'past_continuous',
    prompt: 'Wybierz poprawne zdanie wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'I was doing my homework when the phone rang.'],
      ['B', 'I did my homework when the phone was ringing.'],
    ],
    reasons: [
      ['1', 'bo Past Continuous opisuje tło (dłuższą czynność), a Past Simple — krótką przerwaną akcję.'],
      ['2', 'bo ta wersja odwraca role czasów: przerwana akcja staje się tłem.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Praca domowa trwa w tle (was doing), a dzwonek telefonu ją przerywa (rang).',
      'Wzór „tło w Past Continuous + przerwanie w Past Simple” to klasyka zadań E8.',
    ],
    finalAnswer: 'A1 — tło w Past Continuous, przerwanie w Past Simple.',
    hints: [
      'Ustal, która czynność jest dłuższa, a która krótka.',
      'Past Continuous = was/were + czasownik-ing.',
      'Przyporządkuj uzasadnienie do właściwego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'czasy_podstawy',
    prompt: 'Zdecyduj, czy zdania o czasach gramatycznych są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Present Simple używamy z określeniami: every day, usually, never.',
      'Present Continuous opisuje czynność dziejącą się w momencie mówienia.',
      'Po „yesterday” poprawnie używamy Present Perfect.',
      'Czasowniki nieregularne tworzą formę przeszłą końcówką -ed.',
    ],
    correctAnswer: 'PPFF',
    steps: [
      'Określenia częstotliwości łączymy z Present Simple; Present Continuous = am/is/are + -ing.',
      '„Yesterday” wymaga Past Simple, a czasowniki nieregularne mają własne formy (go — went).',
    ],
    finalAnswer: 'Sekwencja: P, P, F, F.',
    hints: [
      'Powiąż każde określenie czasu z właściwym czasem.',
      'Uważaj na zdania o tworzeniu form przeszłych.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'present_perfect',
    prompt: 'Complete the sentence: „I ___ my keys. I can’t open the door.”',
    kind: 'single_choice',
    options: [
      ['A', 'have lost'],
      ['B', 'lose'],
      ['C', 'am losing'],
      ['D', 'will lose'],
    ],
    correctAnswer: 'A',
    steps: [
      'Skutek czynności widoczny teraz (nie mogę otworzyć drzwi).',
      'Present Perfect (have + III forma) łączy przeszłą czynność z obecnym skutkiem.',
    ],
    finalAnswer: 'A — „have lost” (Present Perfect).',
    hints: [
      'Zwróć uwagę na skutek czynności widoczny teraz.',
      'Present Perfect = have/has + III forma czasownika.',
      'Sprawdź, która odpowiedź tłumaczy obecną sytuację.',
    ],
    difficulty: 2,
  },
];

const ENG_CH02: LocalTaskSeed[] = [
  {
    tag: 'stopniowanie',
    prompt: 'Complete the sentence: „This film is ___ than the book.”',
    kind: 'single_choice',
    options: [
      ['A', 'more interesting'],
      ['B', 'interestinger'],
      ['C', 'most interesting'],
      ['D', 'the interestingest'],
    ],
    correctAnswer: 'A',
    steps: [
      'Przymiotniki dłuższe (3 i więcej sylab) stopniujemy przez more/most.',
      'Porównanie dwóch rzeczy wymaga stopnia wyższego: more interesting than.',
    ],
    finalAnswer: 'A — „more interesting” (stopień wyższy).',
    hints: [
      'Policz sylaby przymiotnika interesting.',
      'Długie przymiotniki stopniuj słówkiem more.',
      'Stopień najwyższy nie pasuje do „than”.',
    ],
    difficulty: 1,
  },
  {
    tag: 'as_as',
    prompt: 'Complete the sentence: „Tom is as tall ___ his brother.”',
    kind: 'single_choice',
    options: [
      ['A', 'as'],
      ['B', 'than'],
      ['C', 'like'],
      ['D', 'so'],
    ],
    correctAnswer: 'A',
    steps: [
      'Porównanie równości ma stały wzór: as + przymiotnik + as.',
      '„Than” łączymy ze stopniem wyższym, nie z konstrukcją as…as.',
    ],
    finalAnswer: 'A — wzór as…as (as tall as).',
    hints: [
      'Przypomnij sobie wzór porównania równości.',
      'Konstrukcja as…as ma dwa słówka as.',
      'Odrzuć spójniki porównania nierówności.',
    ],
    difficulty: 1,
  },
  {
    tag: 'modalne',
    prompt: 'Wybierz poprawne zdanie wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'You mustn’t use your phone while driving.'],
      ['B', 'You shouldn’t drive a car at all, ever.'],
    ],
    reasons: [
      ['1', 'bo „mustn’t” wyraża zakaz wynikający z przepisów i bezpieczeństwa.'],
      ['2', 'bo „shouldn’t” wyraża jedynie radę, a nie obowiązek prawny.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Zakaz używania telefonu za kierownicą to przepis — mustn’t.',
      'Should wyraża radę; mustn’t = nie wolno, needn’t = nie musisz.',
    ],
    finalAnswer: 'A1 — zakaz wyrażamy „mustn’t”.',
    hints: [
      'Rozróżnij zakaz (mustn’t) od rady (shouldn’t).',
      'Przepisy i bezpieczeństwo wymagają must.',
      'Przyporządkuj uzasadnienie do właściwego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'modalne_zasady',
    prompt: 'Zdecyduj, czy zdania o czasownikach modalnych są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Po czasowniku „must” nie stawiamy partykuły „to”.',
      '„Have to” wyraża obowiązek wynikający z przepisów lub okoliczności.',
      '„Needn’t” oznacza zakaz wykonywania czynności.',
      '„Should” używamy, gdy dajemy komuś radę.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Modalne łączymy z bezokolicznikiem bez „to”: must go, can swim; have to to obowiązek zewnętrzny.',
      'Needn’t znaczy „nie musisz” (zakaz to mustn’t), a should służy do rad.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Sprawdź konstrukcję po czasownikach modalnych.',
      'Rozróżnij needn’t i mustn’t.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'too_enough',
    prompt: 'Complete the sentence: „He isn’t old ___ to drive a car.”',
    kind: 'single_choice',
    options: [
      ['A', 'enough'],
      ['B', 'too'],
      ['C', 'so'],
      ['D', 'very'],
    ],
    correctAnswer: 'A',
    steps: [
      'Konstrukcja „adjective + enough” znaczy „wystarczająco”: old enough.',
      '„Too” stoi przed przymiotnikiem (too old) i znaczy „zbyt”.',
    ],
    finalAnswer: 'A — „old enough” (wystarczająco stary).',
    hints: [
      'Enough stoi po przymiotniku, too — przed nim.',
      'Przetłumacz: „nie jest …, żeby prowadzić”.',
      'Sprawdź szyk: przymiotnik + enough.',
    ],
    difficulty: 2,
  },
];

const ENG_CH03: LocalTaskSeed[] = [
  {
    tag: 'kolokacje_make_do',
    prompt: 'Wybierz poprawną kolokację:',
    kind: 'single_choice',
    options: [
      ['A', 'make a mistake'],
      ['B', 'do a mistake'],
      ['C', 'do a photo'],
      ['D', 'make the bus'],
    ],
    correctAnswer: 'A',
    steps: [
      'Z „mistake” łączymy make: make a mistake.',
      'Zdjęcie robimy: take a photo; autobus łapiemy: catch the bus.',
    ],
    finalAnswer: 'A — „make a mistake”.',
    hints: [
      'Zapamiętaj pary: make a mistake, do homework, take a photo.',
      'Kolokacja to stałe połączenie wyrazów.',
      'Sprawdź każdą opcję w typowym zdaniu.',
    ],
    difficulty: 1,
  },
  {
    tag: 'phrasal_verbs',
    prompt: 'Wyrażenie „look after” znaczy:',
    kind: 'single_choice',
    options: [
      ['A', 'opiekować się kimś/czymś'],
      ['B', 'szukać czegoś'],
      ['C', 'patrzeć przez okno'],
      ['D', 'czekać na kogoś'],
    ],
    correctAnswer: 'A',
    steps: [
      'Look after = take care of (opiekować się): look after a younger brother.',
      'Szukać to look for — łatwe do pomylenia z look after.',
    ],
    finalAnswer: 'A — „look after” = opiekować się.',
    hints: [
      'Porównaj look after i look for.',
      'Partykuła „after” wskazuje opiekę, nie poszukiwanie.',
      'Sprawdź, która odpowiedź pasuje do zdania o rodzeństwie.',
    ],
    difficulty: 2,
  },
  {
    tag: 'borrow_lend',
    prompt: 'Wybierz poprawne zdanie wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'Can you lend me your pen?'],
      ['B', 'Can you borrow me your pen?'],
    ],
    reasons: [
      ['1', 'bo „lend” znaczy pożyczać komuś i łączy się z dopełnieniem osoby.'],
      ['2', 'bo „borrow” znaczy pożyczać od kogoś i nie występuje w tej konstrukcji.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Lend = pożyczam komuś (lend me your pen).',
      'Borrow = pożyczam od kogoś (borrow your pen from you).',
    ],
    finalAnswer: 'A1 — „lend me your pen” jest poprawne.',
    hints: [
      'Kierunek: lend = daj komuś, borrow = weź od kogoś.',
      'Sprawdź, kto w zdaniu oddaje przedmiot.',
      'Przyporządkuj uzasadnienie do właściwego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'kolokacje_zestaw',
    prompt: 'Zdecyduj, czy zdania o kolokacjach i phrasal verbs są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      '„Give up” znaczy poddać się, zrezygnować.',
      '„Take a photo” to poprawna kolokacja.',
      '„Make the shopping” jest poprawnym połączeniem wyrazów.',
      '„Get up” znaczy wstawać z łóżka.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Give up = poddać się; zdjęcia robimy: take a photo; get up = wstawać rano.',
      'Zakupy „robimy” ogólnie: do the shopping, nie make the shopping.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Przypomnij sobie pary make/do i ich dopełnienia.',
      'Sprawdź znaczenie partykuły w phrasal verb.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'slownictwo_dom',
    prompt: 'Gdzie w domu najczęściej znajduje się „wardrobe”?',
    kind: 'single_choice',
    options: [
      ['A', 'In the bedroom.'],
      ['B', 'In the garden.'],
      ['C', 'In the bathroom.'],
      ['D', 'In the garage.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Wardrobe to szafa na ubrania — stoi zwykle w sypialni.',
      'Garden to ogród, bathroom łazienka, garage garaż.',
    ],
    finalAnswer: 'A — wardrobe to szafa, więc sypialnia.',
    hints: [
      'Wardrobe przechowuje ubrania.',
      'Przypomnij sobie nazwy pokoi: bedroom, kitchen, living room.',
      'Odrzuć pomieszczenia, w których nie trzymamy ubrań.',
    ],
    difficulty: 1,
  },
];

const ENG_CH04: LocalTaskSeed[] = [
  {
    tag: 'prepositions',
    prompt: 'Complete the sentence: „She is good ___ maths.”',
    kind: 'single_choice',
    options: [
      ['A', 'at'],
      ['B', 'in'],
      ['C', 'on'],
      ['D', 'for'],
    ],
    correctAnswer: 'A',
    steps: [
      'Stała kolokacja: be good at something.',
      'Kolokacje z przyimkami ucz się w parach: good at, afraid of, depend on.',
    ],
    finalAnswer: 'A — „good at maths”.',
    hints: [
      'Przypomnij sobie kolokację be good at.',
      'Przyimek po „good” jest stały.',
      'Sprawdź, która opcja tworzy naturalne wyrażenie.',
    ],
    difficulty: 1,
  },
  {
    tag: 'transformacje',
    prompt: 'Które zdanie znaczy to samo co „I have never seen such a big dog”?',
    kind: 'single_choice',
    options: [
      ['A', 'It’s the biggest dog I have ever seen.'],
      ['B', 'I saw a bigger dog yesterday.'],
      ['C', 'This dog is smaller than others.'],
      ['D', 'I have seen big dogs many times.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Negacja „never seen such a big” odpowiada superlatywowi „the biggest … ever seen”.',
      'Odpowiedzi B–D zmieniają sens zdania wyjściowego.',
    ],
    finalAnswer: 'A — najbliższa parafraza zdania wyjściowego.',
    hints: [
      'Przetłumacz zdanie wyjściowe, potem każdą opcję.',
      'Never + such a big = superlatyw w transformacji.',
      'Odrzuć opcje zmieniające sens.',
    ],
    difficulty: 3,
  },
  {
    tag: 'szyk_pytania',
    prompt: 'Wybierz poprawne pytanie wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'Where did you go last weekend?'],
      ['B', 'Where you did go last weekend?'],
    ],
    reasons: [
      ['1', 'bo po operatorze „did” czasownik wraca do formy podstawowej.'],
      ['2', 'bo w tej wersji „did” stoi po podmiocie, co łamie szyk pytania.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Pytanie w Past Simple: Wh-word + did + podmiot + bezokolicznik.',
      'Operator did niesie informację o przeszłości, więc czasownik nie dostaje końcówki.',
    ],
    finalAnswer: 'A1 — pytanie: Where did you go?',
    hints: [
      'Sprawdź szyk: pytajnik + did + podmiot + czasownik.',
      'Did już oznacza przeszłość.',
      'Przyporządkuj uzasadnienie do właściwego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'formy_czasownikow',
    prompt: 'Zdecyduj, czy zdania o formach czasowników są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Po czasownikach modalnych (can, must) czasownik stoi bez „to”.',
      'Po „want” używamy konstrukcji „to + bezokolicznik”.',
      'Po „let” stawiamy „to” przed czasownikiem.',
      'Po „would like” używamy „to + bezokolicznik”.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'Modalne łączymy bez „to”: can swim, must go; want i would like wymagają to.',
      'Let łączymy bezpośrednio: let me go (bez to).',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Zapamiętaj wyjątki: let, make + bezokolicznik bez to.',
      'Want i would like zawsze łączą się z to.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'szyk_zdania',
    prompt: 'Które zdanie ma poprawny szyk?',
    kind: 'single_choice',
    options: [
      ['A', 'I usually go to bed at ten.'],
      ['B', 'I go usually at ten to bed.'],
      ['C', 'Usually I go at ten to bed.'],
      ['D', 'At ten I to bed usually go.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Przysłówki częstotliwości (usually, always) stoją przed czasownikiem głównym.',
      'Fraza „go to bed” to stałe połączenie — zakłócenie porządku tworzy błędny szyk.',
    ],
    finalAnswer: 'A — „I usually go to bed at ten.”',
    hints: [
      'Przysłówki częstotliwości stawiaj przed czasownikiem głównym.',
      'Zachowaj frazę go to bed w całości.',
      'Odrzuć zdania z przeniesionym czasownikiem na koniec.',
    ],
    difficulty: 2,
  },
];

const ENG_CH05: LocalTaskSeed[] = [
  {
    tag: 'rozumienie_tekstu',
    prompt: 'Read: „Tom woke up late. He ran to the bus stop, but the bus had already left.” What happened to Tom?',
    kind: 'single_choice',
    options: [
      ['A', 'He missed the bus.'],
      ['B', 'He caught the bus at the stop.'],
      ['C', 'He got to school by taxi.'],
      ['D', 'He woke up early and walked to school.'],
    ],
    correctAnswer: 'A',
    steps: [
      '„The bus had already left” znaczy, że autobus odjechał przed przyjściem Toma.',
      'Miss the bus to spóźnić się na autobus; w tekście nie ma taxi ani wczesnego wstawania.',
    ],
    finalAnswer: 'A — Tom missed the bus.',
    hints: [
      'Przetłumacz kluczowe zdanie: the bus had already left.',
      'Odpowiadaj tylko na podstawie tekstu.',
      'Odrzuć opcje z informacjami spoza tekstu.',
    ],
    difficulty: 1,
  },
  {
    tag: 'prawda_falsz_tekst',
    prompt: 'Based on the same text, decide if the sentences are true (P) or false (F).',
    kind: 'true_false_multi',
    statements: [
      'Tom got up on time.',
      'Tom wanted to catch the bus.',
      'The bus was still at the stop.',
      'Tom ran to the bus stop.',
    ],
    correctAnswer: 'FPFP',
    steps: [
      '„Tom woke up late” — nie wstał na czas; biegł na przystanek, więc chciał zdążyć.',
      'Autobus odjechał wcześniej, więc nie stał już na przystanku; ostatnie zdanie potwierdza tekst.',
    ],
    finalAnswer: 'Sekwencja: F, P, F, P.',
    hints: [
      'Odszukaj w tekście dowód dla każdego zdania.',
      'Zdanie sprzeczne z tekstem to F, nawet jeśli brzmi logicznie.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'spojnosc_tekstu',
    prompt: 'Which sentence best fits the gap: „My sister loves animals. ___ She wants to be a vet.”',
    kind: 'single_choice',
    options: [
      ['A', 'Every weekend she helps in an animal shelter.'],
      ['B', 'She never watches nature documentaries.'],
      ['C', 'My brother prefers playing football.'],
      ['D', 'Animals can sometimes be dangerous.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Zdanie w luce musi łączyć miłość do zwierząt z marzeniem o pracy weterynarza.',
      'Pomoc w schronisku pokazuje praktyczne zainteresowanie; pozostałe opcje zrywają logikę.',
    ],
    finalAnswer: 'A — tylko ona spina obie części tekstu.',
    hints: [
      'Sprawdź, co łączy zdania przed i po luce.',
      'Zdanie w luce musi pasować tematycznie i logicznie.',
      'Odrzuć zdania sprzeczne z kontekstem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'parafraza',
    prompt: 'Wybierz poprawną interpretację zdania „I’m afraid I can’t come to your party” wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'Mówiący uprzejmie odmawia przyjścia na przyjęcie.'],
      ['B', 'Mówiący boi się przyjść na przyjęcie.'],
    ],
    reasons: [
      ['1', 'bo „I’m afraid” + „can’t” to łagodny sposób odmowy w języku angielskim.'],
      ['2', 'bo „afraid” w tej konstrukcji zapowiada nieprzyjemną wiadomość, nie strach.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'I’m afraid to stały zwrot łagodzący odmowę lub złą wiadomość.',
      'Can’t come = nie mogę przyjść; dosłowne tłumaczenie „afraid” to pułapka.',
    ],
    finalAnswer: 'A1 — to uprzejma odmowa, nie strach.',
    hints: [
      'Sprawdź, czy „afraid” oznacza tu strach, czy zapowiedź odmowy.',
      'Zwróć uwagę na can’t — klucz do sensu.',
      'Przyporządkuj uzasadnienie do właściwej interpretacji.',
    ],
    difficulty: 3,
  },
  {
    tag: 'odnosniki',
    prompt: 'Read: „Sam gave Ben his book because he finished it.” Who finished reading the book?',
    kind: 'single_choice',
    options: [
      ['A', 'Sam'],
      ['B', 'Ben'],
      ['C', 'It is not said in the text.'],
      ['D', 'Both boys'],
    ],
    correctAnswer: 'A',
    steps: [
      'Sam oddaje książkę, bo ją skończył — to logiczna kolejność zdarzeń.',
      'Książka należy do Sama (his book), więc to on ją najpierw przeczytał.',
    ],
    finalAnswer: 'A — Sam skończył czytać i dlatego oddaje książkę.',
    hints: [
      'Zastanów się, kto jest właścicielem książki.',
      'Kolejność zdarzeń: przeczytać → oddać.',
      'Odrzuć interpretacje łamiące logikę oddania.',
    ],
    difficulty: 3,
  },
];

const ENG_CH06: LocalTaskSeed[] = [
  {
    tag: 'prosby',
    prompt: 'Which request is the most polite?',
    kind: 'single_choice',
    options: [
      ['A', 'Could you help me, please?'],
      ['B', 'Help me!'],
      ['C', 'You help me.'],
      ['D', 'Help?'],
    ],
    correctAnswer: 'A',
    steps: [
      'Could you …? + please to najuprzejmiejsza forma prośby.',
      'Tryby rozkazujące (Help me!) są zbyt bezpośrednie.',
    ],
    finalAnswer: 'A — „Could you help me, please?”',
    hints: [
      'Szukaj konstrukcji Could you …? lub Would you …?',
      'Słowo „please” dodaje uprzejmości.',
      'Odrzuć tryby rozkazujące.',
    ],
    difficulty: 1,
  },
  {
    tag: 'oferty',
    prompt: 'Wybierz poprawną ofertę pomocy wraz z uzasadnieniem.',
    kind: 'dual_choice',
    options: [
      ['A', 'Shall I open the window?'],
      ['B', 'Do you open the window?'],
    ],
    reasons: [
      ['1', 'bo „Shall I …?” proponuje własną pomoc lub czynność na rzecz rozmówcy.'],
      ['2', 'bo Present Simple w pytaniu opisuje zwyczaj, a nie ofertę.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Shall I / Shall we to standardowa konstrukcja oferty.',
      'Pytanie w Present Simple sprawdza zwyczaj; oferty budujemy też z Would you like me to…?',
    ],
    finalAnswer: 'A1 — „Shall I open the window?” to oferta.',
    hints: [
      'Przypomnij sobie konstrukcje oferty: Shall I…?, Can I…?',
      'Present Simple opisuje zwyczaje, nie oferty.',
      'Przyporządkuj uzasadnienie do właściwego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'odmowa_zaproszenia',
    prompt: 'How do you politely refuse an invitation?',
    kind: 'single_choice',
    options: [
      ['A', 'I’d love to, but I’m busy on Saturday.'],
      ['B', 'No way!'],
      ['C', 'I don’t want.'],
      ['D', 'Never.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Uprzejma odmowa łączy żal (I’d love to) z powodem (but I’m busy).',
      'Krótkie odmowy (No way!, Never.) brzmią niegrzecznie.',
    ],
    finalAnswer: 'A — żal plus powód to uprzejma odmowa.',
    hints: [
      'Szukaj struktury: chęć + but + powód.',
      'Uprzejmość wymaga łagodnych sformułowań.',
      'Odrzuć odpowiedzi jedno wyrazowe i ostre.',
    ],
    difficulty: 1,
  },
  {
    tag: 'reakcje_jezykowe',
    prompt: 'Zdecyduj, czy zdania o funkcjach językowych są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      '„How about going to the cinema?” to propozycja spędzenia czasu.',
      '„Would you like some tea?” to oferta napoju.',
      '„I’m sorry, I can’t” to zgoda na propozycję.',
      '„That would be great” to przyjęcie propozycji.',
    ],
    correctAnswer: 'PPFP',
    steps: [
      'How about…? + -ing to propozycja; Would you like…? to oferta gościnności.',
      'I’m sorry, I can’t to odmowa; That would be great to akceptacja propozycji.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, P.',
    hints: [
      'Powiąż każdy zwrot z funkcją: propozycja, oferta, zgoda, odmowa.',
      'Uważaj na zdania odwracające funkcję zwrotu.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'przeprasanie',
    prompt: 'Which response fits best: „I’m sorry, I broke your cup.”',
    kind: 'single_choice',
    options: [
      ['A', 'Never mind, it was old.'],
      ['B', 'You are stupid.'],
      ['C', 'I broke it too.'],
      ['D', 'Yes, I am.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Reakcją na przeprosiny jest wybaczenie: Never mind, No problem, It’s OK.',
      'Reakcja musi pasować do intencji rozmówcy (przeprosiny).',
    ],
    finalAnswer: 'A — „Never mind, it was old.”',
    hints: [
      'Przypomnij sobie zwroty wybaczenia: Never mind, No problem.',
      'Reakcja musi pasować do intencji (przeprosiny).',
      'Odrzuć odpowiedzi niegrzeczne lub bez sensu.',
    ],
    difficulty: 1,
  },
];

const LOCAL_TASK_SEEDS_BY_CHAPTER: Record<string, LocalTaskSeed[]> = {
  pol_ch01: POL_CH01,
  pol_ch02: POL_CH02,
  pol_ch03: POL_CH03,
  pol_ch04: POL_CH04,
  pol_ch05: POL_CH05,
  pol_ch06: POL_CH06,
  pol_ch07: POL_CH07,
  eng_ch01: ENG_CH01,
  eng_ch02: ENG_CH02,
  eng_ch03: ENG_CH03,
  eng_ch04: ENG_CH04,
  eng_ch05: ENG_CH05,
  eng_ch06: ENG_CH06,
};

export const LOCAL_LANGUAGE_FALLBACK_TASKS: Record<string, TaskDefinition[]> = Object.fromEntries(
  Object.entries(LOCAL_TASK_SEEDS_BY_CHAPTER).map(([chapterId, seeds]) => [
    chapterId,
    buildChapterTasks(chapterId, seeds),
  ])
);

export interface LocalChapterMeta {
  chapterId: string;
  chapterNumber: number;
  subjectId: SubjectId;
  title: string;
}

/**
 * Buduje lokalne lekcje zapasowe dla działu (jedna lekcja z pełną pulą zadań,
 * teoria z Bento Chapter Guides). Pierwszy dział każdego języka zachowuje
 * kanoniczne ID lekcji startowej (`lesson:p1.1` / `lesson:e1.1`), aby darmowe
 * otwieranie lekcji działało również offline.
 */
export function buildLocalLanguageLessons(chapter: LocalChapterMeta): LessonDefinition[] {
  const tasks = LOCAL_LANGUAGE_FALLBACK_TASKS[chapter.chapterId] ?? [];
  if (tasks.length === 0) return [];

  const lessonId =
    chapter.chapterNumber === 1
      ? chapter.subjectId === 'polish'
        ? 'lesson:p1.1'
        : 'lesson:e1.1'
      : `local:${chapter.chapterId}`;

  return [
    {
      id: lessonId,
      nodeNumber: `${chapter.chapterNumber}.1`,
      subjectId: chapter.subjectId,
      chapterNumber: chapter.chapterNumber,
      chapterTitle: chapter.title,
      title: chapter.title,
      subtitle: `Trening lokalny · ${tasks.length} zadań (paczki chmurowe niedostępne)`,
      rewardCoins: 0,
      theory: CHAPTER_BENTO_GUIDES[chapter.chapterId] ?? [],
      tasks,
    },
  ];
}
