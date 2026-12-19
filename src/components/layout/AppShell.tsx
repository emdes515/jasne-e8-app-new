'use client';

import React, { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, MotionConfig, motion, useAnimate } from 'motion/react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { ArrowLeft } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { contentRegistry } from '../../services/content/contentRegistry';
import type { NavTabId } from '../../types/domain';
import { OnboardingFlow, ProductTourModal } from '../onboarding/OnboardingFlow';
import { StudyReminderController } from '../reminders/StudyReminderController';
import { TopHud } from './TopHud';
import { BottomTabBar } from './BottomTabBar';
import { DesktopSidebar } from './DesktopSidebar';
import { DesktopCompanionPanel } from './DesktopCompanionPanel';
import {
  canLaunchGames,
  getGamesLaunchChapter,
  getSourceTabReturnLabel,
  shouldClearGamesLaunch,
  type GamesLaunchIntent,
  type GamesReturnContext,
} from './gameNavigation';
import { StartView } from '../start/StartView';
import type { LearnPathViewProps } from '../learn/LearnPathView';
import { GlobalLumiTutorHost } from '../lesson/GlobalLumiTutorHost';
import { ToastHost } from '../ui/ToastHost';
import { AppUpdateModal } from '../ui/AppUpdateModal';
import { TactileHeartIcon } from '../ui/TactileHeartIcon';
import { AppSplashLoader, SessionTransitionLoader } from '../ui/BulbLoadingScreen';
import { formatHeartCountdown } from '../../lib/lumiCopy';
import {
  detectNewlyUnlockedAchievements,
  evaluateAchievements,
  getSeenAchievementIds,
  saveSeenAchievementIds,
} from '../../lib/achievements';
import { triggerHaptic } from '../../lib/haptics';
import { getHapticsEnabled } from '../../services/storage/localStateRepo';
import { DeferredCancelContext, DeferredContent, MountOnDemand, retryableImport } from '../ui/DeferredContent';

type VaultViewProps = NonNullable<ComponentProps<typeof import('../vault/VaultView').VaultView>>;

const LearnPathView = dynamic(
  () => retryableImport<LearnPathViewProps>(() => import('../learn/LearnPathView').then((module) => module.LearnPathView)),
  { loading: () => <DeferredContent /> },
);
const GamesHubView = dynamic(
  () => retryableImport(() => import('../games/GamesHubView').then((module) => module.GamesHubView)),
  { loading: () => <DeferredContent /> },
);
const LessonView = dynamic(() =>
  retryableImport(() => import('../lesson/LessonView').then((module) => module.LessonView))
);
const VaultView = dynamic(
  () => retryableImport<VaultViewProps>(() => import('../vault/VaultView').then((module) => module.VaultView)),
  { loading: () => <DeferredContent /> },
);
const ExamLobbyView = dynamic(
  () => retryableImport(() => import('../exam/ExamLobbyView').then((module) => module.ExamLobbyView)),
  { loading: () => <DeferredContent /> },
);
const RankingView = dynamic(
  () => retryableImport(() => import('../ranking/RankingView').then((module) => module.RankingView)),
  { loading: () => <DeferredContent /> },
);
const RequirementsView = dynamic(
  () => retryableImport(() => import('../requirements/RequirementsView').then((module) => module.RequirementsView)),
  { loading: () => <DeferredContent /> },
);
const ProfileShopView = dynamic(
  () => retryableImport(() => import('../profile/ProfileShopView').then((module) => module.ProfileShopView)),
  { loading: () => <DeferredContent /> },
);
const CloudAccountModal = dynamic(
  () => import('../auth/CloudAccountModal').then((module) => module.CloudAccountModal),
  { ssr: false },
);
const FormulasBottomSheet = dynamic(
  () => import('../formulas/FormulasBottomSheet').then((module) => module.FormulasBottomSheet),
  { ssr: false },
);
const RescueMissionModal = dynamic(
  () => import('../vault/RescueMissionModal').then((module) => module.RescueMissionModal),
  { ssr: false },
);
const RankUpModal = dynamic(
  () => import('../profile/RankUpModal').then((module) => module.RankUpModal),
  { ssr: false },
);
const GuestAccountReminder = dynamic(
  () => import('../auth/GuestAccountReminder').then((module) => module.GuestAccountReminder),
  { ssr: false },
);

