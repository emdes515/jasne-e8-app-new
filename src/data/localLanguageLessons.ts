import type {
  LessonDefinition,
  SubjectId,
  TaskDefinition,
  TaskPassage,
  WritingRubric,
} from '../types/domain';
import { mapRemoteTaskToTaskDefinition } from '../types/contentPacks';
import type { RemoteTaskRecord, StaticHint } from '../types/contentPacks';
import { CHAPTER_BENTO_GUIDES } from './bentoChapterGuides';

/**
 * Lokalny zapas treści PL/EN (fallback HTTP 402 / brak paczek w chmurze i cache).
 * Dla każdego z 13 działów (pol_ch01..07, eng_ch01..06) dostarcza 5 zróżnicowanych
 * zadań w formacie CKE: wybór ABCD, zestaw P/F oraz wybór z uzasadnieniem.
 * Wszystkie zadania mają stabilne ID, `origin: 'jasne_original'`, statyczne wskazówki
 * i wyjaśnienie krok po kroku — dzięki temu Mini-Egzamin i Baza Zadań działają od razu.
 */

type LocalTaskKind = 'single_choice' | 'true_false_multi' | 'choice_with_reason' | 'open';

interface LocalTaskSeed {
  tag: string;
  prompt: string;
  kind: LocalTaskKind;
  options?: Array<[string, string]>;
  statements?: string[];
  reasons?: Array<[string, string]>;
  correctAnswer: string;
  steps: string[];
  finalAnswer: string;
  hints: [string, string, string];
  difficulty?: 1 | 2 | 3;
  /** Fragment do czytania ze zrozumieniem (tylko zadania z czytania). */
  passage?: TaskPassage;
  /** Ścieżka do nagrania audio (zadania słuchania). */
  audioUrl?: string;
  /** Transkrypcja nagrania audio (odkrywana przez ucznia). */
  audioTranscript?: string;
  /** Kryteria oceny pracy pisemnej (tylko zadania otwarte). */
  writingRubric?: WritingRubric;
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
    kind: seed.kind === 'open' ? 'open_calculation' : seed.kind,
    origin: { kind: 'jasne_original' },
    taxonomy: { primaryChapterId: chapterId, lessonIds: [chapterId], skillTags: [seed.tag] },
    difficulty: seed.difficulty ?? 2,
    maxPoints: seed.kind === 'single_choice' ? 1 : 2,
    estimatedSec: seed.kind === 'open' ? 420 : 75,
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
  return seeds.map((seed, index) => {
    const task = mapRemoteTaskToTaskDefinition(buildLocalTask(chapterId, index + 1, seed));
    const audioFields = {
      audioUrl: seed.audioUrl,
      audioTranscript: seed.audioTranscript,
    };
    if (seed.kind !== 'open') return { ...task, passage: seed.passage, ...audioFields };
    // Zadania otwarte językowe: bez matematycznego `openKind`, z rubryką pisemną.
    return {
      ...task,
      openKind: undefined,
      writingRubric: seed.writingRubric,
      ...audioFields,
    };
  });
}

