'use client';

import { useLayoutEffect, useRef, useState, type TouchEvent } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, FileText, Play, Search, X, XCircle } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { ckeSheetLabel } from '../../lib/ckeLabel';
import { pageUrl } from '../../lib/ckePaper';
import { formatHeartCountdown } from '../../lib/lumiCopy';
import type { LessonDefinition } from '../../types/domain';
import { slideId, type CkeSlide, type LessonSlide, type RuleSlide, type TrapFindSlide, type TrapSlide } from '../../types/lessonSlides';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';
import { TaskVisualBox } from '../ui/TaskVisualBox';

interface LessonSlidesProps {
  lesson: LessonDefinition;
  slides: LessonSlide[];
  savedCard?: string;
  review: boolean;
  onCardChange: (id: string) => void;
  onClose: (completed?: boolean) => void;
  onStartTasks: () => void;
}

const SWIPE_PX = 60;

/** Pojedynczy wzór pokazujemy na środku, schemat słowny zwykłym tekstem. */
function Formula({ text }: { text: string }) {
  const pure = text.match(/^\$([^$]+)\$$/);
  return (
    <div className="lesson-formula">
      {pure ? <MathText text={pure[1]} block /> : <MathText text={text} />}
    </div>
  );
}

/** Akapity treści arkusza; pojedyncze złamania wierszy zostają. */
function Prose({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`space-y-3 ${className}`}>
      {text.split(/\n\s*\n/).map((block, i) => (
        <p key={i} className="whitespace-pre-line">
          <MathText text={block} />
        </p>
      ))}
    </div>
  );
}

function Rule({ slide }: { slide: RuleSlide }) {
  return (
    <>
      <p className="text-base leading-relaxed sm:text-lg"><MathText text={slide.principle} /></p>
      {slide.formula && <Formula text={slide.formula} />}
      <div className="rounded-md bg-[var(--bg-elevated)] p-4">
        <p className="text-sm font-bold text-[var(--text-secondary)]">Przykład</p>
        <p className="mt-1 text-base leading-relaxed whitespace-pre-line"><MathText text={slide.example.text} /></p>
        {slide.example.note && (
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]"><MathText text={slide.example.note} /></p>
        )}
      </div>
    </>
  );
}

function Cke({ slide }: { slide: CkeSlide }) {
  const [open, setOpen] = useState(false);
  const [original, setOriginal] = useState(slide.originalOpen ?? false);
  const { subjectId, year, number, page } = slide.source;
  return (
    <>
      <p className="flex items-center gap-2 text-sm font-bold text-[var(--subject-text)]">
        <FileText size={18} className="shrink-0" aria-hidden="true" />
        Egzamin ósmoklasisty · {ckeSheetLabel(subjectId, year)} · zadanie {number}
      </p>
      <p className="text-sm text-[var(--text-secondary)]"><MathText text={slide.connection} /></p>
      <Prose text={slide.prompt} className="text-base leading-relaxed" />
      <TaskVisualBox visual={slide.visual} />
      {slide.options && (
        <ul className="space-y-2">
          {slide.options.map((option) => (
            <li key={option} className="rounded-md bg-[var(--bg-elevated)] px-4 py-3"><MathText text={option} /></li>
          ))}
        </ul>
      )}
      {page && (
        <TactileButton variant="secondary" fullWidth aria-expanded={original} onClick={() => setOriginal(!original)}>
          {original ? 'Ukryj stronę arkusza' : 'Zobacz oryginalną stronę arkusza'}
        </TactileButton>
      )}
      {page && original && (
        <div className="overflow-x-auto rounded-md">
          <img src={pageUrl(`${subjectId}-${year}`, page)} alt={`${ckeSheetLabel(subjectId, year)}, strona z zadaniem ${number}`} width={1240} height={1754} className="block h-auto w-[170%] max-w-none rounded-md bg-white sm:w-full" />
        </div>
      )}
      {open ? (
        <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
          <ol className="list-decimal space-y-2 pl-5 leading-relaxed">
            {slide.solution.map((step) => <li key={step}><MathText text={step} /></li>)}
          </ol>
          <p className="font-bold text-[var(--success-text)]">Odpowiedź: <MathText text={slide.answer} /></p>
        </div>
      ) : (
        <TactileButton variant="secondary" fullWidth onClick={() => setOpen(true)}>Pokaż rozwiązanie</TactileButton>
      )}
    </>
  );
}

