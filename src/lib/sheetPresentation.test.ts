import assert from 'node:assert/strict';
import test from 'node:test';
import type { RemoteCkeSheet } from '../types/contentPacks';
import {
  formatPolishSheetCount,
  formatPolishTaskCount,
  formatSheetPresentation,
  normalizeSheetSession,
  sortCkeSheets,
  stripTechnicalSheetCodes,
} from './sheetPresentation';

function makeSheet(overrides: Partial<RemoteCkeSheet> = {}): RemoteCkeSheet {
  return {
    id: 'cke_e8_math_2025_maj_omap-100-2505',
    sheetCode: 'OMAP-100-2505',
    subjectId: 'math',
    year: 2025,
    session: 'maj',
    title: 'TEOMAP 100 z 265 · Matematyka 2025',
    durationMinutes: 100,
    maxPoints: 25,
    taskIds: Array.from({ length: 21 }, (_, idx) => `task_${idx + 1}`),
    taskCount: 21,
    status: 'published',
    updatedAt: '2026-11-25T16:00:00Z',
    ...overrides,
  };
}

test('formatSheetPresentation ukrywa techniczne kody TEOMAP/OMAP i tworzy czyste tytuły dla 3 przedmiotów', () => {
  const mathPres = formatSheetPresentation(makeSheet());
  assert.equal(mathPres.title, 'Arkusz CKE · Matematyka E8');
  assert.equal(mathPres.sessionSubtitle, 'Maj 2025 · Termin główny');
  assert.equal(mathPres.yearBadge, 'CKE 2025');
  assert.equal(mathPres.metaSummary, '21 zadań · 100 min · 25 pkt');
  assert.equal(mathPres.title.includes('TEOMAP'), false);
  assert.equal(mathPres.title.includes('OMAP'), false);
  assert.equal(mathPres.sessionSubtitle.includes('OMAP'), false);

  const polishPres = formatSheetPresentation(
    makeSheet({
      id: 'cke_e8_polish_2024_czerwiec',
      sheetCode: 'OPOP-100-2406',
      subjectId: 'polish',
      year: 2024,
      session: 'czerwiec',
      durationMinutes: 120,
      maxPoints: 45,
      taskCount: 19,
    })
  );
  assert.equal(polishPres.title, 'Arkusz CKE · Język polski E8');
  assert.equal(polishPres.sessionSubtitle, 'Czerwiec 2024 · Termin dodatkowy');
  assert.equal(polishPres.normalizedSession, 'additional');

  const englishPres = formatSheetPresentation(
    makeSheet({
      id: 'cke_e8_english_2025_probny',
      sheetCode: 'OJAP-100-2503',
      subjectId: 'english',
      year: 2025,
      session: 'probny',
      durationMinutes: 90,
      maxPoints: 55,
      taskCount: 14,
    })
  );
  assert.equal(englishPres.title, 'Arkusz CKE · Język angielski E8');
  assert.equal(englishPres.sessionSubtitle, 'Arkusz próbny 2025');
  assert.equal(englishPres.normalizedSession, 'mock');
});

test('formatSheetPresentation rozpoznaje sesję z oczyszczonego tytułu bez kodów technicznych', () => {
  const pres = formatSheetPresentation(
    makeSheet({
      id: 'sheet_custom_2024',
      session: '',
      title: 'OMAP-100-2406 · Termin dodatkowy',
      year: 2024,
    })
  );
  assert.equal(pres.normalizedSession, 'additional');
  assert.equal(pres.sessionSubtitle, 'Czerwiec 2024 · Termin dodatkowy');
});

test('normalizeSheetSession obsługuje polskie i angielskie warianty z CMS', () => {
  assert.equal(normalizeSheetSession('maj'), 'main');
  assert.equal(normalizeSheetSession('main'), 'main');
  assert.equal(normalizeSheetSession('Termin główny'), 'main');
  assert.equal(normalizeSheetSession('czerwiec'), 'additional');
  assert.equal(normalizeSheetSession('additional'), 'additional');
  assert.equal(normalizeSheetSession('Termin dodatkowy'), 'additional');
  assert.equal(normalizeSheetSession('probny'), 'mock');
  assert.equal(normalizeSheetSession('próbny'), 'mock');
  assert.equal(normalizeSheetSession('mock'), 'mock');
  assert.equal(normalizeSheetSession('diagnostyczny'), 'mock');
  assert.equal(normalizeSheetSession('', 'cke_e8_math_2024_dodatkowy'), 'additional');
});

test('stripTechnicalSheetCodes usuwa kody OMAP, TEOMAP, OPOP oraz wewnętrzne ID', () => {
  assert.equal(stripTechnicalSheetCodes('TEOMAP 100 z 265'), '');
  assert.equal(stripTechnicalSheetCodes('Arkusz OMAP-100-2505 Matematyka'), 'Arkusz Matematyka');
  assert.equal(stripTechnicalSheetCodes('OPOP-100-2405 — Polski'), 'Polski');
  assert.equal(stripTechnicalSheetCodes('cke_e8_math_2025_main'), '');
});

test('sortCkeSheets sortuje deterministycznie: year DESC, sesja main -> additional -> mock', () => {
  const unsorted = [
    makeSheet({ id: 's-2024-mock', year: 2024, session: 'probny' }),
    makeSheet({ id: 's-2025-add', year: 2025, session: 'czerwiec' }),
    makeSheet({ id: 's-2025-mock', year: 2025, session: 'mock' }),
    makeSheet({ id: 's-2025-main', year: 2025, session: 'maj' }),
    makeSheet({ id: 's-2024-main', year: 2024, session: 'main' }),
  ];

  const sorted = sortCkeSheets(unsorted);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['s-2025-main', 's-2025-add', 's-2025-mock', 's-2024-main', 's-2024-mock']
  );
});

test('formatPolishTaskCount i formatPolishSheetCount poprawnie odmieniają liczebniki', () => {
  assert.equal(formatPolishTaskCount(1), '1 zadanie');
  assert.equal(formatPolishTaskCount(2), '2 zadania');
  assert.equal(formatPolishTaskCount(4), '4 zadania');
  assert.equal(formatPolishTaskCount(5), '5 zadań');
  assert.equal(formatPolishTaskCount(12), '12 zadań');
  assert.equal(formatPolishTaskCount(22), '22 zadania');

  assert.equal(formatPolishSheetCount(0), '0 arkuszy');
  assert.equal(formatPolishSheetCount(1), '1 arkusz');
  assert.equal(formatPolishSheetCount(2), '2 arkusze');
  assert.equal(formatPolishSheetCount(4), '4 arkusze');
  assert.equal(formatPolishSheetCount(5), '5 arkuszy');
  assert.equal(formatPolishSheetCount(12), '12 arkuszy');
  assert.equal(formatPolishSheetCount(14), '14 arkuszy');
  assert.equal(formatPolishSheetCount(22), '22 arkusze');
  assert.equal(formatPolishSheetCount(25), '25 arkuszy');

  const pres = formatSheetPresentation(makeSheet({ taskCount: 21 }), 18);
  assert.equal(pres.taskCount, 18);
  assert.equal(pres.tasksCountLabel, '18 zadań');
});
