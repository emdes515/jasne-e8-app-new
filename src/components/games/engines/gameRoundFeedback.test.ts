// src/components/games/engines/gameRoundFeedback.test.ts
// Testy jednostkowe koordynacji haptyki ruchów i celebracji końca rundy (Wave 56B).

import assert from 'node:assert/strict';
import test from 'node:test';
import { HAPTIC_PATTERNS } from '../../../lib/haptics';
import {
  createMoveHapticCoordinator,
  createRoundCelebrationTracker,
  isComboMilestone,
  isQualifyingRoundForConfetti,
  ROUND_CONFETTI_MIN_SCORE_PERCENT,
} from './gameRoundFeedback';

function withMockVibrate(
  run: (calls: Array<number | number[]>) => void | Promise<void>
): Promise<void> | void {
  const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const calls: Array<number | number[]> = [];
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: {
      vibrate(pattern: number | number[]) {
        calls.push(pattern);
        return true;
      },
    },
  });

  const restore = () => {
    if (prevNavigator) Object.defineProperty(globalThis, 'navigator', prevNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
  };

  try {
    const res = run(calls);
    if (res && typeof (res as Promise<void>).then === 'function') {
      return (res as Promise<void>).finally(restore);
    }
    restore();
  } catch (err) {
    restore();
    throw err;
  }
}

test('isQualifyingRoundForConfetti i isComboMilestone: progi 70% oraz combo 3/5/8', () => {
  assert.equal(ROUND_CONFETTI_MIN_SCORE_PERCENT, 70);
  assert.equal(isQualifyingRoundForConfetti(69), false);
  assert.equal(isQualifyingRoundForConfetti(70), true);
  assert.equal(isQualifyingRoundForConfetti(100), true);

  assert.equal(isComboMilestone(2), false);
  assert.equal(isComboMilestone(3), true);
  assert.equal(isComboMilestone(4), false);
  assert.equal(isComboMilestone(5), true);
  assert.equal(isComboMilestone(8), true);
});

test('createRoundCelebrationTracker: wyzwala roundComplete i confetti co najwyżej raz na rundę >= 70%', async () => {
  await withMockVibrate(async (vibrateCalls) => {
    const tracker = createRoundCelebrationTracker();
    const confettiCalls: unknown[] = [];
    const loadConfetti = async () => (opts?: unknown) => {
      confettiCalls.push(opts);
    };

    const first = await tracker.celebrate({
      roundKey: 1,
      engineType: 'memory_match',
      scorePercent: 85,
      reducedMotion: false,
      hapticsEnabled: true,
      loadConfetti,
    });
    assert.deepEqual(first, { hapticTriggered: true, confettiFired: true });
    assert.equal(vibrateCalls.length, 1);
    assert.deepEqual(vibrateCalls[0], HAPTIC_PATTERNS.roundComplete);
    assert.equal(confettiCalls.length, 1);

    // Ponowne wywołanie dla tego samego roundKey jest ignorowane
    const duplicate = await tracker.celebrate({
      roundKey: 1,
      engineType: 'memory_match',
      scorePercent: 85,
      reducedMotion: false,
      hapticsEnabled: true,
      loadConfetti,
    });
    assert.deepEqual(duplicate, { hapticTriggered: false, confettiFired: false });
    assert.equal(vibrateCalls.length, 1);
    assert.equal(confettiCalls.length, 1);

    // Runda poniżej 70% wyzwala wibrację, ale bez confetti
    const lowScore = await tracker.celebrate({
      roundKey: 2,
      engineType: 'speed_swipe',
      scorePercent: 60,
      reducedMotion: false,
      hapticsEnabled: true,
      loadConfetti,
    });
    assert.deepEqual(lowScore, { hapticTriggered: true, confettiFired: false });
    assert.equal(vibrateCalls.length, 2);
    assert.equal(confettiCalls.length, 1);

    // Surfer nie dubluje roundComplete (robi to sam), ale kwalifikuje się do confetti
    const surfer = await tracker.celebrate({
      roundKey: 3,
      engineType: 'lumi_math_surfer',
      scorePercent: 75,
      reducedMotion: false,
      hapticsEnabled: true,
      loadConfetti,
    });
    assert.deepEqual(surfer, { hapticTriggered: false, confettiFired: true });
    assert.equal(vibrateCalls.length, 2);
    assert.equal(confettiCalls.length, 2);
  });
});

