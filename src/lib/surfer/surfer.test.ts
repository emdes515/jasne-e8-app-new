// src/lib/surfer/surfer.test.ts
// Testy jednostkowe generatora bramek E8, puli zadań, fizyki 3 torów,
// punktacji, braku podwójnego zaliczenia, anty-kolizji czasu odczytu i
// deterministycznego replayu Lumi Math Surfer.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SURFER_CHAPTER_BONUS_POOL,
  SURFER_E8_POOL,
  SURFER_POOL_VERSION,
  getSurferPoolByVersion,
  getSurferPoolForChapter,
  validateSurferPool,
} from './pool';
import { SURFER_EXTRA_POOL } from './poolExtra';
import {
  SURFER_BASE_GATE_POINTS,
  SURFER_MAX_ACTIONS,
  SURFER_MAX_TICKS,
  SURFER_OBSTACLE_JUMP_BONUS,
  applySurferAction,
  createSurferSimulation,
  generateSurferCourse,
  getActiveSurferGate,
  isValidSurferActionLog,
  replaySurferRun,
  stepSurferSimulation,
  tierForGateIndex,
  type SurferRecordedAction,
  type SurferSimulationState,
} from './engine';
import { LUMI_MATH_SURFER_GAME } from '../../data/games/surferGame';
import { getGameConfigForChapter } from '../../data/games';
import {
  SURFER_ENGLISH_CHAPTER,
  SURFER_ENGLISH_POOL,
  SURFER_POLISH_CHAPTER,
  SURFER_POLISH_POOL,
} from './languagePools';

/**
 * Bot grający bezbłędnie przez `perfectGates` bramek (omija przeszkody, wybiera poprawny tor),
 * potem przestaje sterować. Zwraca zapis akcji jak klient i liczniki zdarzeń.
 */
function playBot(sim: SurferSimulationState, perfectGates = Infinity) {
  const actions: SurferRecordedAction[] = [];
  let gateHitEvents = 0;
  let obstacleJumpEvents = 0;
  while (!sim.finished) {
    if (sim.lastResolvedGateIndex + 1 < perfectGates) {
      const nextGate = sim.gates[sim.lastResolvedGateIndex + 1];
      const nextObs = sim.obstacles.find((o) => !o.resolved);
      let action: SurferRecordedAction['action'] | null = null;
      if (nextObs && nextObs.z - sim.playerZ < Math.max(3.2, sim.speed * 0.24)) {
        if (nextObs.lanes.includes(sim.lane)) {
          const free = ([0, 1, 2] as const).find((lane) => !nextObs.lanes.includes(lane))!;
          action =
            nextObs.kind === 'books' ? (`lane${free}` as const)
            : nextObs.kind === 'low' ? (sim.jumpHeight === 0 ? 'jump' : null)
            : sim.duckTicks === 0 ? 'duck' : null;
        }
      } else if (nextGate && sim.lane !== nextGate.correctLane) {
        action = `lane${nextGate.correctLane}` as const;
      }
      if (action) {
        actions.push({ tick: sim.tick, action });
        applySurferAction(sim, action);
      }
    }
    for (const ev of stepSurferSimulation(sim)) {
      if (ev.type === 'gate_hit') gateHitEvents += 1;
      if (ev.type === 'obstacle_jump') obstacleJumpEvents += 1;
    }
  }
  return { actions, gateHitEvents, obstacleJumpEvents };
}

test('pule polska i angielska przechodzą walidację, mają >= 16 zadań na poziom i są dostępne po wersji', () => {
  for (const [pool, chapter, subject] of [
    [SURFER_POLISH_POOL, SURFER_POLISH_CHAPTER, 'polish'],
    [SURFER_ENGLISH_POOL, SURFER_ENGLISH_CHAPTER, 'english'],
  ] as const) {
    assert.deepEqual(validateSurferPool(pool, new Set([chapter])), []);
    for (const tier of [1, 2, 3]) {
      assert.ok(pool.filter((item) => item.tier === tier).length >= 16, `${subject}: poziom ${tier}`);
    }
    assert.equal(getSurferPoolByVersion(`${SURFER_POOL_VERSION}:${subject}`), pool);
  }
});

test('pula pytań E8 Surfera przechodzi pełną walidację spójności i dostępności', () => {
  const errors = validateSurferPool(SURFER_E8_POOL);
  assert.deepEqual(errors, []);
  assert.ok(SURFER_E8_POOL.length >= 48, 'Pula powinna mieć co najmniej 48 zadań');
});

