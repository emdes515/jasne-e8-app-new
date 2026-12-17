// src/components/layout/gameNavigation.test.ts
// Testy logiki nawigacji gier (PR-09): 6 zakładek mobilnych, podświetlenie
// zakładki źródłowej, czyszczenie kontekstu, postęp działów oraz dobór
// najsłabszego działu matematycznego dla Powtórek.

import assert from 'node:assert/strict';
import test from 'node:test';

import { MATH_GAMES_CATALOG } from '../../data/games';
import { SUBJECT_CHAPTERS } from '../../services/content/contentRegistry';
import { resolveLanguageGameCategoryForChapter } from '../../data/games/languageGames';
import type { MistakeBankEntry, TaskDefinition } from '../../types/domain';
import {
  MOBILE_TAB_IDS,
  buildGamesLaunchForWeakestChapter,
  canLaunchGames,
  computeChapterProgress,
  formatPolishGameCount,
  formatPolishMistakeCount,
  formatPolishTasksToReview,
  getChapterQuickRoundGames,
  getGamesLaunchChapter,
  getGamesForChapter,
  getSourceTabReturnLabel,
  resolveMobileActiveTab,
  selectWeakestMathChapterForReview,
  shouldClearGamesLaunch,
} from './gameNavigation';

test('Gra i szybka runda otwierają przedmiot działu, a katalog i skrót bez działu go nie zmieniają', () => {
  for (const chapter of Object.values(SUBJECT_CHAPTERS).flat()) {
    const { chapterId, subjectId } = chapter;
    for (const mode of ['game', 'quickRound'] as const) {
      assert.equal(getGamesLaunchChapter({ mode, chapterId }), chapter);
    }
    const games = getGamesForChapter(chapterId);
    assert.ok(games.length > 0);
    assert.ok(games.every((game) => game.subjectId === subjectId));
    if (subjectId === 'math') continue;
    for (const game of games) {
      if (game.engineType === 'memory_match' || game.engineType === 'error_hunt') {
        assert.ok(resolveLanguageGameCategoryForChapter(game.engineType, chapterId));
      }
    }
  }
  assert.equal(getGamesLaunchChapter({ mode: 'catalog', chapterId: 'math_ch01' }), undefined);
  assert.equal(getGamesLaunchChapter({ mode: 'game', sourceTab: 'start' }), undefined);
  assert.equal(getGamesLaunchChapter({ mode: 'quickRound', chapterId: 'unknown' }), undefined);
});

function makeTask(
  id: string,
  subjectId: TaskDefinition['subjectId'],
  chapterId?: string
): TaskDefinition {
  return {
    id,
    subjectId,
    chapterId,
    type: 'abcd',
    topicTag: 'Test',
    prompt: 'Treść zadania testowego',
    correctAnswer: 'A',
    explanation: 'Wyjaśnienie',
    hints: ['H1', 'H2', 'H3'],
  };
}

function makeMistake(
  taskId: string,
  subjectId: MistakeBankEntry['subjectId'],
  lastMistakeAt: number,
  correctStreak = 0
): MistakeBankEntry {
  return {
    key: `${taskId}:${subjectId}`,
    taskId,
    subjectId,
    correctStreak,
    lastMistakeAt,
  };
}

test('MOBILE_TAB_IDS zawiera dokładnie 6 zakładek: Start, Nauka, Powtórki, Egzamin, Ranking, Profil', () => {
  assert.deepEqual(MOBILE_TAB_IDS, ['start', 'learn', 'vault', 'exam', 'ranking', 'profile']);
  assert.equal(MOBILE_TAB_IDS.length, 6);
});

