// src/data/games/errorHuntTexts.ts
// Treści i budowanie rundy „Dyktanda błędów” / „Error Hunt”: polski i angielski, dwa tryby
// (ortografia / gramatyka oraz interpunkcja). Każdy tryb ma 4 poziomy długości: poziom N ma
// dokładnie N+2 błędów (3, 4, 5, 6), a runda to po jednym losowym tekście z poziomu.
//
// Zapis tekstu: błędny wyraz to [błędnie|poprawnie|reguła]; wszystko, co stoi tuż za nawiasem
// (np. przecinek), zostaje dopięte do obu wersji. Reguła zaczynająca się od „#” to klucz z RULES.
// W trybie interpunkcji błąd dotyczy znaku PO wyrazie: [wie|wie,|#ze] = brakuje przecinka,
// [brat,|brat|#podm] = przecinek jest niepotrzebny. Wymaga przeglądu polonisty i anglisty.

import type { ErrorHuntConfig, GameDifficulty } from '../../types/games';
import type { SubjectId } from '../../types/domain';
import { shuffleItems } from './shuffle';

type HuntText = ErrorHuntConfig['texts'][number];
type HuntSubject = Exclude<SubjectId, 'math'>;

const RULES: Record<string, string> = {
  // Polski: interpunkcja
  '#ze': 'Przed „że” stawiamy przecinek: zdanie podrzędne oddzielamy przecinkiem.',
  '#ktory': 'Przed „który, która, które” stawiamy przecinek: zdanie podrzędne oddzielamy przecinkiem.',
  '#ktory2': 'Zdanie podrzędne wtrącone w środek zdania zamykamy drugim przecinkiem.',
  '#ale': 'Przed „ale”, „lecz” stawiamy przecinek: łączą zdania przeciwstawne.',
  '#bo': 'Przed „bo”, „ponieważ” stawiamy przecinek: zaczynają zdanie podrzędne przyczynowe.',
  '#wiec': 'Przed „więc” stawiamy przecinek: zaczyna zdanie wynikowe.',
  '#zeby': 'Przed „żeby”, „aby” stawiamy przecinek: zaczynają zdanie podrzędne.',
  '#gdzie': 'Przed „gdzie” stawiamy przecinek: zaczyna zdanie podrzędne.',
  '#czy': 'W pytaniu zależnym przed „czy” stawiamy przecinek: Nie wiem, czy przyjdzie.',
  '#a': 'Przed „a” zestawiającym dwa zdania stawiamy przecinek.',
  '#podrz': 'Zdanie podrzędne stojące przed zdaniem głównym (Kiedy…, Gdy…, Jeśli…) kończymy przecinkiem.',
  '#wyl': 'Wyliczane wyrazy oddzielamy przecinkami; przecinka nie stawiamy tylko przed „i”.',
  '#wol': 'Zwrot do osoby (wołacz) oddzielamy przecinkiem.',
  '#podm': 'Podmiotu nie oddzielamy przecinkiem od orzeczenia.',
  '#i': 'Przed „i”, „oraz”, „lub” łączącym równorzędne wyrazy lub części zdania z tym samym podmiotem nie stawiamy przecinka.',
  '#poze': 'Po „że” nie stawiamy przecinka: zdanie podrzędne zaczyna się od „że”.',
  // Angielski: interpunkcja
  '#apos': 'W skróconych formach apostrof zastępuje brakującą literę: don\'t = do not, I\'m = I am.',
  '#poss': 'Przynależność w liczbie pojedynczej oznaczamy końcówką „\'s” (Tom\'s bike). W regularnej liczbie mnogiej dodajemy sam apostrof po końcowym „s” (students\' books).',
  '#plural': 'Samą liczbę mnogą tworzymy bez apostrofu (pencils). Apostrof po „s” oznacza przynależność (students\' books).',
  '#its': '„its” (bez apostrofu) = jego/jej, a „it\'s” = it is.',
  '#elist': 'Elementy wyliczenia oddzielamy przecinkami (przed „and” zwykle go nie ma).',
  '#eq': 'Pytanie kończymy znakiem zapytania.',
  '#edot': 'Zdanie oznajmujące kończymy kropką.',
  '#eVoc': 'Zwrot do osoby na początku zdania oddzielamy przecinkiem: Tom, do you like rain?',
  '#ethat': 'Przed „that” w zdaniu z „think” lub „say” nie stawiamy przecinka.',
  '#eand': 'Przed „and” łączącym dwa proste wyrazy nie stawiamy przecinka.',
  // Angielski: gramatyka
  '#e3s': 'W Present Simple po he/she/it dodajemy -s: he lives, she goes.',
  '#ecomp': 'Krótkie przymiotniki i przysłówki (tall, fast) w stopniu wyższym mają końcówkę -er: taller, faster – bez „more”.',
  '#edid': 'Po did / didn\'t czasownik jest w formie podstawowej: didn\'t go.',
};

const ERROR_MARK = /\[([^\]|]+)\|([^\]|]+)\|([^\]]+)\](\S*)|\S+/g;

/** Zamienia zapis z nawiasami na tokeny; wyrazy bez nawiasu są poprawne. */
export function parseDictationText(id: string, markup: string): HuntText {
  const tokens = [...markup.matchAll(ERROR_MARK)].map((m, i) => {
    const tokenId = `${id}_${i}`;
    if (m[1] === undefined) return { id: tokenId, text: m[0] };
    const tail = m[4] ?? '';
    const rule = m[3].startsWith('#') ? RULES[m[3]] : m[3];
    if (!rule) throw new Error(`Nieznana reguła ${m[3]} w tekście ${id}`);
    return { id: tokenId, text: m[1] + tail, error: { correct: m[2] + tail, rule } };
  });
  return { id, tokens };
}