function Trap({ slide }: { slide: TrapSlide }) {
  const wrong = slide.type === 'trap_wrong';
  return (
    <div className={`space-y-3 rounded-md p-4 ${wrong ? 'bg-[var(--danger)]/10' : 'bg-[var(--success)]/10'}`}>
      <p className={`flex items-center gap-2 font-extrabold ${wrong ? 'text-[var(--danger-text)]' : 'text-[var(--success-text)]'}`}>
        {wrong ? <XCircle size={20} aria-hidden="true" /> : <CheckCircle2 size={20} aria-hidden="true" />}
        {wrong ? 'Źle' : 'Dobrze'}
      </p>
      <div className="space-y-1 overflow-x-auto rounded-md bg-[var(--bg-surface)] px-4 py-3 text-base">
        {slide.work.map((line) => <p key={line}><MathText text={line} /></p>)}
      </div>
      <p className="leading-relaxed"><MathText text={slide.note} /></p>
    </div>
  );
}

function TrapFind({ slide }: { slide: TrapFindSlide }) {
  const { playSound } = useAppState();
  const [picked, setPicked] = useState<number | null>(null);
  const solved = picked === slide.wrongLine;
  return (
    <>
      <p className="text-base leading-relaxed"><MathText text={slide.prompt} /></p>
      <div className="space-y-2" role="group" aria-label="Linijki rozwiązania">
        {slide.lines.map((line, i) => {
          const isPicked = picked === i;
          const tone = !isPicked
            ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
            : solved
              ? 'border-[var(--success)] bg-[var(--success)]/15'
              : 'border-[var(--danger)] bg-[var(--danger)]/15';
          return (
            <button
              key={i}
              type="button"
              disabled={solved}
              aria-pressed={isPicked}
              onClick={() => { playSound('tap'); setPicked(i); }}
              className={`flex min-h-12 w-full items-center gap-3 overflow-x-auto rounded-md border px-4 py-2.5 text-left ${tone} ${solved ? '' : 'cursor-pointer'}`}
            >
              <span className="font-display font-extrabold tabular-nums text-[var(--text-secondary)]">{i + 1}</span>
              <span className="min-w-0"><MathText text={line} /></span>
            </button>
          );
        })}
      </div>
      <div role="status" className="empty:hidden">
        {picked !== null && !solved && <p className="font-bold text-[var(--danger-text)]">Ta linijka jest w porządku albo błąd pojawił się wcześniej. Szukaj dalej.</p>}
        {solved && (
          <div className="space-y-2 rounded-md bg-[var(--success)]/10 p-4">
            <p className="font-extrabold text-[var(--success-text)]">Tak, to tutaj.</p>
            <p className="leading-relaxed"><MathText text={slide.explanation} /></p>
            <p className="leading-relaxed">Poprawnie: <MathText text={slide.fix} /></p>
          </div>
        )}
      </div>
    </>
  );
}

function slideTitle(slide: LessonSlide): string {
  if (slide.type === 'cke') return 'Zadanie z prawdziwego arkusza';
  if (slide.type === 'trap_find') return 'Znajdź błąd';
  if (slide.type === 'rule') return slide.title;
  return `Pułapka: ${slide.title}`;
}

