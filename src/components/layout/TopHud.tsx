'use client';

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Flame,
  Shield,
  Coins,
  BookOpen,
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { SubjectSwitcher } from './SubjectSwitcher';
import { CountUpNumber } from '../ui/CountUpNumber';
import { TactileButton } from '../ui/TactileButton';
import { TactileHeartIcon } from '../ui/TactileHeartIcon';
import { JasneBulbMark } from '../brand/JasneLogo';
import { triggerHaptic } from '../../lib/haptics';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { getHapticsEnabled } from '../../services/storage/localStateRepo';
import {
  MAX_HEARTS,
  MAX_STREAK_SHIELDS,
  STREAK_SHIELD_PRICE,
} from '../../lib/gamification';

const HUD_PILL =
  'relative min-h-[44px] min-w-[44px] px-1 min-[430px]:px-2.5 rounded-xl bg-[var(--bg-elevated)] border flex items-center justify-center gap-1 min-[430px]:gap-1.5 text-xs sm:text-sm font-extrabold font-display tabular-nums cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] shadow-[0_2px_0_var(--border-3d-edge),0_4px_10px_-6px_rgb(0_0_0/0.25)] active:translate-y-[1px] active:shadow-[0_1px_0_var(--border-3d-edge)] transition-[border-color,box-shadow,translate] duration-150 ease-out motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]';

const STREAK_BONUS_EVERY_DAYS = 7;
const CARET_SIZE_PX = 12;
const CARET_EDGE_GUARD_PX = 18;

type HudPanelId = 'streak' | 'hearts' | 'coins';

function formatCompactCoins(coins: number): string {
  if (coins >= 1000) {
    const k = (coins / 1000).toFixed(1).replace('.', ',');
    return `${k}k`;
  }
  return String(coins);
}