const parseTiers = (prefix: string, tiers: string[][]): HuntText[][] =>
  tiers.map((tier, ti) => tier.map((markup, i) => parseDictationText(`${prefix}${ti + 1}_${i + 1}`, markup)));

// ---------------------------------------------------------------------------
// Polski, ortografia (teksty z pierwszej wersji gry; poziomy 2–4 uzupełnione o dodatkowe)
// ---------------------------------------------------------------------------
const PL_SPELL_T1: string[] = [
  'Na [stuł|stół|Wymiana ó : o (stoły), więc piszemy „ó”.] w kuchni leżał świeży [chlep|chleb|Chleb – chleba: w pokrewnym wyrazie słychać „b”.]. Mama [niemogła|nie mogła|„Nie” z czasownikami piszemy osobno.] się doczekać obiadu.',
  'Latem kąpaliśmy się w [możu|morzu|Wymiana rz : r (morski), więc piszemy „rz”.]. Na brzegu siedziała [rzaba|żaba|„Ż” w wyrazie „żaba” jest niewymienne – trzeba je zapamiętać.], ale [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] się jej nie baliśmy.',
  'Mój [pżyjaciel|przyjaciel|Po p, b, t, d, k, g, ch, w, j piszemy „rz”.] ma nową [chulajnogę|hulajnogę|Wyraz „hulajnoga” piszemy przez „h” – trzeba go zapamiętać.]. Jazda na niej jest [nie bezpieczna|niebezpieczna|Z przymiotnikami „nie” piszemy łącznie: niebezpieczna.], jeśli nie ma się kasku.',
  'We [wżeśniu|wrześniu|Po w piszemy „rz”: wrzesień.] wracamy do szkoły. Na lekcji siedzę na [kżeśle|krześle|Po k piszemy „rz”: krzesło.], a po szkole kupuję [ogurki|ogórki|„Ó” w wyrazie „ogórek” jest niewymienne – trzeba je zapamiętać.] na kolację.',
  'Dziadek miał stary [wuz|wóz|Wymiana ó : o (wozy), więc piszemy „ó”.] i [niemiał|nie miał|„Nie” z czasownikami piszemy osobno.] samochodu. Opowiadał, że [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] lubił te podróże.',
  'Przed szkołą stał [huligan|chuligan|Wyraz „chuligan” piszemy przez „ch” – trzeba go zapamiętać.]. Straszył dzieci, ale [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie zwracałem na niego uwagi, bo [nielubię|nie lubię|„Nie” z czasownikami piszemy osobno.] kłótni.',
  'Do [sznórka|sznurka|Wyraz pokrewny: sznur, więc piszemy „u”.] przywiązałem klucz. Pogoda [żeczywiście|rzeczywiście|Wyraz pokrewny: rzecz, więc piszemy „rz”.] była [nie ładna|nieładna|Z przymiotnikami „nie” piszemy łącznie: nieładna.], ale humor nam dopisał.',
  'Mój brat [niechce|nie chce|„Nie” z czasownikami piszemy osobno.] jeść [nie smacznej|niesmacznej|Z przymiotnikami „nie” piszemy łącznie: niesmaczny.] zupy, więc dostał [kanapke|kanapkę|Biernik (co?): kanapkę – końcówka „-ę”.].',
  'Idę z [koleżankom|koleżanką|Narzędnik (z kim?): z koleżanką – końcówka „-ą”.] do biblioteki. Pożyczę [książke|książkę|Biernik (co?): książkę – końcówka „-ę”.], bo [niemam|nie mam|„Nie” z czasownikami piszemy osobno.] co czytać.',
  'W lesie rosły [gżyby|grzyby|Po g piszemy „rz”: grzyb.]. Na liściu siedział [hrząszcz|chrząszcz|Wyraz „chrząszcz” piszemy przez „ch” – trzeba go zapamiętać.]. Zatrzymaliśmy się, [dla tego|dlatego|„Dlatego” piszemy łącznie.] wróciliśmy późno.',
  'Wczoraj [wruciłem|wróciłem|Wymiana ó : a (wrócić – wracać), więc piszemy „ó”.] ze szkoły i zjadłem [nie smaczny|niesmaczny|Z przymiotnikami „nie” piszemy łącznie: niesmaczny.] obiad. [Na prawdę|Naprawdę|Przysłówek „naprawdę” piszemy łącznie.] byłem głodny.',
  'W zoo zobaczyłem [rzółwia|żółwia|Wyraz „żółw” piszemy przez „ż” – trzeba go zapamiętać.]. Pani [niepowiedziała|nie powiedziała|„Nie” z czasownikami piszemy osobno.], jak długo żyje, ale [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] bardzo mnie to zaciekawiło.',
];
const PL_SPELL_T2: string[] = [
  'W sobotę pojechaliśmy całą klasą do lasu. Nauczycielka [niepozwoliła|nie pozwoliła|„Nie” z czasownikami piszemy osobno.] nam oddalać się od grupy. Po drodze zbieraliśmy grzyby i oglądaliśmy [hrząszcze|chrząszcze|Wyraz „chrząszcz” piszemy przez „ch” – trzeba go zapamiętać.]. Pogoda była [nie ładna|nieładna|Z przymiotnikami „nie” piszemy łącznie: nieładna.], ale [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nam to nie przeszkadzało.',
  'We [wżeśniu|wrześniu|Po w piszemy „rz”: wrzesień.] zaczęliśmy nowy rok szkolny. Siedzę teraz na [kżeśle|krześle|Po k piszemy „rz”: krzesło.] w pierwszej ławce, bo nauczycielka [niechce|nie chce|„Nie” z czasownikami piszemy osobno.], żebym rozmawiał z kolegami. Na przerwach gramy w piłkę, a po lekcjach [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie mam czasu na nudę.',
  'Babcia upiekła pyszny [chlep|chleb|Chleb – chleba: w pokrewnym wyrazie słychać „b”.]. Postawiła go na [stuł|stół|Wymiana ó : o (stoły), więc piszemy „ó”.] obok [ogurków|ogórków|„Ó” w wyrazie „ogórek” jest niewymienne – trzeba je zapamiętać.] i pomidorów. Dziadek [niezdążył|nie zdążył|„Nie” z czasownikami piszemy osobno.] jeszcze wrócić z pola, więc zjedliśmy kolację bez niego i zostawiliśmy mu największy kawałek.',
];
const PL_SPELL_T3: string[] = [
  'Wczoraj po lekcjach poszedłem z [koleżankom|koleżanką|Narzędnik (z kim?): z koleżanką – końcówka „-ą”.] do biblioteki. Chciałem pożyczyć [książke|książkę|Biernik (co?): książkę – końcówka „-ę”.] o zwierzętach, bo [niemam|nie mam|„Nie” z czasownikami piszemy osobno.] w domu nic ciekawego do czytania. Pani bibliotekarka pokazała nam grubą encyklopedię, w której opisano nawet [rzółwie|żółwie|Wyraz „żółw” piszemy przez „ż” – trzeba go zapamiętać.] i węże. Lektura była tak ciekawa, że [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie zauważyłem, kiedy zrobiło się późno. Wracałem do domu szybko, ale byłem bardzo szczęśliwy.',
  'Latem pojechaliśmy z rodzicami nad Bałtyk. Codziennie kąpaliśmy się w [możu|morzu|Wymiana rz : r (morski), więc piszemy „rz”.] i budowaliśmy zamki z piasku. Tata kupił nam [nie smaczne|niesmaczne|Z przymiotnikami „nie” piszemy łącznie: niesmaczny.] lody, więc mama [niechciała|nie chciała|„Nie” z czasownikami piszemy osobno.] ich jeść. Wieczorem siadaliśmy na plaży i oglądaliśmy [zachud|zachód|Wymiana ó : o (zachody), więc piszemy „ó”.] słońca. Pamiętam, że [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] nie chciałem wracać do domu.',
  'Na dużej przerwie w szkolnej szatni panował wielki [chałas|hałas|Wyraz „hałas” piszemy przez „h” – trzeba go zapamiętać.]. Jakiś [huligan|chuligan|Wyraz „chuligan” piszemy przez „ch” – trzeba go zapamiętać.] schował plecak mojego kolegi, a cała klasa zaczęła go szukać. Nauczyciel [niewiedział|nie wiedział|„Nie” z czasownikami piszemy osobno.], kto to zrobił. Dopiero po chwili [wruciła|wróciła|Wymiana ó : a (wrócić – wracać), więc piszemy „ó”.] cisza, a plecak znalazł się na korytarzu. Wszyscy byli [nie zadowoleni|niezadowoleni|Z przymiotnikami „nie” piszemy łącznie: niezadowolony.] z takiego żartu.',
];
const PL_SPELL_T4: string[] = [
  'Moja babcia mieszka na wsi i co roku jeździmy do niej na wakacje. Rano budzi mnie zapach świeżego [chlepa|chleba|Chleb – chleba: w pokrewnym wyrazie słychać „b”.], który babcia piecze w starym piecu. Po śniadaniu idę z dziadkiem do lasu na [gżyby|grzyby|Po g piszemy „rz”: grzyb.]. Dziadek zawsze powtarza, że [niewolno|nie wolno|Wyrażenie „nie wolno” piszemy osobno.] zrywać nieznanych grzybów ani deptać mrówek. Wieczorem siedzimy na ławce przed domem i słuchamy [rzab|żab|„Ż” w wyrazie „żaba” jest niewymienne – trzeba je zapamiętać.] z pobliskiego stawu. [Wogóle|W ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie chce mi się wracać do miasta, [dla tego|dlatego|„Dlatego” piszemy łącznie.] już teraz czekam na kolejne lato.',
  'W zeszłym [wżeśniu|wrześniu|Po w piszemy „rz”: wrzesień.] pojechaliśmy całą klasą na wycieczkę do Krakowa. Mój [pżyjaciel|przyjaciel|Po p, b, t, d, k, g, ch, w, j piszemy „rz”.] Michał [niemógł|nie mógł|„Nie” z czasownikami piszemy osobno.] z nami jechać, bo zachorował, więc zwiedzaliśmy bez niego. Przewodnik opowiedział nam legendę o smoku wawelskim i pokazał jaskinię, w której podobno mieszkał. Potem obejrzeliśmy [zachud|zachód|Wymiana ó : o (zachody), więc piszemy „ó”.] słońca nad Wisłą, a wieczorem zjedliśmy [nie smaczną|niesmaczną|Z przymiotnikami „nie” piszemy łącznie: niesmaczny.] kolację w schronisku. Mimo to [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] było wspaniale i wszyscy chcą tam kiedyś wrócić.',
  'Na naszym osiedlu otwarto nowy park. Są w nim ścieżki rowerowe, plac zabaw i duży [stuł|stół|Wymiana ó : o (stoły), więc piszemy „ó”.] do gry w szachy. Wczoraj przyszedł tam jakiś [huligan|chuligan|Wyraz „chuligan” piszemy przez „ch” – trzeba go zapamiętać.] i zaczął rzucać kamieniami w kaczki na stawie. Na szczęście zauważył go pan woźny, który [niepozwolił|nie pozwolił|„Nie” z czasownikami piszemy osobno.] mu dalej psuć zabawy. Dzieci [wruciły|wróciły|Wymiana ó : a (wrócić – wracać), więc piszemy „ó”.] na plac zabaw i znowu zaczęły się śmiać. [Żeczywiście|Rzeczywiście|Wyraz pokrewny: rzecz, więc piszemy „rz”.] park jest teraz najładniejszym miejscem w okolicy, [dla tego|dlatego|„Dlatego” piszemy łącznie.] chodzę tam codziennie.',
];

