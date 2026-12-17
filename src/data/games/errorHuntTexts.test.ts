import test from 'node:test';
import assert from 'node:assert/strict';

import type { ErrorHuntConfig } from '../../types/games';
import { createSeededRng } from './shuffle';
import {
  buildErrorHuntConfig,
  ERROR_HUNT_CATEGORIES,
  ERROR_HUNT_DIFFICULTY_TIERS,
  isErrorHuntCategoryId,
  parseDictationText,
} from './errorHuntTexts';
import { getGameConfigForChapter, getLanguageGames } from './index';

type HuntText = ErrorHuntConfig['texts'][number];

const subjects = ['polish', 'english'] as const;
const errorsOf = (t: HuntText) => t.tokens.filter((k) => k.error);
const corrected = (t: HuntText) => t.tokens.map((k) => k.error?.correct ?? k.text).join(' ');
const letters = (s: string) => s.replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
const bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\s]/gu, '');

const allCategories = subjects.flatMap((s) => ERROR_HUNT_CATEGORIES[s].map((c) => ({ subject: s, ...c })));

test('dyktando błędów: oba przedmioty mają po dwa tryby, bez miksu, unikalne id kategorii', () => {
  for (const s of subjects) assert.equal(ERROR_HUNT_CATEGORIES[s].length, 2);
  const ids = allCategories.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(
    allCategories.map((c) => c.mode),
    ['spelling', 'punctuation', 'spelling', 'punctuation']
  );
  assert.ok(ids.every(isErrorHuntCategoryId));
  assert.ok(!isErrorHuntCategoryId('math_ch01'));
});

test('gry: Dyktando (PL) i Error Hunt (EN) mają osobne id i silnik error_hunt', () => {
  const pl = getLanguageGames('polish').dictation;
  const en = getLanguageGames('english').dictation;
  assert.equal(pl.id, 'game_dictation_polish');
  assert.equal(en.id, 'game_dictation_english');
  assert.equal(en.name, 'Error Hunt');
  assert.equal(pl.engineType, 'error_hunt');
  assert.equal(en.subjectId, 'english');
});

for (const cat of allCategories) {
  test(`${cat.id}: ≥12 tekstów, 4 poziomy po N+3 błędów, id unikalne, błąd różni się od poprawki`, () => {
    assert.equal(cat.tiers.length, 4);
    const texts = cat.tiers.flat();
    assert.ok(texts.length >= 12, `tylko ${texts.length} tekstów`);
    const textIds = texts.map((t) => t.id);
    assert.equal(new Set(textIds).size, textIds.length, 'powtórzone id tekstu');
    const tokenIds = texts.flatMap((t) => t.tokens.map((k) => k.id));
    assert.equal(new Set(tokenIds).size, tokenIds.length, 'powtórzone id tokenu');
    const seen = new Set<string>();
    cat.tiers.forEach((tier, ti) => {
      assert.ok(tier.length >= 3, `poziom ${ti + 1}: za mało tekstów`);
      for (const t of tier) {
        const errs = errorsOf(t);
        assert.equal(errs.length, 3 + ti, `${t.id}: liczba błędów`);
        const plain = t.tokens.map((k) => k.text).join(' ');
        assert.ok(!seen.has(plain), `${t.id}: duplikat tekstu`);
        seen.add(plain);
        for (const k of errs) {
          // token błędu faktycznie stoi w tekście i ma inną poprawną formę
          assert.ok(plain.includes(k.text), `${t.id}: brak tokenu ${k.text}`);
          assert.notEqual(k.text, k.error!.correct, `${t.id}: ${k.text} = poprawka`);
          assert.ok(k.error!.rule.length > 10, `${t.id}: za krótka reguła dla ${k.text}`);
        }
        assert.ok(!corrected(t).includes('['), `${t.id}: zostały nawiasy z zapisu`);
      }
    });
  });

  test(`${cat.id}: im wyższy poziom, tym dłuższy tekst (średnio)`, () => {
    const avg = cat.tiers.map((tier) => tier.reduce((n, t) => n + t.tokens.length, 0) / tier.length);
    for (let i = 1; i < avg.length; i++) assert.ok(avg[i] > avg[i - 1] + 5, `poziom ${i + 1} nie jest dłuższy: ${avg}`);
    assert.ok(avg[3] >= 60, `najdłuższy poziom ma tylko ${avg[3]} wyrazów`);
  });
}

