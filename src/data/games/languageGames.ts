// src/data/games/languageGames.ts
// Memory i Błyskawica dla języka polskiego i angielskiego (te same silniki co w matematyce)
// oraz Lumi Surfer z własną pulą pytań. Pule są płaskie: w językach nie ma działów E8.

import type {
  ErrorHuntConfig,
  MathGameDefinition,
  MemoryMatchConfig,
  PairConnectConfig,
  SpeedSwipeConfig,
  StepBuilderConfig,
} from '../../types/games';
import type { SubjectId } from '../../types/domain';
import { LUMI_MATH_SURFER_GAME, SURFER_POOL_VERSION } from './surferGame';
import { shuffleItems } from './shuffle';

export type LanguageSubject = Exclude<SubjectId, 'math'>;

type MemoryPair = MemoryMatchConfig['pairs'][number];
type BlitzCard = SpeedSwipeConfig['cards'][number];
type MemoryGame = Extract<MathGameDefinition, { engineType: 'memory_match' }>;
type BlitzGame = Extract<MathGameDefinition, { engineType: 'speed_swipe' }>;
type DictationGame = Extract<MathGameDefinition, { engineType: 'error_hunt' }>;
type PairsGame = Extract<MathGameDefinition, { engineType: 'pair_connect' }>;
type TimelineGame = Extract<MathGameDefinition, { engineType: 'step_builder' }>;
type SurferGame = Extract<MathGameDefinition, { engineType: 'lumi_math_surfer' }>;

const t = (value: string) => ({ kind: 'text' as const, value });
const pair = (id: string, left: string, right: string, hint: string): MemoryPair => ({
  id,
  left: t(left),
  right: t(right),
  hint,
});
const tf = (
  id: string,
  prompt: string,
  leftChoice: string,
  rightChoice: string,
  correctSide: 'left' | 'right',
  trapNote: string
): BlitzCard => ({ id, prompt, leftChoice, rightChoice, correctSide, trapNote });

export const LANGUAGE_MEMORY_PAIRS: Record<LanguageSubject, MemoryPair[]> = {
  polish: [
    pair('pl_p1', 'książka', 'rzeczownik', 'Odpowiada na pytanie „co to jest?”.'),
    pair('pl_p2', 'biegać', 'czasownik', 'Nazywa czynność: co robi?'),
    pair('pl_p3', 'szybki', 'przymiotnik', 'Opisuje cechę: jaki?'),
    pair('pl_p4', 'stół', 'stoły', 'Wymiana ó : o — dlatego piszemy „ó”.'),
    pair('pl_p5', 'morze', 'morski', 'Wymiana rz : r — dlatego piszemy „rz”.'),
    pair('pl_p6', 'Pan Tadeusz', 'Adam Mickiewicz', 'Epopeja narodowa Mickiewicza.'),
    pair('pl_p7', 'Lalka', 'Bolesław Prus', 'Powieść o Stanisławie Wokulskim.'),
    pair('pl_p8', 'Zemsta', 'Aleksander Fredro', 'Komedia o sporze Cześnika z Rejentem.'),
    pair('pl_p9', 'Kamienie na szaniec', 'Aleksander Kamiński', 'Książka o harcerzach z Szarych Szeregów.'),
    pair('pl_p10', 'mieć węża w kieszeni', 'być skąpym', 'Związek frazeologiczny: ktoś nie chce wydawać pieniędzy.'),
    pair('pl_p11', 'rzucać słowa na wiatr', 'mówić bez pokrycia', 'Obiecywać coś i nie dotrzymywać słowa.'),
    pair('pl_p12', 'łapać byka za rogi', 'działać odważnie', 'Podejmować się trudnej sprawy bez wahania.'),
  ],
  english: [
    pair('en_p1', 'library', 'biblioteka', 'Uwaga: to nie jest „librarian” ani „księgarnia”.'),
    pair('en_p2', 'borrow', 'pożyczyć od kogoś', 'I borrow a pen from you.'),
    pair('en_p3', 'lend', 'pożyczyć komuś', 'I lend a pen to you.'),
    pair('en_p4', 'actually', 'w rzeczywistości', 'Fałszywy przyjaciel: nie znaczy „aktualnie”.'),
    pair('en_p5', 'eventually', 'w końcu', 'Fałszywy przyjaciel: nie znaczy „ewentualnie”.'),
    pair('en_p6', 'sensible', 'rozsądny', 'Fałszywy przyjaciel: nie znaczy „wrażliwy” (to „sensitive”).'),
    pair('en_p7', 'go', 'went', 'Czasownik nieregularny: go – went – gone.'),
    pair('en_p8', 'buy', 'bought', 'Czasownik nieregularny: buy – bought – bought.'),
    pair('en_p9', 'write', 'wrote', 'Czasownik nieregularny: write – wrote – written.'),
    pair('en_p10', 'cheap', 'expensive', 'Antonimy: tani – drogi.'),
    pair('en_p11', 'interested', 'in', 'I am interested in music.'),
    pair('en_p12', 'look for', 'szukać', 'Look at = patrzeć na, look for = szukać.'),
  ],
};