// Dodatkowe teksty polskiej ortografii (poziomy 2–4), żeby runda nie powtarzała się co kilka gier.
const PL_SPELL_X2: string[] = [
  'Wczoraj [wruciłem|wróciłem|Wymiana ó : a (wrócić – wracać), więc piszemy „ó”.] ze szkoły bardzo zmęczony. Mama podała mi gorący [rosuł|rosół|Wymiana ó : o (rosoły), więc piszemy „ó”.], ale [niechciałem|nie chciałem|„Nie” z czasownikami piszemy osobno.] go jeść. Poszedłem do pokoju i długo patrzyłem przez okno na deszcz. [Dla tego|Dlatego|„Dlatego” piszemy łącznie.] lekcje odrobiłem dopiero wieczorem.',
  'Nasz [pokuj|pokój|Wymiana ó : o (pokoje), więc piszemy „ó”.] jest [nie daleko|niedaleko|Z przysłówkami od przymiotników „nie” piszemy łącznie: niedaleko.] od kuchni. Mieszkam tam z młodszym bratem, a [odrazu|od razu|Wyrażenie „od razu” piszemy rozdzielnie.] po przebudzeniu otwieramy okno. Brat jest bardzo energiczny, więc [poprostu|po prostu|Wyrażenie „po prostu” piszemy rozdzielnie.] wstaję razem z nim.',
  'Za naszym domem jest duży [ogrud|ogród|Wymiana ó : o (ogrody), więc piszemy „ó”.]. Rosną tam [rzółte|żółte|Wyraz „żółty” piszemy przez „ż” – trzeba go zapamiętać.] tulipany i białe stokrotki. Babcia [niechce|nie chce|„Nie” z czasownikami piszemy osobno.] ich zrywać, [dla tego|dlatego|„Dlatego” piszemy łącznie.] kwiaty stoją w ogrodzie przez całe lato.',
];
const PL_SPELL_X3: string[] = [
  'W sobotę wybraliśmy się całą klasą do muzeum. Pani przewodniczka [niemogła|nie mogła|„Nie” z czasownikami piszemy osobno.] nas zgubić w tłumie, bo wszyscy mieliśmy [rzółte|żółte|Wyraz „żółty” piszemy przez „ż” – trzeba go zapamiętać.] czapki. [W krótce|Wkrótce|Wyraz „wkrótce” piszemy łącznie.] opowiedziała nam o dawnych wynalazkach i pokazała stary [pokuj|pokój|Wymiana ó : o (pokoje), więc piszemy „ó”.], w którym kiedyś mieszkał właściciel. [Pozatym|Poza tym|Wyrażenie „poza tym” piszemy rozdzielnie.] zwiedziliśmy wystawę starych zegarów. Wróciłem do domu zadowolony i pełen wrażeń.',
  'Zimą w naszym mieście jest często duży [mrus|mróz|Wymiana ó : o (mrozy), więc piszemy „ó”.]. Wtedy [nielubię|nie lubię|„Nie” z czasownikami piszemy osobno.] wychodzić z domu bez czapki. Mama mówi, że zimą [wazne|ważne|Wymiana ż : g (waga), więc piszemy „ż”.] jest ciepłe ubranie. Dziadek [napewno|na pewno|Wyrażenie „na pewno” piszemy rozdzielnie.] się z nią zgodzi, bo sam nosi dwa swetry. [Przedewszystkim|Przede wszystkim|Wyrażenie „przede wszystkim” piszemy rozdzielnie.] trzeba chronić uszy i ręce.',
  'Moja ciocia mieszka [nie daleko|niedaleko|Z przysłówkami od przymiotników „nie” piszemy łącznie: niedaleko.] od morza. Co roku spędzamy u niej kilka dni i chodzimy na długie spacery po plaży. Wczoraj przyjechała do nas z [sąsiadkom|sąsiadką|Narzędnik (z kim?): z sąsiadką – końcówka „-ą”.]. Przywiozły [świerze|świeże|Wyraz „świeży” piszemy przez „ż” – trzeba go zapamiętać.] ryby, ale [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie miały czasu ich wędzić, bo [niezdążyły|nie zdążyły|„Nie” z czasownikami piszemy osobno.] wrócić przed wieczorem. Wieczorem zjedliśmy razem kolację przy wspólnym stole.',
];
const PL_SPELL_X4: string[] = [
  'Mój [sonsiad|sąsiad|Wyraz „sąsiad” piszemy przez „ą” – trzeba go zapamiętać.], pan Adam, jest emerytem i [niema|nie ma|„Nie” z czasownikami piszemy osobno.] już dużo pracy. Lubi jednak majsterkować w swoim garażu. Jego warsztat pachnie drewnem i lakierem. Zimą, kiedy jest duży [mrus|mróz|Wymiana ó : o (mrozy), więc piszemy „ó”.], robi dla dzieci drewniane zabawki. W zeszłym roku zrobił mi [rzółtą|żółtą|Wyraz „żółty” piszemy przez „ż” – trzeba go zapamiętać.] łódkę. Czasem pomagam mu przy szlifowaniu desek. Wiem, że [niebyło|nie było|„Nie” z czasownikami piszemy osobno.] to łatwe, [dla tego|dlatego|„Dlatego” piszemy łącznie.] bardzo mu dziękuję.',
  'W niedzielę nad naszym miastem przeszła potężna burza. Najpierw usłyszeliśmy głośny [grzmod|grzmot|Grzmot – grzmoty: w pokrewnym wyrazie słychać „t”.]. Mama [niechciała|nie chciała|„Nie” z czasownikami piszemy osobno.], żebyśmy wychodzili z domu, więc siedzieliśmy w pokoju. [Przedewszystkim|Przede wszystkim|Wyrażenie „przede wszystkim” piszemy rozdzielnie.] baliśmy się o psa, który został w ogrodzie. Tata [niemógł|nie mógł|„Nie” z czasownikami piszemy osobno.] go wpuścić, ponieważ klucz [wogóle|w ogóle|Wyrażenie „w ogóle” piszemy rozdzielnie.] nie leżał na swoim miejscu. Po burzy wyszło słońce, a nad dachami pojawiła się [tencza|tęcza|Wyraz „tęcza” piszemy przez „ę” – trzeba go zapamiętać.]. Pies był przemoczony, ale bardzo szczęśliwy.',
  'W [wżeśniu|wrześniu|Po w piszemy „rz”: wrzesień.] nasza szkoła zorganizowała dzień sportu. Mój [pżyjaciel|przyjaciel|Po p, b, t, d, k, g, ch, w, j piszemy „rz”.] Tomek [niechciał|nie chciał|„Nie” z czasownikami piszemy osobno.] brać w nim udziału, bo bał się porażki. Przekonałem go jednak, że to tylko zabawa. Na boisku czekali już nauczyciele, a na ławkach siedzieli rodzice i koledzy z młodszych klas. Tomek biegał, skakał i rzucał piłką do kosza. Na koniec wszyscy [wruciliśmy|wróciliśmy|Wymiana ó : a (wrócić – wracać), więc piszemy „ó”.] do klasy z [rzółtymi|żółtymi|Wyraz „żółty” piszemy przez „ż” – trzeba go zapamiętać.] dyplomami i [na prawdę|naprawdę|Przysłówek „naprawdę” piszemy łącznie.] radosnymi minami. Pani dyrektor podziękowała wszystkim za udział i obiecała, że w przyszłym roku zawody będą jeszcze większe.',
];

