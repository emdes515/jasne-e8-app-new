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

export const SURFER_POLISH_POOL: readonly SurferPoolItem[] = build('pl', SURFER_POLISH_CHAPTER, [
  // Poziom 1 — ortografia i podstawy
  [1, 'Które słowo jest napisane poprawnie?', 'rzeka', 'żeka', 'rzeca', 'Poprawna pisownia to „rzeka”.'],
  [1, 'Które słowo jest napisane poprawnie?', 'ogród', 'ogrud', 'ogrót', 'Ogród: o wymienia się na ó (ogrody), więc piszemy ó.'],
  [1, 'Które słowo jest napisane poprawnie?', 'chleb', 'hleb', 'chlep', 'Poprawna pisownia to „chleb”.'],
  [1, 'Jak piszemy „nie” z czasownikami?', 'osobno', 'łącznie', 'z dywizem', '„Nie” z czasownikami piszemy osobno: nie lubię.'],
  [1, 'Jak zazwyczaj piszemy „nie” z przymiotnikami?', 'łącznie', 'osobno', 'z dywizem', '„Nie” z przymiotnikami piszemy zazwyczaj łącznie: niemiły.'],
  [1, 'Kiedy piszemy wielką literą?', 'na początku zdania i w nazwach własnych', 'w każdym rzeczowniku', 'w każdym czasowniku', 'Wielką literą piszemy początek zdania i nazwy własne.'],
  [1, 'Które słowo jest rzeczownikiem?', 'stół', 'biec', 'szybki', 'Rzeczownik nazywa osoby, rzeczy i zjawiska: stół.'],
  [1, 'Które słowo jest czasownikiem?', 'czytać', 'książka', 'ciekawy', 'Czasownik oznacza czynność: czytać.'],
  [1, 'Które słowo jest przymiotnikiem?', 'wysoki', 'wysokość', 'wspinać', 'Przymiotnik odpowiada na pytanie „jaki?”: wysoki.'],
  [1, 'Podaj mianownik liczby mnogiej słowa „dom”.', 'domy', 'domów', 'domu', 'Mianownik liczby mnogiej to „domy”.'],
  [1, 'Który znak kończy zdanie pytające?', '?', '!', '…', 'Zdanie pytające kończymy znakiem zapytania.'],
  [1, 'Wybierz synonim słowa „szczęśliwy”.', 'radosny', 'smutny', 'zmęczony', 'Synonim ma podobne znaczenie: szczęśliwy = radosny.'],
  [1, 'Wybierz przeciwieństwo słowa „głośny”.', 'cichy', 'donośny', 'hałaśliwy', 'Antonim ma znaczenie przeciwne: głośny ↔ cichy.'],
  [1, 'Które słowo jest napisane poprawnie?', 'żółw', 'rzółw', 'żułw', 'Poprawna pisownia to „żółw”.'],
  [1, 'Jaki rodzaj gramatyczny ma rzeczownik „okno”?', 'nijaki', 'męski', 'żeński', 'To okno, to ono — rodzaj nijaki.'],
  [1, 'Ile sylab ma słowo „książka”?', '2', '3', '1', 'Książ-ka: dwie sylaby.'],
  // Poziom 2 — interpunkcja, części mowy, lektury
  [2, 'Które zdanie ma poprawnie postawiony przecinek?', 'Wiem, że przyjdziesz.', 'Wiem że, przyjdziesz.', 'Wiem że przyjdziesz,', 'Przed „że” stawiamy przecinek.'],
  [2, 'Które zdanie nie zawiera błędu ortograficznego?', 'Chciałbym pójść na spacer.', 'Chciałbym pujść na spacer.', 'Chciałbym pójść na spacerz.', 'Poprawnie: „pójść” i „spacer”.'],
  [2, 'Które słowo jest napisane poprawnie?', 'szczęście', 'szczęśćie', 'sczęście', 'Poprawna pisownia to „szczęście”.'],
  [2, 'Które słowo jest przysłówkiem?', 'szybko', 'szybki', 'szybkość', 'Przysłówek odpowiada na pytanie „jak?”: szybko.'],
  [2, 'W którym zdaniu użyto czasu przeszłego?', 'Wczoraj czytałem książkę.', 'Jutro przeczytam książkę.', 'Teraz czytam książkę.', 'Czas przeszły: czytałem.'],
  [2, 'Które zdanie jest pytaniem?', 'Czy pójdziesz ze mną do kina?', 'Chodź ze mną do kina.', 'Idę do kina.', 'Pytanie zaczyna się od „czy” i kończy znakiem zapytania.'],
  [2, 'Jak nazywa się osoba, która pisze książki?', 'autor', 'narrator', 'bohater', 'Książki pisze autor.'],
  [2, 'Co znaczy „mieć głowę na karku”?', 'być rozsądnym', 'mieć zły humor', 'być bardzo wysokim', 'Związek frazeologiczny oznacza: być zaradnym i rozsądnym.'],
  [2, 'Wybierz poprawną formę: „Nie mam ___.”', 'pieniędzy', 'pieniądze', 'pieniądzów', 'Po „nie mam” używamy dopełniacza: pieniędzy.'],
  [2, 'Które słowo jest rzeczownikiem w liczbie mnogiej?', 'okna', 'okno', 'oknem', 'Liczba mnoga: okna.'],
  [2, 'Które słowo jest pokrewne do słowa „las”?', 'leśny', 'lampa', 'lato', 'Wyrazy pokrewne mają wspólny rdzeń: las – leśny.'],
  [2, 'Kto opowiada historię w utworze?', 'narrator', 'adresat', 'puenta', 'Historię opowiada narrator.'],
  [2, 'Wybierz poprawną formę: „Idę do ___.”', 'szkoły', 'szkołę', 'szkołą', 'Po „do” używamy dopełniacza: do szkoły.'],
  [2, 'Które słowo jest napisane poprawnie?', 'wyjątek', 'wyjontek', 'wyjatek', 'Poprawna pisownia to „wyjątek”.'],
  [2, 'Które zdanie ma poprawnie zapisane „nie”?', 'Nie czytam komiksów.', 'Niewiem, co robić.', 'Nie-widzę tego.', 'Z czasownikami „nie” piszemy osobno.'],
  [2, 'Które słowo jest zdrobnieniem słowa „kot”?', 'kotek', 'kocur', 'kocisko', 'Zdrobnienie: kotek.'],
  // Poziom 3 — środki stylistyczne, lektury, gramatyka
  [3, '„Cichy wieczór” — czym jest słowo „cichy”?', 'epitetem', 'onomatopeją', 'apostrofą', 'Epitet określa rzeczownik i go opisuje.'],
  [3, '„Szybki jak błyskawica” to przykład:', 'porównania', 'personifikacji', 'apostrofy', 'Porównanie łączy dwa elementy słowem „jak”.'],
  [3, '„Wiatr szeptał do drzew” to przykład:', 'personifikacji', 'onomatopei', 'porównania', 'Personifikacja nadaje cechy ludzkie zjawiskom przyrody.'],
  [3, 'Które słowo jest dźwiękonaśladowcze?', 'kukuryku', 'kurnik', 'kogut', 'Onomatopeja naśladuje dźwięk: kukuryku.'],
  [3, '„O, morze! Czemu tak szumisz?” — to przykład:', 'apostrofy', 'porównania', 'epitetu', 'Apostrofa to bezpośredni zwrot do adresata.'],
  [3, 'Utwór z dialogami, wystawiany w teatrze, to:', 'dramat', 'epika', 'liryka', 'Dramat jest przeznaczony do wystawienia na scenie.'],
  [3, 'Kto napisał komedię „Zemsta”?', 'Aleksander Fredro', 'Adam Mickiewicz', 'Henryk Sienkiewicz', '„Zemsta” to komedia Aleksandra Fredry.'],
  [3, 'Kto jest autorem „Pana Tadeusza”?', 'Adam Mickiewicz', 'Juliusz Słowacki', 'Bolesław Prus', '„Pan Tadeusz” to epopeja Adama Mickiewicza.'],
  [3, 'Kto napisał „Małego Księcia”?', 'Antoine de Saint-Exupéry', 'Jules Verne', 'Charles Dickens', '„Mały Książę” to dzieło Antoine’a de Saint-Exupéry’ego.'],
  [3, 'Kto jest autorem noweli „Latarnik”?', 'Henryk Sienkiewicz', 'Bolesław Prus', 'Eliza Orzeszkowa', '„Latarnika” napisał Henryk Sienkiewicz.'],
  [3, 'Ile orzeczeń ma zdanie: „Wróciłem do domu i zjadłem obiad.”?', '2', '1', '3', 'Orzeczenia: „wróciłem” i „zjadłem”.'],
  [3, 'W jakim przypadku stoi słowo „kota” w zdaniu „Nie ma kota.”?', 'dopełniacz', 'biernik', 'narzędnik', 'Po „nie ma” pytamy: kogo? czego? — to dopełniacz.'],
  [3, 'Jaki jest stopień najwyższy przymiotnika „dobry”?', 'najlepszy', 'lepszy', 'najdobrzejszy', 'dobry – lepszy – najlepszy.'],
  [3, 'Wybierz synonim słowa „wędrować”.', 'podróżować', 'zatrzymywać', 'pisać', 'Wędrować znaczy tyle co podróżować.'],
  [3, 'Które zdanie jest w stronie biernej?', 'Dom został zbudowany w rok.', 'Zbudowałem dom w rok.', 'Buduję dom.', 'Strona bierna: „został zbudowany”.'],
  [3, 'Jak nazywa się powtórzenie głoski na początku sąsiednich wyrazów?', 'aliteracja', 'epitet', 'anafora', 'Aliteracja to powtarzanie głosek, np. „Wrzeszczy wrona”.'],
]);

