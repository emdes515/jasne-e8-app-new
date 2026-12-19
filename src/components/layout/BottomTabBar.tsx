'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Home, Map, Gamepad2, BookmarkCheck, Timer, Trophy, ScrollText, User } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { NavTabId } from '../../types/domain';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import { triggerHaptic } from '../../lib/haptics';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { getHapticsEnabled } from '../../services/storage/localStateRepo';
import {
  isMobileNavTab,
  resolveMobileActiveTab,
} from './gameNavigation';

export const NAV_TABS: Array<{
  id: NavTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'start', label: 'Start', icon: Home },
  { id: 'learn', label: 'Nauka', icon: Map },
  { id: 'games', label: 'Gry', icon: Gamepad2 },
  { id: 'vault', label: 'Powtórki', icon: BookmarkCheck },
  { id: 'exam', label: 'Egzamin', icon: Timer },
  { id: 'ranking', label: 'Ranking', icon: Trophy },
  { id: 'requirements', label: 'Wymagania E8', icon: ScrollText },
  { id: 'profile', label: 'Profil', icon: User },
];

/**
 * Mobile utrzymuje 5 przestronnych zakładek (`grid-cols-5`): Start, Nauka, Gry,
 * Egzamin, Profil. Powtórki, Ranking i Wymagania E8 pozostają dostępne z poziomu
 * ekranu Start, Profilu oraz paska bocznego na desktopie.
 */
export const MOBILE_NAV_TABS = NAV_TABS.filter((tab) => isMobileNavTab(tab.id));

interface BottomTabBarProps {
  /** Zakładka źródłowa przekazana z AppShell (do obsługi powrotu z gier). */
  gamesSourceTab?: NavTabId | null;
  onSelectTab?: (tabId: NavTabId) => void;
}

export function BottomTabBar({
  gamesSourceTab = null,
  onSelectTab,
}: BottomTabBarProps = {}) {
  const { activeTab, setActiveTab } = useAppState();
  const reducedMotion = useHydrationSafeReducedMotion();
  const highlightedTab = resolveMobileActiveTab(activeTab, gamesSourceTab);

  const handleSelectTab = (tabId: NavTabId) => {
    if (tabId !== activeTab) {
      triggerHaptic('tap', { enabled: getHapticsEnabled(), reducedMotion });
    }
    if (onSelectTab) {
      onSelectTab(tabId);
    } else {
      setActiveTab(tabId);
    }
  };

  return (
    <nav
      aria-label="Główna nawigacja dolna"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] shadow-[0_-8px_24px_-18px_rgb(0_0_0/0.35)] pl-[max(6px,env(safe-area-inset-left,0px))] pr-[max(6px,env(safe-area-inset-right,0px))] min-[390px]:pl-[max(10px,env(safe-area-inset-left,0px))] min-[390px]:pr-[max(10px,env(safe-area-inset-right,0px))] pt-1.5 pb-[max(10px,env(safe-area-inset-bottom,0px))] touch-manipulation"
    >
      <div className="grid grid-cols-5 gap-1 min-[390px]:gap-1.5 max-w-md mx-auto">
        {MOBILE_NAV_TABS.map((tab) => {
          const IconComp = tab.icon;
          const isActive = highlightedTab === tab.id;
          const isCurrentPage = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              aria-current={isCurrentPage ? 'page' : undefined}
              className="group relative min-h-[48px] min-w-[44px] w-full rounded-2xl flex flex-col items-center justify-center py-1 px-0.5 cursor-pointer select-none touch-manipulation active:translate-y-[1px] transition-[translate] duration-150 ease-out motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              {isActive && (
                <motion.span
                  layoutId="bottom-nav-capsule"
                  transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY}
                  className="pointer-events-none absolute inset-0 rounded-xl shadow-[0_2px_0_color-mix(in_srgb,var(--accent-primary)_22%,transparent)] group-active:shadow-none transition-shadow duration-150 ease-out motion-reduce:transition-none bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/20"
                />
              )}

              <motion.div
                key={isActive ? `${tab.id}-active` : `${tab.id}-idle`}
                initial={isActive ? { scale: 1 } : false}
                animate={!reducedMotion && isActive ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                transition={reducedMotion ? { duration: 0 } : { duration: 0.22 }}
                className="relative z-10 flex items-center justify-center"
              >
                <IconComp
                  className={`w-5 h-5 ${
                    isActive
                      ? 'text-[var(--accent-text)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                />
              </motion.div>

              <span
                className={`relative z-10 text-[11px] min-[390px]:text-xs font-extrabold font-display mt-0.5 whitespace-nowrap leading-tight ${
                  isActive
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
