// src/components/lesson/subjectStudio.test.ts
// Testy logiki Wave 41A: dane przewodników Bento (CHAPTER_BENTO_GUIDES),
// kontrakty renderowania komponentów studio (SubjectStudioCards) oraz czyste
// filtry kart teorii z BentoTheoryTabs. Renderowanie sprawdza react-dom/server,
// więc testy nie potrzebują przeglądarki.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { BentoTheoryCard, LessonDefinition } from '../../types/domain';
import { CHAPTER_BENTO_GUIDES } from '../../data/bentoChapterGuides';
import {
  CheckableCapsules,
  ContrastDuel,
  RevealDeck,
  STUDIO_META,
  StudioKicker,
  StudioSectionHeading,
} from './SubjectStudioCards';
import {
  cardHasBody,
  getRenderableCards,
  getTabLabel,
} from './BentoTheoryTabs';

// ---------------------------------------------------------------------------
// Pomocniki fixtures
// ---------------------------------------------------------------------------

const isNonEmpty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const countOccurrences = (haystack: string, needle: string): number =>
  haystack.split(needle).length - 1;

const render = (component: React.ReactElement): string =>
  renderToStaticMarkup(component);

const formulaItem = (n: number) => ({
  name: `Zwrot ${n}`,
  latex: `Wzór lub zwrot numer ${n}`,
  whenToUse: 'Gdy testujesz kontrakt renderowania.',
});

const stepFixture = (n: number) => ({
  stepNumber: n,
  title: `Krok ${n}`,
  content: `Treść kroku ${n}.`,
  equations: [`1 + ${n} = ${1 + n}`],
});

const trapFixture: NonNullable<BentoTheoryCard['trap']> = {
  wrongTitle: 'ŹLE (typowy błąd)',
  wrongMath: 'zapis z błędem',
  wrongNote: 'Dlaczego to jest błąd.',
  rightTitle: 'DOBRZE (wzorzec CKE)',
  rightMath: 'zapis poprawny',
  rightNote: 'Dlaczego to daje punkty.',
};

const emptyCard = (id: BentoTheoryCard['id']): BentoTheoryCard => ({
  id,
  title: 'Karta',
  subtitle: 'Bez treści',
});

const cardWithBullets = (): BentoTheoryCard => ({
  id: 'essence',
  title: 'Esencja',
  subtitle: 'Kapsuły do zaznaczania',
  bullets: ['Motyw pierwszy', 'Motyw drugi'],
});

const lessonFixture = (overrides: Partial<LessonDefinition>): LessonDefinition => ({
  id: 'lesson:1.1',
  nodeNumber: '1.1',
  subjectId: 'math',
  chapterNumber: 1,
  chapterTitle: 'Dział 1',
  title: 'Lekcja',
  subtitle: 'Opis lekcji',
  rewardCoins: 5,
  theory: [],
  tasks: [],
  ...overrides,
});

// ---------------------------------------------------------------------------
// Dane przewodników: CHAPTER_BENTO_GUIDES
// ---------------------------------------------------------------------------

test('przewodniki obejmują dokładnie 7 działów matematyki, 7 polskiego i 6 angielskiego', () => {
  const expected = [
    ...Array.from({ length: 7 }, (_, i) => `math_ch${String(i + 1).padStart(2, '0')}`),
    ...Array.from({ length: 7 }, (_, i) => `pol_ch${String(i + 1).padStart(2, '0')}`),
    ...Array.from({ length: 6 }, (_, i) => `eng_ch${String(i + 1).padStart(2, '0')}`),
  ];
  assert.deepEqual(Object.keys(CHAPTER_BENTO_GUIDES).sort(), [...expected].sort());
});

test('każdy dział ma cztery karty w stałej kolejności essence/formulas/example/trap', () => {
  for (const [chapterId, cards] of Object.entries(CHAPTER_BENTO_GUIDES)) {
    assert.equal(cards.length, 4, `${chapterId}: oczekiwano 4 kart teorii`);
    assert.deepEqual(
      cards.map((card) => card.id),
      ['essence', 'formulas', 'example', 'trap'],
      `${chapterId}: kolejność kart nie zgadza się ze szkieletem Bento`
    );
  }
});