test('resolveMobileActiveTab podświetla zakładkę źródłową podczas otwartego widoku gier', () => {
  assert.equal(resolveMobileActiveTab('start'), 'start');
  assert.equal(resolveMobileActiveTab('learn'), 'learn');
  assert.equal(resolveMobileActiveTab('vault'), 'vault');
  assert.equal(resolveMobileActiveTab('exam'), 'exam');
  assert.equal(resolveMobileActiveTab('ranking'), 'ranking');
  assert.equal(resolveMobileActiveTab('profile'), 'profile');

  // Otwarcie gier z zakładki mobilnej podświetla źródło
  assert.equal(resolveMobileActiveTab('games', 'start'), 'start');
  assert.equal(resolveMobileActiveTab('games', 'learn'), 'learn');
  assert.equal(resolveMobileActiveTab('games', 'vault'), 'vault');

  // Otwarcie gier z pulpitu (lub brak źródła) nie podświetla przypadkowej zakładki
  assert.equal(resolveMobileActiveTab('games', 'games'), null);
  assert.equal(resolveMobileActiveTab('games', null), null);

  // Ranking ma własną zakładkę — źródło gier go nie przesłania
  assert.equal(resolveMobileActiveTab('ranking', 'start'), 'ranking');
  assert.equal(resolveMobileActiveTab('ranking', null), 'ranking');
  assert.equal(resolveMobileActiveTab('requirements'), 'exam');
});

test('canLaunchGames i shouldClearGamesLaunch chronią lekcję oraz egzamin i czyszczą nieaktualny kontekst', () => {
  assert.equal(canLaunchGames({ lessonViewStage: 'none', examInProgress: false }), true);
  assert.equal(canLaunchGames({ lessonViewStage: 'theory', examInProgress: false }), false);
  assert.equal(canLaunchGames({ lessonViewStage: 'tasks', examInProgress: false }), false);
  assert.equal(canLaunchGames({ lessonViewStage: 'none', examInProgress: true }), false);

  assert.equal(
    shouldClearGamesLaunch({
      activeTab: 'games',
      lessonViewStage: 'none',
      examInProgress: false,
    }),
    false
  );
  // Opuszczenie gier czyści kontekst
  assert.equal(
    shouldClearGamesLaunch({
      activeTab: 'learn',
      lessonViewStage: 'none',
      examInProgress: false,
    }),
    true
  );
  // Lekcja lub egzamin w toku czyści kontekst
  assert.equal(
    shouldClearGamesLaunch({
      activeTab: 'games',
      lessonViewStage: 'tasks',
      examInProgress: false,
    }),
    true
  );
  assert.equal(
    shouldClearGamesLaunch({
      activeTab: 'games',
      lessonViewStage: 'none',
      examInProgress: true,
    }),
    true
  );
});

test('getGamesForChapter i getChapterQuickRoundGames zwracają wyłącznie gry dopasowane po chapterIds', () => {
  const ch06Games = getGamesForChapter('math_ch06');
  assert.ok(ch06Games.length > 0);
  assert.ok(ch06Games.every((game) => game.chapterIds.includes('math_ch06')));

  // Szybka gra działowa nie podmienia tematu przy krótszej puli (< 3 gier)
  const shortCatalog = MATH_GAMES_CATALOG.filter((g) => g.id === 'game_memory_e8');
  const quickShort = getChapterQuickRoundGames('math_ch06', 3, shortCatalog);
  assert.equal(quickShort.length, 1);
  assert.equal(quickShort[0]?.id, 'game_memory_e8');

  // Nieznany dział nie zwraca gier spoza działu
  assert.deepEqual(getGamesForChapter('math_ch99'), []);
  assert.deepEqual(getChapterQuickRoundGames('math_ch99', 3), []);
});

