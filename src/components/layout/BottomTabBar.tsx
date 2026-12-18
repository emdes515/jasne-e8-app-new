'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Home, Map, Gamepad2, BookmarkCheck, Timer, Trophy, ScrollText, User } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { NavTabId } from '../../types/domain';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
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
  const highlightedTab = resolveMobileActiveTab(activeTab, gamesSourceTab);

  return (
    <nav
      aria-label="Główna nawigacja dolna"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] px-2 pt-1.5 pb-[max(10px,env(safe-area-inset-bottom))] touch-manipulation"
    >
      <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
        {MOBILE_NAV_TABS.map((tab) => {
          const IconComp = tab.icon;
          const isActive = highlightedTab === tab.id;
          const isCurrentPage = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => (onSelectTab ? onSelectTab(tab.id) : setActiveTab(tab.id))}
              aria-current={isCurrentPage ? 'page' : undefined}
              className="group relative min-h-[48px] min-w-[44px] rounded-2xl flex flex-col items-center justify-center py-1 px-0.5 cursor-pointer select-none touch-manipulation active:translate-y-[2px] transition-[translate] duration-150 ease-out motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              {isActive && (
                <motion.span
                  layoutId="bottom-nav-capsule"
                  transition={SPRING_SNAPPY}
                  className="pointer-events-none absolute inset-0 rounded-xl shadow-[0_3px_0_var(--border-3d-edge)] group-active:shadow-[0_1px_0_var(--border-3d-edge)] transition-shadow duration-150 ease-out motion-reduce:transition-none bg-[var(--accent-primary)]/14 border border-[var(--accent-primary)]/25"
                />
              )}

              <motion.div
                key={isActive ? `${tab.id}-active` : `${tab.id}-idle`}
                initial={isActive ? { scale: 1 } : false}
                animate={isActive ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                transition={{ duration: 0.22 }}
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
