// src/data/games/languageGames.ts
// Memory i Błyskawica dla języka polskiego i angielskiego (te same silniki co w matematyce)
// oraz Lumi Surfer z własną pulą pytań i przypisaniem do działów E8.

import type {
  MathGameDefinition,
  MemoryMatchConfig,
  PairConnectConfig,
  SpeedSwipeConfig,
  StepBuilderConfig,
} from '../../types/games';
import type { SubjectId } from '../../types/domain';
import { LUMI_MATH_SURFER_GAME, SURFER_POOL_VERSION } from './surferGame';
import { shuffleItems, takeWithoutConflicts } from './shuffle';
import { buildErrorHuntConfig } from './errorHuntTexts';
import { GAME_DIFFICULTY_PROFILES, memoryPresetFor, type GameDifficulty } from './difficulty';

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

export interface LanguageMemoryCategory {
  id: string;
  label: string;
  pairs: MemoryPair[];
}

/** Memory języków nie ma miksu: uczeń wybiera kategorię, a runda losuje 6 par z jednej z nich. */
export const LANGUAGE_MEMORY_CATEGORIES: Record<LanguageSubject, LanguageMemoryCategory[]> = {
  polish: [
    {
      id: 'pl_mem_parts',
      label: 'Części mowy',
      pairs: [
        pair('pl_p1', 'książka', 'rzeczownik', 'Odpowiada na pytanie „co to jest?”.'),
        pair('pl_p2', 'biegać', 'czasownik', 'Nazywa czynność: co robi?'),
        pair('pl_p3', 'szybki', 'przymiotnik', 'Opisuje cechę: jaki?'),
        pair('pl_p13', 'pięć', 'liczebnik', 'Odpowiada na pytanie: ile?'),
        pair('pl_p14', 'my', 'zaimek', 'Zastępuje rzeczownik, np. my, oni, ten.'),
        pair('pl_p15', 'szybko', 'przysłówek', 'Odpowiada na pytanie: jak? i się nie odmienia.'),
        pair('pl_p16', 'na', 'przyimek', 'Łączy się z rzeczownikiem: na stole.'),
      ],
    },
    {
      id: 'pl_mem_spelling',
      label: 'Ortografia',
      pairs: [
        pair('pl_p4', 'stół', 'stoły', 'Wymiana ó : o — dlatego piszemy „ó”.'),
        pair('pl_p5', 'morze', 'morski', 'Wymiana rz : r — dlatego piszemy „rz”.'),
        pair('pl_p17', 'mróz', 'mrozy', 'Wymiana ó : o — dlatego piszemy „ó”.'),
        pair('pl_p18', 'książka', 'księga', 'Wymiana ż : g — dlatego piszemy „ż”.'),
        pair('pl_p19', 'ważny', 'waga', 'Wymiana ż : g — dlatego piszemy „ż”.'),
        pair('pl_p20', 'mucha', 'muszka', 'Wymiana ch : sz — dlatego piszemy „ch”.'),
        pair('pl_p21', 'wieczór', 'wieczory', 'Wymiana ó : o — dlatego piszemy „ó”.'),
      ],
    },
    {
      id: 'pl_mem_reading',
      label: 'Lektury i autorzy',
      pairs: [
        pair('pl_p6', 'Pan Tadeusz', 'Adam Mickiewicz', 'Epopeja narodowa Mickiewicza.'),
        pair('pl_p7', 'Lalka (materiał dodatkowy)', 'Bolesław Prus', 'Powieść o Stanisławie Wokulskim spoza listy lektur obowiązkowych na E8.'),
        pair('pl_p8', 'Zemsta', 'Aleksander Fredro', 'Komedia o sporze Cześnika z Rejentem.'),
        pair('pl_p9', 'Kamienie na szaniec', 'Aleksander Kamiński', 'Książka o harcerzach z Szarych Szeregów.'),
        pair('pl_p22', 'Quo vadis', 'Henryk Sienkiewicz', 'Powieść o czasach cesarza Nerona.'),
        pair('pl_p23', 'Syzyfowe prace', 'Stefan Żeromski', 'Powieść o Marcinie Borowiczu w zaborze rosyjskim.'),
        pair('pl_p24', 'Mały Książę', 'Antoine de Saint-Exupéry', 'Baśń filozoficzna o przyjaźni i odpowiedzialności.'),
      ],
    },
    {
      id: 'pl_mem_idioms',
      label: 'Frazeologizmy',
      pairs: [
        pair('pl_p10', 'mieć węża w kieszeni', 'być skąpym', 'Związek frazeologiczny: ktoś nie chce wydawać pieniędzy.'),
        pair('pl_p11', 'rzucać słowa na wiatr', 'mówić bez pokrycia', 'Obiecywać coś i nie dotrzymywać słowa.'),
        pair('pl_p12', 'łapać byka za rogi', 'działać odważnie', 'Podejmować się trudnej sprawy bez wahania.'),
        pair('pl_p25', 'wpaść jak śliwka w kompot', 'trafić w kłopot', 'Znaleźć się w niezręcznej, kłopotliwej sytuacji.'),
        pair('pl_p26', 'mieć gołębie serce', 'być łagodnym', 'Być dobrym, delikatnym człowiekiem.'),
        pair('pl_p27', 'chodzić z głową w chmurach', 'być roztargnionym', 'Marzyć i nie zwracać uwagi na rzeczywistość.'),
        pair('pl_p28', 'kupować kota w worku', 'ryzykować zakup', 'Kupować coś, czego wcześniej nie obejrzało się dokładnie.'),
      ],
    },
  ],
  english: [
    {
      id: 'en_mem_vocab',
      label: 'Słówka',
      pairs: [
        pair('en_p1', 'library', 'biblioteka', 'Uwaga: to nie jest „librarian” ani „księgarnia”.'),
        pair('en_p2', 'borrow', 'pożyczyć od kogoś', 'I borrow a pen from you.'),
        pair('en_p3', 'lend', 'pożyczyć komuś', 'I lend a pen to you.'),
        pair('en_p10', 'cheap', 'expensive', 'Antonimy: tani – drogi.'),
        pair('en_p13', 'luggage', 'bagaż', 'Rzeczownik niepoliczalny: nie mówimy „luggages”.'),
        pair('en_p14', 'neighbour', 'sąsiad', 'My neighbour is very friendly.'),
        pair('en_p15', 'weather', 'pogoda', 'Nie myl z „whether” (czy).'),
      ],
    },
    {
      id: 'en_mem_false',
      label: 'Fałszywi przyjaciele',
      pairs: [
        pair('en_p4', 'actually', 'w rzeczywistości', 'Fałszywy przyjaciel: nie znaczy „aktualnie”.'),
        pair('en_p5', 'eventually', 'w końcu', 'Fałszywy przyjaciel: nie znaczy „ewentualnie”.'),
        pair('en_p6', 'sensible', 'rozsądny', 'Fałszywy przyjaciel: nie znaczy „wrażliwy” (to „sensitive”).'),
        pair('en_p16', 'sympathetic', 'współczujący', 'Fałszywy przyjaciel: nie znaczy „sympatyczny” (to „nice”).'),
        pair('en_p17', 'lecture', 'wykład', 'Fałszywy przyjaciel: nie znaczy „lektura” (to „reading”).'),
        pair('en_p18', 'pension', 'emerytura', 'Fałszywy przyjaciel: nie znaczy „pensjonat” (to „guesthouse”).'),
        pair('en_p19', 'fabric', 'tkanina', 'Fałszywy przyjaciel: nie znaczy „fabryka” (to „factory”).'),
      ],
    },
    {
      id: 'en_mem_irregular',
      label: 'Czasowniki nieregularne',
      pairs: [
        pair('en_p7', 'go', 'went', 'Czasownik nieregularny: go – went – gone.'),
        pair('en_p8', 'buy', 'bought', 'Czasownik nieregularny: buy – bought – bought.'),
        pair('en_p9', 'write', 'wrote', 'Czasownik nieregularny: write – wrote – written.'),
        pair('en_p20', 'see', 'saw', 'Czasownik nieregularny: see – saw – seen.'),
        pair('en_p21', 'eat', 'ate', 'Czasownik nieregularny: eat – ate – eaten.'),
        pair('en_p22', 'take', 'took', 'Czasownik nieregularny: take – took – taken.'),
        pair('en_p23', 'bring', 'brought', 'Czasownik nieregularny: bring – brought – brought.'),
      ],
    },
    {
      id: 'en_mem_phrases',
      label: 'Wyrażenia i przyimki',
      pairs: [
        pair('en_p11', 'interested', 'in', 'I am interested in music.'),
        pair('en_p12', 'look for', 'szukać', 'Look at = patrzeć na, look for = szukać.'),
        pair('en_p24', 'good', 'at', 'I am good at maths.'),
        pair('en_p25', 'depend', 'on', 'It depends on the weather.'),
        pair('en_p26', 'give up', 'poddać się', 'Never give up!'),
        pair('en_p27', 'look after', 'opiekować się', 'I look after my little brother.'),
        pair('en_p28', 'get up', 'wstawać', 'I get up at seven.'),
      ],
    },
  ],
};