test('computeChapterProgress odróżnia Brak danych, Do rozpoczęcia, W trakcie i Ukończono', () => {
  assert.deepEqual(computeChapterProgress([], ['lesson:1.1']), {
    completedCount: 0,
    totalCount: 0,
    percent: 0,
    status: 'no_data',
    statusLabel: 'Brak danych',
  });

  assert.deepEqual(computeChapterProgress(['l1', 'l2', 'l3'], []), {
    completedCount: 0,
    totalCount: 3,
    percent: 0,
    status: 'not_started',
    statusLabel: 'Do rozpoczęcia',
  });

  assert.deepEqual(computeChapterProgress(['l1', 'l2', 'l3'], ['l2', 'l2', 'other']), {
    completedCount: 1,
    totalCount: 3,
    percent: 33,
    status: 'in_progress',
    statusLabel: 'W trakcie',
  });

  assert.deepEqual(computeChapterProgress(['l1', 'l2'], ['l1', 'l2']), {
    completedCount: 2,
    totalCount: 2,
    percent: 100,
    status: 'completed',
    statusLabel: 'Ukończono',
  });
});

test('selectWeakestMathChapterForReview wybiera dział z największą liczbą otwartych błędów', () => {
  const tasks: Record<string, TaskDefinition> = {
    t1: makeTask('t1', 'math', 'math_ch02'),
    t2: makeTask('t2', 'math', 'math_ch02'),
    t3: makeTask('t3', 'math', 'math_ch04'),
  };
  const rec = selectWeakestMathChapterForReview({
    mistakeBank: [
      makeMistake('t1', 'math', 1000),
      makeMistake('t2', 'math', 2000),
      makeMistake('t3', 'math', 5000),
    ],
    getTaskById: (id) => tasks[id],
  });

  assert.equal(rec.mode, 'chapter');
  assert.equal(rec.reason, 'weakest_chapter');
  assert.equal(rec.chapterId, 'math_ch02');
  assert.equal(rec.chapterNumber, 2);
  assert.equal(rec.mistakeCount, 2);
  assert.ok(rec.chapterGames.length > 0);
  assert.ok(rec.chapterGames.every((g) => g.chapterIds.includes('math_ch02')));

  assert.deepEqual(buildGamesLaunchForWeakestChapter(rec), {
    mode: 'quickRound',
    chapterId: 'math_ch02',
    sourceTab: 'vault',
  });
});

test('selectWeakestMathChapterForReview rozstrzyga remis najświeższym błędem', () => {
  const tasks: Record<string, TaskDefinition> = {
    a1: makeTask('a1', 'math', 'math_ch01'),
    a2: makeTask('a2', 'math', 'math_ch01'),
    b1: makeTask('b1', 'math', 'math_ch05'),
    b2: makeTask('b2', 'math', 'math_ch05'),
  };

  const rec = selectWeakestMathChapterForReview({
    mistakeBank: [
      makeMistake('a1', 'math', 1000),
      makeMistake('a2', 'math', 3000),
      makeMistake('b1', 'math', 1500),
      makeMistake('b2', 'math', 4500), // nowszy błąd rozstrzyga remis 2:2
    ],
    getTaskById: (id) => tasks[id],
  });

  assert.equal(rec.mode, 'chapter');
  assert.equal(rec.chapterId, 'math_ch05');
  assert.equal(rec.mistakeCount, 2);
  assert.equal(rec.latestMistakeAt, 4500);
});

test('selectWeakestMathChapterForReview zwraca trening ogólny przy braku błędów', () => {
  const rec = selectWeakestMathChapterForReview({
    mistakeBank: [],
    getTaskById: () => undefined,
  });

  assert.equal(rec.mode, 'general');
  assert.equal(rec.reason, 'no_mistakes');
  assert.equal(rec.chapterId, null);
  assert.deepEqual(rec.chapterGames, []);
  assert.deepEqual(buildGamesLaunchForWeakestChapter(rec), {
    mode: 'quickRound',
    sourceTab: 'vault',
  });
});

