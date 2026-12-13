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

test('dyktando błędów: 4 teksty od najkrótszego, 3–6 błędów, poprawka różni się od błędu, tylko polski', () => {
  const polish = getLanguageGames('polish');
  assert.equal(getLanguageGames('english').dictation, null);
  assert.ok(polish.dictation);
  const d = getGameConfigForChapter(polish.dictation!);
  assert.equal(d.engineType, 'error_hunt');
  if (d.engineType !== 'error_hunt') return;
  assert.equal(d.config.texts.length, 4);
  const ids = d.config.texts.flatMap((t) => t.tokens.map((k) => k.id));
  assert.equal(new Set(ids).size, ids.length);
  d.config.texts.forEach((t, i) => {
    const errs = t.tokens.filter((k) => k.error);
    assert.equal(errs.length, 3 + i, t.id);
    if (i > 0) assert.ok(t.tokens.length > d.config.texts[i - 1].tokens.length, `${t.id} krótszy od poprzedniego`);
    for (const k of errs) {
      assert.notEqual(k.text, k.error!.correct);
      assert.ok(k.error!.rule.length > 10);
    }
  });
});

test('dyktando błędów: w każdym poziomie puli długość i liczba błędów się zgadzają', async () => {
  const { DICTATION_TIERS } = await import('./languageGames');
  DICTATION_TIERS.forEach((tier, ti) => {
    assert.ok(tier.length >= 3);
    for (const t of tier) {
      assert.equal(t.tokens.filter((k) => k.error).length, 3 + ti, t.id);
      if (ti > 0) {
        const minPrev = Math.max(...DICTATION_TIERS[ti - 1].map((p) => p.tokens.length));
        assert.ok(t.tokens.length > minPrev * 0.9, `${t.id} za krótki dla poziomu ${ti + 1}`);
      }
    }
  });
});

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

test('oś czasu: każda układanka ma oś z orientacyjnymi latami i rok przy każdym kroku', () => {
  const g = getGameConfigForChapter(getLanguageGames('polish').timeline!);
  if (g.engineType !== 'step_builder') throw new Error('engine');
  assert.ok(g.config.axis && g.config.axis.ticks.length >= 3);
  for (const s of g.config.steps) assert.ok(s.year);
});