for (const cat of allCategories.filter((c) => c.mode === 'punctuation')) {
  test(`${cat.id}: błąd interpunkcyjny zmienia wyłącznie znaki (litery bez zmian)`, () => {
    for (const t of cat.tiers.flat()) {
      for (const k of errorsOf(t)) {
        assert.equal(letters(k.text), letters(k.error!.correct), `${t.id}: ${k.text} → ${k.error!.correct}`);
        assert.notEqual(k.text.replace(/[\p{L}\s]/gu, ''), k.error!.correct.replace(/[\p{L}\s]/gu, ''));
      }
    }
  });
}

for (const cat of allCategories.filter((c) => c.mode === 'spelling')) {
  test(`${cat.id}: błąd pisowni nie jest samą zmianą interpunkcji`, () => {
    for (const t of cat.tiers.flat())
      for (const k of errorsOf(t)) assert.notEqual(bare(k.text), bare(k.error!.correct), `${t.id}: ${k.text}`);
  });
}

// Wyrazy otwierające zdanie podrzędne: w poprawnym tekście polskim stoi przed nimi przecinek
// (chyba że zaczynają zdanie lub poprzedza je inny spójnik).
const PL_COMMA_BEFORE = new Set(['że', 'który', 'która', 'które', 'którą', 'którego', 'ale', 'lecz', 'bo', 'ponieważ', 'żeby', 'aby', 'gdzie', 'więc']);
const PL_PREV_OK = new Set(['i', 'a', 'oraz', 'ani', 'tylko', 'dlatego', 'tak', 'to', 'nie', 'ten', 'jak', 'co']);

test('polskie teksty po poprawce: przecinek przed że / który / ale / bo / żeby / gdzie / więc', () => {
  for (const cat of allCategories.filter((c) => c.lang === 'pl')) {
    for (const t of cat.tiers.flat()) {
      const words = corrected(t).split(' ');
      words.forEach((w, i) => {
        if (i === 0 || !PL_COMMA_BEFORE.has(bare(w))) return;
        const prev = words[i - 1];
        if (/[.?!]$/.test(prev) || /,$/.test(prev) || PL_PREV_OK.has(bare(prev))) return;
        assert.fail(`${t.id}: brak przecinka przed „${w}” (po „${prev}”)`);
      });
    }
  }
});

test('polskie teksty po poprawce: bez przecinka przed „i” oraz bez przecinka po „że”', () => {
  for (const cat of allCategories.filter((c) => c.lang === 'pl')) {
    for (const t of cat.tiers.flat()) {
      const text = corrected(t);
      assert.ok(!/, i /.test(text), `${t.id}: przecinek przed „i”`);
      assert.ok(!/ że,/.test(text), `${t.id}: przecinek po „że”`);
    }
  }
});

test('angielskie teksty po poprawce: apostrofy w skrótach, brak przecinka przed „that”', () => {
  for (const cat of allCategories.filter((c) => c.lang === 'en')) {
    for (const t of cat.tiers.flat()) {
      const text = corrected(t);
      assert.ok(!/\b(dont|didnt|isnt|wasnt|couldnt|youll|theyre|Im|Whats)\b/.test(text), `${t.id}: brak apostrofu`);
      assert.ok(!/, that /.test(text), `${t.id}: przecinek przed that`);
      assert.ok(/[.?!]$/.test(text), `${t.id}: tekst bez znaku końca zdania`);
    }
  }
});

test('angielska interpunkcja: przecinek przed „and”/„or” (Oxford comma) nigdy nie jest wymagany', () => {
  for (const cat of allCategories.filter((c) => c.lang === 'en' && c.mode === 'punctuation')) {
    for (const t of cat.tiers.flat()) {
      t.tokens.forEach((k, i) => {
        const next = bare(t.tokens[i + 1]?.text ?? '');
        if (k.error && /,$/.test(k.error.correct) && !/,$/.test(k.text) && (next === 'and' || next === 'or'))
          assert.fail(`${t.id}: wymagany przecinek przed „${next}” po „${k.text}”`);
      });
    }
  }
});

