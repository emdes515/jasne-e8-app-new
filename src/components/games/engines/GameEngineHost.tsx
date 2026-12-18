'use client';

// src/components/games/engines/GameEngineHost.tsx
// Wspólna powłoka sesji gry (plan §3.1): etapy rundy, HUD (pasek postępu,
// wynik, combo), dźwięki, brak utraty serc oraz ekran podsumowania rundy.
// Zasady wspólne: 0 utraty serc (błąd resetuje wyłącznie combo), punktacja
// przez `getComboMultiplier`, treść kafelków przez `GameTile` (MathText/mini-SVG).

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  ErrorHuntConfig,
  GameDifficulty,
  GameEngineType,
  GameRoundResult,
  GameSessionStage,
  GameTileContent,
  LumiMathSurferConfig,
  MemoryMatchConfig,
  PairConnectConfig,
  QuickCalculationGridConfig,
  ScaleAndAxisConfig,
  SpeedSwipeConfig,
  StepBuilderConfig,
} from '../../../types/games';
import type { GameStats } from '../../../types/gameRecords';
import { getComboMultiplier, STREAK_SHIELD_PRICE } from '../../../lib/gamification';
import { useAppState } from '../../../context/AppStateContext';
import { soundEngine } from '../../../services/audio/soundEngine';
import { MathText } from '../../ui/MathText';
import { TactileButton } from '../../ui/TactileButton';
import { SPRING_SNAPPY, SPRING_TACTILE } from '../../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../../lib/useHydrationSafeReducedMotion';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  Coins,
  Flame,
  Gamepad2,
  Layers,
  Play,
  ShieldCheck,
  ShoppingBag,
  Shuffle,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { GameArtwork, type GameArtworkVariant } from '../GameArtwork';
import {
  LumiMathSurferEngine,
  type SurferRunCompletionPayload,
} from './LumiMathSurferEngine';
import { MemoryMatchEngine } from './MemoryMatchEngine';
import {
  SpeedSwipeEngine,
  type SpeedSwipeMistake,
} from './SpeedSwipeEngine';
import { PairConnectEngine } from './PairConnectEngine';
import { StepBuilderEngine } from './StepBuilderEngine';
import { InteractiveScaleAndAxisEngine } from './InteractiveScaleAndAxisEngine';
import { QuickCalculationGridEngine } from './QuickCalculationGridEngine';
import { ErrorHuntEngine } from './ErrorHuntEngine';
import { TimelineAxisEngine } from './TimelineAxisEngine';
import {
  GAME_DIFFICULTIES,
  GAME_DIFFICULTY_LABELS,
  GAME_DIFFICULTY_PROFILES,
  memoryPresetFor,
} from '../../../data/games/difficulty';

// ---------------------------------------------------------------------------
// Współdzielone czyste funkcje pomocnicze (używane też przez silniki i testy)
// ---------------------------------------------------------------------------

/** Deterministyczny generator liczb pseudolosowych (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tasowanie Fishera–Yatesa bez mutacji wejścia. */
export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Bezpieczny parser mini-SVG (biała lista tagów i atrybutów — zero dangerouslySetInnerHTML)
// ---------------------------------------------------------------------------

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'g',
  'text',
]);

const SVG_ATTR_MAP: Record<string, string> = {
  viewbox: 'viewBox',
  width: 'width',
  height: 'height',
  x: 'x',
  y: 'y',
  x1: 'x1',
  y1: 'y1',
  x2: 'x2',
  y2: 'y2',
  cx: 'cx',
  cy: 'cy',
  r: 'r',
  rx: 'rx',
  ry: 'ry',
  d: 'd',
  points: 'points',
  fill: 'fill',
  stroke: 'stroke',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  opacity: 'opacity',
  'fill-opacity': 'fillOpacity',
  'stroke-opacity': 'strokeOpacity',
  transform: 'transform',
  'text-anchor': 'textAnchor',
  'dominant-baseline': 'dominantBaseline',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'font-family': 'fontFamily',
  xmlns: 'xmlns',
  class: 'className',
  'aria-hidden': 'aria-hidden',
};

export interface SafeSvgNode {
  tag: string;
  attrs: Record<string, string>;
  children: Array<SafeSvgNode | string>;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function isSafeSvgAttrValue(value: string): boolean {
  const normalized = value.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  if (
    normalized.includes('javascript:') ||
    normalized.includes('vbscript:') ||
    normalized.includes('data:') ||
    normalized.includes('expression(') ||
    normalized.includes('url(')
  ) {
    return false;
  }
  return true;
}

function parseSvgAttributes(rawAttrs: string): Record<string, string> | null {
  const attrs: Record<string, string> = {};
  const attrRegex = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const between = rawAttrs.slice(lastIndex, match.index).trim();
    if (between.length > 0) return null;
    lastIndex = attrRegex.lastIndex;

    const rawName = match[1].toLowerCase();
    if (rawName.startsWith('on') || rawName === 'style' || rawName === 'href' || rawName.endsWith(':href')) {
      return null;
    }
    const mappedName = SVG_ATTR_MAP[rawName];
    if (!mappedName) return null;

    const rawValue = decodeXmlEntities(match[2] ?? match[3] ?? '');
    if (!isSafeSvgAttrValue(rawValue)) return null;

    attrs[mappedName] = rawValue;
  }

  if (rawAttrs.slice(lastIndex).trim().length > 0) return null;
  return attrs;
}

/**
 * Parsuje ciąg SVG wyłącznie w oparciu o białą listę tagów i atrybutów.
 * Zwraca `null`, jeśli wykryto jakikolwiek element/atrybut spoza białej listy.
 */
export function parseSafeGameSvg(svg: string): SafeSvgNode | null {
  const trimmed = svg.trim();
  if (!trimmed || trimmed.includes('<!') || trimmed.includes('<?')) {
    return null;
  }

  const tokenRegex = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*?)(\/?)>/g;
  const stack: SafeSvgNode[] = [];
  let root: SafeSvgNode | null = null;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(trimmed)) !== null) {
    const textBetween = trimmed.slice(cursor, match.index);
    cursor = tokenRegex.lastIndex;

    if (textBetween.length > 0) {
      if (stack.length === 0) {
        if (textBetween.trim().length > 0) return null;
      } else {
        const current = stack[stack.length - 1];
        if (current.tag === 'text') {
          current.children.push(decodeXmlEntities(textBetween));
        } else if (textBetween.trim().length > 0) {
          return null;
        }
      }
    }

    const isClosing = match[1] === '/';
    const tag = match[2].toLowerCase();
    const rawAttrs = match[3] ?? '';
    const isSelfClosing = match[4] === '/';

    if (!ALLOWED_SVG_TAGS.has(tag)) return null;

    if (isClosing) {
      if (isSelfClosing || rawAttrs.trim().length > 0) return null;
      const top = stack.pop();
      if (!top || top.tag !== tag) return null;
      continue;
    }

    const attrs = parseSvgAttributes(rawAttrs);
    if (!attrs) return null;

    const node: SafeSvgNode = { tag, attrs, children: [] };
    if (stack.length === 0) {
      if (root !== null || tag !== 'svg') return null;
      root = node;
    } else {
      stack[stack.length - 1].children.push(node);
    }

    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  if (trimmed.slice(cursor).trim().length > 0) return null;
  if (stack.length !== 0) return null;
  return root;
}

function renderSafeSvgNode(node: SafeSvgNode, key: number): React.ReactElement {
  const children = node.children.map((child, idx) =>
    typeof child === 'string' ? child : renderSafeSvgNode(child, idx)
  );
  return React.createElement(node.tag, { ...node.attrs, key }, ...children);
}

/** Zwraca czytelny opis treści kafelka dla czytników ekranu. */
export function getTileAriaText(content: GameTileContent): string {
  if (content.ariaLabel) return content.ariaLabel;
  if (content.kind === 'svg') return 'Ilustracja matematyczna';
  return content.value.replace(/\$/g, '').trim();
}

