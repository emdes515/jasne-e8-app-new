# E8 Learning Methodology (SSOT)

> Jedno źródło prawdy dla sposobu nauczania w aplikacji Jasne E8.
> Dotyczy wszystkich trzech przedmiotów: matematyki, języka polskiego i języka angielskiego.
> Zmiany w treści lekcji muszą być spójne z tym dokumentem.

## Zasada nadrzędna: stopniowanie, nie zalew

Nikt nie uczy się skutecznie, gdy dostaje wszystko naraz. Każda lekcja prowadzi ucznia
małymi krokami: od sytuacji, którą zna z życia, przez konkret i przykład, aż po pułapkę
egzaminacyjną i samodzielne zadania. Teoria w jednej lekcji to maksymalnie 4 karty Bento.
Reszta przychodzi później, w grze i w zadaniach.

## 4-Step E8 Learning Framework (krok 1-4) + domknięcie (krok 5-6)

| Krok | Matematyka | Język polski | Język angielski |
|---|---|---|---|
| 1. Wejście | Esencja | Kontekst i Lektura/Zasada | Sytuacja z życia / Dialog |
| 2. Narzędzie | Wzory CKE | Klucz CKE | Złota konstrukcja i zwroty |
| 3. Model | Krok po kroku | Wzorcowy przykład | Model: jak to brzmi u nas |
| 4. Kontrast | Pułapka E8 | Typowy błąd | Pułapka PL-EN (false friends) |
| 5. Gra | Mini-gra | Mini-gra | Mini-gra |
| 6. Samodzielnie | Zadania (stopniowana trudność) | Czytanie / Język / Pisanie | Słuchanie MP3 / Reakcje / E-mail |

### Dlaczego ten szkielet działa

1. **Krok 1 zahacza o życie.** Zamiast definicji: historia, sytuacja lub dialog, które uczeń
   rozpoznaje (kurtka na wyprzedaży, spotkanie z kolegą, e-mail do wymiany).
2. **Krok 2 daje narzędzie w najczystszej postaci.** Wzór, schemat lub gotowy zwrot: krótko,
   bez ozdobników, z podpowiedzią "kiedy tego użyć".
3. **Krok 3 pokazuje, nie opowiada.** Przykład liczony lub analizowany krok po kroku,
   z krótkim komentarzem przy każdym kroku.
4. **Krok 4 stawia na kontraście.** Uczeń najpierw widzi błąd ("ŹLE"), potem wersję dobrą
   ("DOBRZE") i jedno zdanie wyjaśnienia. Kontrast zapamiętuje się lepiej niż reguła.
5. **Krok 5 przekłada na zabawę.** Mini-gra ćwiczy to samo w formie interaktywnej.
6. **Krok 6 oddaje pałeczkę.** Zadania od najłatwiejszych do egzaminacyjnych, więc trudność
   rośnie razem z pewnością siebie ucznia.

## Mapowanie frameworka na kod

Kroki 1-4 to cztery karty teorii typu `BentoTheoryCard` w [bentoChapterGuides.ts](../src/data/bentoChapterGuides.ts):

- `essence` = krok 1 (wejście: esencja / kontekst i lektura / sytuacja z życia)
- `formulas` = krok 2 (narzędzie: wzory CKE / klucz CKE / złota konstrukcja)
- `example` = krok 3 (model krok po kroku)
- `trap` = krok 4 (pułapka: kontrast ŹLE vs DOBRZE)

Krok 5 realizują mini-gry (patrz `src/data/lessonMiniGames.ts` i katalog `src/data/games`).
Krok 6 to zadania przypisane do lekcji (`tasks` w `LessonDefinition`), ułożone od najprostszych
do egzaminacyjnych.

## Zasady pisania treści (wszystkie przedmioty)

1. **Jedna karta = jedna myśl.** Jeśli potrzeba "a przy okazji", to znaczy, że to osobna lekcja.
2. **Najpierw sytuacja, potem reguła.** Uczeń ma najpierw zobaczyć, PO CO się tego uczy.
3. **Konkret bije abstrakcję.** Zamiast "wielkość fizyczna" konkretny przykład z liczbą lub cytatem.
4. **Język nastolatka, bez ściemy.** Luźny ton, ale zero rzekomego "żargonu młodzieżowego"
   i zero pustych fraz ("fascynujący", "kluczowy", "niezwykły").
5. **Pułapka zawsze w parach.** Najpierw autentyczny błąd (tak jak zrobiłby go uczeń),
   potem wersja poprawna i jedno zdanie: czemu to działa.
6. **Zero ściany tekstu.** Maksymalnie 4-5 punktów na kartę, każde 1-2 zdania.
7. **Przykłady z arkuszy CKE.** Nazwy zadań, konteksty i style odpowiedzi odwzorowują
   prawdziwe arkusze egzaminacyjne, nie wymyślone "zadania podręcznikowe".

## Progresja między lekcjami

- Rozdział zaczyna się od lekcji narzędziowych (krok 1-4 na małym materiale),
  kończy lekcjami syntezującymi (dłuższe zadania, całe formy wypowiedzi).
- Częstość powtórzeń: każdy kolejny rozdział przywołuje przynajmniej jeden element
  z wcześniejszego (np. wzór procentowy wraca w zadaniach geometrycznych).
- Zadania w jednej lekcji idą od zamkniętych/krótkich do otwartych/egzaminacyjnych.

## Co sprawdzić przed zmianą treści

- Czy karta `essence` otwiera się sytuacją lub konkretem, a nie definicją?
- Czy `example` da się policzyć lub prześledzić krok po kroku bez zaglądania gdziekolwiek indziej?
- Czy `trap` pokazuje błąd, który uczeń naprawdę popełnia (najlepiej z danych z arkuszy CKE)?
- Czy po mini-grze i zadaniach uczeń widział każdy element kart co najmniej dwa razy w innej formie?