test('karty studyjne PL i EN mają niepuste struktury essence, formulas, example i trap', () => {
  const studioChapters = Object.entries(CHAPTER_BENTO_GUIDES).filter(([chapterId]) =>
    chapterId.startsWith('pol_') || chapterId.startsWith('eng_')
  );
  assert.equal(studioChapters.length, 13, 'studia PL i EN mają 13 działów');

  for (const [chapterId, cards] of studioChapters) {
    for (const card of cards) {
      assert.ok(isNonEmpty(card.title), `${chapterId}/${card.id}: pusty tytuł`);
      assert.ok(isNonEmpty(card.subtitle), `${chapterId}/${card.id}: pusty podtytuł`);

      if (card.id === 'essence') {
        assert.ok(card.bullets && card.bullets.length > 0, `${chapterId}: brak kapsuł essencji`);
        for (const bullet of card.bullets ?? []) {
          assert.ok(isNonEmpty(bullet), `${chapterId}/essence: pusta kapsuła`);
        }
      }

      if (card.id === 'formulas') {
        assert.ok(card.formulas && card.formulas.length > 0, `${chapterId}: brak klucza CKE`);
        for (const item of card.formulas ?? []) {
          assert.ok(isNonEmpty(item.name), `${chapterId}/formulas: pusta nazwa`);
          assert.ok(isNonEmpty(item.latex), `${chapterId}/formulas: pusty wzór lub zwrot`);
          assert.ok(isNonEmpty(item.whenToUse), `${chapterId}/formulas: puste zastosowanie`);
        }
      }

      if (card.id === 'example') {
        assert.ok(card.steps && card.steps.length > 0, `${chapterId}: brak kroków przykładu`);
        (card.steps ?? []).forEach((step, index) => {
          assert.equal(step.stepNumber, index + 1, `${chapterId}/example: krok ${index} ma złą numerację`);
          assert.ok(isNonEmpty(step.title), `${chapterId}/example: pusty tytuł kroku`);
          assert.ok(isNonEmpty(step.content), `${chapterId}/example: pusta treść kroku`);
        });
      }

      if (card.id === 'trap') {
        const trap = card.trap;
        assert.ok(trap, `${chapterId}/trap: brak struktury pułapki`);
        for (const field of [
          trap?.wrongTitle,
          trap?.wrongMath,
          trap?.wrongNote,
          trap?.rightTitle,
          trap?.rightMath,
          trap?.rightNote,
        ]) {
          assert.ok(isNonEmpty(field), `${chapterId}/trap: puste pole pułapki`);
        }
      }
    }
  }
});

test('działy matematyki też mają kompletne przewodniki Bento', () => {
  const mathChapters = Object.entries(CHAPTER_BENTO_GUIDES).filter(([chapterId]) =>
    chapterId.startsWith('math_')
  );
  assert.equal(mathChapters.length, 7);

  for (const [chapterId, cards] of mathChapters) {
    const essence = cards.find((card) => card.id === 'essence');
    const formulas = cards.find((card) => card.id === 'formulas');
    const example = cards.find((card) => card.id === 'example');
    const trap = cards.find((card) => card.id === 'trap');
    assert.ok(essence?.bullets?.length, `${chapterId}: brak esencji`);
    assert.ok(formulas?.formulas?.length, `${chapterId}: brak wzorów`);
    assert.ok(example?.steps?.length, `${chapterId}: brak kroków przykładu`);
    assert.ok(trap?.trap, `${chapterId}: brak pułapki E8`);
  }
});

// ---------------------------------------------------------------------------
// Kontrakty renderowania: SubjectStudioCards (SSR)
// ---------------------------------------------------------------------------

test('STUDIO_META nazywa oba studia i ma nagłówek przykładu', () => {
  assert.equal(STUDIO_META.polish.kicker, 'Studio Lektury i Klucza CKE');
  assert.equal(STUDIO_META.english.kicker, 'Studio Dialogu i Zwrotów');
  assert.ok(isNonEmpty(STUDIO_META.polish.exampleHeading));
  assert.ok(isNonEmpty(STUDIO_META.english.exampleHeading));
});

