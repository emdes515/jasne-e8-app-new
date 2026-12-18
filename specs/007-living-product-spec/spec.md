# JASNE E8 — specyfikacja aplikacji ucznia

**Gałąź** `feat/wave63b-vault-tab-spec` · **Stan** 18 grudnia 2026 r. · **Baza** `origin/main` (`3c2f54a`)

Dokument opisuje zachowanie aplikacji w tej rewizji. Przy zmianie reguły produktu należy zaktualizować odpowiadający jej scenariusz, wymaganie i kryterium odbioru.

## Scenariusze użytkownika i testy

### 1. Uczeń wraca do nauki (P1)

1. Uczeń wybiera przedmiot, otwiera lekcję i przerywa ją na karcie teorii. Po powrocie „Następny krok” na ekranie Start pozwala wznowić lekcję.
2. Po przejściu przez cztery karty uczeń rozwiązuje zadania. Na karcie teorii studio przedmiotowego (polski, angielski) zaznacza opanowane motywy lub wypowiedzi dialogu. W lekcji matematyki z rozgrzewką może wcześniej połączyć pary bez utraty serc. Po sprawdzeniu odpowiedzi odczytuje wynik z karty i widzi odznakę, jeśli zdobył XP.
3. Jeżeli nie ma rozpoczętej rekomendowanej lekcji, uczeń z błędami otrzymuje skrót do powtórki. Przy pustym Banku błędów widzi propozycję rundy Surfera.

4. W ćwiczeniu Listening uczeń zwalnia nagranie, a następnie wraca do zwykłego tempa. Po lekcji odczytuje skuteczność i odznakę.
5. Po dwóch trafieniach uczeń widzi serię. Po lekcji sprawdza w Lidze XP, ile brakuje mu do awansu. Gdy wyczerpie darmowe pytania do Lumi, może porównać plany lub przejść do wpisania kodu w Profilu.

### 2. Uczeń sprawdza przygotowanie do egzaminu (P1)

1. Uczeń wybiera przedmiot i otwiera dostępny arkusz CKE. Po oddaniu pracy sprawdza podsumowanie i wynik w historii.
2. Aby przećwiczyć jeden dział, ustawia długość i źródło zadań w mini-arkuszu. Przed startem widzi rzeczywistą liczbę zadań, punkty i czas.
3. W Bazie zadań wybiera „Tylko prawdziwe CKE” oraz rocznik. Może rozwiązać pojedyncze zadanie z wyników.

### 3. Uczeń porównuje rekordy (P2)

1. Gość rozgrywa trening Surfera. Zalogowany uczeń online rozpoczyna sesję serwerową i kończy bieg.
2. Uczeń porównuje potwierdzony rekord z wynikami innych graczy. Po przełączeniu na Ligę XP widzi klasyfikację według doświadczenia.
3. Właściciel prywatnego profilu rozpoznaje własny wpis. Inny odbiorca widzi wynik z zamaskowaną tożsamością.

### Przypadki brzegowe

- Gdy Firebase Storage zwraca HTTP 402 lub Firestore odczyt paczek `permission-denied` (403), aplikacja po pierwszym błędzie skraca ścieżkę na całą sesję (`contentPackService.ts`): nie ponawia zapytań i korzysta z zapisanej paczki — konsola nie dostaje powtarzalnych 402/403. Działy i arkusze `cke_sheets_*` we wszystkich instancjach usługi czekają na wynik pierwszego odczytu paczki (`inFlightFirestorePackProbe`). Jeżeli pierwsza próba kończy się odmową, sesja gościa wykonuje tylko ten jeden odczyt paczki. Nawet wymuszone odświeżenie manifestu nie ponawia odczytu paczek po 403. Paczki pobiera się z Firestore jako pojedynczy dokument `content/packs/{packId}` (1 odczyt na paczkę), więc bieżące treści nie generują błędów 402 na planie Spark. Dla niedostępnych działów językowych ma też lokalny zapas: po 5 zadań w formacie CKE na każdy z 13 działów (65 łącznie), z ustalonymi ID `local:*`, statycznymi wskazówkami i wyjaśnieniem krok po kroku; zapas zasila też Bazy zadań i Mini-arkusz. Pierwszy dział każdego języka zachowuje kanoniczne ID lekcji startowej. Zachowuje dostępne materiały z chmury i pamięci urządzenia.
- Gdy filtr mini-arkusza zwraca za mało zadań, uczeń może uruchomić krótszy zestaw. Przy zerze wyników przycisk startu jest nieaktywny.
- Ponowne przesłanie zakończenia tej samej rozliczonej sesji Surfera zwraca poprzedni wynik bez powtórnej nagrody.

## Wymagania

### Wymagania funkcjonalne

#### Przedmioty, zadania i dostęp

- **FR-01.** Aktywny przedmiot określa ścieżkę Nauki, katalog Gier i pulę Egzaminu. Matematyka (`math`) ma 7 działów, język polski (`polish`) 7, a język angielski (`english`) 6. Dolny pasek mobilny (`BottomTabBar.tsx` / `gameNavigation.ts`) prezentuje 5 zakładek (`Start`, `Nauka`, `Gry`, `Egzamin`, `Profil`), a `Powtórki`, `Ranking` i `Wymagania E8` pozostają dostępne ze Startu, Profilu oraz nawigacji desktopowej (`requirements` podświetla na mobile zakładkę `Egzamin`). Przełącznik przedmiotów (`SubjectSwitcher.tsx`) i ścieżka misji w Nauce (`LearnPathView.tsx`) korzystają z wektorowych emblematów 3D SVG (`SubjectBadgeSvg`) oraz wektorowych flag Polski i Wielkiej Brytanii (`SubjectFlagSvg`).
- **FR-02.** Paczki obsługują siedem typów zadań CKE. Matematyka zawiera przykłady wszystkich siedmiu.

| Typ w paczce | Odpowiedź ucznia |
| --- | --- |
| `single_choice` | Wybór jednej opcji |
| `true_false_multi` | Ocena prawdziwości kilku zdań |
| `dual_choice` | Dwa powiązane wybory |
| `choice_with_reason` | Wybór odpowiedzi i uzasadnienia |
| `numeric_input` | Wpisanie liczby |
| `open_calculation` | Zapis obliczeń i wyniku |
| `open_proof` | Przedstawienie rozumowania lub dowodu |