export const SURFER_ENGLISH_POOL: readonly SurferPoolItem[] = build('en', SURFER_ENGLISH_CHAPTER, [
  // Tier 1 — basics
  [1, 'She ___ a student.', 'is', 'am', 'are', 'Z „she” używamy „is”.'],
  [1, 'I ___ reading a book now.', 'am', 'is', 'are', 'Z „I” używamy „am”.'],
  [1, 'How many days are there in a week?', 'seven', 'five', 'nine', 'W tygodniu jest siedem dni: seven.'],
  [1, 'What is the opposite of “big”?', 'small', 'tall', 'heavy', 'Przeciwieństwo „big” to „small”.'],
  [1, 'What is the plural of “child”?', 'children', 'childs', 'childes', 'Nieregularna liczba mnoga: child – children.'],
  [1, 'There ___ two apples on the table.', 'are', 'is', 'be', 'Liczba mnoga: „there are”.'],
  [1, 'What is “pies” in English?', 'dog', 'cat', 'horse', 'Pies to „dog”.'],
  [1, 'She ___ got a brother.', 'has', 'have', 'haves', 'Z „she” używamy „has got”.'],
  [1, 'He eats ___ egg every morning.', 'an', 'a', 'some', 'Przed samogłoską: „an egg”.'],
  [1, 'Which colour do you get when you mix blue and yellow?', 'green', 'purple', 'orange', 'Niebieski + żółty = zielony (green).'],
  [1, 'Which word is a day of the week?', 'Tuesday', 'April', 'winter', 'Tuesday to wtorek.'],
  [1, 'My birthday is ___ May.', 'in', 'on', 'at', 'Z nazwami miesięcy: „in May”.'],
  [1, 'I ___ pizza.', 'like', 'likes', 'liking', 'Z „I” czasownik bez końcówki: „I like”.'],
  [1, 'It is 7:30. We say: “half past ___.”', 'seven', 'six', 'eight', '7:30 to „half past seven”.'],
  [1, '___ you like tea?', 'Do', 'Does', 'Are', 'Pytanie z „you”: „Do you like…?”.'],
  [1, 'What is the opposite of “hot”?', 'cold', 'sunny', 'dry', 'Przeciwieństwo „hot” to „cold”.'],
  // Tier 2 — grammar
  [2, 'Yesterday I ___ to the cinema.', 'went', 'go', 'goed', 'Past simple od „go” to „went”.'],
  [2, 'She is ___ than her sister.', 'taller', 'tallest', 'more tall', 'Stopień wyższy krótkich przymiotników: taller.'],
  [2, 'If it rains, we ___ at home.', 'will stay', 'stayed', 'would stayed', 'Pierwszy okres warunkowy: if + present, will + bezokolicznik.'],
  [2, 'I have lived here ___ 2015.', 'since', 'for', 'from', '„Since” + punkt w czasie (od 2015).'],
  [2, 'There isn’t ___ milk in the fridge.', 'any', 'some', 'many', 'W przeczeniach z rzeczownikiem niepoliczalnym: „any”.'],
  [2, 'He is good ___ maths.', 'at', 'in', 'on', 'Przyimek: „good at”.'],
  [2, 'How ___ water do you drink a day?', 'much', 'many', 'long', 'Woda jest niepoliczalna: „how much”.'],
  [2, 'They ___ football when it started to rain.', 'were playing', 'play', 'have played', 'Past continuous opisuje czynność w tle: were playing.'],
  [2, 'Which question is correct?', 'Where does she live?', 'Where she lives?', 'Where lives she?', 'Szyk pytania: Where + does + podmiot + bezokolicznik.'],
  [2, 'This is the ___ film I have ever seen.', 'best', 'better', 'most good', 'Stopień najwyższy od „good”: the best.'],
  [2, 'You ___ smoke here. It is forbidden.', 'mustn’t', 'don’t have to', 'needn’t', '„Mustn’t” wyraża zakaz.'],
  [2, 'I’m looking forward to ___ you.', 'seeing', 'see', 'saw', 'Po „look forward to” używamy formy -ing.'],
  [2, 'A person who teaches in a school is a ___.', 'teacher', 'doctor', 'driver', 'Nauczyciel to „teacher”.'],
  [2, '“Can you help me?” — “Sure, ___.”', 'no problem', 'good night', 'see you', '„No problem” to naturalna odpowiedź na prośbę o pomoc.'],
  [2, 'The book ___ by millions of people.', 'was read', 'were read', 'is reading', 'Strona bierna: was + past participle.'],
  [2, 'She asked me where ___.', 'I lived', 'did I live', 'do I live', 'W mowie zależnej szyk jak w zdaniu oznajmującym.'],
  // Tier 3 — B1 structures and idioms
  [3, 'If I ___ rich, I would travel the world.', 'were', 'am', 'will be', 'Drugi okres warunkowy: if + past (were), would + bezokolicznik.'],
  [3, 'She said she ___ tired.', 'was', 'is', 'were', 'Mowa zależna: czas cofamy, is → was.'],
  [3, 'I wish I ___ more time.', 'had', 'have', 'will have', 'Po „wish” o teraźniejszości: past simple (had).'],
  [3, 'He has been working here ___ five years.', 'for', 'since', 'during', '„For” + okres trwania (five years).'],
  [3, 'Neither of the students ___ the answer.', 'knew', 'have knew', 'were knowing', 'Past simple od „know” to „knew”.'],
  [3, 'The meeting was ___ because of the storm.', 'cancelled', 'cancelling', 'cancel', 'Strona bierna: was + cancelled.'],
  [3, 'The phrasal verb “give up” means:', 'stop trying', 'start again', 'continue', '„Give up” oznacza zrezygnować.'],
  [3, 'The phrasal verb “look after” means:', 'take care of', 'search for', 'wait for', '„Look after” to opiekować się.'],
  [3, 'He doesn’t speak French, ___ he speaks German.', 'but', 'because', 'or', '„But” wyraża przeciwstawienie.'],
  [3, 'By the time we arrived, the film ___.', 'had started', 'has started', 'was start', 'Past perfect: czynność wcześniejsza niż inna przeszła.'],
  [3, 'Which sentence is correct?', 'I’m used to getting up early.', 'I’m used to get up early.', 'I used to getting up early.', '„Be used to” + forma -ing.'],
  [3, '“Break a leg!” means:', 'good luck', 'be careful', 'hurry up', 'Idiom życzący powodzenia.'],
  [3, '“It’s raining cats and dogs.” means:', 'it’s raining heavily', 'it’s snowing', 'the weather is nice', 'Idiom oznaczający ulewę.'],
  [3, 'The more you practise, ___ you become.', 'the better', 'better', 'the best', 'Konstrukcja: the more… the better.'],
  [3, 'He was ___ tired that he fell asleep at once.', 'so', 'such', 'too', '„So” + przymiotnik + that.'],
  [3, 'I’d rather ___ at home tonight.', 'stay', 'to stay', 'staying', 'Po „would rather” używamy bezokolicznika bez „to”.'],
]);