test('parser: reguła-klucz jest rozwijana, nieznany klucz rzuca błąd, ogon za nawiasem trafia do obu wersji', () => {
  const t = parseDictationText('x', 'Tomek [wie|wie,|#ze] że [morze|morze|abc def ghi jkl].');
  assert.equal(t.tokens[1].error?.correct, 'wie,');
  assert.ok(t.tokens[1].error?.rule.startsWith('Przed „że”'));
  assert.equal(t.tokens[3].text, 'morze.');
  assert.equal(t.tokens[3].error?.correct, 'morze.');
  assert.throws(() => parseDictationText('y', '[a|b|#nie_ma]'));
});

test('runda: tryb i język z kategorii, 4 teksty, dwie rundy z tym samym seedem są identyczne', () => {
  for (const cat of allCategories) {
    const a = buildErrorHuntConfig(cat.subject, cat.id, createSeededRng(7));
    const b = buildErrorHuntConfig(cat.subject, cat.id, createSeededRng(7));
    assert.deepEqual(a, b);
    assert.equal(a.mode, cat.mode);
    assert.equal(a.lang, cat.lang);
    assert.deepEqual(a.texts.map((t) => errorsOf(t).length), [3, 4, 5, 6]);
    // żaden tekst spoza wybranej kategorii
    const own = new Set(cat.tiers.flat().map((t) => t.id));
    assert.ok(a.texts.every((t) => own.has(t.id)));
  }
});

test('runda: losowanie daje różne zestawy tekstów w kolejnych rundach', () => {
  const cat = ERROR_HUNT_CATEGORIES.polish[1];
  const sets = new Set<string>();
  for (let seed = 1; seed <= 12; seed++)
    sets.add(buildErrorHuntConfig('polish', cat.id, createSeededRng(seed)).texts.map((t) => t.id).join());
  assert.ok(sets.size >= 6, `tylko ${sets.size} różnych rund w 12 losowaniach`);
});

test('runda: nieznana kategoria wraca do pierwszej (ortografia)', () => {
  assert.equal(buildErrorHuntConfig('english', 'math_ch01').mode, 'spelling');
  assert.equal(buildErrorHuntConfig('polish', null).lang, 'pl');
});

test('trudność: easy 3+3+4+4, medium 3+4+5+6, hard 5+5+6+6 błędów; teksty w rundzie się nie powtarzają', () => {
  const expected = { easy: [3, 3, 4, 4], medium: [3, 4, 5, 6], hard: [5, 5, 6, 6] } as const;
  for (const cat of allCategories) {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const cfg = buildErrorHuntConfig(cat.subject, cat.id, createSeededRng(3), d);
      assert.deepEqual(cfg.texts.map((t) => errorsOf(t).length), expected[d], `${cat.id}/${d}`);
      assert.equal(new Set(cfg.texts.map((t) => t.id)).size, 4, `${cat.id}/${d}: powtórzony tekst`);
    }
  }
  assert.deepEqual(Object.keys(ERROR_HUNT_DIFFICULTY_TIERS).sort(), ['easy', 'hard', 'medium']);
});

test('getGameConfigForChapter: kategoria wybiera tryb, trudność zmienia liczbę błędów', () => {
  for (const s of subjects) {
    const game = getLanguageGames(s).dictation;
    const [spell, punct] = ERROR_HUNT_CATEGORIES[s];
    const a = getGameConfigForChapter(game, punct.id, createSeededRng(1));
    const b = getGameConfigForChapter(game, spell.id, createSeededRng(1), 'hard');
    if (a.engineType !== 'error_hunt' || b.engineType !== 'error_hunt') throw new Error('engine');
    assert.equal(a.config.mode, 'punctuation');
    assert.equal(b.config.mode, 'spelling');
    assert.equal(b.config.texts.reduce((n, t) => n + errorsOf(t).length, 0), 22);
  }
});
