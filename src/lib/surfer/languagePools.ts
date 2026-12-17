// src/lib/surfer/languagePools.ts
// Pule pytań Lumi Surfera dla języka polskiego i angielskiego (ortografia, gramatyka,
// słownictwo). Treść jest zwykłym tekstem (bez KaTeX), więc `$` nie występuje.

import type { SurferDifficultyTier, SurferPoolItem } from './pool';

/** Pytanie: [poziom, treść, poprawna, dystraktor 1, dystraktor 2, wskazówka]. */
type Row = [SurferDifficultyTier, string, string, string, string, string];

function build(prefix: string, chapterId: string, rows: readonly Row[]): readonly SurferPoolItem[] {
  return rows.map(([tier, prompt, correct, d1, d2, hint], i) => ({
    id: `${prefix}_${String(i + 1).padStart(2, '0')}`,
    chapterId,
    tier,
    prompt,
    promptAria: prompt,
    correctAnswer: correct,
    distractors: [d1, d2],
    hint,
  }));
}

export const SURFER_POLISH_CHAPTER = 'polish_mix';
export const SURFER_ENGLISH_CHAPTER = 'english_mix';


// Odpowiedzi na tablicach bramek mają być jednowyrazowe, więc mieszczą się bez łamania.
export const SURFER_POLISH_POOL: readonly SurferPoolItem[] = build('pl', SURFER_POLISH_CHAPTER, [
  // Poziom 1 — ortografia i podstawy
  [1, 'Które słowo jest poprawne?', 'rzeka', 'żeka', 'rzeca', 'Poprawna pisownia to „rzeka”.'],
  [1, 'Które słowo jest poprawne?', 'ogród', 'ogrud', 'ogrót', 'Ogród – ogrody: ó wymienia się na o.'],
  [1, 'Które słowo jest poprawne?', 'chleb', 'hleb', 'chlep', 'Poprawna pisownia to „chleb”.'],
  [1, 'Które słowo jest poprawne?', 'żółw', 'rzółw', 'żułw', 'Poprawna pisownia to „żółw”.'],
  [1, 'Które słowo jest poprawne?', 'kółko', 'kułko', 'kólko', 'Kółko – koło: ó wymienia się na o.'],
  [1, 'Jak piszemy „nie” z czasownikami?', 'osobno', 'łącznie', 'dywizem', '„Nie” z czasownikami piszemy osobno.'],
  // „zwykle”: osobno piszemy je tylko w przeciwstawieniu (nie miły, lecz szorstki).
  [1, 'Jak zwykle piszemy „nie” z przymiotnikami?', 'łącznie', 'osobno', 'dywizem', 'Zazwyczaj łącznie: niemiły.'],
  [1, 'Co to za część mowy: „stół”?', 'rzeczownik', 'czasownik', 'przymiotnik', 'Stół nazywa przedmiot.'],
  [1, 'Co to za część mowy: „czytać”?', 'czasownik', 'rzeczownik', 'przysłówek', 'Czytać oznacza czynność.'],
  [1, 'Co to za część mowy: „wysoki”?', 'przymiotnik', 'rzeczownik', 'czasownik', 'Odpowiada na pytanie „jaki?”.'],
  [1, 'Co to za część mowy: „szybko”?', 'przysłówek', 'rzeczownik', 'przymiotnik', 'Odpowiada na pytanie „jak?”.'],
  [1, 'Synonim słowa „szczęśliwy”?', 'radosny', 'smutny', 'zmęczony', 'Radosny ma podobne znaczenie.'],
  [1, 'Przeciwieństwo słowa „głośny”?', 'cichy', 'donośny', 'hałaśliwy', 'Antonim: głośny ↔ cichy.'],
  [1, 'Jaki rodzaj ma słowo „okno”?', 'nijaki', 'męski', 'żeński', 'To okno, to ono — nijaki.'],
  [1, 'Znak na końcu pytania?', '?', '!', '…', 'Pytanie kończymy znakiem zapytania.'],
  // „domów” to też liczba mnoga (dopełniacz), więc pytamy o konkretną formę.
  [1, 'Jeden dom, dwa…?', 'domy', 'domów', 'domu', 'Dwa domy: mianownik liczby mnogiej.'],
  // Poziom 2 — pisownia, odmiana, wyrazy pokrewne
  [2, 'Które słowo jest poprawne?', 'szczęście', 'szczęśćie', 'sczęście', 'Poprawna pisownia: szczęście.'],
  [2, 'Które słowo jest poprawne?', 'wyjątek', 'wyjontek', 'wyjatek', 'Poprawna pisownia: wyjątek.'],
  [2, 'Które słowo jest poprawne?', 'córka', 'curka', 'czórka', 'Poprawna pisownia: córka.'],
  [2, 'Które słowo jest poprawne?', 'trudny', 'trutny', 'tródny', 'Trudny: trudniejszy, więc d.'],
  [2, 'Które słowo jest poprawne?', 'chmura', 'hmura', 'chmóra', 'Poprawna pisownia: chmura.'],
  [2, 'Wyraz pokrewny do „las”?', 'leśny', 'lampa', 'lato', 'Wspólny rdzeń: las – leśny.'],
  [2, 'Zdrobnienie słowa „kot”?', 'kotek', 'kocur', 'kocisko', 'Zdrobnienie: kotek.'],
  [2, 'Kto opowiada historię w utworze?', 'narrator', 'adresat', 'puenta', 'Historię opowiada narrator.'],
  [2, 'Kto pisze książki?', 'autor', 'bohater', 'czytelnik', 'Książki pisze autor.'],
  [2, 'Idę do ___.', 'szkoły', 'szkołę', 'szkołą', 'Po „do” używamy dopełniacza.'],
  [2, 'Nie mam ___.', 'pieniędzy', 'pieniądze', 'pieniądzów', 'Po „nie mam” dopełniacz.'],
  [2, 'Czas przeszły od „czytam”?', 'czytałem', 'czytam', 'przeczytam', 'Czas przeszły: czytałem.'],
  [2, 'Przysłówek od „dobry”?', 'dobrze', 'dobry', 'dobroć', 'Jak? — dobrze.'],
  [2, 'Jakie znaki mogą kończyć zdanie rozkazujące?', '. albo !', '?', ',', 'Spokojne polecenie może kończyć się kropką, a mocny rozkaz — wykrzyknikiem.'],
  [2, 'Przeciwieństwo słowa „wąski”?', 'szeroki', 'długi', 'cienki', 'Antonim: wąski ↔ szeroki.'],
  [2, 'Ile sylab ma „książka”?', '2', '3', '1', 'Książ-ka: dwie sylaby.'],
  // Poziom 3 — trudniejsza ortografia i język
  [3, 'Które słowo jest poprawne?', 'żołądź', 'żołondź', 'rzołądź', 'Poprawna pisownia: żołądź.'],
  [3, 'Które słowo jest poprawne?', 'bohater', 'bochater', 'bohatar', 'Poprawna pisownia: bohater.'],
  [3, 'Które słowo jest poprawne?', 'dziękuję', 'dziekuję', 'dzienkuję', 'Poprawna pisownia: dziękuję.'],
  [3, 'Które słowo jest poprawne?', 'rzadko', 'żadko', 'rzatko', 'Na początku piszemy „rz”, tak jak w wyrazie „rzadki”.'],
  [3, 'Które słowo jest poprawne?', 'wąż', 'wonż', 'wąrz', 'Poprawna pisownia: wąż.'],
  [3, 'Które słowo jest poprawne?', 'jeszcze', 'jeszce', 'jesze', 'Poprawna pisownia: jeszcze.'],
  [3, 'Środek stylistyczny: „biały jak śnieg”?', 'porównanie', 'metafora', 'epitet', 'Porównanie łączy „jak”.'],
  [3, 'Środek stylistyczny: „wysoki chłopiec”?', 'epitet', 'porównanie', 'wykrzyknienie', 'Epitet to przymiotnik określający rzeczownik.'],
  [3, 'Wyraz bliskoznaczny do „wędrować”?', 'podróżować', 'stać', 'spać', 'Wędrować ≈ podróżować.'],
  [3, 'Przeciwieństwo słowa „odwaga”?', 'tchórzostwo', 'siła', 'mądrość', 'Antonim: odwaga ↔ tchórzostwo.'],
  [3, 'Wołacz od „Ola”?', 'Olu', 'Olo', 'Oli', 'Wołacz: Olu!'],
  [3, 'Narzędnik od „kot”?', 'kotem', 'kotu', 'kota', 'Z kim? z czym? — kotem.'],
  [3, 'Liczba mnoga słowa „człowiek”?', 'ludzie', 'człowieki', 'człowiecy', 'Forma wyjątkowa: ludzie.'],
  [3, 'Który wyraz ma pisownię „ó”?', 'stół', 'rzeka', 'chleb', 'Stół: stoły (ó wymienia się na o).'],
  [3, 'Kto jest nadawcą wiersza?', 'podmiot', 'adresat', 'narrator', 'W wierszu mówi podmiot liryczny.'],
  [3, 'Cechy bohatera opisuje się jego…?', 'charakterystyką', 'ortografią', 'interpunkcją', 'Opis postaci to charakterystyka.'],
]);

