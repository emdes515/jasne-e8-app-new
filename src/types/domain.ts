// src/types/domain.ts

import type { GameStats } from './gameRecords';

export type SubjectId = 'math' | 'polish' | 'english';

export type NavTabId =
  | 'start'
  | 'learn'
  | 'games'
  | 'vault'
  | 'exam'
  | 'ranking'
  | 'requirements'
  | 'profile';

export type ThemeMode = 'dark' | 'light';

export type StudyStageId = 'grade8' | 'grade7' | 'revision';

export type DailyGoalMinutes = 5 | 10 | 15;

export type OnboardingAudience = 'student' | 'guardian';

export type AgeBracket = 'under_13' | 'age_13_15' | 'age_16_17' | 'adult_or_guardian';

export type ConsentPath = 'guardian_for_minor' | 'self_16_plus';

export interface LegalConsentRecord {
  consentPath: ConsentPath;
  ageBracket: AgeBracket;
  policyVersion: string;
  acceptedAt: number;
  ageOrGuardianConfirmed: boolean;
  privacyAndTermsAccepted: boolean;
  uid?: string;
}

export interface StudyReminder {
  time: string;
  days: number[];
}

export type LumiMood =
  | 'idle'
  | 'happy'
  | 'celebrate'
  | 'thinking'
  | 'surprised'
  | 'supportive'
  | 'focused'
  | 'cool';

export type LumiColorSchemeId =
  | 'gold_spark'
  | 'blue_wave'
  | 'emerald_pulse'
  | 'ice_crystal'
  | 'crimson_comet';

export type LumiHeadgearId =
  | 'none'
  | 'gaming_headphones'
  | 'street_cap'
  | 'master_crown';

export type LumiEyewearId =
  | 'none'
  | 'pixel_glasses'
  | 'cyber_goggles';

export type LumiAuraId =
  | 'none'
  | 'plasma_ring';

export type ProfileFrameId =
  | 'default_frame'
  | 'emerald_impulse_frame'
  | 'gold_ring_frame'
  | 'cyber_plasma_frame';

export type PlayerTitleId =
  | 'novice_title'
  | 'fraction_slayer'
  | 'night_owl'
  | 'cke_sniper'
  | 'pythagoras_lord';

export interface LumiLoadout {
  colorScheme: LumiColorSchemeId;
  headgear: LumiHeadgearId;
  eyewear: LumiEyewearId;
  aura: LumiAuraId;
  profileFrame: ProfileFrameId;
  playerTitle: PlayerTitleId;
}

export type TaskType =
  | 'abcd'
  | 'true_false'
  | 'true_false_multi'
  | 'dual_choice'
  | 'choice_with_reason'
  | 'numeric'
  | 'open';

export type OpenTaskKind = 'open_calculation' | 'open_proof';

export type TaskEvalOutcome = 'correct' | 'partial' | 'wrong' | 'ungraded';

/**
 * Sesja egzaminacyjna arkusza CKE:
 * - `main` — termin główny (maj),
 * - `additional` — termin dodatkowy (czerwiec),
 * - `mock` — materiał próbny, diagnostyczny lub pokazowy.
 */
export type ExamSession = 'main' | 'additional' | 'mock';

/**
 * Jedno potwierdzone wystąpienie zadania w arkuszu CKE.
 * Para `sheetId + taskNumber` jest unikalna dla wystąpienia.
 */
export interface CkeOccurrence {
  sheetId: string;
  taskNumber: number;
  pdfPages?: number[];
  scoringPdfPages?: number[];
}

/**
 * Pochodzenie zadania (SSOT: cke-audit-and-data-plan.md §3.1).
 * Kształt pozostaje kompatybilny z płaskimi rekordami ze Studio:
 * `occurrences` jest opcjonalne do czasu pełnego importu metryk arkuszy.
 */
export type TaskOrigin =
  | {
      kind: 'cke_official';
      sheetId?: string;
      year?: number;
      session?: string;
      taskNumber?: number | string;
      occurrences?: CkeOccurrence[];
    }
  | {
      kind: 'jasne_cke_variant';
      inspiredByTaskId?: string;
      authorVersion?: number;
    }
  | { kind: 'jasne_original' };

