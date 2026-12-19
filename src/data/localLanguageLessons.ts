import type {
  LessonDefinition,
  SubjectId,
  TaskDefinition,
  TaskDialogueLine,
  TaskGlossaryEntry,
  TaskPassage,
  TaskSpecializedMode,
  WritingRubric,
} from '../types/domain';
import { mapRemoteTaskToTaskDefinition } from '../types/contentPacks';
import type { RemoteTaskRecord, StaticHint } from '../types/contentPacks';
import { CHAPTER_BENTO_GUIDES } from './bentoChapterGuides';

/**
 * Lokalny zapas treści PL/EN (fallback HTTP 402 / brak paczek w chmurze i cache).
 * Dla każdego z 13 działów (pol_ch01..07, eng_ch01..06) dostarcza 5 zróżnicowanych
 * zadań w formacie CKE: wybór ABCD, zestaw P/F, wybór z uzasadnieniem, dwie luki
 * (`dual_choice`) oraz krótkie prace pisemne z rubryką.
 * Wszystkie zadania mają stabilne ID, `origin: 'jasne_original'`, statyczne wskazówki
 * i wyjaśnienie krok po kroku, dzięki temu Mini-Egzamin i Baza Zadań działają od razu.
 */

type LocalTaskKind =
  | 'single_choice'
  | 'true_false_multi'
  | 'dual_choice'
  | 'choice_with_reason'
  | 'open';