const PL_SPELLING_TIERS = parseTiers('pl_d', [
  PL_SPELL_T1,
  [...PL_SPELL_T2, ...PL_SPELL_X2],
  [...PL_SPELL_T3, ...PL_SPELL_X3],
  [...PL_SPELL_T4, ...PL_SPELL_X4],
]);

// ---------------------------------------------------------------------------
// Polski, interpunkcja: brakujące i niepotrzebne przecinki, znak zapytania.
// ---------------------------------------------------------------------------
const PL_PUNCT_TIERS = parseTiers('pl_i', [
  [
    'Tomek [wie|wie,|#ze] że jutro będzie sprawdzian z matematyki. Nie pójdzie na [boisko|boisko,|#bo] bo musi powtórzyć wzory. [Marto|Marto,|#wol] pomożesz mu?',
    'Kupiłem w sklepie [chleb|chleb,|#wyl] [masło|masło,|#wyl] ser i szynkę. Mama [prosi|prosi,|#zeby] żebym wrócił przed kolacją.',
    'Pada [deszcz|deszcz,|#wiec] więc zostaję w domu. Ola lubi [herbatę|herbatę,|#a] a Kasia kawę. [Zapytałem|Zapytałem,|#czy] czy chcesz iść ze mną.',
    'Mój [brat,|brat|#podm] lubi pływać. Kupiłem [jabłka,|jabłka|#i] i gruszki. Wiem, [że,|że|#poze] jutro będzie ciepło.',
  ],
  [
    'W sobotę rano pojechaliśmy całą rodziną do [babci|babci,|#ktory] która mieszka na wsi. Babcia upiekła ciasto, które wszyscy lubią. Dziadek [powiedział|powiedział,|#ze] że pogoda jest [ładna|ładna,|#wiec] więc poszliśmy na spacer. Wróciliśmy [późno|późno,|#ale] ale byliśmy szczęśliwi.',
    'Mój starszy brat, Paweł, gra w piłkę nożną. Codziennie po szkole trenuje na [boisku,|boisku|#i] i wraca do domu o szóstej. Mama [mówi|mówi,|#ze] że to [zdrowe|zdrowe,|#ale] ale martwi się o jego oceny. Brat [obiecał|obiecał,|#ze] że będzie się uczył więcej.',
    'Ania i Kasia poszły do [parku|parku,|#gdzie] gdzie spotkały kolegów. Dziewczynki grały w [badmintona|badmintona,|#a] a chłopcy jeździli na rowerach. Kiedy zrobiło się [ciemno|ciemno,|#podrz] wszyscy wrócili do domów. Ania nie [wiedziała|wiedziała,|#czy] czy mama się zdenerwuje.',
  ],
  [
    'Dziś w szkole mieliśmy dzień sportu. Pan Marek, nasz nauczyciel wychowania fizycznego, podzielił nas na drużyny. Biegaliśmy, skakaliśmy i rzucaliśmy piłką do kosza. [Kasia|Kasia,|#ktory] która zawsze [wygrywa|wygrywa,|#ktory2] tym razem przegrała. Nie byłem [smutny|smutny,|#bo] ponieważ najważniejsza jest dobra zabawa. Po zawodach zjedliśmy [kanapki|kanapki,|#wyl] wypiliśmy sok i wróciliśmy do klasy. [Wiedziałem|Wiedziałem,|#ze] że ten dzień zapamiętam na długo.',
    'W wakacje pojechaliśmy nad morze. Mama spakowała ręczniki, krem do opalania i kapelusze. Tata [powiedział|powiedział,|#ze] że wyjedziemy o [szóstej|szóstej,|#zeby] żeby uniknąć korków. Po drodze zatrzymaliśmy się na [stacji|stacji,|#bo] bo Ola chciała kupić wodę. Kiedy dojechaliśmy na [miejsce|miejsce,|#podrz] słońce już świeciło. Weszliśmy na plażę, rozłożyliśmy koce i od razu pobiegliśmy do wody. Woda była [zimna|zimna,|#ale] ale nikt nie narzekał.',
    // Nie „Mój kolega Piotrek, jest…”: dało się to poprawić też dopisaniem przecinka po „kolega” (wtrącenie).
    'Mój kolega z [ławki,|ławki|#podm] ma na imię Piotrek. Jest bardzo zdolny. Lubi [matematykę,|matematykę|#i] i [fizykę|fizykę,|#ale] ale najbardziej lubi programować. Wczoraj powiedział mi, [że,|że|#poze] napisał własną grę. Jeśli chcesz, możesz ją zobaczyć w sobotę. Piotrek [chce|chce,|#zeby] żebyśmy razem zrobili drugą część. Zgodziłem się, bo to świetny pomysł.',
  ],
  [
    'W zeszłym tygodniu nasza klasa pojechała na wycieczkę do Krakowa. Rano zebraliśmy się przed [szkołą|szkołą,|#a] a pani Anna sprawdziła listę. Autobus ruszył o [ósmej|ósmej,|#wiec] więc mieliśmy sporo czasu na rozmowy. Kiedy [dojechaliśmy|dojechaliśmy,|#podrz] przewodnik opowiedział nam o [smoku|smoku,|#ktory] który podobno mieszkał pod Wawelem. Zwiedziliśmy zamek, kościół i stare uliczki. Kasia kupiła pamiątki, a ja zrobiłem zdjęcia. Wieczorem okazało [się|się,|#ze] że autobus się [spóźnia|spóźnia,|#ale] ale nikt się nie martwił. Wróciłem do domu zmęczony, lecz bardzo zadowolony.',
    'Moja siostra Zosia chce zostać weterynarzem. Codziennie karmi psa, kota i [chomika|chomika,|#a] a w weekendy chodzi z psem na długi spacer. Mama [mówi|mówi,|#ze] że Zosia ma dobre serce. [Zosia,|Zosia|#podm] nie boi się nawet pająków. Gdy ktoś znajdzie chore [zwierzę|zwierzę,|#podrz] od razu dzwoni do niej. Wczoraj przyniosła do domu małego [kotka|kotka,|#ktory] który miał skaleczoną łapkę. Tata zgodził [się|się,|#zeby] żeby kotek został u nas do wyzdrowienia. Zosia obiecała, że będzie się nim dobrze opiekować.',
    'Jutro w naszej szkole odbędzie się konkurs recytatorski. Chcę wziąć w nim [udział|udział,|#ale] ale trochę się boję. Wczoraj długo ćwiczyłem [wiersz|wiersz,|#ktory] który wybrała pani polonistka. Tata mówi, że najważniejsze jest spokojne oddychanie. Mama radzi, abym nie myślał o widowni. Kiedy wejdę na [scenę|scenę,|#podrz] zamknę [oczy,|oczy|#i] i zacznę mówić. Jeśli się pomylę, nie przerwę występu. Po konkursie pójdziemy na [lody|lody,|#bo] bo tata obiecał nagrodę, jeśli dobrze mi pójdzie. Mam [nadzieję|nadzieję,|#ze] że będę z siebie dumny.',
  ],
]);

