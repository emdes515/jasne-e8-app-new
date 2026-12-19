'use client';

import React, { useId, useMemo, useRef, useState } from 'react';
import { BookOpen, Brain, Check, Eye, Info, RotateCcw, Search, X } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { contentRegistry } from '../../services/content/contentRegistry';
import {
  MATH_FORMULAS_CATALOG,
  filterFormulaCatalog,
  formatPolishFormulaCount,
  resolveFormulaCategoryForContext,
} from '../../data/mathFormulas';
import { BottomSheet } from '../ui/BottomSheet';
import { MathText } from '../ui/MathText';

type FormulaStudyMode = 'cheatsheet' | 'flashcards';
type FlashcardVerdict = 'known' | 'review';

const STUDY_MODES: ReadonlyArray<{ id: FormulaStudyMode; label: string }> = [
  { id: 'cheatsheet', label: 'Ściągawka' },
  { id: 'flashcards', label: 'Tryb fiszek' },
];

const FLASH_ACTION_BASE =
  'min-h-[44px] px-4 py-2 rounded-xl border-2 text-xs font-extrabold font-display inline-flex items-center justify-center gap-1.5 cursor-pointer select-none touch-manipulation transition-[background-color,border-color,color,box-shadow,translate] duration-100 ease-out active:translate-y-[2px] motion-reduce:transition-none motion-reduce:active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';

export function FormulasBottomSheet() {
  const { state, formulasOpen } = useAppState();

  // Strict guard: only Math has Formulas E8 (AC-G4); mounted content resets cleanly per open.
  if (state.activeSubject !== 'math' || !formulasOpen) {
    return null;
  }

  return <FormulasBottomSheetContent />;
}

