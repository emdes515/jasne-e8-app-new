// src/data/games/difficulty.test.ts
// Poziomy trudności: każdy builder konfiguracji daje inne parametry dla łatwego, średniego i trudnego.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GAME_BLITZ_E8,
  GAME_MEMORY_E8,
  LUMI_MATH_SURFER_GAME,
  getGameConfigForChapter,
  getLanguageGames,
  isGameDifficulty,
  memoryPresetFor,
  type GameDifficulty,
} from './index';
import { createSeededRng } from './shuffle';
import type { MathGameDefinition } from '../../types/games';

const LEVELS: GameDifficulty[] = ['easy', 'medium', 'hard'];

function configsFor(game: MathGameDefinition, chapterId: string | null = null) {
  return LEVELS.map((level) => getGameConfigForChapter(game, chapterId, createSeededRng(7), level));
}

test('isGameDifficulty akceptuje tylko easy/medium/hard', () => {
  for (const level of LEVELS) assert.equal(isGameDifficulty(level), true);
  for (const bad of ['Hard', '', 'insane', 1, null, undefined, {}]) assert.equal(isGameDifficulty(bad), false);
});

test('Memory (matematyka): 4 / 6 / 8 par, siatka 2×4 / 3×4 / 4×4 i krótszy podgląd na trudnym', () => {
  for (const chapter of [null, 'math_ch03']) {
    const [easy, medium, hard] = configsFor(GAME_MEMORY_E8, chapter).map((g) => {
      assert.equal(g.engineType, 'memory_match');
      return g.config as Extract<MathGameDefinition, { engineType: 'memory_match' }>['config'];
    });
    assert.deepEqual([easy.gridPreset, medium.gridPreset, hard.gridPreset], ['2x4', '3x4', '4x4']);
    assert.deepEqual([easy.pairs.length, medium.pairs.length, hard.pairs.length], [4, 6, 8]);
    assert.ok(easy.mismatchDelayMs! > medium.mismatchDelayMs! && medium.mismatchDelayMs! > hard.mismatchDelayMs!);
    assert.equal(new Set(hard.pairs.map((p) => p.id)).size, 8, 'pary bez duplikatów');
  }
});

test('Memory (języki): kategorie z 7 parami — trudny zostaje 3×4, ale z krótszym podglądem', () => {
  assert.deepEqual(memoryPresetFor('hard', 7), { gridPreset: '3x4', pairCount: 6 });
  assert.deepEqual(memoryPresetFor('hard', 8), { gridPreset: '4x4', pairCount: 8 });
  for (const subject of ['polish', 'english'] as const) {
    const [easy, medium, hard] = configsFor(getLanguageGames(subject).memory).map(
      (g) => g.config as Extract<MathGameDefinition, { engineType: 'memory_match' }>['config']
    );
    assert.deepEqual([easy.pairs.length, medium.pairs.length, hard.pairs.length], [4, 6, 6]);
    assert.ok(hard.mismatchDelayMs! < medium.mismatchDelayMs!);
  }
});

test('Błyskawica: mniej kart i więcej czasu na łatwym, krótszy limit na trudnym', () => {
  const games = [GAME_BLITZ_E8, getLanguageGames('polish').blitz, getLanguageGames('english').blitz];
  for (const game of games) {
    const [easy, medium, hard] = configsFor(game).map(
      (g) => g.config as Extract<MathGameDefinition, { engineType: 'speed_swipe' }>['config']
    );
    assert.deepEqual([easy.secondsLimit, medium.secondsLimit, hard.secondsLimit], [80, 60, 45]);
    assert.equal(easy.cards.length, 8);
    assert.equal(medium.cards.length, 10);
    assert.equal(hard.cards.length, 12, game.id);
  }
  // Dział matematyki ma 10 kart — trudny bierze wszystkie, ale ma mniej czasu.
  const chapterHard = getGameConfigForChapter(GAME_BLITZ_E8, 'math_ch01', createSeededRng(1), 'hard');
  assert.equal((chapterHard.config as { cards: unknown[] }).cards.length, 10);
});

test('Dopasuj pary: 4 / 6 / 8 par, trudny sprawdza wszystko naraz', () => {
  for (const subject of ['polish', 'english'] as const) {
    const [easy, medium, hard] = configsFor(getLanguageGames(subject).pairs).map(
      (g) => g.config as Extract<MathGameDefinition, { engineType: 'pair_connect' }>['config']
    );
    assert.deepEqual([easy.pairs.length, medium.pairs.length, hard.pairs.length], [4, 6, 8]);
    assert.deepEqual([easy.checkMode, medium.checkMode, hard.checkMode], ['instant', 'instant', 'batch']);
  }
});

test('Oś czasu: łatwy ma krótsze zagadki, trudny dłuższe i bez lat na osi', () => {
  const timeline = getLanguageGames('polish').timeline!;
  for (let seed = 1; seed <= 20; seed += 1) {
    const [easy, medium, hard] = LEVELS.map(
      (level) =>
        getGameConfigForChapter(timeline, null, createSeededRng(seed), level).config as Extract<
          MathGameDefinition,
          { engineType: 'step_builder' }
        >['config']
    );
    assert.ok(easy.steps.length <= 4);
    assert.ok(hard.steps.length >= 5);
    assert.ok(easy.axis!.ticks.length > 0 && medium.axis!.ticks.length > 0);
    assert.deepEqual(hard.axis, { ticks: [] });
  }
});

test('Surfer: wolniej i dłuższy czas odczytu na łatwym, szybciej na trudnym; średni = dotychczasowa konfiguracja', () => {
  const games = [LUMI_MATH_SURFER_GAME, getLanguageGames('polish').surfer];
  for (const game of games) {
    const [easy, medium, hard] = configsFor(game).map(
      (g) => g.config as Extract<MathGameDefinition, { engineType: 'lumi_math_surfer' }>['config']
    );
    assert.equal(medium.baseSpeed, LUMI_MATH_SURFER_GAME.config.baseSpeed);
    assert.equal(medium.maxSpeed, LUMI_MATH_SURFER_GAME.config.maxSpeed);
    assert.equal(medium.minReadTimeMs, LUMI_MATH_SURFER_GAME.config.minReadTimeMs);
    assert.ok(easy.baseSpeed < medium.baseSpeed && medium.baseSpeed < hard.baseSpeed);
    assert.ok(easy.maxSpeed < medium.maxSpeed && medium.maxSpeed < hard.maxSpeed);
    assert.ok(easy.minReadTimeMs > medium.minReadTimeMs && medium.minReadTimeMs > hard.minReadTimeMs);
    assert.ok(hard.minReadTimeMs >= 1500, 'validateCatalog: min. 1,5 s na odczyt');
    assert.deepEqual([easy.difficulty, medium.difficulty, hard.difficulty], LEVELS);
    assert.equal(hard.poolVersion, game.config.poolVersion, 'pula bez zmian');
  }
});