// ---------------------------------------------------------------------------
// Angielski, pisownia i gramatyka (błędy typowe dla Polaków, poziom A2/B1).
// ---------------------------------------------------------------------------
const EN_SPELLING_TIERS = parseTiers('en_d', [
  [
    `My best [freind|friend|Poprawna pisownia: friend (i przed e).] [live|lives|#e3s] in Warsaw. She [have|has|Po she / he / it używamy „has”, nie „have”.] two cats and a small dog.`,
    `Yesterday we [goed|went|go – went – gone: czasownik nieregularny, formy „goed” nie ma.] to the cinema. We saw a [beutiful|beautiful|Poprawna pisownia: beautiful.] film and there were many [childs|children|Liczba mnoga od „child” to „children” (nieregularna).] in the room.`,
    `My brother is [more tall|taller|#ecomp] than me. He is [more better|better|„Better” to już stopień wyższy od „good” – nie dodajemy „more”.] at football than I am, but I swim [more fast|faster|#ecomp].`,
    `There [is|are|Przy liczbie mnogiej używamy „there are”: there are two apples.] two apples on the table. I [has|have|Po „I” używamy „have”, nie „has”.] a friend who plays tennis on Mondays. She [don't|doesn't|Po she / he / it w przeczeniu używamy „doesn't”.] like cold weather.`,
  ],
  [
    `Last summer my family [goed|went|go – went – gone: czasownik nieregularny, formy „goed” nie ma.] to Spain. We stayed in a small [hotell|hotel|Poprawna pisownia: hotel (jedno „l”).] near the beach. Every morning we [swimed|swam|swim – swam – swum: czasownik nieregularny.] in the sea, and in the evening we [eated|ate|eat – ate – eaten: czasownik nieregularny.] fish in a restaurant. The weather was hot and sunny.`,
    `My school starts [in|at|Przy godzinie używamy „at”: at eight o'clock.] eight o'clock, so I get up at seven. I don't [likes|like|Po don't czasownik jest w formie podstawowej: don't like.] getting up early, but I must go to school every day. In the morning I have breakfast with my sister. My sister is [more young|younger|#ecomp] than me, and she [go|goes|#e3s] to primary school.`,
    `Yesterday it was raining, so we didn't [went|go|#edid] out. We [staied|stayed|Poprawna pisownia: stayed.] at home and watched a funny film. My mother made some sandwiches for lunch. There wasn't [many|much|Z rzeczownikami niepoliczalnymi (food) używamy „much”, nie „many”.] food in the fridge, but there [was|were|Przy liczbie mnogiej (a lot of apples) używamy „were”.] a lot of apples. Nobody was hungry.`,
  ],
  [
    `Last weekend I visited my grandparents. They live in a [litle|little|Poprawna pisownia: little (dwa „t”).] village near the mountains. When I arrived, my grandmother [were|was|Przy liczbie pojedynczej (my grandmother) używamy „was”.] cooking dinner. She asked me about school, and I told her that I was learning a lot of new [thing|things|Po „a lot of” rzeczownik policzalny jest w liczbie mnogiej: things.]. After dinner my grandfather and I played chess. He is very [well|good|Po „is” używamy przymiotnika: good („well” to przysłówek).] at it, and he [winned|won|win – won – won: czasownik nieregularny.] three times. I was a bit sad, but it was a really nice evening.`,
    `My favourite subject is English because it is [intresting|interesting|Poprawna pisownia: interesting.] and useful. We have English lessons [in|on|Przy dniach tygodnia używamy „on”: on Tuesdays.] Tuesdays and Thursdays. Our teacher, Mrs Brown, is very nice, and she always [help|helps|#e3s] us. Last week we [writed|wrote|write – wrote – written: czasownik nieregularny.] a short story about a dragon. I wrote the [most good|best|Stopień najwyższy od „good” to „the best”, bez „most”.] story in the class, so I got a good mark. I am proud of myself because English is difficult for many students.`,
    `Tom and Anna are planning a [birthdey|birthday|Poprawna pisownia: birthday.] party for their friend Kate. They [is|are|Po „they” używamy „are”.] going to invite twenty people from their class. Anna will buy [a|some|Z rzeczownikiem niepoliczalnym (food) nie używamy „a”: some food albo samo food.] food and drinks, and Tom will prepare the music. Kate [don't|doesn't|Po she / he / it w przeczeniu używamy „doesn't”.] know about the party, so it will be a surprise. [Their|There|„There will be” = będzie; „their” to „ich”.] will be a big cake with candles. I hope that everybody will have fun.`,
  ],
  [
    `Last month our class [goed|went|go – went – gone: czasownik nieregularny, formy „goed” nie ma.] on a trip to London. We [leaved|left|leave – left – left: czasownik nieregularny.] school at six o'clock in the morning, and the journey took about twelve hours. In London we visited Buckingham Palace and the British Museum. The museum was more interesting than I expected, and I [taked|took|take – took – taken: czasownik nieregularny.] a lot of photos. We also ate fish and chips for dinner, [wich|which|Poprawna pisownia: which.] was delicious. The guide told us that the weather in England is often rainy, but we [was|were|Po „we” używamy „were”.] lucky. It was sunny every day. I would like to go there again next year because I made many new [freinds|friends|Poprawna pisownia: friends (i przed e).].`,
    `My cousin Jacek lives in Canada. He moved there two years [before|ago|Z Past Simple i określeniem „temu” używamy „ago”: two years ago.] because his father got a new job. Jacek [don't|doesn't|Po she / he / it w przeczeniu używamy „doesn't”.] speak Polish very well, so we talk in English. Last summer I visited him [at|for|„Po raz pierwszy” to „for the first time”.] the first time. His house is [more big|bigger|#ecomp] than ours, and it has a swimming pool. We [swimmed|swam|swim – swam – swum: czasownik nieregularny.] every day and played basketball with his friends. They were very friendly, and nobody laughed at my English. Now I speak [more good|better|Stopień wyższy od „good” i „well” to „better”, bez „more”.] than before. I'm sure I will go to Canada again.`,
    `On Saturday my family had a barbecue in the garden. My father cooked sausages, and my mother [maked|made|make – made – made: czasownik nieregularny.] a big salad. Some of our neighbours came too, and they brought a delicious cake. The [childs|children|Liczba mnoga od „child” to „children” (nieregularna).] played football while the adults talked. [Sudenly|Suddenly|Poprawna pisownia: suddenly (dwa „d”).] it started to rain, so everybody had to run into the house. We ate the cake in the kitchen and [listen|listened|Opowiadamy o przeszłości: we ate … and listened (Past Simple).] to music. It was [the most good|the best|Stopień najwyższy od „good” to „the best”, bez „most”.] barbecue we have ever had, although we got wet. Next time I will check the weather before I [will invite|invite|W zdaniu z „before” o przyszłości używamy czasu teraźniejszego: before I invite.] so many people.`,
  ],
]);

