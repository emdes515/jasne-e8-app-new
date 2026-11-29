import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchRuntimeRemoteConfig, parseEconomyConfig, parseFeatureFlags } from './remoteConfig';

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
