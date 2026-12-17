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