// ---------------------------------------------------------------------------
// Angielski, interpunkcja: apostrofy, przecinki, znak zapytania i kropka.
// ---------------------------------------------------------------------------
const EN_PUNCT_TIERS = parseTiers('en_i', [
  [
    `[Toms|Tom's|#poss] bike is red and very old. Where does he [live|live?|#eq] He lives near the park. [Its|It's|#its] too old to ride.`,
    `I [dont|don't|#apos] like cold weather. [Tom|Tom,|#eVoc] do you like rain? My mother says that [its|it's|#its] a good idea to stay at home.`,
    `My friend has a dog. [It's|Its|#its] name is Max. Max is big and very friendly. What is your [dogs|dog's|#poss] [name|name?|#eq]`,
    `My aunt has two [cats|cats,|#elist] a dog and a parrot. We visit her every [Sunday|Sunday.|#edot] Do you want to come with [us|us?|#eq]`,
  ],
  [
    `We arrived at the [hotel|hotel.|#edot] It was raining. We [couldnt|couldn't|#apos] go to the beach. My [brothers|brother's|#poss] phone was dead. We played cards in the lobby. In the evening we ate [pizza|pizza,|#elist] salad and ice cream.`,
    `You should read a lot to learn English. Every evening I read [books|books,|#elist] magazines and articles. Last week I finished my first English [book|book.|#edot] Now [Im|I'm|#apos] reading another one. Do you read in [English|English?|#eq]`,
    `My sister's name is Julia. She likes [drawing,|drawing|#eand] and painting. She has a lot of [pencil's|pencils|#plural] and colours in her room. Her pictures are beautiful. She never shows them to [anybody|anybody.|#edot] I [think,|think|#ethat] that she is very talented.`,
  ],
  [
    `Last Saturday was my birthday. I woke up very [early|early.|#edot] My parents came to my room with a big box. It was a new phone. After lunch my friends came to my house. We played [games|games,|#elist] watched a film and ate pizza. My [mums|mum's|#poss] cake [wasnt|wasn't|#apos] on the table. I did not try it. [Whats|What's|#apos] your favourite party game?`,
    `My town [isnt|isn't|#apos] very big. It is a nice place to live. There is a [park|park,|#elist] a library and two cinemas. In summer you can swim in the [lake|lake.|#edot] The people here are very friendly. My friends and I often meet in the park to play football. Do you like small [towns|towns?|#eq] I think that [theyre|they're|#apos] quiet and safe.`,
    `My [brothers|brother's|#poss] room is very untidy. His clothes are on the floor, his books are under the bed and his desk is covered with papers. Mum [says,|says|#ethat] that he must clean it. He promised to do it on [Sunday|Sunday.|#edot] He forgot. Yesterday I helped him because I wanted to see my old toys. We found three lost [socks|socks,|#elist] two pens and a very old sandwich. Do you ever find strange things in your [room|room?|#eq]`,
  ],
  [
    `Last year I went to a summer camp in the mountains. I [arrived|arrived.|#edot] I [didnt|didn't|#apos] know anybody. In the evening the leaders told us scary stories around the fire. Everybody was a bit afraid. Nobody wanted to go to [bed|bed.|#edot] The next day we made [breakfast|breakfast,|#elist] cleaned our tents and packed our bags for a long walk. It was great fun. Do you want to come with me next [summer|summer?|#eq] I'm sure [youll|you'll|#apos] love it.`,
    `Yesterday was the worst day of my life. I woke up [late|late,|#elist] missed the bus and arrived at school after the first lesson. I opened my [bag|bag.|#edot] I realised that I had forgotten my homework. The teacher [wasnt|wasn't|#apos] angry. She told me to bring it the next day. At lunch I spilled juice on my [friends|friend's|#poss] shirt. She laughed and said that it was only a [shirt|shirt.|#edot] In the afternoon I lost my keys. I had to wait for my dad outside the school. Have you ever had a day like [that|that?|#eq]`,
    `My uncle owns a small bakery in our town. Every morning he gets up at four o'clock because the bread has to be ready by [seven|seven.|#edot] His shop is famous for [it's|its|#its] [rolls|rolls,|#elist] cakes and sweet buns. You can watch him bake on Saturday. He always says that the secret is good flour and a lot of love. Last month the bakery had a problem because the oven broke. My uncle called a [repairman|repairman.|#edot] The shop [isnt|isn't|#apos] open on Sundays. [Whats|What's|#apos] your favourite kind of bread?`,
  ],
]);

