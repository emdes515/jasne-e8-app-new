---
name: JASNE E8
description: Nauka do egzaminu ósmoklasisty, złożona jak arkusz CKE.
colors:
  highlighter: "#FFD60A"
  highlighter-hover: "#E0B000"
  print-ink: "#111316"
  desk-dark: "#0A0B0E"
  sheet-dark: "#181B21"
  sheet-head-dark: "#232831"
  line-dark: "#343841"
  text-dark: "#F3F4F6"
  text-muted-dark: "#A5ABB5"
  desk-light: "#DFE3EA"
  sheet-light: "#FFFFFF"
  sheet-head-light: "#EEF1F5"
  line-light: "#C8CDD4"
  empty-box-line-light: "#9AA1AB"
  text-muted-light: "#4B515B"
  accent-text-light: "#6E5200"
  success: "#10B981"
  danger: "#F43F5E"
  info: "#38BDF8"
  well-dark: "#0F1115"
  well-light: "#E1E5EC"
  subject-math: "#3148B8"
  subject-polish: "#8E2668"
  subject-english: "#0B6675"
typography:
  display:
    fontFamily: "Archivo Variable, Inter, system-ui, sans-serif"
    fontSize: "clamp(1.65rem, 1.35rem + 1.2vw, 2.25rem)"
    fontWeight: 800
    lineHeight: 1.16
    letterSpacing: "-0.015em"
    fontVariation: "'wdth' 88"
  headline:
    fontFamily: "Archivo Variable, Inter, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 800
    lineHeight: 1.15
    fontVariation: "'wdth' 88"
  title:
    fontFamily: "Archivo Variable, Inter, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 800
    lineHeight: 1.25
    fontVariation: "'wdth' 88"
  numeral:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "'tnum'"
    fontVariation: "'wdth' 80"
  body:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  box: "8px"
  control: "12px"
  sheet: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.highlighter}"
    textColor: "{colors.print-ink}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "{colors.highlighter-hover}"
    textColor: "{colors.print-ink}"
  button-primary-lg:
    backgroundColor: "{colors.highlighter}"
    textColor: "{colors.print-ink}"
    rounded: "{rounded.control}"
    padding: "10px 20px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.sheet-dark}"
    textColor: "{colors.text-dark}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-success:
    backgroundColor: "{colors.success}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  button-danger:
    backgroundColor: "{colors.danger}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  sheet:
    backgroundColor: "{colors.sheet-dark}"
    rounded: "{rounded.sheet}"
  sheet-head:
    backgroundColor: "{colors.subject-math}"
    padding: "12px 16px"
  digit-box:
    backgroundColor: "{colors.sheet-dark}"
    rounded: "{rounded.box}"
    typography: "{typography.numeral}"
    width: "28px"
    height: "34px"
  task-box:
    rounded: "{rounded.box}"
    width: "32px"
    height: "32px"
  task-box-current:
    backgroundColor: "{colors.subject-math}"
    textColor: "{colors.sheet-light}"
  answer-option:
    backgroundColor: "{colors.sheet-dark}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
    height: "52px"
---

# Design System: JASNE E8

## Overview

**Creative North Star: "Arkusz E8"**

Aplikacja jest złożona jak dobrze wydrukowany arkusz egzaminacyjny CKE. Kartki leżą na biurku warstwami: jedne niżej, ważniejsze wyżej, a pola są w nie wciśnięte. Dane wpisuje się w prostokątne, numerowane kratki jak „kod ucznia”. Żółty z logo oznacza główną akcję. Kolor przedmiotu (kobalt, śliwka, petrol) mówi, gdzie uczeń jest i co wybrał. Dark („negatyw tuszu”) jest domyślny, light to „kartka na biurku”.

Gęstość jest umiarkowana, jak na telefonie w ręce 13–14-latka. Nagłówki są zwężone i ciężkie, żeby brzmiały drukiem, a nie jak gra. System zastąpił wcześniejszy świat „Tactile 3D Gaming”. Odrzucony został układ Duolingo: kafelki 3D, wypukłe przyciski, gradientowe kafle.

**Key Characteristics:**
- Warstwy papieru: biurko, kartka z miękkim cieniem, arkusz wyżej, wklęsłe pola.
- Kolor przedmiotu w nagłówkach, ikonach, postępie i zaznaczeniu.
- Zakreślacz #FFD60A z tuszem #111316 to jedyne wypełnienie głównej akcji.
- Kratki z cyframi i numerami zadań jako sygnatura świata.
- Płaskie przyciski, miękki cień tylko pod `primary`. Działają przy wciśnięciu.
- Ikony konturowe lucide, w tym serce.