/** Renderuje ustrukturyzowaną treść kafelka: `math` (KaTeX), `text` lub `svg`. */
export function GameTile({
  content,
  className = '',
}: {
  content: GameTileContent;
  className?: string;
}) {
  if (content.kind === 'math' || (content.kind === 'text' && content.value.includes('$'))) {
    return <MathText text={content.value} className={className} />;
  }
  if (content.kind === 'svg') {
    const parsed = parseSafeGameSvg(content.value);
    if (!parsed) return null;
    return (
      <span
        role="img"
        aria-label={content.ariaLabel ?? 'Ilustracja matematyczna'}
        className={`inline-flex max-w-full items-center justify-center overflow-hidden ${className}`}
      >
        {renderSafeSvgNode(parsed, 0)}
      </span>
    );
  }
  return (
    <span aria-label={content.ariaLabel} className={`inline-block ${className}`}>
      {content.value}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Punktacja rundy (czysta funkcja — testowalna bez Reacta)
// ---------------------------------------------------------------------------

export const GAME_XP_PER_CORRECT_MOVE = 4;
export const GAME_COINS_PER_CORRECT_MOVE = 1;

export function computeRoundResult(params: {
  gameId: string;
  engineType: GameEngineType;
  chapterId?: string;
  correctMoves: number;
  wrongMoves: number;
  bestCombo: number;
  startedAt: number;
  completedAt: number;
  /** Liczba zadań w rundzie — nieodpowiedziane liczą się jako błędne. */
  totalQuestions?: number;
}): GameRoundResult {
  const total = Math.max(params.correctMoves + params.wrongMoves, params.totalQuestions ?? 0);
  const scorePercent = total === 0 ? 0 : Math.round((params.correctMoves / total) * 100);
  const xpEarned = Math.round(
    params.correctMoves *
      GAME_XP_PER_CORRECT_MOVE *
      getComboMultiplier(params.bestCombo)
  );
  return {
    gameId: params.gameId,
    engineType: params.engineType,
    chapterId: params.chapterId,
    scorePercent,
    correctMoves: params.correctMoves,
    wrongMoves: params.wrongMoves,
    bestCombo: params.bestCombo,
    durationMs: Math.max(0, params.completedAt - params.startedAt),
    completedAt: params.completedAt,
    xpEarned,
    coinsEarned: params.correctMoves * GAME_COINS_PER_CORRECT_MOVE,
  };
}

// ---------------------------------------------------------------------------
// Kontrakt powłoki ⇄ silnik
// ---------------------------------------------------------------------------

/** Zdarzenia, które silnik raportuje do hosta podczas rundy. */
export interface GameEngineRoundController {
  /** Poprawny ruch (dopasowana para / poprawna decyzja). */
  onMoveCorrect(): void;
  /** Błąd — resetuje combo, nie zabiera serc. `whyNote` to 1-zdaniowe wyjaśnienie. */
  onMoveWrong(whyNote?: string): void;
  /** Aktualizacja paska postępu (ukończone / docelowe ruchy). */
  onProgress(completed: number, total: number): void;
  /** Koniec rundy — host przechodzi do podsumowania i liczy wynik. */
  onFinish(): void;
}

export interface GameRewardResult {
  xpAwarded: number;
  coinsAwarded?: number;
  dailyRewardCount?: number;
  dailyRewardLimit?: number;
  isDailyLimitReached?: boolean;
  verifiedByServer?: boolean;
}

export interface GameChapterOption {
  id: string | null;
  label: string;
}

export interface GameChapterSelectorProps {
  selectedChapterId: string | null;
  onSelectChapter: (chapterId: string | null) => void;
  options?: readonly GameChapterOption[];
  /** false: bez opcji miksu — uczeń zawsze wybiera jedną pozycję (Memory z polskiego i angielskiego). */
  allowMix?: boolean;
  groupLabel?: string;
}

const DEFAULT_CHAPTER_OPTIONS: readonly GameChapterOption[] = [
  { id: null, label: 'Miks E8 (wszystkie działy)' },
  { id: 'math_ch01', label: '1. Liczby i %' },
  { id: 'math_ch02', label: '2. Potęgi' },
  { id: 'math_ch03', label: '3. Algebra' },
  { id: 'math_ch04', label: '4. Kąty i trójkąty' },
  { id: 'math_ch05', label: '5. Czworokąty i XY' },
  { id: 'math_ch06', label: '6. Bryły' },
  { id: 'math_ch07', label: '7. Statystyka' },
];

export interface GameEngineHostBaseProps {
  gameId: string;
  chapterId?: string;
  /** Nazwa gry wyświetlana na intro i podsumowaniu (np. „Memory: Ułamki”). */
  name?: string;
  /** Wywoływane raz, gdy runda się kończy (przed wejściem w podsumowanie). */
  onComplete: (result: GameRoundResult, reward?: GameRewardResult | null) => void;
  /** Opcjonalny zapis wyniku (typowo `recordGameResult` z AppStateContext). */
  recordGameResult?: (
    result: GameRoundResult,
    options?: {
      surferPractice?: { score: number; streak: number };
    }
  ) => GameRewardResult;
  /** Opcjonalne zastosowanie zweryfikowanych statystyk Surfera z serwera (PR-07). */
  onVerifiedGameStats?: (uid: string, stats: GameStats) => Promise<void>;
  /** Opcjonalny powrót do katalogu gier z podsumowania. */
  onExit?: () => void;
  /** Realna etykieta celu powrotu na ekranach intro/podsumowania (np. „Wróć do nauki”). */
  exitLabel?: string;
  /** Powiadomienie rodzica o zmianie etapu sesji (`intro` / `playing` / `summary`). */
  onStageChange?: (stage: GameSessionStage) => void;
  /** Opcjonalne przygotowanie nowej puli pytań/par przed startem lub powtórzeniem rundy. */
  onPrepareRound?: () => void;
  /** Opcjonalny selektor działu wyświetlany na ekranie `intro`. */
  chapterSelector?: GameChapterSelectorProps;
  /** Opcjonalny wybór poziomu trudności na ekranie `intro` (brak = stały średni, np. w lekcji). */
  difficultySelector?: {
    value: GameDifficulty;
    onChange: (difficulty: GameDifficulty) => void;
  };
  /** Etykieta przycisku przejścia do kolejnego kroku (np. w Szybkiej rundzie). */
  nextActionLabel?: string;
  /** Akcja po kliknięciu kolejnego kroku na ekranie podsumowania. */
  onNextAction?: () => void;
}

/**
 * Dyskryminowany związek silnika z jego konfiguracją — pełny katalog 21 gier
 * (flagowy Lumi Math Surfer + 20 mini-gier w 6 silnikach).
 */
export type GameEngineHostProps = GameEngineHostBaseProps &
  (
    | { engineType: 'lumi_math_surfer'; config: LumiMathSurferConfig }
    | { engineType: 'memory_match'; config: MemoryMatchConfig }
    | { engineType: 'speed_swipe'; config: SpeedSwipeConfig }
    | { engineType: 'pair_connect'; config: PairConnectConfig }
    | { engineType: 'step_builder'; config: StepBuilderConfig }
    | { engineType: 'scale_and_axis'; config: ScaleAndAxisConfig }
    | { engineType: 'quick_calculation_grid'; config: QuickCalculationGridConfig }
    | { engineType: 'error_hunt'; config: ErrorHuntConfig }
  );

const ENGINE_LABELS: Record<GameEngineType, string> = {
  lumi_math_surfer: '3-torowy runner E8',
  memory_match: 'Dopasuj pary',
  speed_swipe: 'Szybkie decyzje',
  pair_connect: 'Połącz pary',
  step_builder: 'Ułóż kroki',
  scale_and_axis: 'Waga i oś',
  quick_calculation_grid: 'Siatka obliczeń',
  error_hunt: 'Znajdź błędy',
};

function moveDoneSound(comboAfter: number): void {
  if (comboAfter === 3 || comboAfter === 5 || comboAfter === 8) {
    soundEngine.play('comboUp', { comboCount: comboAfter });
  } else {
    soundEngine.play('correct');
  }
}

/** Formatuje sekundy jako M:SS (np. 75 → "1:15"). */
function formatElapsedTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export interface RoundStatsSnapshot {
  correctMoves: number;
  wrongMoves: number;
  combo: number;
  bestCombo: number;
}

/**
 * Synchroniczny rejestr statystyk rundy — gwarantuje, że `onFinish()` wywołane
 * w tym samym zdarzeniu co ostatni ruch zawsze widzi zaktualizowane liczniki.
 */
export function createRoundStatsTracker() {
  const stats: RoundStatsSnapshot = {
    correctMoves: 0,
    wrongMoves: 0,
    combo: 0,
    bestCombo: 0,
  };
  return {
    recordCorrect(): RoundStatsSnapshot {
      stats.correctMoves += 1;
      stats.combo += 1;
      stats.bestCombo = Math.max(stats.bestCombo, stats.combo);
      return { ...stats };
    },
    recordWrong(): RoundStatsSnapshot {
      stats.wrongMoves += 1;
      stats.combo = 0;
      return { ...stats };
    },
    reset(): RoundStatsSnapshot {
      stats.correctMoves = 0;
      stats.wrongMoves = 0;
      stats.combo = 0;
      stats.bestCombo = 0;
      return { ...stats };
    },
    snapshot(): RoundStatsSnapshot {
      return { ...stats };
    },
  };
}

function difficultyHint(engine: GameEngineType, level: GameDifficulty) {
  const profile = GAME_DIFFICULTY_PROFILES[level];
  switch (engine) {
    case 'speed_swipe':
      return `${profile.blitzSeconds} s`;
    case 'memory_match': {
      // W krótszych kategoriach językowych plansza może mieć mniej par.
      const { pairCount } = memoryPresetFor(level, 8);
      return pairCount === 4 ? '4 pary' : `do ${pairCount} par`;
    }
    case 'pair_connect':
      return profile.pairsCount === 4 ? '4 pary' : `${profile.pairsCount} par`;
    case 'step_builder':
      return { easy: '4 pozycje', medium: '4–5 pozycji', hard: 'Bez dat' }[level];
    case 'error_hunt':
      return { easy: '14 błędów', medium: '18 błędów', hard: '22 błędy' }[level];
    case 'lumi_math_surfer':
      return { easy: 'Wolno', medium: 'Żwawo', hard: 'Szybko' }[level];
    default:
      return { easy: 'Na start', medium: 'Trening', hard: 'Wyzwanie' }[level];
  }
}

interface GameSummaryTier {
  key: 'master' | 'great' | 'warmup';
  label: string;
  hint: string;
  Icon: React.ComponentType<{ className?: string }>;
  ringColorClass: string;
  badgeClass: string;
}

function getGameSummaryTier(scorePercent: number): GameSummaryTier {
  if (scorePercent >= 85) {
    return {
      key: 'master',
      label: 'Mistrz gry',
      hint: 'Kapitalny refleks i pełna kontrola nad zadaniami E8!',
      Icon: Trophy,
      ringColorClass: 'text-[var(--success-text)]',
      badgeClass:
        'border-[var(--success-edge)] bg-[var(--success)]/15 text-[var(--success-text)]',
    };
  }
  if (scorePercent >= 60) {
    return {
      key: 'great',
      label: 'Świetna runda',
      hint: 'Solidna celność — jeszcze chwila i wejdziesz na poziom mistrza.',
      Icon: Award,
      ringColorClass: 'text-[var(--accent-text)]',
      badgeClass:
        'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)]/16 text-[var(--accent-text)]',
    };
  }
  return {
    key: 'warmup',
    label: 'Dobra rozgrzewka',
    hint: 'Każda próba buduje pewność siebie. Spróbuj kolejnej rundy!',
    Icon: TrendingUp,
    ringColorClass: 'text-[var(--info-text)]',
    badgeClass:
      'border-[var(--info-edge)] bg-[var(--info)]/14 text-[var(--info-text)]',
  };
}

const SUMMARY_RING_RADIUS = 41;
const SUMMARY_RING_CIRCUMFERENCE = 2 * Math.PI * SUMMARY_RING_RADIUS;

function SummaryScoreRing({
  percent,
  colorClass,
  subLabel,
  reducedMotion,
}: {
  percent: number;
  colorClass: string;
  subLabel?: string;
  reducedMotion: boolean;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const targetOffset = SUMMARY_RING_CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div
      className={`relative size-24 shrink-0 sm:size-28 ${colorClass}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={SUMMARY_RING_RADIUS}
          fill="none"
          strokeWidth="9"
          className="stroke-[var(--border-subtle)]"
        />
        <motion.circle
          cx="50"
          cy="50"
          r={SUMMARY_RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={SUMMARY_RING_CIRCUMFERENCE}
          initial={{
            strokeDashoffset: reducedMotion
              ? targetOffset
              : SUMMARY_RING_CIRCUMFERENCE,
          }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.85, ease: [0.22, 1, 0.36, 1], delay: 0.1 }
          }
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-xl leading-none font-extrabold tabular-nums text-[var(--text-primary)] sm:text-2xl">
          {clamped}%
        </span>
        {subLabel ? (
          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            {subLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function SummaryStatTile({
  icon,
  iconClassName,
  value,
  label,
  className = '',
}: {
  icon?: React.ReactNode;
  iconClassName?: string;
  value: React.ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2.5 text-center shadow-[0_3px_0_0_var(--border-3d-edge)] transition-[transform,box-shadow] duration-150 ${className}`}
    >
      {icon ? (
        <div className={`mb-1 flex justify-center ${iconClassName ?? ''}`}>
          {icon}
        </div>
      ) : null}
      <div className="min-w-0 font-display text-base leading-tight font-extrabold tabular-nums text-[var(--text-primary)] break-words sm:text-lg">
        {value}
      </div>
      <div className="mt-0.5 min-w-0 text-[11px] font-semibold text-[var(--text-secondary)] break-words">
        {label}
      </div>
    </div>
  );
}

function PickerOption({
  name, selected, onSelect, className, children,
}: {
  name: string;
  selected: boolean;
  onSelect: () => void;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`relative flex min-h-11 min-w-0 cursor-pointer items-center rounded-xl border font-bold select-none
        has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--focus-ring)]
        motion-safe:transition-all motion-safe:duration-100 motion-safe:active:translate-y-0.5 ${className} ${
        selected
          ? 'border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge)] motion-safe:active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] motion-safe:active:shadow-[0_1px_0_0_var(--border-3d-edge)] hover:border-[var(--border-control)]'
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={selected}
        onChange={onSelect}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.click();
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      {children}
    </label>
  );
}

export function GameEngineHost(props: GameEngineHostProps) {
  const {
    gameId,
    engineType,
    chapterId,
    name,
    onComplete,
    recordGameResult,
    onVerifiedGameStats,
    onExit,
    onPrepareRound,
    chapterSelector,
    difficultySelector,
    nextActionLabel,
    onNextAction,
  } = props;
  const difficulty = difficultySelector?.value;
  // Rekord gry sprzed rundy — snapshot stanem w `startRound`, bo zapis wyniku
  // podnosi `bestScore` natychmiast, a plakietka porównuje wynik ze stanem
  // sprzed rundy. Stan (nie ref), żeby odczyt w podsumowaniu był czysty.
  const { state: appState, setActiveTab } = useAppState();
  const gameStats = appState.gameStats;
  const gameRecords = gameStats.records;
  const [prevBestPercent, setPrevBestPercent] = useState(0);
  const pickerId = React.useId();
  const reducedMotion = useHydrationSafeReducedMotion();
  const [stage, setStage] = useState<GameSessionStage>('intro');
  const [scopeExpanded, setScopeExpanded] = useState(false);
  const [roundKey, setRoundKey] = useState(0);
  const [stats, setStats] = useState<RoundStatsSnapshot>({
    correctMoves: 0,
    wrongMoves: 0,
    combo: 0,
    bestCombo: 0,
  });
  const [whyNote, setWhyNote] = useState<string | null>(null);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [lastResult, setLastResult] = useState<GameRoundResult | null>(null);
  const [lastReward, setLastReward] = useState<GameRewardResult | null>(null);
  const [surferSettling, setSurferSettling] = useState(false);
  const [surferSettleNotice, setSurferSettleNotice] = useState<string | null>(null);
  const [swipeMistakes, setSwipeMistakes] = useState<SpeedSwipeMistake[]>([]);
  const [showMistakes, setShowMistakes] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const statsTrackerRef = useRef(createRoundStatsTracker());
  const startedAtRef = useRef(0);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const surferPayloadRef = useRef<SurferRunCompletionPayload | null>(null);
  const activeRunTokenRef = useRef(0);
  const progressTotalRef = useRef(0);
  const progressCompletedRef = useRef(0);
  const lastWrongSoundAtRef = useRef(0);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      activeRunTokenRef.current += 1;
    };
  }, []);

  // Licznik czasu rundy — aktualizowany co sekundę podczas aktywnej gry.
  useEffect(() => {
    if (stage !== 'playing') return;
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [stage]);

  const handleSurferComplete = useCallback((payload: SurferRunCompletionPayload) => {
    surferPayloadRef.current = payload;
  }, []);

  const handleMoveCorrect = useCallback(() => {
    const next = statsTrackerRef.current.recordCorrect();
    setStats(next);
    setWhyNote(null);
    moveDoneSound(next.combo);
  }, []);

  const handleMoveWrong = useCallback((note?: string) => {
    const next = statsTrackerRef.current.recordWrong();
    setStats(next);
    setWhyNote(note ?? 'Pudło! Combo startuje od nowa, ale serca zostają.');
    // Jeden check może zgłosić kilka pomyłek naraz — dźwięk gra najwyżej raz na ~150 ms.
    const nowMs = Date.now();
    if (nowMs - lastWrongSoundAtRef.current >= 150) {
      lastWrongSoundAtRef.current = nowMs;
      soundEngine.play('wrong');
    }
  }, []);

  const handleProgress = useCallback((completed: number, total: number) => {
    progressTotalRef.current = total;
    progressCompletedRef.current = completed;
    setProgress({ completed, total });
  }, []);

  const handleFinish = useCallback(() => {
    const completedAt = Date.now();
    const current = statsTrackerRef.current.snapshot();
    const surferPayload = surferPayloadRef.current;

    if (engineType === 'lumi_math_surfer' && surferPayload) {
      const runToken = activeRunTokenRef.current;
      const baseResult: GameRoundResult = {
        gameId,
        engineType,
        chapterId,
        scorePercent: surferPayload.scorePercent,
        correctMoves: surferPayload.correctCount,
        wrongMoves: surferPayload.wrongCount,
        bestCombo: surferPayload.bestStreak,
        durationMs: Math.max(0, completedAt - startedAtRef.current),
        completedAt,
        xpEarned: 0,
        coinsEarned: 0,
        surferScore: surferPayload.score,
        surferBestStreak: surferPayload.bestStreak,
        surferGatesCleared: surferPayload.correctCount,
        surferGatesTotal: surferPayload.gatesTotal,
        surferMode: surferPayload.mode,
        ...(difficulty && { difficulty }),
      };
      setLastResult(baseResult);
      setLastReward(null);
      setSurferSettleNotice(null);

      if (surferPayload.mode === 'verified' && surferPayload.pendingVerification) {
        // Rozliczenie przez endpoint Surfera — pomija ogólny zapis rundy, a nagrodę
        // wyświetla dopiero po potwierdzeniu przez serwer.
        setSurferSettling(true);
        void surferPayload.pendingVerification.then(async ({ uid, settlement }) => {
          if (activeRunTokenRef.current !== runToken) return;
          setSurferSettling(false);
          if (settlement && settlement.verified) {
            const verifiedResult: GameRoundResult = {
              ...baseResult,
              scorePercent: settlement.scorePercent,
              correctMoves: settlement.correctCount,
              wrongMoves: settlement.wrongCount,
              bestCombo: settlement.bestStreak,
              xpEarned: settlement.xpAwarded,
              coinsEarned: settlement.coinsAwarded,
              surferScore: settlement.score,
              surferBestStreak: settlement.bestStreak,
              surferGatesCleared: settlement.correctCount,
              surferGatesTotal: settlement.gatesTotal,
              surferMode: 'verified',
            };
            const verifiedReward: GameRewardResult = {
              xpAwarded: settlement.xpAwarded,
              coinsAwarded: settlement.coinsAwarded,
              dailyRewardCount: settlement.dailyRewardCount,
              dailyRewardLimit: settlement.dailyRewardLimit,
              isDailyLimitReached: settlement.isDailyLimitReached,
              verifiedByServer: true,
            };
            setLastResult(verifiedResult);
            setLastReward(verifiedReward);
            await onVerifiedGameStats?.(uid, settlement.gameStats);
            soundEngine.play('coin', { coins: settlement.coinsAwarded });
            onComplete(verifiedResult, verifiedReward);
          } else {
            // Brak połączenia / błąd weryfikacji — bezpieczny fallback do rekordu treningowego
            const practiceResult: GameRoundResult = {
              ...baseResult,
              surferMode: 'practice',
            };
            setLastResult(practiceResult);
            setSurferSettleNotice(
              'Nie udało się potwierdzić nagrody na serwerze. Zapisano wynik treningowy.'
            );
            const fallbackReward =
              recordGameResult?.(practiceResult, {
                surferPractice: {
                  score: surferPayload.score,
                  streak: surferPayload.bestStreak,
                },
              }) ?? null;
            setLastReward(fallbackReward);
            onComplete(practiceResult, fallbackReward);
          }
        });
      } else {
        // Tryb treningowy (gość / offline) — zapisuje rekord treningowy bez XP/monet
        setSurferSettling(false);
        const practiceResult: GameRoundResult = {
          ...baseResult,
          surferMode: 'practice',
        };
        setLastResult(practiceResult);
        const practiceReward =
          recordGameResult?.(practiceResult, {
            surferPractice: {
              score: surferPayload.score,
              streak: surferPayload.bestStreak,
            },
          }) ?? null;
        setLastReward(practiceReward);
        onComplete(practiceResult, practiceReward);
      }

      setStage('round_feedback');
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = setTimeout(
        () => setStage('summary'),
        reducedMotion ? 0 : 450
      );
      return;
    }

    const result: GameRoundResult = {
      ...computeRoundResult({
        gameId,
        engineType,
        chapterId,
        correctMoves: current.correctMoves,
        wrongMoves: current.wrongMoves,
        bestCombo: current.bestCombo,
        startedAt: startedAtRef.current,
        completedAt,
        // Only an unfinished round (e.g. Blitz timeout) counts missing answers as wrong;
        // puzzle engines (StepBuilder, Timeline) report one correct move per solved puzzle.
        totalQuestions:
          progressCompletedRef.current < progressTotalRef.current ? progressTotalRef.current : 0,
      }),
      ...(difficulty && { difficulty }),
    };
    setLastResult(result);
    const reward = recordGameResult?.(result) ?? null;
    setLastReward(reward);
    onComplete(result, reward);
    setStage('round_feedback');
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(
      () => setStage('summary'),
      reducedMotion ? 0 : 550
    );
  }, [
    chapterId,
    difficulty,
    engineType,
    gameId,
    onComplete,
    onVerifiedGameStats,
    recordGameResult,
    reducedMotion,
  ]);

  const startRound = useCallback(() => {
    onPrepareRound?.();
    setPrevBestPercent(gameRecords[gameId]?.bestScore ?? 0);
    activeRunTokenRef.current += 1;
    startedAtRef.current = Date.now();
    surferPayloadRef.current = null;
    setStats(statsTrackerRef.current.reset());
    setWhyNote(null);
    progressTotalRef.current = 0;
    progressCompletedRef.current = 0;
    setProgress({ completed: 0, total: 0 });
    setLastResult(null);
    setLastReward(null);
    setSurferSettling(false);
    setSurferSettleNotice(null);
    setSwipeMistakes([]);
    setShowMistakes(false);
    setElapsedSeconds(0);
    setScopeExpanded(false);
    setRoundKey((k) => k + 1);
    setStage('playing');
    soundEngine.play('tap');
  }, [gameId, gameRecords, onPrepareRound]);

  const nextDifficulty =
    difficulty && difficulty !== 'hard'
      ? GAME_DIFFICULTIES[GAME_DIFFICULTIES.indexOf(difficulty) + 1]
      : null;

  const handleNextLevel = useCallback(() => {
    if (!difficultySelector || !nextDifficulty) return;
    difficultySelector.onChange(nextDifficulty);
    startRound();
  }, [difficultySelector, nextDifficulty, startRound]);

  const controller = useMemo<GameEngineRoundController>(
    () => ({
      onMoveCorrect: handleMoveCorrect,
      onMoveWrong: handleMoveWrong,
      onProgress: handleProgress,
      onFinish: handleFinish,
    }),
    [handleFinish, handleMoveCorrect, handleMoveWrong, handleProgress]
  );

  const { correctMoves, wrongMoves, combo } = stats;
  const comboMultiplier = getComboMultiplier(combo);
  const isNewRecord =
    lastResult !== null &&
    lastResult.scorePercent > 0 &&
    lastResult.scorePercent > prevBestPercent;
  const progressFraction =
    progress.total > 0 ? progress.completed / progress.total : 0;
  const liveScorePercent =
    correctMoves + wrongMoves === 0
      ? 100
      : Math.round((correctMoves / (correctMoves + wrongMoves)) * 100);

  const renderEngine = () => {
    switch (props.engineType) {
      case 'lumi_math_surfer':
        return (
          <LumiMathSurferEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
            onSurferComplete={handleSurferComplete}
            onRecordMistake={(mistake) =>
              setSwipeMistakes((prev) => [...prev, mistake])
            }
          />
        );
      case 'memory_match':
        return (
          <MemoryMatchEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      case 'speed_swipe':
        return (
          <SpeedSwipeEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
            onRecordMistake={(mistake) =>
              setSwipeMistakes((prev) => [...prev, mistake])
            }
          />
        );
      case 'pair_connect':
        return (
          <PairConnectEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      case 'step_builder':
        return props.config.axis ? (
          <TimelineAxisEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        ) : (
          <StepBuilderEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      case 'scale_and_axis':
        return (
          <InteractiveScaleAndAxisEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      case 'quick_calculation_grid':
        return (
          <QuickCalculationGridEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      case 'error_hunt':
        return (
          <ErrorHuntEngine
            config={props.config}
            controller={controller}
            roundKey={roundKey}
          />
        );
      default:
        return null;
    }
  };

  const { onStageChange, exitLabel } = props;

  useEffect(() => {
    onStageChange?.(stage);
  }, [onStageChange, stage]);

  const isSurfer = engineType === 'lumi_math_surfer';
  // Polski i angielski mają własną pulę (wersja `…:polish` / `…:english`) i nie pokazują matematycznej okładki.
  const isLanguageSurfer =
    props.engineType === 'lumi_math_surfer' && /:(polish|english)$/.test(props.config.poolVersion);
  const languageSubject = /[:_](polish|english)$/.exec(
    props.engineType === 'lumi_math_surfer' ? props.config.poolVersion : gameId
  )?.[1] as 'polish' | 'english' | undefined;
  const artworkVariant: GameArtworkVariant = isSurfer
    ? 'surfer'
    : engineType === 'memory_match'
      ? 'memory'
      : engineType === 'error_hunt'
        ? 'dictation'
        : engineType === 'step_builder'
          ? 'timeline'
          : engineType === 'pair_connect'
            ? 'pairs'
            : 'blitz';

  const chapterOptions = chapterSelector?.options ?? DEFAULT_CHAPTER_OPTIONS;
  const singleChapterOptions = chapterOptions.filter((opt) => opt.id !== null);
  const selectedChapterOption = singleChapterOptions.find(
    (opt) => opt.id === chapterSelector?.selectedChapterId
  );
  const isSingleChapterSelected = Boolean(selectedChapterOption);
  const allowMix = chapterSelector?.allowMix !== false;
  const mixLabel = chapterOptions.find((option) => option.id === null)?.label
    ?? 'Miks E8 (wszystkie działy)';

  const cleanChapterTitle = selectedChapterOption
    ? selectedChapterOption.label.replace(/^\d+\.\s*/, '')
    : '';
  const selectedChapterNumber = selectedChapterOption
    ? (selectedChapterOption.label.match(/^(\d+)\.\s*/)?.[1] ?? null)
    : null;
  const activeScopeTitle = isSingleChapterSelected
    ? selectedChapterNumber
      ? `${selectedChapterNumber}. ${cleanChapterTitle}`
      : cleanChapterTitle
    : mixLabel;
  const startCtaAriaLabel = !chapterSelector
    ? 'GRAJ TERAZ'
    : `GRAJ TERAZ: ${isSingleChapterSelected ? cleanChapterTitle : allowMix ? mixLabel : (name ?? 'Gra')}`;
  const isCompactTwoChipScope = Boolean(
    chapterSelector && !allowMix && singleChapterOptions.length <= 2
  );
  const currentRecord = gameRecords[gameId];
  const surferBestScore = gameStats.surferBestScore;
  const surferBestStreak = gameStats.surferBestStreak;

  const introHint = isLanguageSurfer
    ? 'Wybieraj poprawne odpowiedzi w bramkach na 3 torach i omijaj przeszkody. Bieg trwa, dopóki nie stracisz 3 tarcz. W grach zachowujesz serca.'
    : isSurfer
    ? 'Wybieraj poprawne bramki E8 na 3 torach i przeskakuj przeszkody. Bieg trwa, dopóki nie stracisz 3 tarcz. W grach zachowujesz serca.'
    : engineType === 'memory_match'
      ? 'Odkryj dwie karty i połącz pasujące pary. W grach zachowujesz serca.'
      : engineType === 'pair_connect'
        ? `Stuknij element z lewej, potem pasujący z prawej.${
            props.engineType === 'pair_connect' && props.config.decoys?.length
              ? ' Uwaga: są kafelki bez pary. Nie łącz ich.'
              : ''
          } Pomyłka resetuje tylko serię.`
      : engineType === 'step_builder'
        ? 'Ułóż pozycje we właściwej kolejności i sprawdź ją. W grach zachowujesz serca.'
      : engineType === 'error_hunt'
        ? props.engineType === 'error_hunt' && props.config.mode === 'punctuation'
          ? 'Dotknij wyrazu, po którym brakuje znaku interpunkcyjnego albo stoi on niepotrzebnie, i poznaj regułę. W grach zachowujesz serca.'
          : 'Kliknij wyrazy napisane błędnie i poznaj regułę. W grach zachowujesz serca.'
        : engineType === 'speed_swipe'
        ? 'Oceń wyrażenie w locie: przesuń kartę w lewo, w prawo lub w górę. W grach zachowujesz serca.'
        : `${ENGINE_LABELS[engineType]} · w grach zachowujesz serca.`;

  const hostWidthClass =
    stage === 'playing'
      ? isSurfer || engineType === 'memory_match'
        ? 'max-w-3xl'
        : 'max-w-xl'
      : stage === 'intro' && chapterSelector
        ? 'max-w-2xl'
        : 'max-w-lg';

  // Mobile full-screen game stage: when actively playing, the stage goes
  // edge-to-edge (no outer card margins) with safe-area insets. Surfer owns
  // 100% of the screen — no host padding at all on mobile.
  const isPlaying = stage === 'playing';
  const sectionClassName = isPlaying
    ? isSurfer
      ? 'w-full min-w-0 p-0 sm:mx-auto sm:w-full sm:min-w-0 sm:px-4 sm:py-4 sm:max-w-3xl'
      : `mx-auto flex min-h-[100dvh] w-full min-w-0 flex-col px-0 pt-[max(12px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] sm:min-h-0 sm:px-4 sm:py-4 ${hostWidthClass}`
    : `mx-auto w-full min-w-0 px-1.5 py-2 sm:px-4 sm:py-4 ${hostWidthClass}`;

  return (
    <section
      aria-label={name ? `Gra: ${name}` : 'Gra matematyczna'}
      className={sectionClassName}
    >
      {stage === 'intro' && (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY}
          className="overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-[0_5px_0_0_var(--border-3d-edge)] sm:p-6"
        >
          {/* Lively Arcade Hero Header */}
          <div className="flex flex-col items-center gap-3 text-center sm:grid sm:grid-cols-[1fr_216px] sm:items-center sm:gap-5 sm:text-left">
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={reducedMotion ? { duration: 0 } : SPRING_TACTILE}
              className="order-1 w-full max-w-[204px] overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-[0_4px_0_0_var(--border-3d-edge)] sm:order-2 sm:max-w-none"
            >
              <GameArtwork variant={artworkVariant} subject={languageSubject} />
            </motion.div>

            <div className="order-2 min-w-0 sm:order-1">
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/14 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-text)]">
                  <Gamepad2 aria-hidden="true" className="size-3.5 shrink-0" />
                  <span>{ENGINE_LABELS[engineType]}</span>
                </span>

                {isSurfer ? (
                  <span
                    aria-label={`Rekord Surfera: ${surferBestScore} punktów, najlepsza seria ${surferBestStreak}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--text-primary)]"
                  >
                    <span className="inline-flex items-center gap-1 text-[var(--accent-text)]">
                      <Trophy aria-hidden="true" className="size-3.5 shrink-0" />
                      {surferBestScore} pkt
                    </span>
                    <span aria-hidden="true" className="text-[var(--border-subtle)]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                      <Flame aria-hidden="true" className="size-3.5 shrink-0 text-[var(--combo-fire)]" />
                      Seria {surferBestStreak}
                    </span>
                  </span>
                ) : currentRecord && (currentRecord.bestScore > 0 || currentRecord.playsCount > 0) ? (
                  <span
                    aria-label={`Najlepszy wynik: ${currentRecord.bestScore} procent`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--text-primary)]"
                  >
                    <Trophy aria-hidden="true" className="size-3.5 shrink-0 text-[var(--accent-text)]" />
                    <span>Rekord {currentRecord.bestScore}%</span>
                    {currentRecord.playsCount > 0 && (
                      <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                        · {currentRecord.playsCount}×
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
                    <Trophy aria-hidden="true" className="size-3 shrink-0 text-[var(--accent-text)]" />
                    <span>Gotowa do gry</span>
                  </span>
                )}
              </div>

              <h2 className="mt-2 font-display text-[1.4rem] leading-tight font-extrabold tracking-tight text-balance text-[var(--text-primary)] sm:text-[1.7rem]">
                {name ?? 'Gra matematyczna'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                {introHint}
              </p>
            </div>
          </div>

          {/* Primary 1-tap Arcade Start CTA immediately accessible near the top */}
          <div className="mt-4">
            <TactileButton
              size="lg"
              fullWidth
              onClick={startRound}
              aria-label={startCtaAriaLabel}
            >
              <Play aria-hidden="true" className="size-5 fill-current" />
              <span>GRAJ TERAZ</span>
            </TactileButton>
          </div>

          {/* Compact Arcade Loadout Controls (Difficulty Bar + Expandable Scope Pill) */}
          {(difficultySelector || chapterSelector) && (
            <div className="mt-4 space-y-2.5 border-t border-[var(--border-subtle)] pt-3.5 text-left">
              {difficultySelector && (
                <div>
                  <span id="game-difficulty-label" className="sr-only">
                    Poziom trudności
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="game-difficulty-label"
                    className="relative grid grid-cols-3 gap-1 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
                  >
                    {GAME_DIFFICULTIES.map((level) => {
                      const selected = difficultySelector.value === level;
                      return (
                        <label
                          key={level}
                          className={`relative flex min-h-[46px] min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl px-1 py-1.5 text-center select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--focus-ring)] motion-safe:transition-transform motion-safe:duration-100 motion-safe:active:scale-[0.97] ${
                            selected
                              ? 'text-[var(--on-accent)]'
                              : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`${pickerId}-difficulty`}
                            checked={selected}
                            onChange={() => difficultySelector.onChange(level)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') event.currentTarget.click();
                            }}
                            className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
                          />
                          {selected && (
                            <motion.span
                              layoutId={`${pickerId}-difficulty-pill`}
                              transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY}
                              aria-hidden="true"
                              className="absolute inset-0 rounded-xl border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)]"
                            />
                          )}
                          <span className="relative z-10 flex items-center gap-1 font-display text-xs font-extrabold sm:text-sm">
                            {GAME_DIFFICULTY_LABELS[level]}
                          </span>
                          <span
                            className={`relative z-10 text-[10px] leading-tight font-semibold tabular-nums sm:text-[11px] ${
                              selected ? 'opacity-85' : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {difficultyHint(engineType, level)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {chapterSelector && (
                <div
                  role={allowMix ? 'group' : undefined}
                  aria-label={allowMix ? 'Tryb wyboru zakresu' : undefined}
                >
                  {isCompactTwoChipScope ? (
                    <div
                      role="radiogroup"
                      aria-label={chapterSelector.groupLabel ?? 'Wybierz kategorię'}
                      className="grid grid-cols-2 gap-1.5 sm:gap-2"
                    >
                      {singleChapterOptions.map((option, idx) => {
                        const selected = chapterSelector.selectedChapterId === option.id;
                        const number = option.label.match(/^(\d+)\.\s*/)?.[1] ?? idx + 1;
                        return (
                          <PickerOption
                            key={option.id}
                            name={`${pickerId}-chapter`}
                            selected={selected}
                            onSelect={() => chapterSelector.onSelectChapter(option.id)}
                            className="justify-center gap-1.5 px-2 py-2 text-xs sm:text-sm"
                          >
                            <span className="sr-only">{number}. </span>
                            {selected && <Check aria-hidden="true" size={14} strokeWidth={3} className="shrink-0" />}
                            <span className="min-w-0 truncate">{option.label.replace(/^\d+\.\s*/, '')}</span>
                          </PickerOption>
                        );
                      })}
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-expanded={scopeExpanded}
                        aria-controls={`${pickerId}-scope-drawer`}
                        onClick={() => {
                          soundEngine.play('tap');
                          setScopeExpanded((prev) => !prev);
                        }}
                        className="flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left shadow-[0_4px_0_0_var(--border-3d-edge)] transition-all hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-safe:active:translate-y-[2px] motion-safe:active:shadow-[0_1px_0_0_var(--border-3d-edge)]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="grid size-7 shrink-0 place-items-center rounded-xl border border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/16 text-[var(--accent-text)]">
                            {!isSingleChapterSelected && allowMix ? (
                              <Shuffle aria-hidden="true" className="size-3.5" />
                            ) : selectedChapterNumber ? (
                              <span className="font-display text-xs font-extrabold tabular-nums">
                                {selectedChapterNumber}
                              </span>
                            ) : (
                              <Layers aria-hidden="true" className="size-3.5" />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                              {allowMix ? 'Zakres pytań' : (chapterSelector.groupLabel ?? 'Kategoria')}
                            </span>
                            <span className="block truncate font-display text-xs font-extrabold text-[var(--text-primary)] sm:text-sm">
                              {activeScopeTitle}
                            </span>
                          </span>
                        </span>

                        <span className="flex shrink-0 items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-extrabold text-[var(--accent-text)]">
                          <span>{scopeExpanded ? 'Gotowe' : 'Zmień'}</span>
                          <ChevronDown
                            aria-hidden="true"
                            className={`size-3.5 transition-transform duration-200 ${
                              scopeExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </span>
                      </button>

                      <AnimatePresence initial={false}>
                        {scopeExpanded && (
                          <motion.div
                            id={`${pickerId}-scope-drawer`}
                            initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                            transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY}
                            className="overflow-hidden"
                          >
                            <div
                              role="radiogroup"
                              aria-label={
                                allowMix
                                  ? 'Wybierz dział'
                                  : (chapterSelector.groupLabel ?? 'Wybierz kategorię')
                              }
                              className={`mt-2 grid max-h-60 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5 sm:gap-2 ${
                                singleChapterOptions.length > 3 ? 'sm:grid-cols-4' : ''
                              }`}
                            >
                              {allowMix && (
                                <PickerOption
                                  name={`${pickerId}-chapter`}
                                  selected={!isSingleChapterSelected}
                                  onSelect={() => chapterSelector.onSelectChapter(null)}
                                  className="col-span-full justify-center gap-2 px-2.5 py-2 text-xs sm:text-sm"
                                >
                                  <Shuffle aria-hidden="true" size={15} strokeWidth={2.5} />
                                  <span>{mixLabel}</span>
                                  {!isSingleChapterSelected && (
                                    <Check aria-hidden="true" size={15} strokeWidth={3} />
                                  )}
                                </PickerOption>
                              )}
                              {singleChapterOptions.map((option, idx) => {
                                const selected = chapterSelector.selectedChapterId === option.id;
                                const number = option.label.match(/^(\d+)\.\s*/)?.[1] ?? idx + 1;
                                return (
                                  <PickerOption
                                    key={option.id}
                                    name={`${pickerId}-chapter`}
                                    selected={selected}
                                    onSelect={() => chapterSelector.onSelectChapter(option.id)}
                                    className="gap-1.5 px-2 py-1.5 text-xs leading-tight sm:gap-2"
                                  >
                                    <span
                                      className={`relative grid size-5 shrink-0 place-items-center rounded-md tabular-nums sm:size-6 ${
                                        selected
                                          ? 'bg-[var(--on-accent)] text-[var(--accent-primary)]'
                                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                                      }`}
                                    >
                                      {number}
                                      {selected && (
                                        <Check
                                          aria-hidden="true"
                                          strokeWidth={4}
                                          className="absolute -right-1 -bottom-1 size-3 rounded-full bg-[var(--on-accent)] p-px"
                                        />
                                      )}
                                    </span>
                                    <span className="min-w-0 text-balance [overflow-wrap:anywhere]">
                                      {option.label.replace(/^\d+\.\s*/, '')}
                                    </span>
                                  </PickerOption>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.div>
      )}

      {stage !== 'intro' && (
        <>
          {/* Flagowe gry wyświetlają własny HUD podczas rozgrywki; w podsumowaniu wynik nie jest dublowany. */}
          {stage === 'playing' &&
            !isSurfer &&
            engineType !== 'memory_match' &&
            engineType !== 'speed_swipe' && (
            <>
              {/* Mobile: compact floating top game bar (Back/Exit, Timer, Score, Combo, Progress). */}
              <div className="mb-2 flex shrink-0 items-center gap-2 sm:hidden">
                {onExit && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('tap');
                      onExit();
                    }}
                    aria-label="Wyjdź z gry"
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-[0_2px_0_0_var(--border-3d-edge)] transition-[transform,box-shadow] duration-100 active:translate-y-[2px] active:shadow-none focus-visible:outline-2 focus-visible:outline-[var(--accent-text)]"
                  >
                    <ArrowLeft aria-hidden="true" className="size-4" />
                  </button>
                )}
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 shadow-[0_2px_0_0_var(--border-3d-edge)]">
                  <span
                    className="font-display text-sm font-extrabold tabular-nums text-[var(--text-primary)]"
                    aria-label={`Wynik rundy: ${liveScorePercent} procent`}
                  >
                    {liveScorePercent}%
                  </span>
                  <span className="text-[10px] font-bold tabular-nums text-[var(--text-secondary)]">
                    {formatElapsedTime(elapsedSeconds)}
                  </span>
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                      combo >= 2
                        ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    ×{comboMultiplier.toFixed(1)}
                  </span>
                </div>
              </div>
              {/* Mobile progress bar — thin, full-width, below the floating bar. */}
              <div
                className="mb-2 h-1.5 w-full shrink-0 overflow-hidden rounded-full bg-[var(--bg-elevated)] sm:hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progressFraction * 100)}
                aria-label="Postęp rundy"
              >
                <div
                  className={`h-full rounded-full bg-[var(--success)] ${
                    reducedMotion ? 'transition-none' : 'transition-[width] duration-300'
                  }`}
                  style={{ width: `${Math.round(progressFraction * 100)}%` }}
                />
              </div>
              {/* Desktop: original card HUD. */}
              <div className="mb-3 hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:block">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span
                    className="font-display text-lg font-extrabold tabular-nums text-[var(--text-primary)]"
                    aria-label={`Wynik rundy: ${liveScorePercent} procent`}
                  >
                    {liveScorePercent}%
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                      combo >= 2
                        ? 'bg-[var(--accent-primary)] text-[var(--on-accent)]'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Combo ×{comboMultiplier.toFixed(1)} ({combo})
                  </span>
                </div>
                <div
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progressFraction * 100)}
                  aria-label="Postęp rundy"
                >
                  <div
                    className={`h-full rounded-full bg-[var(--success)] ${
                      reducedMotion ? 'transition-none' : 'transition-[width] duration-300'
                    }`}
                    style={{ width: `${Math.round(progressFraction * 100)}%` }}
                  />
                </div>
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-2 min-h-[1.25rem] text-xs text-[var(--text-secondary)]"
                >
                  {whyNote}
                </p>
              </div>
            </>
          )}

          {stage === 'playing' && (
            <div className={isSurfer ? undefined : 'flex min-h-0 flex-1 flex-col'}>
              {renderEngine()}
            </div>
          )}

          {stage === 'round_feedback' && (
            <p className="py-8 text-center font-display text-lg font-extrabold text-[var(--text-primary)]">
              {isSurfer ? 'Koniec biegu!' : 'Runda zakończona!'}
            </p>
          )}

          {stage === 'summary' && lastResult && (() => {
            const summaryTier = getGameSummaryTier(lastResult.scorePercent);
            const TierIcon = summaryTier.Icon;
            const summaryXp = lastReward ? lastReward.xpAwarded : lastResult.xpEarned;
            const summaryCoins = lastReward?.coinsAwarded ?? lastResult.coinsEarned;

            return (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={reducedMotion ? { duration: 0 } : SPRING_SNAPPY}
              className="min-w-0 overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-center shadow-[0_5px_0_0_var(--border-3d-edge)] sm:p-6"
            >
              {isNewRecord && (
                <p role="status" className="mb-3">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)]">
                    <Trophy aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>Nowy rekord!</span>
                  </span>
                </p>
              )}

              {/* Celebratory Score Ring + Tiered Badge */}
              <div
                data-summary-tier={summaryTier.key}
                className="flex min-w-0 flex-col items-center gap-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-center shadow-[0_4px_0_0_var(--border-3d-edge)] min-[380px]:flex-row min-[380px]:text-left sm:gap-5 sm:p-4"
              >
                <SummaryScoreRing
                  percent={lastResult.scorePercent}
                  colorClass={summaryTier.ringColorClass}
                  subLabel={isSurfer ? 'celność' : undefined}
                  reducedMotion={reducedMotion}
                />

                <div className="min-w-0 flex-1 space-y-1.5">
                  <span
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide shadow-[0_2px_0_0_var(--border-3d-edge)] ${summaryTier.badgeClass}`}
                  >
                    <TierIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{summaryTier.label}</span>
                  </span>

                  {isSurfer ? (
                    <motion.p
                      initial={reducedMotion ? false : { scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="font-display text-3xl leading-tight font-extrabold tabular-nums text-[var(--text-primary)] sm:text-4xl"
                    >
                      {lastResult.surferScore ?? 0}
                      <span className="ml-1.5 text-base font-bold text-[var(--text-secondary)] sm:text-lg">
                        pkt
                      </span>
                    </motion.p>
                  ) : (
                    <h2 className="font-display text-lg leading-snug font-extrabold text-[var(--text-primary)] break-words sm:text-xl">
                      {name ?? ENGINE_LABELS[engineType]}
                    </h2>
                  )}

                  <p className="text-xs leading-snug text-[var(--text-secondary)]">
                    {summaryTier.hint}
                  </p>
                </div>
              </div>

              {isSurfer ? (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3">
                    <SummaryStatTile
                      icon={<Flame aria-hidden="true" className="size-4" />}
                      iconClassName="text-[var(--combo-fire)]"
                      value={lastResult.surferBestStreak ?? lastResult.bestCombo}
                      label="Najdłuższa seria"
                    />
                    <SummaryStatTile
                      icon={<Check aria-hidden="true" className="size-4" />}
                      iconClassName="text-[var(--success-text)]"
                      value={lastResult.surferGatesCleared ?? lastResult.correctMoves}
                      label="Trafione bramki"
                    />
                    <SummaryStatTile
                      icon={<Trophy aria-hidden="true" className="size-4" />}
                      iconClassName="text-[var(--accent-text)]"
                      value={`${lastResult.scorePercent}%`}
                      label="Celność"
                      className="col-span-2 min-[420px]:col-span-1"
                    />
                  </div>

                  {surferSettling ? (
                    <p
                      role="status"
                      aria-live="polite"
                      className="mt-3.5 text-sm font-semibold text-[var(--text-secondary)]"
                    >
                      Zapisywanie wyniku…
                    </p>
                  ) : lastReward?.verifiedByServer ? (
                    <div className="mt-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 shadow-[0_3px_0_0_var(--border-3d-edge)]">
                      <p className="text-sm font-extrabold text-[var(--accent-text)]">
                        {lastReward.xpAwarded > 0 || (lastReward.coinsAwarded ?? 0) > 0
                          ? `Potwierdzona nagroda: +${lastReward.xpAwarded} XP · +${lastReward.coinsAwarded ?? 0} monet`
                          : 'Bieg potwierdzony, zapisano rekord'}
                      </p>
                      {lastReward.dailyRewardLimit ? (
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {lastReward.isDailyLimitReached
                            ? `Limit dzienny (${lastReward.dailyRewardLimit}/${lastReward.dailyRewardLimit}) osiągnięty (tryb treningowy)`
                            : `Nagradzane biegi dziś: ${lastReward.dailyRewardCount}/${lastReward.dailyRewardLimit}`}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-3.5 text-xs font-semibold text-[var(--text-secondary)]">
                      {surferSettleNotice ??
                        'Tryb treningowy: zapisano rekord treningowy (bez XP i monet).'}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <SummaryStatTile
                      icon={<Check aria-hidden="true" className="size-4" />}
                      iconClassName="text-[var(--success-text)]"
                      value={lastResult.correctMoves}
                      label="Poprawne"
                    />
                    <SummaryStatTile
                      icon={<Layers aria-hidden="true" className="size-4" />}
                      iconClassName={
                        lastResult.wrongMoves > 0
                          ? 'text-[var(--danger-text)]'
                          : 'text-[var(--text-secondary)]'
                      }
                      value={lastResult.wrongMoves}
                      label="Błędy"
                    />
                    <SummaryStatTile
                      icon={<Flame aria-hidden="true" className="size-4" />}
                      iconClassName="text-[var(--combo-fire)]"
                      value={lastResult.bestCombo}
                      label="Najlepsze combo"
                    />
                    <SummaryStatTile
                      icon={<Zap aria-hidden="true" className="size-4" />}
                      iconClassName="text-[var(--accent-text)]"
                      value={`+${summaryXp} XP`}
                      label={`+${summaryCoins} monet`}
                    />
                  </div>
                  {props.engineType === 'step_builder' && props.config.explanation ? (
                    <p className="mt-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-left text-xs leading-relaxed text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)]">
                      {props.config.explanation}
                    </p>
                  ) : null}
                  {lastReward?.dailyRewardLimit ? (
                    <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                      {lastReward.isDailyLimitReached
                        ? `Limit dzienny (${lastReward.dailyRewardLimit}/${lastReward.dailyRewardLimit}) osiągnięty (runda treningowa)`
                        : `Nagradzane rundy dziś: ${lastReward.dailyRewardCount}/${lastReward.dailyRewardLimit}`}
                    </p>
                  ) : null}
                </>
              )}
              {swipeMistakes.length > 0 && (
                <div className="mt-4 text-left">
                  <button
                    type="button"
                    onClick={() => setShowMistakes((v) => !v)}
                    className="flex min-h-[44px] w-full cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-[transform,box-shadow,border-color] duration-150 hover:border-[var(--accent-primary)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-[var(--accent-text)] sm:text-sm"
                  >
                    <span>
                      Przejrzyj pomyłki ({swipeMistakes.length})
                    </span>
                    <span className="shrink-0 text-[var(--accent-text)]">
                      {showMistakes ? 'Ukryj' : 'Rozwiń'}
                    </span>
                  </button>
                  {showMistakes && (
                    <ul className="mt-2 space-y-2">
                      {swipeMistakes.map((item, idx) => (
                        <li
                          key={idx}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed shadow-[0_2px_0_0_var(--border-3d-edge)]"
                        >
                          <p className="font-bold text-[var(--text-primary)]">
                            <MathText text={item.prompt} />
                          </p>
                          <p className="mt-1 text-[var(--danger-text)]">
                            Twój wybór: <MathText text={item.chosenLabel} />
                          </p>
                          <p className="text-[var(--success-text)]">
                            Poprawnie: <MathText text={item.correctLabel} />
                          </p>
                          {item.note ? (
                            <p className="mt-1 text-[var(--text-secondary)]">
                              <MathText text={item.note} />
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Co dalej?
                </p>
                {(() => {
                  const earnedCoins = lastReward?.coinsAwarded ?? lastResult.coinsEarned ?? 0;
                  const currentCoins = appState.coins;
                  const missingForShield = Math.max(0, STREAK_SHIELD_PRICE - currentCoins);
                  const shieldProgressPercent = Math.min(
                    100,
                    Math.round((currentCoins / STREAK_SHIELD_PRICE) * 100)
                  );
                  return (
                    <div className="mb-3 min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-left shadow-[0_3px_0_0_var(--border-3d-edge)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
                          <ShieldCheck
                            aria-hidden="true"
                            className="size-4 shrink-0 text-[var(--accent-text)]"
                          />
                          <span>Tarcza Serii ({STREAK_SHIELD_PRICE} monet)</span>
                          {earnedCoins > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-primary-edge)]/40 bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--accent-text)]">
                              +{earnedCoins} z rundy
                            </span>
                          )}
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold tabular-nums text-[var(--accent-text)]">
                          <Coins aria-hidden="true" className="size-3.5 shrink-0" />
                          {currentCoins} / {STREAK_SHIELD_PRICE}
                        </span>
                      </div>

                      <div
                        aria-hidden="true"
                        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]"
                      >
                        <div
                          className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-300"
                          style={{ width: `${shieldProgressPercent}%` }}
                        />
                      </div>

                      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="min-w-0 text-xs leading-snug text-[var(--text-secondary)]">
                          {currentCoins >= STREAK_SHIELD_PRICE
                            ? `Masz już wystarczająco monet na Tarczę Serii (${STREAK_SHIELD_PRICE} monet) lub kosmetyki w Sklepie Lumi.`
                            : earnedCoins > 0
                              ? `+${earnedCoins} monet przybliża Cię do celu. Brakuje ${missingForShield} monet do Tarczy Serii. W Sklepie Lumi czekają też akcesoria Lumi.`
                              : `Brakuje ${missingForShield} monet do Tarczy Serii. Sprawdź też kosmetyki i akcesoria w Sklepie Lumi.`}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.play('tap');
                            setActiveTab('profile', 'shop');
                          }}
                          className="inline-flex min-h-[44px] shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-extrabold font-display text-[var(--accent-text)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-[transform,box-shadow,border-color] duration-150 hover:border-[var(--accent-primary)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                        >
                          <ShoppingBag aria-hidden="true" className="size-3.5 shrink-0" />
                          <span>Sklep Lumi</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
                <div className="flex flex-col gap-2.5">
                  {difficultySelector && nextDifficulty && (
                    <TactileButton
                      variant="secondary"
                      size="lg"
                      fullWidth
                      onClick={handleNextLevel}
                      className="touch-manipulation min-w-0 whitespace-normal text-center leading-tight max-[360px]:px-4 max-[360px]:text-sm"
                    >
                      Wyższy poziom · {GAME_DIFFICULTY_LABELS[nextDifficulty]}
                    </TactileButton>
                  )}
                  {onNextAction ? (
                    <TactileButton
                      size="lg"
                      fullWidth
                      onClick={() => {
                        soundEngine.play('tap');
                        onNextAction();
                      }}
                      className="touch-manipulation min-w-0 whitespace-normal text-center leading-tight max-[360px]:px-4 max-[360px]:text-sm"
                    >
                      {nextActionLabel ?? 'Następna gra'}
                    </TactileButton>
                  ) : (
                    <TactileButton
                      size="lg"
                      fullWidth
                      onClick={startRound}
                      className="touch-manipulation min-w-0 whitespace-normal text-center leading-tight max-[360px]:px-4 max-[360px]:text-sm"
                    >
                      Zagraj ponownie
                    </TactileButton>
                  )}
                  {onExit && (
                    <TactileButton
                      variant="secondary"
                      size="lg"
                      fullWidth
                      onClick={() => {
                        soundEngine.play('tap');
                        onExit();
                      }}
                      className="touch-manipulation min-w-0 whitespace-normal text-center leading-tight max-[360px]:px-4 max-[360px]:text-sm"
                    >
                      {exitLabel ?? 'Wróć do gier'}
                    </TactileButton>
                  )}
                </div>
              </div>
            </motion.div>
            );
          })()}
        </>
      )}
    </section>
  );
}