export const LANGUAGE_BLITZ_CARDS: Record<LanguageSubject, BlitzCard[]> = {
  polish: [
    tf('pl_b1', 'Czy „pół godziny” piszemy rozdzielnie?', 'Tak', 'Nie', 'left', 'Pół + rzeczownik w dopełniaczu piszemy rozdzielnie: pół godziny.'),
    tf('pl_b2', 'Jak piszemy „nie” z czasownikami?', 'Łącznie', 'Osobno', 'right', 'Z czasownikami „nie” piszemy osobno: nie biegnę.'),
    tf('pl_b3', 'Wyraz „ładny” odpowiada na pytanie:', 'jaki?', 'co robi?', 'left', 'Przymiotniki pytają o cechę: jaki?'),
    tf('pl_b4', 'Czy w wyrazie „morze” piszemy „rz”?', 'Tak', 'Nie', 'left', 'Morze – morski: rz wymienia się na r.'),
    tf('pl_b5', 'Czy w wyrazie „bóg” piszemy „ó”?', 'Tak', 'Nie', 'left', 'Bóg – bogowie: ó wymienia się na o.'),
    tf('pl_b6', 'Czy „ogórek” piszemy przez „ó”?', 'Tak', 'Nie', 'left', 'To ó niewymienne — trzeba je zapamiętać.'),
    tf('pl_b7', 'Autorem „Zemsty” jest Adam Mickiewicz.', 'Prawda', 'Fałsz', 'right', 'Autorem „Zemsty” jest Aleksander Fredro.'),
    tf('pl_b8', 'Zdanie „Ala ma kota.” jest:', 'oznajmujące', 'pytające', 'left', 'Kończy się kropką i nic nie pyta.'),
    tf('pl_b9', 'Wyraz „szybko” to przysłówek.', 'Prawda', 'Fałsz', 'left', 'Przysłówek pyta: jak? — szybko biegnie.'),
    tf('pl_b10', 'Wyraz „pies” ma dwie sylaby.', 'Prawda', 'Fałsz', 'right', 'Pies ma jedną sylabę — jedną samogłoskę.'),
    tf('pl_b11', 'Przed „że” w zdaniu „Powiedział że przyjdzie” stawiamy przecinek.', 'Tak', 'Nie', 'left', 'Zdanie podrzędne oddzielamy przecinkiem: Powiedział, że przyjdzie.'),
    tf('pl_b12', '„Pan Tadeusz” to epopeja narodowa.', 'Prawda', 'Fałsz', 'left', 'Mickiewicz opisał szlachecką Polskę w formie epopei.'),
    tf('pl_b13', '„Mieć węża w kieszeni” znaczy być hojnym.', 'Prawda', 'Fałsz', 'right', 'To być skąpym — nie chcieć wydawać pieniędzy.'),
  ],
  english: [
    tf('en_b1', 'She … to school every day.', 'go', 'goes', 'right', 'Trzecia osoba liczby pojedynczej dostaje -s: she goes.'),
    tf('en_b2', 'Czy zdanie jest poprawne? „There are three apple on the table.”', 'Tak', 'Nie', 'right', 'Po liczbie większej niż jeden: three apples.'),
    tf('en_b3', 'Past simple od „read” to:', 'readed', 'read', 'right', 'Czasownik nieregularny: read – read – read (inna wymowa).'),
    tf('en_b4', 'Czy można powiedzieć „much apples”?', 'Tak', 'Nie', 'right', 'Z policzalnymi używamy „many”: many apples.'),
    tf('en_b5', 'He is … than me.', 'taller', 'more tall', 'left', 'Krótkie przymiotniki: tall – taller.'),
    tf('en_b6', 'Czy mówimy „a hour”?', 'Tak', 'Nie', 'right', 'H jest niema, więc: an hour.'),
    tf('en_b7', 'Past simple od „buy” to:', 'buyed', 'bought', 'right', 'buy – bought – bought.'),
    tf('en_b8', '„Borrow” znaczy „pożyczyć komuś”.', 'Prawda', 'Fałsz', 'right', 'Borrow = pożyczyć od kogoś; pożyczyć komuś to lend.'),
    tf('en_b9', 'They … playing football now.', 'is', 'are', 'right', 'They + are.'),
    tf('en_b10', '„Actually” znaczy „aktualnie”.', 'Prawda', 'Fałsz', 'right', 'To fałszywy przyjaciel: actually = w rzeczywistości.'),
    tf('en_b11', 'There … some milk in the fridge.', 'is', 'are', 'left', 'Milk jest niepoliczalne, więc: there is.'),
    tf('en_b12', 'I … to the cinema yesterday.', 'went', 'goed', 'left', 'go – went – gone.'),
  ],
};