- **FR-03.** Pole `origin.kind` rozróżnia oryginał CKE (`cke_official`), wariant JASNE (`jasne_cke_variant`) i zadanie autorskie (`jasne_original`). Odznaka arkusza wymaga oryginału z ustalonym rokiem i sesją.
- **FR-04.** Tryb QA jest domyślnie aktywny. Tylko `NEXT_PUBLIC_QA_UNLOCK_ALL_TASKS=false` go wyłącza. W QA ścieżka Nauki otwiera wszystkie lekcje, sesja obejmuje pełną listę zadań, a brak serc jej nie blokuje.
- **FR-05.** Po wyłączeniu QA gość ma dostęp do pierwszej lekcji każdego przedmiotu. Mikrolekcja obejmuje do 6 zadań, w pierwszej kolejności z Banku błędów. Przy zerze serc sesje kolejnych lekcji są zablokowane.

#### Nauka

- **FR-06.** Metodyka nauczania opisana jest w `docs/E8_LEARNING_METHODOLOGY.md` (SSOT 4-Step E8 Learning Framework + kroki 5–6: Mini-gra i Samodzielne zadania). Teoria Bento obejmuje cztery karty (`essence`, `formulas`, `example`, `trap` w `bentoChapterGuides.ts`). Na matematyce są to „Esencja”, „Wzory”, „Przykład” i „Pułapka E8”; na języku polskim i angielskim tytuły i treść odpowiadają sytuacjom z życia, lekturom, wzorcom i pułapkom PL-EN.
- **FR-06b.** `TaskRunner.tsx` obsługuje specjalistyczne tryby zadań (`specializedMode`) i słowniczek kontekstowy (`glossary`): `step_order` (matematyka — interaktywna karta tap-to-step z odhaczaniem `Krok 1 → Krok 2 → Krok 3` w `StepOrderPreview`), `text_evidence` (polski — klikalne zdania fragmentu w `TextEvidenceExcerpt` mapowane na opcje odpowiedzi), `dialogue_reply` (angielski — rozmowa w dymkach czatu `DialogueThread`) oraz chipy Tap-to-Translate (`GlossaryChips`).
- **FR-07.** Na ostatniej karcie poza trybem powtórki aplikacja osadza minigrę, jeśli dział ma przypisaną rozgrzewkę. Obecne zestawy par dotyczą matematyki. Działy językowe mają własne gry działowe w Nauce i katalogu Gier (Memory, Blitz, Error Hunt, Pary, Oś czasu oraz Surfer z pulą pytań językowych). Uruchomienie gry zapamiętuje przedmiot i dział, a powrót przywraca widok źródłowy, wybrany dział i fokus klawiatury. Podsumowanie lekcji (`LessonSummaryModal`) ma podstawowy przycisk „Zagraj w grę z tego działu”, który deep-linkiem uruchamia polecaną grę działu z zapamiętanym przedmiotem i działem.
- **FR-08.** Uczeń może skorzystać z gotowych wskazówek. Czat z Lumi (AI Tutor) wymaga konta ucznia; uczeń bez Pass E8 Pro ma 3 darmowe sprawdzenia AI na dzień (wg strefy Europa/Warszawa): serwer zlicza je w `users/{uid}/private/entitlements` (`aiQuota.dailyFreeUsed` ważne w dniu `dailyFreeDay`), a interfejs pokazuje licznik „Darmowe pytania dziś: X z 3”. Uwzględnia kontekst teorii lub zadania. Odblokowanie QA nie przyznaje Pro.

#### Gry

- **FR-09.** Gry dostępne w katalogu korzystają z sześciu silników. Wybór zależy od przedmiotu.

| Gra | Silnik | Zadanie gracza | Przedmioty |
| --- | --- | --- | --- |
| Lumi Surfer 3D | `lumi_math_surfer` | Zmienia tor, wybiera bramkę z odpowiedzią i omija przeszkody. | Wszystkie trzy |
| Memory | `memory_match` | Odsłania pasujące karty. | Wszystkie trzy |
| Blitz | `speed_swipe` | Wybiera odpowiedzi pod presją czasu. | Wszystkie trzy |
| Error Hunt | `error_hunt` | Wskazuje błędy w tekście i poznaje reguły. | Polski, angielski |
| Pary (Pairs) | `pair_connect` | Łączy widoczne elementy, np. słowo i tłumaczenie. | Polski, angielski |
| Oś czasu (Timeline) | `step_builder` | Porządkuje lektury lub epoki chronologicznie. | Polski |

- **FR-10.** Gra zapamiętuje lokalnie poziom łatwy, średni (domyślny) lub trudny. Zależnie od gry zmienia się tempo, liczba elementów, czas lub dostępność podpowiedzi. Blitz daje odpowiednio 80, 60 lub 45 sekund i gra sygnał `timerWarning` raz na rundę, gdy zostanie 15 sekund.
- **FR-11.** Surfer ma trzy tory. Gracz zaczyna z trzema tarczami, a co pięć trafień z rzędu odzyskuje jedną do limitu trzech. Utrata ostatniej kończy rundę. Gość lub gracz offline trenuje bez nagród serwerowych. Sterowanie biegiem (przyciski toru, bramki odpowiedzi) ma gładkie krawędzie 3D rysowane przez `box-shadow` z wciśnięciem o 2 px przy naciśnięciu (`LumiMathSurferEngine.tsx`).
- **FR-12.** Serwer odtwarza bieg z zapisu akcji, wartości początkowej generatora, wersji puli i poziomu trudności. Wylicza wynik, aktualizuje rekordy i rozlicza XP oraz monety z uwzględnieniem dziennego limitu. Dźwięk monet gra tylko przy rzeczywistej nagrodzie, a powtórzone wyzwolenia w ciągu 600 ms scalają się w jeden. Katalog gier (`GamesHubView.tsx`) prezentuje pasek korzyści („Co zyskujesz z gier?”: monety → Tarcza Serii & Sklep Lumi, XP → Liga E8, 0 utraty serc) ze skrótem do Sklepu Lumi, a podsumowanie po rundzie (`GameEngineHost.tsx`) wyświetla pasek postępu monet `currentCoins / 450` do Tarczy Serii i szybkie przejście do sklepu.

