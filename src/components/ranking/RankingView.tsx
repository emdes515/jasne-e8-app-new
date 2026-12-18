'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  Medal,
  RefreshCw,
  Rocket,
  Shield,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { CloudAccountModal, useCloudAuthUser } from '../auth/CloudAccountModal';
import { buildLeaderboard, computeE8Rating, type RankingPlayer } from '../../data/rankingMock';
import { getRankForXp } from '../../lib/gamification';
import { PLAYER_TITLE_LABELS } from '../../data/shopCatalog';
import type { LumiLoadout } from '../../types/domain';
import { LumiMascot } from '../mascot/LumiMascot';
import { BottomSheet } from '../ui/BottomSheet';
import { TactileButton } from '../ui/TactileButton';
import { RankingPodium, type PodiumDisplayItem } from './RankingPodium';
import {
  buildMockXpBoard,
  buildSurferBoard,
  buildXpBoard,
  formatDisplayNickname,
  isMaskedPlayerProfile,
  resolveSurferOwnPlacement,
  resolveXpOwnPlacement,
  slicePodium,
  SURFER_BOARD_SIZE,
  XP_BOARD_SIZE,
  type OwnPlacement,
} from './rankingBoard';

interface CloudRankingPlayer {
  id: string;
  nickname: string;
  xp: number;
  streakDays: number;
  bestCombo: number;
  rankId: string | null;
  avatarLoadout: Partial<LumiLoadout> | null;
  isMe?: boolean;
}

interface CloudSurferEntry {
  id: string;
  nickname: string;
  score: number;
  bestStreak: number;
  avatarLoadout: Partial<LumiLoadout> | null;
  isMe?: boolean;
}

interface RankingPayload {
  players: CloudRankingPlayer[];
  surfer: CloudSurferEntry[];
  me: { xp: number | null; surferBestScore: number | null } | null;
  source?: string;
}

type BoardTab = 'xp' | 'surfer';

type LeaderboardEntry = RankingPlayer & {
  rank: number;
  isTied: boolean;
  rating: number;
  bestCombo?: number;
  isCloudEntry?: boolean;
  isMe?: boolean;
  isMasked?: boolean;
};

const DEFAULT_LOADOUT: LumiLoadout = {
  colorScheme: 'gold_spark',
  headgear: 'none',
  eyewear: 'none',
  aura: 'none',
  profileFrame: 'default_frame',
  playerTitle: 'novice_title',
};

function normalizeLoadout(raw: Partial<LumiLoadout> | null | undefined): LumiLoadout {
  if (!raw) return DEFAULT_LOADOUT;
  return {
    colorScheme: raw.colorScheme ?? DEFAULT_LOADOUT.colorScheme,
    headgear: raw.headgear ?? DEFAULT_LOADOUT.headgear,
    eyewear: raw.eyewear ?? DEFAULT_LOADOUT.eyewear,
    aura: raw.aura ?? DEFAULT_LOADOUT.aura,
    profileFrame: raw.profileFrame ?? DEFAULT_LOADOUT.profileFrame,
    playerTitle:
      raw.playerTitle && raw.playerTitle in PLAYER_TITLE_LABELS
        ? raw.playerTitle
        : DEFAULT_LOADOUT.playerTitle,
  };
}

const RANKING_SKELETON_ROWS = 3;

const MEDAL_ARIA_LABELS: Record<number, string> = {
  1: 'Złoty medal · 1. miejsce',
  2: 'Srebrny medal · 2. miejsce',
  3: 'Brązowy medal · 3. miejsce',
};

const PODIUM_COLORS: Record<number, string> = {
  1: 'var(--medal-gold)',
  2: 'var(--medal-silver)',
  3: 'var(--medal-bronze)',
};