// Dyktando błędów: błędny wyraz zapisujemy jako [błędnie|poprawnie|reguła], interpunkcja za nawiasem
// zostaje przy wyrazie. Każdy tekst ma dokładnie 3 błędy. Wymaga przeglądu polonisty.
const DICTATION_TEXTS: string[] = [
  'Na [stuł|stół|Wymiana ó : o (stoły), więc piszemy „ó”.] w kuchni leżał świeży [chlep|chleb|Chleb – chleba: w pokrewnym wyrazie słychać „b”.]. Mama [niemogła|nie mogła|„Nie” z czasownikami piszemy osobno.] się doczekać obiadu.',
  'Latem kąpaliśmy się w [możu|morzu|Wymiana rz : r (morski), więc piszemy „rz”.]. Na brzegu siedziała [rzaba|żaba|„Ż” w wyrazie „żaba” jest niewymienne – trzeba je zapamiętać.], więc [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie baliśmy się wchodzić do wody.',
  'Mój [pżyjaciel|przyjaciel|Po p, b, t, d, k, g, ch, w, j piszemy „rz”.] ma nową [chulajnogę|hulajnogę|Wyraz „hulajnoga” piszemy przez „h” – trzeba go zapamiętać.]. Jazda na niej jest [nie bezpieczna|niebezpieczna|Z przymiotnikami „nie” piszemy łącznie: niebezpieczna.], jeśli nie ma się kasku.',
  'We [wżeśniu|wrześniu|Po w piszemy „rz”: wrzesień.] wracamy do szkoły. Na lekcji siedzę na [kżeśle|krześle|Po k piszemy „rz”: krzesło.], a po szkole kupuję [ogurki|ogórki|„Ó” w wyrazie „ogórek” jest niewymienne – trzeba je zapamiętać.] na kolację.',
  'Dziadek miał stary [wuz|wóz|Wymiana ó : o (wozy), więc piszemy „ó”.] i [niemiał|nie miał|„Nie” z czasownikami piszemy osobno.] samochodu. Opowiadał, że [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] lubił te podróże.',
  'Przed szkołą stał [huligan|chuligan|Wyraz „chuligan” piszemy przez „ch” – trzeba go zapamiętać.]. Straszył dzieci, ale [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie zwracałem na niego uwagi, bo [nielubię|nie lubię|„Nie” z czasownikami piszemy osobno.] kłótni.',
  'Do [sznórka|sznurka|Wyraz pokrewny: sznur, więc piszemy „u”.] przywiązałem klucz. Pogoda była [nie ładna|nieładna|Z przymiotnikami „nie” piszemy łącznie: nieładna.], ale [żeczywiście|rzeczywiście|Wyraz pokrewny: rzecz, więc piszemy „rz”.] dopisał nam humor.',
  'Mój brat [niechce|nie chce|„Nie” z czasownikami piszemy osobno.] jeść [nie smacznej|niesmacznej|Z przymiotnikami „nie” piszemy łącznie: niesmaczny.] zupy, więc dostał [kanapke|kanapkę|Biernik (co?): kanapkę – końcówka „-ę”.].',
  'Idę z [koleżankom|koleżanką|Narzędnik (z kim?): z koleżanką – końcówka „-ą”.] do biblioteki. Pożyczę [książke|książkę|Biernik (co?): książkę – końcówka „-ę”.], bo [niemam|nie mam|„Nie” z czasownikami piszemy osobno.] co czytać.',
  'W lesie rosły [gżyby|grzyby|Po g piszemy „rz”: grzyb.]. Na liściu siedział [hrząszcz|chrząszcz|Wyraz „chrząszcz” piszemy przez „ch” – trzeba go zapamiętać.]. Zatrzymaliśmy się, [dla tego|dlatego|„Dlatego” piszemy łącznie.] wróciliśmy późno.',
  'Wczoraj [wruciłem|wróciłem|Wymiana ó : o (wracać), więc piszemy „ó”.] ze szkoły i zjadłem [nie smaczny|niesmaczny|Z przymiotnikami „nie” piszemy łącznie: niesmaczny.] obiad. [Na prawdę|Naprawdę|Przysłówek „naprawdę” piszemy łącznie.] byłem głodny.',
  'W zoo zobaczyłem [rzółwia|żółwia|Wyraz „żółw” piszemy przez „ż” – trzeba go zapamiętać.]. Pani [niepowiedziała|nie powiedziała|„Nie” z czasownikami piszemy osobno.], jak długo żyje, ale [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] bardzo mnie to zaciekawiło.',
];

const ERROR_MARK = /\[([^\]|]+)\|([^\]|]+)\|([^\]]+)\](\S*)|\S+/g;