const SPLASH_SEEN_KEY = 'jasne-e8:splash-seen';

export function AppShell() {
  const {
    hydrated,
    state,
    activeTab,
    setActiveTab,
    lessonViewStage,
    selectedLessonId,
    secondsToNextHeart,
    setRescueModalOpen,
    rescueModalOpen,
    formulasOpen,
    rankUpModalRank,
    closeLessonTheory,
    abortActiveSession,
    lessonAccountRequired,
    dismissLessonAccount,
    continueAfterSignIn,
    setSubject,
    hasStudentAccount,
    cloudSyncStatus,
    pushToast,
  } = useAppState();
  const prefersReduced = useHydrationSafeReducedMotion();
  const [mainScope, animate] = useAnimate<HTMLElement>();
  const previousTab = useRef(activeTab);
  const [examInProgress, setExamInProgress] = useState(false);
  const [gameInProgress, setGameInProgress] = useState(false);
  const [globalTutorOpen, setGlobalTutorOpen] = useState(false);
  const [gamesLaunch, setGamesLaunch] = useState<GamesLaunchIntent | null>(null);
  const [gamesReturnContext, setGamesReturnContext] = useState<GamesReturnContext | null>(null);
  const [activePendingReturnContext, setPendingReturnContext] = useState<GamesReturnContext | null>(null);
  const [splashState, setSplashState] = useState<'checking' | 'pinned' | 'auto' | 'done'>('checking');
  const [splashProgress, setSplashProgress] = useState(18);
  const [lessonTransitionTitle, setLessonTransitionTitle] = useState<string | null>(null);
  const prevHydratedRef = useRef(false);
  const prevLessonStageRef = useRef(lessonViewStage);
  const seenAchievementsRef = useRef<Set<string> | null>(null);
  const prevHasStudentAccountRef = useRef(false);
  const awaitingInitialCloudMergeRef = useRef(false);
  // GamesHubView zeruje stan przy odmontowaniu, także po zmianie zakładki.
  const focusMode =
    examInProgress || lessonViewStage !== 'none' || (activeTab === 'games' && gameInProgress);

  const launchIsStale = shouldClearGamesLaunch({
    activeTab,
    lessonViewStage,
    examInProgress,
  });
  const effectiveGamesLaunch = launchIsStale ? null : gamesLaunch;
  const effectiveGamesSourceTab = launchIsStale
    ? null
    : (gamesReturnContext?.sourceTab ?? gamesLaunch?.sourceTab ?? null);

  useEffect(() => {
    let cancelled = false;
    if (launchIsStale && (gamesLaunch !== null || gamesReturnContext !== null)) {
      queueMicrotask(() => {
        if (cancelled) return;
        setGamesLaunch(null);
        setGamesReturnContext(null);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [launchIsStale, gamesLaunch, gamesReturnContext]);

  const handleOpenGames = useCallback(
    (
      launch: GamesLaunchIntent,
      returnContext?: Omit<GamesReturnContext, 'sourceTab'>
    ) => {
      if (!canLaunchGames({ lessonViewStage, examInProgress })) {
        return;
      }
      const chapter = getGamesLaunchChapter(launch);
      if (chapter && chapter.subjectId !== state.activeSubject) setSubject(chapter.subjectId);
      const sourceTab = launch.sourceTab;
      setGamesLaunch(launch);
      setGamesReturnContext(
        sourceTab ? { sourceTab, chapterId: launch.chapterId, ...returnContext } : null
      );
      setPendingReturnContext(null);
      setActiveTab('games');
    },
    [examInProgress, lessonViewStage, setActiveTab, setSubject, state.activeSubject]
  );

  const handleExitGamesToSource = useCallback(() => {
    const targetTab =
      gamesReturnContext?.sourceTab ?? gamesLaunch?.sourceTab ?? 'start';
    if (targetTab === 'games') {
      setGamesLaunch({ mode: 'catalog', sourceTab: 'games' });
      setGamesReturnContext(null);
      return;
    }
    const nextReturn: GamesReturnContext = gamesReturnContext ?? {
      sourceTab: targetTab,
      chapterId: gamesLaunch?.chapterId,
    };
    setPendingReturnContext(nextReturn);
    setGamesLaunch(null);
    setGamesReturnContext(null);
    setActiveTab(targetTab);
  }, [gamesLaunch?.chapterId, gamesLaunch?.sourceTab, gamesReturnContext, setActiveTab]);

  const handleSelectNavTab = useCallback(
    (tabId: NavTabId) => {
      if (tabId === 'games') {
        if (!canLaunchGames({ lessonViewStage, examInProgress })) return;
        setGamesLaunch({ mode: 'catalog', sourceTab: 'games' });
        setGamesReturnContext(null);
        setPendingReturnContext(null);
        setActiveTab('games');
        return;
      }

      if (activeTab === 'games' && effectiveGamesSourceTab === tabId) {
        handleExitGamesToSource();
        return;
      }

      setGamesLaunch(null);
      setGamesReturnContext(null);
      setPendingReturnContext(null);
      setActiveTab(tabId);
    },
    [
      activeTab,
      effectiveGamesSourceTab,
      examInProgress,
      handleExitGamesToSource,
      lessonViewStage,
      setActiveTab,
    ]
  );

  const handleReturnContextRestored = useCallback(() => {
    setPendingReturnContext(null);
  }, []);

  const launchChapterMeta = getGamesLaunchChapter(effectiveGamesLaunch);

  // Cold-start splash reveal raz na sesję (pomijany przy ?autostart=1 i reduced-motion; wymuszany przy ?splash=1)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    let rafId = 0;

    const initRaf = window.requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const forceSplash = params.get('splash') === '1';
      const isAutostart = params.get('autostart') === '1';

      if (forceSplash) {
        setSplashState('pinned');
        return;
      }

      if (isAutostart || prefersReduced) {
        setSplashState('done');
        return;
      }

      let alreadySeen = false;
      try {
        alreadySeen = Boolean(sessionStorage.getItem(SPLASH_SEEN_KEY));
        if (!alreadySeen) {
          sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
        }
      } catch {
        /* sessionStorage jest opcjonalny */
      }

      if (alreadySeen) {
        setSplashState('done');
        return;
      }

      setSplashState('auto');
      setSplashProgress(18);
      const startTime = performance.now();
      const durationMs = 560;

      const step = (now: number) => {
        const ratio = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - ratio, 2);
        setSplashProgress(Math.round(18 + eased * 82));
        if (ratio >= 1) {
          setSplashState('done');
          return;
        }
        rafId = window.requestAnimationFrame(step);
      };

      rafId = window.requestAnimationFrame(step);
    });

    return () => {
      window.cancelAnimationFrame(initRaf);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hydrated, prefersReduced]);

  // Ekran przejścia przy otwieraniu/wznawianiu lekcji (z wyłączeniem F5 recovery, ?autostart=1 i reduced-motion)
  useLayoutEffect(() => {
    const wasHydrated = prevHydratedRef.current;
    const prevStage = prevLessonStageRef.current;
    let cancelled = false;

    if (
      wasHydrated &&
      hydrated &&
      prevStage === 'none' &&
      (lessonViewStage === 'theory' || lessonViewStage === 'tasks')
    ) {
      const isAutostart =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('autostart') === '1';

      if (!prefersReduced && !isAutostart) {
        const lessonTitle =
          lessonViewStage === 'tasks' && state.activeSession?.title
            ? state.activeSession.title
            : contentRegistry.getLessonById(selectedLessonId)?.title ?? 'Lekcja E8';
        queueMicrotask(() => {
          if (!cancelled) setLessonTransitionTitle(lessonTitle);
        });
      }
    }

    prevHydratedRef.current = hydrated;
    prevLessonStageRef.current = lessonViewStage;

    return () => {
      cancelled = true;
    };
  }, [hydrated, lessonViewStage, prefersReduced, selectedLessonId, state.activeSession?.title]);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab, lessonViewStage, state.onboardingCompleted, examInProgress]);

  useLayoutEffect(() => {
    const switched = previousTab.current !== activeTab;
    previousTab.current = activeTab;
    if (!switched || prefersReduced || focusMode || !mainScope.current) return;

    const transition = animate(
      mainScope.current,
      { opacity: [0.4, 1], transform: ['translateY(4px)', 'none'] },
      { duration: 0.14, ease: 'easeOut' }
    );
    return () => transition.cancel();
  }, [activeTab, animate, focusMode, mainScope, prefersReduced]);

  // Cicha rozgrzewka chunków głównych zakładek, żeby pierwsze przełączenie nie pokazywało loadera.
  useEffect(() => {
    if (!hydrated || typeof navigator === 'undefined') return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;

    const warmUp = () => {
      void Promise.allSettled([
        import('../learn/LearnPathView'),
        import('../games/GamesHubView'),
        import('../vault/VaultView'),
        import('../exam/ExamLobbyView'),
        import('../profile/ProfileShopView'),
      ]);
    };

    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(warmUp, { timeout: 4000 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timerId = window.setTimeout(warmUp, 1500);
    return () => window.clearTimeout(timerId);
  }, [hydrated]);

  // Wykrywa nowe odznaki E8 odblokowane w trakcie sesji (bez fałszywych toastów po starcie/logowaniu)
  useEffect(() => {
    if (!hydrated) return;

    if (hasStudentAccount && !prevHasStudentAccountRef.current) {
      prevHasStudentAccountRef.current = true;
      awaitingInitialCloudMergeRef.current = true;
    } else if (!hasStudentAccount && prevHasStudentAccountRef.current) {
      prevHasStudentAccountRef.current = false;
      awaitingInitialCloudMergeRef.current = false;
    }

    const currentBadges = evaluateAchievements(state);
    const prevSeen = seenAchievementsRef.current;

    if (prevSeen === null || awaitingInitialCloudMergeRef.current) {
      const baseSeen = prevSeen === null ? getSeenAchievementIds() : prevSeen;
      const { nextSeenIds } = detectNewlyUnlockedAchievements(currentBadges, baseSeen);
      seenAchievementsRef.current = new Set(nextSeenIds);
      if (nextSeenIds.length > 0) {
        saveSeenAchievementIds(nextSeenIds);
      }

      if (
        awaitingInitialCloudMergeRef.current &&
        (cloudSyncStatus === 'synced' || cloudSyncStatus === 'error')
      ) {
        awaitingInitialCloudMergeRef.current = false;
      }
      return;
    }

    const { newlyUnlocked, nextSeenIds } = detectNewlyUnlockedAchievements(
      currentBadges,
      prevSeen
    );

    if (newlyUnlocked.length === 0) return;

    seenAchievementsRef.current = new Set(nextSeenIds);
    saveSeenAchievementIds(nextSeenIds);

    triggerHaptic('combo', {
      enabled: getHapticsEnabled(),
      reducedMotion: prefersReduced,
    });

    for (const badge of newlyUnlocked) {
      pushToast(`Odblokowano odznakę E8: ${badge.title}`, 'success');
    }
  }, [cloudSyncStatus, hasStudentAccount, hydrated, prefersReduced, pushToast, state]);

  if (!hydrated) {
    return (
      <MotionConfig reducedMotion="user">
        <AppSplashLoader variant="boot" fullscreen />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {splashState !== 'done' && (
          <motion.div
            key="cold-start-splash"
            initial={{ opacity: 1, transform: 'scale(1)' }}
            exit={{ opacity: 0, transform: 'scale(0.985)' }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[220]"
          >
            <AppSplashLoader
              variant="boot"
              progress={splashState === 'pinned' ? undefined : splashProgress}
              previewBadge={splashState === 'pinned' ? 'Tryb podglądu (?splash=1)' : undefined}
              allowSkip={splashState !== 'checking'}
              onSkip={() => setSplashState('done')}
              fullscreen
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {lessonTransitionTitle && (
          <SessionTransitionLoader
            key="lesson-transition-loader"
            mode="lesson"
            title={lessonTransitionTitle}
            onDone={() => setLessonTransitionTitle(null)}
          />
        )}
      </AnimatePresence>

      {!state.onboardingCompleted ? (
        <>
          <OnboardingFlow />
          <ToastHost />
        </>
      ) : (
        <div className="relative min-h-dvh w-full bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
          {/* Left Desktop Sidebar (248px at >= 1024px) */}
          {!focusMode && <DesktopSidebar onSelectTab={handleSelectNavTab} />}

          {/* Main Workspace Area */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="sticky top-0 z-20">
              {!focusMode && <TopHud />}
              {state.completedLessonIds.length > 0 && <GuestAccountReminder suppressed={focusMode} />}
            </div>

            {!focusMode && state.hearts === 0 && (
              <div
                role="status"
                className="w-full bg-[var(--danger)]/10 border-b border-[var(--danger)]/35 px-3.5 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <TactileHeartIcon size={17} variant="cracked" />
                  <span className="font-bold text-[var(--text-primary)]">
                    Brak serc do zadań
                    {secondsToNextHeart !== null && (
                      <span className="ml-1.5 font-extrabold tabular-nums text-[var(--danger)]">
                        · +1 serce za {formatHeartCountdown(secondsToNextHeart)}
                      </span>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setRescueModalOpen(true)}
                  className="shrink-0 min-h-[44px] rounded-xl bg-[var(--danger)] px-3.5 py-2 text-xs font-extrabold font-display text-[var(--on-danger)] cursor-pointer hover:opacity-95 transition-opacity"
                >
                  Odzyskaj serce
                </button>
              </div>
            )}

            <div className={`flex-1 w-full px-3.5 sm:px-6 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-5 lg:pt-4 flex justify-center gap-6 ${focusMode ? 'pb-[max(1.5rem,env(safe-area-inset-bottom))]' : 'pb-[calc(140px+env(safe-area-inset-bottom))] lg:pb-20'}`}>
              {/* Primary Content Column: max-w-[760px] on 1024-1439px, max-w-[780px] on >=1440px */}
              <main ref={mainScope} className="w-full max-w-[760px] min-[1440px]:max-w-[780px] min-w-0">
                {lessonViewStage !== 'none' ? (
                  <DeferredCancelContext.Provider
                    value={lessonViewStage === 'theory' ? closeLessonTheory : abortActiveSession}
                  >
                    <Suspense fallback={<DeferredContent label="Ładowanie lekcji…" />}>
                      <LessonView />
                    </Suspense>
                  </DeferredCancelContext.Provider>
                ) : (
                  <>
                    {activeTab === 'start' && (
                      <StartView
                        onOpenGames={handleOpenGames}
                        returnContext={
                          activePendingReturnContext?.sourceTab === 'start'
                            ? activePendingReturnContext
                            : null
                        }
                        onReturnContextRestored={handleReturnContextRestored}
                      />
                    )}
                    {activeTab === 'learn' && (
                      <LearnPathView
                        onOpenGames={handleOpenGames}
                        returnContext={
                          activePendingReturnContext?.sourceTab === 'learn'
                            ? activePendingReturnContext
                            : null
                        }
                        onReturnContextRestored={handleReturnContextRestored}
                      />
                    )}
                    {activeTab === 'games' && (
                      <div className="space-y-4">
                        {!focusMode &&
                          effectiveGamesLaunch?.sourceTab &&
                          effectiveGamesLaunch.sourceTab !== 'games' && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5">
                              <button
                                type="button"
                                onClick={handleExitGamesToSource}
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 text-sm font-extrabold font-display text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                              >
                                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>
                                  {getSourceTabReturnLabel(effectiveGamesLaunch.sourceTab)}
                                </span>
                              </button>
                              {launchChapterMeta && (
                                <span className="truncate text-xs font-semibold text-[var(--text-secondary)]">
                                  Dział {launchChapterMeta.chapterNumber} · {launchChapterMeta.title}
                                </span>
                              )}
                            </div>
                          )}
                        <GamesHubView
                          launch={effectiveGamesLaunch}
                          onPlayingChange={setGameInProgress}
                          onExitToSource={
                            effectiveGamesLaunch?.sourceTab &&
                            effectiveGamesLaunch.sourceTab !== 'games'
                              ? handleExitGamesToSource
                              : undefined
                          }
                        />
                      </div>
                    )}
                    {activeTab === 'vault' && (
                      <VaultView
                        returnContext={
                          activePendingReturnContext?.sourceTab === 'vault'
                            ? activePendingReturnContext
                            : null
                        }
                        onReturnContextRestored={handleReturnContextRestored}
                      />
                    )}
                    {activeTab === 'exam' && <ExamLobbyView onRunningChange={setExamInProgress} />}
                    {activeTab === 'ranking' && <RankingView />}
                    {activeTab === 'requirements' && <RequirementsView />}
                    {activeTab === 'profile' && <ProfileShopView />}
                  </>
                )}
              </main>

              {/* Right Companion Panel (300px) ONLY at >= 1440px on Start & Learn views when not inside active task runner */}
              {!focusMode &&
                (activeTab === 'start' || activeTab === 'learn') && (
                  <DesktopCompanionPanel
                    showProgress={activeTab === 'learn'}
                    onOpenTutor={() => setGlobalTutorOpen(true)}
                  />
                )}
            </div>
          </div>

          <GlobalLumiTutorHost
            focusMode={focusMode}
            isDirectGameSession={
              activeTab === 'games' &&
              (effectiveGamesLaunch?.mode === 'game' ||
                effectiveGamesLaunch?.mode === 'quickRound')
            }
            hasDesktopCompanionTrigger={
              !focusMode && (activeTab === 'start' || activeTab === 'learn')
            }
            open={!focusMode && globalTutorOpen}
            onOpen={() => setGlobalTutorOpen(true)}
            onClose={() => setGlobalTutorOpen(false)}
          />

          {/* Mobile Bottom Tab Bar (< 1024px) */}
          {!focusMode && (
            <BottomTabBar
              gamesSourceTab={effectiveGamesSourceTab}
              onSelectTab={handleSelectNavTab}
            />
          )}

          {/* Global Modals & Sheets */}
          {lessonAccountRequired && (
            <CloudAccountModal
              open
              onClose={dismissLessonAccount}
              onSuccess={continueAfterSignIn}
              subtitleOverride="Do tej lekcji potrzebne jest bezpłatne konto ucznia."
              showPlanLink={false}
            />
          )}
          <StudyReminderController paused={focusMode} />
          {formulasOpen && state.activeSubject === 'math' && <FormulasBottomSheet />}
          {rescueModalOpen && <RescueMissionModal />}
          <ProductTourModal />
          <MountOnDemand open={Boolean(rankUpModalRank)}>
            <RankUpModal />
          </MountOnDemand>
          <AppUpdateModal suppressed={focusMode} />
          <ToastHost />
        </div>
      )}
    </MotionConfig>
  );
}
