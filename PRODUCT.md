# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Mobile-first PWA; docelowo opakowanie Capacitor iOS/Android, ale język wizualny pozostaje webowy.)

## Users

- **Uczeń 7–8 klasy (13–14 lat)** przygotowujący się do Egzaminu Ósmoklasisty (E8). Uczy się krótkimi sesjami 4–6 minut, głównie na telefonie, często w przerwach i po szkole.
- **Nauczyciel / szkoła** — druga realna grupa wpływu (potwierdzone 2026-11-28). Szczegóły użycia w klasie (panel nauczyciela, klasy, raporty) są **nieustalone**.

## Product Purpose

JASNE E8 przygotowuje do E8 z matematyki, języka polskiego i angielskiego przez mikronaukę: 4 karty teorii (Bento) → 5 zadań w formacie CKE → nagrody i postęp. Sukces = uczeń wraca codziennie (seria) i realnie podnosi wynik na egzaminie.

## Positioning

Zadania wiernie odwzorowują 7 typów zadań CKE E8 (`single_choice`, `true_false_multi`, `dual_choice`, `choice_with_reason`, `numeric_input`, `open_calculation`, `open_proof`) z oznaczeniem pochodzenia (`cke_official`, `jasne_cke_variant`, `jasne_original`), w krótkiej pętli z grywalizacją i bez paywalla blokującego naukę.

## Operating Context

- Guest-first: wejście bez konta; konto chmurowe (Firebase) opcjonalne.
- Codzienna pętla: Start → mapa działów → lekcja Bento → 5 zadań → podsumowanie (XP, monety, wyzwania dzienne).
- Retencja: seria i Tarcza Serii, Bank Błędów, Powtórki, Misja Ratunkowa (odzyskanie serc nauką), sklep kosmetyków, ranking, mini-arkusze egzaminacyjne, przypomnienia o nauce.

## Capabilities and Constraints

- Stack: Next.js 15, React 19, TypeScript, Tailwind CSS 4, KaTeX, `motion`; Firebase (Auth, Firestore, Storage, Remote Config), treści jako paczki JSON w Storage.
- Faza 1: matematyka w pełni; polski i angielski jako „Wkrótce”.
- Wykluczone w Fazie 1: brudnopis, Arena/PvP, „Wzory E8” poza matematyką.
- Wzory przez KaTeX z polskim przecinkiem dziesiętnym.

## Brand Commitments

- **Logo JASNE jest nienaruszalne:** żółta konturowa żarówka nad słowem „Jasne.” (z kropką), na jasnym tle. Plik: `public/brand/jasne-logo.png`; wektor: `src/components/brand/JasneLogo.tsx`.
- Pozostałe elementy obecnej tożsamości (maskotka Lumi, dwa motywy, kolory przedmiotów, styl „Tactile 3D Gaming”) **nie zostały potwierdzone jako wiążące** — mogą zostać zastąpione przy redesignie.

## Evidence on Hand

- Specyfikacje: `docs/MASTER_SPEC_AI_STUDIO.md`, `docs/ARCHITECTURE_E8_DATA_FIREBASE_SPEC.md`, `docs/SPEC_BASE_v0_4.md`.
- Dane przykładowe (mock): `src/data/` (lekcje, arkusze, ranking, wyzwania). Ranking i statystyki są makietami — nie przedstawiać ich jako prawdziwych wyników.
- Brak opinii użytkowników, danych o skuteczności i współpracy ze szkołami — nie wymyślać.

## Product Principles

1. Nauka przed nagrodą: grywalizacja wzmacnia powrót, nigdy nie zasłania zadania.
2. Zero tarcia: uczeń zaczyna sesję w jednym dotknięciu.
3. Wierność CKE: format zadań i zapis matematyczny jak na egzaminie.
4. Bez paywalla na naukę: brak zasobów nigdy nie blokuje ćwiczenia.

## Accessibility & Inclusion

- Kontrast WCAG AA w każdym motywie; tekst zadań min. 15–16 px na mobile.
- Pełne wsparcie `prefers-reduced-motion`.