#### Start i regularność nauki

- **FR-13.** Kalendarz 3D pokazuje siedem dni bieżącego tygodnia (Pn–Nd), dzisiejszy dzień i postęp serii. „Następny krok” stosuje kolejność ze scenariusza 1. Podsumowanie dnia zlicza gry, sprawdzone zadania i ukończone wyzwania.
- **FR-14.** Na każdy dzień gracza aplikacja wybiera trzy różne wyzwania z puli. Karta pokazuje postęp, cel i nagrodę w monetach.
- **FR-15.** Tarcza Serii kosztuje 450 monet. Uczeń może mieć dwie. Jeśli zapas pokrywa całą przerwę, aplikacja zużywa po jednej za opuszczony dzień. W przeciwnym razie zeruje serię i zachowuje tarcze. Widok Profilu i Sklepu Lumi (`ProfileShopView.tsx`) wyróżnia kartę Tarczy Serii z paskiem postępu `currentCoins / 450`, aktualnym stanem zapasu (`0–2/2`) oraz taktylnym przyciskiem zakupu lub czytelnym stanem brakujących monet.

#### Egzamin, Ranking i Wymagania E8

- **FR-16.** Zakładka „Arkusze” udostępnia opublikowane arkusze CKE z co najmniej jednym dostępnym zadaniem. Mini-arkusz pozwala wybrać dział, źródło i wariant 5 zadań na 15 minut lub 8 na 25 minut. Baza zadań filtruje po źródle, dziale i roczniku oraz pokazuje kartę „Popraw 3 błędy” wg aktywnego przedmiotu — uruchamia sesję z Banku błędów (do 3 zadań) z chipami opanowania 0/2 → 2/2.
- **FR-17.** Liga XP w trybie online porządkuje graczy według XP. Widok demonstracyjny używa przykładowych graczy i punktów E8. Tablica Surfera korzysta z wyników rozliczonych przez serwer. Sam rekord treningowy nie wystarcza do publikacji.
- **FR-18.** Na obu tablicach profil gracza poniżej 16 lat lub z wyłączoną widocznością (`leaderboardOptIn=false`) ma dla innych nazwę „Uczeń E8” i ukryte wyposażenie awatara. Właściciel widzi swoje dane.
- **FR-19.** „Wymagania E8” pokazują odliczanie, zakres materiału i harmonogram CKE 2027. W aplikacji zapisano egzaminy od godz. 9.00 — 10 maja polski (150 min), 11 maja matematyka (125 min), 12 maja język obcy (110 min). Termin dodatkowy przypada na 9–11 czerwca, wyniki na 6 lipca.
- **FR-20.** Kalkulator rekrutacyjny sumuje do 100 pkt z egzaminu (procenty z polskiego i matematyki × 0,35, z języka obcego × 0,30) i do 100 pkt ze świadectwa (cztery oceny, wyróżnienie, wolontariat i konkursy).

#### Umiejętności językowe, AI i pierwsze uruchomienie

- **FR-21.** Otwarte odpowiedzi i czat Lumi obsługuje bramka Mistral (`src/lib/mistralAi.ts`): `mistral-small-latest` do oceny i czatu oraz `mistral-ocr-latest` do OCR skanów prac. Ocena uwzględnia przedmiot, rodzaj zadania (`open_calculation`, `open_proof`) i rubrykę. Uczeń może dołączyć zdjęcie rozwiązania: `OpenWorkPhoto` skaluje je do co najwyżej 1280 px i kompresuje do data URL JPEG (`imageBase64`), a `/api/ai/evaluate-open` rozpoznaje tekst przez Mistral OCR przed oceną. Zdalna konfiguracja steruje flagami: `aiTutorEnabled=false` wstrzymuje ocenę AI (aplikacja przechodzi na scorer offline), a `aiPhotoEvalEnabled=false` ukrywa tryb zdjęcia. Bez klucza lub sieci aplikacja przechodzi na ocenę offline bez blokowania odpowiedzi.
- **FR-22.** Lekcje językowe obejmują trzy umiejętności. Reading prezentuje tekst źródłowy z pola `passage` i zadania do niego odniesione. Writing ocenia wypowiedź wg `writingRubric` — online przez AI, offline deterministycznym scorerem rubryki. Listening po angielsku odtwarza nagranie z pola `audioUrl` (pliki MP3 edge-tts w `public/assets/audio/english/`).
- **FR-23.** Interaktywny onboarding (`OnboardingFlow.tsx`) prowadzi nowego ucznia przez wybór przedmiotu i pierwsze wyzwanie w poniżej 30 sekund; każdy krok można pominąć, a wybór zapamiętuje profil.
- **FR-24.** `Pass E8 Pro` kosztuje 29 zł/mc i odblokowuje czat Lumi oraz treści Pro. Kod promocyjny ma format `J8-XXXX-XXXX`; `POST /api/promo/redeem` jednorazowo i atomowo wymienia kod na 30 dni Pro, zapisując niezmienne wpisy w ledgerze (`users/{uid}/ledger/promo_{code}`), co daje idempotencję przy wyścigu. Wpisany w sklepie profilu kod aktywuje Pro bez płatności, a błędny format zwraca komunikat bez rozliczenia.
- **FR-25.** `Gotowość E8` na ekranie Start to mapa opanowania działań z poziomem biegłości na każdy dział. Po zakończonej grze panel „Co dalej?” proponuje kolejny krok: powtórkę błędów, lekcję lub kolejną rundę. „Szybka powtórka 60s” uruchamia zawsze dostępną rundę 5 zadań zamkniętych z aktywnego przedmiotu.

### Główne obiekty danych

- **Lekcja** należy do działu i przedmiotu. Łączy teorię z zadaniami. Zapisana karta lub próba pozwala wrócić do pracy.
- **Arkusz** wskazuje zadania po identyfikatorach. Próba ucznia przechowuje tryb, przedmiot i wynik.
- **Sesja Surfera** łączy gracza z parametrami biegu i rozliczeniem. Statystyki gier obejmują również treningi.

