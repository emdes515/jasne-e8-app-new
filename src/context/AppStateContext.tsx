'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActiveTaskSession,
  AppState,
  AgeBracket,
  DailyGoalMinutes,
  ExamAttemptMode,
  ExamAttemptRecord,
  LegalConsentRecord,
  LessonViewStage,
  LumiLoadout,
  NavTabId,
  RankDefinition,
  SessionSource,
  ShopItemDefinition,
  StudyStageId,
  SubjectId,
  TaskEvalOutcome,
  BentoTheoryCard,
  ThemeMode,
} from '../types/domain';
import type { GameRoundResult } from '../types/games';
import {
  createGameStats,
  getBaseXp,
  isSurferGameId,
  withGameStats,
  type GameRecordEvent,
  type GameStats,
} from '../types/gameRecords';
import { appStateRepository } from '../services/storage/firebaseReadyStub';
import { purchaseItemInCloud } from '../services/storage/economyClient';
import { clearLessonDraftPhotos, saveLessonDraftPhoto } from '../services/storage/lessonDraftPhoto';
import { createInitialAppState, STORAGE_KEY } from '../services/storage/localStateRepo';
import {
  flushGameRecordQueue,
  GAME_RECORDS_STORAGE_PREFIX,
  GameRecordsQueue,
  sendGameRecords,
  withGameRecordsLock,
} from '../services/storage/gameRecordsClient';
import { soundEngine, SoundEvent } from '../services/audio/soundEngine';
import { getWarsawPlayerDay } from '../lib/playerDay';
import {
  applyHeartLoss,
  calculateTaskXp,
  computeCompletionRewards,
  detectNewRankUp,
  generateDailyChallengesForDay,
  HEART_REFILL_INTERVAL_MS,
  HEART_REFILL_PRICE,
  MAX_FREE_RESCUE_PER_DAY,
  MAX_HEARTS,
  MAX_STREAK_SHIELDS,
  MAX_VAULT_FIFO_SIZE,
  reconcileHearts,
  reconcileStreakOnVisit,
  recordDayCompletion,
  STREAK_SHIELD_PRICE,
  validateNickname,
} from '../lib/gamification';
import { useCloudAuthUser } from '../components/auth/useCloudAuthUser';
import { getFirebaseAuthClient } from '../lib/firebase';
import { getRescueTaskIds } from '../lib/rescueMission';
import { getLessonAttempt, MATH_LESSON_1_1 } from '../data/mathLessonMock';
import { contentRegistry } from '../services/content/contentRegistry';
import {
  applyAsyncOpenEvaluationToState,
  createExamAsyncAttemptTracker,
  openTaskGradingQueue,
  type ExamAsyncAttemptTracker,
  type GradedOpenTaskResult,
} from '../services/exam/openTaskGradingQueue';
import {
  fetchAndMergeCloudUserState,
  recordExamAttemptInCloud,
  syncUserProgressToCloud,
} from '../services/storage/cloudUserSync';

// QA_UNLOCK_ALL_TASKS — tymczasowy tryb testowy. Wartość „false” przywraca zwykłe zasady.
export const QA_UNLOCK_ALL_TASKS = process.env.NEXT_PUBLIC_QA_UNLOCK_ALL_TASKS !== 'false';
const MICRO_LESSON_LIMIT = 6;
const EMPTY_GAME_STATS = createGameStats();

interface GameRecordView {
  uid: string | null;
  stats: GameStats;
  pending: number;
}

interface RecordGameOptions {
  isQuickRoundComplete?: boolean;
  roundId?: string;
  surferPractice?: { score: number; streak: number };
}

function selectMicroLessonTaskIds(
  tasks: Array<{ id: string }>,
  state: AppState
): string[] {
  if (QA_UNLOCK_ALL_TASKS || tasks.length <= MICRO_LESSON_LIMIT) {
    return tasks.map((t) => t.id);
  }
  const mistakeIds = new Set(state.mistakeBank.map((m) => m.taskId));
  const prioritized = tasks.filter((t) => mistakeIds.has(t.id));
  const rest = tasks.filter((t) => !mistakeIds.has(t.id));
  return [...prioritized, ...rest].slice(0, MICRO_LESSON_LIMIT).map((t) => t.id);
}

function buildCloudSyncSignature(state: AppState): string {
  return JSON.stringify([
    state.nickname,
    state.activeSubject,
    state.dailyGoalMinutes,
    state.theme,
    state.sfxEnabled,
    getBaseXp(state),
    state.streakDays,
    state.bestCombo,
    state.totalTasksSolved,
    state.completedLessonIds,
    state.mistakeBank.map((m) => `${m.key}:${m.correctStreak}:${m.lastMistakeAt}`),
    state.savedTasks.map((s) => s.key),
    state.loadout,
  ]);
}

export function isLessonFreeToOpen(lessonId: string): boolean {
  return (
    QA_UNLOCK_ALL_TASKS ||
    lessonId === MATH_LESSON_1_1.id ||
    lessonId === 'lesson:p1.1' ||
    lessonId === 'lesson:e1.1'
  );
}

function isSessionBlockedByHearts(hearts: number): boolean {
  return !QA_UNLOCK_ALL_TASKS && hearts <= 0;
}

function parkActiveLesson(state: AppState, resumedId?: string) {
  const parked = { ...state.pausedLessons };
  const legacy = state.pausedLessonSession;
  const active = state.activeSession;
  if (legacy && !parked[legacy.contentId]) parked[legacy.contentId] = legacy;
  if (active?.source === 'lesson') parked[active.contentId] = active;
  if (resumedId) delete parked[resumedId];
  return parked;
}

function creditGameRoundChallengeState(prev: AppState): AppState {
  return {
    ...prev,
    dailyChallenges: prev.dailyChallenges.map((ch) =>
      ch.kind === 'complete_game_round'
        ? { ...ch, current: Math.min(ch.target, ch.current + 1) }
        : ch
    ),
  };
}

function updateStudyDay(state: AppState, today: string) {
  const streak = reconcileStreakOnVisit({
    today,
    lastCompletedPlayerDay: state.lastCompletedPlayerDay,
    streakDays: state.streakDays,
    streakShields: state.streakShields,
  });

  return {
    shieldsConsumed: streak.shieldsConsumed,
    state: {
      ...state,
      ...(state.currentPlayerDay !== today ? {
        currentPlayerDay: today,
        dailyLessonsCompleted: 0,
        dailyTasksChecked: 0,
        dailyChallenges: generateDailyChallengesForDay(today),
        rescueMissionsCompletedToday: 0,
        rescueMissionCurrentProgress: 0,
        rescueMissionCountedTaskIds: [],
      } : {}),
      streakDays: streak.streakDays,
      streakShields: streak.streakShields,
      lastCompletedPlayerDay: streak.lastCompletedPlayerDay,
    },
  };
}
export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

export interface SessionCompletionSummary {
  source: SessionSource;
  contentId: string;
  reviewTaskIds: string[];
  reviewLessonId?: string;
  title: string;
  xpEarned: number;
  coinsEarned: number;
  accuracyPercent: number;
  ungradedCount: number;
  correctCount: number;
  totalCount: number;
  isRepeatToday: boolean;
  masteredMistakesCount: number;
  rescueHeartEarned: boolean;
  streakMilestoneCoins: number;
}

interface AppStateContextValue {
  hydrated: boolean;
  state: AppState;
  activeTab: NavTabId;
  setActiveTab: (tab: NavTabId, profileSection?: 'profile' | 'shop') => void;
  profileSection: 'profile' | 'shop';
  setProfileSection: (section: 'profile' | 'shop') => void;

  // Modals & Overlays
  formulasOpen: boolean;
  setFormulasOpen: (open: boolean) => void;
  rescueModalOpen: boolean;
  setRescueModalOpen: (open: boolean) => void;
  productTourOpen: boolean;
  setProductTourOpen: (open: boolean) => void;
  rankUpModalRank: RankDefinition | null;
  dismissRankUpModal: () => void;
  shieldBurstTick: number;
  heartEventTick: { type: 'loss' | 'restore'; tick: number } | null;

  // Active Lesson View mode ('none' | 'theory' | 'minigame' | 'tasks' | 'summary')
  lessonViewStage: LessonViewStage;
  hasStudentAccount: boolean;
  lessonAccountRequired: boolean;
  dismissLessonAccount: () => void;
  continueAfterSignIn: () => void;
  setLessonViewStage: (stage: LessonViewStage) => void;
  lastSessionSummary: SessionCompletionSummary | null;
  clearSessionSummary: () => void;

  // Seconds remaining to next heart refill (null if 5/5)
  secondsToNextHeart: number | null;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Sound helper
  playSound: (event: SoundEvent, options?: { comboCount?: number }) => void;

  // Domain Actions
  setStudyReminder: (schedule: AppState['studyReminder']) => void;
  completeOnboarding: (params: {
    nickname: string;
    studyStage: StudyStageId;
    activeSubject: SubjectId;
    dailyGoalMinutes: DailyGoalMinutes;
    starterColor: LumiLoadout['colorScheme'];
    startFirstLesson: boolean;
    audience: NonNullable<AppState['onboardingAudience']>;
    studyReminder: AppState['studyReminder'];
    ageBracket?: AgeBracket;
    preferredSubjects?: SubjectId[];
    openTab?: NavTabId;
  }) => void;
  setSubject: (subject: SubjectId) => void;
  setAgeBracket: (bracket: AgeBracket) => void;
  recordLegalConsent: (consent: LegalConsentRecord) => void;
  setTheme: (theme: ThemeMode) => void;
  setSfxEnabled: (enabled: boolean) => void;
  updateProfileSettings: (params: {
    nickname?: string;
    dailyGoalMinutes?: DailyGoalMinutes;
  }) => { ok: boolean; error?: string };

  // Lesson & Practice Sessions
  selectedLessonId: string;
  openLessonTheory: (lessonId?: string, review?: boolean) => void;
  saveTheoryCard: (lessonId: string, cardId: BentoTheoryCard['id']) => void;
  closeLessonTheory: (completed?: boolean) => void;
  saveTaskDraft: (sessionId: string, draft: ActiveTaskSession['draft']) => void;
  startLessonTasks: (lessonId?: string) => boolean;
  startPracticeSession: (
    source: 'saved' | 'bank' | 'rescue',
    filterSubject?: SubjectId | 'all',
    taskIds?: readonly string[],
    reviewLessonId?: string
  ) => boolean;
  submitSessionTaskAnswer: (params: {
    sessionId: string;
    taskId: string;
    userAnswer: string;
    outcome: TaskEvalOutcome;
    hintsUsed: number;
    aiScore?: 0 | 1 | 2;
    aiFeedback?: string;
    reviewRequested?: boolean;
    matchedKeywords?: string[];
  }) => {
    xpAwarded: number;
    newComboCount: number;
    zeroHeartsReached: boolean;
    rescueHeartJustEarned: boolean;
  };
  resumeActiveTasks: () => void;
  advanceSessionTaskOrFinish: () => void;
  abortActiveSession: () => void;

