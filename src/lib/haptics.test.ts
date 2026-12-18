// src/lib/haptics.test.ts

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HAPTICS_ENABLED_STORAGE_KEY,
  getHapticsEnabled,
  setHapticsEnabled,
} from '../services/storage/localStateRepo';
import {
  HAPTIC_PATTERNS,
  isHapticsSupported,
  triggerHaptic,
  type HapticKind,
} from './haptics';

function withGlobals(
  overrides: {
    window?: unknown;
    navigator?: unknown;
  },
  run: () => void
): void {
  const prevWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  const applyOverride = (key: 'window' | 'navigator', value: unknown) => {
    if (value === undefined) {
      Reflect.deleteProperty(globalThis, key);
    } else {
      Object.defineProperty(globalThis, key, {
        configurable: true,
        writable: true,
        value,
      });
    }
  };

  if ('window' in overrides) applyOverride('window', overrides.window);
  if ('navigator' in overrides) applyOverride('navigator', overrides.navigator);

  try {
    run();
  } finally {
    if (prevWindow) Object.defineProperty(globalThis, 'window', prevWindow);
    else Reflect.deleteProperty(globalThis, 'window');

    if (prevNavigator) Object.defineProperty(globalThis, 'navigator', prevNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
  }
}

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string): string | null {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, value);
    },
    removeItem(key: string): void {
      map.delete(key);
    },
  };
}

test('triggerHaptic wyzwala dokładne wzorce dla każdego typu impulsu', () => {
  const calls: Array<{ pattern: number | number[]; boundThis: unknown }> = [];
  const fakeNavigator = {
    vibrate(pattern: number | number[]) {
      calls.push({ pattern, boundThis: this });
      return true;
    },
  };
  const fakeWindow = {
    localStorage: createMemoryStorage(),
    matchMedia: () => ({ matches: false }),
  };

  withGlobals({ window: fakeWindow, navigator: fakeNavigator }, () => {
    const kinds: HapticKind[] = [
      'tap',
      'correct',
      'wrong',
      'combo',
      'roundComplete',
    ];
    for (const kind of kinds) {
      assert.equal(triggerHaptic(kind), true);
    }
  });

  assert.deepEqual(
    calls.map((c) => c.pattern),
    [
      HAPTIC_PATTERNS.tap,
      HAPTIC_PATTERNS.correct,
      HAPTIC_PATTERNS.wrong,
      HAPTIC_PATTERNS.combo,
      HAPTIC_PATTERNS.roundComplete,
    ]
  );
  for (const c of calls) {
    assert.equal(c.boundThis, fakeNavigator);
  }
  assert.equal(HAPTIC_PATTERNS.tap, 10);
  assert.equal(HAPTIC_PATTERNS.correct, 14);
  assert.deepEqual(HAPTIC_PATTERNS.wrong, [22, 28, 22]);
  assert.deepEqual(HAPTIC_PATTERNS.combo, [12, 20, 18]);
  assert.deepEqual(HAPTIC_PATTERNS.roundComplete, [18, 24, 32]);
});

test('graceful no-op w SSR, na Safari (brak navigator.vibrate) oraz przy wyjątkach', () => {
  withGlobals({ window: undefined, navigator: undefined }, () => {
    assert.equal(isHapticsSupported(), false);
    assert.equal(triggerHaptic('tap'), false);
    assert.equal(getHapticsEnabled(), true);
    setHapticsEnabled(false);
  });

  const safariNavigator = {};
  const fakeWindow = {
    localStorage: createMemoryStorage(),
    matchMedia: () => ({ matches: false }),
  };
  withGlobals({ window: fakeWindow, navigator: safariNavigator }, () => {
    assert.equal(isHapticsSupported(), false);
    assert.equal(triggerHaptic('correct'), false);
  });

  const throwingNavigator = {
    vibrate() {
      throw new Error('NotAllowedError');
    },
  };
  withGlobals({ window: fakeWindow, navigator: throwingNavigator }, () => {
    assert.equal(isHapticsSupported(), true);
    assert.equal(triggerHaptic('wrong'), false);
  });
});

test('respektuje preferencję hapticsEnabled w localStorage (domyślnie true, niezależną od dźwięku) i obsługuje tryb prywatny', () => {
  const storage = createMemoryStorage();
  const calls: Array<number | number[]> = [];
  const fakeWindow = {
    localStorage: storage,
    matchMedia: () => ({ matches: false }),
  };
  const fakeNavigator = {
    vibrate(pattern: number | number[]) {
      calls.push(pattern);
      return true;
    },
  };

  withGlobals({ window: fakeWindow, navigator: fakeNavigator }, () => {
    assert.equal(getHapticsEnabled(), true);
    assert.equal(triggerHaptic('tap'), true);
    assert.equal(calls.length, 1);

    setHapticsEnabled(false);
    assert.equal(storage.getItem(HAPTICS_ENABLED_STORAGE_KEY), 'false');
    assert.equal(getHapticsEnabled(), false);
    assert.equal(triggerHaptic('correct'), false);
    assert.equal(calls.length, 1);

    // Jawne nadpisanie options.enabled pozwala wymusić wibrację mimo zapisanej preferencji
    assert.equal(triggerHaptic('combo', { enabled: true }), true);
    assert.equal(calls.length, 2);

    setHapticsEnabled(true);
    assert.equal(getHapticsEnabled(), true);
    assert.equal(triggerHaptic('tap', { enabled: false }), false);
    assert.equal(calls.length, 2);
  });

  // Tryb prywatny / rzucający localStorage nie psuje działania i zwraca domyślne true
  const privateWindow = {
    localStorage: {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    },
    matchMedia: () => ({ matches: false }),
  };
  withGlobals({ window: privateWindow, navigator: fakeNavigator }, () => {
    assert.equal(getHapticsEnabled(), true);
    setHapticsEnabled(false);
    assert.equal(triggerHaptic('tap'), true);
  });
});

test('respektuje prefers-reduced-motion zarówno z opcji, jak i z window.matchMedia', () => {
  const calls: Array<number | number[]> = [];
  const fakeNavigator = {
    vibrate(pattern: number | number[]) {
      calls.push(pattern);
      return true;
    },
  };
  const reducedWindow = {
    localStorage: createMemoryStorage(),
    matchMedia: () => ({ matches: true }),
  };

  withGlobals({ window: reducedWindow, navigator: fakeNavigator }, () => {
    assert.equal(triggerHaptic('roundComplete'), false);
    assert.equal(calls.length, 0);

    // Jawne reducedMotion: false nadpisuje matchMedia w testach/kontrolowanych ścieżkach
    assert.equal(triggerHaptic('roundComplete', { reducedMotion: false }), true);
    assert.equal(calls.length, 1);
  });

  const normalWindow = {
    localStorage: createMemoryStorage(),
    matchMedia: () => ({ matches: false }),
  };
  withGlobals({ window: normalWindow, navigator: fakeNavigator }, () => {
    assert.equal(triggerHaptic('tap', { reducedMotion: true }), false);
    assert.equal(calls.length, 1);
  });
});
