'use client';

import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Sparkles,
} from 'lucide-react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';

const BENEFITS = [
  {
    icon: BookOpen,
    title: 'Trzy przedmioty pod arkusz CKE',
    detail:
      'Matematyka (20\u00A0działów), język polski (13\u00A0Paszportów Lektur) oraz angielski z\u00A0nagraniami audio.',
  },
  {
    icon: Clock,
    title: 'Sesje po\u00A010\u00A0minut dziennie',
    detail:
      'Każdy temat składa się z\u00A0krótkiej zasady, przykładu krok po\u00A0kroku, typowej pułapki CKE i\u00A0sprawdzianu.',
  },
  {
    icon: Sparkles,
    title: 'Analiza zadań otwartych z\u00A0AI\u00A0Tutorem',
    detail:
      'Dostajesz wskazówki do\u00A0własnego toku obliczeń i\u00A0argumentacji, zanim sprawdzisz gotowy klucz.',
  },
  {
    icon: Flame,
    title: 'Bank błędów i\u00A0nauka bez limitu serc',
    detail:
      'Trudne zadania trafiają automatycznie do\u00A0powtórki, a\u00A0przed sprawdzianem ćwiczysz bez przerywania sesji.',
  },
] as const;

const FREE_PLAN_ITEMS = [
  'Podstawowe lekcje i\u00A0zadania startowe',
  'Bank błędów i\u00A0odrabianie serc w\u00A0Misji ratunkowej',
  'Stały dostęp bez reklam i\u00A0bez karty',
] as const;

const E8PASS_PLAN_ITEMS = [
  'Wszystko z\u00A0darmowego konta ucznia',
  'Nauka bez limitu serc z\u00A0matematyki, polskiego i\u00A0angielskiego',
  'Wsparcie AI\u00A0Tutora w\u00A0zadaniach otwartych CKE',
] as const;

const FAQ_ITEMS = [
  {
    q: 'Czy zapis na\u00A0listę startową coś kosztuje albo wymaga karty?',
    a: 'Zapis jest bezpłatny (0\u00A0zł teraz) i\u00A0nie wymaga podawania karty. W\u00A0dniu premiery otrzymasz kod\u00A0-50% na\u00A0pierwsze 2\u00A0miesiące E8Pass i\u00A0samodzielnie zdecydujesz, czy go użyjesz.',
  },
  {
    q: 'Dlaczego uczeń poniżej 16\u00A0lat potrzebuje potwierdzenia rodzica?',
    a: 'Zgodnie z\u00A0art.\u00A08 RODO w\u00A0Polsce samodzielną zgodę na\u00A0zapis można wyrazić od\u00A016.\u00A0roku życia. Młodsi uczniowie podają e-mail rodzica lub opiekuna, który zatwierdza udział jednym kliknięciem.',
  },
  {
    q: 'Czy po\u00A0starcie nadal będzie działało darmowe konto?',
    a: 'Tak. Darmowe konto zostaje z\u00A0lekcjami startowymi, Bankiem błędów i\u00A0Misją ratunkową. E8Pass jest opcjonalnym rozszerzeniem dla osób chcących uczyć się bez limitu serc.',
  },
  {
    q: 'Jak działa rabat -50% na\u00A0pierwsze 2\u00A0miesiące E8Pass?',
    a: 'Jeśli zaznaczysz zgodę na\u00A0otrzymanie kodu promocyjnego (albo potwierdzi ją opiekun), w\u00A0dniu premiery wyślemy unikalny kod obniżający cenę pierwszych dwóch miesięcy o\u00A0połowę.',
  },
] as const;

export function WaitlistBenefitsBento() {
  const faqId = useId();
  const prefersReduced = useHydrationSafeReducedMotion();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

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
              Co daje E8Pass
            </h2>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">
              Darmowe konto zostaje z\u00A0podstawowymi lekcjami, a\u00A0E8Pass odblokowuje pełne
              przygotowanie do\u00A0egzaminu.
            </p>
          </div>

          {/* 4 konkretne korzyści w czystym układzie typograficznym */}
          <dl className="mt-8 pt-8 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-8">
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

          {/* Zwięzłe porównanie planów */}
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-5">
            <article className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                  Darmowe konto
                </h3>
                <span className="text-sm font-bold font-mono tabular-nums text-[var(--text-secondary)]">
                  0&nbsp;zł
                </span>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-secondary)]">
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
            </article>

            <article className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-primary)]/70 p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                  E8Pass
                </h3>
                <span className="text-sm font-extrabold font-mono tabular-nums text-[var(--accent-text)]">
                  -50% na&nbsp;2&nbsp;miesiące
                </span>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-primary)]">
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

          <div className="mt-6 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `${faqId}-panel-${idx}`;
              const btnId = `${faqId}-btn-${idx}`;
              return (
                <div key={item.q}>
                  <h3>
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex((prev) => (prev === idx ? null : idx))}
                      className="w-full min-h-[54px] py-4 text-left flex items-center justify-between gap-4 cursor-pointer text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors"
                    >
                      <span className="text-sm sm:text-base font-bold font-display">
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
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-4 text-sm leading-relaxed text-[var(--text-secondary)] max-w-[68ch]">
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
