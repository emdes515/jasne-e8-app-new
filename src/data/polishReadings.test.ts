import test from 'node:test';
import assert from 'node:assert/strict';

import { POLISH_READINGS } from './polishReadings';

const FORBIDDEN_CHARS = ['—', '–', '·', '•'];
const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

const EXPECTED_CHAPTER_IDS = ['pol_ch01', 'pol_ch02', 'pol_ch03'];

test('zawiera dokładnie 10 unikalnych lektur', () => {
  assert.equal(POLISH_READINGS.length, 10);

  const ids = POLISH_READINGS.map((r) => r.id);
  const uniqueIds = new Set(ids);
  assert.equal(uniqueIds.size, 10, 'wszystkie ID muszą być unikalne');

  const titles = POLISH_READINGS.map((r) => r.title);
  const uniqueTitles = new Set(titles);
  assert.equal(uniqueTitles.size, 10, 'wszystkie tytuły muszą być unikalne');
});

test('każda lektura ma niepuste wymagane pola', () => {
  for (const reading of POLISH_READINGS) {
    assert.ok(reading.id.trim().length > 0, `${reading.id}: puste ID`);
    assert.ok(reading.title.trim().length > 0, `${reading.id}: pusty tytuł`);
    assert.ok(reading.author.trim().length > 0, `${reading.id}: pusty autor`);
    assert.ok(reading.epochOrGenre.trim().length > 0, `${reading.id}: puste epoka/gatunek`);
    assert.ok(reading.summary.trim().length > 0, `${reading.id}: puste streszczenie`);
    assert.ok(reading.ckeHook.trim().length > 0, `${reading.id}: pusta wskazówka CKE`);
    assert.ok(reading.chapterId.trim().length > 0, `${reading.id}: puste chapterId`);

    assert.ok(reading.keyCharacters.length >= 3, `${reading.id}: potrzeba co najmniej 3 bohaterów`);
    assert.ok(reading.keyCharacters.length <= 4, `${reading.id}: maksymalnie 4 bohaterów`);
    for (const char of reading.keyCharacters) {
      assert.ok(char.trim().length > 0, `${reading.id}: pusty bohater`);
    }

    assert.ok(reading.motifs.length >= 3, `${reading.id}: potrzeba co najmniej 3 motywów`);
    assert.ok(reading.motifs.length <= 4, `${reading.id}: maksymalnie 4 motywów`);
    for (const motif of reading.motifs) {
      assert.ok(motif.trim().length > 0, `${reading.id}: pusty motyw`);
    }
  }
});

test('chapterId odpowiada polskim działom w localLanguageLessons', () => {
  for (const reading of POLISH_READINGS) {
    assert.ok(
      EXPECTED_CHAPTER_IDS.includes(reading.chapterId),
      `${reading.id}: nieprawidłowy chapterId ${reading.chapterId}`
    );
  }
});

test('streszczenie nie przekracza 2 zdań', () => {
  for (const reading of POLISH_READINGS) {
    const sentences = reading.summary.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    assert.ok(
      sentences.length <= 2,
      `${reading.id}: streszczenie ma ${sentences.length} zdań, maksymalnie 2`
    );
  }
});

test('zero zakazanych znaków: em-dash, en-dash, kropki dekoracyjne', () => {
  for (const reading of POLISH_READINGS) {
    const allText = JSON.stringify(reading);
    for (const char of FORBIDDEN_CHARS) {
      assert.ok(
        !allText.includes(char),
        `${reading.id}: zawiera zakazany znak "${char}"`
      );
    }
  }
});

test('zero emoji w wszystkich polach', () => {
  for (const reading of POLISH_READINGS) {
    const allText = JSON.stringify(reading);
    assert.ok(
      !EMOJI_REGEX.test(allText),
      `${reading.id}: zawiera emoji`
    );
  }
});

test('wszystkie 10 obowiązkowych lektur CKE E8 jest obecnych', () => {
  const expectedTitles = [
    'Kamienie na szaniec',
    'Mały Książę',
    'Zemsta',
    'Balladyna',
    'Dziady cz. II',
    'Pan Tadeusz',
    'Opowieść wigilijna',
    'Latarnik',
    'Quo vadis',
    'Artysta',
  ];

  const actualTitles = POLISH_READINGS.map((r) => r.title);
  for (const title of expectedTitles) {
    assert.ok(
      actualTitles.includes(title),
      `brakuje lektury: ${title}`
    );
  }
});
