import test from 'node:test';
import assert from 'node:assert/strict';

import { getGameConfigForChapter, getLanguageGames, LANGUAGE_MEMORY_CATEGORIES } from './index';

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

for (const subject of ['polish', 'english'] as const) {
  test(`memory (${subject}): kategorie bez miksu, każda ≥6 par, runda tylko z wybranej`, () => {
    const cats = LANGUAGE_MEMORY_CATEGORIES[subject];
    assert.ok(cats.length >= 3);
    const allIds = cats.flatMap((c) => c.pairs.map((p) => p.id));
    assert.equal(new Set(allIds).size, allIds.length);
    const memory = getLanguageGames(subject).memory;
    for (const cat of cats) {
      assert.ok(cat.pairs.length >= 6, cat.id);
      const sides = cat.pairs.flatMap((p) => [JSON.stringify(p.left), JSON.stringify(p.right)]);
      assert.equal(new Set(sides).size, sides.length, `${cat.id}: powtórzona karta`);
      const g = getGameConfigForChapter(memory, cat.id);
      assert.equal(g.engineType, 'memory_match');
      if (g.engineType !== 'memory_match') continue;
      assert.equal(g.config.pairs.length, 6);
      const own = new Set(cat.pairs.map((p) => p.id));
      assert.ok(g.config.pairs.every((p) => own.has(p.id)), `${cat.id}: obca para w rundzie`);
    }
  });
}

// Dyktando błędów / Error Hunt: testy w errorHuntTexts.test.ts.

for (const subject of ['polish', 'english'] as const) {
  test(`dopasuj pary (${subject}): 6 par jednej kategorii, unikalne etykiety i ID, wyjaśnienia`, () => {
    const g = getGameConfigForChapter(getLanguageGames(subject).pairs);
    assert.equal(g.engineType, 'pair_connect');
    if (g.engineType !== 'pair_connect') return;
    assert.equal(g.config.pairs.length, 6);
    assert.ok(g.config.prompt);
    const val = (x: { value: string }) => x.value;
    assert.equal(new Set(g.config.pairs.map((p) => p.id)).size, 6);
    assert.equal(new Set(g.config.pairs.map((p) => val(p.left))).size, 6);
    assert.equal(new Set(g.config.pairs.map((p) => val(p.right))).size, 6);
    for (const p of g.config.pairs) assert.ok(p.explanation.length > 5);
  });

  test(`dopasuj pary (${subject}): zmyłki po obu stronach nie pasują do żadnej pary`, () => {
    const g = getGameConfigForChapter(getLanguageGames(subject).pairs);
    if (g.engineType !== 'pair_connect') return;
    const decoys = g.config.decoys ?? [];
    assert.deepEqual(decoys.map((d) => d.side).sort(), ['left', 'right']);
    const shown = new Set(g.config.pairs.flatMap((p) => [p.id, p.left.value, p.right.value]));
    for (const d of decoys) {
      assert.ok(!shown.has(d.id) && !shown.has(d.content.value), d.id);
    }
  });
}

test('pule dopasuj pary: w każdej kategorii etykiety lewe i prawe są unikalne', async () => {
  const { LANGUAGE_PAIR_CATEGORIES } = await import('./languageGames');
  for (const cats of Object.values(LANGUAGE_PAIR_CATEGORIES)) {
    for (const c of cats) {
      assert.ok(c.rows.length >= 6, c.prompt);
      assert.equal(new Set(c.rows.map((r) => r[0])).size, c.rows.length, c.prompt);
      assert.equal(new Set(c.rows.map((r) => r[1])).size, c.rows.length, c.prompt);
    }
  }
});

test('oś czasu: w układance nie ma dwóch pozycji z tą samą datą, a lata lektur rosną', async () => {
  const { TIMELINE_POOL } = await import('./languageGames');
  for (const p of TIMELINE_POOL) {
    const years = p.steps.map((s) => s.year!);
    assert.equal(new Set(years).size, years.length, p.explanation);
    if (years.every((y) => /^\d{4}$/.test(y)))
      years.slice(1).forEach((y, i) => assert.ok(Number(y) > Number(years[i]), p.explanation));
  }
});

test('oś czasu: każda układanka ma oś z orientacyjnymi latami i rok przy każdym kroku', () => {
  const g = getGameConfigForChapter(getLanguageGames('polish').timeline!);
  if (g.engineType !== 'step_builder') throw new Error('engine');
  assert.ok(g.config.axis && g.config.axis.ticks.length >= 3);
  for (const s of g.config.steps) assert.ok(s.year);
});
