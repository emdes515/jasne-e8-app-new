// Czysta logika tablicy XP i Lumi Surfer: ranking z remisami, podium 3-miejscowe oraz „Twoje miejsce”.

export const XP_BOARD_SIZE = 20;
export const SURFER_BOARD_SIZE = 20;

interface XpRow {
  xp: number;
  streakDays: number;
}

interface SurferRow {
  score: number;
  bestStreak: number;
}

interface MockXpRow extends XpRow {
  rating: number;
}

export interface XpBoard<T> {
  rows: Array<T & { rank: number; isTied: boolean }>;
  /** Miejsce ucznia albo null, gdy jest poza widoczna tablica (dokladnego miejsca nie znamy). */
  myRank: number | null;
  /** Czy miejsce ucznia jest ex aequo z innym graczem. */
  myIsTied: boolean;
  /** Ile XP brakuje do ostatniego widocznego miejsca; null, gdy uczen jest na tablicy. */
  missingXp: number | null;
}

export type PodiumTier = 'gold' | 'silver' | 'bronze';

export interface PodiumSlot<T> {
  entry: T;
  /** Indeks w kolejnosci DOM (0, 1, 2), zgodny z rzeczywistym miejscem dla czytnikow ekranu. */
  domIndex: number;
  rank: number;
  tier: PodiumTier;
  /** Klasa kolejnosci CSS na ekranach sm+ (uklad: #2 lewo, #1 srodek, #3 prawo). */
  smOrderClass: string;
  isElevated: boolean;
}

export interface PodiumSlice<T> {
  podium: T[];
  slots: Array<PodiumSlot<T>>;
  rest: T[];
}

export type OwnPlacementStatus =
  | 'loading'
  | 'guest'
  | 'on_podium'
  | 'in_top_board'
  | 'outside_top_board'
  | 'unranked'
  | 'local_unavailable';

export interface OwnPlacement {
  status: OwnPlacementStatus;
  rank: number | null;
  badgeText: string;
  statusLabel: string;
  headline: string;
  detail: string;
  missingToBoard: number | null;
  isTied: boolean;
}

export function formatDisplayNickname(
  raw: string | null | undefined,
  fallback = 'Uczeń E8'
): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export function isMaskedPlayerProfile(
  nickname: string | null | undefined,
  avatarLoadout: unknown,
  isMe?: boolean
): boolean {
  if (isMe) return false;
  return formatDisplayNickname(nickname) === 'Uczeń E8' && avatarLoadout == null;
}

/**
 * Przydziela miejsca w standardzie 1-2-2-4 (remisy otrzymuja te sama pozycje).
 */
export function assignCompetitionRanks<T>(
  sortedRows: readonly T[],
  isTiedWithPrev: (prev: T, curr: T) => boolean
): Array<T & { rank: number; isTied: boolean }> {
  if (sortedRows.length === 0) return [];

  const ranks: number[] = [];
  for (let i = 0; i < sortedRows.length; i += 1) {
    if (i === 0) {
      ranks.push(1);
    } else if (isTiedWithPrev(sortedRows[i - 1], sortedRows[i])) {
      ranks.push(ranks[i - 1]);
    } else {
      ranks.push(i + 1);
    }
  }

  return sortedRows.map((row, i) => ({
    ...row,
    rank: ranks[i],
    isTied:
      (i > 0 && ranks[i - 1] === ranks[i]) ||
      (i < ranks.length - 1 && ranks[i + 1] === ranks[i]),
  }));
}

/** Oba źródła XP pochodzą z serwera, także poza pierwszą dwudziestką. */
export function buildXpBoard<T extends XpRow & { isMe?: boolean }>(
  cloud: readonly T[],
  me: T | null
): XpBoard<T> {
  const all = cloud.flatMap((player) => player.isMe ? (me ? [me] : []) : [player]);
  if (me && !all.includes(me)) all.push(me);
  all.sort((a, b) => b.xp - a.xp);
  const rankedAll = assignCompetitionRanks(
    all,
    (prev, curr) => prev.xp === curr.xp
  );
  const rows = rankedAll.slice(0, XP_BOARD_SIZE);
  const myIndex = me ? all.indexOf(me) : -1;
  const outside = myIndex >= XP_BOARD_SIZE;
  const last = rows[rows.length - 1];
  const myRanked = myIndex >= 0 && !outside ? rankedAll[myIndex] : null;

  return {
    rows,
    myRank: myRanked ? myRanked.rank : null,
    myIsTied: myRanked ? myRanked.isTied : false,
    missingXp: outside && me && last ? Math.max(1, last.xp - me.xp + 1) : null,
  };
}