test('rozszerzona pula (poolExtra) dodaje 150 zadań: unikalne id, poprawna odpowiedź wśród 3 opcji, min. 20 na dział', () => {
  assert.equal(SURFER_EXTRA_POOL.length, 150);
  assert.deepEqual(validateSurferPool([...SURFER_EXTRA_POOL]), []);

  const mergedIds = SURFER_E8_POOL.map((item) => item.id);
  assert.equal(new Set(mergedIds).size, mergedIds.length, 'Identyfikatory w połączonej puli muszą być unikalne');
  const extraInMerged = SURFER_E8_POOL.filter((item) => item.id.startsWith('px_'));
  assert.equal(extraInMerged.length, 150, 'Wszystkie 150 zadań z poolExtra musi być w SURFER_E8_POOL');

  const normalization = (value: string) => value.replace(/\s+/g, '').toLowerCase();
  for (const item of SURFER_EXTRA_POOL) {
    const options = [item.correctAnswer, ...item.distractors].map(normalization);
    assert.equal(new Set(options).size, 3, `${item.id}: 3 różne odpowiedzi`);
    assert.ok(options.includes(normalization(item.correctAnswer)), `${item.id}: poprawna odpowiedź w opcjach`);
    assert.ok(item.promptAria.trim().length > 0, `${item.id}: brak promptAria`);
    assert.ok(item.hint.trim().length > 0, `${item.id}: brak podpowiedzi`);
  }

  for (const chapterId of ['math_ch01', 'math_ch02', 'math_ch03', 'math_ch04', 'math_ch05', 'math_ch06', 'math_ch07']) {
    const count = SURFER_EXTRA_POOL.filter((item) => item.chapterId === chapterId).length;
    assert.ok(count >= 20, `${chapterId}: oczekiwano min. 20 nowych pytań, jest ${count}`);
  }
  for (const tier of [1, 2, 3]) {
    assert.ok(SURFER_EXTRA_POOL.filter((item) => item.tier === tier).length >= 40, `poziom ${tier}`);
  }

  // Generator korzysta z nowych pytań na pełnej puli.
  const courseIds = generateSurferCourse(2026).gates.map((gate) => gate.itemId);
  assert.ok(courseIds.some((id) => id.startsWith('px_')), 'Nowe pytania powinny trafiać do biegu');
});

test('generator bramek gwarantuje 3 różne odpowiedzi, 1 poprawną i czas odczytu >= minReadTimeMs', () => {
  const config = LUMI_MATH_SURFER_GAME.config;
  const minReadSec = config.minReadTimeMs / 1000;

  for (let seed = 1; seed <= 30; seed += 1) {
    const { gates, obstacles } = generateSurferCourse(seed, config);
    assert.equal(gates.length, config.totalGates);

    // Brak duplikatów w pierwszym cyklu puli; potem pytania wracają (bieg bez końca)
    const firstCycle = gates.slice(0, SURFER_E8_POOL.length).map((g) => g.itemId);
    assert.equal(new Set(firstCycle).size, firstCycle.length, 'Brak duplikatów pytań w pierwszym cyklu');
    for (let i = 0; i < gates.length; i += 1) {
      const gate = gates[i];
      if (i > 0) assert.notEqual(gate.itemId, gates[i - 1].itemId, 'Bez powtórki pod rząd');

      // 3 różne odpowiedzi
      const normalized = new Set(gate.options.map((o) => o.replace(/\s+/g, '').toLowerCase()));
      assert.equal(normalized.size, 3, `Bramka ${i} musi mieć 3 różne odpowiedzi`);
      assert.ok([0, 1, 2].includes(gate.correctLane));

      // Czas na odczyt >= minReadTimeMs
      const readDist = gate.z - gate.revealZ;
      const readTimeSec = readDist / gate.segmentSpeed;
      assert.ok(
        readTimeSec >= minReadSec,
        `Bramka ${i} (seed=${seed}) ma za mało czasu na odczyt: ${readTimeSec.toFixed(2)}s < ${minReadSec}s`
      );

      // Kolejne bramki są ściśle rosnące
      if (i > 0) {
        assert.ok(gate.z > gates[i - 1].z);
        assert.ok(gate.revealZ > gates[i - 1].z, 'Pytanie kolejnej bramki pojawia się dopiero po poprzedniej');
      }
    }

    assert.deepEqual([...new Set(obstacles.map((o) => o.kind))].sort(), ['books', 'high', 'low']);

    // Anty-kolizja przeszkód z bramkami: nigdy nie blokują 3 torów i zostawiają strefę wyboru
    for (const obs of obstacles) {
      assert.ok(obs.lanes.length >= 1 && obs.lanes.length <= 2, 'Przeszkoda blokuje 1 lub 2 tory');
      for (const gate of gates) {
        if (obs.z < gate.z) {
          const timeToGate = (gate.z - obs.z) / gate.segmentSpeed;
          assert.ok(
            timeToGate >= minReadSec * 0.85,
            `Przeszkoda ${obs.id} (seed=${seed}) jest za blisko bramki ${gate.index}: ${timeToGate.toFixed(2)}s`
          );
          break;
        }
      }
    }
  }
});