/** Zamienia zapis z nawiasami na tokeny; wyrazy bez nawiasu są poprawne. */
export function parseDictationText(id: string, markup: string): ErrorHuntConfig['texts'][number] {
  const tokens = [...markup.matchAll(ERROR_MARK)].map((m, i) => {
    const tokenId = `${id}_${i}`;
    if (m[1] === undefined) return { id: tokenId, text: m[0] };
    const tail = m[4] ?? '';
    return { id: tokenId, text: m[1] + tail, error: { correct: m[2] + tail, rule: m[3] } };
  });
  return { id, tokens };
}

// Poziomy długości: 2 – ok. 40 słów i 4 błędy, 3 – ok. 70 słów i 5 błędów, 4 – ok. 95 słów i 6 błędów.
const DICTATION_TIER2: string[] = [
  'W sobotę pojechaliśmy całą klasą do lasu. Nauczycielka [niepozwoliła|nie pozwoliła|„Nie” z czasownikami piszemy osobno.] nam oddalać się od grupy. Po drodze zbieraliśmy grzyby i oglądaliśmy [hrząszcze|chrząszcze|Wyraz „chrząszcz” piszemy przez „ch” – trzeba go zapamiętać.]. Pogoda była [nie ładna|nieładna|Z przymiotnikami „nie” piszemy łącznie: nieładna.], ale [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nam to nie przeszkadzało.',
  'We [wżeśniu|wrześniu|Po w piszemy „rz”: wrzesień.] zaczęliśmy nowy rok szkolny. Siedzę teraz na [kżeśle|krześle|Po k piszemy „rz”: krzesło.] w pierwszej ławce, bo nauczycielka [niechce|nie chce|„Nie” z czasownikami piszemy osobno.], żebym rozmawiał z kolegami. Na przerwach gramy w piłkę, a po lekcjach [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie mam czasu na nudę.',
  'Babcia upiekła pyszny [chlep|chleb|Chleb – chleba: w pokrewnym wyrazie słychać „b”.]. Postawiła go na [stuł|stół|Wymiana ó : o (stoły), więc piszemy „ó”.] obok [ogurków|ogórków|„Ó” w wyrazie „ogórek” jest niewymienne – trzeba je zapamiętać.] i pomidorów. Dziadek [niezdążył|nie zdążył|„Nie” z czasownikami piszemy osobno.] jeszcze wrócić z pola, więc zjedliśmy kolację bez niego i zostawiliśmy mu największy kawałek.',
];
const DICTATION_TIER3: string[] = [
  'Wczoraj po lekcjach poszedłem z [koleżankom|koleżanką|Narzędnik (z kim?): z koleżanką – końcówka „-ą”.] do biblioteki. Chciałem pożyczyć [książke|książkę|Biernik (co?): książkę – końcówka „-ę”.] o zwierzętach, bo [niemam|nie mam|„Nie” z czasownikami piszemy osobno.] w domu nic ciekawego do czytania. Pani bibliotekarka pokazała nam grubą encyklopedię, w której opisano nawet [rzółwie|żółwie|Wyraz „żółw” piszemy przez „ż” – trzeba go zapamiętać.] i węże. Lektura była tak ciekawa, że [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie zauważyłem, kiedy zrobiło się późno. Wracałem do domu szybko, ale byłem bardzo szczęśliwy.',
  'Latem pojechaliśmy z rodzicami nad Bałtyk. Codziennie kąpaliśmy się w [możu|morzu|Wymiana rz : r (morski), więc piszemy „rz”.] i budowaliśmy zamki z piasku. Tata kupił nam [nie smaczne|niesmaczne|Z przymiotnikami „nie” piszemy łącznie: niesmaczny.] lody, więc mama [niechciała|nie chciała|„Nie” z czasownikami piszemy osobno.] ich jeść. Wieczorem siadaliśmy na plaży i oglądaliśmy [zachud|zachód|Wymiana ó : o (zachody), więc piszemy „ó”.] słońca. Pamiętam, że [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] nie chciałem wracać do domu.',
  'Na dużej przerwie w szkolnej szatni panował wielki [chałas|hałas|Wyraz „hałas” piszemy przez „h” – trzeba go zapamiętać.]. Jakiś [huligan|chuligan|Wyraz „chuligan” piszemy przez „ch” – trzeba go zapamiętać.] schował plecak mojego kolegi, a cała klasa zaczęła go szukać. Nauczyciel [niewiedział|nie wiedział|„Nie” z czasownikami piszemy osobno.], kto to zrobił. Dopiero po chwili [wruciła|wróciła|Wymiana ó : o (wracać), więc piszemy „ó”.] cisza, a plecak znalazł się na korytarzu. Wszyscy byli [nie zadowoleni|niezadowoleni|Z przymiotnikami „nie” piszemy łącznie: niezadowolony.] z takiego żartu.',
];
const DICTATION_TIER4: string[] = [
  'Moja babcia mieszka na wsi i co roku jeździmy do niej na wakacje. Rano budzi mnie zapach świeżego [chlepa|chleba|Chleb – chleba: w pokrewnym wyrazie słychać „b”.], który babcia piecze w starym piecu. Po śniadaniu idę z dziadkiem do lasu na [gżyby|grzyby|Po g piszemy „rz”: grzyb.]. Dziadek zawsze powtarza, że [niewolno|nie wolno|Wyrażenie „nie wolno” piszemy osobno.] zrywać nieznanych grzybów ani deptać mrówek. Wieczorem siedzimy na ławce przed domem i słuchamy [rzab|żab|„Ż” w wyrazie „żaba” jest niewymienne – trzeba je zapamiętać.] z pobliskiego stawu. [Wogóle|W ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie chce mi się wracać do miasta, [dla tego|dlatego|„Dlatego” piszemy łącznie.] już teraz czekam na kolejne lato.',
  'W zeszłym [wżeśniu|wrześniu|Po w piszemy „rz”: wrzesień.] pojechaliśmy całą klasą na wycieczkę do Krakowa. Mój [pżyjaciel|przyjaciel|Po p, b, t, d, k, g, ch, w, j piszemy „rz”.] Michał [niemógł|nie mógł|„Nie” z czasownikami piszemy osobno.] z nami jechać, bo zachorował, więc zwiedzaliśmy bez niego. Przewodnik opowiedział nam legendę o smoku wawelskim i pokazał jaskinię, w której podobno mieszkał. Potem obejrzeliśmy [zachud|zachód|Wymiana ó : o (zachody), więc piszemy „ó”.] słońca nad Wisłą, a wieczorem zjedliśmy [nie smaczną|niesmaczną|Z przymiotnikami „nie” piszemy łącznie: niesmaczny.] kolację w schronisku. Mimo to [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] było wspaniale i wszyscy chcą tam kiedyś wrócić.',
  'Na naszym osiedlu otwarto nowy park. Są w nim ścieżki rowerowe, plac zabaw i duży [stuł|stół|Wymiana ó : o (stoły), więc piszemy „ó”.] do gry w szachy. Wczoraj przyszedł tam jakiś [huligan|chuligan|Wyraz „chuligan” piszemy przez „ch” – trzeba go zapamiętać.] i zaczął rzucać kamieniami w kaczki na stawie. Na szczęście zauważył go pan woźny, który [niepozwolił|nie pozwolił|„Nie” z czasownikami piszemy osobno.] mu dalej psuć zabawy. Dzieci [wruciły|wróciły|Wymiana ó : o (wracać), więc piszemy „ó”.] na plac zabaw i znowu zaczęły się śmiać. [Żeczywiście|Rzeczywiście|Wyraz pokrewny: rzecz, więc piszemy „rz”.] park jest teraz najładniejszym miejscem w okolicy, [dla tego|dlatego|„Dlatego” piszemy łącznie.] chodzę tam codziennie.',
];

