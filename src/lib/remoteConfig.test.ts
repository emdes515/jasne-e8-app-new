import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fetchExamDateIso,
  parseEconomyConfig,
  parseExamDateIso,
  parseFeatureFlags,
  fetchRuntimeRemoteConfig,
  DEFAULT_EXAM_DATE_ISO,
} from './remoteConfig';

test('przyjmuje datę egzaminu tylko z edycji 2027 i poprawnego zapisu', () => {
  assert.equal(parseExamDateIso('2027-05-11'), '2027-05-11T09:00:00+02:00');
  assert.equal(
    parseExamDateIso('2027-05-11T09:00:00+02:00'),
    '2027-05-11T09:00:00+02:00',
  );
  assert.equal(
    parseExamDateIso(' 2027-05-11T07:00:00Z '),
    '2027-05-11T07:00:00Z',
  );

  for (const raw of [
    null,
    '',
    '   ',
    '11 maja 2027',
    '2026-05-11',
    '2028-05-11',
    '2027-13-01',
    '2027-02-30',
    '2027-05-11T09:00:00',
    '2027-05-11T25:00:00+02:00',
  ]) {
    assert.equal(parseExamDateIso(raw), null, String(raw));
  }
});

test('domyślna data egzaminu jest zgodna z harmonogramem CKE', () => {
  assert.equal(DEFAULT_EXAM_DATE_ISO, '2027-05-11T09:00:00+02:00');
  assert.equal(parseExamDateIso(DEFAULT_EXAM_DATE_ISO), DEFAULT_EXAM_DATE_ISO);
});

test('poza przeglądarką Remote Config nie zwraca daty', async () => {
  assert.equal(await fetchExamDateIso(), null);
});

test('flagi przyjmują wyłącznie wartości logiczne i uzupełniają brakujące pola', () => {
  const flags = parseFeatureFlags(`{
    "aiTutorEnabled": true,
    "offlinePacksEnabled": false,
    "rankingEnabled": "false",
    "polishEnabled": true,
    "extra": true
  }`);

  assert.deepEqual(flags, {
    ...parseFeatureFlags(),
    aiTutorEnabled: true,
    offlinePacksEnabled: false,
    rankingEnabled: true,
    polishEnabled: true,
  });
});

test('ekonomia odrzuca nieprawidłowe liczby i zachowuje zerowe nagrody', () => {
  const economy = parseEconomyConfig(`{
    "streakShieldPrice": 300,
    "lessonRewardCoins": 0,
    "miniExamRewardCoins": "80",
    "heartRefillPrice": -10,
    "maxHearts": 2.5,
    "heartRefillMinutes": 0,
    "freeDailyAiChecks": 1e400,
    "proMonthlyAiSoftCap": 9007199254740992
  }`);

  assert.deepEqual(economy, {
    ...parseEconomyConfig(),
    streakShieldPrice: 300,
    lessonRewardCoins: 0,
    miniExamRewardCoins: 40,
  });
});

test('puste, błędne i nieobiektowe wartości dają domyślną konfigurację', () => {
  const flags = parseFeatureFlags();
  const economy = parseEconomyConfig();
  assert.equal(flags.aiTutorEnabled, false);
  assert.equal(flags.offlinePacksEnabled, true);
  assert.equal(flags.rankingEnabled, true);
  assert.equal(economy.streakShieldPrice, 450);
  assert.equal(economy.lessonRewardCoins, 20);
  assert.equal(economy.miniExamRewardCoins, 40);

  for (const raw of [null, '', '{', 'null', '[]', '1', 'false', '"tekst"']) {
    assert.deepEqual(parseFeatureFlags(raw), flags);
    assert.deepEqual(parseEconomyConfig(raw), economy);
  }
});

test('poza przeglądarką odczyt zwraca wartości domyślne', async () => {
  assert.deepEqual(await fetchRuntimeRemoteConfig(), {
    featureFlags: parseFeatureFlags(),
    economyConfig: parseEconomyConfig(),
  });
});
