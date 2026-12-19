import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertFirestoreDocumentPath,
  FirestoreDocumentPathError,
  readFirestoreDocument,
} from './readFirestoreDocument';

test('Ścieżka dokumentu z parzystą liczbą segmentów przechodzi walidację', () => {
  assert.doesNotThrow(() => assertFirestoreDocumentPath(['meta', 'content_manifest']));
  assert.doesNotThrow(() => assertFirestoreDocumentPath(['users', 'uid1', 'private', 'entitlements']));
});

test('Regresja audytu: `content/packs/{packId}` (3 segmenty) to ścieżka kolekcji, nie dokumentu', () => {
  // Firebase JS SDK: `doc()` wymaga parzystej liczby segmentów. Wcześniej błąd SDK był
  // połykany, a fallback REST wysyłał zapytanie listujące kolekcję => 403 dla każdego ucznia.
  assert.throws(
    () => assertFirestoreDocumentPath(['content', 'packs', 'math_ch01']),
    (err: unknown) =>
      err instanceof FirestoreDocumentPathError &&
      err.code === 'invalid-argument' &&
      /content\/packs\/math_ch01/.test(err.message)
  );
});

test('Puste segmenty i ukośniki w segmencie są odrzucane', () => {
  assert.throws(() => assertFirestoreDocumentPath(['meta', '']), FirestoreDocumentPathError);
  assert.throws(() => assertFirestoreDocumentPath(['meta', 'a/b']), FirestoreDocumentPathError);
  assert.throws(() => assertFirestoreDocumentPath([]), FirestoreDocumentPathError);
});

test('readFirestoreDocument odrzuca nieprawidłową ścieżkę przed jakimkolwiek odczytem sieciowym', async () => {
  await assert.rejects(
    readFirestoreDocument('content', 'packs', 'math_ch01'),
    FirestoreDocumentPathError
  );
});