/** Poziomy 1–4: coraz dłuższe teksty (3, 4, 5 i 6 błędów). */
export const DICTATION_TIERS: ErrorHuntConfig['texts'][] = [
  DICTATION_TEXTS,
  DICTATION_TIER2,
  DICTATION_TIER3,
  DICTATION_TIER4,
].map((tier, ti) => tier.map((markup, i) => parseDictationText(`pl_d${ti + 1}_${i + 1}`, markup)));

/** Runda: po jednym losowym tekście z każdego poziomu, od najkrótszego do najdłuższego. */
export function buildDictationConfig(rng: () => number = Math.random): ErrorHuntConfig {
  return { texts: DICTATION_TIERS.map((tier) => shuffleItems(tier, rng)[0]) };
}

// Oś czasu: pozycje w poprawnej kolejności chronologicznej [nazwa, autor lub przykład, data].
// Daty wydania i granice epok wymagają przeglądu polonisty (najmniej pewne: Artysta, Szkoła latania).
type TimelineItem = [name: string, note: string, when: string];
const WORKS = {
  treny: ['Treny', 'Jan Kochanowski', '1580'],
  dziady: ['Dziady cz. II', 'Adam Mickiewicz', '1823'],
  tadeusz: ['Pan Tadeusz', 'Adam Mickiewicz', '1834'],
  zemsta: ['Zemsta', 'Aleksander Fredro', '1834'],
  balladyna: ['Balladyna', 'Juliusz Słowacki', '1839'],
  wigilijna: ['Opowieść wigilijna', 'Charles Dickens', '1843'],
  chlopcy: ['Chłopcy z Placu Broni', 'Ferenc Molnár', '1906'],
  mity: ['Mitologia', 'Jan Parandowski', '1924'],
  hobbit: ['Hobbit', 'J.R.R. Tolkien', '1937'],
  kamienie: ['Kamienie na szaniec', 'Aleksander Kamiński', '1943'],
  ksiaze: ['Mały Książę', 'Antoine de Saint-Exupéry', '1943'],
  artysta: ['Artysta', 'Sławomir Mrożek', '1957'],
  latania: ['Szkoła latania', 'Janusz Christa', '1972'],
} satisfies Record<string, TimelineItem>;
const EPOCHS = {
  starozytnosc: ['Starożytność', 'mity greckie', 'do V w.'],
  sredniowiecze: ['Średniowiecze', 'Bogurodzica', 'V–XV w.'],
  renesans: ['Renesans', 'Kochanowski', 'XVI w.'],
  barok: ['Barok', 'Morsztyn', 'XVII w.'],
  oswiecenie: ['Oświecenie', 'Krasicki', 'XVIII w.'],
  romantyzm: ['Romantyzm', 'Mickiewicz, Słowacki', '1822–1863'],
  pozytywizm: ['Pozytywizm', 'Prus', '1863–1890'],
  mlodaPolska: ['Młoda Polska', 'Wyspiański', '1890–1918'],
  dwudziestolecie: ['Dwudziestolecie międzywojenne', 'Tuwim', '1918–1939'],
} satisfies Record<string, TimelineItem>;

