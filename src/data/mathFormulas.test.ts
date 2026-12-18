import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MATH_FORMULAS_CATALOG,
  filterFormulaCatalog,
  formatPolishFormulaCount,
  normalizeFormulaSearchText,
  resolveFormulaCategoryForContext,
} from './mathFormulas';

test('normalizeFormulaSearchText normalizuje polskie znaki i wielkość liter', () => {
  assert.equal(normalizeFormulaSearchText('  Trójkąt Równoboczny  '), 'trojkat rownoboczny');
  assert.equal(normalizeFormulaSearchText('POTĘGI i UŁAMKI'), 'potegi i ulamki');
  assert.equal(normalizeFormulaSearchText('Objętość   ostrosłupa'), 'objetosc ostroslupa');
});

test('filterFormulaCatalog znajduje wzory E8 po haśle, również bez polskich znaków', () => {
  const pitagoras = filterFormulaCatalog(MATH_FORMULAS_CATALOG, { query: 'Pitagoras' });
  assert.equal(pitagoras.length, 1);
  assert.equal(pitagoras[0].items.length, 1);
  assert.equal(pitagoras[0].items[0].title, 'Twierdzenie Pitagorasa');

  const trapez = filterFormulaCatalog(MATH_FORMULAS_CATALOG, { query: 'pole trapezu' });
  assert.equal(trapez.length, 1);
  assert.equal(trapez[0].items.length, 1);
  assert.equal(trapez[0].items[0].title, 'Pola figur płaskich');

  const procenty = filterFormulaCatalog(MATH_FORMULAS_CATALOG, { query: 'procenty' });
  assert.equal(procenty.length, 1);
  assert.equal(procenty[0].id, 'percentages');
  assert.equal(procenty[0].items.length, 2);

  const potegi = filterFormulaCatalog(MATH_FORMULAS_CATALOG, { query: 'potegi' });
  assert.equal(potegi.length, 1);
  assert.equal(potegi[0].id, 'powers_roots');
  assert.equal(potegi[0].items.length, 2);

  const ostroslup = filterFormulaCatalog(MATH_FORMULAS_CATALOG, { query: 'ostroslup' });
  assert.equal(ostroslup.length, 1);
  assert.equal(ostroslup[0].items[0].title, 'Ostrosłup');
});

test('filterFormulaCatalog obsługuje filtr działu oraz łączenie filtra z wyszukiwaniem', () => {
  const all = filterFormulaCatalog(MATH_FORMULAS_CATALOG, { categoryId: 'all' });
  assert.equal(all.length, MATH_FORMULAS_CATALOG.length);

  const onlyGeometry = filterFormulaCatalog(MATH_FORMULAS_CATALOG, {
    categoryId: 'geometry_2d',
  });
  assert.equal(onlyGeometry.length, 1);
  assert.equal(onlyGeometry[0].id, 'geometry_2d');
  assert.equal(onlyGeometry[0].items.length, 3);

  const trapezInPowers = filterFormulaCatalog(MATH_FORMULAS_CATALOG, {
    categoryId: 'powers_roots',
    query: 'trapez',
  });
  assert.deepEqual(trapezInPowers, []);

  const empty = filterFormulaCatalog(MATH_FORMULAS_CATALOG, {
    query: 'całka oznaczona',
  });
  assert.deepEqual(empty, []);
});

test('formatPolishFormulaCount poprawnie odmienia liczbę wzorów', () => {
  assert.equal(formatPolishFormulaCount(0), '0 wzorów');
  assert.equal(formatPolishFormulaCount(1), '1 wzór');
  assert.equal(formatPolishFormulaCount(2), '2 wzory');
  assert.equal(formatPolishFormulaCount(4), '4 wzory');
  assert.equal(formatPolishFormulaCount(5), '5 wzorów');
  assert.equal(formatPolishFormulaCount(12), '12 wzorów');
  assert.equal(formatPolishFormulaCount(22), '22 wzory');
});

test('resolveFormulaCategoryForContext dopasowuje dział do kontekstu lekcji', () => {
  assert.equal(resolveFormulaCategoryForContext('Twierdzenie Pitagorasa w trójkącie'), 'geometry_2d');
  assert.equal(resolveFormulaCategoryForContext('math_1_1 Potęgi'), 'powers_roots');
  assert.equal(resolveFormulaCategoryForContext(null), null);
});

test('MATH_FORMULAS_CATALOG nie zawiera pauz myślnikowych ani dekoracyjnych kropek', () => {
  for (const cat of MATH_FORMULAS_CATALOG) {
    assert.equal(/[—–·•]/.test(cat.label), false);
    for (const item of cat.items) {
      assert.equal(/[—–·•]/.test(item.title), false);
      assert.equal(/[—–·•]/.test(item.whenToUse), false);
      assert.equal(/[—–·•]/.test(item.example), false);
    }
  }
});