test('selectWeakestMathChapterForReview pomija nieznane ID zadań, opanowane wpisy i działy bez pasujących gier', () => {
  const tasks: Record<string, TaskDefinition> = {
    no_chapter: makeTask('no_chapter', 'math', undefined),
    no_games_ch: makeTask('no_games_ch', 'math', 'math_ch99'),
    valid_ch03: makeTask('valid_ch03', 'math', 'math_ch03'),
    mastered_ch01: makeTask('mastered_ch01', 'math', 'math_ch01'),
  };

  const onlySkipped = selectWeakestMathChapterForReview({
    mistakeBank: [
      makeMistake('unknown_task', 'math', 9000),
      makeMistake('no_chapter', 'math', 8000),
      makeMistake('no_games_ch', 'math', 7000),
      makeMistake('mastered_ch01', 'math', 6000, 2),
    ],
    getTaskById: (id) => tasks[id],
  });
  assert.equal(onlySkipped.mode, 'general');
  assert.equal(onlySkipped.reason, 'no_matching_chapter');
  assert.equal(onlySkipped.chapterId, null);

  // Z jednym poprawnym zadaniem działowym wygrywa poprawny dział
  const withValid = selectWeakestMathChapterForReview({
    mistakeBank: [
      makeMistake('unknown_task', 'math', 9000),
      makeMistake('no_games_ch', 'math', 8000),
      makeMistake('valid_ch03', 'math', 1000),
    ],
    getTaskById: (id) => tasks[id],
  });
  assert.equal(withValid.mode, 'chapter');
  assert.equal(withValid.chapterId, 'math_ch03');
  assert.equal(withValid.mistakeCount, 1);
});

test('selectWeakestMathChapterForReview obsługuje filtr innego przedmiotu i pomija błędy z polskiego/angielskiego', () => {
  const tasks: Record<string, TaskDefinition> = {
    pol1: makeTask('pol1', 'polish', 'pol_ch01'),
    eng1: makeTask('eng1', 'english', 'eng_ch01'),
    math1: makeTask('math1', 'math', 'math_ch04'),
  };

  // Filtr "polish" -> trening ogólny z powodem other_subject_filter
  const polishFilter = selectWeakestMathChapterForReview({
    mistakeBank: [
      makeMistake('pol1', 'polish', 9000),
      makeMistake('math1', 'math', 8000),
    ],
    subjectFilter: 'polish',
    getTaskById: (id) => tasks[id],
  });
  assert.equal(polishFilter.mode, 'general');
  assert.equal(polishFilter.reason, 'other_subject_filter');
  assert.equal(polishFilter.chapterId, null);

  // Filtr "all" ignoruje polskie i angielskie błędy i bierze matematyczny
  const mixedAll = selectWeakestMathChapterForReview({
    mistakeBank: [
      makeMistake('pol1', 'polish', 9000),
      makeMistake('eng1', 'english', 9500),
      makeMistake('math1', 'math', 1000),
    ],
    subjectFilter: 'all',
    getTaskById: (id) => tasks[id],
  });
  assert.equal(mixedAll.mode, 'chapter');
  assert.equal(mixedAll.chapterId, 'math_ch04');
});

test('pomocniki etykiet zwracają poprawne formy polskie', () => {
  assert.equal(getSourceTabReturnLabel('start'), 'Wróć do Startu');
  assert.equal(getSourceTabReturnLabel('learn'), 'Wróć do Nauki');
  assert.equal(getSourceTabReturnLabel('vault'), 'Wróć do Powtórek');
  assert.equal(formatPolishMistakeCount(1), '1 otwarty błąd');
  assert.equal(formatPolishMistakeCount(2), '2 otwarte błędy');
  assert.equal(formatPolishMistakeCount(5), '5 otwartych błędów');
  assert.equal(formatPolishMistakeCount(12), '12 otwartych błędów');
  assert.equal(formatPolishGameCount(1), '1 gra');
  assert.equal(formatPolishGameCount(3), '3 gry');
  assert.equal(formatPolishGameCount(5), '5 gier');
  assert.equal(formatPolishTasksToReview(1), '1 zadanie do poprawy');
  assert.equal(formatPolishTasksToReview(3), '3 zadania do poprawy');
  assert.equal(formatPolishTasksToReview(5), '5 zadań do poprawy');
  assert.equal(formatPolishTasksToReview(12), '12 zadań do poprawy');
});