test('powtórzenie z tym samym ziarnem daje identyczny tor i identyczny wynik replayu', () => {
  const courseA = generateSurferCourse(777123);
  const courseB = generateSurferCourse(777123);
  assert.deepEqual(courseA, courseB);

  const actions: SurferRecordedAction[] = [
    { tick: 20, action: 'left' },
    { tick: 90, action: 'jump' },
    { tick: 180, action: 'right' },
    { tick: 260, action: 'right' },
  ];
  const replayA = replaySurferRun({ seed: 777123, poolVersion: SURFER_POOL_VERSION, actions });
  const replayB = replaySurferRun({ seed: 777123, poolVersion: SURFER_POOL_VERSION, actions });
  assert.deepEqual(replayA, replayB);
  assert.equal(replayA.finished, true);
});

test('idealna sekwencja wejścia trafia wszystkie bramki, buduje serię i nie dubluje zaliczeń', () => {
  const seed = 424242;
  // Krótszy limit bramek, żeby test był szybki; logika jest ta sama co w biegu bez końca.
  const config = { ...LUMI_MATH_SURFER_GAME.config, totalGates: 30 };
  const sim = createSurferSimulation(seed, config);
  const { actions, gateHitEvents, obstacleJumpEvents } = playBot(sim);

  assert.equal(sim.correctCount, sim.gates.length);
  assert.equal(sim.wrongCount, 0);
  assert.equal(sim.bestStreak, sim.gates.length);
  assert.equal(gateHitEvents, sim.gates.length, 'Każda bramka musi być zaliczona dokładnie raz');
  assert.equal(sim.obstaclesCleared, obstacleJumpEvents);
  assert.equal(sim.obstacleHits, 0);

  // Odtworzenie przez replaySurferRun musi dać identyczny wynik punktowy
  const replayed = replaySurferRun({
    seed,
    poolVersion: SURFER_POOL_VERSION,
    actions,
    config,
  });
  assert.equal(replayed.finished, true);
  assert.equal(replayed.score, sim.score);
  assert.equal(replayed.bestStreak, sim.bestStreak);
  assert.equal(replayed.scorePercent, 100);
  assert.equal(replayed.correctCount, sim.gates.length);
  assert.ok(
    replayed.score >= sim.gates.length * SURFER_BASE_GATE_POINTS + obstacleJumpEvents * SURFER_OBSTACLE_JUMP_BONUS
  );
});

test('błędna bramka lub kolizja z przeszkodą resetuje serię i zwraca wskazówkę', () => {
  const sim = createSurferSimulation(999);
  const firstGate = sim.gates[0];
  const wrongLane = ((firstGate.correctLane + 1) % 3) as 0 | 1 | 2;
  applySurferAction(sim, `lane${wrongLane}`);

  let sawMissHint = '';
  while (!firstGate.resolved && !sim.finished) {
    const events = stepSurferSimulation(sim);
    for (const ev of events) {
      if (ev.type === 'gate_miss') {
        sawMissHint = ev.hint;
      }
    }
  }
  assert.equal(sim.wrongCount, 1);
  assert.equal(sim.streak, 0);
  assert.ok(sawMissHint.length > 0, 'Błąd na bramce musi przekazać wskazówkę');

  // Aktywna bramka po rozwiązaniu pierwszej przechodzi na kolejną (gdy wejdzie w revealZ)
  assert.notEqual(getActiveSurferGate(sim)?.index, 0);
});

