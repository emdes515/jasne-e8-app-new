'use client';

import React, { useId, useMemo, useState } from 'react';
import { ChevronDown, Lock, Play, Search, X } from 'lucide-react';
import { CHAPTER_LOCK_MESSAGE } from '../../context/appStateHelpers';
import { POLISH_READINGS, type PolishReading } from '../../data/polishReadings';
import { triggerHaptic } from '../../lib/haptics';
import { TactileButton } from '../ui/TactileButton';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';

export interface ReadingChapter {
  chapterId: string;
  chapterNumber: number;
  title: string;
  locked: boolean;
}

export interface PolishReadingsDeckProps {
  chapters: readonly ReadingChapter[];
  onPracticeChapter: (chapterId: string) => void;
  onToggleSound?: () => void;
}

/** Wyszukiwanie bez wielkości liter i polskich znaków diakrytycznych (np. "zolc" znajdzie "żółć"). */
function normalizeQuery(value: string): string {
  return value
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function readingHaystack(reading: PolishReading): string {
  return normalizeQuery(
    [
      reading.title,
      reading.author,
      reading.epochOrGenre,
      ...reading.motifs,
      ...reading.keyCharacters,
    ].join(' ')
  );
}

const SEARCH_INDEX: ReadonlyArray<{ reading: PolishReading; haystack: string }> =
  POLISH_READINGS.map((reading) => ({ reading, haystack: readingHaystack(reading) }));

function NoteSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <h4 className="font-display text-sm font-extrabold text-[var(--accent-text)]">
        {title}
      </h4>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function TagList({ items }: { items: readonly string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li
          key={item}
          className="max-w-full break-words rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-sm font-bold text-[var(--text-primary)]"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

function ReadingNote({
  reading,
  chapter,
  lockId,
  onPractice,
}: {
  reading: PolishReading;
  chapter: ReadingChapter | undefined;
  lockId: string;
  onPractice: (chapterId: string) => void;
}) {
  return (
    <div className="space-y-4">
      {/* Na szerszym ekranie notatka leży pod całym rzędem, więc powtarza tytuł. */}
      <p
        aria-hidden="true"
        className="hidden font-display text-lg font-extrabold leading-snug text-[var(--text-primary)] sm:block"
      >
        {reading.title}
      </p>

      <NoteSection title="Streszczenie">
        <p className="max-w-[65ch] text-base leading-relaxed text-[var(--text-primary)]">
          {reading.summary}
        </p>
      </NoteSection>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <NoteSection title="Bohaterowie">
          <TagList items={reading.keyCharacters} />
        </NoteSection>
        <NoteSection title="Motywy">
          <TagList items={reading.motifs} />
        </NoteSection>
      </div>

      <div className="rounded-xl border-2 border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 p-3">
        <NoteSection title="Haczyk CKE">
          <p className="max-w-[65ch] text-sm leading-relaxed text-[var(--text-primary)]">
            {reading.ckeHook}
          </p>
        </NoteSection>
      </div>

      {chapter && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-sm text-[var(--text-secondary)]">
            <p className="break-words font-bold">
              Dział {chapter.chapterNumber}: {chapter.title}
            </p>
            {chapter.locked && (
              <p id={lockId} className="mt-0.5">
                {CHAPTER_LOCK_MESSAGE}
              </p>
            )}
          </div>
          <TactileButton
            variant="primary"
            size="md"
            disabled={chapter.locked}
            aria-describedby={chapter.locked ? lockId : undefined}
            onClick={() => onPractice(chapter.chapterId)}
            className="w-full shrink-0 sm:w-auto"
          >
            {chapter.locked ? (
              <Lock size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            Ćwicz ten dział
          </TactileButton>
        </div>
      )}
    </div>
  );
}

/** Baza Lektur E8: karty lektur z rozwijaną notatką i skrótem do działu na ścieżce. */
export function PolishReadingsDeck({
  chapters,
  onPracticeChapter,
  onToggleSound,
}: PolishReadingsDeckProps) {
  const baseId = useId();
  // Kilka notatek może być otwartych naraz: zamykanie poprzedniej przesuwałoby klikniętą kartę.
  const [openIds, setOpenIds] = useState<readonly string[]>([]);
  const [query, setQuery] = useState('');

  const normalizedQuery = normalizeQuery(query);
  const visibleReadings = useMemo(
    () =>
      normalizedQuery
        ? SEARCH_INDEX.filter(({ haystack }) => haystack.includes(normalizedQuery)).map(
            ({ reading }) => reading
          )
        : POLISH_READINGS,
    [normalizedQuery]
  );

  const clearQuery = () => {
    triggerHaptic('tap');
    setQuery('');
  };

  const toggleReading = (id: string) => {
    triggerHaptic('tap');
    onToggleSound?.();
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((openId) => openId !== id) : [...prev, id]
    );
  };

  const practiceChapter = (chapterId: string) => {
    triggerHaptic('tap');
    onPracticeChapter(chapterId);
  };

  return (
    <section aria-labelledby={`${baseId}-title`} className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2
          id={`${baseId}-title`}
          className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]"
        >
          Baza Lektur E8
        </h2>
        <span
          aria-live="polite"
          className="shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--text-secondary)]"
        >
          {normalizedQuery
            ? `${visibleReadings.length} z ${POLISH_READINGS.length} lektur E8`
            : `${POLISH_READINGS.length} lektur E8`}
        </span>
      </div>

      <div className="relative mb-3.5">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-secondary)]"
        />
        <input
          id={`${baseId}-search`}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && query) {
              event.preventDefault();
              setQuery('');
            }
          }}
          placeholder="Szukaj lektury lub motywu..."
          aria-label="Szukaj lektury lub motywu"
          className={`block min-h-[48px] w-full min-w-0 touch-manipulation rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 pl-11 pr-12 text-base font-medium text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-primary)] ${FOCUS_RING}`}
        />
        {query && (
          <button
            type="button"
            onClick={clearQuery}
            aria-label="Wyczyść wyszukiwanie"
            className={`absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer touch-manipulation items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${FOCUS_RING}`}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
      </div>

      {visibleReadings.length === 0 && (
        <div
          role="status"
          className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center"
        >
          <p className="break-words font-display text-base font-extrabold text-[var(--text-primary)]">
            Brak lektur dla tego hasła
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Spróbuj tytułu, autora albo motywu, na przykład „przyjaźń”.
          </p>
          <TactileButton variant="secondary" size="md" onClick={clearQuery} className="mt-3">
            Pokaż wszystkie lektury
          </TactileButton>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {visibleReadings.map((reading, index) => {
          const isOpen = openIds.includes(reading.id);
          const buttonId = `${baseId}-${reading.id}`;
          const panelId = `${buttonId}-note`;
          // Telefon: notatka tuż pod kartą. Dwie kolumny: pod całym rzędem, bez dziury w siatce.
          const order = {
            '--card-order': index * 2,
            '--note-order': index * 2 + 1,
            '--note-order-row': (index - (index % 2) + 1) * 2 + 1,
          } as React.CSSProperties;

          return (
            <React.Fragment key={reading.id}>
              <h3 style={order} className="order-[var(--card-order)] min-w-0">
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? panelId : undefined}
                  onClick={() => toggleReading(reading.id)}
                  className={`flex h-full min-h-[44px] w-full min-w-0 cursor-pointer touch-manipulation items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition-[background-color,border-color,box-shadow,translate] duration-100 active:translate-y-[2px] ${FOCUS_RING} ${
                    isOpen
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-[0_4px_0_0_var(--accent-primary-edge)] active:shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_4px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]/70 active:shadow-[0_2px_0_0_var(--border-3d-edge)]'
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-display text-base font-extrabold leading-snug text-[var(--text-primary)]">
                      {reading.title}
                    </span>
                    <span className="mt-0.5 block break-words text-sm font-medium text-[var(--text-secondary)]">
                      {reading.author}
                    </span>
                    <span className="mt-2 inline-block max-w-full break-words rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-xs font-bold text-[var(--text-secondary)]">
                      {reading.epochOrGenre}
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)] transition-transform duration-200 motion-reduce:transition-none ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </h3>

              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  style={order}
                  className="order-[var(--note-order)] col-span-full min-w-0 rounded-2xl border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)] p-4 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:order-[var(--note-order-row)] sm:p-5"
                >
                  <ReadingNote
                    reading={reading}
                    chapter={chapters.find((ch) => ch.chapterId === reading.chapterId)}
                    lockId={`${panelId}-lock`}
                    onPractice={practiceChapter}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </section>
  );
}