/**
 * Odznaka źródła CKE — projekcja arkusza i wystąpienia zadania,
 * np. `{ label: 'CKE 2024', year: 2024, session: 'main' }`.
 */
export interface ExamBadge {
  label: string;
  year: number;
  session: ExamSession;
}

/** Filtry Bazy Zadań i Mini-Arkusza (łączone operatorem AND). */
export interface TaskFilter {
  /** `cke_official` = „Tylko prawdziwe CKE”. */
  origin?: TaskOrigin['kind'];
  /** Dział główny zadania, np. `math_ch04`. */
  chapterId?: string;
  /** Rocznik potwierdzonego wystąpienia CKE. */
  year?: number;
}

export interface TaskOption {
  id: string; // 'A' | 'B' | 'C' | 'D' | 'TRUE' | 'FALSE'
  label: string;
}

export interface OpenTaskRubric {
  keywords: string[];
  expectedResult: string;
  resultOnly: boolean;
}

/** Fragment tekstu do czytania ze zrozumieniem (zadania językowe). */
export interface TaskPassage {
  id: string;
  title: string;
  text: string;
  source?: string;
}

/** Kryteria oceny pracy pisemnej (zadanie otwarte językowe). */
export interface WritingRubric {
  criteria: string[];
  maxPoints: number;
  minWords: number;
  maxWords?: number;
}

/** Kontekst oceny zadania otwartego przekazywany do AI Tutora. */
export interface OpenEvalContext {
  subjectId?: SubjectId;
  writingRubric?: WritingRubric;
}

import type { TaskVisualAsset } from './contentPacks';

export interface TaskStatement {
  id: string;
  text: string;
}

/**
 * Tryb specjalistycznego renderowania zadania w TaskRunnerze:
 * - `step_order` — matematyka: wizualna sekwencja kroków (Krok 1 → 2 → 3),
 * - `text_evidence` — polski: klikalne zdania fragmentu jako dowody,
 * - `dialogue_reply` — angielski: rozmowa w dymkach czatu nad odpowiedziami.
 */
export type TaskSpecializedMode = 'step_order' | 'text_evidence' | 'dialogue_reply';

/** Jedna wypowiedź w rozmowie (tryb `dialogue_reply`). */
export interface TaskDialogueLine {
  speaker: string;
  line: string;
}

/** Słówko z kontekstu do Tap-to-Translate. */
export interface TaskGlossaryEntry {
  term: string;
  pl: string;
}

export interface TaskDefinition {
  id: string;
  subjectId: SubjectId;
  type: TaskType;
  /** Podtyp zadania otwartego z paczki CKE (obliczeniowe vs dowodowe). */
  openKind?: OpenTaskKind;
  topicTag: string;
  prompt: string;
  visual?: TaskVisualAsset;
  options?: TaskOption[];
  statements?: TaskStatement[];
  reasons?: TaskOption[];
  maxPoints?: number;
  correctAnswer: string; // option id for abcd/true_false, PF string for true_false_multi, pair for dual_choice/choice_with_reason, numeric string, expectedResult for open
  rubric?: OpenTaskRubric;
  /** Fragment do czytania ze zrozumieniem (zadania językowe). */
  passage?: TaskPassage;
  /** Ścieżka do nagrania audio (zadania słuchania, np. `/assets/audio/english/eng-listen-01.mp3`). */
  audioUrl?: string;
  /** Transkrypcja nagrania (opcjonalna, odkrywana przez ucznia po odsłuchaniu). */
  audioTranscript?: string;
  /** Kryteria oceny pracy pisemnej (zadanie otwarte językowe). */
  writingRubric?: WritingRubric;
  /** Tryb specjalistycznego renderowania w TaskRunnerze (dopełnia standardowe typy zadań). */
  specializedMode?: TaskSpecializedMode;
  /** Rozmowa w dymkach czatu nad odpowiedziami (tryb `dialogue_reply`). */
  dialogueContext?: TaskDialogueLine[];
  /** Słówka z kontekstu Tap-to-Translate — chipy z tłumaczeniem PL po tapnięciu. */
  glossary?: TaskGlossaryEntry[];
  explanation: string;
  explanationSteps?: string[];
  ckeTrapNote?: string;
  goldenHabit?: string;
  hints: [string, string, string]; // 3 levels, never containing the final answer

