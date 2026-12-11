// Krzywe ruchu Lumi (zasada „slow in / slow out” z animacji): czyste funkcje, tylko dla rysowania.

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Lekkie przestrzelenie na końcu — do „wyskakujących” znaków. */
export function easeOutBack(t: number): number {
  // Przy t=0 zaokrąglenie daje ~-4e-15, a ujemny promień wywraca ctx.arc.
  return Math.max(0, 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
}

/** Faza biegu 0..1: nogi zwalniają przy uniesionym kolanie i przyspieszają przy wybiciu. */
export function easeRunPhase(phase: number): number {
  return phase + (0.35 * Math.sin(4 * Math.PI * phase)) / (4 * Math.PI);
}