const P_LEKTURY = 'Ułóż lektury od najstarszej do najnowszej.';
const P_EPOKI = 'Ułóż epoki literackie od najstarszej do najnowszej.';
// ticks: orientacyjne znaczniki osi (od góry), nie są odpowiedzią.
const TIMELINE_PUZZLES: Array<{ prompt: string; ticks: string[]; items: TimelineItem[] }> = [
  { prompt: P_LEKTURY, ticks: ['1500', '1650', '1800', '1900'], items: [WORKS.treny, WORKS.dziady, WORKS.tadeusz, WORKS.balladyna, WORKS.wigilijna] },
  { prompt: P_LEKTURY, ticks: ['1800', '1850', '1900', '1950'], items: [WORKS.wigilijna, WORKS.chlopcy, WORKS.mity, WORKS.hobbit, WORKS.kamienie] },
  { prompt: P_LEKTURY, ticks: ['1800', '1900', '2000'], items: [WORKS.tadeusz, WORKS.chlopcy, WORKS.hobbit, WORKS.ksiaze, WORKS.latania] },
  { prompt: P_LEKTURY, ticks: ['1500', '1650', '1800', '1950'], items: [WORKS.treny, WORKS.zemsta, WORKS.wigilijna, WORKS.mity] },
  { prompt: P_LEKTURY, ticks: ['1800', '1900', '2000'], items: [WORKS.balladyna, WORKS.chlopcy, WORKS.hobbit, WORKS.kamienie, WORKS.latania] },
  { prompt: P_LEKTURY, ticks: ['1800', '1900', '2000'], items: [WORKS.zemsta, WORKS.wigilijna, WORKS.mity, WORKS.kamienie, WORKS.artysta] },
  { prompt: P_EPOKI, ticks: ['VIII w. p.n.e.', 'V w.', 'XV w.', 'XVIII w.'], items: [EPOCHS.starozytnosc, EPOCHS.sredniowiecze, EPOCHS.renesans, EPOCHS.barok, EPOCHS.oswiecenie] },
  { prompt: P_EPOKI, ticks: ['V w.', 'XV w.', 'XVIII w.', 'XIX w.'], items: [EPOCHS.sredniowiecze, EPOCHS.renesans, EPOCHS.oswiecenie, EPOCHS.romantyzm] },
  { prompt: P_EPOKI, ticks: ['XVIII w.', 'XIX w.', 'XX w.'], items: [EPOCHS.oswiecenie, EPOCHS.romantyzm, EPOCHS.pozytywizm, EPOCHS.mlodaPolska, EPOCHS.dwudziestolecie] },
  { prompt: P_EPOKI, ticks: ['XV w.', 'XVII w.', 'XIX w.', 'XX w.'], items: [EPOCHS.renesans, EPOCHS.oswiecenie, EPOCHS.pozytywizm, EPOCHS.dwudziestolecie] },
];

export const TIMELINE_POOL: StepBuilderConfig[] = TIMELINE_PUZZLES.map(({ prompt, ticks, items }, p) => ({
  prompt,
  axis: { ticks },
  steps: items.map(([name, note, when], i) => ({ id: `pl_t${p + 1}_${i}`, content: t(`${name} — ${note}`), year: when })),
  explanation: `Poprawna kolejność: ${items.map(([name, , when]) => `${name} (${when})`).join(' → ')}.`,
}));

export function buildTimelineConfig(rng: () => number = Math.random): StepBuilderConfig {
  return shuffleItems(TIMELINE_POOL, rng)[0];
}

// Dopasuj pary: runda to jedna kategoria (etykiety w obrębie kategorii są unikalne,
// bo silnik łączy po id pary). Wymaga przeglądu polonisty i anglisty.
type PairRow = [left: string, right: string, explanation: string];
type PairCategory = { prompt: string; rows: PairRow[] };
const synonyms = (rows: Array<[string, string]>): PairRow[] =>
  rows.map(([a, b]) => [a, b, `„${a}” i „${b}” znaczą prawie to samo.`]);