  // Pochodzenie CKE (opcjonalne — zadania treningowe bez źródła pozostają ważne)
  origin?: TaskOrigin;
  /** Dział główny (`taxonomy.primaryChapterId`) z paczki zdalnej. */
  chapterId?: string;
  /** Rocznik potwierdzonego wystąpienia CKE (z `origin`). */
  year?: number;
  /** Surowa sesja z rekordu zdalnego (znormalizowana w `examBadge`). */
  session?: string;
  /** Odznaka źródła — wyłącznie dla potwierdzonych zadań `cke_official` z rocznikiem. */
  examBadge?: ExamBadge;
}

export interface BentoTheoryCard {
  id: 'essence' | 'formulas' | 'example' | 'trap';
  title: string;
  subtitle: string;
  bullets?: string[];
  formulas?: Array<{
    name: string;
    latex: string;
    whenToUse: string;
  }>;
  steps?: Array<{
    stepNumber: number;
    title: string;
    content: string;
    equations?: string[];
  }>;
  trap?: {
    wrongTitle: string;
    wrongMath: string;
    wrongNote: string;
    rightTitle: string;
    rightMath: string;
    rightNote: string;
  };
  /** Opcjonalny wizualny mikro-diagram karty (np. potęgi, kąty, procenty). */
  visual?: TaskVisualAsset;
  /** Opcjonalne szybkie pytanie A/B między krokami przykładu (checkpoint aktywnego czytania). */
  checkpoint?: {
    question: string;
    options: Array<{ id: string; label: string }>;
    correctOptionId: string;
    feedbackByOptionId?: Record<string, string>;
  };
}

export interface LessonDefinition {
  id: string; // e.g. 'lesson:1.1'
  nodeNumber: string; // '1.1'
  subjectId: SubjectId;
  chapterNumber: number;
  chapterTitle: string;
  title: string;
  subtitle: string;
  rewardCoins: number;
  theory: BentoTheoryCard[];
  tasks: TaskDefinition[];
}

export interface SavedTaskEntry {
  key: string; // `${taskId}:${subjectId}`
  taskId: string;
  subjectId: SubjectId;
  savedAt: number;
}

export interface MistakeBankEntry {
  key: string; // `${taskId}:${subjectId}`
  taskId: string;
  subjectId: SubjectId;
  correctStreak: number; // 0 or 1; at 2 removed
  lastMistakeAt: number;
}

export type SessionSource = 'lesson' | 'saved' | 'bank' | 'rescue';

export interface ActiveTaskSession {
  sessionId: string;
  source: SessionSource;
  contentId: string; // e.g. 'lesson:1.1' or 'practice:saved'
  reviewLessonId?: string;
  subjectId: SubjectId;
  title: string;
  taskIds: string[];
  currentIndex: number;
  draft?: {
    taskId: string;
    value: string;
    hintsUsed: number;
    work?: { mode: 'draw' | 'photo' | 'text'; strokes: string[]; result: string };
  };
  answers: Record<
    string,
    {
      userAnswer: string;
      outcome: TaskEvalOutcome;
      xpAwarded: number;
      hintsUsed: number;
      aiScore?: 0 | 1 | 2;
      aiFeedback?: string;
      reviewRequested?: boolean;
      matchedKeywords?: string[];
    }
  >;
  comboCount: number;
  lastAnsweredAt: number | null;
  interruptedByZeroHearts: boolean;
}

export type ExamAttemptMode =
  | 'cke_sheet'
  | 'topic_mini_exam'
  | 'task_bank_single'
  | 'mini_exam'
  | 'mini'
  | 'custom_topic'
  | 'single_task';

export interface ExamAttemptRecord {
  id: string;
  completedAt: number;
  playerDay: string;
  subjectId: SubjectId;
  scorePercent: number;
  pointsEarned: number;
  pointsMax: number;
  xpEarned: number;
  coinsEarned: number;
  /** ID pełnego arkusza CKE, gdy podejście dotyczyło oficjalnego arkusza. */
  sheetId?: string;
  /** Tryb podejścia — pozwala odróżnić pełny arkusz CKE od mini-arkusza i pojedynczego zadania. */
  mode?: ExamAttemptMode;
  /** Rzeczywisty czas trwania podejścia w sekundach. */
  durationSeconds?: number;
  /** Liczba zadań otwartych oczekujących jeszcze na asynchroniczną ocenę AI w tle. */
  pendingOpenCount?: number;
}

