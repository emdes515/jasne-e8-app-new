// src/data/games/shuffle.ts
// Czysta funkcja tasowania Fishera–Yatesa oraz deterministyczny PRNG bez zależności od DOM/Reacta.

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
