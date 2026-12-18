'use client';

import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Sprout, Compass, Swords, Crown, Flame, Check } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { triggerHaptic } from '../../lib/haptics';
import { SPRING_BOUNCY } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { getHapticsEnabled } from '../../services/storage/localStateRepo';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';

const RANK_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  Sprout,
  Compass,
  Swords,
  Crown,
  Flame,
};

export function RankUpModal() {
  const { state, rankUpModalRank, dismissRankUpModal } = useAppState();
  const reducedMotion = useHydrationSafeReducedMotion();
  const celebratedRankIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!rankUpModalRank) {
      celebratedRankIdRef.current = null;
      return;
    }

    if (celebratedRankIdRef.current === rankUpModalRank.id) {
      return;
    }
    celebratedRankIdRef.current = rankUpModalRank.id;

    triggerHaptic('roundComplete', {
      enabled: getHapticsEnabled(),
      reducedMotion,
    });

    if (!reducedMotion) {
      try {
        confetti({
          particleCount: 70,
          spread: 80,
          origin: { y: 0.55 },
          colors: ['#FFB800', '#10B981', '#38BDF8', '#F97316'],
          disableForReducedMotion: true,
        });
      } catch {
        // Ignore in headless environments
      }
    }
  }, [rankUpModalRank, reducedMotion]);

  useEffect(() => {
    if (!rankUpModalRank) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissRankUpModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [rankUpModalRank, dismissRankUpModal]);

  return (
    <AnimatePresence>
      {rankUpModalRank && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center overflow-y-auto px-3 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] touch-manipulation sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Awans Rangi E8"
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reducedMotion ? { duration: 0 } : undefined}
            onClick={dismissRankUpModal}
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
          />

          <motion.div
            initial={reducedMotion ? false : { scale: 0.78, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { scale: 0.9, opacity: 0 }}
            transition={reducedMotion ? { duration: 0 } : SPRING_BOUNCY}
            className="relative z-10 my-auto w-full max-w-md min-w-0 rounded-3xl border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)] p-5 text-center space-y-5 shadow-[0_7px_0_0_var(--accent-primary-edge),0_20px_48px_-16px_rgba(0,0,0,0.55)] sm:p-8"
          >
            <div className="flex justify-center">
              <LumiMascot
                mood="celebrate"
                loadout={state.loadout}
                size="lg"
              />
            </div>

            {(() => {
              const IconComp =
                RANK_ICON_MAP[rankUpModalRank.iconName] ?? Crown;
              return (
                <div
                  aria-hidden="true"
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_4px_0_0_var(--accent-primary-edge)]"
                >
                  <IconComp className="h-8 w-8" />
                </div>
              );
            })()}

            <div className="min-w-0">
              <span className="inline-flex items-center rounded-xl border border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/14 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider font-display text-[var(--accent-text)]">
                Nowa ranga
              </span>
              <h2 className="mt-2 break-words text-2xl sm:text-3xl font-extrabold font-display text-[var(--text-primary)]">
                {rankUpModalRank.name}
              </h2>
              <p className="mt-1.5 break-words text-sm text-[var(--text-secondary)]">
                Przekroczyłeś próg {rankUpModalRank.minXp} XP! Twoja nowa
                odznaka jest już widoczna w Profilu.
              </p>
            </div>

            <TactileButton
              variant="primary"
              size="lg"
              fullWidth
              onClick={dismissRankUpModal}
              className="touch-manipulation"
            >
              <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Super, gramy dalej!</span>
            </TactileButton>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