test('StudioKicker pokazuje nazwę studia, a StudioSectionHeading renderuje nagłówek h3', () => {
  const polish = render(createElement(StudioKicker, { subject: 'polish' }));
  assert.ok(polish.includes('Studio Lektury i Klucza CKE'));

  const english = render(createElement(StudioKicker, { subject: 'english' }));
  assert.ok(english.includes('Studio Dialogu i Zwrotów'));

  const heading = render(
    createElement(StudioSectionHeading, null, 'Budowa argumentu krok po kroku')
  );
  assert.ok(heading.includes('<h3'));
  assert.ok(heading.includes('Budowa argumentu krok po kroku'));
});

test('CheckableCapsules obsługuje 0–4 kapsuł bez błędów i liczy postęp', () => {
  for (const count of [0, 1, 2, 3, 4]) {
    const items = Array.from({ length: count }, (_, i) => `Kapsuła ${i + 1}`);
    const html = render(
      createElement(CheckableCapsules, { subject: 'polish', items })
    );

    assert.equal(
      countOccurrences(html, 'role="checkbox"'),
      count,
      `Oczekiwano ${count} kapsuł do zaznaczenia`
    );
    assert.ok(html.includes(`Zrozumiane zasady: 0 z ${count}`));
    assert.equal(
      html.includes('Wszystko zaznaczone'),
      false,
      'Komunikat ukończenia nie może być widoczny przed zaznaczeniem'
    );
  }

  const empty = render(createElement(CheckableCapsules, { subject: 'polish', items: [] }));
  assert.equal(empty.includes('<ul'), true);
  assert.equal(empty.includes('Zrozumiane zasady: 0 z 0'), true);
});

test('CheckableCapsules wyrównuje na przemian wypowiedzi angielskiego dialogu', () => {
  const html = render(
    createElement(CheckableCapsules, {
      subject: 'english',
      items: ['Could you help me?', 'Of course!', 'How much is it?', "I'll take it."],
    })
  );
  assert.equal(countOccurrences(html, 'justify-end'), 2);
  assert.ok(html.includes('Stuknij wypowiedź, którą już rozumiesz.'));
  assert.ok(html.includes('Zrozumiane wypowiedzi: 0 z 4'));
});

test('RevealDeck obsługuje 0–4 kart odsłaniania w obu językach', () => {
  for (const count of [0, 1, 2, 3, 4]) {
    const items = Array.from({ length: count }, (_, i) => formulaItem(i + 1));

    const polish = render(createElement(RevealDeck, { subject: 'polish', items }));
    assert.equal(
      countOccurrences(polish, 'aria-expanded="false"'),
      count,
      `Polski: oczekiwano ${count} zwiniętych kart`
    );
    assert.ok(polish.includes(`Odsłonięte klucze: 0 z ${count}`));

    const english = render(createElement(RevealDeck, { subject: 'english', items }));
    assert.equal(
      countOccurrences(english, 'Pokaż użycie po polsku'),
      count,
      `Angielski: oczekiwano ${count} przycisków odsłaniania`
    );
    assert.ok(english.includes(`Odsłonięte zwroty: 0 z ${count}`));
  }
});

test('RevealDeck pokazuje treść zwrotu po angielsku i nazwę klucza po polsku', () => {
  const items = [formulaItem(1)];

  const polish = render(createElement(RevealDeck, { subject: 'polish', items }));
  assert.ok(polish.includes('Zwrot 1'));
  assert.ok(polish.includes('Stuknij kartę, żeby odsłonić klucz CKE.'));

  const english = render(createElement(RevealDeck, { subject: 'english', items }));
  assert.ok(english.includes('Zwrot 1'));
  assert.ok(english.includes('Przeczytaj zwrot, potem stuknij i sprawdź użycie.'));
});

test('ContrastDuel pokazuje pojedynek błędu z wzorcem dla obu studiów', () => {
  const trap = trapFixture;

  const polish = render(createElement(ContrastDuel, { subject: 'polish', trap }));
  assert.ok(polish.includes('0 pkt (częsty błąd)'));
  assert.ok(polish.includes('Max pkt (klucz CKE)'));
  assert.ok(polish.includes('ŹLE (typowy błąd)'));
  assert.ok(polish.includes('DOBRZE (wzorzec CKE)'));
  assert.ok(polish.includes('zapis z błędem'));
  assert.ok(polish.includes('zapis poprawny'));

  const english = render(createElement(ContrastDuel, { subject: 'english', trap }));
  assert.ok(english.includes('Pułapka PL→EN (False Friend)'));
  assert.ok(english.includes('Naturalny angielski'));
});

