'use client';

import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookMarked,
  Check,
  ChevronDown,
  Flame,
  Heart,
  Layers,
  Lightbulb,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';

const BENTO_PILLARS = [
  {
    id: 'subjects',
    spanClass: 'lg:col-span-7',
    icon: BookMarked,
    accentClass: 'text-[var(--accent-text)]',
    badge: '3\u00A0przedmioty egzaminacyjne',
    title: 'Matematyka (20\u00A0działów), Polski (13\u00A0Paszportów Lektur) i\u00A0Angielski z\u00A0audio',
    detail:
      'Każdy dział rozbity jest na krótkie moduły zgodne z\u00A0wymaganiami CKE. Matematyka ma już gotowe lekcje w\u00A0podglądzie aplikacji, a\u00A0Polski i\u00A0Angielski dołączają w\u00A0kolejnych aktualizacjach startowych.',
    chips: ['20\u00A0działów Matematyki', '13\u00A0Paszportów Lektur', 'Nagrania audio EN'],
  },
  {
    id: 'bento',
    spanClass: 'lg:col-span-5',
    icon: Layers,
    accentClass: 'text-[var(--info-text)]',
    badge: '5–10\u00A0minut dziennie',
    title: '4-krokowe mikrolekcje Bento zamiast wielogodzinnych wykładów',
    detail:
      'Zamiast ściany tekstu dostajesz 4\u00A0krótkie karty: kluczową zasadę, przykład z\u00A0krokiem obliczeń, typową pułapkę egzaminacyjną oraz szybki sprawdzian.',
    chips: ['Karta teorii', 'Przykład krok po\u00A0kroku', 'Pułapka CKE'],
  },
  {
    id: 'cke-types',
    spanClass: 'lg:col-span-5',
    icon: Target,
    accentClass: 'text-[var(--success-text)]',
    badge: 'Format arkusza CKE',
    title: '7\u00A0typów zadań CKE + AI\u00A0Tutor w\u00A0zadaniach otwartych',
    detail:
      'Od jednokrotnego wyboru i\u00A0Prawda/Fałsz, przez uzasadnienia, aż po pełne zadania obliczeniowe z\u00A0klawiaturą matematyczną i\u00A0analizą toku rozwiązania.',
    chips: ['Prawda / Fałsz', 'Wybór z\u00A0uzasadnieniem', 'Zadania otwarte'],
  },
  {
    id: 'vault-streak',
    spanClass: 'lg:col-span-7',
    icon: Flame,
    accentClass: 'text-[var(--combo-fire)]',
    badge: 'Motywacja bez presji',
    title: 'Bank błędów, Misja ratunkowa i\u00A0seria z\u00A0Lumi',
    detail:
      'Każda pomyłka automatycznie trafia do\u00A0Banku błędów, żebyś wrócił(-a) do\u00A0niej przed sprawdzianem. Gdy stracisz serca w\u00A0trudniejszym dziale, Misja ratunkowa pozwala je odrobić na\u00A0powtórce.',
    chips: ['Automatyczny Bank błędów', 'Misja ratunkowa', 'Tarcza Serii'],
  },
] as const;

const FREE_PLAN_POINTS = [
  'Gotowe lekcje startowe i\u00A0zadania z\u00A0matematyki z\u00A0podpowiedziami',
  'Podgląd planów działów z\u00A0języka polskiego i\u00A0angielskiego',
  'Zapisywanie trudnych zadań w\u00A0Banku błędów i\u00A0powtórki',
  'Odrabianie serc w\u00A0Misji ratunkowej bez żadnych opłat',
];

const E8PASS_PLAN_POINTS = [
  {
    icon: Heart,
    title: 'Nauka bez limitu serc w\u00A0sesji',
    detail: 'Rozwiązujesz zadania w\u00A0swoim tempie, nawet przed trudnym sprawdzianem.',
  },
  {
    icon: Lightbulb,
    title: 'Wsparcie AI\u00A0Tutora w\u00A0zadaniach otwartych',
    detail: 'Sprawdzanie toku obliczeń krok po\u00A0kroku i\u00A0podpowiedzi bez gotowców.',
  },
  {
    icon: Target,
    title: 'Powtórki dopasowane do\u00A0Twoich błędów',
    detail: 'Zestawy zadań celujące dokładnie w\u00A0działy, w\u00A0których uciekają punkty.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Czy zapis na\u00A0listę startową coś kosztuje albo wymaga podania karty?',
    a: 'Nie. Zapis jest całkowicie bezpłatny (0\u00A0zł teraz) i\u00A0nie wymaga podawania karty płatniczej ani zakładania płatnej subskrypcji. Gdy E8Pass wystartuje, dostaniesz kod\u00A0-50% na\u00A0pierwsze 2\u00A0miesiące i\u00A0sam(-a) zdecydujesz, czy chcesz z\u00A0niego skorzystać.',
  },
  {
    q: 'Dlaczego uczeń poniżej 16\u00A0lat potrzebuje potwierdzenia rodzica lub opiekuna?',
    a: 'W\u00A0Polsce próg samodzielnej zgody na\u00A0przetwarzanie danych w\u00A0usługach cyfrowych (art.\u00A08\u00A0RODO) wynosi 16\u00A0lat. Dlatego młodsi uczniowie podają e-mail rodzica lub opiekuna i\u00A0przekazują mu jednorazowy link do\u00A0zatwierdzenia zapisu.',
  },
  {
    q: 'Czy po\u00A0starcie nadal będzie działało darmowe konto ucznia?',
    a: 'Tak. Darmowe konto zostaje z\u00A0podstawowymi lekcjami, Bankiem błędów i\u00A0Misją ratunkową. E8Pass jest opcjonalnym rozszerzeniem dla osób, które chcą uczyć się bez limitu serc i\u00A0korzystać z\u00A0szerszej analizy AI\u00A0Tutora.',
  },
  {
    q: 'Co już działa w\u00A0aplikacji dzisiaj, a\u00A0co dochodzi na\u00A0start?',
    a: 'Już teraz pod adresem /app możesz przetestować lekcje i\u00A0zadania z\u00A0matematyki, miniarkusz egzaminacyjny oraz plany działów z\u00A0polskiego i\u00A0angielskiego. Pełne pakiety lektur i\u00A0nagrań audio dołączamy w\u00A0ramach premiery E8Pass.',
  },
  {
    q: 'Jak dokładnie działa rabat -50% na\u00A0pierwsze 2\u00A0miesiące?',
    a: 'Jeśli zaznaczysz dobrowolną zgodę na\u00A0otrzymanie kodu promocyjnego (lub potwierdzi ją opiekun), w\u00A0dniu otwarcia oferty wyślemy unikalny kod obniżający cenę pierwszych dwóch miesięcy E8Pass o\u00A0połowę. Brak automatycznego przedłużenia bez Twojej decyzji.',
  },
] as const;