  // Vault (Bookmarks & Mistake Bank)
  toggleTaskSaved: (taskId: string, subjectId?: SubjectId) => {
    saved: boolean;
    alreadyExisted: boolean;
  };
  removeSavedTask: (key: string) => void;

  // Daily Challenges
  claimDailyChallenge: (challengeId: string) => boolean;

  // Shop & Rescue Boosters
  purchaseOrEquipShopItem: (item: ShopItemDefinition) => {
    ok: boolean;
    action?: 'purchased' | 'equipped';
    reason?: string;
  };
  buyHeartWithCoins: () => boolean;

  // Exam Completion
  completeMiniExam: (params: {
    answers: Record<
      string,
      {
        userAnswer: string;
        outcome: TaskEvalOutcome;
        pointsEarned: number;
        pointsMax: number;
        xpEarned: number;
      }
    >;
    sheetId?: string;
    mode?: ExamAttemptMode;
    durationSeconds?: number;
    pendingOpenCount?: number;
  }) => ExamAttemptRecord;
  applyAsyncOpenTaskEvaluation: (
    result: GradedOpenTaskResult
  ) => ExamAttemptRecord | null;

  // Mini-Games (no heart loss)
  recordGameResult: (
    result: GameRoundResult,
    options?: RecordGameOptions
  ) => {
    xpAwarded: number;
    coinsAwarded: number;
    dailyRewardCount: number;
    dailyRewardLimit: number;
    isDailyLimitReached: boolean;
  };
  pendingGameRecords: number;
  applyVerifiedGameStats: (uid: string, stats: GameStats) => Promise<void>;
  /** Zalicza wyzwanie dnia `complete_game_round` po rundzie rozliczonej przez serwer (Surfer). */
  creditGameRoundChallenge: () => void;

  // Cloud Sync
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastCloudSyncAt: number | null;
  syncNow: () => Promise<boolean>;

