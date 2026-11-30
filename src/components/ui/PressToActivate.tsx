'use client';

import { useEffect } from 'react';

const TOUCH_HOLD_MS = 70;
const TOUCH_SLOP_PX = 8;
const TARGET = 'button, [role="button"], [role="tab"], [role="radio"], [role="switch"]';

/** Element, który wolno uruchomić przy wciśnięciu. `data-press="release"` zostawia zwykły klik. */
function findTarget(event: PointerEvent): HTMLElement | null {
  const element = event.target instanceof Element ? event.target.closest<HTMLElement>(TARGET) : null;
  if (!element || element.closest('[data-press="release"]')) return null;
  if (element.matches(':disabled, [aria-disabled="true"]')) return null;
  return element;
}

/** Poziome paski (symbole, numery zadań) przewija się palcem, więc tam dotyk klika dopiero po puszczeniu. */
function inHorizontalScroller(element: HTMLElement): boolean {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowX) && node.scrollWidth > node.clientWidth) return true;
  }
  return false;
}

/** W przyklejonych paskach palec nie przewija treści, więc tam nie czekamy na rozpoznanie gestu. */
function isPinned(element: HTMLElement): boolean {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (node instanceof HTMLDialogElement) return false;
    const { position, overflowY } = getComputedStyle(node);
    if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight) return false;
    if (position === 'fixed') return true;
  }
  return false;
}

/**
 * Przyciski działają przy wciśnięciu, a nie przy puszczeniu.
 * Dotyk w przewijanej treści czeka 70 ms, żeby przewijanie palcem nie klikało przycisków.
 */
export function PressToActivate() {
  useEffect(() => {
    let pending: { element: HTMLElement; id: number; x: number; y: number; timer: number } | null = null;
    let swallowClick = false;
    let swallowMouseDown = false;

    const cancel = () => {
      if (pending) window.clearTimeout(pending.timer);
      pending = null;
    };
    const fire = (element: HTMLElement) => {
      cancel();
      if (!element.isConnected || element.matches(':disabled, [aria-disabled="true"]')) return;
      swallowClick = true;
      swallowMouseDown = true;
      // Natywna kolejność: mousedown, fokus, klik. Klawiatury matematyczne blokują mousedown, żeby nie stracić pola.
      if (element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))) {
        element.focus({ preventScroll: true });
      }
      element.click();
    };

    const onKeyDown = () => document.documentElement.removeAttribute('data-pointer');
    const onDown = (event: PointerEvent) => {
      document.documentElement.setAttribute('data-pointer', ''); // pierścień fokusu tylko dla klawiatury
      cancel();
      if (!event.isPrimary) return; // drugi palec = gest, nie klik
      swallowClick = false;
      swallowMouseDown = false;
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const element = findTarget(event);
      if (!element) return;
      if (event.pointerType === 'mouse' || isPinned(element)) return fire(element);
      if (inHorizontalScroller(element)) return;
      pending = {
        element,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        timer: window.setTimeout(() => fire(element), TOUCH_HOLD_MS),
      };
    };
    const onMove = (event: PointerEvent) => {
      if (pending?.id === event.pointerId && Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > TOUCH_SLOP_PX) cancel();
    };
    // Szybkie stuknięcie: natywny klik po puszczeniu przychodzi od razu, więc wystarczy zdjąć timer.
    const onUp = () => cancel();
    const onMouseDown = (event: MouseEvent) => {
      if (!swallowMouseDown || !event.isTrusted) return;
      swallowMouseDown = false;
      event.stopImmediatePropagation();
      event.preventDefault(); // nie zabieraj fokusu oknu, które właśnie się otworzyło
    };
    const onClick = (event: MouseEvent) => {
      // detail 0 = klawiatura lub element.click(); te kliknięcia zawsze przechodzą.
      if (!swallowClick || !event.isTrusted || event.detail === 0) return;
      swallowClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    };

    const handlers = [
      ['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', cancel],
      ['mousedown', onMouseDown], ['click', onClick], ['keydown', onKeyDown],
    ] as Array<[string, EventListener]>;
    handlers.forEach(([type, handler]) => window.addEventListener(type, handler, true));
    return () => {
      cancel();
      handlers.forEach(([type, handler]) => window.removeEventListener(type, handler, true));
    };
  }, []);

  return null;
}
