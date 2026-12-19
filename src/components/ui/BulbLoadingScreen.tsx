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
 * Natywny ekran startowy: znak Jasne. bezpośrednio na tle aplikacji, bez kart i ramek.
 * Znak jest widoczny od pierwszej klatki (także w SSR), a animacja dotyczy wyłącznie poświaty.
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
  const canSkip = allowSkip && Boolean(onSkip);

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
      onClick={canSkip ? onSkip : undefined}
      className={`relative isolate box-border flex w-full max-w-full min-w-0 flex-col items-center justify-center overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] select-none ${
        fullscreen
          ? 'min-h-dvh px-6 pt-[max(env(safe-area-inset-top),2rem)] pb-[max(env(safe-area-inset-bottom),2rem)]'
          : 'min-h-[360px] sm:min-h-[400px] rounded-2xl px-6 py-10'
      } ${canSkip ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Statyczne światło sceny: chłodna noc z ciepłym środkiem (Nocturne) lub miękkie słońce (Solar) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[44%] -z-10 aspect-square w-[min(150vw,880px)] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--accent-primary)_12%,transparent),transparent)]"
      />

      {previewBadge && (
        <p className="absolute inset-x-6 top-[max(env(safe-area-inset-top),1.25rem)] text-center text-xs font-medium text-[var(--text-secondary)] opacity-80 text-balance">
          {previewBadge}
        </p>
      )}

      {/* Kompozycja przesunięta lekko w górę względem geometrycznego środka (środek optyczny) */}
      <div className="relative flex w-full max-w-[min(320px,100%)] min-w-0 -translate-y-[4dvh] flex-col items-center text-center">
        <div className="relative grid place-items-center">
          {/* Oddychająca poświata żarówki (GPU: transform + opacity) */}
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={
              prefersReduced
                ? { opacity: 0.8, scale: 1 }
                : { opacity: [0.55, 1, 0.55], scale: [0.92, 1.06, 0.92] }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
            }
            className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--accent-primary)_30%,transparent)_0%,color-mix(in_srgb,var(--accent-primary)_10%,transparent)_42%,transparent_70%)] min-[360px]:size-52 sm:size-60"
          />
          <motion.div
            initial={false}
            animate={prefersReduced ? { scale: 1 } : { scale: [1, 1.025, 1] }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
            }
          >
            <JasneBulbMark
              size={96}
              animated="none"
              className="size-[76px] min-[360px]:size-[88px] sm:size-24"
            />
          </motion.div>
        </div>

        <span className="brand-wordmark mt-4 font-display text-[2rem] font-extrabold leading-none tracking-tight min-[360px]:text-[2.25rem] sm:text-[2.5rem]">
          Jasne.
        </span>

        <div role="status" aria-live="polite" className="mt-8 w-full min-w-0">
          {title && (
            <h2 className="mb-1.5 font-display text-base font-bold leading-snug tracking-tight text-[var(--text-primary)] text-balance break-words sm:text-lg">
              {title}
            </h2>
          )}
          <p className="text-[13px] font-medium leading-snug text-[var(--text-secondary)] text-balance break-words sm:text-sm">
            {activeMessage}
          </p>
        </div>

        {/* Ultracienki pasek postępu (3px), bez ramki; tor ledwie zaznaczony */}
        <div
          aria-hidden="true"
          className="relative mt-5 h-[3px] w-28 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)] min-[360px]:w-32 sm:w-36"
        >
          {progressRatio !== null ? (
            <div
              className="h-full w-full rounded-full bg-[var(--accent-primary)] transition-transform duration-200 ease-out motion-reduce:transition-none"
              style={{
                transform: `scaleX(${progressRatio})`,
                transformOrigin: 'left center',
              }}
            />
          ) : (
            <div className="bulb-filament-sweep absolute inset-y-0 left-0 w-2/5 rounded-full bg-[linear-gradient(90deg,transparent,var(--accent-primary)_45%,var(--accent-primary)_55%,transparent)]" />
          )}
        </div>
      </div>

      {/* Dyskretny link pominięcia u dołu ekranu */}
      {canSkip && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSkip?.();
          }}
          className={`absolute left-1/2 inline-flex min-h-[44px] -translate-x-1/2 cursor-pointer items-center justify-center rounded-lg px-4 text-[13px] font-semibold text-[var(--text-secondary)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] hover:underline motion-reduce:transition-none touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
            fullscreen ? 'bottom-[max(env(safe-area-inset-bottom),1rem)]' : 'bottom-3'
          }`}
        >
          Pomiń
        </button>
      )}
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
