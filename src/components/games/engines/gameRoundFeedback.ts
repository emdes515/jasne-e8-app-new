// src/components/games/engines/gameRoundFeedback.ts
// Czysta koordynacja haptyki ruchów oraz celebracji końca rundy (wibracje + leniwe confetti).

import { triggerHaptic } from '../../../lib/haptics';
import { getHapticsEnabled } from '../../../services/storage/localStateRepo';
import type { GameEngineType } from '../../../types/games';
import type { GameMoveFeedbackKind } from './gameEngineTypes';

export const ROUND_CONFETTI_MIN_SCORE_PERCENT = 70;
const WRONG_HAPTIC_COOLDOWN_MS = 150;

export const TACTILE_CONFETTI_COLORS = [
  '#FFB800',
  '#10B981',
  '#38BDF8',
  '#F97316',
];

export type ConfettiBurstFn = (options?: {
  particleCount?: number;
  spread?: number;
  startVelocity?: number;
  origin?: { y?: number };
  colors?: string[];
  disableForReducedMotion?: boolean;
}) => Promise<undefined> | null | void;

export function isComboMilestone(comboAfter: number): boolean {
  return comboAfter === 3 || comboAfter === 5 || comboAfter === 8;
}

export function isQualifyingRoundForConfetti(scorePercent: number): boolean {
  return scorePercent >= ROUND_CONFETTI_MIN_SCORE_PERCENT;
}

async function defaultLoadConfetti(): Promise<ConfettiBurstFn | null> {
  try {
    const mod = await import('canvas-confetti');
    return typeof mod.default === 'function' ? mod.default : null;
  } catch {
    return null;
  }
}

export interface RoundSummaryCelebrationParams {
  roundKey: number;
  engineType: GameEngineType;
  scorePercent: number;
  reducedMotion: boolean;
  hapticsEnabled?: boolean;
  isStillActive?: () => boolean;
  loadConfetti?: () => Promise<ConfettiBurstFn | null>;
}

/**
 * Pilnuje, aby wibracja `roundComplete` oraz konfetti dla rundy >= 70%
 * uruchomiły się co najwyżej raz na zakończoną rundę (`roundKey`).
 */
export function createRoundCelebrationTracker() {
  let celebratedRoundKey: number | null = null;

  return {
    async celebrate(params: RoundSummaryCelebrationParams): Promise<{
      hapticTriggered: boolean;
      confettiFired: boolean;
    }> {
      if (celebratedRoundKey === params.roundKey) {
        return { hapticTriggered: false, confettiFired: false };
      }
      celebratedRoundKey = params.roundKey;

      const enabled = params.hapticsEnabled ?? getHapticsEnabled();
      // LumiMathSurferEngine wyzwala własny impuls `roundComplete` przy zdarzeniu `finished`.
      const hapticTriggered =
        params.engineType !== 'lumi_math_surfer'
          ? triggerHaptic('roundComplete', {
              enabled,
              reducedMotion: params.reducedMotion,
            })
          : false;

      if (!isQualifyingRoundForConfetti(params.scorePercent) || params.reducedMotion) {
        return { hapticTriggered, confettiFired: false };
      }

      const loadConfetti = params.loadConfetti ?? defaultLoadConfetti;
      const confetti = await loadConfetti();
      if (!confetti) {
        return { hapticTriggered, confettiFired: false };
      }
      if (params.isStillActive && !params.isStillActive()) {
        return { hapticTriggered, confettiFired: false };
      }

      try {
        confetti({
          particleCount: 64,
          spread: 74,
          startVelocity: 36,
          origin: { y: 0.58 },
          colors: TACTILE_CONFETTI_COLORS,
          disableForReducedMotion: true,
        });
        return { hapticTriggered, confettiFired: true };
      } catch {
        return { hapticTriggered, confettiFired: false };
      }
    },
    reset(): void {
      celebratedRoundKey = null;
    },
  };
}

/**
 * Koordynuje pojedynczy impuls dotykowy na ruch (z obsługą pętli batch i cooldownu błędów).
 */
export function createMoveHapticCoordinator() {
  let pendingBatchCombo = false;
  let lastWrongHapticAt = 0;

  return {
    onCorrect(
      comboAfter: number,
      options: {
        skipHaptic?: boolean;
        hapticsEnabled?: boolean;
        reducedMotion: boolean;
        isSurfer?: boolean;
      }
    ): boolean {
      if (options.isSurfer) {
        pendingBatchCombo = false;
        return false;
      }
      if (options.skipHaptic) {
        if (isComboMilestone(comboAfter)) {
          pendingBatchCombo = true;
        }
        return false;
      }
      const kind: GameMoveFeedbackKind =
        pendingBatchCombo || isComboMilestone(comboAfter) ? 'combo' : 'correct';
      pendingBatchCombo = false;
      return triggerHaptic(kind, {
        enabled: options.hapticsEnabled ?? getHapticsEnabled(),
        reducedMotion: options.reducedMotion,
      });
    },

    onWrong(
      nowMs: number,
      options: {
        skipHaptic?: boolean;
        hapticsEnabled?: boolean;
        reducedMotion: boolean;
        isSurfer?: boolean;
      }
    ): boolean {
      pendingBatchCombo = false;
      if (options.isSurfer || options.skipHaptic) {
        return false;
      }
      if (nowMs - lastWrongHapticAt < WRONG_HAPTIC_COOLDOWN_MS) {
        return false;
      }
      lastWrongHapticAt = nowMs;
      return triggerHaptic('wrong', {
        enabled: options.hapticsEnabled ?? getHapticsEnabled(),
        reducedMotion: options.reducedMotion,
      });
    },

    onFeedback(
      kind: GameMoveFeedbackKind,
      options: {
        hapticsEnabled?: boolean;
        reducedMotion: boolean;
      }
    ): boolean {
      return triggerHaptic(kind, {
        enabled: options.hapticsEnabled ?? getHapticsEnabled(),
        reducedMotion: options.reducedMotion,
      });
    },

    reset(): void {
      pendingBatchCombo = false;
      lastWrongHapticAt = 0;
    },
  };
}