export type DailyChallengeKind =
  | 'complete_lesson'
  | 'sprint_5_in_row'
  | 'save_task'
  | 'open_task_ai'
  | 'complete_mini_exam'
  | 'exam_80_percent'
  | 'practice_3_tasks'
  | 'complete_game_round';

/** Etap widoku lekcji — `minigame` obsługuje wplecione mini-gierki (PR-06A). */
export type LessonViewStage = 'none' | 'theory' | 'minigame' | 'tasks' | 'summary';

export interface DailyChallengeDefinition {
  id: string;
  kind: DailyChallengeKind;
  title: string;
  description: string;
  target: number;
  rewardCoins: number; // 15
}

export interface DailyChallengeProgress {
  challengeId: string;
  kind: DailyChallengeKind;
  title: string;
  description: string;
  current: number;
  target: number;
  rewardCoins: number;
  claimed: boolean;
}

export type ShopCategory = 'mascot' | 'profile' | 'boosters' | 'premium';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface ShopItemDefinition {
  id: string;
  category: ShopCategory;
  name: string;
  description: string;
  price: number;
  rarity: ItemRarity;
  slot?: keyof LumiLoadout;
  slotValue?: string;
  boosterKind?: 'streak_shield' | 'heart_refill';
  comingSoon?: boolean;
  pricePLN?: string;
}

export type RankId = 'novice' | 'scout' | 'tactician' | 'master' | 'legend';

export interface RankDefinition {
  id: RankId;
  name: string;
  minXp: number;
  iconName: string;
}

export interface AppState {
  schemaVersion: 1;
  accountMode: 'guest';
  guestId: string;
  onboardingCompleted: boolean;
  onboardingAudience?: OnboardingAudience;
  ageBracket?: AgeBracket;
  preferredSubjects?: SubjectId[];
  legalConsent?: LegalConsentRecord | null;
  studyReminder?: StudyReminder | null;
  nickname: string;
  studyStage: StudyStageId;
  activeSubject: SubjectId;
  dailyGoalMinutes: DailyGoalMinutes;
  theme: ThemeMode;
  sfxEnabled: boolean;

  // Economy & Gamification
  coins: number;
  /** Suma bazowego XP i potwierdzonych nagród Surfera dostępnych w tym stanie. */
  xp: number;
  gameStats: GameStats;
  achievedRankIds: RankId[];
  hearts: number;
  heartRefillAnchorAt: number | null;
  streakDays: number;
  lastCompletedPlayerDay: string | null;
  streakShields: number;
  claimedStreakMilestones: string[]; // `${streakMilestone}:${playerDay}`

  // Stats (excluding practice sessions for accuracy)
  totalTasksSolved: number;
  accuracyPointsEarned: number;
  accuracyPointsPossible: number;
  bestCombo: number;
  completedLessonIds: string[];

  // Daily tracking per playerDay
  currentPlayerDay: string;
  dailyLessonsCompleted: number;
  dailyTasksChecked: number;
  dailyChallenges: DailyChallengeProgress[];
  rescueMissionsCompletedToday: number;
  rescueMissionCurrentProgress: number; // 0 or 1 (/2)
  rescueMissionCountedTaskIds: string[]; // deduplicate within current rescue mission

  // Reward ledger: `${playerDay}:${contentId}:${rewardKind}` -> true
  rewardLedger: Record<string, boolean>;

  // Vault
  savedTasks: SavedTaskEntry[];
  mistakeBank: MistakeBankEntry[];

  // Active Lesson / Practice session (survives F5)
  activeSession: ActiveTaskSession | null;
  pausedLessonSession?: ActiveTaskSession;
  pausedLessons?: Record<string, ActiveTaskSession>;
  theoryCards?: Record<string, BentoTheoryCard['id']>;
  openTheory?: { lessonId: string; review: boolean };
  taskSessionPaused?: boolean;
  lessonReviewTasks?: Record<string, string[]>;

  // Exam history
  examHistory: ExamAttemptRecord[];

  // Cosmetics & Shop
  ownedItemIds: string[];
  loadout: LumiLoadout;
}