function rowStyle(rank: number, isMe?: boolean) {
  const color = isMe ? 'var(--accent-primary)' : PODIUM_COLORS[rank];
  const borderColor = isMe
    ? 'var(--accent-primary)'
    : color
    ? `color-mix(in srgb, ${color} 55%, var(--border-subtle))`
    : 'var(--border-subtle)';
  const edge = isMe
    ? 'var(--accent-primary-edge)'
    : color
    ? `color-mix(in srgb, ${color} 55%, var(--border-3d-edge))`
    : 'var(--border-3d-edge)';

  return {
    borderColor,
    background: color
      ? `linear-gradient(110deg, color-mix(in srgb, ${color} ${isMe ? 16 : 12}%, var(--bg-surface)), var(--bg-surface) 75%)`
      : 'var(--bg-surface)',
    boxShadow: `0 3px 0 ${edge}, 0 6px 10px rgb(0 0 0 / 6%)`,
  };
}

function ownCardStyle(placement: OwnPlacement) {
  const highlighted =
    placement.status === 'on_podium' ||
    placement.status === 'in_top_board' ||
    placement.status === 'outside_top_board' ||
    placement.status === 'guest';

  const borderColor = highlighted ? 'var(--accent-primary)' : 'var(--border-subtle)';
  const edgeColor = highlighted ? 'var(--accent-primary-edge)' : 'var(--border-3d-edge)';

  return {
    borderColor,
    background: highlighted
      ? 'linear-gradient(125deg, color-mix(in srgb, var(--accent-primary) 15%, var(--bg-surface)), var(--bg-surface) 72%)'
      : 'var(--bg-surface)',
    boxShadow: `0 4px 0 ${edgeColor}, 0 8px 16px rgb(0 0 0 / 8%)`,
  };
}

function LeagueBanner({ xp, live, onAction }: { xp: number; live: boolean; onAction: () => void }) {
  const { currentRank, nextRank, progressPercent, xpToNext } = getRankForXp(xp);
  return (
    <section
      aria-label="Twoja liga XP"
      className="rounded-3xl border-2 p-4 sm:p-5 flex flex-wrap items-center gap-4 min-w-0"
      style={rowStyle(1, true)}
    >
      <div className="flex flex-1 basis-56 min-w-0 items-center gap-3">
        <div
          className="grid size-12 sm:size-14 shrink-0 place-items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--medal-gold)]"
          style={{ boxShadow: '0 3px 0 var(--border-3d-edge)' }}
        >
          <Trophy className="size-6 sm:size-8" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <h2 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] truncate">
              {currentRank.name}
            </h2>
            <span className="text-xs font-bold tabular-nums text-[var(--accent-text)] shrink-0">
              {xp} XP
            </span>
          </div>
          <div aria-hidden="true" className="h-2.5 rounded-full bg-[var(--bg-canvas)] shadow-inner">
            <div
              className="h-full rounded-full bg-[var(--accent-primary)] motion-safe:transition-[width]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {nextRank
              ? `Do awansu na poziom „${nextRank.name}” brakuje ${xpToNext} XP.`
              : 'Masz najwyższą rangę w lidze!'}
          </p>
        </div>
      </div>
      <TactileButton size="sm" onClick={onAction} className="w-full sm:w-auto">
        <Zap className="size-4 shrink-0" aria-hidden="true" />
        <span>{live ? 'Zdobywaj XP w Surferze' : 'Zdobywaj XP w Nauce'}</span>
      </TactileButton>
    </section>
  );
}

function RankBadge({ rank }: { rank: number }) {
  const medalColor =
    rank === 1
      ? 'text-[var(--medal-gold)]'
      : rank === 2
      ? 'text-[var(--medal-silver)]'
      : rank === 3
      ? 'text-[var(--medal-bronze)]'
      : 'text-[var(--text-secondary)]';
  return (
    <div className={`w-7 text-center font-extrabold font-display tabular-nums shrink-0 ${medalColor}`}>
      {rank <= 3 ? (
        <Medal className="w-5 h-5 mx-auto" role="img" aria-label={MEDAL_ARIA_LABELS[rank]} />
      ) : (
        <span aria-label={`Pozycja ${rank}`}>#{rank}</span>
      )}
    </div>
  );
}