export function buildMockXpBoard<T extends MockXpRow>(
  entries: readonly T[]
): Array<T & { rank: number; isTied: boolean }> {
  const sorted = [...entries].sort(
    (a, b) => b.rating - a.rating || b.xp - a.xp || b.streakDays - a.streakDays
  );
  return assignCompetitionRanks(
    sorted,
    (prev, curr) =>
      prev.rating === curr.rating &&
      prev.xp === curr.xp &&
      prev.streakDays === curr.streakDays
  );
}

export function buildSurferBoard<T extends SurferRow & { isMe?: boolean }>(
  entries: readonly T[]
): Array<T & { rank: number; isTied: boolean }> {
  const sorted = [...entries]
    .sort((a, b) => b.score - a.score || b.bestStreak - a.bestStreak)
    .slice(0, SURFER_BOARD_SIZE);
  return assignCompetitionRanks(
    sorted,
    (prev, curr) => prev.score === curr.score && prev.bestStreak === curr.bestStreak
  );
}

function tierForRank(rank: number): PodiumTier {
  if (rank <= 1) return 'gold';
  if (rank === 2) return 'silver';
  return 'bronze';
}

/**
 * Dzieli tablice na top 3 (podium) i reszte listy (#4+).
 * Kolejnosc `slots` w DOM zawsze odpowiada randze (#1, #2, #3),
 * a `smOrderClass` ustawia wizualne podium (#2 lewo, #1 srodek, #3 prawo) na sm+.
 */
export function slicePodium<T extends { rank?: number }>(
  entries: readonly T[]
): PodiumSlice<T> {
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  const slots: Array<PodiumSlot<T>> = podium.map((entry, index) => {
    const rank = typeof entry.rank === 'number' && entry.rank > 0 ? entry.rank : index + 1;
    let smOrderClass = 'sm:order-1';
    if (podium.length === 2) {
      smOrderClass = index === 0 ? 'sm:order-2' : 'sm:order-1';
    } else if (podium.length === 3) {
      if (index === 0) smOrderClass = 'sm:order-2';
      else if (index === 1) smOrderClass = 'sm:order-1';
      else smOrderClass = 'sm:order-3';
    }

    return {
      entry,
      domIndex: index,
      rank,
      tier: tierForRank(rank),
      smOrderClass,
      isElevated: index === 0,
    };
  });

  return { podium, slots, rest };
}

export function resolveXpOwnPlacement(params: {
  isLoading: boolean;
  isGuest: boolean;
  isCloudMode: boolean;
  boardSize?: number;
  myRank: number | null;
  isTied?: boolean;
  missingXp: number | null;
  xp: number;
  rating?: number;
}): OwnPlacement {
  const boardSize = params.boardSize ?? XP_BOARD_SIZE;
  const isTied = Boolean(params.isTied);

  if (params.isLoading) {
    return {
      status: 'loading',
      rank: null,
      badgeText: '...',
      statusLabel: 'Sprawdzam',
      headline: 'Ładowanie Twojej pozycji',
      detail: 'Pobieram aktualne wyniki ligi XP.',
      missingToBoard: null,
      isTied: false,
    };
  }

  if (params.isGuest) {
    return {
      status: 'guest',
      rank: null,
      badgeText: 'Gość',
      statusLabel: 'Tryb gościa',
      headline: 'Chcesz być w rankingu?',
      detail: 'Załóż darmowe konto ucznia. Twój nick i wyniki pojawią się w tabeli.',
      missingToBoard: null,
      isTied: false,
    };
  }

  if (params.myRank !== null) {
    const onPodium = params.myRank <= 3;
    const scorePart = params.isCloudMode
      ? `${params.xp} XP`
      : `${params.xp} XP · ${params.rating ?? 0} pkt E8`;

    return {
      status: onPodium ? 'on_podium' : 'in_top_board',
      rank: params.myRank,
      badgeText: `#${params.myRank}`,
      statusLabel: onPodium
        ? 'Na podium'
        : params.isCloudMode
        ? `W top ${boardSize}`
        : 'Podgląd ligi',
      headline: onPodium
        ? 'Świetnie! Jesteś na podium'
        : params.isCloudMode
        ? `Jesteś w pierwszej ${boardSize}`
        : 'Twoja pozycja w podglądzie',
      detail: isTied ? `${scorePart} · remis` : scorePart,
      missingToBoard: null,
      isTied,
    };
  }

  const missing = params.missingXp;
  return {
    status: 'outside_top_board',
    rank: null,
    badgeText: `Poza top ${boardSize}`,
    statusLabel: `Poza top ${boardSize}`,
    headline: `Twój wynik: ${params.xp} XP`,
    detail:
      missing !== null
        ? `Brakuje ${missing} XP do #${boardSize}`
        : params.isCloudMode
          ? 'Zdobądź potwierdzone XP w Lumi Surferze, aby dołączyć do ligi.'
          : `Zdobywaj XP w lekcjach, by wejść do top ${boardSize}`,
    missingToBoard: missing,
    isTied: false,
  };
}

