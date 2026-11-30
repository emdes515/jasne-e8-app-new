'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import 'katex/dist/katex.min.css';
import { ArrowRight, Check, CornerDownRight, PencilLine } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { LumiMascot } from '../mascot/LumiMascot';
import { MathText } from '../ui/MathText';

type Phase = 'rule' | 'writing' | 'scanning' | 'reply';

const ATTEMPTS = [
  { label: 'Podziel wykładniki', draft: '2^10 : 2^4 = 2^(10:4)' },
  { label: 'Odejmij wykładniki', draft: '2^10 : 2^4 = 2^(10-4) = 2^6' },
] as const;

const DEMO_DRAFT = ATTEMPTS[0].draft;
const SCAN_DURATION = 760;
const FOCUS_STYLE =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]';

function getReply(draft: string) {
  const work = draft
    .replace(/\s+/g, '')
    .replace(/[−–]/g, '-')
    .replace(/[/÷]/g, ':')
    .replace(/^2\^\{?10\}?:2\^\{?4\}?=/, '');

  if (/^(?:2\^(?:\(10:4\)|\{10:4\})|10:4)(?:=.*)?$/.test(work)) {
    return {
      kind: 'correction',
      title: 'Wróć do\u00A0wykładnika',
      detail:
        'W\u00A0kroku $10:4$ dzielisz wykładniki. Zostaw podstawę $2$ i\u00A0oblicz $10-4$. Różnicę wpisz w\u00A0wykładniku.',
      next: 'W aplikacji wrócisz do\u00A0tej pułapki w\u00A0Banku błędów.',
    } as const;
  }

  if (/^(?:2\^(?:\(10-4\)|\{10-4\})(?:=2\^(?:6|\{6\})(?:=64)?)?|10-4(?:=6)?)$/.test(work)) {
    return {
      kind: 'success',
      title: 'Dobry tok rozwiązania',
      detail: 'Zapis $10-4$ to właściwy krok. Podstawa zostaje $2$, a\u00A0różnica wykładników to $6$. Stąd wynik $2^6$.',
    } as const;
  }

  if (/^(?:2\^(?:6|\{6\})(?:=64)?|64)$/.test(work)) {
    return {
      kind: 'hint',
      title: 'Dopisz obliczenie wykładnika',
      detail: 'Wynik się zgadza. Dopisz odejmowanie wykładników, żeby było widać, skąd wzięła się $6$.',
    } as const;
  }

  return {
    kind: 'hint',
    title: 'Pokaż krok z\u00A0wykładnikiem',
    detail:
      'W\u00A0tym przykładzie wpisz między wykładnikami znak działania. Użyj zapisu $2^{10-4}$ jako wzoru albo wybierz gotową próbę.',
  } as const;
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

function isDocumentVisible() {
  return document.visibilityState === 'visible';
}

export function WaitlistSessionPreview() {
  const uid = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useHydrationSafeReducedMotion();
  const isInView = useInView(containerRef, { amount: 0.5 });
  const isPageVisible = useSyncExternalStore(subscribeVisibility, isDocumentVisible, () => true);

  const [phase, setPhase] = useState<Phase>('rule');
  const [draft, setDraft] = useState('');
  const [manual, setManual] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const canAutoplay = !manual && !prefersReduced && !isHovered && !isFocused && isInView && isPageVisible;
  const isScanning = phase === 'scanning';
  const reply = phase === 'reply' ? getReply(draft) : null;
  const mood = isScanning ? 'thinking' : reply?.kind === 'success' ? 'celebrate' : 'supportive';

  useEffect(() => {
    if (manual && isScanning) {
      const timer = window.setTimeout(() => setPhase('reply'), prefersReduced ? 0 : SCAN_DURATION);
      return () => window.clearTimeout(timer);
    }
    if (!canAutoplay || phase === 'reply') return;

    const next = {
      rule: () => setPhase('writing'),
      writing: () => {
        if (draft.length < DEMO_DRAFT.length) {
          setDraft(DEMO_DRAFT.slice(0, draft.length + 1));
        } else {
          setPhase('scanning');
        }
      },
      scanning: () => setPhase('reply'),
    }[phase];
    const delay = {
      rule: 1050,
      writing: draft.length === DEMO_DRAFT.length ? 390 : draft.length % 7 === 0 ? 110 : 55,
      scanning: SCAN_DURATION,
    }[phase];

    const timer = window.setTimeout(next, delay);
    return () => window.clearTimeout(timer);
  }, [canAutoplay, draft, isScanning, manual, phase, prefersReduced]);

  function stopAutoplay() {
    if (manual || phase === 'reply') return;
    setManual(true);
    setPhase('writing');
  }

  function updateDraft(value: string) {
    setManual(true);
    setDraft(value);
    setPhase('writing');
  }

  const scanCanMove = isScanning && !prefersReduced && (manual || canAutoplay);
  const canSubmit = draft.trim().length > 0 && !(isScanning && manual);
  const step = phase === 'rule' ? 1 : phase === 'writing' ? 2 : 3;

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFocused(false);
      }}
      onPointerDownCapture={stopAutoplay}
      className="flex min-h-[var(--session-preview-height)] min-w-0 flex-col rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3.5 py-3 sm:px-5">
        <h3 className="font-display text-base font-extrabold tracking-tight text-[var(--text-primary)]">
          Spróbuj zadania z&nbsp;Lumi
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">Demo · Matematyka E8</p>
      </header>

      <div aria-hidden="true" className="h-0.5 shrink-0 overflow-hidden bg-[var(--border-subtle)]">
        <motion.div
          className="h-full origin-left bg-[var(--accent-primary)]"
          initial={false}
          animate={{ scaleX: step / 3 }}
          transition={{ duration: prefersReduced ? 0 : 0.23 }}
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-5 sm:py-4">
        <section
          aria-labelledby={uid + '-rule'}
          className="grid items-center gap-x-4 gap-y-1 rounded-xl bg-[var(--accent-primary)]/10 px-3 py-2.5 min-[380px]:grid-cols-[minmax(0,1fr)_auto]"
        >
          <div>
            <h4 id={uid + '-rule'} className="font-display text-sm font-extrabold text-[var(--accent-text)]">
              1. Zasada i&nbsp;pułapka CKE
            </h4>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Dzielisz potęgi o&nbsp;tej samej podstawie? Odejmij wykładniki i&nbsp;zachowaj podstawę.
            </p>
          </div>
          <MathText text="$2^m : 2^n = 2^{m-n}$" className="text-sm font-semibold text-[var(--text-primary)]" />
        </section>

        <form
          aria-labelledby={uid + '-work'}
          onSubmit={(event) => {
            event.preventDefault();
            if (!canSubmit) return;
            setManual(true);
            setPhase(prefersReduced ? 'reply' : 'scanning');
          }}
        >
          <h4 id={uid + '-work'} className="font-display text-sm font-extrabold text-[var(--text-primary)]">
            <label htmlFor={uid + '-draft'}>2. Twój zapis</label>
          </h4>
          <p id={uid + '-problem'} className="mt-0.5 text-sm text-[var(--text-secondary)]">
            <MathText text="Oblicz $2^{10} : 2^4$. Zapisz obliczenia." />
          </p>

          <div className="relative mt-2">
            <PencilLine
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-3 size-4 text-[var(--text-secondary)]"
            />
            <textarea
              id={uid + '-draft'}
              aria-describedby={uid + '-problem'}
              maxLength={180}
              value={draft}
              onChange={(event) => updateDraft(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              placeholder="Np. 2^10 : 2^4 = …"
              className={'block h-[4.25rem] min-h-[44px] w-full resize-none rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] bg-[repeating-linear-gradient(transparent_0_23px,var(--border-subtle)_23px_24px)] bg-[position:0_0.5rem] py-2 pr-9 pl-3 font-mono text-base leading-6 text-[var(--text-primary)] caret-[var(--accent-text)] placeholder:text-[var(--text-secondary)] ' + FOCUS_STYLE}
            />
            {isScanning && !prefersReduced && (
              <span
                aria-hidden="true"
                className="tutor-scan pointer-events-none"
                style={{
                  insetInline: '0.5rem',
                  top: '0.5rem',
                  animationDuration: SCAN_DURATION + 'ms',
                  animationPlayState: scanCanMove ? 'running' : 'paused',
                }}
              />
            )}
          </div>

          <div role="group" aria-label="Wstaw gotową próbę" className="mt-2 grid grid-cols-2 gap-2">
            {ATTEMPTS.map((attempt) => (
              <button
                key={attempt.label}
                type="button"
                onClick={() => updateDraft(attempt.draft)}
                className={'min-h-[44px] cursor-pointer rounded-lg border border-[var(--border-control)] bg-[var(--bg-elevated)] px-1.5 py-1.5 text-xs font-semibold leading-tight text-[var(--text-primary)] transition-colors hover:border-[var(--accent-text)] hover:text-[var(--accent-text)] ' + FOCUS_STYLE}
              >
                {attempt.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            aria-disabled={!canSubmit}
            className={'mt-2 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-3 py-1.5 font-display text-sm font-extrabold text-[var(--on-accent)] shadow-[0_2px_0_var(--accent-primary-edge)] transition-[filter,transform,box-shadow] hover:brightness-105 aria-disabled:cursor-default aria-disabled:border-[var(--border-subtle)] aria-disabled:bg-[var(--bg-elevated)] aria-disabled:text-[var(--text-secondary)] aria-disabled:shadow-none aria-disabled:hover:brightness-100 active:translate-y-px motion-reduce:transition-none ' + FOCUS_STYLE}
          >
            Sprawdź z&nbsp;AI Tutorem
            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </button>
        </form>

        <section
          aria-labelledby={uid + '-tutor'}
          className={'flex min-h-[9.5rem] flex-1 flex-col rounded-xl border px-3 py-2.5 sm:min-h-[8.75rem] ' + (
            reply?.kind === 'success'
              ? 'border-[var(--success)]/55 bg-[var(--success)]/10'
              : 'border-[var(--info)]/45 bg-[var(--info)]/8'
          )}
        >
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 rounded-lg bg-[var(--bg-surface)]">
              <LumiMascot mood={mood} size="xs" tutorScholarCap decorative />
            </div>
            <div className="min-w-0">
              <h4 id={uid + '-tutor'} className="font-display text-sm font-extrabold text-[var(--text-primary)]">
                3. Lumi AI Tutor
              </h4>
              <p
                className={'mt-0.5 flex items-center gap-1 text-xs font-bold ' + (
                  reply?.kind === 'success'
                    ? 'text-[var(--success-text)]'
                    : reply?.kind === 'correction'
                      ? 'text-[var(--danger-text)]'
                      : 'text-[var(--info-text)]'
                )}
              >
                {reply?.kind === 'success' && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                {reply?.title ?? (isScanning ? 'Czytam Twój zapis…' : 'Wskazówka do\u00A0Twojego kroku')}
              </p>
            </div>
          </div>

          <div aria-live="polite" aria-atomic="true" className="sr-only">
            {manual && (
              reply
                ? <><span>{reply.title}. </span><MathText text={reply.detail} /></>
                : isScanning ? 'Lumi czyta Twój zapis.' : null
            )}
          </div>

          <div className="mt-2 text-xs leading-relaxed text-[var(--text-primary)]">
            {reply ? (
              <motion.div
                key={reply.kind}
                initial={prefersReduced ? false : { y: 4 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <MathText text={reply.detail} />
                {reply.kind === 'correction' && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[var(--text-secondary)]">
                    <CornerDownRight aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-[var(--accent-text)]" />
                    {reply.next}
                  </p>
                )}
              </motion.div>
            ) : (
              <p className="text-[var(--text-secondary)]">
                {isScanning
                  ? 'Sprawdzam, co robisz z\u00A0wykładnikami.'
                  : 'Wpisz obliczenia lub wstaw gotową próbę i\u00A0sprawdź ją z\u00A0Lumi.'}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