// ---------------------------------------------------------------------------
// Kategorie (tryby) i budowanie rundy
// ---------------------------------------------------------------------------
export interface ErrorHuntCategory {
  id: string;
  label: string;
  mode: 'spelling' | 'punctuation';
  lang: 'pl' | 'en';
  /** Cztery poziomy długości; poziom N (od 0) ma N+3 błędy. */
  tiers: HuntText[][];
}

export const ERROR_HUNT_CATEGORIES: Record<HuntSubject, ErrorHuntCategory[]> = {
  polish: [
    { id: 'pl_hunt_spelling', label: 'Ortografia', mode: 'spelling', lang: 'pl', tiers: PL_SPELLING_TIERS },
    { id: 'pl_hunt_punct', label: 'Interpunkcja', mode: 'punctuation', lang: 'pl', tiers: PL_PUNCT_TIERS },
  ],
  english: [
    { id: 'en_hunt_spelling', label: 'Spelling & grammar', mode: 'spelling', lang: 'en', tiers: EN_SPELLING_TIERS },
    { id: 'en_hunt_punct', label: 'Punctuation', mode: 'punctuation', lang: 'en', tiers: EN_PUNCT_TIERS },
  ],
};

export const isErrorHuntCategoryId = (id: string): boolean =>
  Object.values(ERROR_HUNT_CATEGORIES).some((list) => list.some((c) => c.id === id));