export function resolveSurferOwnPlacement(params: {
  isLoading: boolean;
  isGuest: boolean;
  hasAccount: boolean;
  boardSize?: number;
  myRank: number | null;
  isTied?: boolean;
  myBestScore: number | null;
  myBestStreak?: number | null;
  cutoffScore?: number | null;
}): OwnPlacement {
  const boardSize = params.boardSize ?? SURFER_BOARD_SIZE;
  const isTied = Boolean(params.isTied);

  if (params.isLoading) {
    return {
      status: 'loading',
      rank: null,
      badgeText: '...',
      statusLabel: 'Sprawdzam',
      headline: 'Ładowanie rekordu Surfera',
      detail: 'Pobieram aktualne wyniki gry Lumi Surfer.',
      missingToBoard: null,
      isTied: false,
    };
  }

  if (params.isGuest) {
    return {
      status: 'guest',
      rank: null,
      badgeText: 'Gość',
      statusLabel: 'Tryb gościa',
      headline: 'Chcesz być w rankingu?',
      detail: 'Załóż darmowe konto ucznia. Twój nick i wyniki pojawią się w tabeli.',
      missingToBoard: null,
      isTied: false,
    };
  }

  if (!params.hasAccount) {
    return {
      status: 'local_unavailable',
      rank: null,
      badgeText: 'Offline',
      statusLabel: 'Tryb lokalny',
      headline: 'Rekordy Surfera działają online',
      detail: 'Połącz konto ucznia, aby zapisywać zweryfikowane wyniki w tabeli.',
      missingToBoard: null,
      isTied: false,
    };
  }

  if (params.myRank !== null) {
    const onPodium = params.myRank <= 3;
    const score = params.myBestScore ?? 0;
    const streakPart =
      typeof params.myBestStreak === 'number' && params.myBestStreak > 0
        ? ` · seria ${params.myBestStreak}`
        : '';

    return {
      status: onPodium ? 'on_podium' : 'in_top_board',
      rank: params.myRank,
      badgeText: `#${params.myRank}`,
      statusLabel: onPodium ? 'Na podium' : `W top ${boardSize}`,
      headline: onPodium ? 'Świetnie! Jesteś na podium' : `Jesteś w pierwszej ${boardSize}`,
      detail: `${score} pkt${streakPart}${isTied ? ' · remis' : ''}`,
      missingToBoard: null,
      isTied,
    };
  }

  if (params.myBestScore !== null && params.myBestScore > 0) {
    const missing =
      typeof params.cutoffScore === 'number' && params.cutoffScore >= params.myBestScore
        ? params.cutoffScore - params.myBestScore + 1
        : null;

    return {
      status: 'outside_top_board',
      rank: null,
      badgeText: `Poza top ${boardSize}`,
      statusLabel: `Poza top ${boardSize}`,
      headline: `Twój rekord: ${params.myBestScore} pkt`,
      detail:
        missing !== null
          ? `Brakuje ${missing} pkt do #${boardSize}`
          : `Pobij rekord, by wejść do top ${boardSize}`,
      missingToBoard: missing,
      isTied: false,
    };
  }

  return {
    status: 'unranked',
    rank: null,
    badgeText: 'Brak wyniku',
    statusLabel: 'Bez rekordu',
    headline: 'Zagraj pierwszą rundę Surfera',
    detail: 'Ukończ rundę z nagrodą, aby trafić do tabeli rekordów.',
    missingToBoard: null,
    isTied: false,
  };
}
