'use client';

import React from 'react';
import Link from 'next/link';
import { MotionConfig } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { JasneLogo } from '../brand/JasneLogo';
import { TactileButton } from '../ui/TactileButton';
import { useWaitlistTheme } from './useWaitlistTheme';
import { WaitlistHeroStage } from './WaitlistHeroStage';
import { WaitlistFormSection } from './WaitlistFormSection';
import { WaitlistBenefitsBento } from './WaitlistBenefitsBento';

export function WaitlistLanding() {
  const { theme, toggleTheme } = useWaitlistTheme();

  const scrollToForm = () => {
    const target = document.getElementById('rezerwacja');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2.5 focus:text-xs focus:font-extrabold focus:text-[var(--on-accent)]"
        >
          Przejdź do&nbsp;treści
        </a>

        {/* Nawigacja główna */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-3">
            <Link
              href="/"
              aria-label="JASNE E8 — strona główna listy startowej"
              className="rounded-xl shrink-0"
            >
              <JasneLogo size="sm" animated="subtle" showSubtitle />
            </Link>

            <nav aria-label="Nawigacja główna" className="hidden md:flex items-center gap-1">
              <a
                href="#co-w-srodku"
                className="min-h-[44px] px-3 inline-flex items-center text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Co w&nbsp;środku
              </a>
              <a
                href="#faq"
                className="min-h-[44px] px-3 inline-flex items-center text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                FAQ
              </a>
              <Link
                href="/app"
                className="min-h-[44px] px-3 inline-flex items-center text-xs font-bold text-[var(--info-text)] hover:underline"
              >
                Podgląd aplikacji
              </Link>
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  theme === 'dark'
                    ? 'Przełącz na jasny motyw Solar Light'
                    : 'Przełącz na ciemny motyw Nocturne Dark'
                }
                className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] inline-flex items-center justify-center gap-1.5 text-xs font-bold font-display text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Solar Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Nocturne Dark</span>
                  </>
                )}
              </button>

              <TactileButton variant="primary" size="sm" onClick={scrollToForm}>
                <span>Zarezerwuj -50%</span>
              </TactileButton>
            </div>
          </div>
        </header>

        <main id="main-content">
          {/* Hero: Asymetryczny układ 55/45 */}
          <section className="pt-8 pb-10 sm:pt-12 sm:pb-14 lg:pt-16 lg:pb-16 border-b border-[var(--border-subtle)]/70">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-6 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-text)]">
                  <span>Lista startowa E8Pass</span>
                  <span className="text-[var(--border-subtle)]" aria-hidden="true">
                    /
                  </span>
                  <span className="text-[var(--success-text)]">-50% na&nbsp;2&nbsp;miesiące</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[2.85rem] font-extrabold font-display tracking-tight leading-[1.09] text-[var(--text-primary)]">
                  Egzamin ósmoklasisty bez&nbsp;chaosu.{' '}
                  <span className="text-[var(--accent-text)]">
                    Krótkie lekcje i&nbsp;zadania CKE
                  </span>{' '}
                  w&nbsp;10&nbsp;minut dziennie.
                </h1>

                <p className="text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] max-w-[54ch]">
                  JASNE E8 zamienia gruby podręcznik w&nbsp;przejrzyste mikrolekcje Bento
                  z&nbsp;matematyki, polskiego i&nbsp;angielskiego. Zapisz się na&nbsp;listę
                  oczekujących, aby odebrać{' '}
                  <strong className="text-[var(--text-primary)]">
                    -50% na&nbsp;pierwsze 2&nbsp;miesiące E8Pass
                  </strong>{' '}
                  w&nbsp;dniu premiery.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <TactileButton variant="primary" size="lg" onClick={scrollToForm}>
                    <span>Zarezerwuj -50% E8Pass</span>
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  </TactileButton>

                  <Link
                    href="/app"
                    className="inline-flex min-h-[54px] items-center gap-2 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 font-display text-sm font-bold tracking-tight text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
                  >
                    <span>Sprawdź podgląd aplikacji</span>
                    <ArrowRight className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                  </Link>
                </div>

                <ul className="pt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-[var(--text-secondary)]">
                  <li className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[var(--success-text)]" aria-hidden="true" />
                    <span>0&nbsp;zł teraz, bez podawania karty</span>
                  </li>
                  <li className="inline-flex items-center gap-1.5">
                    <ShieldCheck
                      className="w-3.5 h-3.5 text-[var(--info-text)]"
                      aria-hidden="true"
                    />
                    <span>Ścieżka zgody rodzica (art.&nbsp;8 RODO)</span>
                  </li>
                  <li className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                    <span>Zero reklam w&nbsp;aplikacji</span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6">
                <WaitlistHeroStage onReserveClick={scrollToForm} />
              </div>
            </div>
          </section>

          {/* Formularz Waitlisty + Żywa Karta E8Pass */}
          <WaitlistFormSection />

          {/* Bento korzyści, porównanie planów i FAQ */}
          <WaitlistBenefitsBento />
        </main>

        {/* Stopka */}
        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 py-8 sm:py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-md">
              <JasneLogo size="sm" animated="none" />
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Zapis na&nbsp;listę startową nie jest umową zakupu ani subskrypcją. Rezerwacja
                dotyczy kodu rabatowego -50% na&nbsp;pierwsze 2&nbsp;miesiące E8Pass po&nbsp;jego
                premierze.
              </p>
            </div>

            <nav aria-label="Linki w stopce" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold">
              <Link href="/app" className="min-h-[44px] inline-flex items-center text-[var(--text-primary)] hover:text-[var(--accent-text)]">
                Podgląd aplikacji (/app)
              </Link>
              <Link href="/pro" className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Porównanie planów
              </Link>
              <Link href="/prywatnosc" className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Prywatność i&nbsp;RODO
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
