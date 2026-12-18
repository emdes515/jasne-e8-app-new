import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SurferCanvasRenderer,
  THEME_PALETTES,
  createSurferFxState,
  plainAnswer,
  triggerSurferBurst,
  updateSurferFx,
  type SurferPalette,
} from './surferRenderer';

test('THEME_PALETTES zawiera kompletne i spójne tokeny dla motywów dark i light', () => {
  const darkKeys = Object.keys(THEME_PALETTES.dark).sort();
  const lightKeys = Object.keys(THEME_PALETTES.light).sort();
  assert.deepEqual(darkKeys, lightKeys);
  assert.ok(darkKeys.length >= 40, 'paleta powinna definiować pełny zestaw tokenów renderera');

  const numericKeys = new Set<keyof SurferPalette>(['vignetteBaseAlpha', 'vignetteFogAlpha']);

  for (const mode of ['dark', 'light'] as const) {
    const palette = THEME_PALETTES[mode];
    for (const key of darkKeys as Array<keyof SurferPalette>) {
      const value = palette[key];
      if (numericKeys.has(key)) {
        assert.equal(typeof value, 'number', `${mode}.${key} powinno być liczbą`);
        assert.ok(Number.isFinite(value) && (value as number) > 0 && (value as number) <= 1);
      } else {
        assert.equal(typeof value, 'string', `${mode}.${key} powinno być tekstem`);
        assert.ok((value as string).trim().length > 0, `${mode}.${key} nie może być puste`);
      }
    }
  }

  assert.notEqual(THEME_PALETTES.dark.gateFill, THEME_PALETTES.light.gateFill);
  assert.notEqual(THEME_PALETTES.dark.gatePillBg, THEME_PALETTES.light.gatePillBg);
  assert.notEqual(THEME_PALETTES.dark.gateText, THEME_PALETTES.light.gateText);
  assert.ok(THEME_PALETTES.light.vignetteBaseAlpha < THEME_PALETTES.dark.vignetteBaseAlpha);
  assert.ok(THEME_PALETTES.light.vignetteFogAlpha < THEME_PALETTES.dark.vignetteFogAlpha);
});

test('plainAnswer konwertuje wyrażenia LaTeX na czytelny tekst dla Canvas 2D', () => {
  assert.equal(plainAnswer('$\\frac{3}{4}$'), '3/4');
  assert.equal(plainAnswer('$\\dfrac{12}{5}\\text{ cm}$'), '12/5 cm');
  assert.equal(plainAnswer('$\\sqrt{2}$'), '√2');
  assert.equal(plainAnswer('$\\sqrt{x+1}$'), '√(x+1)');
  assert.equal(plainAnswer('$90^{\\circ}$'), '90°');
  assert.equal(plainAnswer('$2 \\cdot 3 \\times 4$'), '2 · 3 × 4');
  assert.equal(plainAnswer('$25\\%$'), '25%');
  assert.equal(plainAnswer('$2\\pi \\approx 6{,}28$'), '2π ≈ 6,28');
  assert.equal(plainAnswer('$x^{2} + 10^{-1}$'), 'x² + 10⁻¹');
  assert.equal(plainAnswer('$a \\leq b \\geq c \\pm 1 \\div 2$'), 'a ≤ b ≥ c ± 1 : 2');
});

test('createSurferFxState, triggerSurferBurst i updateSurferFx zarządzają stałą pulą 24 cząsteczek', () => {
  const fx = createSurferFxState();
  assert.equal(fx.flashKind, 'none');
  assert.equal(fx.flashTimer, 0);
  assert.equal(fx.particles.length, 24);
  assert.equal(fx.particles.filter((p) => p.active).length, 0);

  // Przy reducedMotion błysk działa, ale cząsteczki nie są aktywowane.
  triggerSurferBurst(fx, 'miss', 100, 200, '#F43F5E', true);
  assert.equal(fx.flashKind, 'miss');
  assert.equal(fx.flashTimer, 0.34);
  assert.equal(fx.particles.filter((p) => p.active).length, 0);

  // Trafienie bez reducedMotion aktywuje dokładnie 12 cząsteczek w ramach stałej puli.
  triggerSurferBurst(fx, 'hit', 150, 300, '#10B981', false);
  assert.equal(fx.flashKind, 'hit');
  assert.equal(fx.flashTimer, 0.24);
  assert.equal(fx.particles.filter((p) => p.active).length, 12);
  assert.equal(fx.particles.length, 24);

  // Krótki krok przesuwa cząsteczki i skraca czas błysku, a długi wygasza pulę.
  updateSurferFx(fx, 0.1);
  assert.ok(fx.flashTimer > 0);
  assert.equal(fx.particles.filter((p) => p.active).length, 12);

  updateSurferFx(fx, 1.0);
  assert.equal(fx.flashTimer, 0);
  assert.equal(fx.flashKind, 'none');
  assert.equal(fx.particles.filter((p) => p.active).length, 0);
});

test('getPlayerScreenPosition rozmieszcza tory symetrycznie na szerokościach mobile i desktop', () => {
  const renderer = new SurferCanvasRenderer();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ] as const) {
    const left = { ...renderer.getPlayerScreenPosition(0, width, height) };
    const center = { ...renderer.getPlayerScreenPosition(1, width, height) };
    const right = { ...renderer.getPlayerScreenPosition(2, width, height) };

    assert.ok(left.x > 0 && right.x < width);
    assert.ok(left.x < center.x && center.x < right.x);
    assert.ok(Math.abs(center.x - width / 2) < 1e-6);
    assert.ok(Math.abs(left.x + right.x - width) < 1e-6);
    assert.equal(left.y, center.y);
    assert.equal(center.y, right.y);
    assert.ok(center.y > height * 0.46 && center.y < height * 0.96);
  }
});
