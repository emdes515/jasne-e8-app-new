import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chooseExamDateIso,
  computeExamCountdown,
  EXAM_DATE_FALLBACK_ISO,
  PREPARATION_WINDOW_START_ISO,
} from './liveOpsService';

test('wybiera datę: Remote Config → Firestore → stała domyślna', () => {
  assert.equal(
    chooseExamDateIso('2027-05-11', '2027-06-10T09:00:00+02:00'),
    '2027-05-11T09:00:00+02:00',
  );
  assert.equal(
    chooseExamDateIso(null, '2027-05-12T09:00:00+02:00'),
    '2027-05-12T09:00:00+02:00',
  );
  assert.equal(
    chooseExamDateIso('2026-05-11', '2028-05-11'),
    EXAM_DATE_FALLBACK_ISO,
  );
  assert.equal(chooseExamDateIso(undefined, undefined), EXAM_DATE_FALLBACK_ISO);
  assert.equal(EXAM_DATE_FALLBACK_ISO, '2027-05-11T09:00:00+02:00');
});

test('zegar pokazuje pełne dni i pozostałe godziny', () => {
  const countdown = computeExamCountdown(
    '2027-05-11T09:00:00+02:00',
    Date.parse('2027-05-01T09:00:00+02:00'),
  );

  assert.equal(countdown.days, 10);
  assert.equal(countdown.hours, 0);
  assert.equal(countdown.phase, 'upcoming');
  assert.equal(countdown.isLastHour, false);
});

test('w ostatniej godzinie odsłania minuty', () => {
  const countdown = computeExamCountdown(
    '2027-05-11T09:00:00+02:00',
    Date.parse('2027-05-10T23:00:00+02:00'),
  );
  assert.equal(countdown.days, 0);
  assert.equal(countdown.hours, 10);
  assert.equal(countdown.minutes, 0);
  assert.equal(countdown.isLastHour, false);

  const lastHour = computeExamCountdown(
    '2027-05-11T09:00:00+02:00',
    Date.parse('2027-05-11T08:30:00+02:00'),
  );
  assert.equal(lastHour.minutes, 30);
  assert.equal(lastHour.isLastHour, true);
});

test('rozpoznaje start i upływ dnia egzaminu w strefie warszawskiej', () => {
  const target = '2027-05-11T09:00:00+02:00';
  assert.equal(computeExamCountdown(target, Date.parse(target)).phase, 'started');
  assert.equal(
    computeExamCountdown(target, Date.parse('2027-05-11T22:00:00+02:00')).phase,
    'started',
  );
  assert.equal(
    computeExamCountdown(target, Date.parse('2027-05-12T00:00:01+02:00')).phase,
    'past',
  );
  assert.equal(
    computeExamCountdown(target, Date.parse('2027-05-10T23:59:59+02:00')).phase,
    'upcoming',
  );
});

test('pasek przygotowań działa w oknie roku szkolnego i nie wychodzi z zakresu', () => {
  const target = '2027-05-11T09:00:00+02:00';
  assert.equal(
    computeExamCountdown(target, Date.parse(PREPARATION_WINDOW_START_ISO)).preparationPercent,
    0,
  );
  assert.equal(
    computeExamCountdown(target, Date.parse('2026-08-01T00:00:00+02:00')).preparationPercent,
    0,
  );
  assert.equal(
    computeExamCountdown(target, Date.parse(target)).preparationPercent,
    100,
  );
  assert.equal(
    computeExamCountdown(target, Date.parse('2027-06-01T00:00:00+02:00'))
      .preparationPercent,
    100,
  );

  const middle = computeExamCountdown(
    target,
    Date.parse('2027-01-01T00:00:00+01:00'),
  ).preparationPercent;
  assert.ok(middle > 0 && middle < 100);
});

test('bez poprawnej daty zegar korzysta z terminu CKE 2027', () => {
  const now = Date.parse('2027-05-01T09:00:00+02:00');
  const missing = computeExamCountdown(undefined, now);
  const invalid = computeExamCountdown('2026-05-11', now);

  assert.equal(missing.targetIso, EXAM_DATE_FALLBACK_ISO);
  assert.equal(invalid.targetIso, EXAM_DATE_FALLBACK_ISO);
  assert.equal(missing.days, 10);
});