export const SURFER_ENGLISH_POOL: readonly SurferPoolItem[] = build('en', SURFER_ENGLISH_CHAPTER, [
  // Level 1 — basics
  [1, 'Opposite of “big”?', 'small', 'heavy', 'tall', 'Big ↔ small.'],
  [1, 'Opposite of “hot”?', 'cold', 'warm', 'dry', 'Hot ↔ cold.'],
  [1, 'Opposite of “fast”?', 'slow', 'quick', 'late', 'Fast ↔ slow.'],
  [1, 'Plural of “child”?', 'children', 'childs', 'childes', 'Irregular plural: children.'],
  [1, 'Plural of “mouse”?', 'mice', 'mices', 'mousen', 'Irregular plural: mice.'],
  [1, 'I ___ a student.', 'am', 'is', 'are', 'With “I” we use “am”.'],
  [1, 'She ___ a teacher.', 'is', 'am', 'are', 'With “she” we use “is”.'],
  [1, 'They ___ friends.', 'are', 'is', 'am', 'With “they” we use “are”.'],
  [1, 'Polish “pies” in English?', 'dog', 'cat', 'cow', 'Pies = dog.'],
  [1, 'Polish “szkoła” in English?', 'school', 'shool', 'skool', 'Szkoła = school.'],
  [1, 'Polish “woda” in English?', 'water', 'wather', 'milk', 'Woda = water.'],
  [1, 'Colour of grass?', 'green', 'blue', 'red', 'Grass is green.'],
  [1, 'Day after Monday?', 'Tuesday', 'Sunday', 'Friday', 'Monday, then Tuesday.'],
  [1, 'Number after “nine”?', 'ten', 'eight', 'eleven', 'Nine, then ten.'],
  [1, 'Opposite of “open”?', 'close', 'break', 'start', 'Open ↔ close.'],
  [1, 'Opposite of “up”?', 'down', 'left', 'over', 'Up ↔ down.'],
  // Level 2 — grammar and vocabulary
  [2, 'He ___ football every day.', 'plays', 'play', 'playing', 'Present Simple, he → plays.'],
  [2, 'Past of “go”?', 'went', 'goed', 'gone', 'Irregular verb: went.'],
  [2, 'Past of “eat”?', 'ate', 'eated', 'eaten', 'Irregular verb: ate.'],
  [2, 'Past of “see”?', 'saw', 'seed', 'seen', 'Irregular verb: saw.'],
  [2, 'Plural of “woman”?', 'women', 'womans', 'womens', 'Irregular plural: women.'],
  [2, 'Plural of “tooth”?', 'teeth', 'tooths', 'teeths', 'Irregular plural: teeth.'],
  [2, 'There ___ two books on the desk.', 'are', 'is', 'be', 'Plural noun → there are.'],
  [2, 'She is ___ than me.', 'taller', 'tallest', 'tall', 'Comparative: taller than.'],
  [2, 'This is the ___ cake ever.', 'best', 'better', 'good', 'Superlative: the best.'],
  [2, 'Polish “lodówka” in English?', 'fridge', 'oven', 'sink', 'Lodówka = fridge.'],
  [2, 'Polish “skarpetki” in English?', 'socks', 'shoes', 'gloves', 'Skarpetki = socks.'],
  [2, 'Where do we sleep?', 'bedroom', 'kitchen', 'garage', 'We sleep in the bedroom.'],
  [2, 'What do we use to write?', 'pen', 'fork', 'spoon', 'We write with a pen.'],
  [2, 'Fifth month of the year?', 'May', 'June', 'April', 'January, February, March, April, May.'],
  [2, 'Question word for place?', 'where', 'when', 'who', 'Where asks about a place.'],
  [2, 'Question word for a person?', 'who', 'what', 'why', 'Who asks about a person.'],
  // Level 3 — harder
  [3, 'I have lived here ___ 2020.', 'since', 'for', 'ago', '“Since” + a point in time.'],
  [3, 'I have lived here ___ five years.', 'for', 'since', 'from', '“For” + a period of time.'],
  [3, 'If it rains, we ___ at home.', 'stay', 'stayed', 'would', 'This describes a habit. Use the present simple in both clauses (zero conditional).'],
  [3, 'She asked me ___ I was tired.', 'if', 'that', 'than', 'Reported question uses “if”.'],
  [3, 'Past participle of “write”?', 'written', 'wrote', 'writed', 'Irregular verb: written.'],
  [3, 'Past participle of “take”?', 'taken', 'took', 'taked', 'Irregular verb: taken.'],
  [3, 'Past of “buy”?', 'bought', 'buyed', 'boughten', 'Irregular verb: bought.'],
  [3, 'Past of “think”?', 'thought', 'thinked', 'thoughten', 'Irregular verb: thought.'],
  [3, 'Opposite of “expensive”?', 'cheap', 'costly', 'rich', 'Expensive ↔ cheap.'],
  [3, 'Opposite of “arrive”?', 'leave', 'come', 'enter', 'Arrive ↔ leave.'],
  [3, 'Synonym of “big”?', 'large', 'tiny', 'narrow', 'Big ≈ large.'],
  [3, 'Synonym of “begin”?', 'start', 'finish', 'stop', 'Begin ≈ start.'],
  [3, 'Person who teaches?', 'teacher', 'doctor', 'driver', 'A teacher teaches.'],
  [3, 'Polish “ostrożny” in English?', 'careful', 'careless', 'angry', 'Ostrożny = careful.'],
  [3, 'Polish “pożyczyć komuś” in English?', 'lend', 'borrow', 'lose', 'Lend = pożyczyć komuś.'],
  [3, 'Polish “pożyczyć od kogoś” in English?', 'borrow', 'lend', 'give', 'Borrow = pożyczyć od kogoś.'],
]);
