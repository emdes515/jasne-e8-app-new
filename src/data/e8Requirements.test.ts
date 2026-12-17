import test from 'node:test';
import assert from 'node:assert/strict';

import { computeRecruitmentPoints, E8_SUBJECTS } from './e8Requirements';

test('maksimum punktów rekrutacyjnych to 200 (100 z egzaminu + 100 ze świadectwa)', () => {
  const result = computeRecruitmentPoints({
    polishPercent: 100,
    mathPercent: 100,
    foreignPercent: 100,
    grades: [6, 6, 6, 6],
    honours: true,
    volunteering: true,
    contestPoints: 18,
  });
  assert.deepEqual(result, { exam: 100, certificate: 100, total: 200 });
});

test('wagi egzaminu 0,35/0,35/0,3 i przycinanie wartości spoza zakresu', () => {
  const result = computeRecruitmentPoints({
    polishPercent: 80,
    mathPercent: 60,
    foreignPercent: 150,
    grades: [5, 4, 3, 2],
    honours: false,
    volunteering: false,
    contestPoints: 99,
  });
  assert.equal(result.exam, 28 + 21 + 30);
  assert.equal(result.certificate, 17 + 14 + 8 + 2 + 18);
});

test('czasy pracy zgodne z komunikatem CKE na 2027', () => {
  assert.deepEqual(
    E8_SUBJECTS.map((s) => [s.minutes, s.extendedMinutes]),
    [
      [150, 195],
      [125, 165],
      [110, 145],
    ]
  );
});