#### Zmiany w falach 27–47

- **FR-27.** W lekcji kolejne poprawne odpowiedzi uruchamiają oznaczenia „Seria x2”, „Seria x3” i „Seria x4+”. Błąd lub 90 sekund bez odpowiedzi kończy serię. Baner „Twoja liga XP” w rankingu pokazuje postęp i brakujące XP dla pięciu rang. Progi to Nowicjusz E8 (0), Tropiciel (500), Taktyk (1500), Mistrz E8 (3500) i Legenda E8 (7000). Na ostatnim poziomie uczeń widzi pełny pasek i potwierdzenie najwyższej rangi. Przycisk prowadzi do Nauki.
- **FR-28.** Gość widzi wskazówkę i zachętę do logowania. Zalogowany uczeń na darmowym planie ma trzy pytania do Lumi dziennie. Po odpowiedzi HTTP 403 z kodem `pro_required` komponent `LessonTutorChatSheet` pokazuje kartę Pass E8 Pro. Uczeń może wpisać kod w Profilu lub otworzyć `/pro`, porównać plany i przejść do zapisu na listę oczekujących.
- **FR-29.** W obu motywach karty i przyciski w `AnswerOptionCard`, `StartView`, `VaultView`, `RequirementsView` i `ExamRunnerView` wykorzystują `box-shadow` do uzyskania dolnej krawędzi 3D. Przy szerokości 320 px tekst w `.study-link` zawija się w swojej kolumnie, pozostawiając miejsce na ikonę i strzałkę.
- **FR-30B.** W `ExamSummaryView` karty wyniku, kafelki nagród i oznaczenia punktów lub oczekiwania na ocenę mają krawędź 3D. Poniżej 390 px oznaczenie znajduje się pod tematem. Uczeń może rozwinąć rozwiązanie, ponowić próbę, wrócić do egzaminu i otworzyć powtórki po błędzie. Przyciski obsługują `touch-manipulation`.

- **FR-31.** W `ProgressiveExampleSteps` uczeń odsłania kolejne kroki przykładu lub całe rozwiązanie. Karty kroków i odpowiedzi mają dolną krawędź 3D o wysokości 3 px. Po sprawdzeniu odpowiedzi kolor krawędzi wskazuje wynik.
- **FR-31A.** W obu motywach elementy interaktywne siedmiu silników gier (`MemoryMatchEngine`, `SpeedSwipeEngine`, `ErrorHuntEngine`, `PairConnectEngine`, `StepBuilderEngine`, `QuickCalculationGridEngine` i `TimelineAxisEngine`) wykorzystują `box-shadow` do rysowania krawędzi 3D. Ten sam wzorzec obejmuje wagę i oś liczbową w `InteractiveScaleAndAxisEngine`. Lista komponentów obejmuje także ćwiczenia spoza katalogu opisanego w FR-09.
- **FR-32B.** Wariant `secondary` komponentu `TactileButton` ma dolną krawędź 3 px. Po naciśnięciu przycisk przesuwa się o 2 px w dół, a krawędź maleje do 1 px. W `OpenWorkInput` wybrana zakładka sposobu pracy („Odręcznie”, „Klawiatura” lub „Zdjęcie”) pozostaje w pozycji wciśniętej. Pozostałe dostępne zakładki mają krawędź 3 px.

- **FR-33A.** W `ProfileShopView` obie zakładki mają co najmniej 46 px wysokości. Przy szerokości 320 px etykiety „Profil” i „Sklep Lumi” mieszczą się w całości w jednym wierszu. Licznik monet na zakładce sklepu pojawia się od 380 px.
- **FR-33B.** Gdy działy i paczka arkuszy `cke_sheets_math` ładują się równolegle, pierwszy odczyt sprawdza dostęp do Firestore dla obu rodzajów paczek. Po odmowie pozostałe żądania korzystają z dostępnych danych lokalnych. Po potwierdzeniu dostępu każde pobiera własną paczkę.
- **FR-34B.** Karta wyniku 3D w `TaskResult` ma dolny cień o wysokości 3 px. Nagłówek i kolor rozróżniają poprawną odpowiedź, odpowiedź do poprawy, częściowe punkty i porównanie z kluczem bez oceny. Odznaka „+N XP” pojawia się wyłącznie dla `xpAwarded > 0`. Czytnik ekranu odczytuje liczbę zdobytych punktów doświadczenia.
- **FR-35A.** Komponent `TaskResult` pokazuje odznakę „+N” z ikoną monety tylko wtedy, gdy `coinsEarned > 0`. Czytnik ekranu odczytuje liczbę zdobytych monet. Brak wartości oznacza zero monet.

- **FR-36A.** W zakładce Egzamin komunikaty o prognozie wyniku, oddaniu i przerwaniu próby, sprawdzaniu odpowiedzi, pobieraniu arkuszy CKE oraz liczbie dostępnych zadań używają kropek, przecinków i dwukropków zamiast pauz. Przed oddaniem pracy uczeń widzi liczbę odpowiedzi i pytanie „Oddać?”. Łącznie 92 widoczne dla ucznia pauzy (—) w komponentach zastąpiono kropkami, przecinkami i dwukropkami.
- **FR-36B.** Przyciski zasobów w `TopHud` i aktywna zakładka w `BottomTabBar` mają dolną krawędź 3D o wysokości 3 px. Przy naciśnięciu element przesuwa się o 2 px w dół, a cień maleje do 1 px.
- **FR-37B.** Na ekranie Start uczeń sprawdza w `StartStreakPanel` aktywność od poniedziałku do niedzieli na kafelkach 3D, liczbę Tarcz Serii (x/2) i postęp do kolejnego celu. Pierwszy cel to 3 dni, następne to 7, 14, 21 dni i kolejne wielokrotności tygodnia. Pasek `role="progressbar"` udostępnia czytnikom ekranu liczbę dni i cel. Przycisk i opcje w `SubjectSwitcher` mają wypukłe krawędzie i reagują na naciśnięcie. Wybrany przedmiot ma `aria-pressed="true"`.
- **FR-38B.** W dymkach Lumi na ekranie Start kropka oddziela zachętę do pierwszej lekcji od słów „Krok po kroku ogarniemy E8!” oraz informację o zapisanej lekcji od pytania „Dokończymy ją razem?”.

