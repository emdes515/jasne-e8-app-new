// src/data/games/shuffle.ts
// Czysta funkcja tasowania Fishera–Yatesa, deterministyczny PRNG bez zależności od DOM/Reacta
// oraz pomocniki chroniące rundy przed dwiema poprawnymi odpowiedziami.

/** Deterministyczny PRNG (mulberry32) do startowych konfiguracji katalogu. */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tasowanie Fishera–Yatesa bez mutacji tablicy wejściowej. */
export function shuffleItems<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Pierwsze `count` elementów bez dwóch o tym samym `conflictKey` (pary, których karty pasują
 * do siebie nawzajem, np. 5⁰ = 1 i „zdarzenie pewne” = 1, nie trafiają do jednej rundy).
 * `used` pozwala kontynuować dobór rozpoczęty wcześniej.
 */
export function takeWithoutConflicts<T extends { conflictKey?: string }>(
  items: readonly T[],
  count: number,
  used: Set<string> = new Set()
): T[] {
  const out: T[] = [];
  for (const item of items) {
    if (out.length >= count) break;
    if (item.conflictKey !== undefined) {
      if (used.has(item.conflictKey)) continue;
      used.add(item.conflictKey);
    }
    out.push(item);
  }
  return out;
}

const LENGTH_TIME_UNITS: Record<string, [dim: string, factor: number]> = {
  mm: ['m', 0.001],
  cm: ['m', 0.01],
  dm: ['m', 0.1],
  m: ['m', 1],
  km: ['m', 1000],
  s: ['s', 1],
  min: ['s', 60],
  h: ['s', 3600],
};

/**
 * Klucz porównania odpowiedzi / kart: ta sama wartość daje ten sam klucz
 * (0,5 = ½ = 50%, x = 5 = 5, 90 min = 1,5 h), a tekst porównujemy bez wielkości liter i spacji.
 * shortcut: nie liczy potęg, pierwiastków ani wyrażeń z literami (porównuje je jako tekst);
 * rozbudować, gdy pule dostaną takie zamienniki (np. 2³ obok 8).
 */
export function answerValueKey(raw: string): string {
  const s = raw
    .replace(/\$/g, '')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\{,\}/g, ',')
    .replace(/\\[,;! ]/g, '')
    .replace(/\^\\circ/g, '°')
    .replace(/^\s*[A-Za-z](?:_[a-z]+|\([A-Z]\))?\s*=\s*/, '') // „x = 5”, „P(A) = 1”, „P_c = 6a^2”
    .trim();
  const m = /^(-?)(?:\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:,\d+)?))\s*(\\?%)?\s*(.*)$/.exec(s);
  if (!m) return `txt:${s.toLowerCase().replace(/\s+/g, '')}`;
  let value = m[2] ? Number(m[2]) / Number(m[3]) : Number(m[4].replace(',', '.'));
  if (m[1]) value = -value;
  if (m[5]) value /= 100;
  const unit = m[6].replace(/\s+/g, '');
  const known = LENGTH_TIME_UNITS[unit];
  const num = (v: number) => Number(v.toPrecision(12));
  return known ? `num:${num(value * known[1])}${known[0]}` : `num:${num(value)}|${unit.toLowerCase()}`;
}