export const getLanguageMemoryCategory = (
  subject: LanguageSubject,
  categoryId?: string | null
): LanguageMemoryCategory => {
  const list = LANGUAGE_MEMORY_CATEGORIES[subject];
  return list.find((c) => c.id === categoryId) ?? list[0];
};

export const isLanguageMemoryCategoryId = (id: string): boolean =>
  Object.values(LANGUAGE_MEMORY_CATEGORIES).some((list) => list.some((c) => c.id === id));

export const LANGUAGE_BLITZ_CARDS: Record<LanguageSubject, BlitzCard[]> = {
  polish: [
    tf('pl_b1', 'Czy „pół godziny” piszemy rozdzielnie?', 'Tak', 'Nie', 'left', 'Pół + rzeczownik w dopełniaczu piszemy rozdzielnie: pół godziny.'),
    tf('pl_b2', 'Jak piszemy „nie” z czasownikami?', 'Łącznie', 'Osobno', 'right', 'Z czasownikami „nie” piszemy osobno: nie biegnę (wyjątki to m.in. nienawidzić, niepokoić).'),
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

// Oś czasu: pozycje w poprawnej kolejności chronologicznej [nazwa, autor lub przykład, data].
// Daty wydania i granice epok wymagają przeglądu polonisty, zwłaszcza w przypadku „Szkoły latania”.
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
  artysta: ['Artysta', 'Sławomir Mrożek', '1983'],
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

export function buildTimelineConfig(
  rng: () => number = Math.random,
  difficulty: GameDifficulty = 'medium'
): StepBuilderConfig {
  const { timelineItems, timelineTicks } = GAME_DIFFICULTY_PROFILES[difficulty];
  const puzzle = shuffleItems(TIMELINE_POOL.filter((p) => timelineItems(p.steps.length)), rng)[0];
  // Trudny: bez orientacyjnych lat na osi (silnik osi nadal działa, bo `axis` istnieje).
  return timelineTicks ? puzzle : { ...puzzle, axis: { ticks: [] } };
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
  rng: () => number = Math.random,
  difficulty: GameDifficulty = 'medium'
): PairConnectConfig {
  const { pairsCount, pairsCheckMode } = GAME_DIFFICULTY_PROFILES[difficulty];
  const categories = LANGUAGE_PAIR_CATEGORIES[subject];
  const ci = Math.min(categories.length - 1, Math.floor(rng() * categories.length));
  const rows = shuffleItems(categories[ci].rows, rng);
  const rest = rows.slice(pairsCount);
  // Zmyłki: lewa i prawa strona z dwóch niewylosowanych wierszy — ich partnera nie ma na planszy.
  const decoys: NonNullable<PairConnectConfig['decoys']> = [];
  if (rest[0]) decoys.push({ id: `${subject}_pc${ci}_decoy_l`, side: 'left', content: t(rest[0][0]) });
  if (rest[1]) decoys.push({ id: `${subject}_pc${ci}_decoy_r`, side: 'right', content: t(rest[1][1]) });
  return {
    checkMode: pairsCheckMode,
    prompt: categories[ci].prompt,
    decoys,
    pairs: rows.slice(0, pairsCount).map(([left, right, explanation], i) => ({
      id: `${subject}_pc${ci}_${i}_${left}`,
      left: t(left),
      right: t(right),
      explanation,
    })),
  };
}

export function buildLanguageMemoryConfig(
  subject: LanguageSubject,
  categoryId?: string | null,
  rng: () => number = Math.random,
  difficulty: GameDifficulty = 'medium'
): MemoryMatchConfig {
  const { pairs } = getLanguageMemoryCategory(subject, categoryId);
  // Kategorie mają po 7 par, więc trudny zostaje przy 3×4, ale z krótszym podglądem kart.
  const { gridPreset, pairCount } = memoryPresetFor(difficulty, pairs.length);
  return {
    gridPreset,
    showTimer: true,
    mismatchDelayMs: GAME_DIFFICULTY_PROFILES[difficulty].memoryMismatchMs,
    pairs: takeWithoutConflicts(shuffleItems(pairs, rng), pairCount),
  };
}

export function buildLanguageBlitzConfig(
  subject: LanguageSubject,
  rng: () => number = Math.random,
  difficulty: GameDifficulty = 'medium'
): SpeedSwipeConfig {
  const { blitzCards, blitzSeconds } = GAME_DIFFICULTY_PROFILES[difficulty];
  return {
    secondsLimit: blitzSeconds,
    cards: shuffleItems(LANGUAGE_BLITZ_CARDS[subject], rng).slice(0, blitzCards),
  };
}

const LABEL: Record<LanguageSubject, string> = {
  polish: 'z polskiego',
  english: 'z angielskiego',
};

const SURFER_DESCRIPTION: Record<LanguageSubject, string> = {
  polish:
    'Bieg bez końca po książkach i piórach — w bramkach wybieraj poprawną pisownię, część mowy albo lekturę.',
  english:
    'Bieg bez końca po walizkach i flagach Londynu — w bramkach wybieraj poprawne słowo lub formę gramatyczną.',
};

export interface LanguageGames {
  surfer: SurferGame;
  memory: MemoryGame;
  blitz: BlitzGame;
  pairs: PairsGame;
  /** Dyktando błędów (PL) / Error Hunt (EN): tryby ortografia–gramatyka i interpunkcja. */
  dictation: DictationGame;
  /** Tylko polski: Oś czasu lektur i epok. */
  timeline: TimelineGame | null;
}

export const ALL_POLISH_CHAPTER_IDS = [
  'pol_ch01',
  'pol_ch02',
  'pol_ch03',
  'pol_ch04',
  'pol_ch05',
  'pol_ch06',
  'pol_ch07',
] as const;

export const ALL_ENGLISH_CHAPTER_IDS = [
  'eng_ch01',
  'eng_ch02',
  'eng_ch03',
  'eng_ch04',
  'eng_ch05',
  'eng_ch06',
] as const;

/** Mapowanie działów PL/EN na kategorię Memory językowego. */
export const LANGUAGE_MEMORY_CHAPTER_CATEGORY: Record<string, string> = {
  pol_ch01: 'pl_mem_reading',
  pol_ch02: 'pl_mem_reading',
  pol_ch03: 'pl_mem_reading',
  pol_ch04: 'pl_mem_idioms',
  pol_ch05: 'pl_mem_parts',
  pol_ch07: 'pl_mem_spelling',
  eng_ch01: 'en_mem_irregular',
  eng_ch03: 'en_mem_vocab',
  eng_ch04: 'en_mem_false',
  eng_ch05: 'en_mem_vocab',
  eng_ch06: 'en_mem_phrases',
};

/** Mapowanie działów PL/EN na tryb Dyktanda błędów / Error Hunt. */
export const ERROR_HUNT_CHAPTER_CATEGORY: Record<string, string> = {
  pol_ch05: 'pl_hunt_spelling',
  pol_ch06: 'pl_hunt_punct',
  pol_ch07: 'pl_hunt_spelling',
  eng_ch01: 'en_hunt_spelling',
  eng_ch02: 'en_hunt_spelling',
  eng_ch04: 'en_hunt_spelling',
  eng_ch05: 'en_hunt_punct',
  eng_ch06: 'en_hunt_punct',
};

export function resolveLanguageGameCategoryForChapter(
  engineType: MathGameDefinition['engineType'],
  chapterId?: string | null
): string | null {
  if (!chapterId) return null;
  if (engineType === 'memory_match') {
    return LANGUAGE_MEMORY_CHAPTER_CATEGORY[chapterId] ?? null;
  }
  if (engineType === 'error_hunt') {
    return ERROR_HUNT_CHAPTER_CATEGORY[chapterId] ?? null;
  }
  return null;
}

/** Osobne identyfikatory Surfera dla języków, żeby wyniki nie mieszały się z matematyką. */
export const LANGUAGE_SURFER_GAME_ID: Record<LanguageSubject, string> = {
  polish: 'game_lumi_math_surfer_polish',
  english: 'game_lumi_math_surfer_english',
};

export function getLanguageGames(subject: LanguageSubject): LanguageGames {
  return {
    surfer: {
      ...LUMI_MATH_SURFER_GAME,
      id: LANGUAGE_SURFER_GAME_ID[subject],
      subjectId: subject,
      shortDescription: SURFER_DESCRIPTION[subject],
      chapterIds:
        subject === 'polish'
          ? [...ALL_POLISH_CHAPTER_IDS]
          : [...ALL_ENGLISH_CHAPTER_IDS],
      config: {
        ...LUMI_MATH_SURFER_GAME.config,
        poolVersion: `${SURFER_POOL_VERSION}:${subject}`,
      },
    },
    memory: {
      id: `game_memory_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Memory polonisty' : 'English Memory',
      shortDescription:
        subject === 'polish'
          ? 'Wybierz kategorię (części mowy, ortografia, lektury lub frazeologizmy) i odsłaniaj pary kart.'
          : 'Wybierz kategorię (słówka, fałszywi przyjaciele, czasowniki nieregularne lub wyrażenia) i odsłaniaj pary kart.',
      chapterIds:
        subject === 'polish'
          ? ['pol_ch01', 'pol_ch02', 'pol_ch03', 'pol_ch04', 'pol_ch05', 'pol_ch07']
          : ['eng_ch01', 'eng_ch03', 'eng_ch04', 'eng_ch05', 'eng_ch06'],
      engineType: 'memory_match',
      config: buildLanguageMemoryConfig(subject),
    },
    blitz: {
      id: `game_blitz_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Błyskawica polska' : 'English Blitz',
      shortDescription: `Szybkie decyzje ${LABEL[subject]} na czas — 10 pytań w 60 sekund.`,
      chapterIds:
        subject === 'polish'
          ? ['pol_ch04', 'pol_ch05', 'pol_ch06']
          : ['eng_ch01', 'eng_ch02', 'eng_ch03'],
      engineType: 'speed_swipe',
      config: buildLanguageBlitzConfig(subject),
    },
    pairs: {
      id: `game_pairs_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Pary polonisty' : 'English Pairs',
      shortDescription:
        subject === 'polish'
          ? 'Łącz w pary lektury z autorami, frazeologizmy z ich znaczeniem oraz wyrazy z wymianą pisowni.'
          : 'Łącz w pary angielskie słówka z tłumaczeniem, czasowniki nieregularne z ich formami i popularne wyrażenia.',
      chapterIds:
        subject === 'polish'
          ? ['pol_ch01', 'pol_ch02', 'pol_ch04']
          : ['eng_ch01', 'eng_ch03', 'eng_ch04'],
      engineType: 'pair_connect',
      config: buildPairsConfig(subject),
    },
    dictation: {
      id: `game_dictation_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Dyktando błędów' : 'Error Hunt',
      shortDescription:
        subject === 'polish'
          ? 'Wybierz tryb (ortografia albo interpunkcja), znajdź błędy w coraz dłuższych tekstach i poznaj reguły — 4 teksty w rundzie.'
          : 'Wybierz tryb (pisownia i gramatyka albo interpunkcja), znajdź błędy typowe dla Polaków w angielskich tekstach i poznaj reguły — 4 teksty w rundzie.',
      chapterIds:
        subject === 'polish'
          ? ['pol_ch05', 'pol_ch06', 'pol_ch07']
          : ['eng_ch01', 'eng_ch02', 'eng_ch04', 'eng_ch05', 'eng_ch06'],
      engineType: 'error_hunt',
      config: buildErrorHuntConfig(subject),
    },
    timeline:
      subject === 'polish'
        ? {
            id: 'game_timeline_polish',
            subjectId: 'polish',
            name: 'Oś czasu',
            shortDescription: 'Ułóż lektury albo epoki literackie w kolejności chronologicznej.',
            chapterIds: ['pol_ch01', 'pol_ch02', 'pol_ch03'],
            engineType: 'step_builder',
            config: buildTimelineConfig(),
          }
        : null,
  };
}

/** Lista gier językowych w kolejności priorytetowej dla kart działów (Surfer, Memory, Korekta, …). */
export function getLanguageGamesCatalog(subject: LanguageSubject): MathGameDefinition[] {
  const games = getLanguageGames(subject);
  return [
    games.surfer,
    games.memory,
    games.dictation,
    games.blitz,
    games.pairs,
    ...(games.timeline ? [games.timeline] : []),
  ];
}