const antonyms = (rows: Array<[string, string]>): PairRow[] =>
  rows.map(([a, b]) => [a, b, `${a} – ${b}: to przeciwieństwa.`]);
const pastSimple = (rows: Array<[string, string, string]>): PairRow[] =>
  rows.map(([v, p, pp]) => [v, p, `Czasownik nieregularny: ${v} – ${p} – ${pp}.`]);

export const LANGUAGE_PAIR_CATEGORIES: Record<LanguageSubject, PairCategory[]> = {
  polish: [
    {
      prompt: 'Połącz lekturę z jej autorem.',
      rows: [
        ['Pan Tadeusz', 'Adam Mickiewicz', 'Epopeja narodowa Adama Mickiewicza.'],
        ['Zemsta', 'Aleksander Fredro', 'Komedia Aleksandra Fredry o sporze Cześnika z Rejentem.'],
        ['Kamienie na szaniec', 'Aleksander Kamiński', 'Książka Aleksandra Kamińskiego o harcerzach z Szarych Szeregów.'],
        ['Balladyna', 'Juliusz Słowacki', 'Tragedia romantyczna Juliusza Słowackiego.'],
        ['Treny', 'Jan Kochanowski', 'Cykl żałobny Jana Kochanowskiego po śmierci córki.'],
        ['Artysta', 'Sławomir Mrożek', 'Groteskowe opowiadanie Sławomira Mrożka.'],
        ['Mały Książę', 'Antoine de Saint-Exupéry', 'Powiastka filozoficzna Antoine’a de Saint-Exupéry’ego.'],
        ['Opowieść wigilijna', 'Charles Dickens', 'Opowiadanie Charlesa Dickensa o przemianie Scrooge’a.'],
      ],
    },
    {
      prompt: 'Połącz frazeologizm z jego znaczeniem.',
      rows: [
        ['mieć węża w kieszeni', 'być skąpym', 'Ktoś nie chce wydawać pieniędzy.'],
        ['rzucać słowa na wiatr', 'mówić bez pokrycia', 'Obiecywać coś i nie dotrzymywać słowa.'],
        ['łapać byka za rogi', 'działać odważnie', 'Podejmować się trudnej sprawy bez wahania.'],
        ['wpaść jak śliwka w kompot', 'znaleźć się w kłopocie', 'Trafić w nieprzyjemną sytuację.'],
        ['mieć muchy w nosie', 'być w złym humorze', 'Być kapryśnym i niezadowolonym.'],
        ['kłaść kawę na ławę', 'mówić wprost', 'Powiedzieć coś jasno, bez owijania w bawełnę.'],
        ['bujać w obłokach', 'marzyć', 'Oderwać się od rzeczywistości.'],
        ['wziąć nogi za pas', 'uciec', 'Szybko uciekać.'],
      ],
    },
    {
      prompt: 'Połącz wyraz z jego synonimem.',
      rows: synonyms([
        ['szybki', 'prędki'],
        ['duży', 'wielki'],
        ['smutny', 'przygnębiony'],
        ['odważny', 'dzielny'],
        ['mądry', 'rozumny'],
        ['piękny', 'urodziwy'],
        ['zmęczony', 'znużony'],
        ['wróg', 'przeciwnik'],
      ]),
    },
  ],
  english: [
    {
      prompt: 'Połącz angielskie słowo z polskim znaczeniem.',
      rows: [
        ['library', 'biblioteka', 'Uwaga: to nie jest „księgarnia” (bookshop).'],
        ['borrow', 'pożyczyć od kogoś', 'I borrow a pen from you.'],
        ['lend', 'pożyczyć komuś', 'I lend a pen to you.'],
        ['actually', 'w rzeczywistości', 'Fałszywy przyjaciel: nie znaczy „aktualnie”.'],
        ['eventually', 'w końcu', 'Fałszywy przyjaciel: nie znaczy „ewentualnie”.'],
        ['sensible', 'rozsądny', 'Fałszywy przyjaciel: „wrażliwy” to sensitive.'],
        ['recipe', 'przepis kulinarny', 'Fałszywy przyjaciel: „recepta” to prescription.'],
        ['sympathy', 'współczucie', 'Fałszywy przyjaciel: „sympatia” to raczej liking.'],
      ],
    },
    {
      prompt: 'Połącz czasownik z jego formą Past Simple.',
      rows: pastSimple([
        ['go', 'went', 'gone'],
        ['buy', 'bought', 'bought'],
        ['write', 'wrote', 'written'],
        ['see', 'saw', 'seen'],
        ['take', 'took', 'taken'],
        ['eat', 'ate', 'eaten'],
        ['swim', 'swam', 'swum'],
        ['bring', 'brought', 'brought'],
      ]),
    },
    {
      prompt: 'Połącz przymiotnik z jego przeciwieństwem.',
      rows: antonyms([
        ['cheap', 'expensive'],
        ['hot', 'cold'],
        ['early', 'late'],
        ['heavy', 'light'],
        ['strong', 'weak'],
        ['clean', 'dirty'],
        ['empty', 'full'],
        ['easy', 'difficult'],
      ]),
    },
  ],
};