// ---------------------------------------------------------------------------
// Czyste filtry kart teorii: BentoTheoryTabs
// ---------------------------------------------------------------------------

test('cardHasBody rozpoznaje treść w kapsułach, wzorach, krokach i pułapce', () => {
  assert.equal(cardHasBody(emptyCard('essence')), false);
  assert.equal(cardHasBody({ ...emptyCard('essence'), bullets: [] }), false);
  assert.equal(cardHasBody({ ...emptyCard('formulas'), formulas: [] }), false);
  assert.equal(cardHasBody({ ...emptyCard('example'), steps: [] }), false);

  assert.equal(cardHasBody({ ...emptyCard('essence'), bullets: ['Motyw'] }), true);
  assert.equal(cardHasBody({ ...emptyCard('formulas'), formulas: [formulaItem(1)] }), true);
  assert.equal(cardHasBody({ ...emptyCard('example'), steps: [stepFixture(1)] }), true);
  assert.equal(cardHasBody({ ...emptyCard('trap'), trap: trapFixture }), true);
});

test('getRenderableCards zachowuje 0–4 karty i nigdy nie zostawia pustej listy zakładek', () => {
  assert.deepEqual(getRenderableCards([]), []);

  const cards = [cardWithBullets(), emptyCard('formulas'), emptyCard('trap'), emptyCard('example')];
  assert.deepEqual(
    getRenderableCards(cards).map((card) => card.id),
    ['essence']
  );

  // Karty bez treści są pomijane, ale gdy nie ma żadnej z treścią, wracają wszystkie,
  // żeby zakładki teorii nigdy nie zniknęły.
  assert.deepEqual(getRenderableCards([emptyCard('essence')]), [emptyCard('essence')]);
  assert.deepEqual(getRenderableCards([emptyCard('essence'), emptyCard('trap')]).length, 2);
});

test('getRenderableCards nie crashuje na częściowych teoriach 0–4 kart', () => {
  for (const count of [0, 1, 2, 3, 4]) {
    const theory = Array.from({ length: count }, (_, i) =>
      i % 2 === 0 ? cardWithBullets() : emptyCard('formulas')
    );
    const renderable = getRenderableCards(theory);
    assert.ok(renderable.length >= Math.ceil(count / 2));
    assert.ok(renderable.length <= count);
  }
});

test('getTabLabel wybiera etykiety matematyki, studiów i wariantu lekturowego', () => {
  const ids: Array<BentoTheoryCard['id']> = ['essence', 'formulas', 'example', 'trap'];

  const mathLabels = ids.map((cardId) =>
    getTabLabel(lessonFixture({ subjectId: 'math' }), cardId)
  );
  assert.deepEqual(mathLabels, ['Esencja', 'Wzory', 'Przykład', 'Pułapka E8']);

  const polishLabels = ids.map((cardId) =>
    getTabLabel(lessonFixture({ subjectId: 'polish', id: 'pol_gramatyka_1' }), cardId)
  );
  assert.deepEqual(polishLabels, ['Zasady', 'Ściąga', 'Wzorcowy przykład', 'Pułapka CKE']);

  const lekturaByIdLabels = ids.map((cardId) =>
    getTabLabel(lessonFixture({ subjectId: 'polish', id: 'pol_lektura_1' }), cardId)
  );
  assert.deepEqual(lekturaByIdLabels, ['Streszczenie', 'Bohaterowie i motywy', 'Argument na E8', 'Pułapka CKE']);

  const lekturaByTitleLabels = ids.map((cardId) =>
    getTabLabel(lessonFixture({ subjectId: 'polish', title: 'Paszport: Mały Książę' }), cardId)
  );
  assert.deepEqual(lekturaByTitleLabels, lekturaByIdLabels);

  const englishLabels = ids.map((cardId) =>
    getTabLabel(lessonFixture({ subjectId: 'english', id: 'eng_czasy_1' }), cardId)
  );
  assert.deepEqual(englishLabels, ['Zasady', 'Zwroty i struktury', 'Przykład', 'Pułapka CKE']);
});