test('isValidSurferActionLog odrzuca niemonotoniczne ticki, nieznane akcje i przekroczony limit', () => {
  assert.equal(
    isValidSurferActionLog([
      { tick: 0, action: 'left' },
      { tick: 15, action: 'jump' },
      { tick: 15, action: 'lane2' },
    ]),
    true
  );
  assert.equal(
    isValidSurferActionLog([
      { tick: 20, action: 'left' },
      { tick: 10, action: 'right' },
    ]),
    false,
    'Ticki muszą być niemalejące'
  );
  assert.equal(
    isValidSurferActionLog([{ tick: 1, action: 'teleport' }]),
    false
  );
  assert.equal(
    isValidSurferActionLog([{ tick: 1, action: 'jump', extra: true }]),
    false
  );
  assert.equal(
    isValidSurferActionLog(
      Array.from({ length: SURFER_MAX_ACTIONS + 1 }, (_, i) => ({ tick: i, action: 'jump' }))
    ),
    false,
    'Przekroczenie limitu 240 akcji jest odrzucane'
  );
});

test('SURFER_CHAPTER_BONUS_POOL i getSurferPoolForChapter zapewniają >= 12 zadań (Tier 1–3) dla każdego z 7 działów', () => {
  const combinedErrors = validateSurferPool([...SURFER_E8_POOL, ...SURFER_CHAPTER_BONUS_POOL]);
  assert.deepEqual(combinedErrors, []);
  assert.equal(getSurferPoolForChapter(null), SURFER_E8_POOL);
  assert.equal(getSurferPoolForChapter(undefined), SURFER_E8_POOL);

  const chapters = [
    'math_ch01',
    'math_ch02',
    'math_ch03',
    'math_ch04',
    'math_ch05',
    'math_ch06',
    'math_ch07',
  ];
  for (const chapterId of chapters) {
    const pool = getSurferPoolForChapter(chapterId);
    assert.ok(pool.length >= 12, `${chapterId}: oczekiwano min. 12 pytań, jest ${pool.length}`);
    assert.ok(pool.every((item) => item.chapterId === chapterId), `${chapterId}: wykryto pytanie z innego działu`);
    assert.ok(pool.some((item) => item.tier === 1), `${chapterId}: brak Tier 1`);
    assert.ok(pool.some((item) => item.tier === 2), `${chapterId}: brak Tier 2`);
    assert.ok(pool.some((item) => item.tier === 3), `${chapterId}: brak Tier 3`);

    const sim = createSurferSimulation(12345, LUMI_MATH_SURFER_GAME.config, pool);
    assert.equal(sim.gates.length, LUMI_MATH_SURFER_GAME.config.totalGates);
    assert.ok(sim.gates.every((g) => g.chapterId === chapterId));
    assert.equal(getSurferPoolByVersion(`${SURFER_POOL_VERSION}:${chapterId}`)?.length, pool.length);
  }
});

test('mała pula działu: pytania wracają cyklicznie, bez powtórki pod rząd i deterministycznie', () => {
  const pool = getSurferPoolForChapter('math_ch02');
  const ids = generateSurferCourse(777, LUMI_MATH_SURFER_GAME.config, pool).gates.map((g) => g.itemId);
  assert.ok(ids.length > pool.length);
  // pierwszy cykl wykorzystuje całą pulę, zanim cokolwiek się powtórzy
  assert.equal(new Set(ids.slice(0, pool.length)).size, pool.length);
  for (let i = 1; i < ids.length; i += 1) assert.notEqual(ids[i], ids[i - 1], `powtórka na bramce ${i}`);
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  assert.ok(Math.max(...counts.values()) <= Math.ceil(ids.length / pool.length));
  assert.deepEqual(
    generateSurferCourse(777, LUMI_MATH_SURFER_GAME.config, pool).gates.map((g) => g.itemId),
    ids
  );
});

test('przed bramką czas zwalnia na czas licznika, a „skok” kończy go od razu', () => {
  const sim = createSurferSimulation(31337);
  while (sim.holdTicks === 0 && !sim.finished) stepSurferSimulation(sim);
  assert.equal(sim.gates[0].resolved, false);
  for (let i = 0; i < 30; i += 1) stepSurferSimulation(sim);
  assert.ok(sim.speed < 1, 'bieg powinien być zwolniony');
  assert.ok(sim.holdTicks > 0);

  applySurferAction(sim, 'jump');
  assert.equal(sim.holdTicks, 0);
  assert.equal(sim.jumpHeight, 0);
  for (let i = 0; i < 30; i += 1) stepSurferSimulation(sim);
  assert.ok(sim.speed > 5, 'po liczniku bieg wraca do tempa');
});