/** Lekcja: jedna myśl na slajd, pasek postępu, Wstecz i Dalej, przesunięcie palcem. */
export function LessonSlides({ lesson, slides, savedCard, review, onCardChange, onClose, onStartTasks }: LessonSlidesProps) {
  const { state, secondsToNextHeart, setFormulasOpen, setRescueModalOpen, playSound } = useAppState();
  const [index, setIndex] = useState(() => Math.max(0, slides.findIndex((_, i) => slideId(i) === savedCard)));
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const slide = slides[index];
  const isLast = index === slides.length - 1;
  const noHearts = state.hearts <= 0;

  const go = (next: number) => {
    if (next < 0 || next >= slides.length) return;
    focusHeading.current = true;
    playSound('tabSwitch');
    setIndex(next);
    onCardChange(slideId(next));
  };

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (focusHeading.current) heading.current?.focus({ preventScroll: true });
    focusHeading.current = false;
  }, [index]);

  const onTouchStart = (event: TouchEvent) => {
    // Szeroki wzór przewija się w poziomie sam, więc nie zmienia slajdu.
    for (let node = event.target as HTMLElement | null; node && node !== event.currentTarget; node = node.parentElement) {
      if (node.scrollWidth > node.clientWidth && /auto|scroll/.test(getComputedStyle(node).overflowX)) return;
    }
    touch.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > 2 * Math.abs(dy)) go(index + (dx < 0 ? 1 : -1));
  };

  return (
    <div className="space-y-4 pb-5">
      <header className="study-panel space-y-3 p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="Wróć z lekcji"
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
          >
            <X size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-extrabold break-words sm:text-lg">{lesson.title}</h1>
            <p className="text-xs font-bold tabular-nums text-[var(--text-secondary)]">Lekcja {lesson.nodeNumber} · slajd {index + 1} z {slides.length}</p>
          </div>
          {state.activeSubject === 'math' && (
            <TactileButton variant="secondary" size="sm" className="shrink-0" aria-label="Wzory E8" onClick={() => { playSound('tap'); setFormulasOpen(true); }}>
              <BookOpen size={16} />
              <span className="hidden min-[400px]:inline">Wzory</span>
            </TactileButton>
          )}
        </div>
        <div className="flex gap-1" role="progressbar" aria-label="Postęp lekcji" aria-valuemin={1} aria-valuemax={slides.length} aria-valuenow={index + 1}>
          {slides.map((_, i) => (
            <span key={i} className={`h-1.5 min-w-0 flex-1 rounded-full ${i <= index ? 'bg-[var(--subject-text)]' : 'bg-[var(--bg-inset)]'}`} />
          ))}
        </div>
      </header>

      <section key={index} className="study-panel space-y-4 p-4 sm:p-6" data-slide={slide.type} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2 text-xl font-extrabold text-balance outline-none sm:text-2xl">
          {slide.type === 'trap_find' && <Search size={22} className="shrink-0 subject-icon" aria-hidden="true" />}
          <MathText text={slideTitle(slide)} />
        </h2>
        {slide.type === 'rule' && <Rule slide={slide} />}
        {slide.type === 'cke' && <Cke slide={slide} />}
        {(slide.type === 'trap_wrong' || slide.type === 'trap_right') && <Trap slide={slide} />}
        {slide.type === 'trap_find' && <TrapFind slide={slide} />}
      </section>

      {isLast && noHearts && !review && (
        <div className="study-panel space-y-3 p-4 text-sm">
          <p className="font-bold">
            Masz 0 serc. Odzyskaj serce, żeby rozwiązywać zadania.
            {secondsToNextHeart !== null && <span className="text-[var(--danger-text)]"> Kolejne za {formatHeartCountdown(secondsToNextHeart)}.</span>}
          </p>
          <TactileButton variant="secondary" size="sm" onClick={() => setRescueModalOpen(true)}>Odzyskaj serce</TactileButton>
        </div>
      )}

      <nav aria-label="Slajdy lekcji" className="sticky bottom-0 z-10 -mx-1 flex gap-3 bg-[var(--bg-canvas)] px-1 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {index > 0 && (
          <TactileButton variant="secondary" size="lg" onClick={() => go(index - 1)}>
            <ArrowLeft size={18} />
            <span>Wstecz</span>
          </TactileButton>
        )}
        {!isLast ? (
          <TactileButton size="lg" fullWidth onClick={() => go(index + 1)}>
            <span>Dalej</span>
            <ArrowRight size={18} />
          </TactileButton>
        ) : review ? (
          <TactileButton size="lg" fullWidth onClick={() => onClose(true)}>Zakończ powtórkę</TactileButton>
        ) : (
          <TactileButton size="lg" fullWidth disabled={noHearts} onClick={onStartTasks}>
            <Play size={18} />
            <span>{state.completedLessonIds.includes(lesson.id) ? 'Rozwiąż zadania ponownie' : 'Przejdź do zadań'}</span>
          </TactileButton>
        )}
      </nav>
    </div>
  );
}
