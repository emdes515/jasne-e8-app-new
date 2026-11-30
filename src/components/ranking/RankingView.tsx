'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, Medal, Target, Trophy, Zap } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { useCloudAuthUser } from '../auth/useCloudAuthUser';
import { buildLeaderboard, computeE8Rating, type RankingPlayer } from '../../data/rankingMock';
import { getRankForXp } from '../../lib/gamification';
import { PLAYER_TITLE_LABELS } from '../../data/shopCatalog';
import type { LumiLoadout } from '../../types/domain';
import { LumiMascot } from '../mascot/LumiMascot';
import { BottomSheet } from '../ui/BottomSheet';

function formatPolishPlural(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (abs === 1) return `${count} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} ${few}`;
  }
  return `${count} ${many}`;
}

interface CloudRankingPlayer {
  id: string;
  isCurrentUser?: boolean;
  nickname: string;
  xp: number;
  streakDays: number;
  bestCombo: number;
  rankId: string | null;
  avatarLoadout: Partial<LumiLoadout> | null;
}

type LeaderboardEntry = RankingPlayer & {
  rank: number;
  rating: number;
  bestCombo?: number;
  isCloudEntry?: boolean;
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

export function RankingView() {
  const { state } = useAppState();
  const { user: accountUser } = useCloudAuthUser();
  const [cloudPlayers, setCloudPlayers] = useState<CloudRankingPlayer[] | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<LeaderboardEntry | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    Promise.resolve(accountUser?.getIdToken())
      .catch(() => undefined)
      .then((token) => fetch('/api/ranking', {
        cache: 'no-store',
        signal: controller.signal,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }))
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { players?: CloudRankingPlayer[]; source?: string } | null) => {
        if (
          !controller.signal.aborted &&
          data?.source === 'firestore' &&
          Array.isArray(data.players) &&
          data.players.length > 0
        ) {
          setCloudPlayers(data.players);
        }
      })
      .catch(() => {
        // Fallback do rankingMock pozostaje aktywny
      });

    return () => controller.abort();
  }, [accountUser]);

  const isCloudMode = Boolean(cloudPlayers && cloudPlayers.length > 0);

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    if (!cloudPlayers || cloudPlayers.length === 0) {
      return buildLeaderboard(state);
    }

    const accuracyPercent = state.accuracyPointsPossible
      ? Math.round((state.accuracyPointsEarned / state.accuracyPointsPossible) * 100)
      : 0;

    const currentUserEntry: Omit<LeaderboardEntry, 'rank'> = {
      uid: accountUser?.uid ?? 'current-user',
      nickname: state.nickname || 'Ty',
      xp: state.xp,
      streakDays: state.streakDays,
      totalTasksSolved: state.totalTasksSolved,
      accuracyPercent,
      bestCombo: state.bestCombo,
      loadout: state.loadout,
      isCurrentUser: true,
      isCloudEntry: false,
      rating: computeE8Rating({
        xp: state.xp,
        streakDays: state.streakDays,
        // Chmura nie podaje skuteczności innych graczy, więc nikomu jej nie liczymy.
        accuracyPercent: 0,
      }),
    };

    let mergedCurrentUser = false;
    const mappedCloud: Array<Omit<LeaderboardEntry, 'rank'>> = cloudPlayers.map((p) => {
      const isMe = Boolean(p.isCurrentUser);
      if (isMe) {
        mergedCurrentUser = true;
        return currentUserEntry;
      }

      const xp = Math.max(0, p.xp);
      const streakDays = Math.max(0, p.streakDays);
      return {
        uid: p.id,
        nickname: p.nickname || 'Uczeń E8',
        xp,
        streakDays,
        totalTasksSolved: 0,
        accuracyPercent: 0,
        bestCombo: Math.max(0, p.bestCombo),
        loadout: normalizeLoadout(p.avatarLoadout),
        isCurrentUser: false,
        isCloudEntry: true,
        rating: computeE8Rating({ xp, streakDays, accuracyPercent: 0 }),
      };
    });

    const combined = mergedCurrentUser ? mappedCloud : [...mappedCloud, currentUserEntry];
    combined.sort((a, b) => b.rating - a.rating || b.xp - a.xp || b.streakDays - a.streakDays);

    return combined.map((p, idx) => ({ ...p, rank: idx + 1 }));
  }, [cloudPlayers, state, accountUser?.uid]);

  const myEntry = leaderboard.find((p) => p.isCurrentUser);

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <header className="sheet">
        <div className="sheet-head">
          <div>
            <h1 className="page-heading">Ranking uczniów</h1>
            <div className="mt-1 text-xs font-bold text-[var(--text-secondary)]">
              {isCloudMode ? 'Liga E8 · Ranking na żywo' : 'Liga E8 · Podgląd rankingu'}
            </div>
          </div>
          <Trophy className="w-5 h-5 shrink-0 text-[var(--text-primary)]" />
        </div>

        <div className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4">
          <p className="min-w-48 flex-1 text-xs sm:text-sm text-[var(--text-secondary)]">
            {isCloudMode
              ? 'Zobacz swój wynik na tle aktywnych uczniów z chmury. Punkty E8 łączą XP i serię dni.'
              : 'Zobacz swój wynik na tle przykładowych graczy. Punkty E8 łączą XP, serię dni i skuteczność.'}
          </p>

          {myEntry && (
            <div className="rounded-md bg-[var(--bg-inset)] shadow-[var(--shadow-well)] px-4 py-2.5 text-right shrink-0">
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">Twoja pozycja</div>
              <div className="text-2xl font-extrabold font-display text-[var(--text-primary)] tabular-nums">
                #{myEntry.rank}
              </div>
              <div className="text-[11px] font-bold text-[var(--text-primary)] tabular-nums">
                {myEntry.rating} pkt E8
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Leaderboard List */}
      <section aria-label="Tabela rankingu" className="study-panel divide-y divide-[var(--border-subtle)] overflow-hidden">
        {leaderboard.map((player) => {
          const isTop3 = player.rank <= 3;
          const medalColor =
            player.rank === 1
              ? 'text-[var(--medal-gold)]'
              : player.rank === 2
              ? 'text-[var(--medal-silver)]'
              : player.rank === 3
              ? 'text-[var(--medal-bronze)]'
              : 'text-[var(--text-secondary)]';

          return (
            <button
              key={player.uid}
              type="button"
              onClick={() => setSelectedPlayer(player)}
              className={`w-full px-3.5 sm:px-5 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                player.isCurrentUser
                  ? 'nav-current'
                  : 'hover:bg-[var(--bg-elevated)]/70'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-11 flex items-center justify-center gap-1 text-sm font-extrabold font-display tabular-nums shrink-0 ${medalColor}`}>
                  {isTop3 ? (
                    <>
                      <Medal className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{player.rank}.</span>
                    </>
                  ) : (
                    <span>#{player.rank}</span>
                  )}
                </div>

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
                      <span className="rounded-sm bg-[var(--subject)] px-1.5 py-0.5 text-[10px] font-extrabold font-display text-white shrink-0">
                        TY
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-secondary)] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Flame className="w-3 h-3 text-[var(--combo-fire)]" />
                      {formatPolishPlural(player.streakDays, 'dzień', 'dni', 'dni')}
                    </span>
                    {player.isCloudEntry ? (
                      <>
                        <span>{player.xp} XP</span>
                        <span>{player.bestCombo ?? 0} max combo</span>
                      </>
                    ) : (
                      <>
                        <span>{formatPolishPlural(player.totalTasksSolved, 'zadanie', 'zadania', 'zadań')}</span>
                        <span>{player.accuracyPercent}% celności</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-sm sm:text-base font-extrabold font-display text-[var(--subject-text)] tabular-nums">
                  {player.rating}
                </div>
                <div className="text-[10px] font-bold text-[var(--text-secondary)]">pkt E8</div>
              </div>
            </button>
          );
        })}
      </section>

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
            <div className="rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 flex items-center gap-4">
              <LumiMascot
                mood="cool"
                loadout={selectedPlayer.loadout}
                size="md"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xl font-extrabold font-display text-[var(--text-primary)] tabular-nums">
                  {selectedPlayer.rating} pkt E8
                </div>
                <div className="text-xs font-extrabold font-display text-[var(--accent-text)]">
                  {getRankForXp(selectedPlayer.xp).currentRank.name}
                </div>
                <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {selectedPlayer.xp} XP · {PLAYER_TITLE_LABELS[selectedPlayer.loadout.playerTitle]}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                <Flame className="w-4 h-4 text-[var(--combo-fire)] mx-auto mb-1" />
                <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.streakDays}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">Dni serii</div>
              </div>
              {selectedPlayer.isCloudEntry ? (
                <>
                  <div className="rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Trophy className="w-4 h-4 text-[var(--accent-text)] mx-auto mb-1" />
                    <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.xp}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">XP</div>
                  </div>
                  <div className="rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Zap className="w-4 h-4 text-[var(--info-text)] mx-auto mb-1" />
                    <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.bestCombo ?? 0}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Max combo</div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] mx-auto mb-1" />
                    <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.totalTasksSolved}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Zadań</div>
                  </div>
                  <div className="rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 text-center">
                    <Target className="w-4 h-4 text-[var(--info-text)] mx-auto mb-1" />
                    <div className="text-base font-extrabold font-display tabular-nums">{selectedPlayer.accuracyPercent}%</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Skuteczność</div>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-md bg-[var(--bg-canvas)]/70 border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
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
