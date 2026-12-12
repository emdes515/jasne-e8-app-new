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
import {
  SURFER_BASE_GATE_POINTS,
  SURFER_MAX_ACTIONS,
  SURFER_OBSTACLE_JUMP_BONUS,
  applySurferAction,
  createSurferSimulation,
  generateSurferCourse,
  getActiveSurferGate,
  isValidSurferActionLog,
  replaySurferRun,
  stepSurferSimulation,
  type SurferRecordedAction,
} from './engine';
import { LUMI_MATH_SURFER_GAME } from '../../data/games/surferGame';
import {
  SURFER_ENGLISH_CHAPTER,
  SURFER_ENGLISH_POOL,
  SURFER_POLISH_CHAPTER,
  SURFER_POLISH_POOL,
} from './languagePools';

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

test('generator bramek gwarantuje 3 różne odpowiedzi, 1 poprawną i czas odczytu >= minReadTimeMs', () => {
  const config = LUMI_MATH_SURFER_GAME.config;
  const minReadSec = config.minReadTimeMs / 1000;

  for (let seed = 1; seed <= 30; seed += 1) {
    const { gates, obstacles } = generateSurferCourse(seed, config);
    assert.equal(gates.length, config.totalGates);

    const seenItems = new Set<string>();
    for (let i = 0; i < gates.length; i += 1) {
      const gate = gates[i];
      assert.equal(seenItems.has(gate.itemId), false, 'Brak duplikatów pytań w tej samej rundzie');
      seenItems.add(gate.itemId);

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
  const sim = createSurferSimulation(seed);
  const actions: SurferRecordedAction[] = [];

  let gateHitEvents = 0;
  let obstacleJumpEvents = 0;

  while (!sim.finished) {
    // Wybierz poprawny tor dla najbliższej nierozwiązanej bramki, gdy jesteśmy po przeszkodzie
    const nextGate = sim.gates.find((g) => !g.resolved);
    const nextObs = sim.obstacles.find((o) => !o.resolved);

    if (nextObs && nextObs.z - sim.playerZ < Math.max(3.2, sim.speed * 0.24)) {
      if (nextObs.lanes.includes(sim.lane)) {
        const free = ([0, 1, 2] as const).find((lane) => !nextObs.lanes.includes(lane))!;
        const action =
          nextObs.kind === 'books' ? (`lane${free}` as const)
          : nextObs.kind === 'low' ? (sim.jumpHeight === 0 ? 'jump' : null)
          : sim.duckTicks === 0 ? 'duck' : null;
        if (action) {
          actions.push({ tick: sim.tick, action });
          applySurferAction(sim, action);
        }
      }
    } else if (nextGate) {
      const targetAction = (`lane${nextGate.correctLane}`) as 'lane0' | 'lane1' | 'lane2';
      if (sim.lane !== nextGate.correctLane) {
        actions.push({ tick: sim.tick, action: targetAction });
        applySurferAction(sim, targetAction);
      }
    }

    const events = stepSurferSimulation(sim);
    for (const ev of events) {
      if (ev.type === 'gate_hit') gateHitEvents += 1;
      if (ev.type === 'obstacle_jump') obstacleJumpEvents += 1;
    }
  }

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
