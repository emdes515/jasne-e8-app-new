import test from 'node:test';
import assert from 'node:assert/strict';

import { easeInOutCubic, easeOutBack, easeRunPhase } from './surferMotion';

test('krzywe ruchu zaczynają i kończą we właściwych punktach, a bieg nigdy się nie cofa', () => {
  for (const ease of [easeInOutCubic, easeOutBack, easeRunPhase]) {
    assert.ok(Math.abs(ease(0)) < 1e-9);
    assert.ok(Math.abs(ease(1) - 1) < 1e-9);
  }
  assert.ok(easeOutBack(0) >= 0, "promień znaku nie może być ujemny");
  for (let i = 1; i <= 100; i += 1) {
    assert.ok(easeRunPhase(i / 100) > easeRunPhase((i - 1) / 100));
  }
});

function assertBoundedMonotonicTransition(
  from: number,
  to: number,
  min: number,
  max: number,
  ease: (t: number) => number,
): void {
  let previous = from;
  for (let step = 0; step <= 24; step += 1) {
    const value = from + (to - from) * ease(step / 24);
    assert.ok(value >= min - 1e-9 && value <= max + 1e-9);
    assert.ok(value >= Math.min(from, to) - 1e-9);
    assert.ok(value <= Math.max(from, to) + 1e-9);
    if (to >= from) {
      assert.ok(value >= previous - 1e-9);
    } else {
      assert.ok(value <= previous + 1e-9);
    }
    previous = value;
  }
}

test('szybkie zmiany toru pozostają ograniczone i monotoniczne na proporcjach mobile', () => {
  for (const aspectRatio of [320 / 568, 390 / 844]) {
    const laneSpacing = 120 * aspectRatio;
    let currentLane = 1;
    for (const targetLane of [0, 2, 1, 0, 2]) {
      assertBoundedMonotonicTransition(
        currentLane * laneSpacing,
        targetLane * laneSpacing,
        0,
        2 * laneSpacing,
        easeInOutCubic,
      );
      currentLane = targetLane;
    }
  }
});

test('szybkie skoki pozostają ograniczone i monotoniczne w fazach wznoszenia i opadania', () => {
  for (const aspectRatio of [320 / 568, 390 / 844]) {
    const jumpHeight = 100 * aspectRatio;
    for (let jump = 0; jump < 3; jump += 1) {
      assertBoundedMonotonicTransition(0, jumpHeight, 0, jumpHeight, easeInOutCubic);
      assertBoundedMonotonicTransition(jumpHeight, 0, 0, jumpHeight, easeInOutCubic);
    }
  }
});