function formatCountdown(seconds: number | null): string {
  if (seconds === null) return 'Pełne';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function pluralizePl(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const lastTwo = n % 100;
  const last = n % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}

function daysLabel(n: number): string {
  return n === 1 ? 'dzień' : 'dni';
}

export function TopHud() {
  const {
    state,
    activeTab,
    setActiveTab,
    setRescueModalOpen,
    setFormulasOpen,
    secondsToNextHeart,
    shieldBurstTick,
    heartEventTick,
    hasPro,
    playSound,
    hasStudentAccount,
    cloudSyncStatus,
    lastCloudSyncAt,
  } = useAppState();

  const reducedMotion = useHydrationSafeReducedMotion();
  const [openPanel, setOpenPanel] = useState<HudPanelId | null>(null);
  const [caretRight, setCaretRight] = useState<number>(CARET_EDGE_GUARD_PX);
  const [dismissedLossTick, setDismissedLossTick] = useState(0);

  const clusterRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Record<HudPanelId, HTMLButtonElement | null>>({
    streak: null,
    hearts: null,
    coins: null,
  });

  const baseId = useId();
  const panelId = `${baseId}-hud-panel`;
  const panelTitleId = `${baseId}-hud-panel-title`;

  const closePanel = useCallback(
    (returnFocus: boolean) => {
      if (openPanel && returnFocus) {
        const trigger = triggerRefs.current[openPanel];
        window.requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
      }
      setOpenPanel(null);
    },
    [openPanel]
  );

  const togglePanel = (id: HudPanelId) => {
    playSound('tap');
    triggerHaptic('tap', { enabled: getHapticsEnabled(), reducedMotion });
    setOpenPanel((current) => (current === id ? null : id));
  };

  const runPanelAction = (action: () => void) => {
    playSound('tap');
    triggerHaptic('tap', { enabled: getHapticsEnabled(), reducedMotion });
    setOpenPanel(null);
    action();
  };

  // Strzałka dymka celuje w środek aktywnej pigułki (dymek jest wyrównany do prawej krawędzi klastra).
  const measureCaret = useCallback(() => {
    if (!openPanel) return;
    const cluster = clusterRef.current;
    const trigger = triggerRefs.current[openPanel];
    const panel = panelRef.current;
    if (!cluster || !trigger) return;
    const clusterRect = cluster.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const panelWidth = panel?.getBoundingClientRect().width ?? 288;
    const centerX = triggerRect.left + triggerRect.width / 2;
    const raw = clusterRect.right - centerX - CARET_SIZE_PX / 2;
    const max = Math.max(CARET_EDGE_GUARD_PX, panelWidth - CARET_EDGE_GUARD_PX - CARET_SIZE_PX);
    setCaretRight(Math.min(Math.max(raw, CARET_EDGE_GUARD_PX), max));
  }, [openPanel]);

  useLayoutEffect(() => {
    measureCaret();
  }, [measureCaret]);

  useEffect(() => {
    if (!openPanel) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && clusterRef.current?.contains(target)) return;
      closePanel(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePanel(true);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', measureCaret);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', measureCaret);
    };
  }, [closePanel, measureCaret, openPanel]);

  // Fokus na dymek po otwarciu (czytniki ekranu ogłaszają tytuł), bez przewijania strony.
  useEffect(() => {
    if (!openPanel) return;
    const rafId = window.requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [openPanel]);

  // Zmiana karty z innego miejsca zamyka dymek (wzorzec "poprzednia wartość" zamiast efektu).
  const [panelTab, setPanelTab] = useState(activeTab);
  if (panelTab !== activeTab) {
    setPanelTab(activeTab);
    if (openPanel) setOpenPanel(null);
  }

  const completedToday =
    state.lastCompletedPlayerDay !== null &&
    state.lastCompletedPlayerDay === state.currentPlayerDay;
  const daysToBonus =
    STREAK_BONUS_EVERY_DAYS - (state.streakDays % STREAK_BONUS_EVERY_DAYS);
  // Pass E8 Pro ma nielimitowane serca: stan serc nie spada i nie ma odliczania.
  const heartsFull = hasPro || state.hearts >= MAX_HEARTS;
  const heartsEmpty = !hasPro && state.hearts === 0;
  const coinsToShield = Math.max(0, STREAK_SHIELD_PRICE - state.coins);
  const shieldsFull = state.streakShields >= MAX_STREAK_SHIELDS;

  const pillA11y = (id: HudPanelId) => ({
    'aria-expanded': openPanel === id,
    'aria-haspopup': 'dialog' as const,
    'aria-controls': openPanel === id ? panelId : undefined,
  });

  const renderPanelBody = () => {
    if (openPanel === 'streak') {
      return (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                id={panelTitleId}
                className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]"
              >
                <Flame className="w-4 h-4 shrink-0 text-[var(--combo-fire)]" aria-hidden="true" />
                Seria nauki
              </p>
              <p className="mt-0.5 text-2xl font-extrabold font-display tabular-nums leading-tight">
                {state.streakDays} {daysLabel(state.streakDays)}
              </p>
            </div>
            <div
              className="flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-2 py-1.5"
              aria-label={`Tarcze Serii: ${state.streakShields} z ${MAX_STREAK_SHIELDS}`}
              role="img"
            >
              {Array.from({ length: MAX_STREAK_SHIELDS }, (_, i) => (
                <Shield
                  key={i}
                  aria-hidden="true"
                  className={`w-4 h-4 ${
                    i < state.streakShields
                      ? 'text-[var(--info)] fill-[var(--info)]/25'
                      : 'text-[var(--text-secondary)]/40'
                  }`}
                />
              ))}
              <span className="ml-0.5 text-xs font-extrabold tabular-nums text-[var(--info)]">
                {state.streakShields}/{MAX_STREAK_SHIELDS}
              </span>
            </div>
          </div>

          <ul className="mt-3 space-y-2 text-xs font-medium text-[var(--text-secondary)]">
            <li className="flex items-start gap-2">
              {completedToday ? (
                <CheckCircle2 className="mt-px w-4 h-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
              ) : (
                <Clock className="mt-px w-4 h-4 shrink-0 text-[var(--combo-fire)]" aria-hidden="true" />
              )}
              <span>
                {completedToday
                  ? 'Dzisiejszy dzień zaliczony. Wróć jutro, aby wydłużyć serię.'
                  : 'Ukończ lekcję albo miniarkusz przed północą, aby zaliczyć dzień.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Coins className="mt-px w-4 h-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
              <span>
                Bonus +50 monet za {daysToBonus} {daysLabel(daysToBonus)} nauki z rzędu.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Shield className="mt-px w-4 h-4 shrink-0 text-[var(--info)]" aria-hidden="true" />
              <span>Każda Tarcza Serii ratuje 1 pominięty dzień.</span>
            </li>
          </ul>

          <TactileButton
            variant="primary"
            size="sm"
            fullWidth
            className="mt-4 touch-manipulation"
            onClick={() => runPanelAction(() => setActiveTab('start'))}
          >
            Przejdź do Startu
          </TactileButton>
        </>
      );
    }

    if (openPanel === 'hearts') {
      return (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p id={panelTitleId} className="text-xs font-bold text-[var(--text-secondary)]">
                Serca
              </p>
              <p
                className={`mt-0.5 text-2xl font-extrabold font-display tabular-nums leading-tight ${
                  heartsEmpty ? 'text-[var(--danger)]' : ''
                }`}
              >
                {hasPro ? 'Bez limitu' : `${state.hearts}/${MAX_HEARTS}`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-0.5 pt-1" aria-hidden="true">
              {Array.from({ length: MAX_HEARTS }, (_, i) => (
                <TactileHeartIcon
                  key={i}
                  size={16}
                  variant={hasPro || i < state.hearts ? 'full' : 'empty'}
                />
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2 text-xs font-medium text-[var(--text-secondary)]">
            {heartsFull ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                <span>
                  {hasPro
                    ? 'Pass E8 Pro: serca się nie zużywają. Ćwicz bez limitu.'
                    : 'Masz komplet serc. Możesz śmiało ćwiczyć.'}
                </span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 shrink-0 text-[var(--danger)]" aria-hidden="true" />
                <span>
                  Kolejne serce za{' '}
                  <strong className="font-extrabold tabular-nums text-[var(--text-primary)]">
                    {formatCountdown(secondsToNextHeart)}
                  </strong>
                  . Odnawiamy 1 serce co 30 minut.
                </span>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {!heartsFull && (
              <TactileButton
                variant="secondary"
                size="sm"
                fullWidth
                className="touch-manipulation"
                onClick={() => runPanelAction(() => setRescueModalOpen(true))}
              >
                Misja ratunkowa
              </TactileButton>
            )}
            <TactileButton
              variant="primary"
              size="sm"
              fullWidth
              className="touch-manipulation"
              onClick={() => runPanelAction(() => setActiveTab('profile', 'shop'))}
            >
              Otwórz Sklep
            </TactileButton>
          </div>
        </>
      );
    }

    if (openPanel === 'coins') {
      return (
        <>
          <p
            id={panelTitleId}
            className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]"
          >
            <Coins className="w-4 h-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            Twoje monety
          </p>
          <p className="mt-0.5 text-2xl font-extrabold font-display tabular-nums leading-tight">
            {state.coins.toLocaleString('pl-PL')}{' '}
            <span className="text-sm font-bold text-[var(--text-secondary)]">
              {pluralizePl(state.coins, 'moneta', 'monety', 'monet')}
            </span>
          </p>

          <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-[var(--text-primary)]">
                <Shield className="w-4 h-4 shrink-0 text-[var(--info)]" aria-hidden="true" />
                Tarcza Serii
              </span>
              <span className="tabular-nums text-[var(--text-secondary)]">
                {STREAK_SHIELD_PRICE} monet
              </span>
            </div>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              aria-hidden="true"
            >
              <div
                className="h-full w-full rounded-full bg-[var(--accent-primary)] transition-transform duration-300 ease-out motion-reduce:transition-none"
                style={{
                  transform: `scaleX(${Math.min(1, state.coins / STREAK_SHIELD_PRICE)})`,
                  transformOrigin: 'left center',
                }}
              />
            </div>
            <p className="mt-2 text-xs font-medium text-[var(--text-secondary)]">
              {shieldsFull
                ? 'Masz komplet Tarcz Serii. Monety czekają na stroje dla Lumi.'
                : coinsToShield === 0
                  ? 'Stać Cię na Tarczę Serii.'
                  : `Do Tarczy Serii brakuje ${coinsToShield} ${pluralizePl(coinsToShield, 'monety', 'monet', 'monet')}.`}
            </p>
          </div>

          <TactileButton
            variant="primary"
            size="sm"
            fullWidth
            className="mt-4 touch-manipulation"
            onClick={() => runPanelAction(() => setActiveTab('profile', 'shop'))}
          >
            Otwórz Sklep Lumi
          </TactileButton>
        </>
      );
    }

    return null;
  };

  return (
    <header className="w-full bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-1.5 min-[360px]:px-3 sm:px-5 pt-[env(safe-area-inset-top)] lg:pt-0 h-[calc(3.5rem+env(safe-area-inset-top,0px))] lg:h-14 flex items-center justify-between gap-1 min-[360px]:gap-2">
      {/* Left: Brand Mark on non-start mobile views (>=430px), Subject Switcher + Optional Math Formulas quick trigger on tablet */}
      <div className="flex items-center gap-1 min-[360px]:gap-2 shrink-0">
        {activeTab !== 'start' && (
          <button
            type="button"
            onClick={() => setActiveTab('start')}
            aria-label="JASNE E8: przejdź do Startu"
            className="hidden min-[430px]:inline-flex lg:hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <JasneBulbMark size={30} framed animated="subtle" />
          </button>
        )}

        <SubjectSwitcher />

        {/* "Wzory E8" button ONLY visible when activeSubject === 'math' and NOT in exam mode (AC-G4, AC-X4) */}
        {state.activeSubject === 'math' && activeTab !== 'exam' && (
          <button
            type="button"
            onClick={() => {
              playSound('tap');
              setFormulasOpen(true);
            }}
            aria-label="Otwórz Przydatne Wzory E8"
            className="hidden sm:inline-flex lg:hidden min-h-[44px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-[0_2px_0_var(--border-3d-edge)] items-center gap-1.5 text-xs font-extrabold font-display text-[var(--accent-text)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Wzory E8</span>
          </button>
        )}
      </div>

      {/* Right: Cloud Sync Indicator + 3 interactive Tactile Resource Counters (min 44x44px hitboxes) */}
      <div className="flex items-center gap-1 min-[360px]:gap-2 shrink-0">
        {hasStudentAccount && (
          <span
            role="status"
            title={
              cloudSyncStatus === 'syncing'
                ? 'Synchronizowanie postępów z chmurą…'
                : cloudSyncStatus === 'error'
                  ? 'Błąd synchronizacji z chmurą'
                  : cloudSyncStatus === 'synced'
                    ? `Zsynchronizowano z chmurą${lastCloudSyncAt ? ` (${new Date(lastCloudSyncAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })})` : ''}`
                    : 'Synchronizacja z chmurą gotowa'
            }
            aria-label={
              cloudSyncStatus === 'syncing'
                ? 'Synchronizowanie z chmurą'
                : cloudSyncStatus === 'error'
                  ? 'Błąd synchronizacji z chmurą'
                  : cloudSyncStatus === 'synced'
                    ? 'Zsynchronizowano z chmurą'
                    : 'Synchronizacja z chmurą gotowa'
            }
            className="inline-flex h-7 w-4 min-[430px]:w-7 items-center justify-center rounded-lg text-[var(--text-secondary)]"
          >
            {cloudSyncStatus === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none text-[var(--info)]" aria-hidden="true" />
            ) : cloudSyncStatus === 'error' ? (
              <CloudOff className="w-3.5 h-3.5 text-[var(--danger)]" aria-hidden="true" />
            ) : cloudSyncStatus === 'synced' ? (
              <Cloud className="w-3.5 h-3.5 text-[var(--success)]" aria-hidden="true" />
            ) : (
              <Cloud className="w-3.5 h-3.5 text-[var(--text-secondary)]/70" aria-hidden="true" />
            )}
          </span>
        )}

        <div ref={clusterRef} className="relative flex items-center gap-1 min-[360px]:gap-2">
          {/* 1. Streak + Streak Shield */}
          <button
            type="button"
            ref={(el) => {
              triggerRefs.current.streak = el;
            }}
            onClick={() => togglePanel('streak')}
            {...pillA11y('streak')}
            aria-label={`Seria dni: ${state.streakDays}. Tarcze serii: ${state.streakShields}. Pokaż szczegóły serii`}
            className={`${HUD_PILL} ${
              openPanel === 'streak'
                ? 'border-[var(--combo-fire)]'
                : 'border-[var(--border-subtle)] hover:border-[var(--combo-fire)]'
            }`}
          >
            <Flame
              aria-hidden="true"
              className={`w-4 h-4 shrink-0 ${
                state.streakDays > 0
                  ? 'text-[var(--combo-fire)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            />
            <span>{state.streakDays}</span>

            {state.streakShields > 0 && (
              <motion.span
                key={shieldBurstTick}
                initial={{ scale: 0.7 }}
                animate={{ scale: [1, 1.28, 1] }}
                transition={{ duration: 0.4 }}
                aria-hidden="true"
                className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[var(--info)] ml-0.5"
              >
                <Shield className="w-3.5 h-3.5 fill-[var(--info)]/20" />
                <span className="hidden min-[430px]:inline">
                  {state.streakShields}
                </span>
              </motion.span>
            )}
          </button>

          {/* 2. Hearts (below 430px shows just number e.g. '5', >= 430px shows '5/5') */}
          <motion.button
            type="button"
            key={heartEventTick?.tick ?? 'hearts-idle'}
            ref={(el: HTMLButtonElement | null) => {
              triggerRefs.current.hearts = el;
            }}
            animate={
              heartEventTick?.type === 'loss'
                ? { x: [-4, 4, -3, 3, 0] }
                : heartEventTick?.type === 'restore'
                ? { scale: [0.85, 1.25, 1] }
                : {}
            }
            transition={{ duration: 0.35 }}
            onClick={() => togglePanel('hearts')}
            {...pillA11y('hearts')}
            aria-label={
              hasPro
                ? 'Serca: bez limitu w Pass E8 Pro. Pokaż stan serc'
                : `Serca: ${state.hearts} z ${MAX_HEARTS}${
                    state.hearts < MAX_HEARTS && secondsToNextHeart !== null
                      ? `, kolejne za ${formatCountdown(secondsToNextHeart)}`
                      : ''
                  }. Pokaż stan serc`
            }
            className={`${HUD_PILL} ${
              heartsEmpty
                ? 'border-[var(--danger)]/70 text-[var(--danger)]'
                : openPanel === 'hearts'
                  ? 'border-[var(--danger)]'
                  : 'border-[var(--border-subtle)] hover:border-[var(--danger)]'
            }`}
          >
            <TactileHeartIcon
              size={18}
              variant={hasPro || state.hearts > 0 ? 'full' : 'cracked'}
            />
            {hasPro ? (
              <span aria-hidden="true" className="text-base font-extrabold leading-none">
                ∞
              </span>
            ) : (
              <>
                <span className="inline min-[430px]:hidden">{state.hearts}</span>
                <span className="hidden min-[430px]:inline">
                  {state.hearts}/{MAX_HEARTS}
                </span>
              </>
            )}
            {!hasPro && state.hearts < MAX_HEARTS && secondsToNextHeart !== null && (
              <span
                className={`ml-0.5 text-[11px] font-bold tabular-nums ${
                  state.hearts === 0
                    ? 'hidden min-[380px]:inline text-[var(--danger)]'
                    : 'hidden sm:inline text-[var(--text-secondary)]'
                }`}
              >
                {formatCountdown(secondsToNextHeart)}
              </span>
            )}

            {/* Floating -1 indicator on heart loss (Choreography #8) */}
            <AnimatePresence>
              {heartEventTick?.type === 'loss' &&
                dismissedLossTick !== heartEventTick.tick && (
                  <motion.span
                    key={heartEventTick.tick}
                    initial={{ opacity: 1, y: 0 }}
                    animate={{ opacity: 0, y: -22 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.65 }}
                    onAnimationComplete={() =>
                      setDismissedLossTick(heartEventTick.tick)
                    }
                    className="absolute -top-3 right-1 text-xs font-extrabold text-[var(--danger)] pointer-events-none"
                  >
                    -1
                  </motion.span>
                )}
            </AnimatePresence>
          </motion.button>

          {/* 3. Coins */}
          <button
            type="button"
            ref={(el) => {
              triggerRefs.current.coins = el;
            }}
            onClick={() => togglePanel('coins')}
            {...pillA11y('coins')}
            aria-label={`Monety: ${state.coins}. Pokaż saldo i Sklep Lumi`}
            className={`${HUD_PILL} ${
              openPanel === 'coins'
                ? 'border-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
            }`}
          >
            <Coins className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
            <span className="inline min-[430px]:hidden">
              {formatCompactCoins(state.coins)}
            </span>
            <span className="hidden min-[430px]:inline">
              <CountUpNumber value={state.coins} />
            </span>
          </button>

          {/* Kontekstowy dymek Tactile 3D: wyrównany do prawej krawędzi klastra,
              szerokość ograniczona do (100vw - 1rem), więc nie wychodzi poza ekran od 320px. */}
          <AnimatePresence>
            {openPanel && (
              <motion.div
                key="hud-panel"
                ref={panelRef}
                id={panelId}
                role="dialog"
                aria-modal="false"
                aria-labelledby={panelTitleId}
                tabIndex={-1}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: reducedMotion ? 0.1 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: `calc(100% - ${caretRight + CARET_SIZE_PX / 2}px) top` }}
                className="absolute right-0 top-[calc(100%+12px)] z-40 box-border w-[min(18rem,calc(100vw-1rem))] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge),0_18px_40px_-18px_rgb(0_0_0/0.45)] outline-none touch-manipulation"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-[6px] block rotate-45 rounded-[3px] border-l border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  style={{ right: caretRight, width: CARET_SIZE_PX, height: CARET_SIZE_PX }}
                />
                <div className="relative max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-2xl p-4">
                  {renderPanelBody()}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