test('createRoundCelebrationTracker: pomija wibrację i confetti przy reducedMotion lub wyłączonej haptyce oraz przy anulowaniu', async () => {
  await withMockVibrate(async (vibrateCalls) => {
    const tracker = createRoundCelebrationTracker();
    let loaderInvoked = false;

    const reduced = await tracker.celebrate({
      roundKey: 1,
      engineType: 'pair_connect',
      scorePercent: 100,
      reducedMotion: true,
      hapticsEnabled: true,
      loadConfetti: async () => {
        loaderInvoked = true;
        return () => {};
      },
    });
    assert.deepEqual(reduced, { hapticTriggered: false, confettiFired: false });
    assert.equal(vibrateCalls.length, 0);
    assert.equal(loaderInvoked, false);

    // Wyłączona haptyka blokuje roundComplete, ale confetti przy !reducedMotion nadal działa
    const confettiCalls: unknown[] = [];
    const noHaptics = await tracker.celebrate({
      roundKey: 2,
      engineType: 'error_hunt',
      scorePercent: 90,
      reducedMotion: false,
      hapticsEnabled: false,
      loadConfetti: async () => (opts?: unknown) => {
        confettiCalls.push(opts);
      },
    });
    assert.deepEqual(noHaptics, { hapticTriggered: false, confettiFired: true });
    assert.equal(vibrateCalls.length, 0);
    assert.equal(confettiCalls.length, 1);

    // Jeśli runda została zrestartowana w trakcie ładowania chunka confetti, nie strzelamy
    let active = true;
    const aborted = await tracker.celebrate({
      roundKey: 3,
      engineType: 'step_builder',
      scorePercent: 100,
      reducedMotion: false,
      hapticsEnabled: true,
      isStillActive: () => active,
      loadConfetti: async () => {
        active = false;
        return (opts?: unknown) => {
          confettiCalls.push(opts);
        };
      },
    });
    assert.deepEqual(aborted, { hapticTriggered: true, confettiFired: false });
    assert.equal(confettiCalls.length, 1);
  });
});

test('createMoveHapticCoordinator: jeden impuls na ruch, obsługa combo w batchu i cooldown błędów', () => {
  withMockVibrate((vibrateCalls) => {
    const coord = createMoveHapticCoordinator();

    // Zwykły ruch i próg combo=3
    assert.equal(coord.onCorrect(1, { hapticsEnabled: true, reducedMotion: false }), true);
    assert.equal(coord.onCorrect(2, { hapticsEnabled: true, reducedMotion: false }), true);
    assert.equal(coord.onCorrect(3, { hapticsEnabled: true, reducedMotion: false }), true);
    assert.deepEqual(vibrateCalls, [
      HAPTIC_PATTERNS.correct,
      HAPTIC_PATTERNS.correct,
      HAPTIC_PATTERNS.combo,
    ]);

    // Pętla batch: combo=5 osiągnięte w środku pętli powinno odpalić 'combo' na końcu pętli dokładnie raz
    assert.equal(
      coord.onCorrect(4, { skipHaptic: true, hapticsEnabled: true, reducedMotion: false }),
      false
    );
    assert.equal(
      coord.onCorrect(5, { skipHaptic: true, hapticsEnabled: true, reducedMotion: false }),
      false
    );
    assert.equal(
      coord.onCorrect(6, { hapticsEnabled: true, reducedMotion: false }),
      true
    );
    assert.equal(vibrateCalls.length, 4);
    assert.deepEqual(vibrateCalls[3], HAPTIC_PATTERNS.combo);

    // Cooldown błędów (150 ms) blokuje wielokrotne wywołania w jednym sprawdzeniu
    assert.equal(coord.onWrong(1000, { hapticsEnabled: true, reducedMotion: false }), true);
    assert.equal(coord.onWrong(1020, { hapticsEnabled: true, reducedMotion: false }), false);
    assert.equal(coord.onWrong(1200, { hapticsEnabled: true, reducedMotion: false }), true);
    assert.equal(vibrateCalls.length, 6);
    assert.deepEqual(vibrateCalls[4], HAPTIC_PATTERNS.wrong);
    assert.deepEqual(vibrateCalls[5], HAPTIC_PATTERNS.wrong);

    // Surfer oraz reducedMotion/disabled są bezpiecznie pomijane
    assert.equal(
      coord.onCorrect(7, { hapticsEnabled: true, reducedMotion: false, isSurfer: true }),
      false
    );
    assert.equal(coord.onCorrect(7, { hapticsEnabled: true, reducedMotion: true }), false);
    assert.equal(coord.onWrong(2000, { hapticsEnabled: false, reducedMotion: false }), false);
    assert.equal(vibrateCalls.length, 6);
  });
});
