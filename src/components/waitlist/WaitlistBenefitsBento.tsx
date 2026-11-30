'use client';

import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Lightbulb,
} from 'lucide-react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { TactileButton } from '../ui/TactileButton';
import { WaitlistSessionPreview } from './WaitlistSessionPreview';

const BENEFITS = [
  {
    icon: BookOpen,
    title: 'Uczysz się na\u00A0prawdziwych zadaniach CKE',
    detail:
      'Rozwiązujesz zadania w\u00A0stylu oficjalnych arkuszy ósmoklasisty z\u00A0matematyki, polskiego i\u00A0angielskiego — od\u00A0zamkniętych po\u00A0zadania otwarte.',
  },
  {
    icon: Clock,
    title: '10\u00A0minut dziennie zamiast długiego ślęczenia',
    detail:
      'Każdy temat to\u00A0prosta zasada, przykład krok po\u00A0kroku, najczęstsza pułapka egzaminacyjna i\u00A0krótki sprawdzian.',
  },
  {
    icon: Lightbulb,
    title: 'Wskazówki do\u00A0zadań otwartych, nie tylko klucz',
    detail:
      'Wpisujesz swoje obliczenia albo argumentację, a\u00A0podpowiedź pokazuje dokładnie, co poprawić, żeby zdobyć komplet punktów.',
  },
  {
    icon: Flame,
    title: 'Twoje błędy wracają same do\u00A0powtórki',
    detail:
      'Trudniejsze zadania trafiają automatycznie do\u00A0Banku błędów, więc przed egzaminem nie tracisz czasu na\u00A0to, co już umiesz.',
  },
] as const;

const FREE_PLAN_ITEMS = [
  'Podstawowe lekcje i\u00A0zadania startowe z\u00A0matematyki',
  'Bank błędów i\u00A0odrabianie serc w\u00A0Misji ratunkowej',
  'Dostęp bez reklam i\u00A0bez podawania karty',
] as const;

const E8PASS_PLAN_ITEMS = [
  'Wszystko z\u00A0darmowego konta ucznia',
  'Nauka bez limitu serc z\u00A0matematyki, polskiego i\u00A0angielskiego',
  'Wskazówki i\u00A0analiza zadań otwartych CKE (w\u00A0tym wypracowań)',
  'Pełne arkusze próbne E8 z\u00A0zegarem oraz nagrania audio',
] as const;

const FAQ_ITEMS = [
  {
    q: 'Czy zapis na\u00A0listę startową coś kosztuje albo wymaga karty?',
    a: 'Nie. Zapis jest bezpłatny (0\u00A0zł teraz) i\u00A0nie wymaga podawania karty. W\u00A0dniu premiery wyślemy kod\u00A0-50% na\u00A0pierwsze 2\u00A0miesiące E8Pass i\u00A0sam zdecydujesz, czy go użyć.',
  },
  {
    q: 'Dlaczego uczeń poniżej 16\u00A0lat potrzebuje potwierdzenia rodzica?',
    a: 'Zgodnie z\u00A0prawem w\u00A0Polsce (art.\u00A08 RODO) samodzielną zgodę na\u00A0zapis można wyrazić od\u00A016.\u00A0roku życia. Młodsi uczniowie podają e-mail rodzica lub opiekuna, który zatwierdza udział jednym kliknięciem.',
  },
  {
    q: 'Czy po\u00A0starcie nadal będzie działało darmowe konto?',
    a: 'Tak. Darmowe konto zostaje z\u00A0lekcjami startowymi, Bankiem błędów i\u00A0Misją ratunkową. E8Pass to opcjonalne rozszerzenie bez limitu serc i\u00A0z\u00A0pełną bazą zadań.',
  },
  {
    q: 'Jak działa rabat -50% na\u00A0pierwsze 2\u00A0miesiące E8Pass?',
    a: 'Jeśli zaznaczysz zgodę na\u00A0otrzymanie kodu rabatowego (albo potwierdzi ją opiekun), w\u00A0dniu premiery wyślemy unikalny kod obniżający cenę pierwszych dwóch miesięcy o\u00A0połowę.',
  },
] as const;