- **FR-39A.** W ćwiczeniach Listening uczeń wybiera tempo `0.85x` lub `1.0x`. Podczas odtwarzania `AudioPromptPlayer` animuje pięć słupków korektora. Przy ograniczonym ruchu słupki pozostają nieruchome.
- **FR-39B.** W podsumowaniu lekcji `LessonSummaryModal` pokazuje skuteczność na pierścieniu SVG. Poniżej 70% uczeń otrzymuje odznakę „Dobry początek”, od 70% do poniżej 90% „Świetny wynik”, a od 90% „Mistrzowsko”. Bez ocenionych odpowiedzi widzi „Samoocena”.
- **FR-39C.** Przy zmianie zakładki `AppShell` przez 150 ms przesuwa treść o 6 px w górę i zwiększa jej krycie z 85% do 100%. Pomija animację w trybie skupienia i przy ograniczonym ruchu. Zmiana zakładki, etapu lekcji, stanu ukończenia onboardingu lub trwania egzaminu natychmiast przewija stronę na początek.
- **FR-39D.** Przed rozgrzewką i po jej ukończeniu `InlineLessonMiniGame` nadaje panelowi i ikonie efekt 3D za pomocą dolnych cieni o głębokości odpowiednio 4 i 3 px.
- **FR-40A.** Teoria Bento w `BentoTheoryTabs.tsx` jest przedmiotowo natywna (3 studia lekcji). Na matematyce karty pozostają klasyczne: „Esencja”, „Wzory”, „Przykład”, „Pułapka E8”. Na języku polskim kicker „Studio Lektury i Klucza CKE” otwiera karty „Streszczenie” (lektury) lub „Zasady” (gramatyka), „Bohaterowie i motywy” lub „Ściąga”, „Argument na E8” / „Wzorcowy przykład” i „Pułapkę CKE”. Wariant lekturowy włącza się dla lekcji `pol_lektura_*` i tytułów zaczynających się od „Paszport:”. Na angielskim kicker „Studio Dialogu i Zwrotów” prowadzi przez „Zasady”, „Zwroty i struktury”, „Przykład” i „Pułapkę CKE”. Karty bez treści (`bullets`, `formulas`, `steps`, `trap` wszystkie puste) są pomijane, a gdy nie ma żadnej z treścią, wracają wszystkie — zakładka teorii nigdy nie jest pusta.
- **FR-40B.** Komponenty studia w `SubjectStudioCards.tsx` są wspólne dla humanistyk. `CheckableCapsules` zamienia punkty essencji w kapsuły do zaznaczania (polski: motywy i zasady; angielski: wypowiedzi dialogu wyrównane na przemian do obu stron). `RevealDeck` odsłania tap-to-reveal klucz CKE (polski) lub użycie zwrotu „Pokaż użycie po polsku” (angielski). `ContrastDuel` zestawia w pojedynku „0 pkt (częsty błąd)” z „Max pkt (klucz CKE)” po polsku oraz „Pułapkę PL→EN (False Friend)” z „Naturalny angielski”. Pigułki postępu (`role="status"`, `aria-live="polite"`) odczytują stan „X z Y”, komunikat ukończenia pojawia się po zaznaczeniu wszystkiego, a przyciski zachowują cel dotykowy co najmniej 48 px i obsługę ograniczonego ruchu. Dane studiów pochodzą z `CHAPTER_BENTO_GUIDES` (`bentoChapterGuides.ts`): 7 działów matematyki, 7 polskich i 6 angielskich, każdy z pełnym kompletem czterech kart. Studia przedmiotowe testuje 15 testów jednostkowych w `subjectStudio.test.ts`, podnoszących pakiet testów do 414 przechodzących, a QA studii fali 41C zamyka się wynikiem 216/216 bez poziomego przewijania.
- **FR-41.** Renderer tekstu redakcyjnego `MathText.tsx` parsuje pojedyncze gwiazdki `*kursywa*` do `<em>` obok podwójnych `**pogrubienie**` renderowanych jako `<strong>`. Segmenty matematyczne `$LaTeX$` i `$$...$$` omijają parser tekstu i trafiają bezpośrednio do KaTeX, a straż odstepów w stylu Markdown pozostawia mnożenie ze spacjami (`2 * 3`, `2 * 3 * 4`) dosłownym. Pokrycie dodaje `editorialText.test.ts` (pogrubienie, kursywa — w tym wewnątrz polskich cudzysłowów i w dialogu angielskim — mieszane znaczniki, nietknięte wzory i mnożenie), podnosząc pakiet testów do 422 przechodzących.
- **FR-42.** Panel rysowania `OpenWorkPad` i karta zdjęcia `OpenWorkPhoto` mają wypukłą krawędź 3D rysowaną przez `box-shadow` (pad: `shadow-[0_3px_0_0_var(--border-3d-edge)]`, karta zdjęcia: `shadow-[0_2px_0_0_var(--border-3d-edge)]`, przy przeciąganiu pliku `shadow-[0_2px_0_0_var(--accent-primary-edge)]`), zaokrąglenie `rounded-2xl` i obramowanie 2 px. Powierzchnia rysowania SVG ustawia `touch-none`, więc przesuwanie palcem kreśli ślad zamiast przewijać stronę. Przyciski pasków narzędzi („Cofnij”, „Wyczyść”, „Zrób zdjęcie”, „Wybierz plik”, „Usuń zdjęcie”) od 320 px zawijają się w dwóch kolumnach (`basis-[calc(50%-0.25rem)]`) i od 420 px wracają do jednego wiersza.
- **FR-43.** Karty zadań w `OpenTaskAiBox.tsx` i `CompositeTaskInput.tsx` mają wypukłą krawędź 3D rysowaną przez `box-shadow`. Karta analizy Lumi i karty wyniku oceny używają `shadow-[0_4px_0_0_...]`, przy czym krawędź karty wyniku przyjmuje kolor stanu (`--success`, `--accent-primary` lub `--danger`). Karty zdań w `true_false_multi` i `dual_choice` mają krawędź `shadow-[0_3px_0_0_var(--border-3d-edge)]`, a pigułki części, licznik czasu i znaczniki numerów krawędź `shadow-[0_2px_0_0_var(--border-3d-edge)]`. Przyciski opcji przesuwają się przy naciśnięciu o 1 px w dół, a krawędź maleje z 2 px do 1 px. Karty i teksty ustawiają `min-w-0` oraz `[overflow-wrap:anywhere]`, więc przy szerokości 320 px zawijają się w swojej kolumnie bez poziomego przewijania, a elementy interaktywne ustawiają `touch-manipulation`.
- **FR-44.** Bąbelek Lumi na ekranie lekcji (`LessonTutorBubble.tsx`) ma gładką krawędź 3D o wysokości 3 px sklejoną z miękkim cieniem otoczenia (`shadow-[0_3px_0_0_var(--border-3d-edge),0_8px_20px_-12px_rgba(0,0,0,0.65)]`). Przy naciśnięciu bąbelek przesuwa się o 1 px w dół, a krawędź maleje do 2 px, wyłącznie przy włączonym ruchu (`motion-safe`). Element ustawia `touch-manipulation` oraz osłony `min-w-0` / `max-w-full` i `[overflow-wrap:anywhere]`, więc podpis mieści się przy szerokości 320 px bez poziomego przewijania. Arkusz dolny (`BottomSheet.tsx`) rysuje górną krawędź 3D i cień powierzchni przez `box-shadow` (`shadow-[0_-3px_0_0_var(--border-3d-edge),0_16px_40px_-16px_rgba(0,0,0,0.5)]`), a treść arkusza respektuje bezpieczną strefę dołu przez `pb-[max(16px,env(safe-area-inset-bottom))]` pod Capacitor/iOS. Przycisk zamknięcia ma krawędź 2 px, przesuwa się o 1 px przy naciśnięciu i ustawia `touch-manipulation`.
- **FR-45.** W pierwszym uruchomieniu (`familyOnboarding.module.css`) karty przedmiotów, wyboru, kolorów, wieku i przyciski rysują krawędź 3D przez `box-shadow: 0 3px 0 0 var(--border-3d-edge)` z aktywnym dociskiem (`translate: 0 2px`, krawędź `1 px`), ustawiają `touch-action: manipulation` oraz zawijają etykiety przy szerokości `320 px` (`overflow-wrap: anywhere`). Kafelki statystyk `StatTile.tsx` mają krawędź 3D `shadow-[0_3px_0_0_var(--border-3d-edge)]` i `min-w-0` + `break-words` dla wartości i etykiety. Powiadomienia `ToastHost.tsx` rysują krawędź `shadow-[0_3px_0_0_var(--border-3d-edge)]`, zajmują pozycję nad paskiem nawigacji z uwzględnieniem `env(safe-area-inset-bottom)`, zawijają długi tekst (`min-w-0`, `break-words`) i ustawiają `touch-manipulation` na przycisku zamknięcia.
- **FR-46.** Karta błędu `ErrorFallbackCard.tsx` ma cień 3D `shadow-[0_4px_0_0_var(--border-3d-edge),0_16px_40px_-20px_rgba(0,0,0,0.5)]`, przyciski akcji ustawiają `touch-manipulation` oraz docisk (`active:translate-y-0.5` / `active:translate-y-[2px]`), a opis ma `[overflow-wrap:anywhere]`. Modal aktualizacji `AppUpdateModal.tsx` (warianty wymuszony i opcjonalny) stosuje `min-w-0` i cienie 3D (`shadow-[0_6px_0_0_var(--accent-primary-edge),0_18px_44px_-18px_rgba(0,0,0,0.55)]`, listy nowości `shadow-[0_2px_0_0_var(--border-3d-edge)]`). Ramki ilustracji i SVG w `TaskVisualBox.tsx` mają krawędź `shadow-[0_3px_0_0_var(--border-3d-edge)]` i ograniczenia `min-w-0` / `max-w-full` (`max-w-[min(520px,100%)]`), zapobiegając wystawaniu przy `320 px`.
- **FR-47.** W `GameArtwork.tsx` ilustracja `SurferArtwork` ma wielowarstwową perspektywę 3D opartą wyłącznie na tokenach CSS (niebo, poświata horyzontu, bryły 3D zależne od przedmiotu, trzy tory z bramkami `SURFER_PORTALS` i deska) oraz zaktualizowaną maskotkę `LumiCoverMascot` (poświata, pierścień energii, rączki zależne od nastroju `surfer`/`happy`/`hyped`, gwint i płomyk). Ekran ładowania `AppSplashLoader` (`BulbLoadingScreen.tsx`, warianty `boot`, `lesson`, `exam`, `sync`) renderuje wyśrodkowaną kartę Tactile 3D (`max-w-[344px] sm:max-w-[392px]`, `shadow-[0_6px_0_0_var(--border-3d-edge)]`), `JasneLogo`, pasek wolframowy i opcję pominięcia (`Escape`/`Space`/`Enter`/klik), respektując `useHydrationSafeReducedMotion` i `motion-reduce` (a `SessionTransitionLoader` pomija czas przejścia przy ograniczonym ruchu lub `?autostart=1`). Pakiet `editorialText.test.ts` uzupełniono o 2 testy brzegowe kursywy (polskie cudzysłowy i dialog angielski), osiągając 422 przechodzące testy.
- **FR-48.** Podsumowanie rundy w `GameEngineHost.tsx` renderuje pierścień postępu SVG `SummaryScoreRing` (`SUMMARY_RING_RADIUS = 41`, respektujący `reducedMotion`), 3-poziomową odznakę oceny `getGameSummaryTier` („Mistrz gry” od 85%, „Świetna runda” od 60%, „Dobra rozgrzewka” poniżej 60%) oraz kafelki statystyk `SummaryStatTile` w stylu Tactile 3D (`shadow-[0_3px_0_0_var(--border-3d-edge)]`, `min-w-0` — dla Surfera: „Najdłuższa seria”, „Trafione bramki”, „Celność”; dla pozostałych gier: „Poprawne”, „Błędy”, „Najlepsze combo”, plus zdobyte XP). W `OnboardingFlow.tsx` karty wyboru przedmiotu używają wektorowych emblematów `SubjectBadgeSvg`, przyciski i kafelki kroków oraz `ProductTourModal` stosują wypukłe cienie Tactile 3D (`shadow-[0_3px_0_0_...]`, `shadow-[0_4px_0_0_...]`) z aktywnym dociskiem (`active:translate-y-[2px]`) i `touch-manipulation`, a podgląd ekosystemu oraz etykiety zawijają tekst przy szerokości `320 px` (`min-w-0`, `break-words`).