const POL_CH01: LocalTaskSeed[] = [
  {
    tag: 'opowiesc_wigilijna',
    prompt: 'Które zdarzenie z „Opowieści wigilijnej” najlepiej dowodzi przemiany Scrooge’a?',
    kind: 'single_choice',
    options: [
      ['A', 'Odmawia udziału w wieczerzy u siostrzeńca.'],
      ['B', 'Zamyka kantor w wigilię i wraca do domu.'],
      ['C', 'Wysyła rodzinie Cratchitów indyka i podnosi Bobowi pensję.'],
      ['D', 'Odmawia Bobowi wypłaty za dzień wolny w Boże Narodzenie.'],
    ],
    correctAnswer: 'C',
    steps: [
      'Przemiana Scrooge’a pokazana jest przez hojne uczynki na końcu opowiadania.',
      'Odmowa wieczerzy czy zamknięcie kantoru to zachowania „starego” Scrooge’a.',
    ],
    finalAnswer: 'C — hojne gesty wobec Cratchitów dowodzą przemiany.',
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
      ['A', 'Podpisał zeznania obciążające Aleka i Zośkę.'],
      ['B', 'Mimo tortur nie wydał nikogo ze swojej grupy konspiracyjnej.'],
      ['C', 'Zgodził się pracować w niemieckim warsztacie.'],
      ['D', 'Odmówił przyjmowania paczek od rodziny.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Alei Szucha to miejsce przesłuchań Gestapo, w którym Rudy był torturowany.',
      'Bohaterstwo Rudy to milczenie i lojalność — nikogo nie zdradził mimo cierpienia.',
    ],
    finalAnswer: 'B — Rudy przetrwał tortury, nie wydając nikogo z konspiracji.',
    hints: [
      'Przypomnij sobie lojalność harcerską w „Kamieniach na szaniec”.',
      'Zdrada nie świadczy o bohaterstwie.',
      'Szukaj odpowiedzi o wierności mimo cierpienia.',
    ],
  },
  {
    tag: 'maly_ksiaze',
    prompt: 'Wybierz poprawną interpretację rozmowy Małego Księcia z lisem, a potem uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'Warto znać jak najwięcej ludzi, bo liczba znajomych daje siłę.'],
      ['B', 'Oswajanie czyni kogoś wyjątkowym i zobowiązuje do odpowiedzialności.'],
    ],
    reasons: [
      ['1', 'bo według liska im więcej oswoimy, tym większą mamy władzę nad światem.'],
      ['2', 'bo lisek mówi: „Stajesz się odpowiedzialny na zawsze za to, co oswoiłeś”.'],
    ],
    correctAnswer: 'B2',
    steps: [
      'Lisek uczy, że „oswajać” znaczy „tworzyć więzi” — dzięki temu róża jest wyjątkowa.',
      'Lisek dodaje: „stajesz się odpowiedzialny na zawsze za to, co oswoiłeś”.',
    ],
    finalAnswer: 'B2 — przyjaźń rodzi się z oswojenia i zobowiązuje do odpowiedzialności.',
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
      'Zatwierdź dopiero wtedy, gdy sekwencja P/F ma tyle liter, ile zdań.',
    ],
  },
  {
    tag: 'artysta',
    prompt: 'Dlaczego Kogut z opowiadania „Artysta” Sławomira Mrożka ostatecznie nie występuje w cyrku?',
    kind: 'single_choice',
    options: [
      ['A', 'Dyrektor oferuje mu jedynie rolę koguta, a Kogut z oburzeniem odrzuca tę propozycję.'],
      ['B', 'Dyrektor uznaje jego próbę ryczenia lwa za zbyt słabą i wyrzuca go z cyrku.'],
      ['C', 'Kogut ucieka z przesłuchania, gdy zobaczy prawdziwego lwa w klatce.'],
      ['D', 'Zażąda tak wysokiej gaży, że Dyrektor nie może sobie na niego pozwolić.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Kogut podaje się za lwa; Dyrektor każe mu zaryczeć, żeby sprawdzić umiejętności.',
      'Dyrektor proponuje pracę — ale w roli koguta. Kogut oburza się, że nie będzie „udawał ptaka”, i rezygnuje.',
    ],
    finalAnswer: 'A — Kogut odrzuca propozycję występu jako kogut, więc nie pracuje w cyrku.',
    hints: [
      'Przypomnij sobie, za kogo podaje się Kogut i jak kończy się przesłuchanie.',
      'Uwaga: Koguta nikt nie wyrzuca — to on sam odmawia propozycji Dyrektora.',
      'Satyra Mrożka śmieje się z ambicji przerastających realne możliwości bohatera.',
    ],
    difficulty: 3,
  },
  {
    tag: 'czytanie_fragment',
    prompt:
      'Przeczytaj fragment i wybierz poprawne dokończenie zdania: Zima przestała być dla Stasi najgorszą porą roku, ponieważ',
    kind: 'single_choice',
    passage: {
      id: 'passage:pol_ch01:06',
      title: 'Zima w miasteczku',
      text: 'Przez całą zimę Stasia uważała ją za najgorszą porę roku: mróz zgrzeał policzki, a krótkie dni kończyły się, zanim zdążyła odrobić lekcje. Wszystko zmieniło się w sobotę, gdy babcia zawołała ją na podwórko. Na płocie siedział kos, zgarbiony i zmarznięty. Stasia przyniosła okruchy chleba, a potem — dzień po dniu — ptak czekał już o tej samej porze. Kiedy w lutym przyszła odwilż, dziewczynka po raz pierwszy uznała, że zima bywa także porą spotkań.',
      source: 'tekst własny ćwiczeniowy',
    },
    options: [
      ['A', 'nauczyła się odrabiać lekcje wcześnie rano.'],
      ['B', 'codzienne karmienie kosa nadało zimie rytm spotkań.'],
      ['C', 'babcia przeprowadziła się do miasta.'],
      ['D', 'nadeszły długie dni i ciepłe noce.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Kluczowy jest zwrot „dzień po dniu — ptak czekał już o tej samej porze”.',
      'Zakończenie fragmentu nazywa zimę „porą spotkań”, co odsyła do codziennych wizyt przy płocie.',
    ],
    finalAnswer: 'B — to codzienne spotkania z kosiem zmieniły nastawienie Stasi.',
    hints: [
      'Zwróć uwagę, co bohaterka robiła „dzień po dniu”.',
      'Ostatnie zdanie nazywa zimę w nowy sposób — poszukaj jego przyczyny.',
      'Odrzuć informacje, których fragment w ogóle nie podaje.',
    ],
    difficulty: 2,
  },
  {
    tag: 'rozprawka_lektury',
    prompt:
      'Napisz rozprawkę (co najmniej 100 słów), w której udowodnisz tezę: „Bohaterowie literaccy mogą być dla nas wzorem postępowania”. Odwołaj się do wybranej lektury obowiązkowej.',
    kind: 'open',
    correctAnswer: 'Rozprawka z tezą, argumentami z lektury i wnioskiem.',
    steps: [
      'Wstęp: przedstaw tezę własnymi słowami.',
      'Rozwinięcie: dwa argumenty z przykładami z lektury.',
      'Zakończenie: potwierdź tezę wnioskiem.',
    ],
    finalAnswer: 'Praca pisemna oceniana według rubryki — pełna ocena merytoryczna wymaga nauczyciela.',
    hints: [
      'Zacznij od sformułowania tezy w pierwszym akapicie.',
      'Każdy argument poprzyj konkretnym wydarzeniem z lektury.',
      'Zakończ akapitem, który wraca do tezy.',
    ],
    writingRubric: {
      criteria: [
        'realizacja tematu i jasna teza',
        'dwa argumenty z przykładami z lektury',
        'kompozycja: wstęp, rozwinięcie, zakończenie',
        'poprawność językowa i ortografia',
      ],
      maxPoints: 2,
      minWords: 100,
      maxWords: 300,
    },
  },
];

const POL_CH02: LocalTaskSeed[] = [
  {
    tag: 'zemsta',
    prompt: 'Czego dotyczy spór Cześnika z Rejentem w „Zemście” Aleksandra Fredry?',
    kind: 'single_choice',
    options: [
      ['A', 'Naprawy muru granicznego między dwiema częściami zamku.'],
      ['B', 'Rywalizacji o rękę Klary.'],
      ['C', 'Niezapłaconego długu u notariusza.'],
      ['D', 'Pierwszeństwa w tańcu na balu.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Rejent poleca murarzom naprawić mur dzielący zamek.',
      'Cześnik wysyła Papkina i służbę, żeby powstrzymali prace.',
    ],
    finalAnswer: 'A — konflikt dotyczy granicznego muru.',
    hints: [
      'Przypomnij sobie scenę z murarzami.',
      'Co rozdziela części zamku zajmowane przez bohaterów?',
      'Odrzuć wątki ślubne — to one nie rozpoczynają konfliktu.',
    ],
    difficulty: 1,
  },
  {
    tag: 'balladyna',
    prompt: 'Jak Balladyna zabija Alinę w dramacie Juliusza Słowackiego?',
    kind: 'single_choice',
    options: [
      ['A', 'Podaje truciznę w napoju ziołowym.'],
      ['B', 'Topi ją w jeziorze podczas nocnej kąpieli.'],
      ['C', 'Zadaje jej cios nożem podczas zbierania malin.'],
      ['D', 'Odbiera jej siły zaklęciem przy lesie.'],
    ],
    correctAnswer: 'C',
    steps: [
      'Siostry rywalizują o rękę Kirkora. Alina pierwsza zbiera pełny dzban malin.',
      'Balladyna zabija siostrę nożem. Na czole zabójczyni pojawia się krwawa plama.',
    ],
    finalAnswer: 'C — Alina ginie od ciosu nożem.',
    hints: [
      'Przypomnij sobie scenę zbierania malin.',
      'Co Balladyna trzyma w dłoni, gdy Alina pokazuje jej dzban?',
      'Zweryfikuj odpowiedź ze znakiem winy — plamą na czole.',
    ],
    difficulty: 1,
  },
  {
    tag: 'pan_tadeusz',
    prompt: 'Zdecyduj, czy zdania o „Panu Tadeuszu” są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Hrabia jest głównym organizatorem konspiracji napoleońskiej w Soplicowie.',
      'Koncert Jankiela na cymbałach przywołuje wydarzenia z historii Polski.',
      'Akcja toczy się w latach 1811–1812, u progu wyprawy Napoleona na Moskwę.',
      'Ksiądz Robak jest inicjatorem spisku mającego przygotować powstanie na Litwie.',
    ],
    correctAnswer: 'FPPP',
    steps: [
      'Kluczowe lata akcji to 1811 (spór o zamek) i 1812 (wojska napoleońskie).',
      'Spisek przygotowuje ksiądz Robak, czyli Jacek Soplica. W koncercie Jankiela słuchacze rozpoznają między innymi uchwalenie Konstytucji 3 maja.',
    ],
    finalAnswer: 'Sekwencja: F, P, P, P.',
    hints: [
      'Powiąż każde zdanie z konkretną postacią lub sceną.',
      'Uważaj na zdania przypisujące inicjatywę złej osobie.',
      'Sprawdź kolejność liter przed zatwierdzeniem.',
    ],
  },
  {
    tag: 'dziady_cz_ii',
    prompt: 'Wybierz poprawną interpretację scen z „Dziadów cz. II” wraz z uzasadnieniem.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'Zosia nie może od razu trafić do nieba.'],
      ['B', 'Wszystkie dusze są potępione i nie mogą liczyć na pomoc żywych.'],
    ],
    reasons: [
      ['1', 'bo za życia odrzucała uczucia innych i nie chciała z nikim się związać.'],
      ['2', 'bo obrzęd dziadów jedynie przestrzega ludzi przed gniewem zmarłych.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Zosia wspomina, jak lekceważyła zakochanych w niej chłopców.',
      'Po śmierci unosi się między ziemią a niebem. Guślarz zapowiada, że jej kara potrwa jeszcze dwa lata.',
    ],
    finalAnswer: 'A1 — obojętność Zosi wobec innych opóźnia jej drogę do nieba.',
    hints: [
      'Odróżnij Zosię od dziecięcych dusz Józia i Rózi.',
      'Jak Zosia traktowała swoich zalotników?',
      'Przypomnij sobie, co Guślarz mówi o końcu jej kary.',
    ],
  },
  {
    tag: 'kochanowski',
    prompt: 'Które stwierdzenie o twórczości Jana Kochanowskiego jest poprawne?',
    kind: 'single_choice',
    options: [
      ['A', 'Napisał „Balladynę”.'],
      ['B', 'Jest autorem „Pana Tadeusza” i „Dziadów”.'],
      ['C', 'Pisał wyłącznie powieści historyczne o królach Polski.'],
      ['D', 'W cyklu Trenów opłakuje śmierć córki Urszulki.'],
    ],
    correctAnswer: 'D',
    steps: [
      'Treny to cykl poświęcony zmarłej córce poety.',
      '„Pan Tadeusz” i „Dziady” to Mickiewicz, „Balladyna” — Słowacki; Kochanowski to renesans.',
    ],
    finalAnswer: 'D — Treny opłakują Urszulkę, córkę poety.',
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
      ['A', 'Wygrywa pojedynek z Boką siłą fizyczną.'],
      ['B', 'Mimo choroby wraca na plac i powala przywódcę przeciwników.'],
      ['C', 'Ucieka z placu, żeby uratować własne życie.'],
      ['D', 'Zdradza plany drużyny, by zemścić się na kolegach.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Chory Nemeczek opuszcza łóżko i przychodzi na pomoc kolegom.',
      'W decydującym momencie powala Feriego Acza, przywódcę czerwonych koszul.',
    ],
    finalAnswer: 'B — mimo choroby Nemeczek pomaga kolegom obronić plac.',
    hints: [
      'Przypomnij sobie ostatnią bitwę o plac.',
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
      ['A', 'Zostaje królem pod Górą i przemawia do elfów.'],
      ['B', 'Staje się chciwym zdobyczą łowcą, który bierze skarb siłą.'],
      ['C', 'Odzyskuje spokój domowy, nie podejmując żadnego ryzyka.'],
      ['D', 'Z ostrożnego hobbita wyrośnie odważny i sprytny towarzysz wyprawy.'],
    ],
    correctAnswer: 'D',
    steps: [
      'Bilbo na początku boi się wyjść z domu, ale stopniowo pokonuje strach.',
      'Rozmowa ze Smaugiem i oddanie Arkenstone’a dowodzą jego sprytu i honoru.',
    ],
    finalAnswer: 'D — Bilbo rozwija odwagę i spryt, pozostając honorowym towarzyszem.',
    hints: [
      'Porównaj Bilbo z pierwszego rozdziału z Bilbo z finału.',
      'Przypomnij sobie rozmowę ze Smaugiem.',
      'Odrzuć odpowiedzi przypisujące Bilbo okrucieństwo lub bierność.',
    ],
  },
  {
    tag: 'mity_greckie',
    prompt: 'Wybierz poprawną interpretację postaci Prometeusza wraz z uzasadnieniem.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'Prometeusz działa wyłącznie z pychy, chcąc przewyższyć bogów.'],
      ['B', 'Prometeusz jest dobroczyńcą ludzkości, który płaci za pomoc cierpieniem.'],
    ],
    reasons: [
      ['1', 'bo wykrada ogień dla ludzi, a Zeus skazuje go na przykucie do skały.'],
      ['2', 'bo jego jedynym celem jest udowodnienie przewagi nad Zeusem.'],
    ],
    correctAnswer: 'B1',
    steps: [
      'Prometeusz daje ludziom ogień — symbol wiedzy i cywilizacji.',
      'Kara Zeusa (orzeł dziobający wątrobę) pokazuje ofiarę poniesioną dla dobra innych.',
    ],
    finalAnswer: 'B1 — Prometeusz cierpi za dar ognia dla ludzi.',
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
      ['A', 'Lekkomyślność, przez którą lekceważy ostrzeżenia ojca.'],
      ['B', 'Brak umiejętności pływania, gdy skrzydła zamokły.'],
      ['C', 'Złość na Dedala, który nie zabrał go na wyspę.'],
      ['D', 'Przekleństwo za kradzież skrzydeł.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Dedal przestrzega syna: leć środkową drogą — niżej zrosi skrzydła, wyżej topi je słońce.',
      'Ikar w zachwycie wznosi się coraz wyżej, aż wosk topnieje; to przestroga przed pychą.',
    ],
    finalAnswer: 'A — Ikar nie słucha ostrzeżeń ojca i leci zbyt wysoko.',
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
      'Łamignat jest rozbójnikiem i mężem czarownicy Jagi.',
      'Hegemon jest kasztelanem grodu, którego bronią Kajko i Kokosz.',
      'Komiks żartobliwie gra z konwencją opowieści rycerskich i legend.',
      'Kajko i Kokosz to komiks fantasy osadzony w czasach słowiańskich.',
    ],
    correctAnswer: 'PFPP',
    steps: [
      'Akcja osadzona jest w fikcyjnej wsi słowiańskiej z elementami fantastyki.',
      'Mężem Jagi jest Łamignat. Kasztelanem jest Mirmił, a Hegemon dowodzi zbójcerzami.',
    ],
    finalAnswer: 'Sekwencja: P, F, P, P.',
    hints: [
      'Rozpatrz każde zdanie osobno, przypomnij sobie sceny.',
      'Nie pomyl dowódcy zbójcerzy z kasztelanem.',
      'Zatwierdź dopiero wtedy, gdy sekwencja P/F ma tyle liter, ile zdań.',
    ],
  },
];