export function WaitlistBenefitsBento() {
  const faqId = useId();
  const prefersReduced = useHydrationSafeReducedMotion();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const scrollToForm = () => {
    const target = document.getElementById('rezerwacja');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="py-12 sm:py-16 space-y-16 sm:space-y-20">
      {/* Sekcja 1: Co daje E8Pass + porównanie konta darmowego z E8Pass */}
      <section
        id="co-daje-e8pass"
        aria-labelledby="e8pass-benefits-title"
        className="scroll-mt-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2
              id="e8pass-benefits-title"
              className="text-2xl sm:text-3xl font-extrabold font-display tracking-[-0.025em] text-[var(--text-primary)]"
            >
              Jak wygląda nauka w&nbsp;Jasne.
            </h2>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">
              Darmowe konto zostaje z&nbsp;podstawowymi lekcjami, a&nbsp;E8Pass odblokowuje pełne
              przygotowanie do&nbsp;egzaminu ósmoklasisty.
            </p>
          </div>

          {/* 4 konkretne korzyści + interaktywny podgląd 10-minutowej sesji */}
          <div className="mt-8 pt-8 border-t border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <dl className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-x-8 gap-y-6">
              {BENEFITS.map(({ icon: Icon, title, detail }) => (
                <div key={title} className="flex items-start gap-3.5">
                  <Icon
                    className="w-5 h-5 mt-0.5 shrink-0 text-[var(--accent-text)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <dt className="text-base font-extrabold font-display text-[var(--text-primary)]">
                      {title}
                    </dt>
                    <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {detail}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>

            <div className="lg:col-span-6 order-first lg:order-none min-w-0">
              <WaitlistSessionPreview />
            </div>
          </div>

          {/* Porównanie planów: Darmowe konto vs E8Pass */}
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            <article className="flex flex-col justify-between rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-7">
              <div>
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
                  <div>
                    <h3 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                      Darmowe konto
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Na&nbsp;start i&nbsp;codzienne powtórki
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-extrabold font-display tabular-nums text-[var(--text-primary)]">
                      0&nbsp;zł
                    </span>
                    <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
                      na&nbsp;zawsze
                    </span>
                  </div>
                </div>

                <ul className="mt-5 space-y-3 text-sm text-[var(--text-secondary)]">
                  {FREE_PLAN_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 mt-0.5 shrink-0 text-[var(--success-text)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-6 pt-4 border-t border-[var(--border-subtle)]/70 text-xs text-[var(--text-secondary)]">
                Możesz zacząć za&nbsp;darmo i&nbsp;zostać na&nbsp;nim tak długo, jak chcesz.
              </p>
            </article>

            <article className="relative flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[var(--accent-primary)]/[0.09] to-[var(--bg-surface)] border-2 border-[var(--accent-primary)]/80 p-6 sm:p-7">
              <div>
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--accent-primary)]/25">
                  <div>
                    <div className="inline-flex items-center rounded-full bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                      Dla listy startowej
                    </div>
                    <h3 className="mt-2 text-xl font-extrabold font-display text-[var(--text-primary)]">
                      E8Pass
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Pełny dostęp do&nbsp;matematyki, polskiego i&nbsp;angielskiego
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-extrabold font-display tabular-nums text-[var(--accent-text)]">
                      -50%
                    </span>
                    <span className="block text-[11px] font-semibold text-[var(--text-primary)]">
                      na&nbsp;pierwsze 2&nbsp;mies.
                    </span>
                  </div>
                </div>

                <ul className="mt-5 space-y-3 text-sm text-[var(--text-primary)]">
                  {E8PASS_PLAN_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 mt-0.5 shrink-0 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-[var(--accent-primary)]/20 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-secondary)]">
                  Bez karty dzisiaj · kod wyślemy w&nbsp;dniu premiery
                </span>
                <TactileButton variant="primary" size="sm" onClick={scrollToForm}>
                  <span>Zarezerwuj -50%</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </TactileButton>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Sekcja 2: Krótkie FAQ (4 pytania) */}
      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2
            id="faq-title"
            className="text-2xl sm:text-3xl font-extrabold font-display tracking-[-0.025em] text-[var(--text-primary)]"
          >
            Najczęstsze pytania
          </h2>

          <div className="mt-6 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `${faqId}-panel-${idx}`;
              const triggerId = `${faqId}-trigger-${idx}`;

              return (
                <div key={item.q}>
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full min-h-[56px] py-4 flex items-center justify-between gap-4 text-left font-display text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                    >
                      <span>{item.q}</span>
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
                        aria-labelledby={triggerId}
                        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 pr-6 text-sm leading-relaxed text-[var(--text-secondary)] max-w-[65ch]">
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