## Colors

Chłodne, prawie achromatyczne szarości druku z jednym żółtym akcentem i trzema kolorami oceny.

### Primary
- **Zakreślacz** (highlighter): wypełnienie przycisku `primary`, zaznaczenie tekstu (`::selection`). Ta sama wartość w obu motywach, bo jest kolorem logo. Hover przechodzi na ciemniejszy zakreślacz (highlighter-hover).
- **Tusz drukarski** (print-ink): tekst na każdym żółtym polu, w obu motywach. Jest też tokenem `--ink` w light.

### Przedmiot
`html[data-subject]` ustawia kolor aktywnego przedmiotu. Ten sam atrybut na elemencie listy ustawia kolor tego elementu.
- **`--subject`:** wypełnienie z białym tekstem, jednakowe w obu motywach: matematyka #3148B8, polski #8E2668, angielski #0B6675.
- **`--subject-text`:** tekst, ikony, postęp i obrys wyboru na kartce. W light równy `--subject`, w dark #A3B3FF / #F2A5D2 / #6FD0DD.

### Neutral
- **Biurko** (desk-dark / desk-light): tło strony (`--bg-canvas`).
- **Kartka** (sheet-dark / sheet-light): karty, arkusze, przyciski `secondary`, dolna nawigacja (`--bg-surface`).
- **Pole na kartce** (sheet-head-dark / sheet-head-light): zagnieżdżone pola, wyłączony przycisk (`--bg-elevated`).
- **Wklęsłe pole** (well-dark / well-light): tor paska postępu, pusta kratka, tor przełącznika (`--bg-inset` + `--shadow-well`).
- **Linia** (line-dark / line-light): obrysy pól i przycisków `secondary`, dzielniki 1px oraz kratka tła tablicy (`--border-subtle`).
- **Tusz w negatywie** (text-dark): tekst główny i `--ink` w dark (#F3F4F6). Obrysy zaznaczeń są w dark jasne, w light ciemne.
- **Opis** (text-muted-dark / text-muted-light): podpisy, nieaktywne zakładki, opisy (`--text-secondary`).
- **Linia pustej kratki** (empty-box-line-light): obrys pustych kratek zadań i znaczników ścieżki. W kodzie to wciąż `--border-3d-edge`, nazwa po starym świecie.
- **Tekst akcentowy** (`--accent-text`): w dark sam zakreślacz, w light ciemna ochra (accent-text-light), bo żółty tekst na bieli jest nieczytelny. Kursor, pierścień fokusu, ikony w wierszach-linkach.

### Ocena (semantyczne)
- **Dobrze** (success), **Błąd** (danger), **Info** (info): wartości dla dark. Czerwony tekst to `--danger-text` (#FB7185 w dark), bo sam danger na swoim tle nie ma 4,5:1. W light każdy przechodzi na ciemniejszy odcień (#047857, #BE123C, #0369A1) z białym tekstem. Używane w obrysach i tłach 10–15% przy sprawdzonych odpowiedziach, w kratce `wrong` i na sercu.

### Named Rules
**The Highlighter Rule.** Żółty to zakreślacz, nie dekoracja. Wypełnia tylko główną akcję. Jeden żółty przycisk na ekran.

**The Ink-On-Yellow Rule.** Na żółtym zawsze tusz #111316, nigdy biały tekst i nigdy `--text-primary` (w dark byłby jasny).

**The Subject Selection Rule.** Wybór to tło `.nav-current` (16% koloru przedmiotu), w polach także obrys `--subject-text`. Pełne `--subject` z białym tekstem mają nagłówki, bieżąca kratka i odznaka wybranej odpowiedzi.

## Typography

**Display Font:** Archivo Variable (oś szerokości z `@fontsource-variable/archivo/wdth.css`), z Inter i system-ui jako fallback
**Body Font:** Inter 400/500/600/700 (z system-ui, -apple-system, Segoe UI)

**Character:** Zwężony, ciężki Archivo brzmi jak nagłówek arkusza i tabliczka z numerem. Inter niesie treść zadań spokojnie i czytelnie.

### Hierarchy
- **Display** (800, clamp 1.65–2.25rem, 1.16, szerokość 88%): nagłówek ekranu (`.page-heading`), np. powitanie na Starcie. `text-wrap: balance`.
- **Headline** (800, 1.375rem, od 640px 1.625rem, 1.15): tytuł lekcji w bloku Zadanie.
- **Title** (800, 0.95rem): tytuł w pasku arkusza; ten sam krój w etykietach dolnej nawigacji (10–11px, extrabold).
- **Numeral** (800, 1.25rem, szerokość 80%, cyfry tabelaryczne): cyfry w kratkach licznika dni; numer zadania 1.125rem, kratka zadania 0.8125rem, statystyka 1.375rem.
- **Body** (400, 0.875rem): opisy, komunikaty Lumi, treść wierszy. Treść odpowiedzi 1rem, bold.
- **Label** (600–700, 0.75rem): podpisy, `dt` w wynikach, metadane. Bez wersalików i rozstrzelenia.

### Named Rules
**The Narrow Print Rule.** Każdy h1–h4 i `.font-display` dostaje Archivo z `font-stretch: 88%`. Cyfry w kratkach zwężają się do 80%. Nie używaj Archivo w pełnej szerokości.

**The Digits-In-Boxes Rule.** Liczby, które uczeń ma „przeczytać jak z arkusza” (dni do egzaminu, numer węzła), stoją w kratkach i mają `tabular-nums`.

## Layout

Jedna kolumna na telefonie (od 390px), sekcje w rytmie 20px (`space-y-5`), na desktopie 16px. Arkusz ma pasek nagłówka 12×16px i treść 20/16/16px; od 640px 14×20px i 24/20/20px. Dolna nawigacja: 6 równych kolumn, max 28rem, cele dotyku min 48×44px, poniżej `lg`. Od `lg` boczny pasek (DesktopSidebar), od 1440px panel towarzysza z Lumi, a maskotka znika z nagłówka powitania. Kratki zadań i cyfr mają odstęp 4–6px. Układ na siatce kratek (1.375rem) pojawia się tylko jako tło tablicy roboczej (`.study-board`, `.answer-grid`).

## Elevation & Depth

Głębia to warstwy papieru. Karty nie mają obrysu, odcina je cień. Wartości dla obu motywów są w `app/globals.css`.

### Shadow Vocabulary
- **`--shadow-card`:** każda karta (`.study-panel`) i ruchomy element przełącznika.
- **`--shadow-sheet`:** arkusz, bieżąca lekcja, okna.
- **`--shadow-float`:** górny pasek, dolna nawigacja, boczny panel.
- **`--shadow-well`:** cień wewnętrzny pól wklęsłych.
- **`--shadow-action`:** wyłącznie pod przyciskiem `primary`.

### Named Rules
**The Paper-Not-Plastic Rule.** Cień jest miękki i pada w dół. Żadnych twardych krawędzi pod spodem, poświaty, gradientu ani szkła.

## Shapes

Miękkie prostokąty: kratki i odznaki liter 8px (`rounded-sm`), przyciski i pola 12px (`rounded-md`), karty i arkusze 16px (`rounded-lg`). Tory pasków postępu są pełne. W przełączniku element 8px siedzi w torze 12px z odstępem 4px. Linia ścieżki nauki ma 2px i po ukończeniu przechodzi na kolor przedmiotu.

## Components

### Buttons
Zwykłe, płaskie przyciski. Komponent nazywa się `TactileButton` ze względu na zgodność, ale renderuje płaski `.btn` z `data-variant` i `data-size`.
- **Press:** akcja przy wciśnięciu (`PressToActivate`). Dotyk w przewijanej treści czeka 70 ms i odpuszcza po ruchu 8px; w poziomych paskach klika po puszczeniu. `data-press="release"` dla akcji nieodwracalnych i wymagających gestu (popup, plik, udostępnianie).
- **Shape:** promień 12px, obramowanie 1px, min. wysokość 44px (sm też 44px, lg 48px).
- **Primary:** zakreślacz z tuszem i `--shadow-action`, Inter 600 0.875rem, padding 8×16px. Pełnoszeroki „Ucz się” na Starcie.
- **Secondary:** kartka z linią 1px i tekstem głównym. Hover: 12% tekstu głównego w tle i linia w tekście głównym.
- **Success / Danger / Info:** pełne wypełnienie semantyczne. Hover: `--hover-brightness` (0.82 w light, 1.14 w dark), wciśnięcie `brightness` 0.88.
- **Hover pozostałych przycisków:** nakładka `--hover-tint` (10%), a opis przechodzi na tekst główny.
- **Hover / Focus:** przejścia tylko koloru tła, linii i tekstu, 120ms ease-out. Fokus: obrys 2px tuszem z odstępem 2px.
- **Disabled:** pasek nagłówka, tekst opisu, linia 1px, `not-allowed`.

### Chips
Mała etykieta „Ty” w rankingu: `rounded-sm`, `--subject` z białym tekstem, Archivo extrabold 10px.

### Cards / Containers
- **Corner Style:** 16px (`.sheet`, `.study-panel`).
- **Background:** kartka. Pasek nagłówka arkusza w `--subject`, tekst biały, przycisk w pasku biały.
- **Shadow Strategy:** karta, arkusz (patrz Elevation & Depth).
- **Border:** brak.
- **Internal Padding:** 12–24px według Layout.

### Inputs / Fields
- **Answer option:** pełnoszeroki przycisk, min. 52px, 12px, linia 1px na kartce, odznaka litery 32px po lewej. Wybrana: `.nav-current`, obrys `--subject-text`, odznaka w `--subject`. Po sprawdzeniu: obrys i 15% tła w kolorze oceny, odznaka pełna.
- **Focus:** globalnie obrys 2px w tekście akcentowym (`--accent-text`) z odstępem 2px; przyciski `.btn` tuszem.

### Navigation
Dolny pasek na kartce z `--shadow-float`. Ikona lucide 20px nad etykietą Archivo extrabold. Aktywna zakładka to pole `.nav-current` (12px), przesuwane sprężyną między zakładkami. Aktywna ikona w `--subject-text`, tekst główny, nieaktywne w opisie.

### Kratki arkusza (signature)
- **Kratka cyfry** (`.digit-box`, 28×34px): cyfra licznika dni do E8, biała kratka na kolorze przedmiotu.
- **Numer zadania** (`.task-number`, 48px): numer węzła lekcji w `--subject-text` na jego 16% tle.
- **Kratka zadania** (`.task-box`, 32px): pusta jest wklęsła. Bieżąca: `--subject` z białym tekstem. `correct`: wypełniona tuszem z ikoną Check. `wrong`: obrys i ikona X w kolorze błędu. `partial`/`ungraded`: obrys tuszem z ikoną Minus.
- **Ruch:** jedyne autorskie wejście. Kratki „wpisują się” kolejno przez `clip-path` (420ms, cubic-bezier(0.16, 1, 0.3, 1), 55ms na kratkę). Wyłączone przy `prefers-reduced-motion`.

### Ścieżka nauki
Przystanki to znaczniki 8px połączone linią 2px. Ukończony i bieżący: `--subject` z białą ikoną. Karta bieżącej lekcji leży wyżej (`--shadow-sheet`).

## Do's and Don'ts

### Do:
- **Do** używaj `TactileButton` (płaski `.btn`) dla każdego przycisku akcji; jeden `primary` na ekran.
- **Do** stawiaj tusz #111316 na każdym żółtym polu.
- **Do** zaznaczaj wybór kolorem przedmiotu (`.nav-current`, `--subject-text`).
- **Do** trzymaj promienie 8 / 12 / 16 i oddzielaj karty cieniem, nie linią.
- **Do** dawaj `data-press="release"` akcjom, których nie da się cofnąć.
- **Do** używaj ikon konturowych lucide, także dla serca (`Heart` / `HeartCrack`). Pełne serce to ten sam kontur wypełniony kolorem błędu.
- **Do** zwężaj Archivo (88% w nagłówkach, 80% w cyfrach w kratkach).

### Don't:
- **Don't** dodawaj przyciskom krawędzi 3D, dolnej grubej linii ani przesunięcia przy wciśnięciu (`translate`). Każdy przycisk jest zwykły i płaski.
- **Don't** używaj żółtego jako tła dekoracyjnego, gradientu ani dużej plamy.
- **Don't** stosuj gradientów, szkła (`backdrop-blur`), poświaty ani twardych cieni z offsetem.
- **Don't** kładź białego tekstu na żółtym.
- **Don't** wprowadzaj kafelków i kapsuł w stylu Duolingo ani wypukłych przycisków.
- **Don't** używaj emoji ani znaków tekstowych jako ikon.