const POL_CH04: LocalTaskSeed[] = [
  {
    tag: 'srodki_stylistyczne',
    prompt: 'Który środek stylistyczny wykorzystano w wyrażeniu „serce jak studnia”?',
    kind: 'single_choice',
    options: [
      ['A', 'Uosobienie, bo nadaje sercu cechy ludzkie.'],
      ['B', 'Metafora, bo łączy obrazy bez łącznika.'],
      ['C', 'Porównanie, bo łączy dwa obrazy słowem „jak”.'],
      ['D', 'Epitet, bo określa cechę rzeczownika.'],
    ],
    correctAnswer: 'C',
    steps: [
      'Porównanie ma łącznik: jak, jakby, niczym, niby.',
      'Metafora zrównuje obrazy bezpośrednio (np. „kamienne serce”) — bez łącznika.',
    ],
    finalAnswer: 'C — „jak” to łącznik porównania.',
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
      ['A', 'Uosobienia, bo przypisuje zjawisku cechę ludzką.'],
      ['B', 'Ożywienia, bo przypisuje zjawisku cechę istoty żywej.'],
      ['C', 'Przesady, bo nie oddaje realnego dźwięku wiatru.'],
      ['D', 'Onomatopei, bo naśladuje dźwięk natury.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Wyć potrafi pies lub wilk — to cecha istoty żywej, nie człowieka.',
      'Uosobienie przypisuje cechy ludzkie („las szepcze”); onomatopeja to dźwiękonaśladownictwo.',
    ],
    finalAnswer: 'B — „wyje” to cecha istoty żywej, więc jest to ożywienie.',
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
    kind: 'choice_with_reason',
    options: [
      ['A', 'Lód topnieje przy zerze stopni Celsjusza.'],
      ['B', 'Zima jest najgorszą porą roku.'],
    ],
    reasons: [
      ['1', 'bo wyraża wyłącznie subiektywną ocenę mówiącego.'],
      ['2', 'bo to twierdzenie, które można sprawdzić i udowodnić.'],
    ],
    correctAnswer: 'A2',
    steps: [
      'Fakt da się zweryfikować — punkt topnienia lodu to stała wielkość fizyczna.',
      'Opinia zawiera ocenę („najgorsza”) i zależy od uczuć mówiącego.',
    ],
    finalAnswer: 'A2 — zdanie o topnieniu lodu da się sprawdzić.',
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
      'Rodzaj epicki obejmuje m.in. powieść, nowelę i opowiadanie.',
      'W epice narrator opisuje zdarzenia, a fabuła tworzy z nich uporządkowany ciąg.',
      'W dramacie fabułę realizują role i dialogi, a tekst poboczny to didaskalia.',
      'W liryce podmiot liryczny wyraża wyłącznie uczucia całego narodu.',
    ],
    correctAnswer: 'PPPF',
    steps: [
      'Narrator i fabuła to wyznaczniki epiki; dramat zbudowany jest z dialogów i didaskaliów.',
      'Liryka wyraża przeżycia podmiotu lirycznego; powieść, nowela i opowiadanie to gatunki epickie.',
    ],
    finalAnswer: 'Sekwencja: P, P, P, F.',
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
    prompt: 'W zdaniu „Bardzo szybko pobiegliśmy do domu” który wyraz mówi nam, jak szybko pobiegliśmy?',
    kind: 'single_choice',
    options: [
      ['A', 'domu'],
      ['B', 'pobiegliśmy'],
      ['C', 'do'],
      ['D', 'bardzo'],
    ],
    correctAnswer: 'D',
    steps: [
      'Przysłówek może określać inny przysłówek.',
      'Wyraz „bardzo” określa, jak szybko pobiegliśmy.',
    ],
    finalAnswer: 'D — „bardzo” to przysłówek.',
    hints: [
      'Przysłówek nie odmienia się przez przypadki.',
      'Który wyraz odpowiada na pytanie „jak szybko?”',
      'Odrzuć wyrazy odmieniające się lub przyimki.',
    ],
    difficulty: 1,
  },
  {
    tag: 'fleksja',
    prompt: 'Przez ile przypadków odmieniamy polskie rzeczowniki?',
    kind: 'single_choice',
    options: [
      ['A', 'Przez sześć.'],
      ['B', 'Przez siedem.'],
      ['C', 'Przez cztery.'],
      ['D', 'Przez trzy.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Przypadki: mianownik, dopełniacz, celownik, biernik, narzędnik, miejscownik, wołacz.',
      'Raz daje to siedem przypadków.',
    ],
    finalAnswer: 'B — przez siedem przypadków.',
    hints: [
      'Wypisz pytania przypadków: kto? co? kogo? czego?…',
      'Policz formy rzeczownika „dom”.',
      'Nie pomijaj wołacza.',
    ],
    difficulty: 1,
  },
  {
    tag: 'imieslowy',
    prompt: 'Wybierz poprawne określenie imiesłowu wraz z uzasadnieniem.',
    kind: 'choice_with_reason',
    options: [
      ['A', '„czytający” — imiesłów przymiotnikowy czynny.'],
      ['B', '„czytany” — imiesłów przymiotnikowy czynny.'],
    ],
    reasons: [
      ['1', 'bo wskazuje na wykonawcę czynności i powstaje od czasownika niedokonanego za pomocą przyrostka -ący.'],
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
      'Formant to zawsze końcówka gramatyczna wyrazu.',
      'Wyrazy pokrewne mają wspólny rdzeń i powiązane znaczenie.',
      'Wyraz pochodny powstaje od podstawy słowotwórczej za pomocą formantu.',
      'Rodzina wyrazów to wszystkie wyrazy utworzone od jednego rdzenia.',
    ],
    correctAnswer: 'FPPP',
    steps: [
      'Podstawa + formant = wyraz pochodny (las → lasek); rodzina: las, lasek, leśnik, leśny.',
      'Formant to cząstka słowotwórcza (np. sufiks), a nie końcówka fleksyjna.',
    ],
    finalAnswer: 'Sekwencja: F, P, P, P.',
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
      ['A', 'podwójny, trojaki'],
      ['B', 'pierwszy, drugi'],
      ['C', 'pięć, dwanaście'],
      ['D', 'oboje, dwoje'],
    ],
    correctAnswer: 'C',
    steps: [
      'Liczebniki główne odpowiadają na pytanie „ile?” (pięć, dwanaście).',
      'Pierwszy/drugi — porządkowe; podwójny/trojaki — mnożne; oboje/dwoje — zbiorowe.',
    ],
    finalAnswer: 'C — „pięć” i „dwanaście” to liczebniki główne.',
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
      ['A', 'podmiot domyślny — my'],
      ['B', 'ogrodzie'],
      ['C', 'śpiewały'],
      ['D', 'wróble'],
    ],
    correctAnswer: 'D',
    steps: [
      'Podmiot odpowiada na pytanie „kto? co?” wykonywał czynność orzeczenia.',
      'Śpiewały wróble — podmiotem jest „wróble”, a „w ogrodzie” to okoliczność miejsca.',
    ],
    finalAnswer: 'D — podmiotem są „wróble”.',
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
    kind: 'choice_with_reason',
    options: [
      ['A', 'Marek który lubi sport trenuje codziennie.'],
      ['B', 'Marek, który lubi sport, trenuje codziennie.'],
    ],
    reasons: [
      ['1', 'bo przed każdym czasownikiem w zdaniu trzeba postawić przecinek.'],
      ['2', 'bo zdanie podrzędne przydawkowe wydziela się przecinkami z obu stron.'],
    ],
    correctAnswer: 'B2',
    steps: [
      'Zdanie podrzędne „który lubi sport” to wtrącenie wymagające przecinków z obu stron.',
      'Pominięcie przecinka zlewa zdania i psuje czytelność.',
    ],
    finalAnswer: 'B2 — zdanie przydawkowe wydzielamy przecinkami z obu stron.',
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
      ['A', 'Tomek powiedział, że wracam jutro.'],
      ['B', 'Tomek powiedział: wracam jutro, że tak.'],
      ['C', 'Tomek powiedział, że wraca następnego dnia.'],
      ['D', 'Tomek powiedział wracam jutro bez cudzysłowu.'],
    ],
    correctAnswer: 'C',
    steps: [
      'W mowie zależnej zmieniamy osobę (wracam → wraca) i czas (jutro → następnego dnia).',
      'Zdanie zależne łączymy spójnikiem „że” i przecinkiem przed nim.',
    ],
    finalAnswer: 'C — mowa zależna zmienia osobę i określenie czasu.',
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
      ['A', 'Wierszyka na początku tekstu.'],
      ['B', 'Informacji, kiedy i gdzie odbędzie się wydarzenie.'],
      ['C', 'Zdjęcia osoby zapraszanej.'],
      ['D', 'Listy prezentów dla gości.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Zaproszenie odpowiada na pytania: kto? kogo? na co? kiedy? gdzie?',
      'Elementy ozdobne są opcjonalne, a lista prezentów nie należy do tej formy.',
    ],
    finalAnswer: 'B — data i miejsce wydarzenia są obowiązkowe.',
    hints: [
      'Zaproszenie odpowiada na pięć pytań szczegółowych.',
      'Elementy dekoracyjne są opcjonalne.',
      'Zastanów się, bez czego gość nie trafi na wydarzenie.',
    ],
    difficulty: 1,
  },
  {
    tag: 'ogloszenie',
    prompt: 'Które ogłoszenie podaje rodzaj roweru i sposób kontaktu ze sprzedawcą? Wybierz też uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'Sprzedam rower górski w dobrym stanie. Kontakt przez dziennik elektroniczny z Olą z klasy 8a.'],
      ['B', 'Sprzedam rower. Super okazja, odezwij się!'],
    ],
    reasons: [
      ['1', 'bo samo wyrażenie „super okazja” wystarcza do ustalenia szczegółów zakupu.'],
      ['2', 'bo podaje rodzaj roweru i wskazuje, do kogo i jak napisać.'],
    ],
    correctAnswer: 'A2',
    steps: [
      'Ogłoszenie ma informować, jaki rower jest na sprzedaż i jak skontaktować się ze sprzedawcą.',
      'Wiadomość do Oli przez dziennik umożliwia kontakt. Sama zachęta „odezwij się” nie wystarcza.',
    ],
    finalAnswer: 'A2 — ogłoszenie musi zawierać przedmiot i sposób kontaktu.',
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
      ['A', 'Teza i argument to określenia tej samej części rozprawki.'],
      ['B', 'Teza to przykład z lektury, a argumenty to przypisy.'],
      ['C', 'Teza pojawia się tylko w zakończeniu, argumenty we wstępie.'],
      ['D', 'Teza to główna myśl rozprawki, a argumenty ją uzasadniają.'],
    ],
    correctAnswer: 'D',
    steps: [
      'We wstępie formułujemy tezę — stanowisko, które dowodzimy.',
      'W rozwinięciu każdy akapit wnosi argument poparty przykładem; zakończenie podsumowuje.',
    ],
    finalAnswer: 'D — teza to stanowisko, argumenty je dowodzą.',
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
      'Narrator pierwszoosobowy opowiada zdarzenia z perspektywy „ja”.',
      'Dialogi są niedozwolone w opowiadaniu twórczym na E8.',
      'Opowiadanie twórcze można osadzić w fikcyjnym świecie.',
      'Opowiadanie ma wyraźny początek, rozwinięcie i zakończenie.',
    ],
    correctAnswer: 'PFPP',
    steps: [
      'Opowiadanie ma układ wstęp–rozwinięcie–zakończenie; narracja pierwszoosobowa używa form „ja”.',
      'Dialogi są dozwolone i uatrakcyjniają narrację; fikcja też, o ile zachowuje logikę zdarzeń.',
    ],
    finalAnswer: 'Sekwencja: P, F, P, P.',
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
  {
    tag: 'czytanie_zaproszenie',
    prompt: 'Przeczytaj zaproszenie i wybierz poprawne stwierdzenie.',
    kind: 'single_choice',
    passage: {
      id: 'passage:pol_ch07:06',
      title: 'Zaproszenie',
      text: 'ZAPROSZENIE\n\nKlasa 8a zaprasza nauczycieli i uczniów naszej szkoły na wieczór poezji, który odbędzie się 21 listopada o godzinie 17:00 w auli szkolnej. Będziemy słuchać wierszy Wisławy Szymborskiej w wykonaniu uczniów. Wstęp wolny.\n\nSamorząd Klasowy 8a',
      source: 'tekst ćwiczeniowy',
    },
    options: [
      ['A', 'Wieczór poezji odbędzie się w bibliotece miejskiej.'],
      ['B', 'Na wieczorze uczniowie będą recytować wiersze Szymborskiej.'],
      ['C', 'Wstęp na wieczór jest płatny.'],
      ['D', 'Zaproszenie skierowane jest wyłącznie do nauczycieli.'],
    ],
    correctAnswer: 'B',
    steps: [
      'W zaproszeniu zapisano: „Będziemy słuchać wierszy Wisławy Szymborskiej w wykonaniu uczniów”.',
      'Miejsce to aula szkolna, wstęp jest wolny, a zaproszenie dotyczy nauczycieli i uczniów.',
    ],
    finalAnswer: 'B — uczniowie recytują wiersze Szymborskiej na szkolnym wieczorze poezji.',
    hints: [
      'Sprawdź w tekście miejsce, cenę i adresatów zaproszenia.',
      'Porównaj każdą odpowiedź z dokładnym brzmieniem zdania.',
      'Odpowiedź poprawna powtarza informację z tekstu innymi słowami.',
    ],
    difficulty: 1,
  },
  {
    tag: 'zaproszenie_pisanie',
    prompt:
      'Napisz zaproszenie (30–80 słów) na szkolny wieczór filmowy. Podaj: kto zaprasza, jaki film będzie pokazany, datę, godzinę i miejsce. Zadbaj o zwrot powitalny i podpis.',
    kind: 'open',
    correctAnswer: 'Zaproszenie ze wszystkimi elementami: kto, co, kiedy, gdzie.',
    steps: [
      'Zacznij od nagłówka „Zaproszenie” i zwrotu powitalnego.',
      'Podaj wszystkie informacje: kto, co, kiedy, gdzie.',
      'Zakończ podpisem zapraszających.',
    ],
    finalAnswer: 'Praca pisemna oceniana według rubryki — pełna ocena merytoryczna wymaga nauczyciela.',
    hints: [
      'Wypisz najpierw wszystkie wymagane elementy i sprawdź je po napisaniu.',
      'Nie zapomnij o dacie, godzinie i miejscu — to najczęstsze braki.',
      'Podpis zawsze zamyka zaproszenie.',
    ],
    writingRubric: {
      criteria: [
        'wszystkie elementy treści: kto, co, kiedy, gdzie',
        'zwrot powitalny i podpis',
        'poprawność językowa i interpunkcja',
      ],
      maxPoints: 2,
      minWords: 30,
      maxWords: 80,
    },
  },
];