- **FR-49.** Silnik 3D Surfera (`surferRenderer.ts`) korzysta z palet `THEME_PALETTES` dla motywów `dark` i `light`, przekazując aktualny motyw z `LumiMathSurferEngine.tsx` (`themeRef`). Metoda `drawGatePill` rysuje 3D kapsuły bramek z cieniem rzutowanym (`gateDropShadow`), obrysem, krawędzią dolną, obwódką tekstu oraz wskaźnikiem combo i alertu ostatniej tarczy. Na wąskich ekranach (`width < 440`) skrajne kapsuły bramek rozsuwają się na zewnątrz (`outward`), a nadproża zwiększają wysokość (`isNarrow`), przy czym `LumiMathSurferEngine.tsx` ogranicza szerokość pól dotykowych (`hitW <= laneSpacing`), zapobiegając nakładaniu sąsiednich torów. Górny HUD oraz dolny gamepad dostosowano do szerokości `320 px` (`min-[360px]`, `h-11 min-h-[44px]`, `min-w-0`, `[overflow-wrap:anywhere]`, wyróżnienie ostatniej tarczy).
- **FR-50.** W fali 50 oczyszczono teksty gier w `src/data/games/languageGames.ts` i `src/data/games/surferGame.ts` z myślników em-dash oraz zweryfikowano rozgrywkę Surfera na żywo w Chrome (`320 px`, `390 px`, `1440 px`, motywy Dark i Light). W fali 51 w `LumiMathSurferEngine.tsx` usunięto przycinanie `truncate` z przycisków `Schyl` i `Skok` / `Biegnij` na dolnym pokładzie sterowania, wyrównano proporcje przycisków (`flex-1`), zastosowano `whitespace-nowrap`, kompaktowy padding oraz ciaśniejsze odstępy wskaźnika torów (`← ••• →`), dzięki czemu pełne etykiety `↓ Schyl` oraz `↑ Skok` / `↑ Biegnij` mieszczą się bez ucinania i bez poziomego przewijania przy `320 px`, `390 px` i `1440 px`.
- **FR-51.** W fali 52B wyeksportowano `THEME_PALETTES` oraz `SurferPalette` z `surferRenderer.ts` bez zmiany wartości i dodano testy jednostkowe `node:test` w `src/components/games/engines/surferRenderer.test.ts` obejmujące kompletność palet `dark` i `light` w `THEME_PALETTES`, konwersję LaTeX-a w `plainAnswer`, zarządzanie stałą 24-elementową pulą cząsteczek (`createSurferFxState`, `triggerSurferBurst`, `updateSurferFx`, w tym `reducedMotion`) oraz symetryczne pozycjonowanie torów w `SurferCanvasRenderer.getPlayerScreenPosition` na szerokościach `320 px`, `390 px` i `1440 px`.