function FormulasBottomSheetContent() {
  const {
    state,
    selectedLessonId,
    lessonViewStage,
    formulasOpen,
    setFormulasOpen,
    playSound,
  } = useAppState();

  // Detect active study context (current task topicTag -> active session -> active lesson)
  const detectedContext = useMemo(() => {
    const session = state.activeSession;
    const activeTaskId =
      lessonViewStage === 'tasks' && session
        ? session.taskIds[session.currentIndex]
        : undefined;
    const activeTask = activeTaskId ? contentRegistry.getTaskById(activeTaskId) : undefined;
    const activeLesson =
      lessonViewStage !== 'none' && selectedLessonId
        ? contentRegistry.getLessonById(selectedLessonId)
        : undefined;

    const combinedText = [
      activeTask?.topicTag,
      lessonViewStage !== 'none' ? session?.title : null,
      activeLesson?.title,
      activeLesson?.id,
    ]
      .filter(Boolean)
      .join(' ');

    const matchedCategoryId = resolveFormulaCategoryForContext(combinedText);
    const contextLabel =
      activeTask?.topicTag ||
      activeLesson?.title ||
      (lessonViewStage !== 'none' ? session?.title : null) ||
      null;

    return { matchedCategoryId, contextLabel };
  }, [state.activeSession, selectedLessonId, lessonViewStage]);

  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    () => detectedContext.matchedCategoryId ?? 'all'
  );
  const [isAutoContextFilter, setIsAutoContextFilter] = useState<boolean>(
    () => Boolean(detectedContext.matchedCategoryId)
  );
  const [query, setQuery] = useState('');
  // Active recall: session-only local state (no Firestore reads/writes).
  const [studyMode, setStudyMode] = useState<FormulaStudyMode>('cheatsheet');
  const [revealedKeys, setRevealedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [verdicts, setVerdicts] = useState<Readonly<Record<string, FlashcardVerdict>>>({});
  const searchId = useId();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;

  const visibleGroups = useMemo(
    () =>
      filterFormulaCatalog(MATH_FORMULAS_CATALOG, {
        categoryId: activeCategoryId,
        query: trimmedQuery,
      }),
    [activeCategoryId, trimmedQuery]
  );

  const allChaptersMatchCount = useMemo(() => {
    if (!hasQuery || activeCategoryId === 'all') return 0;
    return filterFormulaCatalog(MATH_FORMULAS_CATALOG, {
      categoryId: 'all',
      query: trimmedQuery,
    }).reduce((total, group) => total + group.items.length, 0);
  }, [activeCategoryId, hasQuery, trimmedQuery]);

  const totalVisibleCount = useMemo(
    () => visibleGroups.reduce((total, group) => total + group.items.length, 0),
    [visibleGroups]
  );

  const isFlashcards = studyMode === 'flashcards';

  const masteredVisibleCount = useMemo(
    () =>
      visibleGroups.reduce(
        (total, group) =>
          total +
          group.items.filter((item) => verdicts[`${group.id}-${item.title}`] === 'known').length,
        0
      ),
    [visibleGroups, verdicts]
  );
  const hasAnyVerdict = Object.keys(verdicts).length > 0;
  const masteredPercent =
    totalVisibleCount > 0 ? Math.round((masteredVisibleCount / totalVisibleCount) * 100) : 0;

  const filterPills = useMemo(
    () => [
      { id: 'all', label: 'Wszystkie' },
      ...MATH_FORMULAS_CATALOG.map((cat) => ({ id: cat.id, label: cat.label })),
    ],
    []
  );

  const handleQueryChange = (nextValue: string) => {
    setQuery(nextValue);
    if (nextValue.trim().length > 0 && isAutoContextFilter) {
      setIsAutoContextFilter(false);
      setActiveCategoryId('all');
    }
  };

  const handleClearSearch = () => {
    playSound('tap');
    setQuery('');
    searchInputRef.current?.focus({ preventScroll: true });
  };

  const handleSelectStudyMode = (mode: FormulaStudyMode) => {
    if (mode === studyMode) return;
    playSound('tap');
    setStudyMode(mode);
  };

  const handleRevealFormula = (key: string) => {
    playSound('tap');
    setRevealedKeys((prev) => new Set(prev).add(key));
  };

  const handleVerdict = (key: string, verdict: FlashcardVerdict) => {
    playSound(verdict === 'known' ? 'correct' : 'wrong');
    setVerdicts((prev) => ({ ...prev, [key]: verdict }));
  };

  const handleRetryFormula = (key: string) => {
    playSound('tap');
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    setVerdicts((prev) => {
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  };

  const handleRestartFlashcards = () => {
    playSound('tap');
    setRevealedKeys(new Set());
    setVerdicts({});
  };

  const handleSelectCategory = (categoryId: string) => {
    playSound('tabSwitch');
    setIsAutoContextFilter(false);
    setActiveCategoryId(categoryId);
  };

  return (
    <BottomSheet
      open={formulasOpen}
      onClose={() => setFormulasOpen(false)}
      title="Przydatne Wzory E8: Matematyka"
      subtitle={
        detectedContext.contextLabel
          ? `Kontekst: ${detectedContext.contextLabel}`
          : 'Karta szybkiego dostępu podczas nauki i powtórek.'
      }
      maxWidthClass="max-w-2xl"
    >
      <div className="min-w-0 space-y-3.5">
        {/* Context match banner when opened inside a specific lesson/task */}
        {detectedContext.matchedCategoryId &&
          activeCategoryId === detectedContext.matchedCategoryId &&
          !hasQuery && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 px-3.5 py-2 text-xs shadow-[0_2px_0_0_var(--border-3d-edge)]">
              <span className="inline-flex min-w-0 items-center gap-1.5 font-extrabold font-display text-[var(--accent-text)]">
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Dopasowano do bieżącego działu</span>
              </span>
              <button
                type="button"
                onClick={() => handleSelectCategory('all')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)] font-bold text-[var(--text-primary)] hover:border-[var(--accent-primary-edge)] active:translate-y-[1px] active:shadow-none motion-reduce:transition-none motion-reduce:active:translate-y-0 cursor-pointer select-none touch-manipulation shrink-0"
              >
                Pokaż wszystkie
              </button>
            </div>
          )}

        {/* Study mode switch: passive cheat sheet vs active recall flashcards */}
        <div
          role="group"
          aria-label="Tryb nauki wzorów"
          className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-canvas)] border-2 border-[var(--border-subtle)] p-1 shadow-[inset_0_2px_0_0_var(--border-3d-edge)]"
        >
          {STUDY_MODES.map((mode) => {
            const isActive = mode.id === studyMode;
            const ModeIcon = mode.id === 'flashcards' ? Brain : BookOpen;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleSelectStudyMode(mode.id)}
                className={`min-h-[44px] min-w-0 px-2 py-2 rounded-xl border-2 text-xs font-extrabold font-display inline-flex items-center justify-center gap-1.5 cursor-pointer select-none touch-manipulation transition-[background-color,border-color,color,box-shadow,translate] duration-100 ease-out active:translate-y-[2px] motion-reduce:transition-none motion-reduce:active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                  isActive
                    ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)] shadow-[0_3px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                    : 'bg-transparent text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                }`}
              >
                <ModeIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{mode.label}</span>
              </button>
            );
          })}
        </div>

        {isFlashcards && totalVisibleCount > 0 && (
          <div className="rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] px-3.5 py-2.5 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-extrabold font-display text-[var(--text-primary)] tabular-nums"
              >
                Opanowane: {masteredVisibleCount}/{totalVisibleCount}
              </p>
              {hasAnyVerdict && (
                <button
                  type="button"
                  onClick={handleRestartFlashcards}
                  className="min-h-[44px] px-2.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-bold text-[var(--accent-text)] hover:underline cursor-pointer select-none touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Zacznij od nowa
                </button>
              )}
            </div>
            <div
              className="h-2 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-[var(--success)] transition-[width] duration-200 ease-out motion-reduce:transition-none"
                style={{ width: `${masteredPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Instant mobile-native search input */}
        <div className="relative min-w-0">
          <label htmlFor={searchId} className="sr-only">
            Szukaj wzoru lub hasła matematycznego
          </label>
          <Search
            className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            id={searchId}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Szukaj wzoru lub hasła..."
            className="w-full min-w-0 min-h-[48px] pl-10 pr-12 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] shadow-[inset_0_2px_0_0_var(--border-3d-edge)] focus:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] text-base sm:text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] touch-manipulation transition-[border-color] duration-100 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {query.length > 0 && (
            <button
              type="button"
              aria-label="Wyczyść wyszukiwanie"
              onClick={handleClearSearch}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer select-none touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Chapter / Category Tactile 3D Filter Pills */}
        <div
          role="group"
          aria-label="Filtruj wzory według działu"
          className="no-scrollbar -mx-1 flex max-w-full gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-1"
        >
          {filterPills.map((cat) => {
            const isSelected = cat.id === activeCategoryId;
            const isMatched = cat.id === detectedContext.matchedCategoryId;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectCategory(cat.id)}
                className={`shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-xs font-extrabold font-display whitespace-nowrap cursor-pointer select-none touch-manipulation inline-flex items-center gap-1.5 transition-[background-color,border-color,color,box-shadow,translate] duration-100 ease-out active:translate-y-[2px] motion-reduce:transition-none motion-reduce:active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                  isSelected
                    ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)] shadow-[0_3px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] hover:text-[var(--text-primary)] hover:border-[var(--text-secondary)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]'
                }`}
              >
                {isMatched && (
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live results summary when searching or filtering */}
        {(hasQuery || activeCategoryId !== 'all') && totalVisibleCount > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-semibold text-[var(--text-secondary)]"
          >
            <span className="tabular-nums">
              Znaleziono: <strong className="text-[var(--text-primary)]">{formatPolishFormulaCount(totalVisibleCount)}</strong>
            </span>
            {activeCategoryId !== 'all' && (
              <button
                type="button"
                onClick={() => handleSelectCategory('all')}
                className="font-bold text-[var(--accent-text)] hover:underline cursor-pointer touch-manipulation select-none"
              >
                Wszystkie działy
              </button>
            )}
          </div>
        )}

        {/* Formula Cards or Empty State */}
        {visibleGroups.length === 0 ? (
          <div
            role="status"
            className="rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] p-5 sm:p-6 text-center space-y-3"
          >
            <div className="mx-auto size-11 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)]">
              <Search className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-extrabold font-display text-[var(--text-primary)] break-words">
                {activeCategoryId !== 'all'
                  ? `Brak wzorów dla „${trimmedQuery}” w wybranym dziale`
                  : `Brak wzorów pasujących do „${trimmedQuery}”`}
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Spróbuj wpisać np. Pitagoras, pole trapezu, procenty lub potęgi.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {activeCategoryId !== 'all' && allChaptersMatchCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleSelectCategory('all')}
                  className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] text-xs font-extrabold font-display shadow-[0_3px_0_0_var(--accent-primary-edge)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--accent-primary-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0 cursor-pointer select-none touch-manipulation"
                >
                  Szukaj we wszystkich ({allChaptersMatchCount})
                </button>
              )}
              <button
                type="button"
                onClick={handleClearSearch}
                className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-extrabold font-display shadow-[0_3px_0_0_var(--border-3d-edge)] hover:border-[var(--text-secondary)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0 cursor-pointer select-none touch-manipulation"
              >
                Wyczyść wyszukiwanie
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleGroups.map((group) => (
              <div key={group.id} className="space-y-2.5 min-w-0">
                {(activeCategoryId === 'all' || hasQuery) && (
                  <div className="flex items-center gap-2 px-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider font-display text-[var(--accent-text)]">
                      {group.label}
                    </span>
                    <span className="flex-1 h-px bg-[var(--border-subtle)]" />
                  </div>
                )}

                {group.items.map((item) => {
                  const cardKey = `${group.id}-${item.title}`;
                  const verdict = verdicts[cardKey];
                  const isHidden = isFlashcards && !revealedKeys.has(cardKey);
                  return (
                    <article
                      key={cardKey}
                      className="rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] overflow-hidden min-w-0"
                    >
                      <div className="px-3.5 sm:px-4 pt-3.5 pb-2.5 flex items-start gap-2 min-w-0">
                        <BookOpen
                          className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          {isFlashcards && (
                            <p className="text-[11px] font-extrabold uppercase tracking-wider font-display text-[var(--accent-text)] break-words">
                              {group.label}
                            </p>
                          )}
                          <h3 className="min-w-0 text-sm font-extrabold font-display text-[var(--text-primary)] leading-snug break-words">
                            {item.title}
                          </h3>
                        </div>
                        {verdict === 'known' && (
                          <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--success-edge)] bg-[var(--success)]/15 px-2 py-1 text-[11px] font-extrabold font-display text-[var(--success-text)]">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Opanowane
                          </span>
                        )}
                        {verdict === 'review' && (
                          <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--combo-fire)] bg-[var(--combo-fire)]/15 px-2 py-1 text-[11px] font-extrabold font-display text-[var(--combo-fire)]">
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            Do powtórki
                          </span>
                        )}
                      </div>

                      {isHidden ? (
                        <div className="px-3.5 sm:px-4 pb-3.5 space-y-3 min-w-0">
                          <div className="rounded-xl bg-[var(--bg-canvas)] border-2 border-dashed border-[var(--border-subtle)] px-3 py-5 text-center text-xs font-semibold text-[var(--text-secondary)] leading-relaxed">
                            Przypomnij sobie wzór z pamięci, a potem sprawdź.
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRevealFormula(cardKey)}
                            className={`${FLASH_ACTION_BASE} w-full border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_3px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]`}
                          >
                            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                            Odsłoń wzór
                          </button>
                        </div>
                      ) : (
                        <>
                          {/* High-contrast KaTeX showcase */}
                          <div className="mx-3 sm:mx-3.5 mb-3 px-3 py-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] border-l-4 border-l-[var(--accent-primary)] text-center overflow-x-auto max-w-full">
                            <MathText text={item.latex} block />
                          </div>

                          <div className="px-3.5 sm:px-4 pb-3.5 text-xs text-[var(--text-secondary)] space-y-1.5 min-w-0">
                            <p className="leading-relaxed break-words">
                              <strong className="text-[var(--accent-text)]">Kiedy użyć:</strong>{' '}
                              {item.whenToUse}
                            </p>
                            <div className="rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] px-3 py-2 flex items-start gap-2 min-w-0">
                              <Info
                                className="w-3.5 h-3.5 text-[var(--info)] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span className="min-w-0 leading-relaxed break-words">
                                <strong className="text-[var(--text-primary)]">Przykład:</strong>{' '}
                                <MathText text={item.example} />
                              </span>
                            </div>
                          </div>

                          {isFlashcards && (
                            <div className="px-3.5 sm:px-4 pb-3.5">
                              {verdict ? (
                                <button
                                  type="button"
                                  onClick={() => handleRetryFormula(cardKey)}
                                  className={`${FLASH_ACTION_BASE} w-full border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] hover:border-[var(--text-secondary)] active:shadow-[0_1px_0_0_var(--border-3d-edge)]`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  Ćwicz ponownie
                                </button>
                              ) : (
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleVerdict(cardKey, 'known')}
                                    className={`${FLASH_ACTION_BASE} border-[var(--success-edge)] bg-[var(--success)] text-[var(--on-success)] shadow-[0_3px_0_0_var(--success-edge)] active:shadow-[0_1px_0_0_var(--success-edge)]`}
                                  >
                                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    Umiem
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleVerdict(cardKey, 'review')}
                                    className={`${FLASH_ACTION_BASE} border-[color-mix(in_srgb,var(--combo-fire)_70%,black)] bg-[var(--combo-fire)] text-[var(--on-success)] shadow-[0_3px_0_0_color-mix(in_srgb,var(--combo-fire)_70%,black)] active:shadow-[0_1px_0_0_color-mix(in_srgb,var(--combo-fire)_70%,black)]`}
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    Powtórz
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