export function WaitlistBenefitsBento() {
  const faqId = useId();
  const prefersReduced = useHydrationSafeReducedMotion();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <div className="space-y-16 sm:space-y-20 pb-16">
      {/* Sekcja 1: Asymetryczne Bento korzyści */}
      <section id="co-w-srodku" aria-labelledby="bento-title" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[var(--accent-text)] font-display">
              Co budujemy pod egzamin ósmoklasisty
            </p>
            <h2
              id="bento-title"
              className="mt-2 text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-[var(--text-primary)]"
            >
              Konkretny plan powtórek, nie kolejny zbiór suchych PDF-ów
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            {BENTO_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.id}
                  className={`${pillar.spanClass} rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 flex flex-col justify-between gap-4`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`w-10 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] grid place-items-center ${pillar.accentClass}`}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
                        {pillar.badge}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg sm:text-xl font-extrabold font-display tracking-tight text-[var(--text-primary)]">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {pillar.detail}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {pillar.chips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sekcja 2: Transparentne porównanie Darmowe vs E8Pass (-50%) */}
      <section aria-labelledby="compare-title">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[var(--info-text)] font-display">
              Przejrzyste zasady od&nbsp;pierwszego dnia
            </p>
            <h2
              id="compare-title"
              className="mt-2 text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-[var(--text-primary)]"
            >
              Darmowe konto ucznia vs&nbsp;E8Pass (-50%&nbsp;na&nbsp;start)
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Plan darmowy */}
            <article className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-xl font-extrabold font-display text-[var(--text-primary)]">
                    Bezpłatne konto ucznia
                  </h3>
                  <span className="rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1 text-xs font-bold text-[var(--text-secondary)]">
                    Zawsze 0&nbsp;zł
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Do&nbsp;codziennego rozruszania przed egzaminem i&nbsp;sprawdzenia pierwszych działów bez płacenia.
                </p>

                <ul className="mt-5 space-y-3 text-sm text-[var(--text-primary)]">
                  {FREE_PLAN_POINTS.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 mt-0.5 shrink-0 text-[var(--success-text)]"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                Bez reklam, bez ukrytych opłat. Pierwsza lekcja działa od&nbsp;razu nawet bez zakładania konta.
              </div>
            </article>

            {/* E8Pass */}
            <article className="rounded-3xl bg-[var(--bg-surface)] border-2 border-[var(--accent-primary)]/75 p-6 sm:p-7 shadow-[0_6px_0_0_var(--border-3d-edge)] flex flex-col justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl font-extrabold font-display text-[var(--text-primary)]">
                    E8Pass — Pula Startowa
                  </h3>
                  <span className="rounded-full bg-[var(--accent-primary)] text-[var(--on-accent)] border border-[var(--accent-primary-edge)] px-3 py-1 text-xs font-black font-display">
                    -50% przez 2&nbsp;miesiące
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Wszystko z&nbsp;konta darmowego plus pełna swoboda powtórek i&nbsp;wsparcie w&nbsp;zadaniach otwartych.
                </p>

                <ul className="mt-5 space-y-3.5">
                  {E8PASS_PLAN_POINTS.map(({ icon: Icon, title, detail }) => (
                    <li key={title} className="flex items-start gap-3">
                      <span className="w-8 h-8 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] grid place-items-center shrink-0 text-[var(--accent-text)]">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text-primary)]">{title}</p>
                        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                          {detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                <ShieldCheck
                  className="w-4 h-4 shrink-0 text-[var(--info-text)]"
                  aria-hidden="true"
                />
                <span>
                  Aktywacja płatnego planu po&nbsp;premierze wyłącznie przez osobę 18+ lub opiekuna.
                </span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Sekcja 3: FAQ dla rodzica i ucznia */}
      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold text-[var(--accent-text)] font-display">
              Najczęstsze pytania
            </p>
            <h2
              id="faq-title"
              className="mt-2 text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-[var(--text-primary)]"
            >
              Pytania od&nbsp;rodziców i&nbsp;ósmoklasistów
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `${faqId}-panel-${idx}`;
              const btnId = `${faqId}-btn-${idx}`;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
                >
                  <h3>
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex((prev) => (prev === idx ? null : idx))}
                      className="w-full min-h-[54px] px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[var(--bg-elevated)]/60 transition-colors"
                    >
                      <span className="text-sm sm:text-base font-bold font-display text-[var(--text-primary)]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[var(--accent-text)]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={btnId}
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 pb-4 text-sm leading-relaxed text-[var(--text-secondary)] border-t border-[var(--border-subtle)]/70 pt-3">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