export function buildPairsConfig(
  subject: LanguageSubject,
  rng: () => number = Math.random
): PairConnectConfig {
  const categories = LANGUAGE_PAIR_CATEGORIES[subject];
  const ci = Math.min(categories.length - 1, Math.floor(rng() * categories.length));
  return {
    checkMode: 'instant',
    prompt: categories[ci].prompt,
    pairs: shuffleItems(categories[ci].rows, rng)
      .slice(0, 6)
      .map(([left, right, explanation], i) => ({
        id: `${subject}_pc${ci}_${i}_${left}`,
        left: t(left),
        right: t(right),
        explanation,
      })),
  };
}

export function buildLanguageMemoryConfig(
  subject: LanguageSubject,
  rng: () => number = Math.random
): MemoryMatchConfig {
  return {
    gridPreset: '3x4',
    showTimer: true,
    pairs: shuffleItems(LANGUAGE_MEMORY_PAIRS[subject], rng).slice(0, 6),
  };
}

export function buildLanguageBlitzConfig(
  subject: LanguageSubject,
  rng: () => number = Math.random
): SpeedSwipeConfig {
  return {
    secondsLimit: 60,
    cards: shuffleItems(LANGUAGE_BLITZ_CARDS[subject], rng).slice(0, 10),
  };
}

const LABEL: Record<LanguageSubject, string> = {
  polish: 'z polskiego',
  english: 'z angielskiego',
};

const SURFER_DESCRIPTION: Record<LanguageSubject, string> = {
  polish:
    'Biegnij po książkach i piórach, a w bramkach wybieraj poprawną pisownię, część mowy albo lekturę.',
  english:
    'Biegnij po walizkach i flagach Londynu, a w bramkach wybieraj poprawne słowo lub formę gramatyczną.',
};

export interface LanguageGames {
  surfer: SurferGame;
  memory: MemoryGame;
  blitz: BlitzGame;
  pairs: PairsGame;
  /** Tylko polski: Dyktando błędów. */
  dictation: DictationGame | null;
  /** Tylko polski: Oś czasu lektur i epok. */
  timeline: TimelineGame | null;
}

export function getLanguageGames(subject: LanguageSubject): LanguageGames {
  return {
    surfer: {
      ...LUMI_MATH_SURFER_GAME,
      subjectId: subject,
      shortDescription: SURFER_DESCRIPTION[subject],
      chapterIds: [],
      config: {
        ...LUMI_MATH_SURFER_GAME.config,
        poolVersion: `${SURFER_POOL_VERSION}:${subject}`,
      },
    },
    memory: {
      id: `game_memory_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Memory polonisty' : 'English Memory',
      shortDescription: `Odsłaniaj pary kart i łącz pojęcia, słówka oraz formy ${LABEL[subject]}.`,
      chapterIds: [],
      engineType: 'memory_match',
      config: buildLanguageMemoryConfig(subject),
    },
    blitz: {
      id: `game_blitz_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Błyskawica polska' : 'English Blitz',
      shortDescription: `Szybkie decyzje ${LABEL[subject]} na czas — 10 pytań w 60 sekund.`,
      chapterIds: [],
      engineType: 'speed_swipe',
      config: buildLanguageBlitzConfig(subject),
    },
    pairs: {
      id: `game_pairs_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Pary polonisty' : 'English Pairs',
      shortDescription: `Łącz w pary lektury, frazeologizmy, słówka i formy ${LABEL[subject]}.`,
      chapterIds: [],
      engineType: 'pair_connect',
      config: buildPairsConfig(subject),
    },
    dictation:
      subject === 'polish'
        ? {
            id: 'game_dictation_polish',
            subjectId: 'polish',
            name: 'Dyktando błędów',
            shortDescription: 'Znajdź błędy ortograficzne w tekstach, które z każdym kolejnym robią się dłuższe, i poznaj reguły — 4 teksty, 18 błędów.',
            chapterIds: [],
            engineType: 'error_hunt',
            config: buildDictationConfig(),
          }
        : null,
    timeline:
      subject === 'polish'
        ? {
            id: 'game_timeline_polish',
            subjectId: 'polish',
            name: 'Oś czasu',
            shortDescription: 'Ułóż lektury albo epoki literackie w kolejności chronologicznej.',
            chapterIds: [],
            engineType: 'step_builder',
            config: buildTimelineConfig(),
          }
        : null,
  };
}
