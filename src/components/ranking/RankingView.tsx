'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, Medal, Rocket, Target, Trophy, Zap } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { CloudAccountModal, useCloudAuthUser } from '../auth/CloudAccountModal';
import { buildLeaderboard, computeE8Rating, type RankingPlayer } from '../../data/rankingMock';
import { getRankForXp } from '../../lib/gamification';
import { PLAYER_TITLE_LABELS } from '../../data/shopCatalog';
import type { LumiLoadout } from '../../types/domain';
import { LumiMascot } from '../mascot/LumiMascot';
import { BottomSheet } from '../ui/BottomSheet';
import { TactileButton } from '../ui/TactileButton';
import { buildXpBoard, XP_BOARD_SIZE } from './rankingBoard';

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
  me: { surferBestScore: number | null } | null;
}

type BoardTab = 'xp' | 'surfer';

type LeaderboardEntry = RankingPlayer & {
  rank: number;
  rating: number;
  bestCombo?: number;
  isCloudEntry?: boolean;
  isMe?: boolean;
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

const podiumColors: Record<number, string> = {
  1: 'var(--medal-gold)',
  2: 'var(--medal-silver)',
  3: 'var(--medal-bronze)',
};

function rowStyle(rank: number, isMe?: boolean) {
  const color = isMe ? 'var(--accent-primary)' : podiumColors[rank];
  const edge = color ? `color-mix(in srgb, ${color} 55%, var(--border-subtle))` : 'var(--border-subtle)';
  return {
    borderColor: edge,
    background: color
      ? `linear-gradient(110deg, color-mix(in srgb, ${color} 14%, var(--bg-surface)), var(--bg-surface) 75%)`
      : 'var(--bg-surface)',
    boxShadow: `0 3px 0 ${edge}, 0 6px 10px rgb(0 0 0 / 6%)`,
  };
}

function LeagueBanner({ xp, onLearn }: { xp: number; onLearn: () => void }) {
  const { currentRank, nextRank, progressPercent, xpToNext } = getRankForXp(xp);
  return (
    <section
      aria-label="Twoja liga XP"
      className="rounded-3xl border p-4 sm:p-5 flex flex-wrap items-center gap-4"
      style={rowStyle(1, true)}
    >
      <div className="flex flex-1 basis-60 min-w-0 items-center gap-3">
        <div className="grid size-12 sm:size-16 shrink-0 place-items-center rounded-2xl bg-[var(--bg-surface)] text-[var(--medal-gold)] shadow-[0_4px_0_var(--border-subtle)]">
          <Trophy className="size-7 sm:size-9" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <h2 className="font-display font-extrabold text-lg text-[var(--text-primary)]">{currentRank.name}</h2>
            <span className="text-xs font-bold tabular-nums text-[var(--accent-text)]">{xp} XP</span>
          </div>
          <div aria-hidden="true" className="h-2.5 rounded-full bg-[var(--bg-canvas)] shadow-inner">
            <div className="h-full rounded-full bg-[var(--accent-primary)] motion-safe:transition-[width]" style={{ width: `${progressPercent}%` }} />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {nextRank ? `Do awansu na poziom „${nextRank.name}” brakuje ${xpToNext} XP.` : 'Masz najwyższą rangę w lidze!'}
          </p>
        </div>
      </div>
      <TactileButton size="sm" onClick={onLearn} className="w-full sm:w-auto">
        <Zap className="size-4" aria-hidden="true" /> Zdobywaj XP w Nauce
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
      className="divide-y divide-[var(--border-subtle)]"
    >
      {Array.from({ length: RANKING_SKELETON_ROWS }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="w-full px-3.5 sm:px-5 py-3 flex items-center gap-3"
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

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();

    (async () => {
      // Token pozwala serwerowi oznaczyć mój wiersz (isMe) bez ujawniania uid.
      const token = await accountUser?.getIdToken().catch(() => null);
      const res = await fetch('/api/ranking', {
        cache: 'no-store',
        signal: controller.signal,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data: (Partial<RankingPayload> & { source?: string }) | null = res.ok ? await res.json() : null;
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
  const isCloudMode = cloudPlayers.length > 0;
  const isRankingLoading = payload === null;
  // Gość przy włączonej chmurze nie trafia do tablicy — zachęcamy do konta.
  const isGuest = cloudConfigured && !authLoading && !accountUser;

  const accuracyPercent = state.accuracyPointsPossible
    ? Math.round((state.accuracyPointsEarned / state.accuracyPointsPossible) * 100)
    : 0;

  const mockBoard = useMemo<LeaderboardEntry[]>(() => buildLeaderboard(state), [state]);

  // W chmurze ranking idzie po XP (tak sortuje serwer), więc „Twoje miejsce” jest spójne z tablicą.
  const xpBoard = useMemo(() => {
    if (!isCloudMode) return null;
    const rating = (xp: number, streakDays: number, acc: number) =>
      computeE8Rating({ xp, streakDays, accuracyPercent: acc });
    const cloud: Array<Omit<LeaderboardEntry, 'rank'>> = cloudPlayers.map((p) => ({
      uid: p.id,
      nickname: p.nickname || 'Uczeń E8',
      xp: Math.max(0, p.xp),
      streakDays: Math.max(0, p.streakDays),
      totalTasksSolved: 0,
      accuracyPercent: 0,
      bestCombo: Math.max(0, p.bestCombo),
      loadout: normalizeLoadout(p.avatarLoadout),
      isCurrentUser: Boolean(p.isMe),
      isMe: Boolean(p.isMe),
      isCloudEntry: true,
      rating: rating(Math.max(0, p.xp), Math.max(0, p.streakDays), 0),
    }));
    const me: Omit<LeaderboardEntry, 'rank'> | null = accountUid
      ? {
          uid: accountUid,
          nickname: state.nickname || 'Ty',
          xp: state.xp,
          streakDays: state.streakDays,
          totalTasksSolved: state.totalTasksSolved,
          accuracyPercent,
          bestCombo: state.bestCombo,
          loadout: state.loadout,
          isCurrentUser: true,
          isMe: true,
          isCloudEntry: false,
          rating: rating(state.xp, state.streakDays, accuracyPercent),
        }
      : null;
    return buildXpBoard(cloud, me);
  }, [isCloudMode, cloudPlayers, accountUid, state, accuracyPercent]);

  const leaderboard: LeaderboardEntry[] = xpBoard ? xpBoard.rows : mockBoard;
  const myRank = xpBoard ? xpBoard.myRank : mockBoard.find((p) => p.isCurrentUser)?.rank ?? null;
  const myEntry = leaderboard.find((p) => p.isCurrentUser);

  // Miejsce da się pokazać tylko uczniowi z kontem (albo w lokalnym podglądzie bez chmury).
  const showMyPlace = !isRankingLoading && (tab === 'xp' ? !isCloudMode || Boolean(accountUid) : Boolean(accountUid));

  const surferEntries = payload?.surfer ?? [];
  const mySurferIndex = surferEntries.findIndex((e) => e.isMe);
  const mySurferBest = mySurferIndex >= 0 ? surferEntries[mySurferIndex].score : payload?.me?.surferBestScore ?? null;

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-5">
      <header className="study-feature p-4 sm:p-5 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--accent-text)]">
          <Trophy className="w-4 h-4" />
          <span>{isCloudMode ? 'Liga E8 · Ranking na żywo' : 'Liga E8 · Podgląd rankingu'}</span>
        </div>
        <h1 className="page-heading">Ranking ósmoklasistów</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          {isCloudMode
            ? 'Najlepsi uczniowie przygotowujący się do egzaminu ósmoklasisty. Kolejność wyznacza liczba XP.'
            : 'Zobacz swój wynik na tle przykładowych graczy. Punkty E8 łączą XP, serię dni i skuteczność.'}
        </p>
      </header>

      {tab === 'xp' && <LeagueBanner xp={state.xp} onLearn={() => setActiveTab('learn')} />}

      {/* Segment: XP / Surfer */}
      <div role="group" aria-label="Rodzaj rankingu" className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-elevated)] p-1">
        {(
          [
            { id: 'xp', label: 'Liga XP', icon: Trophy },
            { id: 'surfer', label: 'Surfer — rekordy', icon: Rocket },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-11 rounded-xl px-2 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-extrabold font-display cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
              tab === id
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="leading-tight">{label}</span>
          </button>
        ))}
      </div>

      {loadFailed && (
        <div role="alert" className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span>Nie udało się pobrać rankingu na żywo{tab === 'xp' ? ' — widzisz podgląd.' : '.'}</span>
          <button
            type="button"
            onClick={() => {
              setPayload(null);
              setLoadFailed(false);
              setReloadKey((k) => k + 1);
            }}
            className="min-h-11 px-3 rounded-xl text-sm font-bold text-[var(--info)] hover:underline cursor-pointer"
          >
            Spróbuj ponownie
          </button>
        </div>
      )}

      {/* Twoje miejsce */}
      {isGuest ? (
        <section aria-label="Konto ucznia" className="rounded-2xl border-2 border-[var(--accent-primary)]/60 bg-[var(--bg-surface)] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-48">
            <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">Chcesz być w rankingu?</div>
            <p className="text-xs text-[var(--text-secondary)]">
              Załóż darmowe konto ucznia — Twój nick i wyniki pojawią się w tabeli.
            </p>
          </div>
          <TactileButton variant="primary" size="sm" onClick={() => setAccountOpen(true)}>
            Załóż konto
          </TactileButton>
        </section>
      ) : (
        showMyPlace && (
          <section aria-label="Twoje miejsce" className="rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--accent-primary)]/60 px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">Twoje miejsce</div>
              {tab === 'xp' ? (
                <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {myRank === null
                    ? xpBoard?.missingXp
                      ? `Brakuje ${xpBoard.missingXp} XP do top ${XP_BOARD_SIZE}`
                      : 'Zdobywaj XP, by wejść do tabeli'
                    : `${state.xp} XP${isCloudMode ? '' : ` · ${myEntry?.rating ?? 0} pkt E8`}`}
                </div>
              ) : (
                <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {mySurferBest
                    ? `Twój zweryfikowany rekord: ${mySurferBest}`
                    : 'Ukończ rundę Surfera z nagrodą, by pojawić się w rekordach'}
                </div>
              )}
            </div>
            <div className="text-2xl font-extrabold font-display text-[var(--accent-text)] tabular-nums shrink-0">
              {tab === 'xp'
                ? myRank === null
                  ? `Poza top ${XP_BOARD_SIZE}`
                  : `#${myRank}`
                : mySurferIndex >= 0
                ? `#${mySurferIndex + 1}`
                : mySurferBest
                ? 'Poza top 20'
                : '—'}
            </div>
          </section>
        )
      )}

      {tab === 'xp' ? (
      <section
        aria-label="Tabela rankingu"
        className="space-y-3 pb-1"
        aria-busy={isRankingLoading}
      >
        {isRankingLoading ? (
          <RankingSkeletonRows />
        ) : (
          leaderboard.map((player) => {
          return (
            <button
              key={player.uid}
              type="button"
              onClick={() => setSelectedPlayer(player)}
              style={rowStyle(player.rank, player.isCurrentUser)}
              className="w-full rounded-2xl border px-2 sm:px-5 py-3 flex items-center justify-between gap-2 sm:gap-3 text-left cursor-pointer motion-safe:transition-transform hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
                <RankBadge rank={player.rank} />

                <div className="shrink-0">
                  <LumiMascot
                    mood={player.rank === 1 ? 'celebrate' : 'happy'}
                    loadout={player.loadout}
                    size="xs"
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)] truncate">
                      {player.nickname}
                    </span>
                    {player.isCurrentUser && (
                      <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[11px] font-extrabold font-display text-[var(--on-accent)] shrink-0">
                        TY
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-secondary)] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Flame className="w-3 h-3 text-[var(--combo-fire)]" />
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
          );
          })
        )}
      </section>
      ) : (
      <section
        aria-label="Rekordy Lumi Surfer"
        className="space-y-3 pb-1"
        aria-busy={isRankingLoading}
      >
        {isRankingLoading ? (
          <RankingSkeletonRows />
        ) : surferEntries.length === 0 ? (
          <div className="px-4 py-8 text-center space-y-3">
            <Rocket className="w-8 h-8 mx-auto text-[var(--accent-text)]" aria-hidden="true" />
            <p className="text-sm font-extrabold font-display text-[var(--text-primary)]">Brak rekordów Surfera</p>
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
          surferEntries.map((entry, index) => (
            <div
              key={entry.id}
              style={rowStyle(index + 1, entry.isMe)}
              className="rounded-2xl border px-2 sm:px-5 py-3 flex items-center justify-between gap-2 sm:gap-3"
            >
              <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
                <RankBadge rank={index + 1} />
                <div className="shrink-0">
                  <LumiMascot mood={index === 0 ? 'celebrate' : 'happy'} loadout={normalizeLoadout(entry.avatarLoadout)} size="xs" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)] truncate">
                      {entry.nickname}
                    </span>
                    {entry.isMe && (
                      <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[11px] font-extrabold font-display text-[var(--on-accent)] shrink-0">
                        TY
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                    najdłuższa seria bramek: {entry.bestStreak}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm sm:text-base font-extrabold font-display text-[var(--accent-text)] tabular-nums">{entry.score}</div>
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">pkt</div>
              </div>
            </div>
          ))
        )}
      </section>
      )}

      {accountOpen && <CloudAccountModal open onClose={() => setAccountOpen(false)} />}

      {/* Player Profile Modal */}
      <BottomSheet
        open={selectedPlayer !== null}
        onClose={() => setSelectedPlayer(null)}
        title={selectedPlayer ? `${selectedPlayer.nickname} · #${selectedPlayer.rank}` : 'Profil gracza'}
        subtitle={
          selectedPlayer
            ? `${PLAYER_TITLE_LABELS[selectedPlayer.loadout.playerTitle]} · ${getRankForXp(selectedPlayer.xp).currentRank.name}`
            : undefined
        }
      >
        {selectedPlayer && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 flex items-center gap-4">
              <LumiMascot
                mood="cool"
                loadout={selectedPlayer.loadout}
                size="md"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider font-display text-[var(--accent-text)]">
                  {getRankForXp(selectedPlayer.xp).currentRank.name}
                </div>
                <div className="text-xl font-extrabold font-display text-[var(--text-primary)] tabular-nums">
                  {isCloudMode ? `${selectedPlayer.xp} XP` : `${selectedPlayer.rating} pkt E8`}
                </div>
                <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {PLAYER_TITLE_LABELS[selectedPlayer.loadout.playerTitle]}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                <Flame className="w-4 h-4 text-[var(--combo-fire)] mx-auto mb-1" />
                <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.streakDays}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">Dni serii</div>
              </div>
              {selectedPlayer.isCloudEntry ? (
                <>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Trophy className="w-4 h-4 text-[var(--accent-text)] mx-auto mb-1" />
                    <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.xp}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">XP</div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Zap className="w-4 h-4 text-[var(--info)] mx-auto mb-1" />
                    <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.bestCombo ?? 0}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Max combo</div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] mx-auto mb-1" />
                    <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.totalTasksSolved}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Zadań</div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Target className="w-4 h-4 text-[var(--info)] mx-auto mb-1" />
                    <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.accuracyPercent}%</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Skuteczność</div>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-xl bg-[var(--bg-canvas)]/70 border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <Award className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <span>
                {isCloudMode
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