/**
 * Z których poziomów długości losujemy teksty rundy (po jednym na pozycję).
 * medium = 3+4+5+6 = 18 błędów (dotychczasowa runda), easy = 14, hard = 22.
 */
export const ERROR_HUNT_DIFFICULTY_TIERS: Record<GameDifficulty, number[]> = {
  easy: [0, 0, 1, 1],
  medium: [0, 1, 2, 3],
  hard: [2, 2, 3, 3],
};

/** Runda: losowe teksty z poziomów wskazanych przez trudność, od najkrótszego do najdłuższego. */
export function buildErrorHuntConfig(
  subject: HuntSubject,
  categoryId?: string | null,
  rng: () => number = Math.random,
  difficulty: GameDifficulty = 'medium'
): ErrorHuntConfig {
  const list = ERROR_HUNT_CATEGORIES[subject];
  const cat = list.find((c) => c.id === categoryId) ?? list[0];
  const shuffled = new Map<number, HuntText[]>();
  const taken = new Map<number, number>();
  const texts = ERROR_HUNT_DIFFICULTY_TIERS[difficulty].map((ti) => {
    const pool = shuffled.get(ti) ?? shuffleItems(cat.tiers[ti], rng);
    shuffled.set(ti, pool);
    const k = taken.get(ti) ?? 0;
    taken.set(ti, k + 1);
    return pool[k % pool.length];
  });
  return { mode: cat.mode, lang: cat.lang, texts };
}
