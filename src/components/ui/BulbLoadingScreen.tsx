'use client';

import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { JasneBulbMark } from '../brand/JasneLogo';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';

export type SplashVariant = 'boot' | 'lesson' | 'exam' | 'sync';

export interface AppSplashLoaderProps {
  variant?: SplashVariant;
  title?: string;
  subtitle?: string;
  progress?: number;
  previewBadge?: string;
  allowSkip?: boolean;
  onSkip?: () => void;
  fullscreen?: boolean;
  className?: string;
}

const EASE_OUT_CUBIC = [0.22, 1, 0.36, 1] as const;

const STATUS_MESSAGES: Record<SplashVariant, string> = {
  boot: 'Wczytuję postęp nauki…',
  lesson: 'Otwieram teorię i zadania…',
  exam: 'Przygotowuję miniarkusz E8…',
  sync: 'Synchronizuję materiały…',
};

/**
 * Znak Jasne. jest widoczny od pierwszej klatki. Animacja poświaty nie opóźnia treści.
 */
export function AppSplashLoader({
  variant = 'boot',
  title,
  subtitle,
  progress,
  previewBadge,
  allowSkip = false,
  onSkip,
  fullscreen = true,
  className = '',
}: AppSplashLoaderProps) {
  const prefersReduced = useHydrationSafeReducedMotion();

  useEffect(() => {
    if (!allowSkip || !onSkip) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [allowSkip, onSkip]);

  const activeMessage = subtitle ?? STATUS_MESSAGES[variant];
  const progressRatio =
    typeof progress === 'number'
      ? Math.max(0.04, Math.min(1, progress / 100))
      : null;

  return (
    <div
      onClick={allowSkip && onSkip ? onSkip : undefined}
      className={`relative box-border grid w-full max-w-full min-w-0 place-items-center overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] px-3 py-5 min-[360px]:px-4 min-[360px]:py-6 sm:px-6 sm:py-8 select-none ${
        fullscreen
          ? 'min-h-dvh'
          : 'min-h-[360px] sm:min-h-[380px] rounded-3xl border border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge),0_18px_40px_-24px_rgb(0_0_0/0.4)]'
      } ${allowSkip && onSkip ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Spokojna poświata sceny (bezpieczna dla Nocturne Dark i Solar Light) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,color-mix(in_srgb,var(--accent-primary)_10%,transparent),transparent_68%)]"
      />

      {/* Wyśrodkowana ramka Tactile 3D (320px / 390px / 1440px): siatka place-items-center + szerokość ograniczona do 100% kontenera */}
      <div className="@container relative isolate mx-auto box-border flex w-full max-w-[min(344px,100%)] sm:max-w-[min(392px,100%)] min-w-0 flex-col items-center text-center rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-6 min-[360px]:px-4 min-[360px]:py-7 sm:px-7 sm:py-8 shadow-[0_3px_0_0_var(--border-3d-edge),0_18px_40px_-24px_rgb(0_0_0/0.4)]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[var(--brand-logo-highlight)]/45 to-transparent"
        />

        {previewBadge && (
          <span className="mb-3.5 max-w-full px-3 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)] text-xs font-bold text-[var(--text-secondary)] text-balance">
            {previewBadge}
          </span>
        )}

        <div className="relative isolate mb-5 flex w-fit max-w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/75 px-3.5 py-3 min-[360px]:px-4 shadow-[inset_0_1px_0_0_color-mix(in_srgb,var(--brand-logo-highlight)_14%,transparent),0_2px_0_0_var(--border-3d-edge)]">
          <motion.span
            aria-hidden="true"
            initial={prefersReduced ? false : { opacity: 0.52, scale: 0.92 }}
            animate={
              prefersReduced
                ? { opacity: 0.72, scale: 1 }
                : { opacity: [0.52, 0.95, 0.52], scale: [0.92, 1.06, 0.92] }
            }
            transition={
              prefersReduced
                ? undefined
                : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
            }
            className="pointer-events-none absolute left-1/2 top-9 @[240px]:left-11 @[240px]:top-1/2 -z-10 size-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--accent-primary)_22%,transparent),color-mix(in_srgb,var(--brand-logo-highlight)_8%,transparent)_45%,transparent_72%)]"
          />
          <div className="flex max-w-full min-w-0 flex-col items-center gap-2 text-center @[240px]:flex-row @[240px]:gap-3 @[240px]:text-left">
            <JasneBulbMark
              size={64}
              animated="none"
              className="size-13 min-[360px]:size-16"
            />
            <div className="flex min-w-0 max-w-full flex-col">
              <span className="brand-wordmark font-extrabold font-display tracking-tight leading-none text-2xl min-[360px]:text-3xl sm:text-[2rem]">
                Jasne.
              </span>
              <span className="mt-1 font-medium text-[var(--text-secondary)] text-[11px] min-[360px]:text-xs leading-tight text-balance">
                Egzamin ósmoklasisty
              </span>
            </div>
          </div>
        </div>

        <div role="status" className="w-full min-w-0 space-y-1.5">
          {title && (
            <h2 className="text-lg sm:text-2xl font-extrabold font-display tracking-tight text-[var(--text-primary)] text-balance break-words">
              {title}
            </h2>
          )}

          <p className="text-xs sm:text-sm font-medium text-[var(--text-secondary)] text-balance break-words">
            {activeMessage}
          </p>
        </div>

        {/* Włosowaty pasek wolframowy w taktylnej szczelinie (GPU transform) */}
        <div
          aria-hidden="true"
          className="mt-5 w-full max-w-[144px] sm:max-w-[176px] h-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] overflow-hidden relative"
        >
          {progressRatio !== null ? (
            <div
              className="h-full w-full rounded-full bg-[var(--accent-primary)] transition-transform duration-150 ease-out motion-reduce:transition-none"
              style={{
                transform: `scaleX(${progressRatio})`,
                transformOrigin: 'left center',
              }}
            />
          ) : (
            <div className="bulb-filament-sweep absolute inset-y-0 left-0 w-1/2 rounded-full bg-[var(--accent-primary)]" />
          )}
        </div>

        {/* Dyskretna opcja pominięcia */}
        {allowSkip && onSkip && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            className="mt-4 min-h-[44px] max-w-full cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-bold text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge)] transition-all hover:border-[var(--accent-primary-edge)] hover:text-[var(--text-primary)] active:translate-y-[1px] active:shadow-none motion-reduce:transition-none motion-reduce:active:translate-y-0 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
          >
            Pomiń animację
          </button>
        )}
      </div>
    </div>
  );
}

const subscribeNoop = () => () => {};

/**
 * `true` wyłącznie po stronie klienta (bez niezgodności hydratacji).
 */
function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
}

export interface SessionTransitionLoaderProps {
  mode: 'lesson' | 'exam';
  title: string;
  subtitle?: string;
  /**
   * `true`, gdy trwa realny proces asynchroniczny (np. pobieranie paczki treści).
   * Domyślnie `false`: dane są już lokalnie, więc przejście kończy się natychmiast.
   */
  pending?: boolean;
  /** Próg widoczności loadera. Krótsze ładowania nie pokazują żadnego ekranu. */
  showDelayMs?: number;
  onDone: () => void;
}

/** Domyślny próg, poniżej którego ładowanie jest dla ucznia niezauważalne. */
export const SESSION_LOADER_SHOW_DELAY_MS = 180;

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Ekran przejścia przy otwieraniu lekcji lub miniarkusza E8, widoczny tylko wtedy,
 * gdy naprawdę trwa ładowanie. Bez sztucznego wydłużania: gdy `pending` jest `false`,
 * `onDone` wywołuje się przed pierwszym malowaniem, a loader nie pojawia się wcale.
 * Przy realnym ładowaniu loader pojawia się dopiero po progu `showDelayMs`,
 * więc szybkie przejścia nie dają błysku.
 */
export function SessionTransitionLoader({
  mode,
  title,
  subtitle,
  pending = false,
  showDelayMs = SESSION_LOADER_SHOW_DELAY_MS,
  onDone,
}: SessionTransitionLoaderProps) {
  const prefersReduced = useHydrationSafeReducedMotion();
  const isClient = useIsClient();
  const [thresholdPassed, setThresholdPassed] = useState(false);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);

  useIsomorphicLayoutEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Zakończenie przejścia, gdy nie trwa (lub przestało trwać) realne ładowanie.
  useIsomorphicLayoutEffect(() => {
    if (pending || doneRef.current) return;
    doneRef.current = true;
    onDoneRef.current();
  }, [pending]);

  // Loader staje się widoczny dopiero po przekroczeniu progu.
  useEffect(() => {
    if (!pending) return;
    const timerId = window.setTimeout(
      () => setThresholdPassed(true),
      Math.max(0, showDelayMs)
    );
    return () => window.clearTimeout(timerId);
  }, [pending, showDelayMs]);

  const handleSkip = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDoneRef.current();
  };

  if (!isClient || !pending || !thresholdPassed) return null;

  // Portal do <body>: przodek z `transform` (np. animowany widok karty) zamieniałby
  // `position: fixed` w pozycjonowanie względem siebie, co przesuwało kartę w prawo na 390px.
  const overlay = (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReduced ? 0 : 0.16, ease: EASE_OUT_CUBIC }}
      className="fixed inset-0 z-50 w-full max-w-[100vw] overflow-x-hidden overflow-y-auto overscroll-contain"
    >
      <AppSplashLoader
        variant={mode}
        title={title}
        subtitle={
          subtitle ??
          (mode === 'lesson'
            ? 'Otwieram teorię i zadania…'
            : '5 zadań, 15 minut, bez utraty serc')
        }
        allowSkip
        onSkip={handleSkip}
        fullscreen
      />
    </motion.div>
  );

  return createPortal(overlay, document.body);
}

export interface BulbContentSkeletonProps {
  label?: string;
  progressPercent?: number;
  className?: string;
}

/**
 * Czysty szkielet 1:1 odpowiadający układowi kart lekcji i działów bez zagnieżdżonych pudełek.
 */
export function BulbContentSkeleton({
  label = 'Ładuję materiały działu…',
  progressPercent,
  className = '',
}: BulbContentSkeletonProps) {
  const ratio =
    typeof progressPercent === 'number'
      ? Math.max(0.04, Math.min(1, progressPercent / 100))
      : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`study-panel p-5 sm:p-6 space-y-5 ${className}`}
    >
      {/* Nagłówek statusu zintegrowany bezpośrednio z kartą */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <JasneBulbMark size={24} animated="none" />
          <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
            {label}
          </p>
        </div>
        {ratio !== null && typeof progressPercent === 'number' && (
          <div className="flex items-center gap-2 shrink-0">
            <div
              aria-hidden="true"
              className="w-16 h-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] overflow-hidden"
            >
              <div
                className="h-full w-full rounded-full bg-[var(--accent-primary)] transition-transform duration-150 ease-out motion-reduce:transition-none"
                style={{
                  transform: `scaleX(${ratio})`,
                  transformOrigin: 'left center',
                }}
              />
            </div>
            <span className="text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
              {Math.round(progressPercent)}%
            </span>
          </div>
        )}
      </div>

      {/* Strukturalny szkielet treści */}
      <div aria-hidden="true" className="space-y-3.5 opacity-60">
        <div className="space-y-2">
          <div className="h-3.5 w-full rounded-md bg-[var(--bg-elevated)]" />
          <div className="h-3.5 w-4/5 rounded-md bg-[var(--bg-elevated)]" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="h-20 rounded-2xl bg-[var(--bg-elevated)]" />
          <div className="h-20 rounded-2xl bg-[var(--bg-elevated)]" />
        </div>
      </div>
    </div>
  );
}

/**
 * Lekki wskaźnik ładowania inline z sygnetem żarówki.
 */
export function BulbInlineLoader({
  message = 'Wczytuję…',
  size = 24,
  className = '',
}: {
  message?: string;
  size?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex max-w-full items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)] ${className}`}
    >
      <JasneBulbMark size={size} animated="none" className="motion-safe:animate-pulse shrink-0" />
      <span className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)] truncate">
        {message}
      </span>
    </div>
  );
}