test('bieg bez końca: długi bieg klienta (150 bramek, potem utrata tarcz) odtwarza się na serwerze identycznie', () => {
  const seed = 20261213;
  const sim = createSurferSimulation(seed);
  const { actions } = playBot(sim, 150);
  assert.ok(sim.correctCount >= 150, `trafione bramki: ${sim.correctCount}`);
  assert.ok(sim.lives <= 0, 'po 150 bramkach bot przestaje sterować i traci tarcze');
  assert.ok(actions.length <= SURFER_MAX_ACTIONS, `akcje: ${actions.length}`);
  assert.equal(isValidSurferActionLog(actions), true);

  const replayed = replaySurferRun({ seed, poolVersion: SURFER_POOL_VERSION, actions });
  assert.equal(replayed.finished, true);
  assert.equal(replayed.ticksElapsed, sim.tick);
  assert.equal(replayed.score, sim.score);
  assert.equal(replayed.correctCount, sim.correctCount);
  assert.equal(replayed.wrongCount, sim.wrongCount);
  assert.equal(replayed.bestStreak, sim.bestStreak);
  assert.equal(replayed.gatesTotal, sim.correctCount + sim.wrongCount);
  assert.equal(replayed.scorePercent, Math.round((sim.correctCount / replayed.gatesTotal) * 100));
});

test('bieg bez końca: 200 bramek do twardego limitu, przed limitem czasu, replay identyczny', () => {
  const sim = createSurferSimulation(4242);
  const { actions } = playBot(sim);
  assert.equal(sim.correctCount, LUMI_MATH_SURFER_GAME.config.totalGates);
  assert.ok(sim.tick < SURFER_MAX_TICKS, `ticki: ${sim.tick}`);
  assert.ok(actions.length <= SURFER_MAX_ACTIONS, `akcje: ${actions.length}`);
  const replayed = replaySurferRun({ seed: 4242, poolVersion: SURFER_POOL_VERSION, actions });
  assert.equal(replayed.finished, true);
  assert.equal(replayed.correctCount, LUMI_MATH_SURFER_GAME.config.totalGates);
  assert.equal(replayed.score, sim.score);
  assert.equal(replayed.ticksElapsed, sim.tick);

  // Bez sterowania replay i tak kończy się (utrata tarcz), a ticki ponad limit są odrzucane.
  assert.equal(replaySurferRun({ seed: 4242, actions: [] }).finished, true);
  assert.equal(isValidSurferActionLog([{ tick: SURFER_MAX_TICKS + 1, action: 'jump' }]), false);
});

test('poziom trudności: tor klienta z konfiguracji gry odtwarza się na serwerze tylko z tym samym poziomem', () => {
  const seed = 4242;
  for (const difficulty of ['easy', 'hard'] as const) {
    // Klient: konfiguracja z GamesHubView → getGameConfigForChapter(..., difficulty)
    const game = getGameConfigForChapter(LUMI_MATH_SURFER_GAME, null, Math.random, difficulty);
    assert.equal(game.engineType, 'lumi_math_surfer');
    const sim = createSurferSimulation(seed, game.config as typeof LUMI_MATH_SURFER_GAME.config);
    const { actions } = playBot(sim, 25);

    const replayed = replaySurferRun({ seed, poolVersion: SURFER_POOL_VERSION, actions, difficulty });
    assert.equal(replayed.ticksElapsed, sim.tick);
    assert.equal(replayed.score, sim.score);
    assert.equal(replayed.correctCount, sim.correctCount);
    assert.ok(replayed.correctCount >= 25);

    // Replay na średnim to inny tor (prędkość, odstępy, pytania) — wynik się nie zgadza.
    const asMedium = replaySurferRun({ seed, poolVersion: SURFER_POOL_VERSION, actions });
    assert.notDeepEqual(
      [asMedium.ticksElapsed, asMedium.score, asMedium.correctCount],
      [replayed.ticksElapsed, replayed.score, replayed.correctCount]
    );
  }
});

test('poziom trudności przesuwa granice poziomów pytań Surfera', () => {
  assert.deepEqual([9, 10, 19, 20].map((i) => tierForGateIndex(i)), [1, 2, 2, 3]);
  assert.deepEqual([3, 4, 9, 10].map((i) => tierForGateIndex(i, 'hard')), [1, 2, 2, 3]);
  assert.deepEqual([15, 16, 31, 32].map((i) => tierForGateIndex(i, 'easy')), [1, 2, 2, 3]);
  const hard = generateSurferCourse(7, { ...LUMI_MATH_SURFER_GAME.config, difficulty: 'hard' });
  assert.equal(hard.gates[12].tier, 3);
});
