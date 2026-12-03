// src/data/games/surferGame.ts
// Definicja 21., flagowej pozycji katalogu gier matematycznych E8:
// Lumi Math Surfer (PR-08).

import type { MathGameDefinition } from '../../types/games';

export const SURFER_POOL_VERSION = 'e8-surfer-v1';

export const LUMI_MATH_SURFER_GAME: Extract<
  MathGameDefinition,
  { engineType: 'lumi_math_surfer' }
> = {
  id: 'game_lumi_math_surfer',
  subjectId: 'math',
  name: 'Lumi Math Surfer',
  shortDescription:
    '3 tory, szybkie bramki E8 i skoki nad przeszkodami — bez utraty serc.',
  chapterIds: [
    'math_ch01',
    'math_ch02',
    'math_ch03',
    'math_ch04',
    'math_ch05',
    'math_ch06',
    'math_ch07',
  ],
  featured: true,
  engineType: 'lumi_math_surfer',
  config: {
    poolVersion: SURFER_POOL_VERSION,
    totalGates: 12,
    laneCount: 3,
    baseSpeed: 10.5,
    maxSpeed: 15.8,
    minReadTimeMs: 2600,
  },
};
