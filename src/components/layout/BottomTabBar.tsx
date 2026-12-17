'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Home, Map, Gamepad2, BookmarkCheck, Timer, Trophy, ScrollText, User } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { NavTabId } from '../../types/domain';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import {
  formatPolishTasksToReview,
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
 * Mobile utrzymuje 6 przycisków (`grid-cols-6`): Start, Nauka, Powtórki, Egzamin,
 * Ranking, Profil. Przy 320 px kolumna ma ~48 px (cel ≥ 44 px), a etykiety mają
 * 10 px. Gry otwierają się kontekstowo ze Startu, Nauki i Powtórek.
 */
export const MOBILE_NAV_TABS = NAV_TABS.filter((tab) => isMobileNavTab(tab.id));

interface BottomTabBarProps {
  /** Zakładka źródłowa, z której otwarto widok `games` (do podświetlenia na mobile). */
  gamesSourceTab?: NavTabId | null;
  onSelectTab?: (tabId: NavTabId) => void;
}

export function BottomTabBar({
  gamesSourceTab = null,
  onSelectTab,
}: BottomTabBarProps = {}) {
  const { state, activeTab, setActiveTab } = useAppState();
  const mistakeCount = state.mistakeBank.length;
  const highlightedTab = resolveMobileActiveTab(activeTab, gamesSourceTab);

  return (
    <nav
      aria-label="Główna nawigacja dolna"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] px-1 pt-1.5 pb-[max(10px,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-6 gap-0.5 max-w-md mx-auto">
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
              aria-label={
                tab.id === 'vault' && mistakeCount > 0
                  ? `${tab.label}, ${formatPolishTasksToReview(mistakeCount)}`
                  : undefined
              }
              className="relative min-h-[48px] min-w-[44px] rounded-2xl flex flex-col items-center justify-center py-1 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              {isActive && (
                <motion.span
                  layoutId="bottom-nav-capsule"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl bg-[var(--accent-primary)]/12"
                />
              )}

              <motion.div
                key={isActive ? `${tab.id}-active` : `${tab.id}-idle`}
                initial={isActive ? { scale: 1 } : false}
                animate={isActive ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                transition={{ duration: 0.24 }}
                className="relative z-10 flex items-center justify-center"
              >
                <IconComp
                  className={`w-5 h-5 ${
                    isActive
                      ? 'text-[var(--accent-text)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                />
                {tab.id === 'vault' && mistakeCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--danger)] text-[var(--on-danger)] text-[10px] font-extrabold flex items-center justify-center tabular-nums"
                  >
                    {mistakeCount}
                  </span>
                )}
              </motion.div>

              <span
                className={`relative z-10 text-[10px] min-[390px]:text-[11px] font-extrabold font-display mt-0.5 whitespace-nowrap ${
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