interface LocalTaskSeed {
  tag: string;
  prompt: string;
  kind: LocalTaskKind;
  /** Opcje ABCD albo opcje pierwszej luki (`dual_choice`). */
  options?: Array<[string, string]>;
  statements?: string[];
  /** Uzasadnienia (`choice_with_reason`) albo opcje drugiej luki (`dual_choice`). */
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
  /** Tryb specjalistyczny renderowania w TaskRunnerze (wave 23b). */
  specializedMode?: TaskSpecializedMode;
  /** Rozmowa w dymkach czatu (tryb `dialogue_reply`). */
  dialogueContext?: TaskDialogueLine[];
  /** Słówka z kontekstu Tap-to-Translate. */
  glossary?: TaskGlossaryEntry[];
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
    maxPoints: seed.kind === 'single_choice' || seed.kind === 'dual_choice' ? 1 : 2,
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
    const specializedFields = {
      specializedMode: seed.specializedMode,
      dialogueContext: seed.dialogueContext,
      glossary: seed.glossary,
    };
    if (seed.kind !== 'open') {
      return { ...task, passage: seed.passage, ...audioFields, ...specializedFields };
    }
    // Zadania otwarte językowe: bez matematycznego `openKind`, z rubryką pisemną.
    return {
      ...task,
      openKind: undefined,
      writingRubric: seed.writingRubric,
      ...audioFields,
      ...specializedFields,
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
      'Skup się na finale: przemianę pokazują czyny.',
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
      'Bohaterstwo Rudy to milczenie i lojalność: nikogo nie zdradził mimo cierpienia.',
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
      'Lisek uczy, że „oswajać” znaczy „tworzyć więzi”, dzięki temu róża jest wyjątkowa.',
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
      'Dyrektor proponuje pracę, ale w roli koguta. Kogut oburza się, że nie będzie „udawał ptaka”, i rezygnuje.',
    ],
    finalAnswer: 'A — Kogut odrzuca propozycję występu jako kogut, więc nie pracuje w cyrku.',
    hints: [
      'Przypomnij sobie, za kogo podaje się Kogut i jak kończy się przesłuchanie.',
      'Uwaga: Koguta nikt nie wyrzuca; to on sam odmawia propozycji Dyrektora.',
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
      text: 'Przez całą zimę Stasia uważała ją za najgorszą porę roku: mróz zgrzeał policzki, a krótkie dni kończyły się, zanim zdążyła odrobić lekcje. Wszystko zmieniło się w sobotę, gdy babcia zawołała ją na podwórko. Na płocie siedział kos, zgarbiony i zmarznięty. Stasia przyniosła okruchy chleba, a potem, dzień po dniu, ptak czekał już o tej samej porze. Kiedy w lutym przyszła odwilż, dziewczynka po raz pierwszy uznała, że zima bywa także porą spotkań.',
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
      'Kluczowy jest zwrot „dzień po dniu, ptak czekał już o tej samej porze”.',
      'Zakończenie fragmentu nazywa zimę „porą spotkań”, co odsyła do codziennych wizyt przy płocie.',
    ],
    finalAnswer: 'B — to codzienne spotkania z kosiem zmieniły nastawienie Stasi.',
    hints: [
      'Zwróć uwagę, co bohaterka robiła „dzień po dniu”.',
      'Ostatnie zdanie nazywa zimę w nowy sposób: poszukaj jego przyczyny.',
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
    finalAnswer: 'Praca pisemna oceniana według rubryki. Pełna ocena merytoryczna wymaga nauczyciela.',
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
  {
    tag: 'czytanie_postawa',
    prompt: 'Przeczytaj fragment i wybierz poprawne dokończenie zdania: Z tekstu wynika, że Franek',
    kind: 'single_choice',
    passage: {
      id: 'passage:pol_ch01:08',
      title: 'Pożyczony rower',
      text: 'Franek pożyczył od Julka rower na jedno popołudnie. Przy moście skręcił w gruntową drogę i przebił dętkę o kawałek szkła. Pierwsza myśl była prosta: zostawić rower w krzakach i powiedzieć, że ktoś go ukradł. Przez kilka minut stał nad kołem i słuchał, jak woda szumi pod mostem. Potem poprowadził rower do warsztatu na rogu, oddał swoje kieszonkowe za naprawę i dopiero wtedy poszedł do Julka. Opowiedział mu wszystko od początku.',
      source: 'tekst własny ćwiczeniowy',
    },
    options: [
      ['A', 'mimo pokusy kłamstwa naprawił szkodę i powiedział prawdę.'],
      ['B', 'ukrył rower i obwinił nieznajomego o kradzież.'],
      ['C', 'zostawił uszkodzony rower przy moście i wrócił do domu.'],
      ['D', 'zażądał od Julka zwrotu pieniędzy za naprawę.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Pokusa kłamstwa pojawia się w zdaniu o ukryciu roweru w krzakach.',
      'Franek jednak odprowadza rower do warsztatu, płaci z własnych pieniędzy i opowiada Julkowi całą historię.',
    ],
    finalAnswer: 'A — Franek naprawił szkodę i przyznał się Julkowi.',
    hints: [
      'Sprawdź, co bohater zrobił po chwili namysłu, a nie co przyszło mu do głowy na początku.',
      'Pomysł z kradzieżą to tylko pierwsza myśl: tekst nie mówi, że Franek go zrealizował.',
      'Odrzuć odpowiedzi, które przeczą ostatnim zdaniom fragmentu.',
    ],
    difficulty: 2,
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
      'Odrzuć wątki ślubne: to one nie rozpoczynają konfliktu.',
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
      'Zweryfikuj odpowiedź ze znakiem winy: plamą na czole.',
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
      '„Pan Tadeusz” i „Dziady” to Mickiewicz, „Balladyna” to Słowacki; Kochanowski to renesans.',
    ],
    finalAnswer: 'D — Treny opłakują Urszulkę, córkę poety.',
    hints: [
      'Powiąż autora z epoką: Kochanowski to renesans.',
      'Przypomnij sobie, komu poeta poświęca Treny.',
      'Odrzuć tytuły z romantyzmu.',
    ],
    difficulty: 1,
  },
  {
    tag: 'zemsta_mur_dowod',
    prompt: 'Przeczytaj fragment. Które zdanie z tekstu dowodzi, że Cześnik sprzeciwia się naprawie muru?',
    kind: 'single_choice',
    passage: {
      id: 'passage:pol_ch02:06',
      title: 'Spór o mur graniczny',
      text:
        'Cześnik od wczesnego rana obchodził zamek i narzekał na sąsiada. Gdy murarze Rejenta przystąpili do naprawy muru granicznego, Cześnik rozkazał swojej służbie zatrzymać robotę. Dyndalski biegał po zamku z listą poleceń. Tymczasem w kuchni szykowano już obiad dla gości.',
      source: 'tekst własny na motywach „Zemsty” Aleksandra Fredry',
    },
    options: [
      ['A', 'Cześnik od wczesnego rana obchodził zamek i narzekał na sąsiada.'],
      ['B', 'Gdy murarze Rejenta przystąpili do naprawy muru granicznego, Cześnik rozkazał swojej służbie zatrzymać robotę.'],
      ['C', 'Dyndalski biegał po zamku z listą poleceń.'],
      ['D', 'Tymczasem w kuchni szykowano już obiad dla gości.'],
    ],
    correctAnswer: 'B',
    specializedMode: 'text_evidence',
    steps: [
      'Szukasz zdania, które pokazuje czyn Cześnika wymierzony w naprawę muru.',
      'Rozkaz zatrzymania roboty to bezpośredni sprzeciw wobec naprawy.',
      'Pozostałe zdania to tło: obchód zamku, bieganie Dyndalskiego i przygotowania do obiadu.',
    ],
    finalAnswer: 'B — Cześnik rozkazał służbie zatrzymać robotę murarzy.',
    hints: [
      'Szukaj zdania o czynie Cześnika, a nie o poczynaniach innych postaci.',
      'Które zdanie mówi wprost o zatrzymaniu pracy murarzy?',
      'Odrzuć zdania opisujące tło wydarzeń: obchód zamku, Dyndalskiego i obiad.',
    ],
    difficulty: 2,
  },
  {
    tag: 'zemsta_dowod',
    prompt: 'Przeczytaj fragment. Które zdanie z tekstu dowodzi, że Papkin jest tchórzem?',
    kind: 'single_choice',
    passage: {
      id: 'passage:pol_ch02:07',
      title: 'Przechwałki Papkina',
      text:
        'Papkin przechwalał się przed Cześnikiem swoją odwagą i opowiadał o wojennych wyczynach. Gdy tylko za drzwiami ktoś zastukał, zbladł i schował się za stołem. Cześnik w tym czasie przeglądał listę swoich krzywd. Dyndalski wnosił do izby świeżo upieczony chleb.',
      source: 'tekst własny na motywach „Zemsty” Aleksandra Fredry',
    },
    options: [
      ['A', 'Papkin przechwalał się przed Cześnikiem swoją odwagą i opowiadał o wojennych wyczynach.'],
      ['B', 'Gdy tylko za drzwiami ktoś zastukał, zbladł i schował się za stołem.'],
      ['C', 'Cześnik w tym czasie przeglądał listę swoich krzywd.'],
      ['D', 'Dyndalski wnosił do izby świeżo upieczony chleb.'],
    ],
    correctAnswer: 'B',
    specializedMode: 'text_evidence',
    steps: [
      'Tchórzostwo widać w zachowaniu bohatera w chwili zagrożenia, a nie w jego słowach.',
      'Zbladnięcie i ukrycie się za stołem po zwykłym stukaniu to czyn człowieka, który się boi.',
      'Pierwsze zdanie pokazuje przechwałki, więc działa jako kontrast, a nie dowód tchórzostwa.',
    ],
    finalAnswer: 'B — Papkin blednie i chowa się za stołem.',
    hints: [
      'Szukaj zdania o reakcji Papkina, a nie o tym, co on mówi.',
      'Przechwałki i prawdziwa odwaga to dwie różne rzeczy: sprawdź, które zdanie opisuje zachowanie w razie niebezpieczeństwa.',
      'Zdania o Cześniku i Dyndalskim dotyczą innych postaci.',
    ],
    difficulty: 2,
  },
  {
    tag: 'pan_tadeusz_epoka_gatunek',
    prompt:
      'Uzupełnij zdanie. Wybierz odpowiedź spośród A i B oraz spośród C i D. „Pan Tadeusz” Adama Mickiewicza powstał w epoce ___, a pod względem gatunku jest ___.',
    kind: 'dual_choice',
    options: [
      ['A', 'romantyzmu'],
      ['B', 'oświecenia'],
    ],
    reasons: [
      ['C', 'tragedią'],
      ['D', 'epopeją'],
    ],
    correctAnswer: 'AD',
    steps: [
      'Mickiewicz to najważniejszy polski poeta romantyzmu. „Pan Tadeusz” ukazał się w 1834 roku w Paryżu.',
      'Epopeja to długi utwór wierszem, który pokazuje losy bohaterów na tle ważnych wydarzeń z dziejów narodu. Tragedia jest utworem scenicznym, a „Pan Tadeusz” ma narratora i nie powstał dla teatru.',
    ],
    finalAnswer: 'AD — romantyzm i epopeja narodowa.',
    hints: [
      'Najpierw ustal, w którym wieku żył Mickiewicz i z jaką epoką kojarzy się jego twórczość.',
      'Tragedia to dramat pisany na scenę. Zastanów się, czy w „Panu Tadeuszu” jest narrator.',
      'Sprawdź obie luki osobno. W CKE punkt dostajesz tylko wtedy, gdy obie są poprawne.',
    ],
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
      'Prometeusz daje ludziom ogień, symbol wiedzy i cywilizacji.',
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
      'Dedal przestrzega syna: leć środkową drogą. Niżej zrosi skrzydła, wyżej topi je słońce.',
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
  {
    tag: 'czytanie_cecha_bohatera',
    prompt: 'Przeczytaj fragment. Jaką cechę bohaterki najlepiej pokazuje jej zachowanie na kładce?',
    kind: 'single_choice',
    passage: {
      id: 'passage:pol_ch03:06',
      title: 'Kładka nad jeziorem',
      text: 'Mia stała na brzegu jeziora i patrzyła, jak mgła zasłania drugą stronę. Mapa od dziadka kończyła się dokładnie w tym miejscu. Nie miała łodzi ani latarki, tylko kompas i chleb na jeden dzień. Weszła na kładkę z desek, które trzeszczały pod jej stopami. Ostatnia deska była mokra i śliska, ale Mia nie zawróciła. Gdy dotarła na przeciwny brzeg, mgła zaczęła się rozpraszać.',
      source: 'tekst własny ćwiczeniowy',
    },
    options: [
      ['A', 'Lekkomyślność, bo nie obchodzi jej, co się stanie.'],
      ['B', 'Strach, który każe jej uciekać do domu.'],
      ['C', 'Determinację, bo idzie dalej mimo trudnych warunków.'],
      ['D', 'Zazdrość o kogoś, kto przeszedł tędy przed nią.'],
    ],
    correctAnswer: 'C',
    steps: [
      'Cechę bohatera wnioskujemy z jego czynów w trudnej sytuacji.',
      'Mia ma mało zapasów, kładka trzeszczy i jest śliska, a mimo to „nie zawróciła”.',
      'Tekst nie wspomina o zazdrości ani o ucieczce, a bohaterka ma ze sobą kompas i mapę, więc nie działa bezmyślnie.',
    ],
    finalAnswer: 'C — Mia pokazuje determinację, bo nie zawraca mimo trudności.',
    hints: [
      'Cechę poznajesz po tym, co bohaterka robi, gdy jest trudno.',
      'Zwróć uwagę na zdanie z negacją „nie zawróciła”.',
      'Odrzuć cechy, o których fragment w ogóle nie wspomina.',
    ],
    difficulty: 2,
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
      'Metafora zrównuje obrazy bezpośrednio (np. „kamienne serce”), bez łącznika.',
    ],
    finalAnswer: 'C — „jak” to łącznik porównania.',
    hints: [
      'Szukaj słowa-łącznika między dwoma obrazami.',
      'Porównanie i metafora różnią się łącznikiem.',
      'Uosobienie wymaga cech ludzkich, a epitet przymiotnika.',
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
      'Wyć potrafi pies lub wilk: to cecha istoty żywej, nie człowieka.',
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
      'Fakt da się zweryfikować: punkt topnienia lodu to stała wielkość fizyczna.',
      'Opinia zawiera ocenę („najgorsza”) i zależy od uczuć mówiącego.',
    ],
    finalAnswer: 'A2 — zdanie o topnieniu lodu da się sprawdzić.',
    hints: [
      'Szukaj słów oceniających: sygnalizują opinię.',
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
  {
    tag: 'personifikacja_uzasadnienie',
    prompt: 'Przeczytaj zdanie: „Wiatr szeptał jej do ucha o dawnych czasach”. Wybierz nazwę środka stylistycznego, a potem uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'porównanie'],
      ['B', 'ożywienie (personifikacja)'],
      ['C', 'epitet'],
    ],
    reasons: [
      ['1', 'bo wiatr został zestawiony z człowiekiem za pomocą słowa „jak”.'],
      ['2', 'bo wiatrowi przypisano czynność właściwą człowiekowi: szeptanie do ucha.'],
      ['3', 'bo zdanie zawiera przymiotnik, który określa rzeczownik.'],
    ],
    correctAnswer: 'B2',
    steps: [
      'Ożywienie polega na przypisaniu cech lub czynności człowieka zjawisku, przedmiotowi albo zwierzęciu.',
      'Wiatr nie może szeptać, więc to cecha ludzka przeniesiona na zjawisko przyrody.',
      'W zdaniu nie ma słowa „jak”, więc to nie porównanie, i nie ma przymiotnika przy rzeczowniku, więc to nie epitet.',
    ],
    finalAnswer: 'B2 — wiatrowi przypisano ludzką czynność, więc to ożywienie.',
    hints: [
      'Zapytaj, czy wiatr może naprawdę szeptać.',
      'Porównanie zawsze ma łącznik, na przykład „jak” albo „niczym”.',
      'Dopasuj uzasadnienie do wybranej nazwy środka.',
    ],
    difficulty: 2,
  },
  {
    tag: 'porownanie_funkcja',
    prompt:
      'Przeczytaj zdanie: „Niebo nad miastem było ciężkie jak ołów”. Uzupełnij zdanie. Wybierz odpowiedź spośród A i B oraz spośród C i D. Wyrażenie „ciężkie jak ołów” to ___, a jego funkcją jest ___.',
    kind: 'dual_choice',
    options: [
      ['A', 'metafora'],
      ['B', 'porównanie'],
    ],
    reasons: [
      ['C', 'zbudowanie ponurego, przytłaczającego nastroju'],
      ['D', 'podanie dokładnej pory dnia, w której dzieje się akcja'],
    ],
    correctAnswer: 'BC',
    steps: [
      'Porównanie zestawia dwie rzeczy za pomocą wyrazów „jak”, „niby”, „jakby”. Tutaj niebo zestawiono z ołowiem przez „jak”.',
      'Ołów jest szary i bardzo ciężki, więc niebo wydaje się ciemne i przygniatające. To buduje ponury nastrój. O porze dnia zdanie nic nie mówi.',
    ],
    finalAnswer: 'BC — porównanie, które buduje ponury nastrój.',
    hints: [
      'Poszukaj w wyrażeniu małego słowa, które łączy dwie rzeczy.',
      'Metafora nie ma wyrazu „jak”: mówi wprost, że coś jest czymś innym.',
      'Pomyśl, jak wygląda i ile waży ołów. Jakie uczucie budzi takie niebo?',
    ],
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
      ['A', '„czytający”: imiesłów przymiotnikowy czynny.'],
      ['B', '„czytany”: imiesłów przymiotnikowy czynny.'],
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
      'Pierwszy/drugi: porządkowe; podwójny/trojaki: mnożne; oboje/dwoje: zbiorowe.',
    ],
    finalAnswer: 'C — „pięć” i „dwanaście” to liczebniki główne.',
    hints: [
      'Przypomnij sobie pytania: ile? który z kolei? ile razy?',
      'Zwróć uwagę na końcówki porządkowe (-szy, -ty).',
      'Zbiorowe łączą się z rzeczownikami typu „dzieci”.',
    ],
    difficulty: 2,
  },
  {
    tag: 'fleksja_prawda_falsz',
    prompt: 'Zdecyduj, czy zdania o częściach mowy i ich odmianie są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'W zdaniu „Czytam książkę” wyraz „książkę” występuje w bierniku.',
      'Wyraz „dobrze” jest przysłówkiem i odmienia się przez przypadki.',
      'Rzeczownik „oczy” w zdaniu „Mam niebieskie oczy” jest w liczbie mnogiej.',
      'Wyraz „pływając” to imiesłów przymiotnikowy czynny.',
    ],
    correctAnswer: 'PFPF',
    steps: [
      'Pytanie „czytam co?” prowadzi do biernika; „oczy” to liczba mnoga od „oko”.',
      'Przysłówek jest nieodmienny, a „pływając” to imiesłów przysłówkowy współczesny, bo odpowiada na pytanie „jak?”.',
    ],
    finalAnswer: 'Sekwencja: P, F, P, F.',
    hints: [
      'Do każdego zdania ułóż pytanie przypadka: kogo? co?, komu? czemu? i tak dalej.',
      'Uważaj: przysłówki nie odmieniają się przez przypadki ani liczby.',
      'Imiesłów zakończony na „-ąc” to imiesłów przysłówkowy współczesny.',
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
      ['A', 'podmiot domyślny: my'],
      ['B', 'ogrodzie'],
      ['C', 'śpiewały'],
      ['D', 'wróble'],
    ],
    correctAnswer: 'D',
    steps: [
      'Podmiot odpowiada na pytanie „kto? co?” wykonywał czynność orzeczenia.',
      'Śpiewały wróble: podmiotem jest „wróble”, a „w ogrodzie” to okoliczność miejsca.',
    ],
    finalAnswer: 'D — podmiotem są „wróble”.',
    hints: [
      'Zadaj pytanie „kto? co?” do orzeczenia „śpiewały”.',
      'Podmiot zwykle stoi w mianowniku.',
      'Odrzuć wyrazy z przyimkami: to okoliczności.',
    ],
    difficulty: 1,
  },
  {
    tag: 'orzeczenie',
    prompt: 'Ile orzeczeń ma zdanie „Poszedłem do sklepu i kupiłem chleb”?',
    kind: 'single_choice',
    options: [
      ['A', 'Dwa: „poszedłem” i „kupiłem”.'],
      ['B', 'Jedno: „poszedłem kupiłem”.'],
      ['C', 'Trzy, wraz z „do sklepu”.'],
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
      'Przeczytaj zdanie bez wtrącenia. Jeśli sens się zachowuje, wydziel je przecinkami.',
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
      'We wstępie formułujemy tezę: stanowisko, które dowodzimy.',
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
    finalAnswer: 'Praca pisemna oceniana według rubryki. Pełna ocena merytoryczna wymaga nauczyciela.',
    hints: [
      'Wypisz najpierw wszystkie wymagane elementy i sprawdź je po napisaniu.',
      'Nie zapomnij o dacie, godzinie i miejscu: to najczęstsze braki.',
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
  {
    tag: 'ogloszenie_dowod',
    prompt: 'Przeczytaj ogłoszenie. Które zdanie z tekstu informuje, co uczestnik warsztatów musi zabrać ze sobą?',
    kind: 'single_choice',
    passage: {
      id: 'passage:pol_ch07:08',
      title: 'Warsztaty fotograficzne',
      text:
        'Szkolne Koło Fotograficzne zaprasza uczniów klas piątych i starszych na warsztaty w sobotę w sali 12. Zajęcia zaczynają się o 10.00 i trwają dwie godziny. Uczestnicy powinni zabrać własny aparat lub telefon. Zapisy przyjmuje pani Nowak do piątku w bibliotece szkolnej. Udział jest bezpłatny.',
      source: 'tekst własny ćwiczeniowy',
    },
    options: [
      ['A', 'Zajęcia zaczynają się o 10.00 i trwają dwie godziny.'],
      ['B', 'Zapisy przyjmuje pani Nowak do piątku w bibliotece szkolnej.'],
      ['C', 'Uczestnicy powinni zabrać własny aparat lub telefon.'],
      ['D', 'Udział jest bezpłatny.'],
    ],
    correctAnswer: 'C',
    specializedMode: 'text_evidence',
    steps: [
      'Szukasz informacji o przedmiotach, które trzeba przynieść, a nie o czasie, zapisach czy opłacie.',
      'Zdanie z czasownikiem „zabrać” mówi wprost o aparacie lub telefonie.',
      'Pozostałe zdania podają godzinę, miejsce zapisów i warunki udziału.',
    ],
    finalAnswer: 'C — uczestnicy mają zabrać własny aparat lub telefon.',
    hints: [
      'Zadanie pyta o przedmiot, więc szukaj rzeczownika, który coś nazywa.',
      'Czas trwania, zapisy i opłata to inne informacje z ogłoszenia.',
      'Sprawdź czasownik: który wyraz oznacza „przynieść ze sobą”?',
    ],
    difficulty: 1,
  },
  {
    tag: 'ogloszenie_pisanie',
    prompt:
      'Samorząd Uczniowski organizuje zbiórkę książek dla szkolnej biblioteki. Napisz ogłoszenie (od 40 do 80 słów). Podaj: jakie książki zbieracie, gdzie i do kiedy można je przynosić oraz kto zbiera książki.',
    kind: 'open',
    correctAnswer: 'Ogłoszenie z trzema informacjami: jakie książki, gdzie i do kiedy, kto organizuje.',
    steps: [
      'Zacznij od tytułu, który od razu mówi, o co chodzi, na przykład „Zbiórka książek”.',
      'Podaj wszystkie trzy informacje z polecenia: jakie książki, gdzie i do kiedy, kto zbiera.',
      'Pisz krótko i rzeczowo. Ogłoszenie nie potrzebuje zwrotu powitalnego jak list, ale musi wskazywać organizatora.',
    ],
    finalAnswer: 'Praca pisemna oceniana według rubryki. Pełna ocena merytoryczna wymaga nauczyciela.',
    hints: [
      'Zanim zaczniesz, wypisz trzy informacje, które musisz podać.',
      'Najczęstszy błąd to brak terminu albo miejsca. Sprawdź, czy w tekście są dzień i sala.',
      'Przeczytaj ogłoszenie jak uczeń z innej klasy: czy wie, co i gdzie ma przynieść?',
    ],
    writingRubric: {
      criteria: [
        'trzy informacje z polecenia: jakie książki, gdzie i do kiedy, kto organizuje',
        'forma ogłoszenia: tytuł, zwięzłe zdania, wskazany organizator',
        'poprawność językowa, ortograficzna i interpunkcyjna',
      ],
      maxPoints: 2,
      minWords: 40,
      maxWords: 80,
    },
  },
];

const ENG_CH01: LocalTaskSeed[] = [
  {
    tag: 'present_simple',
    prompt: 'Przeczytaj fragment czatu:\n„Mia: What does your brother do after school?\nJake: He ___ basketball in the park with his friends.”\nWybierz poprawną formę czasownika.',
    kind: 'single_choice',
    options: [
      ['A', 'play'],
      ['B', 'plays'],
      ['C', 'is playing'],
      ['D', 'playing'],
    ],
    correctAnswer: 'B',
    steps: [
      'Jake mówi o zwyczaju brata: „after school” to rutyna, więc potrzebny jest Present Simple.',
      'W 3. osobie l.poj. (he) czasownik dostaje końcówkę -s: play → plays.',
    ],
    finalAnswer: 'B — „plays” (Present Simple, rutyna po szkole).',
    hints: [
      'Jake opisuje, co brat robi regularnie. Jaki czas opisuje zwyczaje?',
      'Po „he” czasownik dostaje końcówkę -s.',
      'Formy z -ing opisują czynność „teraz”, a tu chodzi o nawyk.',
    ],
    difficulty: 1,
  },
  {
    tag: 'past_simple',
    prompt: 'Przeczytaj wiadomość na grupie klasowej:\n„Last Saturday our team ___ the school final 3–1. What a game!”\nUzupełnij lukę poprawną formą czasownika „win”.',
    kind: 'single_choice',
    options: [
      ['A', 'win'],
      ['B', 'wins'],
      ['C', 'won'],
      ['D', 'have won'],
    ],
    correctAnswer: 'C',
    steps: [
      '„Last Saturday” to zamknięty moment w przeszłości: potrzebny jest Past Simple.',
      'Win jest nieregularne: win, won, won. Forma „have won” nie łączy się z konkretnym dniem w przeszłości.',
    ],
    finalAnswer: 'C — „won” (Past Simple z określeniem „last Saturday”).',
    hints: [
      'Szukaj określenia czasu: „last Saturday” wskazuje przeszłość zamkniętą.',
      'Przypomnij sobie drugą formę czasownika win.',
      'Present Perfect nie łączy się z konkretnymi datami z przeszłości.',
    ],
    difficulty: 1,
  },
  {
    tag: 'past_continuous',
    prompt: 'Opowiadasz koledze, co się stało: pisaliście test, a w trakcie zadzwonił twój telefon. Które zdanie oddaje tę sytuację? Wybierz też uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'I was writing a test when my phone rang.'],
      ['B', 'I wrote a test when my phone was ringing.'],
    ],
    reasons: [
      ['1', 'bo „was writing” to czynność trwająca w tle, a „rang” to krótkie zdarzenie, które ją przerwało.'],
      ['2', 'bo Past Simple zawsze opisuje tło, a Past Continuous jednorazowe zdarzenie.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Pisanie testu trwało (was writing), a dzwonek telefonu to krótkie zdarzenie, które je przerwało (rang).',
      'Wzór „tło w Past Continuous + przerwanie w Past Simple” to klasyka zadań egzaminacyjnych.',
    ],
    finalAnswer: 'A1 — tło w Past Continuous, przerwanie w Past Simple.',
    hints: [
      'Ustal, która czynność trwała dłużej, a która była krótkim zdarzeniem.',
      'Past Continuous = was/were + czasownik z końcówką -ing.',
      'Dopasuj uzasadnienie do wybranego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'czasy_podstawy',
    prompt: 'Przeczytaj wiadomość od Zosi:\n„Hi Nina! I’m writing from London. We arrived yesterday and it’s raining as usual. Tomorrow we’re visiting the Tower.”\nZdecyduj, czy zdania o użytych formach są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      '„I’m writing” opisuje czynność dziejącą się w momencie pisania.',
      '„We arrived” odnosi się do zdarzenia z przeszłości.',
      '„It’s raining” to forma Present Perfect.',
      '„We arrived yesterday” to błąd: z „yesterday” trzeba użyć Present Perfect.',
    ],
    correctAnswer: 'PPFF',
    steps: [
      '„I’m writing” i „it’s raining” to am/is/are + -ing, czyli Present Continuous: czynność „teraz”.',
      '„We arrived” to Past Simple, a właśnie Past Simple (nie Present Perfect) łączy się z „yesterday”.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, F.',
    hints: [
      'Forma am/is/are + -ing opisuje „teraz”, a druga forma czasownika opisuje przeszłość.',
      'Uważaj na nazwy czasów: „is raining” to Present Continuous, nie Present Perfect.',
      'Sprawdź każdą literę sekwencji przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'present_perfect',
    prompt: 'Przeczytaj dialog:\n„Mum: Why are you sitting on the doorstep?\nAlex: I ___ my keys somewhere. I can’t get in.”\nWybierz poprawną formę czasownika „lose”.',
    kind: 'single_choice',
    options: [
      ['A', 'lose'],
      ['B', 'lost'],
      ['C', 'am losing'],
      ['D', 'have lost'],
    ],
    correctAnswer: 'D',
    steps: [
      'Alex nie może teraz wejść do domu: skutek zagubienia kluczy jest widoczny w tej chwili.',
      'Present Perfect (have + III forma) łączy przeszłą czynność z obecnym skutkiem: have lost.',
    ],
    finalAnswer: 'D — „have lost” (Present Perfect, skutek widoczny teraz).',
    hints: [
      'Zapytaj siebie: co musiało się zdarzyć wcześniej, żeby Alex teraz stał przed drzwiami?',
      'Present Perfect budujesz z have/has + III forma czasownika.',
      'Sama forma „lost” bez „have” nie pokazuje związku z teraźniejszością.',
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
      '„Half past eight” to 8:30; „nine o\'clock” dotyczy odjazdu autobusu, nie zbiórki.',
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
    prompt: 'Przeczytaj wiadomość na grupie klasowej:\n„The film was OK, but honestly the book was ___ than the film.”\nWybierz poprawną formę przymiotnika „interesting”.',
    kind: 'single_choice',
    options: [
      ['A', 'more interesting'],
      ['B', 'interestinger'],
      ['C', 'most interesting'],
      ['D', 'the interestingest'],
    ],
    correctAnswer: 'A',
    steps: [
      'Porównujemy dwie rzeczy (książkę i film), a sygnałem jest słowo „than”: potrzebny stopień wyższy.',
      '„Interesting” ma cztery sylaby, więc długie przymiotniki stopniujemy przez „more”, nie końcówką -er.',
    ],
    finalAnswer: 'A — „more interesting” (stopień wyższy).',
    hints: [
      'Policz sylaby: krótkie przymiotniki dostają -er, długie łączą się z „more”.',
      '„Than” występuje tylko przy porównaniach. Szukaj stopnia wyższego.',
      'Stopień najwyższy (the most…) nie pasuje do porównania dwóch rzeczy.',
    ],
    difficulty: 1,
  },
  {
    tag: 'as_as',
    prompt: 'Na plakacie sportowym:\n„Running isn’t ___ dangerous ___ skateboarding — but wear a helmet anyway.”\nWybierz brakujące słówka.',
    kind: 'single_choice',
    options: [
      ['A', 'as / as'],
      ['B', 'so / as'],
      ['C', 'as / than'],
      ['D', 'more / as'],
    ],
    correctAnswer: 'A',
    steps: [
      'Porównanie równości („nie tak samo niebezpieczne jak”) budujemy wzorem as + przymiotnik + as.',
      'W przeczeniach też używamy not as … as; „than” łączy się ze stopniem wyższym, nie z porównaniem równości.',
    ],
    finalAnswer: 'A — „not as dangerous as” (nie tak niebezpieczne jak).',
    hints: [
      'Chodzi o porównanie równości: „tak samo niebezpieczne”.',
      'Konstrukcja as … as ma dwa słówka „as”: jedno przed przymiotnikiem, drugie po nim.',
      '„Than” zostaw stopniowi wyższemu: bigger than, more dangerous than.',
    ],
    difficulty: 1,
  },
  {
    tag: 'modalne',
    prompt: 'Wsiadając do autobusu wycieczkowego, słyszysz od kierowcy:\n„Smoking on the bus is strictly forbidden.”\nKtóre zdanie oddaje sens tej reguły? Wybierz też uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'You shouldn’t smoke on the bus.'],
      ['B', 'You mustn’t smoke on the bus.'],
    ],
    reasons: [
      ['1', 'bo „shouldn’t” to tylko rada: odradzamy, ale niczego nie zabraniamy.'],
      ['2', 'bo „mustn’t” oznacza, że czegoś nie wolno robić w ogóle.'],
    ],
    correctAnswer: 'B2',
    steps: [
      '„Strictly forbidden” znaczy „surowo wzbronione”. Mamy do czynienia z zakazem.',
      'Zakaz wyrażamy „mustn’t”; should to rada, a needn’t to brak konieczności.',
    ],
    finalAnswer: 'B2 — zakaz wyrażamy „mustn’t”.',
    hints: [
      '„Forbidden” to słowo-klucz: szukaj formy wyrażającej zakaz.',
      'Rozróżnij radę (shouldn’t) od zakazu (mustn’t).',
      'Dopasuj uzasadnienie do wybranego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'modalne_zasady',
    prompt: 'Na drzwiach biblioteki szkolnej wisi regulamin:\n„You have to be quiet. You mustn’t eat here. You should bring your student card.”\nZdecyduj, czy zdania o regulaminie są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      '„You have to be quiet” oznacza, że cisza w bibliotece jest wymagana.',
      '„You mustn’t eat here” oznacza, że na przerwie w bibliotece można jeść.',
      '„You should bring your student card” to rada, że warto mieć ze sobą legitymację.',
      '„You needn’t bring your student card” oznaczałoby, że legitymacja jest obowiązkowa.',
    ],
    correctAnswer: 'PFPF',
    steps: [
      '„Have to” to obowiązek, „mustn’t” to zakaz, a „should” to rada.',
      '„Needn’t” znaczy „nie musisz”, czyli dokładnie odwrotność obowiązku.',
    ],
    finalAnswer: 'Sekwencja: P, F, P, F.',
    hints: [
      'Przetłumacz każdy komunikat z regulaminu i sprawdź, co naprawdę oznacza.',
      '„Needn’t” i „mustn’t” to zupełnie różne znaczenia: „nie musisz” to nie „nie wolno”.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'too_enough',
    prompt: 'Przy wejściu na kolejkę górską wisi informacja:\n„You must be at least 1.40 m tall.”\nMarta ma 1.35 m i mówi: „I’m ___ short to ride.”\nWybierz brakujące słowo.',
    kind: 'single_choice',
    options: [
      ['A', 'very'],
      ['B', 'so'],
      ['C', 'too'],
      ['D', 'enough'],
    ],
    correctAnswer: 'C',
    steps: [
      'Regulamin wymaga co najmniej 1.40 m wzrostu; Marta jest niższa, więc nie może wsiąść.',
      '„Too + przymiotnik” znaczy „zbyt/za bardzo”: zbyt niska, żeby jechać.',
    ],
    finalAnswer: 'C — „too short to ride” (zbyt niska, żeby wsiąść).',
    hints: [
      'Chodzi o przekroczenie granicy: Marta ma „za mało” wzrostu.',
      '„Too” stoi przed przymiotnikiem (too short), a „enough” po nim (old enough).',
      'Sprawdź, która opcja tworzy sensowne zdanie o powodzie odmowy.',
    ],
    difficulty: 2,
  },
  {
    tag: 'sluchanie_voicemail',
    prompt: 'Przesłuchaj wiadomość głosową i zdecyduj, czy zdania są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    audioUrl: '/assets/audio/english/eng-listen-02.mp3',
    audioTranscript:
      "Hi Tom, it's Sarah. I'm just calling about Saturday. A few of us are going to the new skate park in the afternoon, and we'd love you to come along. We're meeting at two o'clock near the bus station. I know you said you might have to help your dad in the morning, so if you're running late, just text me, no problem. Oh, and don't forget your helmet. You can't get in without one. Hope you can make it. See you on Saturday!",
    statements: [
      'Sarah dzwoni w sprawie planów na niedzielę.',
      'Grupa spotyka się o 14:00 w pobliżu przystanku autobusowego.',
      'Tom nie wejdzie na skatepark bez kasku.',
      'Sarah prosi Toma, żeby do niej oddzwonił.',
    ],
    correctAnswer: 'FPPF',
    steps: [
      'Sarah mówi: „I\'m just calling about Saturday”. Chodzi o sobotę, nie niedzielę.',
      '„We\'re meeting at two o\'clock near the bus station”: 14:00 przy przystanku.',
      '„You can\'t get in without one” (bez kasku): wejście wymaga kasku.',
      'Sarah prosi o SMS-a („just text me”), nie o oddzwonienie.',
    ],
    finalAnswer: 'FPPF — sobota, 14:00 przy przystanku, kask wymagany, prośba o SMS-a.',
    hints: [
      'Uwaga na dni tygodnia: which day does Sarah mention?',
      '„You can\'t get in without one”: „one” odnosi się do kasku.',
      'Text me znaczy „napisz SMS-a”, nie „oddzwonij”.',
    ],
    difficulty: 2,
  },
  {
    tag: 'porownania_plakat',
    prompt: 'Na plakacie w kinie czytasz:\n„Tickets are cheaper on Tuesday than at the weekend.”\nWybierz zdanie zgodne z plakatem, a potem uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'Tickets cost more on Tuesday.'],
      ['B', 'Tickets cost less on Tuesday.'],
      ['C', 'Tickets cost the same every day.'],
    ],
    reasons: [
      ['1', 'bo „cheaper than” oznacza „tańszy niż”, więc cena we wtorek jest niższa.'],
      ['2', 'bo „than” wprowadza przyczynę, a nie porównanie.'],
    ],
    correctAnswer: 'B1',
    steps: [
      '„Cheaper” to stopień wyższy od „cheap”, a „than” łączy dwie porównywane rzeczy.',
      'Skoro bilety są tańsze we wtorek niż w weekend, we wtorek płacimy mniej.',
    ],
    finalAnswer: 'B1 — „cheaper than” oznacza niższą cenę we wtorek.',
    hints: [
      'Zwróć uwagę na końcówkę „-er” i słowo „than”.',
      'Czy „cheaper” znaczy „droższy”, czy „tańszy”?',
      'Dopasuj uzasadnienie do wybranego zdania.',
    ],
    difficulty: 1,
  },
];

const ENG_CH03: LocalTaskSeed[] = [
  {
    tag: 'kolokacje_make_do',
    prompt: 'Ola pisze do koleżanki:\n„I did a mistake in the maths test. So annoying!”\nCo jest w tym zdaniu nie tak? Wybierz poprawną wersję.',
    kind: 'single_choice',
    options: [
      ['A', 'make a mistake: z „mistake” łączymy „make”.'],
      ['B', 'do a mistake: z „mistake” zawsze łączymy „do”.'],
      ['C', 'take a mistake: zdjęcia też się „bierze”, więc pasuje.'],
      ['D', 'make the bus: tak się łapie autobus.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Kolokacje to stałe połączenia wyrazów: mistake łączymy z make, czyli make a mistake.',
      'Inne przydatne pary: do homework, take a photo, catch the bus.',
    ],
    finalAnswer: 'A — poprawnie: „I made a mistake”.',
    hints: [
      'Zapamiętaj pary: make a mistake, do homework, take a photo.',
      'Kolokacji nie tłumaczymy dosłownie z polskiego „zrobić błąd”.',
      'Sprawdź, które połączenie brzmi naturalnie po angielsku.',
    ],
    difficulty: 1,
  },
  {
    tag: 'phrasal_verbs',
    prompt: 'Kolega z Anglii pisze:\n„Can you look after my dog on Friday? I’m at a match all day.”\nO co właściwie prosi?',
    kind: 'single_choice',
    options: [
      ['A', 'Chce, żebyś w piątek zaopiekował się jego psem.'],
      ['B', 'Chce, żebyś w piątek poszukał mu psa.'],
      ['C', 'Chce, żebyś spojrzał na jego psa przez okno.'],
      ['D', 'Chce, żebyś w piątek na jego psa poczekał.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Look after = take care of, czyli opiekować się kimś lub czymś.',
      'Szukać to look for: łatwo pomylić z look after; partykuła „after” wskazuje opiekę.',
    ],
    finalAnswer: 'A — „look after” znaczy opiekować się.',
    hints: [
      'Porównaj „look after” i „look for”: partykuła zmienia znaczenie.',
      'Wezwałbyś pomoc w poszukiwaniu psa, gdyby kolega był cały dzień na meczu?',
      'Wybierz odpowiedź, która ma sens w sytuacji z wiadomości.',
    ],
    difficulty: 2,
  },
  {
    tag: 'borrow_lend',
    prompt: 'Przed sprawdzianem zauważasz, że nie masz długopisu. Które zdanie do kolegi jest poprawne? Wybierz też uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'Can you lend me your pen?'],
      ['B', 'Can you borrow me your pen?'],
    ],
    reasons: [
      ['1', 'bo „lend” znaczy pożyczać komuś: to kolega ma coś oddać tobie.'],
      ['2', 'bo „borrow” znaczy pożyczać komuś i znaczy dokładnie to samo co „lend”.'],
    ],
    correctAnswer: 'A1',
    steps: [
      'Lend = pożyczam komuś (kierunek: ode mnie do ciebie): lend me your pen.',
      'Borrow = pożyczam od kogoś (kierunek: do mnie): can I borrow your pen.',
    ],
    finalAnswer: 'A1 — „Can you lend me your pen?” jest poprawne.',
    hints: [
      'Zdecyduj, kto oddaje przedmiot: kolega tobie (lend) czy ty koledze (borrow).',
      'Polskie „pożyczyć” ma oba kierunki: angielski rozdziela je na lend i borrow.',
      'Dopasuj uzasadnienie do wybranego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'kolokacje_zestaw',
    prompt: 'Zdecyduj, czy zdania o słownictwie i zwrotach są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      '„Actually” znaczy „aktualnie”, czyli „w tym momencie”.',
      '„Take a photo” to poprawna kolokacja.',
      '„Get up” znaczy wstawać (np. z łóżka).',
      '„Give up” znaczy poddać się, zrezygnować.',
    ],
    correctAnswer: 'FPPP',
    steps: [
      '„Actually” znaczy „właściwie”, „tak naprawdę”; „aktualnie” to „at the moment” albo „currently”.',
      'Zdjęcia „robimy”: take a photo; get up = wstawać, give up = poddawać się.',
    ],
    finalAnswer: 'Sekwencja: F, P, P, P.',
    hints: [
      '„Actually” to klasyczny fałszywy przyjaciel: nie myl go z polskim „aktualnie”.',
      'Przypomnij sobie pary make/do oraz znaczenia phrasal verbs.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'slownictwo_dom',
    prompt: 'Emma pisze:\n„I’ve tidied my room — finally! All my clothes are back in the wardrobe.”\nGdzie znajdziesz „wardrobe”?',
    kind: 'single_choice',
    options: [
      ['A', 'In the bathroom.'],
      ['B', 'In the garden.'],
      ['C', 'In the bedroom.'],
      ['D', 'In the garage.'],
    ],
    correctAnswer: 'C',
    steps: [
      'Wardrobe to szafa na ubrania: w wiadomości Emma mówi o ubraniach, więc szafa stoi w jej pokoju.',
      'Garden to ogród, bathroom łazienka, garage garaż. Ubrań tam nie przechowujemy.',
    ],
    finalAnswer: 'C — wardrobe to szafa, więc sypialnia.',
    hints: [
      'Wardrobe przechowuje ubrania.',
      'Przypomnij sobie nazwy pokoi: bedroom, kitchen, living room.',
      'Odrzuć pomieszczenia, w których nie trzymamy ubrań.',
    ],
    difficulty: 1,
  },
  {
    tag: 'czat_plany',
    prompt: 'Read the chat. What does Mia suggest at the end of the conversation?',
    kind: 'single_choice',
    specializedMode: 'dialogue_reply',
    dialogueContext: [
      { speaker: 'Mia', line: 'Hey! Are you coming to the science fair on Friday?' },
      { speaker: 'You', line: "I'd love to, but I have a maths test on Saturday morning." },
      { speaker: 'Mia', line: "Fair enough. What about meeting after the test and grabbing a smoothie?" },
    ],
    glossary: [
      { term: 'science fair', pl: 'targ naukowy' },
      { term: 'fair enough', pl: 'w porządku, rozumiem' },
      { term: 'grab a smoothie', pl: 'skoczyć po smoothie' },
    ],
    options: [
      ['A', 'She invites You to her place after school.'],
      ['B', 'She suggests meeting for a smoothie after the maths test.'],
      ['C', 'She offers to help You prepare for the maths test.'],
      ['D', 'She cancels the science fair because of the test.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Mia akceptuje tłumaczenie („fair enough”) i proponuje alternatywę.',
      '„What about meeting after the test and grabbing a smoothie?” to propozycja spotkania po sprawdzianie.',
    ],
    finalAnswer: 'B — Mia proponuje spotkanie na smoothie po teście z matematyki.',
    hints: [
      'Skup się na ostatniej wypowiedzi Mii: tam jest propozycja.',
      '„What about…?” to sposób proponowania planu.',
      'Odrzuć odpowiedzi o odwołaniu targów i pomocy w nauce: Mia tego nie mówi.',
    ],
    difficulty: 2,
  },
  {
    tag: 'czat_pozyczanie',
    prompt: 'Read the chat. When will Tom give the calculator back?',
    kind: 'single_choice',
    specializedMode: 'dialogue_reply',
    dialogueContext: [
      { speaker: 'Tom', line: 'Hi! Could you lend me your calculator for tomorrow’s test?' },
      { speaker: 'You', line: 'Sure, but I need it back by Friday.' },
      { speaker: 'Tom', line: 'No problem. I’ll give it back to you right after the test.' },
    ],
    glossary: [
      { term: 'lend', pl: 'pożyczyć komuś' },
      { term: 'calculator', pl: 'kalkulator' },
      { term: 'give back', pl: 'oddać' },
    ],
    options: [
      ['A', 'Before the test.'],
      ['B', 'On Friday evening.'],
      ['C', 'Right after the test.'],
      ['D', 'He will keep it.'],
    ],
    correctAnswer: 'C',
    steps: [
      'Tom prosi o pożyczenie kalkulatora na jutrzejszy test.',
      'W ostatniej wypowiedzi mówi: „I’ll give it back to you right after the test”, czyli oddaje go zaraz po teście.',
    ],
    finalAnswer: 'C — Tom odda kalkulator zaraz po teście.',
    hints: [
      'Szukaj odpowiedzi w ostatniej wypowiedzi Toma.',
      'Piątek to termin, który podaje druga osoba, a nie obietnica Toma.',
      'Wyrażenie „give back” znaczy „oddać”.',
    ],
    difficulty: 1,
  },
  {
    tag: 'phrasal_verbs_prawda_falsz',
    prompt: 'Zdecyduj, czy tłumaczenia czasowników złożonych są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      '„Look after your little brother” oznacza „szukaj swojego młodszego brata”.',
      '„Turn off the light” oznacza „wyłącz światło”.',
      '„Give up” oznacza „kontynuować mimo trudności”.',
      '„Wake up” oznacza „obudzić się”.',
    ],
    correctAnswer: 'FPFP',
    steps: [
      '„Look after” to „opiekować się”, a „look for” to „szukać”.',
      '„Turn off” to „wyłączyć”, a „wake up” to „obudzić się”; „give up” to „poddać się”.',
    ],
    finalAnswer: 'Sekwencja: F, P, F, P.',
    hints: [
      'Przy czasownikach złożonych liczy się przyimek, bo zmienia znaczenie.',
      'Nie tłumacz słowo w słowo: „look after” nie znaczy „patrzeć za”.',
      'Sprawdź, czy sekwencja ma cztery litery.',
    ],
    difficulty: 2,
  },
  {
    tag: 'borrow_lend_luki',
    prompt:
      'Complete the chat. Choose A or B and C or D. Jake: Could you ___ me your bike on Saturday? Mia: Sure, but please ___ it back on Sunday morning.',
    kind: 'dual_choice',
    options: [
      ['A', 'borrow'],
      ['B', 'lend'],
    ],
    reasons: [
      ['C', 'give'],
      ['D', 'take'],
    ],
    correctAnswer: 'BC',
    steps: [
      '„Lend somebody something” znaczy pożyczyć komuś. Jake prosi Mię, żeby to ona dała mu rower, więc pasuje „lend me”.',
      '„Give it back” znaczy oddać właścicielowi. „Take it back” użyjesz raczej o oddaniu rzeczy do sklepu, więc tu nie pasuje.',
    ],
    finalAnswer: 'BC — Could you lend me your bike? Please give it back.',
    hints: [
      'Kto daje rower, a kto go dostaje? Po „me” stoi osoba, która dostaje.',
      '„Borrow” znaczy pożyczyć od kogoś, więc nie łączy się z „me” w tym miejscu.',
      'W drugiej luce chodzi o oddanie roweru Mii, nie o zaniesienie go gdzieś.',
    ],
  },
];

const ENG_CH04: LocalTaskSeed[] = [
  {
    tag: 'prepositions',
    prompt: 'Klasa wypełnia ankietę: „What are you good at?”. Kuba odpowiada:\n„I’m good ___ skateboarding.”\nWybierz poprawny przyimek.',
    kind: 'single_choice',
    options: [
      ['A', 'in'],
      ['B', 'at'],
      ['C', 'on'],
      ['D', 'for'],
    ],
    correctAnswer: 'B',
    steps: [
      'Stała kolokacja: be good at + rzeczownik lub czynność (good at skateboarding).',
      'Przyimki z przymiotnikami ucz się parami: good at, afraid of, interested in, depend on.',
    ],
    finalAnswer: 'B — „good at skateboarding”.',
    hints: [
      'Przypomnij sobie kolokację be good at: przyimek jest stały.',
      'Nie tłumacz przyimka z polskiego („dobry w czymś”).',
      'Sprawdź, która opcja tworzy naturalne wyrażenie.',
    ],
    difficulty: 1,
  },
  {
    tag: 'transformacje',
    prompt: 'Po meczu kolega pisze na grupie:\n„I have never seen such a great goal!”\nKtóre zdanie znaczy to samo?',
    kind: 'single_choice',
    options: [
      ['A', 'I have seen great goals many times.'],
      ['B', 'I saw a better goal yesterday.'],
      ['C', 'This goal is worse than others.'],
      ['D', 'It’s the best goal I have ever seen.'],
    ],
    correctAnswer: 'D',
    steps: [
      '„Never seen such a great goal” odpowiada konstrukcji „the best goal I have ever seen”.',
      'Pozostałe opcje zmieniają sens: mówią o wielu golach, lepszym golu z wczoraj albo o gorszym golu.',
    ],
    finalAnswer: 'D — „It’s the best goal I have ever seen.”',
    hints: [
      'Przetłumacz zdanie z czatu, potem porównaj z każdą opcją.',
      '„Never + such a…” w transformacji zamienia się w superlatyw.',
      'Odrzuć opcje, które zmieniają sens wypowiedzi.',
    ],
    difficulty: 3,
  },
  {
    tag: 'szyk_pytania',
    prompt: 'Koleżanka z wymiany wróciła z Londynu i chcesz wiedzieć, co robiła w weekend. Które pytanie jest poprawne? Wybierz też uzasadnienie.',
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
      'Pytanie w Past Simple budujemy: słówko pytające + did + podmiot + bezokolicznik.',
      'Operator „did” pokazuje przeszłość, więc czasownik wraca do formy podstawowej (go, nie went).',
    ],
    finalAnswer: 'B1 — pytanie: Where did you go?',
    hints: [
      'Sprawdź szyk: słówko pytające + did + podmiot + czasownik.',
      '„Did” już niesie informację o przeszłości.',
      'Dopasuj uzasadnienie do wybranego pytania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'formy_czasownikow',
    prompt: 'Przeczytaj wiadomość:\n„I want to join the gaming club. Mum lets me stay out late, but I have to text her when I’m back.”\nZdecyduj, czy zdania o użytych formach są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      'Po „want” używamy „to” + bezokolicznik (want to join).',
      'Po „let” nie stawiamy „to” (lets me stay).',
      'Po „have to” czasownik dostaje końcówkę -ing.',
      '„I must text her” znaczyłoby, że nie musisz wysyłać SMS-a.',
    ],
    correctAnswer: 'PPFF',
    steps: [
      'Want i would like łączą się z „to”; po let czasownik stoi bezpośrednio: let me stay.',
      'Po have to (i must) czasownik ma formę podstawową, a „must” to obowiązek, nie brak konieczności.',
    ],
    finalAnswer: 'Sekwencja: P, P, F, F.',
    hints: [
      'Zapamiętaj wyjątki: let i make łączą się z bezokolicznikiem bez „to”.',
      '„Must” i „have to” wyrażają obowiązek: brak konieczności to „needn’t”.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'szyk_zdania',
    prompt: 'W lekcji o codziennych nawykach wybierz zdanie, które brzmi naturalnie i jest poprawne.',
    kind: 'single_choice',
    options: [
      ['A', 'I usually go to bed at ten.'],
      ['B', 'I go usually at ten to bed.'],
      ['C', 'Usually I go at ten to bed.'],
      ['D', 'At ten I to bed usually go.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Przysłówki częstotliwości (usually, always, never) stawiamy przed czasownikiem głównym.',
      'Frazy typu „go to bed” nie rozbijamy: całość pozostaje razem.',
    ],
    finalAnswer: 'A — „I usually go to bed at ten.”',
    hints: [
      'Przysłówki częstotliwości stawiaj przed czasownikiem głównym.',
      'Zachowaj frazę go to bed w całości.',
      'Odrzuć zdania z przeniesionym czasownikiem na koniec.',
    ],
    difficulty: 2,
  },
  {
    tag: 'poprawnosc_zdan',
    prompt: 'Zdecyduj, czy zdania są poprawne gramatycznie (P), czy zawierają błąd (F).',
    kind: 'true_false_multi',
    statements: [
      '„Where did you go yesterday?”',
      '„What you are doing?”',
      '„She is good in maths.”',
      '„He enjoys playing football.”',
    ],
    correctAnswer: 'PFFP',
    steps: [
      'W pytaniu po słowie pytającym stawiamy operator „did” lub „are” przed podmiotem: „What are you doing?”.',
      'Mówimy „good at”, nie „good in”, a po „enjoy” używamy formy z „-ing”.',
    ],
    finalAnswer: 'Sekwencja: P, F, F, P.',
    hints: [
      'W pytaniach po słowie pytającym zwykle następuje operator, a dopiero potem podmiot.',
      'Przyimek często jest związany z przymiotnikiem: good at, interested in.',
      'Po czasowniku „enjoy” następuje forma z „-ing”.',
    ],
    difficulty: 2,
  },
  {
    tag: 'przyimek_czas_luki',
    prompt:
      'Complete the dialogue. Choose A or B and C or D. Tom: Where were you ___ Monday? Ana: I ___ my grandma in Kraków.',
    kind: 'dual_choice',
    options: [
      ['A', 'on'],
      ['B', 'in'],
    ],
    reasons: [
      ['C', 'visited'],
      ['D', 'have visited'],
    ],
    correctAnswer: 'AC',
    steps: [
      'Przed dniami tygodnia stawiamy „on”: on Monday, on Friday. „In” łączy się z miesiącami, porami roku i latami.',
      'Tom pyta o konkretny dzień, który już minął („were”). Dla zakończonego czasu w przeszłości używamy past simple: visited.',
    ],
    finalAnswer: 'AC — Where were you on Monday? I visited my grandma.',
    hints: [
      'Dni tygodnia: on Monday. Miesiące i lata: in May, in 2025.',
      'Słowo „were” w pytaniu pokazuje, że rozmowa dotyczy przeszłości.',
      'Present perfect nie łączy się z konkretnym, zakończonym momentem, takim jak „on Monday”.',
    ],
  },
];

const ENG_CH05: LocalTaskSeed[] = [
  {
    tag: 'rozumienie_tekstu',
    prompt: 'Read: „Lena overslept. She grabbed her bag and ran to the bus stop, but the bus had just pulled away.” What happened to Lena?',
    kind: 'single_choice',
    options: [
      ['A', 'She got up early and walked to school.'],
      ['B', 'She caught the bus at the stop.'],
      ['C', 'She went to school by bike.'],
      ['D', 'She missed the bus.'],
    ],
    correctAnswer: 'D',
    steps: [
      '„The bus had just pulled away” znaczy, że autobus odjechał tuż przed przybiegnięciem Leny.',
      'Miss the bus to spóźnić się na autobus; w tekście nie ma roweru ani wczesnego wstawania.',
    ],
    finalAnswer: 'D — Lena missed the bus.',
    hints: [
      'Przetłumacz kluczowe zdanie: the bus had just pulled away.',
      'Odpowiadaj tylko na podstawie tekstu: nie dorabiaj szczegółów.',
      'Odrzuć opcje z informacjami, których w tekście nie ma.',
    ],
    difficulty: 1,
  },
  {
    tag: 'prawda_falsz_tekst',
    prompt: 'Read: „Lena overslept. She grabbed her bag and ran to the bus stop, but the bus had just pulled away.” Decide if the sentences are true (P) or false (F).',
    kind: 'true_false_multi',
    statements: [
      'Lena woke up on time.',
      'Lena wanted to catch the bus.',
      'The bus was still waiting at the stop.',
      'Lena ran to the bus stop.',
    ],
    correctAnswer: 'FPFP',
    steps: [
      '„Lena overslept”: nie obudziła się na czas; biegła na przystanek, więc chciała zdążyć.',
      'Autobus odjechał tuż przed jej przyjściem, więc na przystanku już nie czekał; ostatnie zdanie potwierdza tekst.',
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
    prompt: 'Which sentence best fits the gap: „My cousin Kuba spends hours in his room after school. ___ Last month he even played at our school concert.”',
    kind: 'single_choice',
    options: [
      ['A', 'He never listens to music.'],
      ['B', 'Every evening he practises the guitar.'],
      ['C', 'My sister prefers watching series.'],
      ['D', 'Concerts are usually too loud.'],
    ],
    correctAnswer: 'B',
    steps: [
      'Zdanie w luce musi łączyć spędzanie czasu w pokoju z występem na koncercie szkolnym.',
      'Codzienne ćwiczenie gry na gitarze logicznie prowadzi do koncertu; pozostałe opcje zrywają wątek.',
    ],
    finalAnswer: 'B — tylko to zdanie spina obie części tekstu.',
    hints: [
      'Przeczytaj zdania przed i po luce i zapytaj: czego tu brakuje?',
      'Zdanie w luce musi pasować tematycznie i logicznie.',
      'Odrzuć zdania sprzeczne z resztą tekstu.',
    ],
    difficulty: 2,
  },
  {
    tag: 'parafraza',
    prompt: 'Zosia zaprasza Kasię na imprezę urodzinową i słyszy:\n„I’m afraid I can’t come — I have to study for my exam.”\nCo Kasia naprawdę ma na myśli? Wybierz też uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'Kasia boi się przyjść na imprezę.'],
      ['B', 'Kasia uprzejmie odmawia przyjścia na imprezę.'],
    ],
    reasons: [
      ['1', 'bo „I’m afraid” zawsze wyraża lęk przed konkretnym zagrożeniem.'],
      ['2', 'bo „I’m afraid” + „can’t” to łagodny sposób odmowy w języku angielskim.'],
    ],
    correctAnswer: 'B2',
    steps: [
      'I’m afraid to stały zwrot łagodzący odmowę lub złą wiadomość: tu nie ma mowy o strachu.',
      'Powód („I have to study”) dodatkowo potwierdza, że Kasia odmawia.',
    ],
    finalAnswer: 'B2 — to uprzejma odmowa, nie strach.',
    hints: [
      'Sprawdź, czy „afraid” oznacza tu strach, czy zapowiedź odmowy.',
      'Zwróć uwagę na „can’t” i na powód, który Kasia podaje.',
      'Dopasuj uzasadnienie do wybranej interpretacji.',
    ],
    difficulty: 3,
  },
  {
    tag: 'odnosniki',
    prompt: 'Read: „After finishing her homework, Zofia lent her tablet to Nina.” Who finished doing the homework?',
    kind: 'single_choice',
    options: [
      ['A', 'It is not said in the text.'],
      ['B', 'Nina'],
      ['C', 'Zofia'],
      ['D', 'Both girls'],
    ],
    correctAnswer: 'C',
    steps: [
      'Wyrażenie „After finishing her homework” odnosi się do podmiotu zdania głównego, czyli Zofii.',
      'Nina tylko dostaje tablet; wykonawczynią czynności jest Zofia.',
    ],
    finalAnswer: 'C — Zofia skończyła odrabiać pracę domową i dlatego pożycza tablet.',
    hints: [
      'Znajdź podmiot czasownika „lent”.',
      'Kto najpierw skończył pracę, a potem przekazał tablet?',
      'Odróżnij wykonawcę czynności od odbiorcy przedmiotu.',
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
      text: 'When we moved to the city, I was sure I would hate it. In my old town I knew every street, and my best friend lived next door. The first weeks were hard: the school was huge, and nobody waited for me after class. Then I joined the photography club. Taking pictures of the city taught me to look at it differently: the noise became rhythm, and strangers became stories. Last month I visited my old town and realised something strange: it felt smaller than my memories, and I was happy to come back to the city.',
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
      'The ending shows he is now happy to return to the city: the change is in his perception.',
    ],
    finalAnswer: 'B — photography changed how the writer sees the city.',
    hints: [
      'Find the sentence that describes what photography taught the writer.',
      'The correct answer paraphrases the text: it rarely repeats it word for word.',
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
    finalAnswer: 'Written work assessed with the writing rubric. Full content assessment needs a teacher.',
    hints: [
      'Check off each bullet point as you write it: all three are required.',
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
      'Woda jest zalecana ZAMIAST napojów gazowanych, a wystarczy 20-minutowy spacer, nie siłownia ani godzina.',
    ],
    finalAnswer: 'A — co najmniej osiem godzin snu, bo po odpoczynku mózg pracuje lepiej.',
    hints: [
      'Szukaj liczby godzin snu wymienionej w nagraniu.',
      '„Fizzy drinks” to napoje gazowane. Czy autor je poleca?',
      '„Even a twenty-minute walk really counts”. Ile trwa polecany spacer?',
    ],
    difficulty: 2,
  },
  {
    tag: 'reading_library_hours',
    prompt: 'Read the text and choose the correct answer: Why did the head teacher keep the new library hours?',
    kind: 'single_choice',
    passage: {
      id: 'passage:eng_ch05:09',
      title: 'A longer day in the library',
      text: 'The school library used to close at four o’clock, so most students could never use it after lessons. In September, a group of pupils asked the head teacher to keep it open until six. She agreed to a trial: if at least twenty students came each day for a month, the new hours would stay. By the end of October, the library had an average of thirty visitors a day. Some students came to study, others just to read comics or play chess. The head teacher announced that the library would stay open until six for the whole year.',
      source: 'practice text',
    },
    options: [
      ['A', 'The teachers wanted a quiet room for meetings.'],
      ['B', 'The library bought new comics and chess sets.'],
      ['C', 'The pupils paid for extra staff.'],
      ['D', 'More students came than the head teacher had asked for.'],
    ],
    correctAnswer: 'D',
    steps: [
      'The head teacher’s condition was at least twenty students a day.',
      'The library had an average of thirty visitors, so the condition was met, and the new hours stayed.',
    ],
    finalAnswer: 'D — the library had more visitors than the required twenty.',
    hints: [
      'Find the condition the head teacher set for the trial.',
      'Compare the number in the condition with the number of actual visitors.',
      'Reject options with facts the text does not mention.',
    ],
    difficulty: 2,
  },
];

const ENG_CH06: LocalTaskSeed[] = [
  {
    tag: 'prosby',
    prompt: 'Rozmawiasz przez telefon z kolegą z Irlandii, ale dokładnie nie słyszysz adresu na spotkanie. Które zdanie jest najbardziej naturalne?',
    kind: 'single_choice',
    options: [
      ['A', 'Could you say that again, please?'],
      ['B', 'Say the address!'],
      ['C', 'You speak bad.'],
      ['D', 'Address?'],
    ],
    correctAnswer: 'A',
    steps: [
      'Uprzejmą prośbę budujemy wzorem Could you …, please? albo Would you …?',
      'Krótkie rzucanie słów lub rozkazy w rozmowie z kolegą brzmią niegrzecznie.',
    ],
    finalAnswer: 'A — „Could you say that again, please?”',
    hints: [
      'Szukaj konstrukcji Could you …? lub Would you …?',
      '„Please” dodatkowo łagodzi prośbę.',
      'Odrzuć rozkazy i jedno wyrazowe rzucenia.',
    ],
    difficulty: 1,
  },
  {
    tag: 'oferty',
    prompt: 'Kolega wraca ze sklepu z trzema ciężkimi torbami. Które zdanie jest ofertą pomocy? Wybierz też uzasadnienie.',
    kind: 'choice_with_reason',
    options: [
      ['A', 'Do you carry the bags?'],
      ['B', 'Shall I carry the bags?'],
    ],
    reasons: [
      ['1', 'bo każde pytanie w Present Simple jest propozycją pomocy.'],
      ['2', 'bo „Shall I …?” proponuje własną pomoc lub czynność na rzecz rozmówcy.'],
    ],
    correctAnswer: 'B2',
    steps: [
      'Ofertę pomocy budujemy „Shall I…?” albo „Would you like me to…?”.',
      '„Do you carry the bags?” sprawdza zwyczaj, a nie oferuje pomocy.',
    ],
    finalAnswer: 'B2 — „Shall I carry the bags?” to oferta.',
    hints: [
      'Przypomnij sobie konstrukcje oferty: Shall I…?, Can I…?',
      'Present Simple opisuje zwyczaje, nie oferty.',
      'Dopasuj uzasadnienie do wybranego zdania.',
    ],
    difficulty: 2,
  },
  {
    tag: 'odmowa_zaproszenia',
    prompt: 'Jake pisze: „We’re going to the match on Saturday. Want to come?”\nNie możesz, bo w sobotę jedziesz z rodzicami do babci. Która odpowiedź jest uprzejma i naturalna?',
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
      'Krótkie odmowy (No way!, Never.) brzmią niegrzecznie i zamykają rozmowę.',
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
    prompt: 'Przeczytaj czat:\n„Maya: Fancy going to the bowling alley on Friday?\nLeo: I’d love to! What time?”\nZdecyduj, czy zdania o funkcjach zwrotów z czatu są prawdziwe (P), czy fałszywe (F).',
    kind: 'true_false_multi',
    statements: [
      '„Fancy going…?” to zaproszenie do wspólnego spędzenia czasu.',
      '„I’d love to!” to entuzjastyczna zgoda.',
      '„Maybe another time” byłoby odmową.',
      '„I’m afraid I can’t” byłoby przyjęciem zaproszenia.',
    ],
    correctAnswer: 'PPPF',
    steps: [
      'Fancy + -ing to potoczne zaproszenie, a I’d love to! to chętna zgoda.',
      'I’m afraid I can’t to uprzejma odmowa, a „maybe another time” odracza spotkanie.',
    ],
    finalAnswer: 'Sekwencja: P, P, P, F.',
    hints: [
      'Powiąż każdy zwrot z funkcją: zaproszenie, zgoda, odmowa.',
      'Uważaj na zdania, które odwracają funkcję zwrotu.',
      'Sprawdź sekwencję liter przed zatwierdzeniem.',
    ],
    difficulty: 2,
  },
  {
    tag: 'przeprasanie',
    prompt: 'W klasie przewracasz kubek koleżanki i mówisz: „I’m so sorry, I broke your cup.”\nKtóra odpowiedź pasuje do sytuacji?',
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
      'Reakcja musi pasować do intencji rozmówcy, tu do przeprosin.',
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
      text: 'Hi Mia,\n\nI found a jacket in the library yesterday. It is dark blue with a small badge. I think it might be yours because you wore something similar on Monday. I have put it in the lost property box in the office. If it is not yours, please tell Emma from class 7B. She lost hers at the swimming pool.\n\nSam',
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
      'Find the word „because” in the message: it introduces the reason.',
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
    finalAnswer: 'Written work assessed with the writing rubric. Full content assessment needs a teacher.',
    hints: [
      'All three bullet points are required. Tick them off as you write.',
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
  {
    tag: 'czat_przeprosiny',
    prompt: 'Read the chat. What does Ola offer to do?',
    kind: 'single_choice',
    specializedMode: 'dialogue_reply',
    dialogueContext: [
      { speaker: 'Ola', line: 'I’m really sorry I missed your party. I had to look after my little brother.' },
      { speaker: 'You', line: 'No worries. We can celebrate again next week.' },
      { speaker: 'Ola', line: 'Great idea! Shall I bring a cake?' },
    ],
    glossary: [
      { term: 'look after', pl: 'opiekować się' },
      { term: 'no worries', pl: 'nie ma sprawy' },
      { term: 'Shall I…?', pl: 'Czy mam…? (propozycja)' },
    ],
    options: [
      ['A', 'To bring a cake next week.'],
      ['B', 'To look after Your little brother.'],
      ['C', 'To cancel the party.'],
      ['D', 'To buy You a present.'],
    ],
    correctAnswer: 'A',
    steps: [
      'Ola przeprasza za nieobecność i dostaje zaproszenie na kolejne świętowanie.',
      '„Shall I bring a cake?” to propozycja z jej strony: oferuje przyniesienie ciasta.',
    ],
    finalAnswer: 'A — Ola proponuje, że przyniesie ciasto.',
    hints: [
      'Szukaj formy „Shall I…?”, która służy do składania propozycji.',
      'Opieka nad bratem dotyczy Oli, a nie rozmówcy.',
      'Odrzuć odpowiedzi o odwołaniu przyjęcia i prezencie: Ola o nich nie mówi.',
    ],
    difficulty: 1,
  },
  {
    tag: 'message_cancel_training',
    prompt:
      'You can’t come to football training on Saturday. Write a message to your coach, Mr Evans (50 to 100 words). In your message: say why you can’t come, ask what you should practise at home, suggest when you can make up for the missed training.',
    kind: 'open',
    correctAnswer: 'A message to the coach that covers all three points: reason, question about practice, suggestion.',
    steps: [
      'Start with a polite greeting, for example Dear Mr Evans or Hello Mr Evans.',
      'Cover all three points: the reason, a question about practice at home, a suggestion for another day.',
      'Finish with a polite closing, for example Thank you or Best wishes, and your name.',
    ],
    finalAnswer: 'Written work assessed with the writing rubric. Full content assessment needs a teacher.',
    hints: [
      'Write the three points as a short list first and tick them off as you write.',
      'Use polite questions: Could you tell me…? What should I practise…?',
      'For the suggestion, use phrases like: Can I come on…? or Maybe I could…',
    ],
    writingRubric: {
      criteria: [
        'all three points covered: reason, question about practice, suggestion',
        'message structure: polite greeting and closing',
        'correct grammar and polite forms (Could you…?, Can I…?)',
      ],
      maxPoints: 2,
      minWords: 50,
      maxWords: 100,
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

const LOCAL_LANGUAGE_POOL_BY_SUBJECT: Partial<Record<SubjectId, TaskDefinition[]>> = {
  polish: Object.entries(LOCAL_LANGUAGE_FALLBACK_TASKS)
    .filter(([chapterId]) => chapterId.startsWith('pol_'))
    .flatMap(([, tasks]) => tasks),
  english: Object.entries(LOCAL_LANGUAGE_FALLBACK_TASKS)
    .filter(([chapterId]) => chapterId.startsWith('eng_'))
    .flatMap(([, tasks]) => tasks),
};

/**
 * Lokalna pula zadań jednego języka (PL lub EN), gotowa do gry bez paczek z chmury.
 * Zawiera zadania zamknięte, czytanie ze zrozumieniem, słuchanie (EN) i prace pisemne,
 * więc Szybkie zestawy E8 w lobby egzaminu mają z czego układać propozycje od pierwszej sekundy.
 */
export function getLocalLanguageTaskPool(subjectId: SubjectId): TaskDefinition[] {
  return LOCAL_LANGUAGE_POOL_BY_SUBJECT[subjectId] ?? [];
}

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
      subtitle: `Trening lokalny, ${tasks.length} zadań (paczki chmurowe niedostępne)`,
      rewardCoins: 0,
      theory: CHAPTER_BENTO_GUIDES[chapter.chapterId] ?? [],
      tasks,
    },
  ];
}