- **FR-52.** **Fale 53–54 · pełnoekranowy natywny tryb gry na mobile:** na mobile `GameEngineHost.tsx` renderuje pełnoekranowy tryb gry `full-bleed` o wysokości `100dvh` dla silników `LumiMathSurferEngine`, `MemoryMatchEngine` i `SpeedSwipeEngine`. Nakładki sterowania i pływający HUD respektują `env(safe-area-inset-top)`, `env(safe-area-inset-right)`, `env(safe-area-inset-bottom)` i `env(safe-area-inset-left)`, zachowując dotykowe cele i brak przewijania poziomego. W `LessonView` i `TaskRunner` działa tryb skupienia na mobile.
- **FR-53.** **Fala 55 · code-splitting:** `next/dynamic` dzieli kod w `AppShell.tsx` i `GameEngineHost.tsx`. First Load JS strony `/` spada z `824 kB` do `552 kB` (−33%).
- **FR-54.** **Fale 56A+57 · haptyka i lejek Pro:** adapter haptyki `src/lib/haptics.ts` razem z `localStateRepo.ts` i przełącznikiem w `ProfileShopView.tsx`. Spójny lejek `Pass E8 Pro` (`29 zł/mc`) i kodu pilotowego `J8-` w całej aplikacji, w tym w `/pro` i `LessonTutorChatSheet.tsx`.
- **FR-55.** **Fala 59 · hero ekranu Start:** `StartView.tsx` pokazuje 1-klikowy hero „Następny krok” nad zgięciem przy `320×568`, a `StartStreakPanel` i `DailyChallengesCard` są podporządkowane.
- **FR-56.** **Fale 56B, 60, 61A · haptyka gier, widok Powtórek i podium Rankingu:** W fali 56B `GameEngineHost.tsx` i `gameRoundFeedback.ts` emitują zdarzenie `roundComplete` z dynamicznym `canvas-confetti` przy skuteczności >= 70% oraz 8 mini-grami z haptyką ruchów (441 testów przechodzących). W fali 60 `VaultView.tsx` i `RescueMissionModal.tsx` wprowadzają kartę hero „Popraw błąd” oraz osiągalność misji ratunkowej przy 0 sercach, a etykiety zakładek `Zapisane` i `Bank błędów` nie ulegają obcinaniu (`...`) przy szerokości 320 px i 390 px dzięki wzorcowi z fali 33A (`whitespace-nowrap`, licznik ukryty poniżej 380 px, `aria-label` z pełną liczbą). W fali 61A `RankingPodium.tsx`, `RankingView.tsx` i `rankingBoard.ts` renderują 3-miejscowe podium Tactile 3D oraz kartę własnej pozycji, z 9 testami jednostkowymi.

## Kryteria sukcesu

### Mierzalne wyniki