function RankingSkeletonRows() {
  return (
    <div
      role="status"
      aria-label="Ładowanie rankingu"
      aria-busy="true"
      className="space-y-2.5"
    >
      {Array.from({ length: RANKING_SKELETON_ROWS }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 sm:px-5 py-3 flex items-center gap-3"
          style={{ boxShadow: '0 3px 0 var(--border-3d-edge)' }}
        >
          <div className="w-7 h-7 rounded-lg bg-[var(--bg-elevated)] shrink-0 animate-pulse motion-reduce:animate-none" />
          <div className="w-9 h-9 rounded-xl bg-[var(--bg-elevated)] shrink-0 animate-pulse motion-reduce:animate-none" />
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="h-4 w-28 max-w-full rounded-lg bg-[var(--bg-elevated)] animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-40 max-w-full rounded-lg bg-[var(--bg-elevated)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-4 w-12 rounded-lg bg-[var(--bg-elevated)] shrink-0 animate-pulse motion-reduce:animate-none" />
        </div>
      ))}
      <p className="sr-only">Ładowanie rankingu…</p>
    </div>
  );
}

function OwnRankCard({
  placement,
  loadout,
  tab,
  onOpenAccount,
  onPlaySurfer,
}: {
  placement: OwnPlacement;
  loadout: LumiLoadout;
  tab: BoardTab;
  onOpenAccount: () => void;
  onPlaySurfer: () => void;
}) {
  if (placement.status === 'loading') {
    return (
      <section
        aria-label="Twoje miejsce"
        aria-busy="true"
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 flex items-center justify-between gap-3"
        style={{ boxShadow: '0 4px 0 var(--border-3d-edge)' }}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] shrink-0 animate-pulse motion-reduce:animate-none" />
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="h-3.5 w-28 max-w-full rounded bg-[var(--bg-elevated)] animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-44 max-w-full rounded bg-[var(--bg-elevated)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
        <div className="h-8 w-14 rounded-xl bg-[var(--bg-elevated)] shrink-0 animate-pulse motion-reduce:animate-none" />
      </section>
    );
  }

  if (placement.status === 'guest') {
    return (
      <section
        aria-label="Konto ucznia"
        className="rounded-2xl border-2 p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-3 min-w-0"
        style={ownCardStyle(placement)}
      >
        <div className="min-w-0 flex-1 basis-48 space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold font-display text-[var(--accent-text)]">
            <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Twoje miejsce</span>
          </div>
          <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
            {placement.headline}
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{placement.detail}</p>
        </div>
        <TactileButton variant="primary" size="sm" onClick={onOpenAccount} className="w-full sm:w-auto">
          Załóż konto
        </TactileButton>
      </section>
    );
  }

  return (
    <section
      aria-label="Twoje miejsce"
      className="rounded-2xl border-2 px-3.5 py-3 sm:px-4 flex flex-wrap items-center justify-between gap-3 min-w-0"
      style={ownCardStyle(placement)}
    >
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 basis-48">
        {placement.status === 'local_unavailable' ? (
          <div
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-text)]"
            style={{ boxShadow: '0 2px 0 var(--border-3d-edge)' }}
          >
            <Rocket className="w-5 h-5" aria-hidden="true" />
          </div>
        ) : (
          <div className="shrink-0">
            <LumiMascot
              mood={placement.status === 'on_podium' ? 'celebrate' : 'happy'}
              loadout={loadout}
              size="xs"
              decorative
            />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-extrabold font-display text-[var(--accent-text)]">
              Twoje miejsce
            </span>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
              {placement.statusLabel}
            </span>
          </div>
          <div className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)] truncate">
            {placement.headline}
          </div>
          <div className="text-xs text-[var(--text-secondary)] tabular-nums">
            {placement.detail}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-auto">
        {tab === 'surfer' && placement.status === 'unranked' && (
          <TactileButton variant="secondary" size="sm" onClick={onPlaySurfer}>
            Zagraj
          </TactileButton>
        )}
        <div
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 px-3 py-1.5 text-right shrink-0"
          style={{ boxShadow: '0 2px 0 var(--border-3d-edge)' }}
        >
          <div className="text-base sm:text-xl font-extrabold font-display text-[var(--accent-text)] tabular-nums whitespace-nowrap">
            {placement.badgeText}
          </div>
        </div>
      </div>
    </section>
  );
}

