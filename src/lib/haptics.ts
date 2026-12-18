// src/lib/haptics.ts
// Bezpieczny adapter wibracji dotykowych (Vibration API) niezależny od SFX.
// Na Safari, w SSR oraz przy braku wsparcia lub błędzie przeglądarki wykonuje cichy no-op.

import { getHapticsEnabled } from '../services/storage/localStateRepo';

export type HapticKind =
  | 'tap'
  | 'correct'
  | 'wrong'
  | 'combo'
  | 'roundComplete';

export const HAPTIC_PATTERNS: Record<HapticKind, number | readonly number[]> = {
  tap: 10,
  correct: 14,
  wrong: [22, 28, 22],
  combo: [12, 20, 18],
  roundComplete: [18, 24, 32],
};

export interface TriggerHapticOptions {
  /** Nadpisanie preferencji użytkownika; domyślnie czytane z `getHapticsEnabled()`. */
  enabled?: boolean;
  /** Nadpisanie detekcji `prefers-reduced-motion: reduce`. */
  reducedMotion?: boolean;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.matchMedia !== 'function') return false;
    return Boolean(window.matchMedia(REDUCED_MOTION_QUERY)?.matches);
  } catch {
    return false;
  }
}

/** Sprawdza, czy bieżące środowisko udostępnia `navigator.vibrate`. */
export function isHapticsSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    return typeof navigator.vibrate === 'function';
  } catch {
    return false;
  }
}

/**
 * Wyzwala krótki impuls dotykowy dla wskazanego zdarzenia.
 * Zwraca `true`, jeśli wywołanie `navigator.vibrate` zostało zaakceptowane;
 * w przeciwnym razie (SSR, Safari, wyłączone w ustawieniach, reduced motion, błąd) zwraca `false`.
 */
export function triggerHaptic(
  kind: HapticKind,
  options?: TriggerHapticOptions
): boolean {
  const enabled = options?.enabled ?? getHapticsEnabled();
  if (!enabled) return false;

  const reducedMotion = options?.reducedMotion ?? prefersReducedMotion();
  if (reducedMotion) return false;

  const pattern = HAPTIC_PATTERNS[kind];
  if (pattern === undefined) return false;

  if (typeof navigator === 'undefined') return false;
  try {
    if (typeof navigator.vibrate !== 'function') return false;
    const payload = typeof pattern === 'number' ? pattern : [...pattern];
    const accepted = navigator.vibrate(payload);
    return accepted !== false;
  } catch {
    return false;
  }
}
