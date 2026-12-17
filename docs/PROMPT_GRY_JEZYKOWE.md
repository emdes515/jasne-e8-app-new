# Prompt główny: nowe gry językowe E8 (polski + angielski)

Wklej całość na początek sesji, w której robimy daną grę. Najpierw ustalamy plan, dopiero potem kod.

## Kontekst projektu

- Aplikacja Next.js (JASNE E8), dev na `localhost:3111`, kod w `src/`.
- Katalog gier: `src/data/games/` (`index.ts`, `memoryGames.ts`, `blitzGames.ts`, `surferGame.ts`, `languageGames.ts`).
- Typy gier i konfiguracje silników: `src/types/games.ts`. Przedmioty: `SubjectId = 'math' | 'polish' | 'english'`.
- Silniki: `src/components/games/engines/` (`GameEngineHost.tsx` jest wspólną powłoką: intro, runda, podsumowanie, nagrody).
- Hub: `src/components/games/GamesHubView.tsx`. Dla polskiego i angielskiego pokazuje 3 gry z `getLanguageGames(subject)`.
- Zasady gier: bez utraty serc, pomyłka resetuje tylko serię/combo. Dostępność: obsługa klawiatury, `aria-label`, `prefers-reduced-motion`, motywy Nocturne Dark i Solar Light.
- Animacje: kafelki wchodzą i wychodzą osobno (ease-out wejście, ease-in wyjście), tak jak w Lumi Surferze. Przy pytaniach z limitem czasu pokazujemy pasek czasu.
- Treści pytań pisze Claude, ale każdą pulę musi przejrzeć polonista lub anglista przed wypuszczeniem do uczniów.

## Zasady pracy

1. Zanim cokolwiek zmienisz: przeczytaj pliki, których dotyka zmiana (silnik, typy, katalog, hub, `GameEngineHost`).
2. Najpierw przedstaw plan: pliki do zmiany, nowe typy, kształt danych, ryzyka. Czekaj na akceptację.
3. Najmniejsza kompletna zmiana. Używaj istniejących silników i wzorców, nowy silnik tylko tam, gdzie to konieczne.
4. Po zmianach: `npx tsc --noEmit -p .` (ignoruj błędy TS6053 o `.next/types`), sprawdzenie w przeglądarce na `localhost:3111`, a w raporcie napisz, co sprawdzone, a co nie.
5. Nie zmieniaj obecnych gier matematycznych ani Surfera, chyba że plan to przewiduje.

## Kolejność prac

Ustalona kolejność: dyktando błędów, potem oś czasu, na końcu dopasuj pary. Robimy jedną grę na raz.

### Gra 1: Dyktando błędów (nowy silnik)

- Cel: krótki tekst z 3 celowymi błędami ortograficznymi, uczeń klika błędne wyrazy i widzi poprawkę z regułą (ó/u, rz/ż, ch/h, nie łącznie/osobno).
- Silnik nowy: dodać typ `GameEngineType`, interfejs konfiguracji w `types/games.ts`, komponent silnika, wpis w `GameEngineHost`, wpis w `validateCatalog`.
- Dotyczy polskiego. Angielska wersja (np. „znajdź błąd w zdaniu”) jest opcjonalna.
- Do ustalenia: limit czasu z paskiem, liczba tekstów w puli, jak oznaczać wyrazy klikalne dla czytnika ekranu.

### Gra 2: Oś czasu lektur i epok (nowy silnik)

- Cel: uczeń układa lektury lub epoki w kolejności chronologicznej (np. Mickiewicz, Prus, Sienkiewicz, Kamiński). Za wzór może posłużyć `StepBuilderEngine` (ponumerowane sloty plus wymieszane kafelki).
- Do ustalenia: czy da się to zrobić na istniejącym `step_builder` (zmieniamy tylko dane i tytuł), czy potrzebny jest osobny silnik z osią. Jeśli `step_builder` wystarczy, nie piszemy nowego silnika.
- Dotyczy tylko polskiego. Dla angielskiego można rozważyć „ułóż zdanie z klocków” na tym samym silniku.
- Pytanie do mnie: jakie epoki i lektury obejmujemy (lista lektur obowiązkowych E8 jest w `src/data/polishLekturyPassports.ts`).

### Gra 3: Dopasuj pary (silnik `pair_connect`, już istnieje)

- Cel: dwie kolumny, tap lub klawiatura, bez drag&drop. Typ `PairConnectConfig` jest w `types/games.ts`, a `PairConnectEngine.tsx` w `engines/`, ale żadna gra go jeszcze nie używa.
- Polski: autor i lektura, wyraz i część mowy, frazeologizm i znaczenie, wyraz i synonim.
- Angielski: słówko i tłumaczenie, czasownik i forma Past Simple, przymiotnik i antonim, czasownik i przyimek.
- Zakres: pule danych (po ok. 12–16 par na przedmiot, runda losuje 6–8), definicje gier `game_pairs_polish` i `game_pairs_english` w `languageGames.ts`, obsługa w `getGameConfigForChapter`, trzecia/czwarta karta w hubie.
- Do ustalenia: `checkMode` (`instant` czy `batch`), czy dodajemy gry do 4. slotu w hubie, czy zostaje układ 1 + 2.

## Co ma zwrócić Claude przed kodowaniem

- Krótki plan dla wskazanej gry: lista plików, kształt danych, otwarte pytania (maks. 5).
- Szacunek: ile treści trzeba napisać i co wymaga przeglądu merytorycznego.
- Dopiero po mojej akceptacji: implementacja, typecheck, sprawdzenie w przeglądarce, krótki raport.
