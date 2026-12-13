import test from 'node:test';
import assert from 'node:assert/strict';

import { getGameConfigForChapter, getLanguageGames } from './index';

for (const subject of ['polish', 'english'] as const) {
  test(`gry językowe (${subject}): memory 6 par, błyskawica 10 kart, unikalne ID`, () => {
    const { memory, blitz } = getLanguageGames(subject);
    const m = getGameConfigForChapter(memory);
    const b = getGameConfigForChapter(blitz);
    assert.equal(m.engineType, 'memory_match');
    assert.equal(b.engineType, 'speed_swipe');
    if (m.engineType === 'memory_match') {
      assert.equal(m.config.pairs.length, 6);
      assert.equal(new Set(m.config.pairs.map((p) => p.id)).size, 6);
    }
    if (b.engineType === 'speed_swipe') {
      assert.equal(b.config.cards.length, 10);
      assert.equal(new Set(b.config.cards.map((c) => c.id)).size, 10);
      for (const c of b.config.cards) assert.notEqual(c.correctSide, 'middle');
    }
  });
}