  // Full Local Reset
  resetAllLocalProgress: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createInitialAppState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTabState] = useState<NavTabId>('start');
  const [selectedLessonId, setSelectedLessonId] = useState(MATH_LESSON_1_1.id);
  const [profileSection, setProfileSection] = useState<'profile' | 'shop'>('profile');
  const [formulasOpen, setFormulasOpen] = useState(false);
  const [rescueModalOpen, setRescueModalOpen] = useState(false);
  const [productTourOpen, setProductTourOpen] = useState(false);
  const [rankUpModalRank, setRankUpModalRank] = useState<RankDefinition | null>(
    null
  );
  const [shieldBurstTick, setShieldBurstTick] = useState(0);
  const [heartEventTick, setHeartEventTick] = useState<{
    type: 'loss' | 'restore';
    tick: number;
  } | null>(null);
  const { user: accountUser, loading: accountLoading } = useCloudAuthUser();
  const hasStudentAccount = Boolean(accountUser);
  const [gameRecordView, setGameRecordView] = useState<GameRecordView | null>(null);
  const gameFlushRef = useRef<{ user: typeof accountUser; task: Promise<boolean> } | null>(null);
  const recordedGameResults = useRef(new WeakSet<GameRoundResult>());
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<number | null>(null);
  const [lessonAccountRequest, setLessonAccountRequest] = useState<{ lessonId: string; action: "theory" | "tasks"; review?: boolean } | null>(null);
  const [requestedLessonStage, setLessonViewStage] = useState<LessonViewStage>('none');
  const [lastSessionSummary, setLastSessionSummary] =
    useState<SessionCompletionSummary | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const stateRef = useRef(state);
  const shopPurchasePendingRef = useRef(false);
  const examAsyncTrackersRef = useRef<Map<string, ExamAsyncAttemptTracker>>(new Map());
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const pushToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      const id =
        'toast-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const playSound = useCallback(
    (event: SoundEvent, options?: { comboCount?: number }) => {
      soundEngine.play(event, options);
    },
    []
  );

  // Initial load from localStateRepo + ?autostart=1 support + day & heart reconciliation
  useEffect(() => {
    let active = true;
    const timers: number[] = [];
    queueMicrotask(() => {
      if (!active) return;
      const loaded = appStateRepository.load();
      let current = loaded.state;
      const nowMs = Date.now();
      const today = getWarsawPlayerDay(new Date(nowMs));

      try {
        if (window.localStorage.getItem(STORAGE_KEY) === null) {
          const legacyTheme = JSON.parse(window.localStorage.getItem('jasne_e8_state') ?? 'null')?.theme;
          if (legacyTheme === 'light' || legacyTheme === 'dark') {
            current = { ...current, theme: legacyTheme };
          }
        }
      } catch {
        // Niedostępna pamięć lub uszkodzony zapis pozostawia domyślny motyw.
      }

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' && !current.onboardingCompleted) {
        current = { ...current, onboardingCompleted: true };
      }

      const heartRec = reconcileHearts(current.hearts, current.heartRefillAnchorAt, nowMs);
      const day = updateStudyDay({
        ...current,
        hearts: heartRec.hearts,
        heartRefillAnchorAt: heartRec.heartRefillAnchorAt,
      }, today);
      current = day.state;
      if (QA_UNLOCK_ALL_TASKS && current.activeSession?.interruptedByZeroHearts) {
        current = {
          ...current,
          activeSession: { ...current.activeSession, interruptedByZeroHearts: false },
        };
      }

      setState(withGameStats(current, EMPTY_GAME_STATS));
      setHydrated(true);

      const warning = loaded.wasCorruptedOrReset && loaded.warningMessage;
      if (warning) {
        timers.push(window.setTimeout(() => pushToast(warning, 'warning'), 200));
      }
      if (day.shieldsConsumed > 0) {
        timers.push(window.setTimeout(() => pushToast('Tarcza Serii uratowała Twoją serię!', 'info'), 350));
      }

      const restoredTheory =
        current.openTheory && contentRegistry.getLessonById(current.openTheory.lessonId);
      if (current.onboardingCompleted && restoredTheory) {
        setSelectedLessonId(restoredTheory.id);
        setLessonViewStage('theory');
      } else if (current.activeSession && current.onboardingCompleted && !current.taskSessionPaused) {
        setLessonViewStage('tasks');
        timers.push(window.setTimeout(() => pushToast('Wróciliśmy do Twojej przerwanej sesji!', 'info'), 400));
      }
    });

    return () => {
      active = false;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [pushToast]);

  // Prefetch active subject packs from Firebase Storage / IndexedDB cache
  useEffect(() => {
    if (!hydrated) return;
    void contentRegistry.ensureSubjectLoaded(state.activeSubject);
  }, [hydrated, state.activeSubject]);

  // Dwukierunkowa synchronizacja postępów z Cloud Firestore (1 odczyt przy logowaniu, zdebouncowany zapis co 3s)
  const cloudMergedUidRef = useRef<string | null>(null);
  const lastSyncedSigRef = useRef<string>('');
  const gameUid = accountUser?.uid ?? null;
  const gameStats = !accountLoading && gameRecordView?.uid === gameUid ? gameRecordView.stats : EMPTY_GAME_STATS;

  const isCurrentGameAccount = useCallback(() => {
    const user = getFirebaseAuthClient()?.currentUser ?? null;
    return !accountLoading && (user?.isAnonymous ? null : user) === accountUser;
  }, [accountLoading, accountUser]);

  const refreshGameRecords = useCallback(() => {
    if (!isCurrentGameAccount()) return;
    try {
      const queue = new GameRecordsQueue(window.localStorage);
      const stats = gameUid ? queue.confirmedStats(gameUid) : queue.guestStats();
      const pending = gameUid ? queue.read(gameUid).length : 0;
      setGameRecordView((previous) => {
        if (gameUid && previous?.uid === gameUid) {
          if (previous.stats.revision > stats.revision) return { ...previous, pending };
          if (previous.stats.revision === stats.revision && previous.pending === pending) return previous;
        }
        return { uid: gameUid, stats, pending };
      });
    } catch {
      // Niedostępna pamięć pozostawia ostatni widoczny stan.
    }
  }, [gameUid, isCurrentGameAccount]);

  const applyVerifiedGameStats = useCallback(async (uid: string, stats: GameStats) => {
    if (uid !== gameUid || !isCurrentGameAccount()) return;
    await withGameRecordsLock(() => {
      if (!isCurrentGameAccount()) return;
      try {
        new GameRecordsQueue(window.localStorage).rememberStats(uid, stats);
      } catch {
        // Brak miejsca w pamięci nie odbiera odczytanych statystyk w bieżącej sesji.
      }
      setGameRecordView((previous) => {
        if (previous?.uid === uid && previous.stats.revision >= stats.revision) return previous;
        return { uid, stats, pending: previous?.uid === uid ? previous.pending : 0 };
      });
      refreshGameRecords();
    });
  }, [gameUid, isCurrentGameAccount, refreshGameRecords]);

  const syncGameRecords = useCallback(async (): Promise<boolean> => {
    if (!accountUser || !isCurrentGameAccount() || navigator.onLine === false) return false;
    if (gameFlushRef.current?.user === accountUser) return gameFlushRef.current.task;
    try {
      const queue = new GameRecordsQueue(window.localStorage);
      const task = flushGameRecordQueue(queue, accountUser.uid, isCurrentGameAccount, (events) =>
        sendGameRecords(accountUser.uid, events));
      gameFlushRef.current = { user: accountUser, task };
      try {
        return await task;
      } finally {
        if (gameFlushRef.current?.task === task) gameFlushRef.current = null;
        refreshGameRecords();
      }
    } catch {
      return false;
    }
  }, [accountUser, isCurrentGameAccount, refreshGameRecords]);

  useEffect(() => {
    if (!hydrated || accountLoading) return;
    void withGameRecordsLock(() => {
      if (isCurrentGameAccount()) new GameRecordsQueue(window.localStorage).importLegacyScores();
    }).catch(() => {}).then(refreshGameRecords);

    const onStorage = ({ key }: StorageEvent) => {
      if (key === null || key.startsWith(GAME_RECORDS_STORAGE_PREFIX)) refreshGameRecords();
    };
    const retry = () => { if (accountUser) void syncGameRecords(); };
    retry();
    const timer = accountUser ? window.setInterval(retry, 30_000) : undefined;
    window.addEventListener('online', retry);
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', retry);
      window.removeEventListener('storage', onStorage);
    };
  }, [hydrated, accountLoading, accountUser, isCurrentGameAccount, refreshGameRecords, syncGameRecords]);

  useEffect(() => {
    let active = true;
    queueMicrotask(async () => {
      if (!active) return;
      if (!hydrated || !accountUser || accountUser.isAnonymous) {
        cloudMergedUidRef.current = null;
        setCloudSyncStatus('idle');
        setLastCloudSyncAt(null);
        return;
      }
      if (cloudMergedUidRef.current === accountUser.uid) return;
      setCloudSyncStatus('syncing');

      try {
        const merged = await fetchAndMergeCloudUserState(accountUser, stateRef.current);
        if (!active) return;
        cloudMergedUidRef.current = accountUser.uid;
        if (merged) {
          lastSyncedSigRef.current = buildCloudSyncSignature(merged);
          setState(withGameStats(merged, EMPTY_GAME_STATS));
          await applyVerifiedGameStats(accountUser.uid, merged.gameStats);
          if (!active) return;
        } else {
          lastSyncedSigRef.current = buildCloudSyncSignature(stateRef.current);
        }
        setCloudSyncStatus('synced');
        setLastCloudSyncAt(Date.now());
      } catch {
        if (active) setCloudSyncStatus('error');
      }
    });
    return () => {
      active = false;
    };
  }, [hydrated, accountUser, applyVerifiedGameStats]);

  const cloudSig = buildCloudSyncSignature(state);
  useEffect(() => {
    if (!hydrated || !accountUser || accountUser.isAnonymous) return;
    if (cloudMergedUidRef.current !== accountUser.uid) return;
    if (cloudSig === lastSyncedSigRef.current) return;

    const timer = window.setTimeout(() => {
      const snapshot = stateRef.current;
      const sentSig = buildCloudSyncSignature(snapshot);
      setCloudSyncStatus('syncing');
      void syncUserProgressToCloud(accountUser, snapshot).then((ok) => {
        if (ok) {
          lastSyncedSigRef.current = sentSig;
          setCloudSyncStatus('synced');
          setLastCloudSyncAt(Date.now());
        } else {
          setCloudSyncStatus('error');
        }
      });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [hydrated, accountUser, cloudSig]);

  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!accountUser || accountUser.isAnonymous) return false;
    const snapshot = stateRef.current;
    const sentSig = buildCloudSyncSignature(snapshot);
    setCloudSyncStatus('syncing');
    const ok = await syncUserProgressToCloud(accountUser, snapshot);
    if (!isCurrentGameAccount()) return false;
    if (ok) {
      cloudMergedUidRef.current = accountUser.uid;
      lastSyncedSigRef.current = sentSig;
      try {
        await withGameRecordsLock(() => {
          if (!isCurrentGameAccount()) return;
          const queue = new GameRecordsQueue(window.localStorage);
          queue.importLegacyScores();
          queue.attachGuestProgress(accountUser.uid);
        });
        refreshGameRecords();
        if (await syncGameRecords() && isCurrentGameAccount()) {
          setCloudSyncStatus('synced');
          setLastCloudSyncAt(Date.now());
          return true;
        }
      } catch {
        // Błąd lokalnego zapisu pozwala ponowić przyłączenie.
      }
    }
    if (isCurrentGameAccount()) setCloudSyncStatus('error');
    return false;
  }, [accountUser, isCurrentGameAccount, refreshGameRecords, syncGameRecords]);

  // Sync theme to documentElement immediately
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    if (state.theme === 'light') {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
    } else {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
    }
  }, [hydrated, state.theme]);

  // Sync sound engine enabled flag
  useEffect(() => {
    if (hydrated) soundEngine.setEnabled(state.sfxEnabled);
  }, [hydrated, state.sfxEnabled]);

  // Save debounced on state change + flush on visibilitychange
  useEffect(() => {
    if (!hydrated) return;
    appStateRepository.saveDebounced(state, () => {
      pushToast(
        'Pamięć przeglądarki jest pełna — postęp działa w bieżącej sesji.',
        'warning'
      );
    });
  }, [state, hydrated, pushToast]);

  useEffect(() => {
    const handleVis = () => {
      if (document.visibilityState === 'hidden') {
        appStateRepository.flush();
      }
    };
    const flush = () => appStateRepository.flush();
    document.addEventListener('visibilitychange', handleVis);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', handleVis);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  // Periodic 1s timer to update heart regeneration countdown and auto-grant hearts
  useEffect(() => {
    if (!hydrated) return;
    const interval = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      const cur = stateRef.current;
      const today = getWarsawPlayerDay(new Date(now));
      if (cur.currentPlayerDay !== today) {
        const day = updateStudyDay(cur, today);
        setState((previous) => updateStudyDay(previous, today).state);
        if (day.shieldsConsumed > 0) pushToast('Tarcza serii ochroniła Twój postęp.', 'info');
      }
      if (cur.hearts < MAX_HEARTS && cur.heartRefillAnchorAt !== null) {
        const rec = reconcileHearts(cur.hearts, cur.heartRefillAnchorAt, now);
        if (rec.restoredCount > 0) {
          setState((prev) => ({
            ...prev,
            hearts: rec.hearts,
            heartRefillAnchorAt: rec.heartRefillAnchorAt,
          }));
          setHeartEventTick({ type: 'restore', tick: now });
          soundEngine.play('heartRestore');
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [hydrated, pushToast]);

  const secondsToNextHeart = useMemo(() => {
    if (state.hearts >= MAX_HEARTS || state.heartRefillAnchorAt === null) {
      return null;
    }
    const elapsed = Math.max(0, nowTick - state.heartRefillAnchorAt);
    const remainingMs = Math.max(0, HEART_REFILL_INTERVAL_MS - elapsed);
    return Math.ceil(remainingMs / 1000);
  }, [state.hearts, state.heartRefillAnchorAt, nowTick]);

  const setActiveTab = useCallback(
    (tab: NavTabId, section: 'profile' | 'shop' = 'profile') => {
      playSound('tabSwitch');
      setActiveTabState(tab);
      if (tab === 'profile') setProfileSection(section);
      if (tab === 'exam') {
        setFormulasOpen(false);
      }
      setLessonViewStage('none');
    },
    [playSound]
  );

  // Remember to close FormulasBottomSheet when switching away from Math (AC-G4)
  const setSubject = useCallback(
    (subject: SubjectId) => {
      playSound('tap');
      if (subject !== 'math') {
        setFormulasOpen(false);
      }
      setState((prev) => ({
        ...prev,
        activeSubject: subject,
      }));
    },
    [playSound]
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      playSound('tap');
      setState((prev) => ({ ...prev, theme }));
    },
    [playSound]
  );

  const setSfxEnabled = useCallback((enabled: boolean) => {
    soundEngine.setEnabled(enabled);
    if (enabled) {
      soundEngine.play('tap');
    }
    setState((prev) => ({ ...prev, sfxEnabled: enabled }));
  }, []);

  const updateProfileSettings = useCallback(
    (params: { nickname?: string; dailyGoalMinutes?: DailyGoalMinutes }) => {
      if (params.nickname !== undefined) {
        const v = validateNickname(params.nickname);
        if (!v.valid) {
          return { ok: false, error: v.error };
        }
        setState((prev) => ({
          ...prev,
          nickname: v.trimmed,
          dailyGoalMinutes: params.dailyGoalMinutes ?? prev.dailyGoalMinutes,
        }));
        pushToast('Zapisano ustawienia profilu!', 'success');
        return { ok: true };
      }
      if (params.dailyGoalMinutes !== undefined) {
        setState((prev) => ({
          ...prev,
          dailyGoalMinutes: params.dailyGoalMinutes!,
        }));
        pushToast('Zmieniono dzienny cel nauki!', 'success');
      }
      return { ok: true };
    },
    [pushToast]
  );

  const setStudyReminder = useCallback((studyReminder: AppState['studyReminder']) => {
    setState((previous) => ({ ...previous, studyReminder }));
  }, []);

  const completeOnboarding = useCallback(
    (params: {
      nickname: string;
      studyStage: StudyStageId;
      activeSubject: SubjectId;
      dailyGoalMinutes: DailyGoalMinutes;
      starterColor: LumiLoadout['colorScheme'];
      startFirstLesson: boolean;
      audience: NonNullable<AppState['onboardingAudience']>;
      studyReminder: AppState['studyReminder'];
      ageBracket?: AgeBracket;
      preferredSubjects?: SubjectId[];
      openTab?: NavTabId;
    }) => {
      const v = validateNickname(params.nickname);
      const safeNick = v.valid ? v.trimmed : 'BłyskLogiki';
      const today = getWarsawPlayerDay();

      setState((prev) => ({
        ...prev,
        onboardingCompleted: true,
        onboardingAudience: params.audience,
        studyReminder: params.studyReminder,
        nickname: safeNick,
        studyStage: params.studyStage,
        activeSubject: params.startFirstLesson ? 'math' : params.activeSubject,
        ...(params.ageBracket !== undefined ? { ageBracket: params.ageBracket } : {}),
        preferredSubjects:
          params.preferredSubjects ?? prev.preferredSubjects ?? ['math', 'polish', 'english'],
        dailyGoalMinutes: params.dailyGoalMinutes,
        coins: 120,
        hearts: MAX_HEARTS,
        heartRefillAnchorAt: null,
        xp: 0,
        achievedRankIds: ['novice'],
        streakShields: 0,
        currentPlayerDay: today,
        dailyChallenges: generateDailyChallengesForDay(today),
        loadout: {
          ...prev.loadout,
          colorScheme: params.starterColor,
        },
      }));

      playSound('purchase');

      if (params.startFirstLesson) {
        setActiveTabState('learn');
        setSelectedLessonId(MATH_LESSON_1_1.id);
        setLessonViewStage('theory');
      } else {
        setActiveTabState(
          params.openTab ?? (params.activeSubject !== 'math' ? 'learn' : 'start')
        );
        setLessonViewStage('none');
      }
    },
    [playSound]
  );

  const setAgeBracket = useCallback((bracket: AgeBracket) => {
    setState((prev) => ({ ...prev, ageBracket: bracket }));
  }, []);

  const recordLegalConsent = useCallback((consent: LegalConsentRecord) => {
    setState((prev) => ({
      ...prev,
      ageBracket: consent.ageBracket,
      legalConsent: consent,
    }));
  }, []);


  const canOpenLesson = useCallback((lessonId: string) => {
    if (isLessonFreeToOpen(lessonId)) return true;
    const currentUser = getFirebaseAuthClient()?.currentUser;
    return Boolean(currentUser && !currentUser.isAnonymous);
  }, []);

  const openLessonTheory = useCallback((lessonId?: string, review = false) => {
    const cur = stateRef.current;
    const lesson = lessonId
      ? contentRegistry.getLessonById(lessonId)
      : contentRegistry.getRecommendedLesson(cur, cur.activeSubject);
    if (!lesson) return;
    if (!canOpenLesson(lesson.id)) {
      setLessonAccountRequest({ lessonId: lesson.id, action: 'theory', review });
      return;
    }
    playSound('tap');
    setSelectedLessonId(lesson.id);
    setState((prev) => ({
      ...prev,
      activeSubject: lesson.subjectId,
      openTheory: { lessonId: lesson.id, review },
      taskSessionPaused: true,
      theoryCards: {
        ...prev.theoryCards,
        [lesson.id]: prev.theoryCards?.[lesson.id] ?? lesson.theory[0]?.id ?? 'essence',
      },
    }));
    setLessonViewStage('theory');
  }, [canOpenLesson, playSound]);

  const saveTheoryCard = useCallback((lessonId: string, cardId: BentoTheoryCard['id']) => {
    setState((previous) => ({
      ...previous,
      theoryCards: { ...previous.theoryCards, [lessonId]: cardId },
    }));
  }, []);

  const closeLessonTheory = useCallback((completed = false) => {
    setState((previous) => {
      const theoryCards = { ...previous.theoryCards };
      if (completed && previous.openTheory) delete theoryCards[previous.openTheory.lessonId];
      return { ...previous, openTheory: undefined, theoryCards };
    });
    setLessonViewStage('none');
  }, []);

  const saveTaskDraft = useCallback((sessionId: string, draft: ActiveTaskSession['draft']) => {
    setState((previous) => {
      const session = previous.activeSession;
      if (!session || session.sessionId !== sessionId || !draft ||
          session.taskIds[session.currentIndex] !== draft.taskId || session.answers[draft.taskId]) return previous;
      return { ...previous, activeSession: { ...session, draft } };
    });
  }, []);

  const startLessonTasks = useCallback((lessonId?: string): boolean => {
    const current = stateRef.current;
    const lesson = lessonId
      ? contentRegistry.getLessonById(lessonId)
      : contentRegistry.getRecommendedLesson(current, current.activeSubject);
    if (!lesson) return false;
    if (!canOpenLesson(lesson.id)) {
      setLessonAccountRequest({ lessonId: lesson.id, action: 'tasks' });
      return false;
    }
    if (!isLessonFreeToOpen(lesson.id) && isSessionBlockedByHearts(current.hearts)) {
      playSound('wrong');
      setRescueModalOpen(true);
      return false;
    }

    if (current.activeSession && current.activeSession.source !== 'lesson') {
      void saveLessonDraftPhoto(current.activeSession.sessionId, null).catch(() => {});
    }
    const savedAttempt = getLessonAttempt(current, lesson.id);
    const nextIndex = savedAttempt?.taskIds.findIndex((taskId) => !savedAttempt.answers[taskId]) ?? 0;
    const nextSession: ActiveTaskSession = savedAttempt
      ? {
          ...savedAttempt,
          currentIndex: savedAttempt.interruptedByZeroHearts && nextIndex >= 0 ? nextIndex : savedAttempt.currentIndex,
          interruptedByZeroHearts: false,
        }
      : {
          sessionId: 'sess-lesson-' + Date.now(),
          source: 'lesson',
          contentId: lesson.id,
          subjectId: lesson.subjectId,
          title: lesson.title,
          taskIds: selectMicroLessonTaskIds(lesson.tasks, current),
          currentIndex: 0,
          answers: {},
          comboCount: 0,
          lastAnsweredAt: null,
          interruptedByZeroHearts: false,
        };

    playSound('tap');
    setSelectedLessonId(lesson.id);
    setState((previous) => {
      const theoryCards = { ...previous.theoryCards };
      delete theoryCards[lesson.id];
      return {
        ...previous,
        activeSubject: lesson.subjectId,
        openTheory: undefined,
        taskSessionPaused: false,
        theoryCards,
        pausedLessonSession: undefined,
        pausedLessons: parkActiveLesson(previous, lesson.id),
        activeSession: nextSession,
      };
    });
    setLessonViewStage('tasks');
    return true;
  }, [canOpenLesson, playSound]);

  const dismissLessonAccount = useCallback(() => setLessonAccountRequest(null), []);
  const continueAfterSignIn = useCallback(() => {
    if (!lessonAccountRequest) return;
    const { lessonId, action, review } = lessonAccountRequest;
    if (action === 'tasks') startLessonTasks(lessonId);
    else openLessonTheory(lessonId, review);
  }, [lessonAccountRequest, openLessonTheory, startLessonTasks]);

  const startPracticeSession = useCallback(
    (
      source: 'saved' | 'bank' | 'rescue',
      filterSubject: SubjectId | 'all' = 'all',
      reviewTaskIds?: readonly string[],
      reviewLessonId?: string
    ): boolean => {
      const cur = stateRef.current;

      if (source !== 'rescue' && isSessionBlockedByHearts(cur.hearts)) {
        playSound('wrong');
        setRescueModalOpen(true);
        return false;
      }

      if (
        source === 'rescue' &&
        cur.rescueMissionsCompletedToday >= MAX_FREE_RESCUE_PER_DAY
      ) {
        pushToast('Wykorzystano 3/3 darmowe misje dzisiaj — wróć jutro!', 'warning');
        return false;
      }

      // Deduplicate taskIds by taskId + subjectId
      const seenKeys = new Set<string>();
      const taskIds: string[] = [];

      const addEntries = (
        entries: Array<{ key: string; taskId: string; subjectId: SubjectId }>
      ) => {
        for (const entry of entries) {
          if (filterSubject !== 'all' && entry.subjectId !== filterSubject) {
            continue;
          }
          if (!seenKeys.has(entry.key) && contentRegistry.getTaskById(entry.taskId)) {
            seenKeys.add(entry.key);
            taskIds.push(entry.taskId);
          }
        }
      };

      if (reviewLessonId && cur.activeSession?.reviewLessonId === reviewLessonId) {
        setState((previous) => ({ ...previous, taskSessionPaused: false }));
        setLessonViewStage('tasks');
        return true;
      }

      if (reviewTaskIds) {
        taskIds.push(...new Set(reviewTaskIds.filter((id) => Boolean(contentRegistry.getTaskById(id)))));
      } else if (source === 'saved') {
        addEntries(cur.savedTasks);
      } else if (source === 'bank') {
        addEntries(cur.mistakeBank);
      } else {
        taskIds.push(...getRescueTaskIds(cur, filterSubject));
      }

      if (taskIds.length === 0) {
        pushToast(
          'Brak zadań w Banku Błędów lub Zapisanych do uruchomienia sesji powtórkowej.',
          'info'
        );
        return false;
      }

      playSound('tap');
      setRescueModalOpen(false);

      const titleMap: Record<'saved' | 'bank' | 'rescue', string> = {
        saved: 'Powtórka: Zapisane zadania',
        bank: reviewLessonId ? 'Powtórka po lekcji' : 'Powtórka: Bank błędów',
        rescue: 'Misja Ratunkowa (+1 Serce za 2 poprawne)',
      };

      if (cur.activeSession && cur.activeSession.source !== 'lesson') {
        void saveLessonDraftPhoto(cur.activeSession.sessionId, null).catch(() => {});
      }
      const newSession: ActiveTaskSession = {
        sessionId: `sess-${source}-${Date.now()}`,
        source,
        contentId: `practice:${source}`,
        subjectId: contentRegistry.getTaskById(taskIds[0])?.subjectId ?? cur.activeSubject,
        title: titleMap[source],
        reviewLessonId,
        taskIds,
        currentIndex: 0,
        answers: {},
        comboCount: 0,
        lastAnsweredAt: null,
        interruptedByZeroHearts: false,
      };

      setState((prev) => ({
        ...prev,
        pausedLessonSession: undefined,
        pausedLessons: parkActiveLesson(prev),
        openTheory: undefined,
        taskSessionPaused: false,
        activeSession: newSession,
      }));
      setLessonViewStage('tasks');
      return true;
    },
    [playSound, pushToast]
  );

  /**
   * Single unified order of events after checking a task (Master Spec Section 6.5 Step C.5):
   * 1. evaluate outcome
   * 2. subtract heart (if wrong)
   * 3. update combo (with 90s expiration check in lesson/practice)
   * 4. calculate XP
   * 5. update daily challenges & daily goal progress
   * 6. add to Mistake Bank (if wrong) or increment correctStreak (if bank/rescue)
   */
  const submitSessionTaskAnswer = useCallback(
    (params: {
      sessionId: string;
      taskId: string;
      userAnswer: string;
      outcome: TaskEvalOutcome;
      hintsUsed: number;
      aiScore?: 0 | 1 | 2;
      aiFeedback?: string;
      reviewRequested?: boolean;
      matchedKeywords?: string[];
    }) => {
      const cur = stateRef.current;
      const session = cur.activeSession;
      const task = contentRegistry.getTaskById(params.taskId);
      const nowMs = Date.now();

      if (!session || session.sessionId !== params.sessionId || session.taskIds[session.currentIndex] !== params.taskId || session.answers[params.taskId] || !task) {
        return {
          xpAwarded: 0,
          newComboCount: 0,
          zeroHeartsReached: false,
          rescueHeartJustEarned: false,
        };
      }

      if (task.type === 'open') void saveLessonDraftPhoto(session.sessionId, null).catch(() => {});

      const isPractice =
        session.source === 'saved' ||
        session.source === 'bank' ||
        session.source === 'rescue';

      // Check 90s combo timeout before applying new outcome
      let baseCombo = session.comboCount;
      if (
        session.lastAnsweredAt !== null &&
        nowMs - session.lastAnsweredAt >= 90_000
      ) {
        baseCombo = 0;
      }

      // 2. Heart loss on 'wrong' (never on 'partial' 1/2!)
      let nextHearts = cur.hearts;
      let nextHeartAnchor = cur.heartRefillAnchorAt;
      if (params.outcome === 'wrong') {
        const loss = applyHeartLoss(cur.hearts, cur.heartRefillAnchorAt, nowMs);
        nextHearts = loss.hearts;
        nextHeartAnchor = loss.heartRefillAnchorAt;
      }

      // 3. Combo update: 'correct' -> +1, 'partial' (1/2) -> unchanged, 'wrong' -> 0
      let nextCombo = baseCombo;
      if (params.outcome === 'correct') {
        nextCombo = baseCombo + 1;
      } else if (params.outcome === 'wrong') {
        nextCombo = 0;
      }

      // 4. XP calculation
      const xpAwarded = calculateTaskXp({
        type: task.type,
        outcome: params.outcome,
        openScore: params.aiScore,
        hintsUsed: params.hintsUsed,
        comboCountAfterAnswer: nextCombo,
        source: session.source,
      });

      // Audio feedback
      if (params.outcome === 'correct' || params.outcome === 'partial') {
        playSound('correct', { comboCount: Math.max(1, nextCombo) });
        if (nextCombo === 3 || nextCombo === 5 || nextCombo === 8) {
          setTimeout(() => playSound('comboUp'), 140);
        }
      } else if (params.outcome === 'wrong') {
        playSound('wrong');
        setTimeout(() => playSound('heartLoss'), 90);
        setHeartEventTick({ type: 'loss', tick: nowMs });
      }

      // 5 & 6. Update Mistake Bank & Rescue Mission progress
      const mistakeKey = `${task.id}:${task.subjectId}`;
      let nextMistakeBank = [...cur.mistakeBank];
      let nextRescueProgress = cur.rescueMissionCurrentProgress;
      let nextRescueCompletedToday = cur.rescueMissionsCompletedToday;
      let nextRescueCountedIds = [...cur.rescueMissionCountedTaskIds];
      let rescueHeartJustEarned = false;

      if (params.outcome === 'wrong') {
        const existingIdx = nextMistakeBank.findIndex((m) => m.key === mistakeKey);
        if (existingIdx >= 0) {
          nextMistakeBank[existingIdx] = {
            ...nextMistakeBank[existingIdx],
            correctStreak: 0,
            lastMistakeAt: nowMs,
          };
        } else {
          nextMistakeBank.unshift({
            key: mistakeKey,
            taskId: task.id,
            subjectId: task.subjectId,
            correctStreak: 0,
            lastMistakeAt: nowMs,
          });
          if (nextMistakeBank.length > MAX_VAULT_FIFO_SIZE) {
            nextMistakeBank = nextMistakeBank
              .sort((a, b) => b.lastMistakeAt - a.lastMistakeAt)
              .slice(0, MAX_VAULT_FIFO_SIZE);
          }
        }
      } else if (
        params.outcome === 'correct' &&
        (session.source === 'bank' || session.source === 'rescue')
      ) {
        // Increment correctStreak in Mistake Bank; remove at 2/2 (AC-P3)
        const existingIdx = nextMistakeBank.findIndex((m) => m.key === mistakeKey);
        if (existingIdx >= 0) {
          const newStreak = nextMistakeBank[existingIdx].correctStreak + 1;
          if (newStreak >= 2) {
            nextMistakeBank.splice(existingIdx, 1);
          } else {
            nextMistakeBank[existingIdx] = {
              ...nextMistakeBank[existingIdx],
              correctStreak: newStreak,
            };
          }
        }
      }

      // Rescue mission progress (persists per playerDay, deduplicated by taskId within current mission)
      if (
        params.outcome === 'correct' &&
        (session.source === 'rescue' || session.source === 'bank') &&
        nextRescueCompletedToday < MAX_FREE_RESCUE_PER_DAY &&
        nextHearts < MAX_HEARTS &&
        !nextRescueCountedIds.includes(task.id)
      ) {
        nextRescueCountedIds.push(task.id);
        nextRescueProgress += 1;
        if (nextRescueProgress >= 2) {
          nextRescueProgress = 0;
          nextRescueCountedIds = [];
          nextRescueCompletedToday += 1;
          nextHearts = Math.min(MAX_HEARTS, nextHearts + 1);
          if (nextHearts >= MAX_HEARTS) {
            nextHeartAnchor = null;
          }
          rescueHeartJustEarned = true;
          setHeartEventTick({ type: 'restore', tick: nowMs });
          setTimeout(() => playSound('heartRestore'), 200);
          pushToast('Misja Ratunkowa ukończona! Odzyskano +1 Serce!', 'success');
        }
      }

      const isFreeLesson = session.source === 'lesson' && isLessonFreeToOpen(session.contentId);
      const zeroHeartsReached =
        !isFreeLesson && params.outcome === 'wrong' && isSessionBlockedByHearts(nextHearts) && session.source !== 'rescue';

      // Accuracy stats (excluding practice sessions, per Section 6.3.2)
      let addPointsEarned = 0;
      let addPointsPossible = 0;
      if (!isPractice && params.outcome !== 'ungraded') {
        if (task.type === 'open') {
          addPointsEarned = params.aiScore ?? 0;
          addPointsPossible = 2;
        } else {
          addPointsEarned = params.outcome === 'correct' ? 1 : 0;
          addPointsPossible = 1;
        }
      }

      // Update Daily Challenges
      const updatedSessionAnswers = {
        ...session.answers,
        [task.id]: {
          userAnswer: params.userAnswer,
          outcome: params.outcome,
          xpAwarded,
          hintsUsed: params.hintsUsed,
          aiScore: params.aiScore,
          aiFeedback: params.aiFeedback,
          matchedKeywords: params.matchedKeywords,
          reviewRequested: params.reviewRequested,
        },
      };

      const practiceCorrectCount = isPractice
        ? Object.values(updatedSessionAnswers).length
        : 0;

      const nextChallenges = cur.dailyChallenges.map((ch) => {
        if (ch.kind === 'sprint_5_in_row') {
          return {
            ...ch,
            current: Math.min(ch.target, Math.max(ch.current, nextCombo)),
          };
        }
        if (
          ch.kind === 'open_task_ai' &&
          task.type === 'open' &&
          (params.outcome === 'correct' || params.outcome === 'partial')
        ) {
          return {
            ...ch,
            current: Math.min(ch.target, ch.current + 1),
          };
        }
        if (ch.kind === 'practice_3_tasks' && isPractice) {
          return {
            ...ch,
            current: Math.min(
              ch.target,
              Math.max(ch.current, practiceCorrectCount)
            ),
          };
        }
        return ch;
      });

      setState((prev) => ({
        ...prev,
        hearts: nextHearts,
        heartRefillAnchorAt: nextHeartAnchor,
        bestCombo: Math.max(prev.bestCombo, nextCombo),
        totalTasksSolved: prev.totalTasksSolved + 1,
        accuracyPointsEarned: prev.accuracyPointsEarned + addPointsEarned,
        accuracyPointsPossible: prev.accuracyPointsPossible + addPointsPossible,
        dailyTasksChecked: prev.dailyTasksChecked + 1,
        dailyChallenges: nextChallenges,
        mistakeBank: nextMistakeBank,
        rescueMissionCurrentProgress: nextRescueProgress,
        rescueMissionsCompletedToday: nextRescueCompletedToday,
        rescueMissionCountedTaskIds: nextRescueCountedIds,
        activeSession: prev.activeSession
          ? {
              ...prev.activeSession,
              answers: updatedSessionAnswers,
              draft: undefined,
              comboCount: nextCombo,
              lastAnsweredAt: nowMs,
              interruptedByZeroHearts: zeroHeartsReached,
            }
          : null,
      }));

      return {
        xpAwarded,
        newComboCount: nextCombo,
        zeroHeartsReached,
        rescueHeartJustEarned,
      };
    },
    [playSound, pushToast]
  );

  const advanceSessionTaskOrFinish = useCallback(() => {
    const cur = stateRef.current;
    const session = cur.activeSession;
    if (!session) return;

    playSound('tap');

    // If hearts ran out mid-session, stay in interrupted view
    if (session.interruptedByZeroHearts && isSessionBlockedByHearts(cur.hearts)) {
      return;
    }

    const nextIdx = session.currentIndex + 1;
    if (nextIdx < session.taskIds.length) {
      setState((prev) => ({
        ...prev,
        activeSession: prev.activeSession
          ? {
              ...prev.activeSession,
              currentIndex: nextIdx,
            }
          : null,
      }));
      return;
    }

    // All tasks in session completed!
    const answersList = Object.values(session.answers);
    const rawSessionXp = answersList.reduce((acc, a) => acc + a.xpAwarded, 0);
    const correctCount = answersList.filter(
      (answer) => answer.outcome === 'correct'
    ).length;
    const totalCount = session.taskIds.length;
    let pointsEarned = 0;
    let pointsPossible = 0;
    for (const taskId of session.taskIds) {
      const answer = session.answers[taskId];
      if (answer?.outcome === 'ungraded') continue;
      const isOpen = contentRegistry.getTaskById(taskId)?.type === 'open';
      pointsPossible += isOpen ? 2 : 1;
      pointsEarned += isOpen ? (answer?.aiScore ?? 0) : Number(answer?.outcome === 'correct');
    }
    const accuracyPercent = pointsPossible ? Math.round((pointsEarned / pointsPossible) * 100) : 0;

    const today = getWarsawPlayerDay();
    const isLesson = session.source === 'lesson';

    let coinsAwarded = 0;
    let xpAwarded = rawSessionXp;
    let isRepeatToday = false;
    let updatedLedger = cur.rewardLedger;
    let streakUpdate = {
      streakDays: cur.streakDays,
      lastCompletedPlayerDay: cur.lastCompletedPlayerDay,
      streakShields: cur.streakShields,
      shieldsConsumed: 0,
      milestoneBonusCoins: 0,
      claimedStreakMilestones: cur.claimedStreakMilestones,
    };

    if (isLesson) {
      const rewardRes = computeCompletionRewards({
        playerDay: today,
        contentId: session.contentId,
        baseCoins: contentRegistry.getLessonById(session.contentId)?.rewardCoins ?? MATH_LESSON_1_1.rewardCoins,
        rawSessionXp,
        rewardLedger: cur.rewardLedger,
      });
      coinsAwarded = rewardRes.coinsAwarded;
      xpAwarded = rewardRes.xpAwarded;
      isRepeatToday = rewardRes.isRepeatToday;
      updatedLedger = rewardRes.updatedLedger;

      const dayRec = recordDayCompletion({
        today,
        lastCompletedPlayerDay: cur.lastCompletedPlayerDay,
        streakDays: cur.streakDays,
        streakShields: cur.streakShields,
        claimedStreakMilestones: cur.claimedStreakMilestones,
      });
      streakUpdate = {
        ...dayRec,
      };
    }

    const totalNewXp = cur.xp + xpAwarded;
    const totalNewCoins =
      cur.coins + coinsAwarded + streakUpdate.milestoneBonusCoins;

    const rankCheck = detectNewRankUp(totalNewXp, cur.achievedRankIds);
    if (rankCheck.newlyUnlockedRank) {
      setTimeout(() => {
        setRankUpModalRank(rankCheck.newlyUnlockedRank);
        playSound('rankUp');
      }, 650);
    } else if (coinsAwarded > 0) {
      playSound('coin');
    }

    const nextChallenges = cur.dailyChallenges.map((ch) => {
      if (isLesson && ch.kind === 'complete_lesson') {
        return { ...ch, current: Math.min(ch.target, ch.current + 1) };
      }
      return ch;
    });

    const completedIds =
      isLesson && !cur.completedLessonIds.includes(session.contentId)
        ? [...cur.completedLessonIds, session.contentId]
        : cur.completedLessonIds;

    const reviewTaskIds = session.taskIds.filter((id) => {
      const answer = session.answers[id];
      return answer && (answer.outcome === 'wrong' || answer.outcome === 'partial' || answer.reviewRequested);
    });
    const ungradedCount = answersList.filter((answer) => answer.outcome === 'ungraded').length;
    setLastSessionSummary({
      source: session.source,
      contentId: session.contentId,
      reviewTaskIds,
      reviewLessonId: session.reviewLessonId,
      ungradedCount,
      title: session.title,
      xpEarned: xpAwarded,
      coinsEarned: coinsAwarded,
      accuracyPercent,
      correctCount,
      totalCount,
      isRepeatToday,
      masteredMistakesCount:
        session.source === 'bank' || session.source === 'rescue'
          ? correctCount
          : 0,
      rescueHeartEarned: false,
      streakMilestoneCoins: streakUpdate.milestoneBonusCoins,
    });

    setState((prev) => ({
      ...prev,
      xp: totalNewXp,
      coins: totalNewCoins,
      achievedRankIds: rankCheck.updatedAchievedRankIds,
      streakDays: streakUpdate.streakDays,
      lastCompletedPlayerDay: streakUpdate.lastCompletedPlayerDay,
      streakShields: streakUpdate.streakShields,
      claimedStreakMilestones: streakUpdate.claimedStreakMilestones,
      dailyLessonsCompleted: isLesson
        ? prev.dailyLessonsCompleted + 1
        : prev.dailyLessonsCompleted,
      dailyChallenges: nextChallenges,
      completedLessonIds: completedIds,
      lessonReviewTasks: isLesson
        ? { ...prev.lessonReviewTasks, [session.contentId]: reviewTaskIds }
        : session.reviewLessonId
          ? { ...prev.lessonReviewTasks, [session.reviewLessonId]: reviewTaskIds }
          : prev.lessonReviewTasks,
      rewardLedger: updatedLedger,
      activeSession: null,
    }));

    setLessonViewStage('summary');
  }, [playSound]);

  const resumeActiveTasks = useCallback(() => {
    const { activeSession, hearts } = stateRef.current;
    if (!activeSession || isSessionBlockedByHearts(hearts)) return;
    if (activeSession.source === 'lesson') {
      startLessonTasks(activeSession.contentId);
      return;
    }
    const nextIndex = activeSession.taskIds.findIndex((id) => !activeSession.answers[id]);
    setState((previous) => ({
      ...previous,
      taskSessionPaused: false,
      activeSession: {
        ...activeSession,
        currentIndex: nextIndex >= 0 ? nextIndex : activeSession.taskIds.length - 1,
        interruptedByZeroHearts: false,
      },
    }));
    setLessonViewStage('tasks');
  }, [startLessonTasks]);

  const abortActiveSession = useCallback(() => {
    playSound('tap');
    setState((previous) => ({ ...previous, taskSessionPaused: true }));
    setLessonViewStage('none');
  }, [playSound]);

  const clearSessionSummary = useCallback(() => {
    playSound('tap');
    setLastSessionSummary(null);
    setLessonViewStage('none');
  }, [playSound]);

  const toggleTaskSaved = useCallback(
    (taskId: string, subjectId: SubjectId = 'math') => {
      const cur = stateRef.current;
      const key = `${taskId}:${subjectId}`;
      const nowMs = Date.now();
      const existingIdx = cur.savedTasks.findIndex((s) => s.key === key);

      playSound('bookmark');

      let nextSaved = [...cur.savedTasks];
      let alreadyExisted = false;

      if (existingIdx >= 0) {
        alreadyExisted = true;
        nextSaved[existingIdx] = {
          ...nextSaved[existingIdx],
          savedAt: nowMs,
        };
        nextSaved.sort((a, b) => b.savedAt - a.savedAt);
        pushToast('Już zapisane — zaktualizowano czas zapisu.', 'info');
      } else {
        nextSaved.unshift({
          key,
          taskId,
          subjectId,
          savedAt: nowMs,
        });
        if (nextSaved.length > MAX_VAULT_FIFO_SIZE) {
          nextSaved = nextSaved
            .sort((a, b) => b.savedAt - a.savedAt)
            .slice(0, MAX_VAULT_FIFO_SIZE);
          pushToast(
            'Osiągnięto limit 200 zapisanych zadań — usunięto najstarszy wpis.',
            'info'
          );
        } else {
          pushToast('Zapisano do powtórek!', 'success');
        }
      }

      const nextChallenges = cur.dailyChallenges.map((ch) => {
        if (ch.kind === 'save_task') {
          return { ...ch, current: Math.min(ch.target, ch.current + 1) };
        }
        return ch;
      });

      setState((prev) => ({
        ...prev,
        savedTasks: nextSaved,
        dailyChallenges: nextChallenges,
      }));

      return { saved: true, alreadyExisted };
    },
    [playSound, pushToast]
  );

  const removeSavedTask = useCallback(
    (key: string) => {
      playSound('tap');
      setState((prev) => ({
        ...prev,
        savedTasks: prev.savedTasks.filter((s) => s.key !== key),
      }));
      pushToast('Usunięto zadanie z zapisanych.', 'info');
    },
    [playSound, pushToast]
  );

  const claimDailyChallenge = useCallback(
    (challengeId: string): boolean => {
      const cur = stateRef.current;
      const target = cur.dailyChallenges.find(
        (c) => c.challengeId === challengeId
      );
      if (!target || target.claimed || target.current < target.target) {
        return false;
      }

      // Hard limit: max 45 coins from daily challenges per playerDay (AC-D2)
      const alreadyClaimedCount = cur.dailyChallenges.filter((c) => c.claimed).length;
      if (alreadyClaimedCount >= 3) {
        return false;
      }

      if (target.rewardCoins > 0) playSound('coin');
      setState((prev) => ({
        ...prev,
        coins: prev.coins + target.rewardCoins,
        dailyChallenges: prev.dailyChallenges.map((c) =>
          c.challengeId === challengeId ? { ...c, claimed: true } : c
        ),
      }));
      pushToast(`Odebrano +${target.rewardCoins} monet za wyzwanie!`, 'success');
      return true;
    },
    [playSound, pushToast]
  );

  const commitShopPurchase = useCallback(
    (
      type: 'streak_shield' | 'shop_item',
      itemId: string,
      price: number,
      grant: (current: AppState) => AppState,
      revoke: (current: AppState) => AppState,
      successMessage: string,
    ) => {
      if (shopPurchasePendingRef.current) {
        pushToast('Poczekaj na potwierdzenie poprzedniego zakupu.', 'info');
        return false;
      }

      const apply = (current: AppState) => grant({
        ...current,
        coins: Math.max(0, current.coins - price),
      });
      stateRef.current = apply(stateRef.current);
      setState(apply);

      if (!accountUser || accountUser.isAnonymous) {
        pushToast(successMessage, 'success');
        return true;
      }

      const idempotencyKey = Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
        part.toString(16).padStart(8, '0'),
      ).join('');
      const reject = (message: string) => {
        setState((current) => revoke({ ...current, coins: current.coins + price }));
        pushToast(message, 'warning');
      };

      shopPurchasePendingRef.current = true;
      void purchaseItemInCloud({ type, itemId, idempotencyKey })
        .then((result) => {
          if (result.status === 'rejected') {
            reject(result.message);
            return;
          }
          if (result.status === 'confirmed' && result.price !== undefined && result.price !== price) {
            const confirmedPrice = result.price;
            setState((current) => ({
              ...current,
              coins: Math.max(0, current.coins + price - confirmedPrice),
            }));
          }
          pushToast(
            result.status === 'unavailable'
              ? 'Zakup zapisano na tym urządzeniu. Serwer go nie potwierdził.'
              : successMessage,
            result.status === 'unavailable' ? 'info' : 'success',
          );
        })
        .catch(() => reject('Nie udało się zweryfikować zakupu.'))
        .finally(() => {
          shopPurchasePendingRef.current = false;
        });
      return true;
    },
    [accountUser, pushToast]
  );

  const purchaseOrEquipShopItem = useCallback(
    (item: ShopItemDefinition) => {
      const cur = stateRef.current;

      if (item.comingSoon) {
        pushToast(
          'Pakiety Premium będą dostępne w Fazie 2 — w prototypie wszystko zdobywasz za monety z nauki!',
          'info'
        );
        return { ok: false, reason: 'coming_soon' };
      }

      // Booster 1: Streak Shield
      if (item.boosterKind === 'streak_shield') {
        if (cur.streakShields >= MAX_STREAK_SHIELDS) {
          pushToast('Osiągnięto limit 2/2 Tarcz Serii!', 'warning');
          return { ok: false, reason: 'max_shields' };
        }
        if (cur.coins < STREAK_SHIELD_PRICE) {
          const diff = STREAK_SHIELD_PRICE - cur.coins;
          pushToast(
            `Zbierz jeszcze ${diff} monet — nagrody czekają w lekcjach i wyzwaniach`,
            'warning'
          );
          return { ok: false, reason: 'not_enough_coins' };
        }

        const purchased = commitShopPurchase(
          'streak_shield',
          item.id,
          STREAK_SHIELD_PRICE,
          (current) => ({
            ...current,
            streakShields: Math.min(MAX_STREAK_SHIELDS, current.streakShields + 1),
          }),
          (current) => ({ ...current, streakShields: Math.max(0, current.streakShields - 1) }),
          'Kupiono Tarczę Serii! Twoja seria jest chroniona.',
        );
        if (!purchased) return { ok: false, reason: 'purchase_pending' };
        playSound('purchase');
        setShieldBurstTick(Date.now());
        return { ok: true, action: 'purchased' as const };
      }

      // Booster 2: Heart Refill
      if (item.boosterKind === 'heart_refill') {
        if (cur.hearts >= MAX_HEARTS) {
          pushToast('Masz już pełne serca (5/5)!', 'info');
          return { ok: false, reason: 'hearts_full' };
        }
        if (cur.coins < HEART_REFILL_PRICE) {
          const diff = HEART_REFILL_PRICE - cur.coins;
          pushToast(
            `Zbierz jeszcze ${diff} monet — albo odzyskaj serce za darmo w Misji Ratunkowej!`,
            'warning'
          );
          return { ok: false, reason: 'not_enough_coins' };
        }

        playSound('heartRestore');
        setHeartEventTick({ type: 'restore', tick: Date.now() });
        setState((prev) => {
          const nextH = Math.min(MAX_HEARTS, prev.hearts + 1);
          return {
            ...prev,
            coins: Math.max(0, prev.coins - HEART_REFILL_PRICE),
            hearts: nextH,
            heartRefillAnchorAt:
              nextH >= MAX_HEARTS ? null : prev.heartRefillAnchorAt,
          };
        });
        pushToast('Doładowano +1 Serce!', 'success');
        return { ok: true, action: 'purchased' as const };
      }

      // Cosmetic item: check if already owned
      const isOwned = cur.ownedItemIds.includes(item.id);
      if (isOwned) {
        if (item.slot && item.slotValue) {
          playSound('tap');
          setState((prev) => ({
            ...prev,
            loadout: {
              ...prev.loadout,
              [item.slot!]: item.slotValue,
            },
          }));
          pushToast(`Założono: ${item.name}`, 'success');
        }
        return { ok: true, action: 'equipped' as const };
      }

      if (cur.coins < item.price) {
        const diff = item.price - cur.coins;
        pushToast(
          `Zbierz jeszcze ${diff} monet — nagrody czekają w lekcjach i wyzwaniach`,
          'warning'
        );
        return { ok: false, reason: 'not_enough_coins' };
      }

      const { slot, slotValue } = item;
      const purchased = commitShopPurchase(
        'shop_item',
        item.id,
        item.price,
        (current) => ({
          ...current,
          ownedItemIds: [...current.ownedItemIds, item.id],
          loadout: slot && slotValue ? { ...current.loadout, [slot]: slotValue } : current.loadout,
        }),
        (current) => ({
          ...current,
          ownedItemIds: current.ownedItemIds.filter((id) => id !== item.id),
          loadout: slot && slotValue && current.loadout[slot] === slotValue
            ? { ...current.loadout, [slot]: cur.loadout[slot] }
            : current.loadout,
        }),
        `Kupiono i założono: ${item.name}!`,
      );
      if (!purchased) return { ok: false, reason: 'purchase_pending' };
      playSound('purchase');
      return { ok: true, action: 'purchased' as const };
    },
    [commitShopPurchase, playSound, pushToast]
  );

  const buyHeartWithCoins = useCallback((): boolean => {
    if (shopPurchasePendingRef.current) return false;
    const cur = stateRef.current;
    if (cur.hearts >= MAX_HEARTS) {
      pushToast('Serca są już pełne (5/5)!', 'info');
      return false;
    }
    if (cur.coins < HEART_REFILL_PRICE) {
      pushToast(
        `Brakuje ${HEART_REFILL_PRICE - cur.coins} monet — skorzystaj z darmowej Misji Ratunkowej!`,
        'warning'
      );
      return false;
    }
    playSound('heartRestore');
    setHeartEventTick({ type: 'restore', tick: Date.now() });
    setState((prev) => {
      const nextH = Math.min(MAX_HEARTS, prev.hearts + 1);
      return {
        ...prev,
        coins: Math.max(0, prev.coins - HEART_REFILL_PRICE),
        hearts: nextH,
        heartRefillAnchorAt:
          nextH >= MAX_HEARTS ? null : prev.heartRefillAnchorAt,
      };
    });
    pushToast('Odzyskano +1 Serce za 80 monet!', 'success');
    return true;
  }, [playSound, pushToast]);

  const completeMiniExam = useCallback(
    (params: {
      answers: Record<
        string,
        {
          userAnswer: string;
          outcome: TaskEvalOutcome;
          pointsEarned: number;
          pointsMax: number;
          xpEarned: number;
        }
      >;
      sheetId?: string;
      mode?: ExamAttemptMode;
      durationSeconds?: number;
      pendingOpenCount?: number;
    }): ExamAttemptRecord => {
      const cur = stateRef.current;
      const nowMs = Date.now();
      const today = getWarsawPlayerDay(new Date(nowMs));
      const pendingOpenCount = Math.max(0, Math.round(params.pendingOpenCount ?? 0));

      const entries = Object.entries(params.answers);
      let pointsEarned = 0;
      let pointsMax = 0;
      let rawXp = 0;

      let nextMistakeBank = [...cur.mistakeBank];

      for (const [taskId, ans] of entries) {
        pointsEarned += ans.pointsEarned;
        pointsMax += ans.pointsMax;
        rawXp += ans.xpEarned;

        // Only outcome === 'wrong' (0/2 on open, wrong option/number) enters Mistake Bank (AC-X5)
        if (ans.outcome === 'wrong') {
          const task = contentRegistry.getTaskById(taskId);
          if (task) {
            const key = `${task.id}:${task.subjectId}`;
            const idx = nextMistakeBank.findIndex((m) => m.key === key);
            if (idx >= 0) {
              nextMistakeBank[idx] = {
                ...nextMistakeBank[idx],
                correctStreak: 0,
                lastMistakeAt: nowMs,
              };
            } else {
              nextMistakeBank.unshift({
                key,
                taskId: task.id,
                subjectId: task.subjectId,
                correctStreak: 0,
                lastMistakeAt: nowMs,
              });
            }
          }
        }
      }

      if (nextMistakeBank.length > MAX_VAULT_FIFO_SIZE) {
        nextMistakeBank = nextMistakeBank
          .sort((a, b) => b.lastMistakeAt - a.lastMistakeAt)
          .slice(0, MAX_VAULT_FIFO_SIZE);
      }

      const scorePercent =
        pointsMax > 0 ? Math.round((pointsEarned / pointsMax) * 100) : 0;

      const rewardRes = computeCompletionRewards({
        playerDay: today,
        contentId: 'mini-exam:default',
        baseCoins: 40,
        rawSessionXp: rawXp,
        rewardLedger: cur.rewardLedger,
      });

      const dayRec = recordDayCompletion({
        today,
        lastCompletedPlayerDay: cur.lastCompletedPlayerDay,
        streakDays: cur.streakDays,
        streakShields: cur.streakShields,
        claimedStreakMilestones: cur.claimedStreakMilestones,
      });

      const totalNewXp = cur.xp + rewardRes.xpAwarded;
      const totalNewCoins =
        cur.coins + rewardRes.coinsAwarded + dayRec.milestoneBonusCoins;

      const rankCheck = detectNewRankUp(totalNewXp, cur.achievedRankIds);
      if (rankCheck.newlyUnlockedRank) {
        setTimeout(() => {
          setRankUpModalRank(rankCheck.newlyUnlockedRank);
          playSound('rankUp');
        }, 700);
      } else if (rewardRes.coinsAwarded > 0 || dayRec.milestoneBonusCoins > 0) {
        playSound('coin');
      }

      const checkedTasksCount = entries.filter(
        ([, a]) => a.userAnswer.trim().length > 0
      ).length;

      const hasOpenSolved = entries.some(([tid, a]) => {
        const t = contentRegistry.getTaskById(tid);
        return (
          t?.type === 'open' &&
          (a.outcome === 'correct' || a.outcome === 'partial')
        );
      });

      const nextChallenges = cur.dailyChallenges.map((ch) => {
        if (ch.kind === 'complete_mini_exam') {
          return { ...ch, current: Math.min(ch.target, ch.current + 1) };
        }
        if (ch.kind === 'exam_80_percent' && scorePercent >= 80) {
          return { ...ch, current: Math.min(ch.target, ch.current + 1) };
        }
        if (ch.kind === 'open_task_ai' && hasOpenSolved) {
          return { ...ch, current: Math.min(ch.target, ch.current + 1) };
        }
        return ch;
      });

      const record: ExamAttemptRecord = {
        id: 'exam-' + nowMs,
        completedAt: nowMs,
        playerDay: today,
        subjectId: cur.activeSubject,
        scorePercent,
        pointsEarned,
        pointsMax,
        xpEarned: rewardRes.xpAwarded,
        coinsEarned: rewardRes.coinsAwarded,
        ...(params.sheetId ? { sheetId: params.sheetId } : {}),
        ...(params.mode ? { mode: params.mode } : {}),
        ...(typeof params.durationSeconds === 'number'
          ? { durationSeconds: params.durationSeconds }
          : {}),
        ...(pendingOpenCount > 0 ? { pendingOpenCount } : {}),
      };

      const shouldWriteCloudNow = pendingOpenCount === 0;
      examAsyncTrackersRef.current.set(
        record.id,
        createExamAsyncAttemptTracker({
          challengeOpenTaskAiCredited: hasOpenSolved,
          challengeExam80Credited: scorePercent >= 80,
          cloudRecorded: shouldWriteCloudNow,
          isRepeatToday: rewardRes.isRepeatToday,
        })
      );

      const nextExamState: AppState = {
        ...cur,
        xp: totalNewXp,
        coins: totalNewCoins,
        achievedRankIds: rankCheck.updatedAchievedRankIds,
        streakDays: dayRec.streakDays,
        lastCompletedPlayerDay: dayRec.lastCompletedPlayerDay,
        streakShields: dayRec.streakShields,
        claimedStreakMilestones: dayRec.claimedStreakMilestones,
        totalTasksSolved: cur.totalTasksSolved + entries.length,
        accuracyPointsEarned: cur.accuracyPointsEarned + pointsEarned,
        accuracyPointsPossible: cur.accuracyPointsPossible + pointsMax,
        dailyTasksChecked: cur.dailyTasksChecked + Math.max(1, checkedTasksCount),
        dailyChallenges: nextChallenges,
        mistakeBank: nextMistakeBank,
        rewardLedger: rewardRes.updatedLedger,
        examHistory: [record, ...cur.examHistory].slice(0, 30),
      };
      stateRef.current = nextExamState;

      setState((prev) => ({
        ...prev,
        xp: totalNewXp,
        coins: totalNewCoins,
        achievedRankIds: rankCheck.updatedAchievedRankIds,
        streakDays: dayRec.streakDays,
        lastCompletedPlayerDay: dayRec.lastCompletedPlayerDay,
        streakShields: dayRec.streakShields,
        claimedStreakMilestones: dayRec.claimedStreakMilestones,
        totalTasksSolved: prev.totalTasksSolved + entries.length,
        accuracyPointsEarned: prev.accuracyPointsEarned + pointsEarned,
        accuracyPointsPossible: prev.accuracyPointsPossible + pointsMax,
        dailyTasksChecked: prev.dailyTasksChecked + Math.max(1, checkedTasksCount),
        dailyChallenges: nextChallenges,
        mistakeBank: nextMistakeBank,
        rewardLedger: rewardRes.updatedLedger,
        examHistory: [record, ...prev.examHistory].slice(0, 30),
      }));

      // Append-only w Firestore (`allow update: if false`): zapisujemy od razu tylko,
      // gdy podejście nie ma oczekujących zadań otwartych do sprawdzenia w tle.
      if (shouldWriteCloudNow) {
        const currentAuthUser = getFirebaseAuthClient()?.currentUser;
        if (currentAuthUser && !currentAuthUser.isAnonymous) {
          void recordExamAttemptInCloud(currentAuthUser, record);
        }
      }

      return record;
    },
    [playSound]
  );

  const applyAsyncOpenTaskEvaluation = useCallback(
    (result: GradedOpenTaskResult): ExamAttemptRecord | null => {
      const nowMs = Date.now();
      const trackerBefore =
        examAsyncTrackersRef.current.get(result.attemptId) ??
        createExamAsyncAttemptTracker({
          challengeOpenTaskAiCredited: false,
          challengeExam80Credited: false,
          cloudRecorded: false,
          isRepeatToday: false,
        });

      const outcome = applyAsyncOpenEvaluationToState(
        stateRef.current,
        result,
        trackerBefore,
        nowMs
      );

      if (!outcome.newlyApplied || !outcome.updatedAttempt) {
        return null;
      }

      examAsyncTrackersRef.current.set(result.attemptId, outcome.nextTracker);
      stateRef.current = outcome.nextState;

      // Funkcyjny updater używa niemutowanego `trackerBefore` (bezpieczne w React StrictMode).
      setState((prev) =>
        applyAsyncOpenEvaluationToState(prev, result, trackerBefore, nowMs).nextState
      );

      if (outcome.newlyUnlockedRank) {
        const unlocked = outcome.newlyUnlockedRank;
        setTimeout(() => {
          setRankUpModalRank(unlocked);
          playSound('rankUp');
        }, 500);
      }

      if (outcome.shouldRecordAttemptInCloud) {
        const currentAuthUser = getFirebaseAuthClient()?.currentUser;
        if (currentAuthUser && !currentAuthUser.isAnonymous) {
          void recordExamAttemptInCloud(currentAuthUser, outcome.updatedAttempt);
        }
      }

      if (outcome.allOpenTasksSettled) {
        pushToast(
          `Lumi sprawdził zadania otwarte! Wynik arkusza: ${outcome.updatedAttempt.scorePercent}%`,
          'success'
        );
      }

      return outcome.updatedAttempt;
    },
    [playSound, pushToast]
  );

  useEffect(() => {
    return openTaskGradingQueue.subscribeResults((result) => {
      applyAsyncOpenTaskEvaluation(result);
    });
  }, [applyAsyncOpenTaskEvaluation]);

  useEffect(() => {
    if (!hydrated || accountLoading) return;
    const pendingAttempts = stateRef.current.examHistory.filter(
      (att) => (att.pendingOpenCount ?? 0) > 0
    );
    const pendingAttemptIds = new Set(pendingAttempts.map((att) => att.id));
    const { pendingAttemptIds: activeAttemptIds } =
      openTaskGradingQueue.restoreFromStorage(gameUid, pendingAttemptIds);

    const hasOrphanedPending = pendingAttempts.some(
      (att) => !activeAttemptIds.has(att.id)
    );
    if (hasOrphanedPending) {
      const sanitize = (history: ExamAttemptRecord[]) =>
        history.map((att) => {
          if (!att.pendingOpenCount || activeAttemptIds.has(att.id)) return att;
          const rest = { ...att };
          delete rest.pendingOpenCount;
          return rest;
        });
      stateRef.current = {
        ...stateRef.current,
        examHistory: sanitize(stateRef.current.examHistory),
      };
      setState((prev) => ({
        ...prev,
        examHistory: sanitize(prev.examHistory),
      }));
    }
  }, [hydrated, accountLoading, gameUid]);

  const recordGameResult = useCallback(
    (
      result: GameRoundResult,
      options?: RecordGameOptions
    ): {
      xpAwarded: number;
      coinsAwarded: number;
      dailyRewardCount: number;
      dailyRewardLimit: number;
      isDailyLimitReached: boolean;
    } => {
      const DAILY_GAME_REWARD_LIMIT = 6;
      const cur = stateRef.current;
      const today = getWarsawPlayerDay();

      let usedToday = 0;
      for (let i = 1; i <= DAILY_GAME_REWARD_LIMIT; i += 1) {
        if (cur.rewardLedger[`${today}:game_reward:${i}`]) {
          usedToday += 1;
        }
      }

      const isDailyLimitReached = usedToday >= DAILY_GAME_REWARD_LIMIT;
      if (recordedGameResults.current.has(result)) {
        return { xpAwarded: 0, coinsAwarded: 0, dailyRewardCount: usedToday, dailyRewardLimit: DAILY_GAME_REWARD_LIMIT, isDailyLimitReached };
      }
      recordedGameResults.current.add(result);
      const isSurfer = isSurferGameId(result.gameId);
      const practice = options?.surferPractice;
      if (isCurrentGameAccount() && (!isSurfer || practice)) {
        const common = {
          roundId: options?.roundId ?? globalThis.crypto?.randomUUID?.() ??
            `round-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          gameId: result.gameId,
          scorePercent: result.scorePercent,
          completedAt: result.completedAt,
        };
        const event: GameRecordEvent = isSurfer && practice
          ? { ...common, kind: 'surfer_practice', surferScore: practice.score, surferStreak: practice.streak }
          : { ...common, kind: 'round' };
        try {
          new GameRecordsQueue(window.localStorage).enqueue(gameUid, event);
          refreshGameRecords();
          if (gameUid) void syncGameRecords();
        } catch {
          pushToast('Nie udało się zapisać wyniku gry na tym urządzeniu.', 'warning');
        }
      }
      if (isSurfer) {
        setState(creditGameRoundChallengeState);
        return { xpAwarded: 0, coinsAwarded: 0, dailyRewardCount: usedToday, dailyRewardLimit: DAILY_GAME_REWARD_LIMIT, isDailyLimitReached };
      }
      let xpAwarded = 0;
      let coinsAwarded = 0;
      let updatedLedger = cur.rewardLedger;
      let dailyRewardCount = usedToday;

      if (!isDailyLimitReached) {
        const baseXp =
          result.xpEarned > 0
            ? Math.max(15, Math.min(35, Math.round(result.xpEarned)))
            : 0;
        const mixBonusXp = options?.isQuickRoundComplete ? 15 : 0;
        xpAwarded = baseXp + mixBonusXp;
        coinsAwarded =
          result.coinsEarned > 0
            ? Math.max(5, Math.min(15, Math.round(result.coinsEarned)))
            : 0;
        dailyRewardCount = usedToday + 1;
        updatedLedger = {
          ...cur.rewardLedger,
          [`${today}:game_reward:${dailyRewardCount}`]: true,
        };
      }

      const totalNewXp = cur.xp + gameStats.surferVerifiedXp.xp + xpAwarded;
      const rankCheck = detectNewRankUp(totalNewXp, cur.achievedRankIds);
      if (rankCheck.newlyUnlockedRank) {
        setTimeout(() => {
          setRankUpModalRank(rankCheck.newlyUnlockedRank);
          playSound('rankUp');
        }, 450);
      } else if (coinsAwarded > 0) {
        playSound('coin');
      }

      setState((prev) => ({
        ...creditGameRoundChallengeState(prev),
        xp: prev.xp + xpAwarded,
        coins: prev.coins + coinsAwarded,
        achievedRankIds: rankCheck.updatedAchievedRankIds,
        rewardLedger: updatedLedger,
      }));

      return {
        xpAwarded,
        coinsAwarded,
        dailyRewardCount,
        dailyRewardLimit: DAILY_GAME_REWARD_LIMIT,
        isDailyLimitReached,
      };
    },
    [gameStats.surferVerifiedXp.xp, gameUid, isCurrentGameAccount, playSound, pushToast, refreshGameRecords, syncGameRecords]
  );

  const creditGameRoundChallenge = useCallback(() => {
    setState(creditGameRoundChallengeState);
  }, []);

  const resetAllLocalProgress = useCallback(() => {
    openTaskGradingQueue.reset();
    examAsyncTrackersRef.current.clear();
    appStateRepository.clearAll();
    void withGameRecordsLock(() => {
      new GameRecordsQueue(window.localStorage).clearGuestProgress();
    }).catch(() => {}).then(refreshGameRecords);
    void clearLessonDraftPhotos().catch(() => {});
    const fresh = createInitialAppState();
    soundEngine.setEnabled(fresh.sfxEnabled);
    setState(fresh);
    setActiveTabState('start');
    setLessonViewStage('none');
    setFormulasOpen(false);
    setRescueModalOpen(false);
    setProductTourOpen(false);
    setRankUpModalRank(null);
    pushToast('Postępy wyczyszczone', 'info');
  }, [pushToast, refreshGameRecords]);

  const dismissRankUpModal = useCallback(() => {
    playSound('tap');
    setRankUpModalRank(null);
  }, [playSound]);

  const visibleLessonId = requestedLessonStage === 'theory' ? selectedLessonId :
    requestedLessonStage === 'tasks' ? state.activeSession?.reviewLessonId ??
      (state.activeSession?.source === 'lesson' ? state.activeSession.contentId : undefined) : undefined;
  const lessonViewStage = visibleLessonId && !isLessonFreeToOpen(visibleLessonId) && !hasStudentAccount
    ? 'none' : requestedLessonStage;
  const lessonAccountRequired = lessonAccountRequest !== null;
  const pendingGameRecords = gameUid && gameRecordView?.uid === gameUid ? gameRecordView.pending : 0;

  const value = useMemo<AppStateContextValue>(
    () => ({
      hydrated,
      // QA_UNLOCK_ALL_TASKS — Bento wyłącza przycisk przy zerze serc. Zmieniamy
      // wyłącznie widok teorii, bez zapisu dodatkowego serca w stanie użytkownika.
      state: withGameStats(
        QA_UNLOCK_ALL_TASKS && lessonViewStage === 'theory' && state.hearts === 0
          ? { ...state, hearts: 1 }
          : state,
        gameStats
      ),
      activeTab,
      setActiveTab,
      profileSection,
      setProfileSection,
      formulasOpen,
      setFormulasOpen,
      rescueModalOpen,
      setRescueModalOpen,
      productTourOpen,
      setProductTourOpen,
      rankUpModalRank,
      dismissRankUpModal,
      shieldBurstTick,
      heartEventTick,
      lessonViewStage,
      hasStudentAccount,
      lessonAccountRequired,
      dismissLessonAccount,
      continueAfterSignIn,
      setLessonViewStage,
      lastSessionSummary,
      clearSessionSummary,
      secondsToNextHeart,
      toasts,
      pushToast,
      dismissToast,
      playSound,
      completeOnboarding,
      setStudyReminder,
      setSubject,
      setAgeBracket,
      recordLegalConsent,
      setTheme,
      setSfxEnabled,
      updateProfileSettings,
      selectedLessonId,
      openLessonTheory,
      saveTheoryCard,
      closeLessonTheory,
      saveTaskDraft,
      startLessonTasks,
      startPracticeSession,
      submitSessionTaskAnswer,
      resumeActiveTasks,
      advanceSessionTaskOrFinish,
      abortActiveSession,
      toggleTaskSaved,
      removeSavedTask,
      claimDailyChallenge,
      purchaseOrEquipShopItem,
      buyHeartWithCoins,
      completeMiniExam,
      applyAsyncOpenTaskEvaluation,
      recordGameResult,
      pendingGameRecords,
      applyVerifiedGameStats,
      creditGameRoundChallenge,
      cloudSyncStatus,
      lastCloudSyncAt,
      syncNow,
      resetAllLocalProgress,
    }),
    [
      hydrated,
      state,
      gameStats,
      activeTab,
      setActiveTab,
      profileSection,
      setProfileSection,
      formulasOpen,
      rescueModalOpen,
      productTourOpen,
      rankUpModalRank,
      dismissRankUpModal,
      shieldBurstTick,
      heartEventTick,
      lessonViewStage,
      hasStudentAccount,
      lessonAccountRequired,
      dismissLessonAccount,
      continueAfterSignIn,
      lastSessionSummary,
      clearSessionSummary,
      secondsToNextHeart,
      toasts,
      pushToast,
      dismissToast,
      playSound,
      completeOnboarding,
      setStudyReminder,
      setSubject,
      setAgeBracket,
      recordLegalConsent,
      setTheme,
      setSfxEnabled,
      updateProfileSettings,
      selectedLessonId,
      openLessonTheory,
      saveTheoryCard,
      closeLessonTheory,
      saveTaskDraft,
      startLessonTasks,
      startPracticeSession,
      submitSessionTaskAnswer,
      resumeActiveTasks,
      advanceSessionTaskOrFinish,
      abortActiveSession,
      toggleTaskSaved,
      removeSavedTask,
      claimDailyChallenge,
      purchaseOrEquipShopItem,
      buyHeartWithCoins,
      completeMiniExam,
      applyAsyncOpenTaskEvaluation,
      recordGameResult,
      pendingGameRecords,
      applyVerifiedGameStats,
      creditGameRoundChallenge,
      cloudSyncStatus,
      lastCloudSyncAt,
      syncNow,
      resetAllLocalProgress,
    ]
  );

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
