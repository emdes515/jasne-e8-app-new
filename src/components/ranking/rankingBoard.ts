// Czysta logika tablicy XP: scala wiersze z chmury z lokalnym uczniem i wylicza „Twoje miejsce”.

export const XP_BOARD_SIZE = 20;

interface XpRow {
  xp: number;
  streakDays: number;
}

export interface XpBoard<T> {
  rows: Array<T & { rank: number }>;
  /** Miejsce ucznia albo null, gdy jest poza widoczną tablicą (dokładnego miejsca nie znamy). */
  myRank: number | null;
  /** Ile XP brakuje do ostatniego widocznego miejsca; null, gdy uczeń jest na tablicy. */
  missingXp: number | null;
}

/** `cloud` to top z serwera (bez ucznia lub z jego wierszem oznaczonym `isMe`), `me` — jego lokalny stan. */
export function buildXpBoard<T extends XpRow & { isMe?: boolean }>(
  cloud: readonly T[],
  me: T | null
): XpBoard<T> {
  const all = [...cloud.filter((p) => !p.isMe), ...(me ? [me] : [])].sort(
    (a, b) => b.xp - a.xp || b.streakDays - a.streakDays
  );
  const rows = all.slice(0, XP_BOARD_SIZE).map((p, i) => ({ ...p, rank: i + 1 }));
  const myIndex = me ? all.indexOf(me) : -1;
  const outside = myIndex >= XP_BOARD_SIZE;
  const last = rows[rows.length - 1];
  return {
    rows,
    myRank: myIndex >= 0 && !outside ? myIndex + 1 : null,
    missingXp: outside && me && last ? last.xp - me.xp + 1 : null,
  };
}