const ENG_CH01: LocalTaskSeed[] = [
  {
    tag: 'present_simple',
    prompt: 'Complete the sentence: „She ___ to school every day.”',
    kind: 'single_choice',
    options: [
      ['A', 'go'],
      ['B', 'goes'],
      ['C', 'going'],
      ['D', 'gone'],
    ],
    correctAnswer: 'B',
    steps: [
      '„Every day” sygnalizuje Present Simple (czynności powtarzające się).',
      'W 3. osobie l.poj. dodajemy -s/-es: go → goes.',
    ],
    finalAnswer: 'B — „goes” (Present Simple, 3. os. l.poj.).',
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
      ['A', 'are going'],
      ['B', 'go'],
      ['C', 'have gone'],
      ['D', 'went'],
    ],
    correctAnswer: 'D',
    steps: [
      '„Yesterday” to przeszłość zamknięta — potrzebny Past Simple.',
      'Go jest nieregularne: go — went — gone; Present Perfect nie łączy się z „yesterday”.',
    ],
    finalAnswer: 'D — „went” (Past Simple).',
    hints: [
      'Przypomnij sobie drugą formę czasownika go.',
      'Zwróć uwagę na określenie „yesterday”.',
      'Present Perfect nie łączy się z przeszłością zamkniętą.',
    ],
    difficulty: 1,
  },
  {
    tag: 'past_continuous',
    prompt: 'Wybierz zdanie, w którym telefon zadzwonił w trakcie odrabiania lekcji. Uzasadnij wybór.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'I did my homework when the phone was ringing.'],
      ['B', 'I was doing my homework when the phone rang.'],
    ],
    reasons: [
      ['1', 'bo Past Continuous opisuje trwającą czynność, a Past Simple wskazuje zdarzenie, które ją przerwało.'],
      ['2', 'bo Past Simple zawsze opisuje tło, a Past Continuous jednorazowe zdarzenie.'],
    ],
    correctAnswer: 'B1',
    steps: [
      'Praca domowa trwa w tle (was doing), a dzwonek telefonu ją przerywa (rang).',
      'Wzór „tło w Past Continuous + przerwanie w Past Simple” to klasyka zadań E8.',
    ],
    finalAnswer: 'B1 — tło w Past Continuous, przerwanie w Past Simple.',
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
      ['A', 'am losing'],
      ['B', 'lose'],
      ['C', 'have lost'],
      ['D', 'will lose'],
    ],
    correctAnswer: 'C',
    steps: [
      'Skutek czynności widoczny teraz (nie mogę otworzyć drzwi).',
      'Present Perfect (have + III forma) łączy przeszłą czynność z obecnym skutkiem.',
    ],
    finalAnswer: 'C — „have lost” (Present Perfect).',
    hints: [
      'Zwróć uwagę na skutek czynności widoczny teraz.',
      'Present Perfect = have/has + III forma czasownika.',
      'Sprawdź, która odpowiedź tłumaczy obecną sytuację.',
    ],
    difficulty: 2,
  },
  {
    tag: 'sluchanie_ogloszenie',
    prompt: 'Przesłuchaj nagranie i wybierz poprawne dokończenie zdania: „Uczniowie mają się spotkać ___”.',
    kind: 'single_choice',
    audioUrl: '/assets/audio/english/eng-listen-01.mp3',
    audioTranscript:
      "Good morning, everyone. Just a quick reminder about Friday's school trip to the Science Museum. We're meeting outside the main gate at half past eight, so please don't be late. Remember to bring a packed lunch and comfortable shoes, because we'll be walking quite a lot. The bus leaves at nine o'clock sharp, and we should be back at school by half past three. If you have any questions, come and see me in room twelve before the end of the day. Thank you.",
    options: [
      ['A', 'przed główną bramą o 8:30'],
      ['B', 'w sali 12 o 9:00'],
      ['C', 'na przystanku autobusowym o 8:00'],
      ['D', 'przed główną bramą o 9:00'],
    ],
    correctAnswer: 'A',
    steps: [
      'W nagraniu pada: „We\'re meeting outside the main gate at half past eight”.',
      '„Half past eight” to 8:30 — „nine o\'clock” dotyczy odjazdu autobusu, nie zbiórki.',
      'Sala 12 pojawia się tylko jako miejsce, gdzie można zadawać pytania.',
    ],
    finalAnswer: 'A — przed główną bramą o 8:30 („meeting outside the main gate at half past eight”).',
    hints: [
      'Wsłuchaj się w godziny: która dotyczy zbiórki, a która odjazdu autobusu?',
      '„Outside the main gate” znaczy „przed główną bramą”.',
      '„Half past eight” to 8:30, nie 9:00.',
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
      ['A', 'like'],
      ['B', 'than'],
      ['C', 'as'],
      ['D', 'so'],
    ],
    correctAnswer: 'C',
    steps: [
      'Porównanie równości ma stały wzór: as + przymiotnik + as.',
      '„Than” łączymy ze stopniem wyższym, nie z konstrukcją as…as.',
    ],
    finalAnswer: 'C — wzór as…as (as tall as).',
    hints: [
      'Przypomnij sobie wzór porównania równości.',
      'Konstrukcja as…as ma dwa słówka as.',
      'Odrzuć spójniki porównania nierówności.',
    ],
    difficulty: 1,
  },
  {
    tag: 'modalne',
    prompt: 'Które zdanie wyraża zakaz korzystania z telefonu podczas jazdy? Wybierz też uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'You shouldn’t use your phone while driving.'],
      ['B', 'You mustn’t use your phone while driving.'],
    ],
    reasons: [
      ['1', 'bo „shouldn’t” oznacza bezwzględny zakaz.'],
      ['2', 'bo „mustn’t” oznacza, że czegoś nie wolno robić.'],
    ],
    correctAnswer: 'B2',
    steps: [
      'W poleceniu szukamy zakazu, który wyrażamy za pomocą „mustn’t”.',
      'Should wyraża radę; mustn’t = nie wolno, needn’t = nie musisz.',
    ],
    finalAnswer: 'B2 — zakaz wyrażamy „mustn’t”.',
    hints: [
      'Rozróżnij zakaz (mustn’t) od rady (shouldn’t).',
      'Sprawdź, która forma oznacza „nie wolno”.',
      'Przyporządkuj uzasadnienie do właściwego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'modalne_zasady',
    prompt: 'Zdecyduj, czy zdania o czasownikach modalnych są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      '„Should” używamy, gdy dajemy komuś radę.',
      'Po czasowniku „must” nie stawiamy partykuły „to”.',
      '„Have to” wyraża obowiązek wynikający z przepisów lub okoliczności.',
      '„Needn’t” oznacza zakaz wykonywania czynności.',
    ],
    correctAnswer: 'PPPF',
    steps: [
      'Modalne łączymy z bezokolicznikiem bez „to”: must go, can swim; have to to obowiązek zewnętrzny.',
      'Needn’t znaczy „nie musisz” (zakaz to mustn’t), a should służy do rad.',
    ],
    finalAnswer: 'Sekwencja: P, P, P, F.',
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
      ['A', 'very'],
      ['B', 'too'],
      ['C', 'so'],
      ['D', 'enough'],
    ],
    correctAnswer: 'D',
    steps: [
      'Konstrukcja „adjective + enough” znaczy „wystarczająco”: old enough.',
      '„Too” stoi przed przymiotnikiem (too old) i znaczy „zbyt”.',
    ],
    finalAnswer: 'D — „old enough” (wystarczająco stary).',
    hints: [
      'Enough stoi po przymiotniku, too — przed nim.',
      'Przetłumacz: „nie jest …, żeby prowadzić”.',
      'Sprawdź szyk: przymiotnik + enough.',
    ],
    difficulty: 2,
  },
  {
    tag: 'sluchanie_voicemail',
    prompt: 'Przesłuchaj wiadomość głosową i zdecyduj, czy zdania są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    audioUrl: '/assets/audio/english/eng-listen-02.mp3',
    audioTranscript:
      "Hi Tom, it's Sarah. I'm just calling about Saturday. A few of us are going to the new skate park in the afternoon, and we'd love you to come along. We're meeting at two o'clock near the bus station. I know you said you might have to help your dad in the morning, so if you're running late, just text me, no problem. Oh, and don't forget your helmet — you can't get in without one. Hope you can make it. See you on Saturday!",
    statements: [
      'Sarah dzwoni w sprawie planów na niedzielę.',
      'Grupa spotyka się o 14:00 w pobliżu przystanku autobusowego.',
      'Tom nie wejdzie na skatepark bez kasku.',
      'Sarah prosi Toma, żeby do niej oddzwonił.',
    ],
    correctAnswer: 'FPPF',
    steps: [
      'Sarah mówi: „I\'m just calling about Saturday” — chodzi o sobotę, nie niedzielę.',
      '„We\'re meeting at two o\'clock near the bus station” — 14:00 przy przystanku.',
      '„You can\'t get in without one” (bez kasku) — wejście wymaga kasku.',
      'Sarah prosi o SMS-a („just text me”), nie o oddzwonienie.',
    ],
    finalAnswer: 'FPPF — sobota, 14:00 przy przystanku, kask wymagany, prośba o SMS-a.',
    hints: [
      'Uwaga na dni tygodnia: which day does Sarah mention?',
      '„You can\'t get in without one” — „one” odnosi się do kasku.',
      'Text me znaczy „napisz SMS-a”, nie „oddzwonij”.',
    ],
    difficulty: 2,
  },
];

