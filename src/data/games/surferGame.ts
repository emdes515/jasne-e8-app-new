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
    'Bieg bez końca po 3 torach — biegniesz, dopóki masz tarcze. Rosnące tempo i prawdziwe zadania E8.',
  chapterIds: [...ALL_MATH_CHAPTER_IDS],
  featured: true,
  engineType: 'lumi_math_surfer',
  config: {
    poolVersion: SURFER_POOL_VERSION,
    // Bieg trwa do utraty 3 tarcz; to tylko twardy limit bramek dla replayu na serwerze.
    totalGates: 200,
    laneCount: 3,
    baseSpeed: 8,
    maxSpeed: 19,
    minReadTimeMs: 2800,
  },
};
