import assert from 'node:assert/strict';
import test from 'node:test';
import { E8_2027_START_ISO, E8_SCHEDULE } from '../../data/e8Requirements';
import { computeExamCountdown } from '../../services/content/liveOpsService';
import { getSubjectExamDateIso } from './examSubjectDate';

test('terminy przedmiotów zgadzają się z harmonogramem CKE 2027', () => {
  assert.equal(getSubjectExamDateIso('polish'), E8_2027_START_ISO);
  assert.equal(getSubjectExamDateIso('math'), '2027-05-11T09:00:00+02:00');
  assert.equal(getSubjectExamDateIso('english'), '2027-05-12T09:00:00+02:00');

  const formatDay = (iso: string) =>
    new Intl.DateTimeFormat('pl-PL', {
      timeZone: 'Europe/Warsaw',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  const examDays = E8_SCHEDULE.filter((entry) => entry.kind === 'exam').map((entry) => entry.date);
  assert.deepEqual(
    (['polish', 'math', 'english'] as const).map((id) => formatDay(getSubjectExamDateIso(id))),
    examDays,
  );
});

test('zdalna zmiana terminu matematyki przesuwa pozostałe przedmioty', () => {
  assert.equal(getSubjectExamDateIso('polish', '2027-06-01'), '2027-05-31T09:00:00+02:00');
  assert.equal(
    getSubjectExamDateIso('english', '2027-05-31T07:00:00Z'),
    '2027-06-01T07:00:00Z',
  );
  assert.equal(getSubjectExamDateIso('polish', 'niepoprawna'), E8_2027_START_ISO);
});

test('licznik dni różni się o dzień między kolejnymi egzaminami', () => {
  const now = Date.parse('2026-12-18T12:00:00+01:00');
  const days = (['polish', 'math', 'english'] as const).map(
    (id) => computeExamCountdown(getSubjectExamDateIso(id), now).days,
  );
  assert.deepEqual(days, [142, 143, 144]);
});
