'use client';

import { useEffect } from 'react';
import type { GamesReturnContext } from './gameNavigation';

/**
 * Ustawia fokus klawiatury na elemencie oznaczonym atrybutem
 * `data-games-return-id` odpowiadającym przekazanej wartości.
 */
export function focusGamesReturnTarget(returnFocusId?: string): void {
  if (!returnFocusId || typeof document === 'undefined') return;
  const escaped =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(returnFocusId)
      : returnFocusId.replace(/["\\]/g, '\\$&');
  const el = document.querySelector<HTMLElement>(
    `[data-games-return-id="${escaped}"]`
  );
  el?.focus({ preventScroll: false });
}

/**
 * Przywraca fokus klawiatury na element źródłowy po powrocie z widoku gier
 * i powiadamia `AppShell` o zakończeniu odtwarzania kontekstu.
 */
export function useReturnFocus(
  returnContext?: GamesReturnContext | null,
  onReturnContextRestored?: () => void
): void {
  useEffect(() => {
    if (!returnContext) return;
    const focusId = returnContext.returnFocusId;
    const rafId = window.requestAnimationFrame(() => {
      focusGamesReturnTarget(focusId);
      onReturnContextRestored?.();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [onReturnContextRestored, returnContext]);
}