export function RankingView() {
  const { state, setActiveTab } = useAppState();
  const { user: accountUser, loading: authLoading, configured: cloudConfigured } = useCloudAuthUser();
  const accountUid = accountUser?.uid;
  const [payload, setPayload] = useState<RankingPayload | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<BoardTab>('xp');
  const [accountOpen, setAccountOpen] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<LeaderboardEntry | null>(null);

  const handleRefresh = useCallback(() => {
    setPayload(null);
    setLoadFailed(false);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();

    (async () => {
      // Token pozwala serwerowi oznaczyc moj wiersz (isMe) bez ujawniania uid.
      const token = await accountUser?.getIdToken().catch(() => null);
      const res = await fetch('/api/ranking', {
        cache: 'no-store',
        signal: controller.signal,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data: (Partial<RankingPayload> & { source?: string }) | null = res.ok
        ? await res.json()
        : null;
      if (controller.signal.aborted) return;
      if (!data) {
        setLoadFailed(true);
        setPayload({ players: [], surfer: [], me: null });
        return;
      }
      setLoadFailed(false);
      setPayload({
        players: data.source === 'firestore' && Array.isArray(data.players) ? data.players : [],
        surfer: data.source === 'firestore' && Array.isArray(data.surfer) ? data.surfer : [],
        me: data.me ?? null,
        source: data.source,
      });
    })().catch(() => {
      if (controller.signal.aborted) return;
      // Fallback do rankingMock pozostaje aktywny
      setLoadFailed(true);
      setPayload({ players: [], surfer: [], me: null });
    });

    return () => controller.abort();
  }, [authLoading, accountUser, reloadKey]);

  const cloudPlayers = useMemo(() => payload?.players ?? [], [payload]);
  const isCloudMode = payload?.source === 'firestore';
  const verifiedXp = payload?.me?.xp ?? 0;
  const displayXp = isCloudMode ? verifiedXp : state.xp;
  const isRankingLoading = payload === null;
  // Gosc przy wlaczonej chmurze nie trafia do tablicy: zachecamy do konta.
  const isGuest = cloudConfigured && !authLoading && !accountUser;

  const accuracyPercent = state.accuracyPointsPossible
    ? Math.round((state.accuracyPointsEarned / state.accuracyPointsPossible) * 100)
    : 0;

  const mockBoard = useMemo<LeaderboardEntry[]>(() => {
    const base = buildLeaderboard(state).map((p) => ({
      ...p,
      nickname: formatDisplayNickname(p.nickname, p.isCurrentUser ? 'Ty' : 'Uczeń E8'),
    }));
    return buildMockXpBoard(base);
  }, [state]);

  // W chmurze ranking idzie po XP (tak sortuje serwer), wiec „Twoje miejsce” jest spojne z tablica.
  const xpBoard = useMemo(() => {
    if (!isCloudMode) return null;
    const rating = (xp: number, streakDays: number, acc: number) =>
      computeE8Rating({ xp, streakDays, accuracyPercent: acc });
    const cloud: Array<Omit<LeaderboardEntry, 'rank' | 'isTied'>> = cloudPlayers.map((p) => ({
      uid: p.id,
      nickname: formatDisplayNickname(p.nickname, 'Uczeń E8'),
      xp: Math.max(0, p.xp),
      streakDays: Math.max(0, p.streakDays),
      totalTasksSolved: 0,
      accuracyPercent: 0,
      bestCombo: Math.max(0, p.bestCombo),
      loadout: normalizeLoadout(p.avatarLoadout),
      isCurrentUser: Boolean(p.isMe),
      isMe: Boolean(p.isMe),
      isMasked: isMaskedPlayerProfile(p.nickname, p.avatarLoadout, p.isMe),
      isCloudEntry: true,
      rating: rating(Math.max(0, p.xp), Math.max(0, p.streakDays), 0),
    }));
    const me: Omit<LeaderboardEntry, 'rank' | 'isTied'> | null = accountUid && verifiedXp > 0
      ? {
          uid: accountUid,
          nickname: formatDisplayNickname(state.nickname, 'Ty'),
          xp: verifiedXp,
          streakDays: state.streakDays,
          totalTasksSolved: state.totalTasksSolved,
          accuracyPercent,
          bestCombo: state.bestCombo,
          loadout: state.loadout,
          isCurrentUser: true,
          isMe: true,
          isMasked: false,
          isCloudEntry: false,
          rating: rating(verifiedXp, state.streakDays, accuracyPercent),
        }
      : null;
    return buildXpBoard(cloud, me);
  }, [isCloudMode, cloudPlayers, accountUid, state, accuracyPercent, verifiedXp]);

  const leaderboard: LeaderboardEntry[] = xpBoard ? xpBoard.rows : mockBoard;
  const myEntry = leaderboard.find((p) => p.isCurrentUser);
  const myXpRank = xpBoard ? xpBoard.myRank : myEntry?.rank ?? null;
  const myXpTied = xpBoard ? xpBoard.myIsTied : Boolean(myEntry?.isTied);

  const surferBoard = useMemo(() => {
    const raw = (payload?.surfer ?? []).map((entry) => ({
      ...entry,
      nickname: formatDisplayNickname(entry.nickname, 'Uczeń E8'),
      score: Math.max(0, entry.score),
      bestStreak: Math.max(0, entry.bestStreak),
      loadout: normalizeLoadout(entry.avatarLoadout),
      isMasked: isMaskedPlayerProfile(entry.nickname, entry.avatarLoadout, entry.isMe),
    }));
    return buildSurferBoard(raw);
  }, [payload]);

  const mySurferEntry = surferBoard.find((entry) => entry.isMe);
  const mySurferRank = mySurferEntry?.rank ?? null;
  const mySurferBest = mySurferEntry ? mySurferEntry.score : payload?.me?.surferBestScore ?? null;
  const lastSurferScore =
    surferBoard.length >= SURFER_BOARD_SIZE
      ? surferBoard[surferBoard.length - 1]?.score ?? null
      : null;

  const ownPlacement = useMemo(() => {
    if (tab === 'xp') {
      return resolveXpOwnPlacement({
        isLoading: isRankingLoading,
        isGuest,
        isCloudMode,
        boardSize: XP_BOARD_SIZE,
        myRank: myXpRank,
        isTied: myXpTied,
        missingXp: xpBoard ? xpBoard.missingXp : null,
        xp: displayXp,
        rating: myEntry?.rating,
      });
    }
    return resolveSurferOwnPlacement({
      isLoading: isRankingLoading,
      isGuest,
      hasAccount: Boolean(accountUid),
      boardSize: SURFER_BOARD_SIZE,
      myRank: mySurferRank,
      isTied: Boolean(mySurferEntry?.isTied),
      myBestScore: mySurferBest,
      myBestStreak: mySurferEntry?.bestStreak ?? null,
      cutoffScore: lastSurferScore,
    });
  }, [
    tab,
    isRankingLoading,
    isGuest,
    isCloudMode,
    myXpRank,
    myXpTied,
    xpBoard,
    displayXp,
    myEntry?.rating,
    accountUid,
    mySurferRank,
    mySurferEntry?.isTied,
    mySurferEntry?.bestStreak,
    mySurferBest,
    lastSurferScore,
  ]);

  const xpSplit = useMemo(() => {
    const items: Array<PodiumDisplayItem & { rank: number }> = leaderboard.map((player) => ({
      id: player.uid,
      rank: player.rank,
      isTied: player.isTied,
      nickname: player.nickname,
      loadout: player.loadout,
      isMe: player.isCurrentUser,
      isMasked: player.isMasked,
      scoreValue: isCloudMode ? player.xp : player.rating,
      scoreLabel: isCloudMode ? 'XP' : 'pkt E8',
      metaPrimary: isCloudMode
        ? `${player.streakDays} dni · ${player.bestCombo ?? 0} combo`
        : `${player.streakDays} dni · ${player.accuracyPercent}% cel.`,
      onSelect: () => setSelectedPlayer(player),
    }));
    const podiumData = slicePodium(items);
    const restRows = slicePodium(leaderboard).rest;
    return { slots: podiumData.slots, rest: restRows };
  }, [leaderboard, isCloudMode]);

  const surferSplit = useMemo(() => {
    const items: Array<PodiumDisplayItem & { rank: number }> = surferBoard.map((entry) => ({
      id: entry.id,
      rank: entry.rank,
      isTied: entry.isTied,
      nickname: entry.nickname,
      loadout: entry.loadout,
      isMe: entry.isMe,
      isMasked: entry.isMasked,
      scoreValue: entry.score,
      scoreLabel: 'pkt',
      metaPrimary: `seria bramek: ${entry.bestStreak}`,
    }));
    const podiumData = slicePodium(items);
    const restRows = slicePodium(surferBoard).rest;
    return { slots: podiumData.slots, rest: restRows };
  }, [surferBoard]);

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-5 min-w-0">
      <header className="study-feature p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--accent-text)]">
            <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isCloudMode ? 'Liga E8 · Ranking na żywo' : 'Liga E8 · Podgląd rankingu'}</span>
          </div>
          <h1 className="page-heading">Ranking ósmoklasistów</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            {isCloudMode
              ? 'Najlepsi uczniowie przygotowujący się do egzaminu ósmoklasisty. Kolejność wyznacza liczba XP.'
              : 'Zobacz swój wynik na tle przykładowych graczy. Punkty E8 łączą XP, serię dni i skuteczność.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRankingLoading}
          aria-label="Odśwież ranking"
          className="min-h-11 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-extrabold font-display text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed motion-safe:transition-transform hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          style={{ boxShadow: '0 3px 0 var(--border-3d-edge)' }}
        >
          <RefreshCw
            className={`w-3.5 h-3.5 shrink-0 ${
              isRankingLoading ? 'animate-spin motion-reduce:animate-none' : ''
            }`}
            aria-hidden="true"
          />
          <span>Odśwież</span>
        </button>
      </header>

      {tab === 'xp' && <LeagueBanner xp={displayXp} live={isCloudMode} onAction={() => setActiveTab(isCloudMode ? 'games' : 'learn')} />}

      {/* Segment: XP / Surfer */}
      <div
        role="group"
        aria-label="Rodzaj rankingu"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5"
      >
        {(
          [
            { id: 'xp', label: 'Liga XP', icon: Trophy },
            { id: 'surfer', label: 'Surfer: rekordy', icon: Rocket },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(id)}
              style={
                active
                  ? { boxShadow: '0 3px 0 var(--border-3d-edge)' }
                  : undefined
              }
              className={`min-h-11 min-w-0 rounded-xl px-2 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-extrabold font-display cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                active
                  ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
                  : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate leading-tight">{label}</span>
            </button>
          );
        })}
      </div>

      {loadFailed && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]"
          style={{ boxShadow: '0 3px 0 var(--border-3d-edge)' }}
        >
          <span className="min-w-0 flex-1 basis-48">
            Nie udało się pobrać rankingu na żywo{tab === 'xp' ? ', widzisz podgląd.' : '.'}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            className="min-h-11 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-extrabold font-display text-[var(--info-text)] cursor-pointer hover:border-[var(--info)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            style={{ boxShadow: '0 2px 0 var(--border-3d-edge)' }}
          >
            Spróbuj ponownie
          </button>
        </div>
      )}

      <OwnRankCard
        placement={ownPlacement}
        loadout={state.loadout}
        tab={tab}
        onOpenAccount={() => setAccountOpen(true)}
        onPlaySurfer={() => setActiveTab('games')}
      />

      {tab === 'xp' ? (
        <section
          aria-label="Tabela rankingu XP"
          className="space-y-4 pb-1"
          aria-busy={isRankingLoading}
        >
          {isRankingLoading ? (
            <RankingSkeletonRows />
          ) : leaderboard.length === 0 ? (
            <div
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-8 text-center space-y-3"
              style={{ boxShadow: '0 4px 0 var(--border-3d-edge)' }}
            >
              <Trophy className="w-8 h-8 mx-auto text-[var(--accent-text)]" aria-hidden="true" />
              <p className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                Brak wyników w lidze XP
              </p>
              <p className="text-xs text-[var(--text-secondary)] max-w-xs mx-auto">
                Zdobądź pierwsze potwierdzone XP w Lumi Surferze.
              </p>
              <TactileButton variant="primary" size="sm" onClick={() => setActiveTab('games')}>
                Przejdź do Gier
              </TactileButton>
            </div>
          ) : (
            <>
              <RankingPodium slots={xpSplit.slots} ariaLabel="Podium Ligi XP" />

              {xpSplit.rest.length > 0 && (
                <ol aria-label="Pozostałe miejsca Ligi XP" className="space-y-2.5">
                  {xpSplit.rest.map((player) => (
                    <li key={player.uid} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedPlayer(player)}
                        style={rowStyle(player.rank, player.isCurrentUser)}
                        className="w-full min-w-0 rounded-2xl border px-2.5 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-3 text-left cursor-pointer motion-safe:transition-transform hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                          <RankBadge rank={player.rank} />

                          <div className="shrink-0">
                            <LumiMascot
                              mood="happy"
                              loadout={player.loadout}
                              size="xs"
                              decorative
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)] truncate"
                                title={player.nickname}
                              >
                                {player.nickname}
                              </span>
                              {player.isCurrentUser && (
                                <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-extrabold font-display text-[var(--on-accent)] shrink-0">
                                  TY
                                </span>
                              )}
                              {player.isTied && (
                                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] shrink-0">
                                  Remis
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-secondary)] tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Flame className="w-3 h-3 text-[var(--combo-fire)]" aria-hidden="true" />
                                {player.streakDays} dni
                              </span>
                              {isCloudMode ? (
                                <span>{player.bestCombo ?? 0} max combo</span>
                              ) : (
                                <>
                                  <span>{player.totalTasksSolved} zadań</span>
                                  <span>{player.accuracyPercent}% celności</span>
                                </>
                              )}
                              {player.isMasked && (
                                <span className="inline-flex items-center gap-1" title="Profil chroniony">
                                  <Shield className="w-3 h-3" aria-hidden="true" />
                                  <span className="sr-only">Profil chroniony</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-sm sm:text-base font-extrabold font-display text-[var(--accent-text)] tabular-nums">
                            {isCloudMode ? player.xp : player.rating}
                          </div>
                          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            {isCloudMode ? 'XP' : 'pkt E8'}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </section>
      ) : (
        <section
          aria-label="Rekordy Lumi Surfer"
          className="space-y-4 pb-1"
          aria-busy={isRankingLoading}
        >
          {isRankingLoading ? (
            <RankingSkeletonRows />
          ) : surferBoard.length === 0 ? (
            <div
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-8 text-center space-y-3"
              style={{ boxShadow: '0 4px 0 var(--border-3d-edge)' }}
            >
              <Rocket className="w-8 h-8 mx-auto text-[var(--accent-text)]" aria-hidden="true" />
              <p className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                Brak rekordów Surfera
              </p>
              <p className="text-xs text-[var(--text-secondary)] max-w-xs mx-auto">
                {isCloudMode
                  ? 'Tu pojawią się najlepsze wyniki z rund Lumi Surfer rozliczonych przez serwer. Zagraj i zajmij pierwsze miejsce!'
                  : 'Rekordy Surfera są dostępne, gdy ranking działa na żywo.'}
              </p>
              <TactileButton variant="secondary" size="sm" onClick={() => setActiveTab('games')}>
                Zagraj w Surfera
              </TactileButton>
            </div>
          ) : (
            <>
              <RankingPodium slots={surferSplit.slots} ariaLabel="Podium Lumi Surfer" />

              {surferSplit.rest.length > 0 && (
                <ol aria-label="Pozostałe rekordy Lumi Surfer" className="space-y-2.5">
                  {surferSplit.rest.map((entry) => (
                    <li key={entry.id} className="min-w-0">
                      <div
                        style={rowStyle(entry.rank, entry.isMe)}
                        className="rounded-2xl border px-2.5 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-3 min-w-0"
                      >
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                          <RankBadge rank={entry.rank} />
                          <div className="shrink-0">
                            <LumiMascot
                              mood="happy"
                              loadout={entry.loadout}
                              size="xs"
                              decorative
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)] truncate"
                                title={entry.nickname}
                              >
                                {entry.nickname}
                              </span>
                              {entry.isMe && (
                                <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-extrabold font-display text-[var(--on-accent)] shrink-0">
                                  TY
                                </span>
                              )}
                              {entry.isTied && (
                                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] shrink-0">
                                  Remis
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--text-secondary)] tabular-nums">
                              <span>najdłuższa seria bramek: {entry.bestStreak}</span>
                              {entry.isMasked && (
                                <span className="inline-flex items-center gap-1" title="Profil chroniony">
                                  <Shield className="w-3 h-3" aria-hidden="true" />
                                  <span className="sr-only">Profil chroniony</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm sm:text-base font-extrabold font-display text-[var(--accent-text)] tabular-nums">
                            {entry.score}
                          </div>
                          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            pkt
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </section>
      )}

      {accountOpen && <CloudAccountModal open onClose={() => setAccountOpen(false)} />}

      {/* Player Profile Modal */}
      <BottomSheet
        open={selectedPlayer !== null}
        onClose={() => setSelectedPlayer(null)}
        title={
          selectedPlayer
            ? `${selectedPlayer.nickname} · #${selectedPlayer.rank}${
                selectedPlayer.isTied ? ' (remis)' : ''
              }`
            : 'Profil gracza'
        }
        subtitle={
          selectedPlayer
            ? `${PLAYER_TITLE_LABELS[selectedPlayer.loadout.playerTitle]} · ${getRankForXp(selectedPlayer.xp).currentRank.name}`
            : undefined
        }
      >
        {selectedPlayer && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 flex items-center gap-4">
              <LumiMascot mood="cool" loadout={selectedPlayer.loadout} size="md" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider font-display text-[var(--accent-text)]">
                  {getRankForXp(selectedPlayer.xp).currentRank.name}
                </div>
                <div className="text-xl font-extrabold font-display text-[var(--text-primary)] tabular-nums">
                  {isCloudMode ? `${selectedPlayer.xp} XP` : `${selectedPlayer.rating} pkt E8`}
                </div>
                <div className="text-xs text-[var(--text-secondary)] tabular-nums truncate">
                  {PLAYER_TITLE_LABELS[selectedPlayer.loadout.playerTitle]}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                <Flame className="w-4 h-4 text-[var(--combo-fire)] mx-auto mb-1" aria-hidden="true" />
                <div className="text-base font-extrabold font-display tabular-nums">
                  {selectedPlayer.streakDays}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">Dni serii</div>
              </div>
              {selectedPlayer.isCloudEntry ? (
                <>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Trophy className="w-4 h-4 text-[var(--accent-text)] mx-auto mb-1" aria-hidden="true" />
                    <div className="text-base font-extrabold font-display tabular-nums">
                      {selectedPlayer.xp}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">XP</div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Zap className="w-4 h-4 text-[var(--info)] mx-auto mb-1" aria-hidden="true" />
                    <div className="text-base font-extrabold font-display tabular-nums">
                      {selectedPlayer.bestCombo ?? 0}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Max combo</div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] mx-auto mb-1" aria-hidden="true" />
                    <div className="text-base font-extrabold font-display tabular-nums">
                      {selectedPlayer.totalTasksSolved}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Zadań</div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Target className="w-4 h-4 text-[var(--info)] mx-auto mb-1" aria-hidden="true" />
                    <div className="text-base font-extrabold font-display tabular-nums">
                      {selectedPlayer.accuracyPercent}%
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Skuteczność</div>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-xl bg-[var(--bg-canvas)]/70 border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              {selectedPlayer.isMasked ? (
                <Shield className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
              ) : (
                <Award className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
              )}
              <span>
                {selectedPlayer.isMasked
                  ? 'Profil prywatny ucznia: nick i wygląd Lumi pozostają ukryte.'
                  : isCloudMode
                  ? 'Ranking na żywo z chmury. Twoje statystyki pochodzą z tego urządzenia.'
                  : 'To podgląd ligi. Twoje statystyki pochodzą z tego urządzenia.'}
              </span>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
