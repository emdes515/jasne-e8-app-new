// src/data/games/surferGame.ts
// Definicja 21., flagowej pozycji katalogu gier matematycznych E8:
// Lumi Math Surfer (PR-08).

import { ALL_MATH_CHAPTER_IDS, type MathGameDefinition } from '../../types/games';

export const SURFER_POOL_VERSION = 'e8-surfer-v1';

export const LUMI_MATH_SURFER_GAME: Extract<
  MathGameDefinition,
  { engineType: 'lumi_math_surfer' }
> = {
  id: 'game_lumi_math_surfer',
  subjectId: 'math',
  name: 'Lumi Surfer',
  shortDescription:
    '3 tory, prawdziwe zadania E8 w biegu i skoki nad barierami — bez utraty serc.',
  chapterIds: [...ALL_MATH_CHAPTER_IDS],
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