- **SC-01.** W QA na urządzeniu bez zapisanych paczek przy HTTP 402 ze Storage uczeń może otworzyć ćwiczenia w 7 działach polskiego i 6 angielskiego — 65 lokalnych zadań po 5 na dział.
- **SC-02.** W QA uczeń bez serc może rozpocząć lekcję z ponad 6 zadaniami i przejść do ostatniego. Po wyłączeniu QA ten sam zestaw przy dostępnych sercach daje najwyżej 6 zadań w mikrolekcji.
- **SC-03.** Katalog pokazuje 3 gry na matematyce, 6 na polskim i 5 na angielskim. Po powrocie do gry na tym samym urządzeniu uczeń widzi wybrany poziom.
- **SC-04.** Na obu tablicach drugi użytkownik widzi zamaskowany profil piętnastolatka. Trening z wyższym wynikiem nie zastępuje zweryfikowanego rekordu.
- **SC-05.** Trzy wyniki po 100% dają 100 pkt z egzaminu. Maksymalne oceny i dodatki podnoszą sumę do 200 pkt.
- **SC-06.** Nowy uczeń przechodzi interaktywny onboarding poniżej 30 sekund. Ekran Start, Profil/Sklep Lumi i widok Pro działają bez wyjątków JS, powtarzających się błędów HTTP 402/403 i poziomego przewijania przy szerokościach 320, 390 i 1440 px. W obu motywach przy 320 px widać pełne nazwy zakładek i przycisku „Zapisz nick”.
- **SC-07.** Po czterech trafieniach widnieje „Seria x4+”, po błędzie oznaczenie znika. Przy 499 XP baner wskazuje brak 1 XP do awansu, a przy 7000 XP najwyższą rangę. Po wyczerpaniu pytań oba przyciski karty Pro prowadzą do właściwych miejsc.
- **SC-08.** Przy 320, 390 i 1440 px w Nocturne Dark oraz Solar Light linki do nauki i podsumowanie arkusza mieszczą się bez przewijania poziomego, także po rozwinięciu rozwiązania i podczas oczekiwania na ocenę.

- **SC-09.** W nowej sesji gościa z odmową dostępu równoległe pobieranie działów i `cke_sheets_math` kończy się łącznie jednym błędem 403 odczytu paczki, niezależnie od kolejności żądań. Odświeżenie manifestu nie wywołuje kolejnej próby.
- **SC-10.** Dla każdego z czterech stanów karty wyniku sprawdzamy nagłówek i cień. Przy 0 XP odznaka jest ukryta, a przy dodatniej nagrodzie pokazuje dokładnie przyznaną liczbę XP.

- **SC-11.** Przy szerokości 320 i 390 px w motywach Solar Light i Nocturne Dark uczeń widzi wszystkie siedem dni, odznakę tarcz i pasek celu. Otwarcie listy przedmiotów nie powoduje przewijania strony w poziomie.

- **SC-12.** W ćwiczeniu Listening uczeń przełącza tempo w obu kierunkach i widzi pięć słupków. Po lekcji wyniki 69%, 70%, 89% i 90% dają kolejno odznaki „Dobry początek”, „Świetny wynik”, „Świetny wynik” i „Mistrzowsko”. Po zmianie zakładki z przewiniętego widoku początek nowej treści jest widoczny także przy ograniczonym ruchu.

## Założenia i granice opisu

### Architektura i infrastruktura

- Główny widok PWA używa `viewport-fit=cover` (ustawienie `viewportFit` w `app/layout.tsx`, fala 35B) i uwzględnia bezpieczne marginesy ekranu. Znaczniki `theme-color` odpowiadają systemowym preferencjom jasnego i ciemnego motywu.
- Produkcyjny Service Worker zapisuje wybrane zasoby statyczne podczas ich pobierania. Przy braku sieci zwraca dla nawigacji komunikat po polsku (HTTP 503). Nie zapisuje dokumentów nawigacji ani odpowiedzi API. Pełne uruchomienie lekcji offline i natywne kompilacje Capacitor pozostają poza zakresem tej wersji.
- Aplikacja przeglądarkowa jest projektowana najpierw na telefony (`320 px`, `390 px`) i desktop (`1440 px`), z myślą o docelowym opakowaniu Capacitor iOS/Android. Korzysta z Next.js 15, React 19, TypeScript i Tailwind CSS 4. Wdrożenia obsługuje Vercel.
- Spójność wizualna Tactile 3D w motywach Nocturne Dark i Solar Light opiera się na tokenach CSS i płynnym obrysie 3D przez `box-shadow` (`shadow-[0_3px_0_0_...]`, `shadow-[0_4px_0_0_...]`, `shadow-[0_5px_0_0_...]`) zamiast nierównego `border-b-4`, którego nie ma już w żadnym pliku `src/components/`, bez przycinania narożników. Obsługa bezpiecznych stref i dotyku pod Capacitor wykorzystuje `env(safe-area-inset-top)` w `TopHud.tsx`, `env(safe-area-inset-bottom)` i `touch-manipulation` w `BottomTabBar.tsx` oraz `overscroll-behavior-y: contain` i `-webkit-tap-highlight-color: transparent` w `app/globals.css`.
- Firebase Auth identyfikuje użytkownika. Firestore przechowuje m.in. profile, postępy, sesje i rozliczenia. Serwer korzysta z Firebase Admin SDK.
- Remote Config udostępnia `contentManifestVersion`. Manifest Firestore `meta/content_manifest` wskazuje paczki działów i arkuszy. Każdą paczkę pobiera się jako jeden dokument `content/packs/{packId}` (1 odczyt na paczkę), więc treści działają na planie Spark bez błędów 402 ze Storage. Klient przechowuje je w IndexedDB.
- Otwarte odpowiedzi, OCR i czat Lumi przechodzą przez bramkę Mistral w `src/lib/mistralAi.ts`; nagrania Listening wygenerowano z edge-tts do `public/assets/audio/english/`.
- Surfer rysuje perspektywę 3D na Canvas 2D. Skrypt `scripts/blender/surfer_assets.py` przygotowuje grafiki WebP w `public/surfer/`. Sesje obsługuje `/api/games/surfer`, statystyki gier `/api/games/records`, a tablice wyników `/api/ranking`.
- Dostępność konkretnych arkuszy i lekcji zależy od opublikowanych paczek. Harmonogram i przelicznik odzwierciedlają dane w `src/data/e8Requirements.ts`.
