'use client';

import React from 'react';
import Link from 'next/link';
import { MotionConfig, motion } from 'motion/react';
import { Check, Moon, Sun } from 'lucide-react';
import { JasneLogo } from '../brand/JasneLogo';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { useWaitlistTheme } from './useWaitlistTheme';
import { WaitlistFormSection } from './WaitlistFormSection';
import { WaitlistBenefitsBento } from './WaitlistBenefitsBento';

const HERO_EASE = [0.16, 1, 0.3, 1] as const;

const HERO_POINTS = [
  'Prawdziwe zadania z\u00A0arkuszy CKE',
  'AI\u00A0Tutor, który pomaga krok po\u00A0kroku i\u00A0ocenia zadania',
  'Krótkie sesje po\u00A010\u00A0minut dziennie',
  '0\u00A0zł teraz — bez podawania karty',
] as const;

export function WaitlistLanding() {
  const { theme, toggleTheme } = useWaitlistTheme();
  const prefersReduced = useHydrationSafeReducedMotion();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[var(--accent-primary)]/25 selection:text-[var(--text-primary)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2.5 focus:text-xs focus:font-extrabold focus:text-[var(--on-accent)]"
        >
          Przejdź do&nbsp;treści
        </a>

        {/* Nawigacja */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <JasneLogo
              size="md"
              animated="ignition"
              showSubtitle
              interactive
              onClick={() => {
                window.scrollTo({
                  top: 0,
                  behavior: prefersReduced ? 'auto' : 'smooth',
                });
              }}
              className="shrink-0"
            />

            <div className="flex items-center gap-2 sm:gap-4">
              <nav aria-label="Nawigacja główna" className="hidden sm:flex items-center gap-1">
                <a
                  href="#co-daje-e8pass"
                  className="min-h-[44px] px-3 inline-flex items-center text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Co daje E8Pass
                </a>
                <a
                  href="#faq"
                  className="min-h-[44px] px-3 inline-flex items-center text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  FAQ
                </a>
              </nav>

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
            </div>
          </div>
        </header>

        <main id="main-content">
          {/* Hero: 2 kolumny above-the-fold (obietnica + bezpośredni formularz) */}
          <section
            id="rezerwacja"
            aria-labelledby="hero-heading"
            className="pt-8 pb-12 sm:pt-12 sm:pb-16 lg:py-16 border-b border-[var(--border-subtle)]"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-5">
                <motion.h1
                  id="hero-heading"
                  initial={prefersReduced ? { opacity: 0.01 } : { opacity: 0.01, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    prefersReduced
                      ? { duration: 0.2, ease: HERO_EASE }
                      : { duration: 0.42, delay: 0.04, ease: HERO_EASE }
                  }
                  className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold font-display tracking-[-0.025em] leading-[1.09] text-[var(--text-primary)] text-balance"
                >
                  Egzamin ósmoklasisty bez&nbsp;chaosu.{' '}
                  <span className="relative inline-block pb-1.5 text-[var(--accent-text)]">
                    Krótkie lekcje i&nbsp;zadania CKE.
                    <svg
                      viewBox="0 0 320 12"
                      preserveAspectRatio="none"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 -bottom-0.5 h-2.5 w-full overflow-visible"
                    >
                      <motion.path
                        d="M 2 9.5 Q 160 2 318 8.5"
                        stroke="var(--accent-primary)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        initial={
                          prefersReduced
                            ? { opacity: 0.01, pathLength: 1 }
                            : { pathLength: 0, opacity: 0.01 }
                        }
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={
                          prefersReduced
                            ? { duration: 0.2, ease: HERO_EASE }
                            : {
                                pathLength: { duration: 0.48, delay: 0.25, ease: HERO_EASE },
                                opacity: { duration: 0.14, delay: 0.25, ease: HERO_EASE },
                              }
                        }
                      />
                    </svg>
                  </span>
                </motion.h1>

                <motion.p
                  initial={prefersReduced ? { opacity: 0.01 } : { opacity: 0.01, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    prefersReduced
                      ? { duration: 0.2, ease: HERO_EASE }
                      : { duration: 0.42, delay: 0.1, ease: HERO_EASE }
                  }
                  className="text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] max-w-[54ch]"
                >
                  Uczysz się na&nbsp;prawdziwych zadaniach CKE z&nbsp;matematyki, polskiego
                  i&nbsp;angielskiego — bez zakuwania z&nbsp;grubych repetytoriów. Zapisz się
                  na&nbsp;listę startową i&nbsp;odbierz{' '}
                  <strong className="font-bold text-[var(--text-primary)]">
                    -50% na&nbsp;pierwsze 2&nbsp;miesiące E8Pass
                  </strong>{' '}
                  w&nbsp;dniu premiery.
                </motion.p>

                <ul className="space-y-2.5 pt-1 text-sm font-medium text-[var(--text-primary)]">
                  {HERO_POINTS.map((point, idx) => (
                    <motion.li
                      key={point}
                      initial={prefersReduced ? { opacity: 0.01 } : { opacity: 0.01, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        prefersReduced
                          ? { duration: 0.2, ease: HERO_EASE }
                          : { duration: 0.36, delay: 0.16 + idx * 0.045, ease: HERO_EASE }
                      }
                      className="flex items-center gap-2.5"
                    >
                      <Check
                        className="w-4 h-4 shrink-0 text-[var(--success-text)]"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>

              <motion.div
                initial={prefersReduced ? { opacity: 0.01 } : { opacity: 0.01, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReduced
                    ? { duration: 0.2, ease: HERO_EASE }
                    : { duration: 0.45, ease: HERO_EASE }
                }
                className="lg:col-span-6"
              >
                <WaitlistFormSection />
              </motion.div>
            </div>
          </section>

          {/* Sekcja Co daje E8Pass + krótkie FAQ */}
          <WaitlistBenefitsBento />
        </main>

        {/* Stopka */}
        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-8 sm:py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-md">
              <JasneLogo size="sm" animated="none" showSubtitle />
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Zapis na&nbsp;listę startową nie jest umową ani subskrypcją. Kod rabatowy -50%
                dotyczy pierwszych 2&nbsp;miesięcy E8Pass po&nbsp;premierze.
              </p>
            </div>

            <nav
              aria-label="Linki w stopce"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-bold"
            >
              <Link
                href="/pro"
                className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-4 hover:underline"
              >
                Porównanie planów
              </Link>
              <Link
                href="/prywatnosc"
                className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-4 hover:underline"
              >
                Prywatność i&nbsp;RODO
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