const ENG_CH03: LocalTaskSeed[] = [
  {
    tag: 'kolokacje_make_do',
    prompt: 'Które wyrażenie oznacza „popełnić błąd”?',
    kind: 'single_choice',
    options: [
      ['A', 'do a mistake'],
      ['B', 'make a mistake'],
      ['C', 'do a photo'],
      ['D', 'make the bus'],
    ],
    correctAnswer: 'B',
    steps: [
      'Z „mistake” łączymy make: make a mistake.',
      'Zdjęcie robimy: take a photo; autobus łapiemy: catch the bus.',
    ],
    finalAnswer: 'B — „make a mistake”.',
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
    kind: 'choice_with_reason',
    options: [
      ['A', 'Can you lend me your pen?'],
      ['B', 'Can you borrow me your pen?'],
    ],
    reasons: [
      ['1', 'bo „lend” znaczy pożyczać komuś i łączy się z dopełnieniem osoby.'],
      ['2', 'bo „borrow” oznacza udzielanie komuś pożyczki.'],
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
      '„Take a photo” to poprawna kolokacja.',
      '„Make the shopping” jest poprawnym połączeniem wyrazów.',
      '„Get up” znaczy wstawać z łóżka.',
      '„Give up” znaczy poddać się, zrezygnować.',
    ],
    correctAnswer: 'PFPP',
    steps: [
      'Give up = poddać się; zdjęcia robimy: take a photo; get up = wstawać rano.',
      'Zakupy „robimy” ogólnie: do the shopping, nie make the shopping.',
    ],
    finalAnswer: 'Sekwencja: P, F, P, P.',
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
      ['A', 'In the bathroom.'],
      ['B', 'In the garden.'],
      ['C', 'In the bedroom.'],
      ['D', 'In the garage.'],
    ],
    correctAnswer: 'C',
    steps: [
      'Wardrobe to szafa na ubrania — stoi zwykle w sypialni.',
      'Garden to ogród, bathroom łazienka, garage garaż.',
    ],
    finalAnswer: 'C — wardrobe to szafa, więc sypialnia.',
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
      ['A', 'in'],
      ['B', 'at'],
      ['C', 'on'],
      ['D', 'for'],
    ],
    correctAnswer: 'B',
    steps: [
      'Stała kolokacja: be good at something.',
      'Kolokacje z przyimkami ucz się w parach: good at, afraid of, depend on.',
    ],
    finalAnswer: 'B — „good at maths”.',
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
      ['A', 'I have seen big dogs many times.'],
      ['B', 'I saw a bigger dog yesterday.'],
      ['C', 'This dog is smaller than others.'],
      ['D', 'It’s the biggest dog I have ever seen.'],
    ],
    correctAnswer: 'D',
    steps: [
      'Negacja „never seen such a big” odpowiada superlatywowi „the biggest … ever seen”.',
      'Pozostałe odpowiedzi zmieniają sens zdania wyjściowego.',
    ],
    finalAnswer: 'D — najbliższa parafraza zdania wyjściowego.',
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
    kind: 'choice_with_reason',
    options: [
      ['A', 'Where you did go last weekend?'],
      ['B', 'Where did you go last weekend?'],
    ],
    reasons: [
      ['1', 'bo w pytaniu o miejsce operator „did” poprzedza podmiot, a czasownik ma formę podstawową.'],
      ['2', 'bo w pytaniu o miejsce operator „did” musi stać po podmiocie.'],
    ],
    correctAnswer: 'B1',
    steps: [
      'Pytanie w Past Simple: Wh-word + did + podmiot + bezokolicznik.',
      'Operator did niesie informację o przeszłości, więc czasownik nie dostaje końcówki.',
    ],
    finalAnswer: 'B1 — pytanie: Where did you go?',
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
      'Po „let” stawiamy „to” przed czasownikiem.',
      'Po „would like” używamy „to + bezokolicznik”.',
      'Po czasownikach modalnych (can, must) czasownik stoi bez „to”.',
      'Po „want” używamy konstrukcji „to + bezokolicznik”.',
    ],
    correctAnswer: 'FPPP',
    steps: [
      'Modalne łączymy bez „to”: can swim, must go; want i would like wymagają to.',
      'Let łączymy bezpośrednio: let me go (bez to).',
    ],
    finalAnswer: 'Sekwencja: F, P, P, P.',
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
      ['A', 'He woke up early and walked to school.'],
      ['B', 'He caught the bus at the stop.'],
      ['C', 'He got to school by taxi.'],
      ['D', 'He missed the bus.'],
    ],
    correctAnswer: 'D',
    steps: [
      '„The bus had already left” znaczy, że autobus odjechał przed przyjściem Toma.',
      'Miss the bus to spóźnić się na autobus; w tekście nie ma taxi ani wczesnego wstawania.',
    ],
    finalAnswer: 'D — Tom missed the bus.',
    hints: [
      'Przetłumacz kluczowe zdanie: the bus had already left.',
      'Odpowiadaj tylko na podstawie tekstu.',
      'Odrzuć opcje z informacjami spoza tekstu.',
    ],
    difficulty: 1,
  },
  {
    tag: 'prawda_falsz_tekst',
    prompt: 'Read: „Tom woke up late. He ran to the bus stop, but the bus had already left.” Decide if the sentences are true (P) or false (F).',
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
      ['A', 'She never watches nature documentaries.'],
      ['B', 'Every weekend she helps in an animal shelter.'],
      ['C', 'My brother prefers playing football.'],
      ['D', 'Animals can sometimes be dangerous.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Zdanie w luce musi łączyć miłość do zwierząt z marzeniem o pracy weterynarza.',
      'Pomoc w schronisku pokazuje praktyczne zainteresowanie; pozostałe opcje zrywają logikę.',
    ],
    finalAnswer: 'B — tylko ona spina obie części tekstu.',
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
    kind: 'choice_with_reason',
    options: [
      ['A', 'Mówiący uprzejmie odmawia przyjścia na przyjęcie.'],
      ['B', 'Mówiący boi się przyjść na przyjęcie.'],
    ],
    reasons: [
      ['1', 'bo „I’m afraid” zawsze wyraża lęk przed konkretnym zagrożeniem.'],
      ['2', 'bo „I’m afraid” + „can’t” to łagodny sposób odmowy w języku angielskim.'],
    ],
    correctAnswer: 'A2',
    steps: [
      'I’m afraid to stały zwrot łagodzący odmowę lub złą wiadomość.',
      'Can’t come = nie mogę przyjść; dosłowne tłumaczenie „afraid” to pułapka.',
    ],
    finalAnswer: 'A2 — to uprzejma odmowa, nie strach.',
    hints: [
      'Sprawdź, czy „afraid” oznacza tu strach, czy zapowiedź odmowy.',
      'Zwróć uwagę na can’t — klucz do sensu.',
      'Przyporządkuj uzasadnienie do właściwej interpretacji.',
    ],
    difficulty: 3,
  },
  {
    tag: 'odnosniki',
    prompt: 'Read: „After finishing the book, Sam gave it to Ben.” Who finished reading the book?',
    kind: 'single_choice',
    options: [
      ['A', 'It is not said in the text.'],
      ['B', 'Ben'],
      ['C', 'Sam'],
      ['D', 'Both boys'],
    ],
    correctAnswer: 'C',
    steps: [
      'Wyrażenie „After finishing the book” odnosi się do podmiotu zdania głównego.',
      'Podmiotem jest Sam. Ben otrzymuje od niego książkę.',
    ],
    finalAnswer: 'C — Sam skończył czytać i dlatego oddaje książkę.',
    hints: [
      'Znajdź podmiot czasownika „gave”.',
      'Kto najpierw przeczytał książkę, a potem ją przekazał?',
      'Odróżnij wykonawcę czynności od odbiorcy książki.',
    ],
    difficulty: 3,
  },
  {
    tag: 'reading_city_text',
    prompt: 'Read the text and choose the correct answer: What changed for the writer after joining the photography club?',
    kind: 'single_choice',
    passage: {
      id: 'passage:eng_ch05:06',
      title: 'A new look at the city',
      text: 'When we moved to the city, I was sure I would hate it. In my old town I knew every street, and my best friend lived next door. The first weeks were hard: the school was huge, and nobody waited for me after class. Then I joined the photography club. Taking pictures of the city taught me to look at it differently — the noise became rhythm, and strangers became stories. Last month I visited my old town and realised something strange: it felt smaller than my memories, and I was happy to come back to the city.',
      source: 'practice text',
    },
    options: [
      ['A', 'It helped him keep in touch with his old friend.'],
      ['B', 'It made him notice the city in a new way.'],
      ['C', 'It let him move back to his old town.'],
      ['D', 'It made his school feel smaller.'],
    ],
    correctAnswer: 'B',
    steps: [
      'The key sentence is: „Taking pictures of the city taught me to look at it differently”.',
      'The ending shows he is now happy to return to the city — the change is in his perception.',
    ],
    finalAnswer: 'B — photography changed how the writer sees the city.',
    hints: [
      'Find the sentence that describes what photography taught the writer.',
      'The correct answer paraphrases the text — it rarely repeats it word for word.',
      'Reject options with facts the text does not mention.',
    ],
    difficulty: 2,
  },
  {
    tag: 'email_school_trip',
    prompt:
      'Write an email (50–120 words) to your English friend Tom about a school trip you went on. Include: where you went, what you liked most, and an invitation to visit the place with you next time.',
    kind: 'open',
    correctAnswer: 'Email with greeting, three bullet points and closing.',
    steps: [
      'Start with a greeting (Hi Tom,) and one sentence introducing the trip.',
      'Cover all three bullet points in separate short paragraphs.',
      'Finish with a closing phrase (Best wishes,) and your name.',
    ],
    finalAnswer: 'Written work assessed with the writing rubric — full content assessment needs a teacher.',
    hints: [
      'Check off each bullet point as you write it — all three are required.',
      'Use past tenses to describe the trip.',
      'An email needs both a greeting and a closing phrase.',
    ],
    writingRubric: {
      criteria: [
        'all three bullet points covered',
        'email structure: greeting and closing',
        'correct tenses and vocabulary',
      ],
      maxPoints: 2,
      minWords: 50,
      maxWords: 120,
    },
  },
  {
    tag: 'sluchanie_zdrowie',
    prompt: 'Przesłuchaj poradę radiową i wybierz zdanie zgodne z treścią nagrania.',
    kind: 'single_choice',
    audioUrl: '/assets/audio/english/eng-listen-03.mp3',
    audioTranscript:
      "And now, a few quick tips for staying healthy. First, try to get at least eight hours of sleep. Your brain works much better after a good night's rest, especially before a test. Second, drink water instead of fizzy drinks. It keeps you focused during lessons and it's free. And finally, move your body every day. Even a twenty-minute walk after school really counts. Small changes can make a big difference. Stay healthy, and see you tomorrow!",
    options: [
      ['A', 'Autor radzi przesypiać co najmniej osiem godzin, bo mózg lepiej pracuje po nocy.'],
      ['B', 'Napoje gazowane są polecane jako najlepsze źródło nawodnienia.'],
      ['C', 'Liczy się tylko trening na siłowni, nie zwykły spacer.'],
      ['D', 'Zalecany spacer po szkole powinien trwać godzinę.'],
    ],
    correctAnswer: 'A',
    steps: [
      'W nagraniu pada: „try to get at least eight hours of sleep”.',
      'Zdrowy sen uzasadniony jest zdaniem: „Your brain works much better after a good night\'s rest”.',
      'Woda jest zalecana ZAMIAST napojów gazowanych, a wystarczy 20-minutowy spacer — nie siłownia ani godzina.',
    ],
    finalAnswer: 'A — co najmniej osiem godzin snu, bo po odpoczynku mózg pracuje lepiej.',
    hints: [
      'Szukaj liczby godzin snu wymienionej w nagraniu.',
      '„Fizzy drinks” to napoje gazowane — czy autor je poleca?',
      '„Even a twenty-minute walk really counts” — ile trwa polecany spacer?',
    ],
    difficulty: 2,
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
    kind: 'choice_with_reason',
    options: [
      ['A', 'Do you open the window?'],
      ['B', 'Shall I open the window?'],
    ],
    reasons: [
      ['1', 'bo każde pytanie w Present Simple jest propozycją pomocy.'],
      ['2', 'bo „Shall I …?” proponuje własną pomoc lub czynność na rzecz rozmówcy.'],
    ],
    correctAnswer: 'B2',
    steps: [
      'Shall I / Shall we to standardowa konstrukcja oferty.',
      'Pytanie w Present Simple sprawdza zwyczaj; oferty budujemy też z Would you like me to…?',
    ],
    finalAnswer: 'B2 — „Shall I open the window?” to oferta.',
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
      ['A', 'No way!'],
      ['B', 'I’d love to, but I’m busy on Saturday.'],
      ['C', 'I don’t want.'],
      ['D', 'Never.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Uprzejma odmowa łączy żal (I’d love to) z powodem (but I’m busy).',
      'Krótkie odmowy (No way!, Never.) brzmią niegrzecznie.',
    ],
    finalAnswer: 'B — żal plus powód to uprzejma odmowa.',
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
      '„That would be great” to przyjęcie propozycji.',
      '„How about going to the cinema?” to propozycja spędzenia czasu.',
      '„Would you like some tea?” to oferta napoju.',
      '„I’m sorry, I can’t” to zgoda na propozycję.',
    ],
    correctAnswer: 'PPPF',
    steps: [
      'How about…? + -ing to propozycja; Would you like…? to oferta gościnności.',
      'I’m sorry, I can’t to odmowa; That would be great to akceptacja propozycji.',
    ],
    finalAnswer: 'Sekwencja: P, P, P, F.',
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
      ['A', 'I broke it too.'],
      ['B', 'You are stupid.'],
      ['C', 'Never mind, it was old.'],
      ['D', 'Yes, I am.'],
    ],
    correctAnswer: 'C',
    steps: [
      'Reakcją na przeprosiny jest wybaczenie: Never mind, No problem, It’s OK.',
      'Reakcja musi pasować do intencji rozmówcy (przeprosiny).',
    ],
    finalAnswer: 'C — „Never mind, it was old.”',
    hints: [
      'Przypomnij sobie zwroty wybaczenia: Never mind, No problem.',
      'Reakcja musi pasować do intencji (przeprosiny).',
      'Odrzuć odpowiedzi niegrzeczne lub bez sensu.',
    ],
    difficulty: 1,
  },
  {
    tag: 'reading_lost_jacket',
    prompt: 'Read the message and choose the correct answer: Why does Sam think the jacket might belong to Mia?',
    kind: 'single_choice',
    passage: {
      id: 'passage:eng_ch06:06',
      title: 'A note in class',
      text: 'Hi Mia,\n\nI found a jacket in the library yesterday. It is dark blue with a small badge. I think it might be yours because you wore something similar on Monday. I have put it in the lost property box in the office. If it is not yours, please tell Emma from class 7B — she lost hers at the swimming pool.\n\nSam',
      source: 'practice text',
    },
    options: [
      ['A', 'Mia told him she had lost a jacket.'],
      ['B', 'The jacket was found at the swimming pool.'],
      ['C', 'She wore a similar jacket on Monday.'],
      ['D', 'Emma recognised the badge on it.'],
    ],
    correctAnswer: 'C',
    steps: [
      'The key sentence is: „you wore something similar on Monday”.',
      'The swimming pool detail refers to Emma, not to Mia.',
    ],
    finalAnswer: 'C — because Mia wore something similar on Monday.',
    hints: [
      'Find the word „because” in the message — it introduces the reason.',
      'Check who lost a jacket at the swimming pool.',
      'The correct answer paraphrases one sentence of the note.',
    ],
    difficulty: 2,
  },
  {
    tag: 'email_birthday_invite',
    prompt:
      'Write an email (50–120 words) to your English friend Lucy inviting her to your birthday party. Include: the date, time and place of the party, what she should bring, and how to get to your house.',
    kind: 'open',
    correctAnswer: 'Email with greeting, three bullet points and closing.',
    steps: [
      'Start with a greeting (Hi Lucy,) and the invitation itself.',
      'Cover all three bullet points: date/time/place, what to bring, how to get there.',
      'Finish with a closing phrase (See you soon,) and your name.',
    ],
    finalAnswer: 'Written work assessed with the writing rubric — full content assessment needs a teacher.',
    hints: [
      'All three bullet points are required — tick them off as you write.',
      'Use future forms (will, going to) to write about plans.',
      'Give clear directions so your friend can actually find the place.',
    ],
    writingRubric: {
      criteria: [
        'all three bullet points covered',
        'email structure: greeting and closing',
        'clear directions and future forms',
      ],
      maxPoints: 2,
      minWords: 50,
      maxWords: 120,
    },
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
