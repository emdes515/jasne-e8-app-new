# Surface: Start (`src/components/start/StartView.tsx` + shell: TopHud, BottomTabBar)

Mode: Operate. Audience: uczeń 13–14 lat, telefon. Job: zacząć dzisiejszą lekcję w 1 dotknięciu.
Constraints: logo nienaruszalne; ze Startu usunięte tylko statystyki (zadania, skuteczność, rekord combo) — użytkownik NIE zgodził się na usunięcie Lumi ani wyzwań dziennych, więc zostają; nie dziecinnie, bez „AI-look”; każdy przycisk zwykły, płaski.
Scope: Start + powłoka, następnie wszystkie pozostałe ekrany (zmigrowane 2026-11-28).

## Direction contract

THESIS: Start to pierwsza strona arkusza CKE — dzisiejsza lekcja to „Zadanie”, a nie karta-hero z maskotką; odrzucamy układ Duolingo (kafelki 3D, wypukłe przyciski, gradientowe kafle).

OWN-WORLD: druk egzaminacyjny: chłodna biel kartki na szarym biurku (light) / negatyw tuszu (dark); tusz #111316, linie 1px, prostokątne pola z małym promieniem (4–6px), numerowane kratki jak „kod ucznia”; żółty z logo (#FFD60A) wyłącznie jako zakreślacz/wypełnienie akcji. Display: Archivo (zwężona szerokość, 700–800), body: Inter.

STORY: uczeń widzi, ile dni do E8 i którą lekcję robi dziś; rozumie, że 5 kratek = 5 zadań; naciska „Ucz się”.

FIRST VIEWPORT: (mobile 390) powitanie z Lumi (krótkie, jedna linia nagłówka); arkusz: pasek nagłówka „Egzamin ósmoklasisty · matematyka 11 maja 2027” + licznik dni w kratkach-cyfrach; blok Zadanie: kwadrat z numerem węzła, tytuł, podtytuł, rząd 5 kratek postępu, pełnoszeroki żółty przycisk „Ucz się” — cały blok nad zgięciem; seria poniżej.

FORM: Arkusz E8 — wybrany przez użytkownika z przedstawionej ręki (zakreślacz / linia / arkusz / standard kategorii), pozycja 3 na mojej liście; seed: none (unavailable) — kierunek nie był losowany: launcher concept-seed nie był zainstalowany w chwili wyboru kierunku. Signature move: licznik dni w kratkach-cyfrach + 5 kratek zadań, które zaznaczają się jak odpowiedzi; motion: jedno wejście — kratki „wpisywane” kolejno.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
