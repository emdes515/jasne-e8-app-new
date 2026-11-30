'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileText, ListChecks, Timer, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { ckeSheetLabel } from '../../lib/ckeLabel';
import { needsSelfScore, outcomeFor, pageUrl, scoreItem, type CkePaper, type CkePaperItem } from '../../lib/ckePaper';
import { calculateTaskXp } from '../../lib/gamification';
import { MathText } from '../ui/MathText';
import { BottomSheet } from '../ui/BottomSheet';
import { TactileButton } from '../ui/TactileButton';

interface Draft {
  deadline: number;
  answers: Record<string, string>;
  stage: 'writing' | 'review';
  self: Record<string, number>;
}

export const ckeDraftKey = (id: string) => `jasne-e8:cke:${id}`;

function loadDraft(paper: CkePaper): Draft {
  const fresh: Draft = { deadline: Date.now() + paper.minutes * 60_000, answers: {}, stage: 'writing', self: {} };
  try {
    const raw = localStorage.getItem(ckeDraftKey(paper.id));
    return raw ? { ...fresh, ...(JSON.parse(raw) as Draft) } : fresh;
  } catch {
    return fresh;
  }
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

function Choices({ label, options, value, onPick }: { label: string; options: string[]; value: string; onPick: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          onClick={() => onPick(value === option ? '' : option)}
          className={`min-h-11 min-w-11 cursor-pointer rounded-md border px-3 font-display font-extrabold ${
            value === option
              ? 'border-transparent bg-[var(--subject)] text-white'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function ItemInput({ item, value, onChange }: { item: CkePaperItem; value: string; onChange: (v: string) => void }) {
  const label = `Zadanie ${item.no}`;
  if (item.kind === 'choice') return <Choices label={label} options={item.options} value={value} onPick={onChange} />;
  if (item.kind === 'pf') {
    const marks = value.padEnd(item.statements, '-').slice(0, item.statements).split('');
    return (
      <div className="space-y-2">
        {marks.map((mark, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="w-6 text-sm font-bold text-[var(--text-secondary)]">{i + 1}.</span>
            <Choices
              label={`${label}, zdanie ${i + 1}`}
              options={['P', 'F']}
              value={mark}
              onPick={(v) => onChange(marks.map((m, j) => (j === i ? v || '-' : m)).join(''))}
            />
          </div>
        ))}
      </div>
    );
  }
  if (item.kind === 'pair') {
    const [first = '', second = ''] = value.split('|');
    return (
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Choices label={`${label}, pierwsza część`} options={item.options} value={first} onPick={(v) => onChange(`${v}|${second}`)} />
        <Choices label={`${label}, druga część`} options={item.options2} value={second} onPick={(v) => onChange(`${first}|${v}`)} />
      </div>
    );
  }
  if (item.kind === 'short') {
    return (
      <input
        type="text"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={160}
        autoComplete="off"
        className="min-h-12 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-base"
      />
    );
  }
  return (
    <textarea
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      rows={item.points >= 10 ? 10 : 4}
      maxLength={6000}
      placeholder="Napisz tutaj albo na kartce"
      className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-base leading-relaxed"
    />
  );
}

/** Odpowiedź w postaci porównywalnej z kluczem: pary zapisujemy bez separatora. */
const plain = (item: CkePaperItem, raw: string) => (item.kind === 'pair' ? raw.replace('|', '') : raw);

/** Pełny oryginalny arkusz CKE: strony PDF, nagranie, karta odpowiedzi, potem ocena według oficjalnych zasad. */
export function CkePaperView({ paper, onExit, onDone }: { paper: CkePaper; onExit: () => void; onDone: () => void }) {
  const { completeMiniExam, pushToast } = useAppState();
  const [draft, setDraft] = useState(() => loadDraft(paper));
  const [tab, setTab] = useState<'sheet' | 'card'>('sheet');
  const [zoom, setZoom] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [confirm, setConfirm] = useState<'submit' | 'exit' | null>(null);
  const pageRefs = useRef<Record<number, HTMLImageElement | null>>({});
  const title = ckeSheetLabel(paper.subject, paper.year);
  const left = Math.max(0, Math.ceil((draft.deadline - now) / 1000));

  useEffect(() => {
    try { localStorage.setItem(ckeDraftKey(paper.id), JSON.stringify(draft)); } catch { /* pamięć jest opcjonalna */ }
  }, [draft, paper.id]);

  useEffect(() => {
    if (draft.stage !== 'writing') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [draft.stage]);

  const timeUp = draft.stage === 'writing' && left === 0;
  useEffect(() => {
    if (!timeUp) return;
    setDraft((d) => ({ ...d, stage: 'review' }));
    pushToast('Czas minął. Arkusz został oddany.', 'info');
    window.scrollTo(0, 0);
  }, [timeUp, pushToast]);

  const answered = paper.items.filter((item) => /[^|\-\s]/.test(draft.answers[item.no] ?? '')).length;
  const scores = useMemo(
    () => paper.items.map((item) => scoreItem(item, plain(item, draft.answers[item.no] ?? ''), draft.self[item.no])),
    [paper.items, draft.answers, draft.self]
  );
  const total = scores.reduce((a, b) => a + b, 0);

  const jumpTo = (page: number) => {
    setTab('sheet');
    requestAnimationFrame(() => pageRefs.current[page]?.scrollIntoView({ block: 'start' }));
  };

  const finish = () => {
    const answers = Object.fromEntries(
      paper.items.map((item, i) => {
        const outcome = outcomeFor(scores[i], item.points);
        return [`${paper.id}:${item.no}`, {
          userAnswer: plain(item, draft.answers[item.no] ?? ''),
          outcome,
          pointsEarned: scores[i],
          pointsMax: item.points,
          xpEarned: calculateTaskXp({
            type: item.kind === 'open' ? 'open' : 'abcd',
            outcome,
            openScore: outcome === 'correct' ? 2 : outcome === 'partial' ? 1 : 0,
            hintsUsed: 0,
            comboCountAfterAnswer: 0,
          }),
        }];
      })
    );
    const record = completeMiniExam({
      title,
      answers,
      sheet: { sheetId: `cke_${paper.id}`, mode: 'cke_sheet', durationSec: paper.minutes * 60 },
    });
    try { localStorage.removeItem(ckeDraftKey(paper.id)); } catch { /* jw. */ }
    pushToast(`Wynik zapisany: ${record.pointsEarned}/${record.pointsMax} pkt`, 'success');
    onDone();
  };

  if (draft.stage === 'review') {
    return (
      <div className="space-y-4 pb-8">
        <header className="sheet">
          <div className="sheet-head">
            <div>
              <h1 className="page-heading">{total}/{paper.maxPoints} pkt</h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{title}</p>
            </div>
          </div>
          <p className="p-4 text-sm leading-relaxed text-[var(--text-secondary)] sm:px-5">
            Zadania zamknięte są ocenione według oficjalnego klucza. Zadania otwarte oceń według zasad CKE: porównaj swoje rozwiązanie i wybierz liczbę punktów.
          </p>
        </header>
        {paper.items.map((item, i) => {
          const raw = plain(item, draft.answers[item.no] ?? '');
          const self = needsSelfScore(item, raw);
          const key = item.kind === 'open' ? item.answer : item.kind === 'short' ? item.accepted.join(' / ') : item.key;
          const empty = !/[^\-\s]/.test(raw);
          return (
            <section key={item.no} className="study-panel space-y-3 p-4" aria-label={`Zadanie ${item.no}`}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-base font-extrabold">Zadanie {item.no}</h2>
                <span className={`font-bold tabular-nums ${scores[i] === item.points ? 'text-[var(--success-text)]' : scores[i] ? 'text-[var(--text-primary)]' : 'text-[var(--danger-text)]'}`}>
                  {scores[i]}/{item.points} pkt
                </span>
              </div>
              <p className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">
                <span className="text-[var(--text-secondary)]">Twoja odpowiedź: </span>{empty ? 'brak w aplikacji' : raw}
              </p>
              <p className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">
                <span className="text-[var(--text-secondary)]">{item.kind === 'open' ? 'Rozwiązanie: ' : 'Klucz: '}</span><MathText text={key} />
              </p>
              {item.kind === 'open' && <p className="text-sm whitespace-pre-line"><span className="text-[var(--text-secondary)]">Zasady oceniania: </span><MathText text={item.criteria} /></p>}
              {self && (
                <div className="space-y-2">
                  <p className="text-sm font-bold">Ile punktów sobie przyznajesz?</p>
                  <Choices
                    label={`Punkty za zadanie ${item.no}`}
                    options={Array.from({ length: item.points + 1 }, (_, n) => String(n))}
                    value={String(draft.self[item.no] ?? '')}
                    onPick={(v) => setDraft((d) => ({ ...d, self: { ...d.self, [item.no]: Number(v || 0) } }))}
                  />
                </div>
              )}
            </section>
          );
        })}
        <TactileButton size="lg" fullWidth data-press="release" onClick={finish}>
          <span>Zapisz wynik {total}/{paper.maxPoints}</span>
          <ArrowRight size={18} />
        </TactileButton>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      <header className="study-panel sticky top-2 z-10 space-y-2 p-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setConfirm('exit')} aria-label="Wyjdź z arkusza" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
            <X size={20} />
          </button>
          <h1 className="min-w-0 flex-1 text-sm font-extrabold sm:text-base">{title}</h1>
          <span className={`flex items-center gap-1.5 font-display font-extrabold tabular-nums ${left <= 300 ? 'text-[var(--danger-text)]' : ''}`}>
            <Timer size={18} aria-hidden="true" />{clock(left)}
          </span>
          <TactileButton size="sm" onClick={() => setConfirm('submit')}>Oddaj</TactileButton>
        </div>
        {paper.audio && <audio controls preload="none" src={`/cke/${paper.id}/nagranie.mp3`} className="h-11 w-full" aria-label="Nagranie do części ze słuchu" />}
      </header>

      {tab === 'sheet' ? (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-lg">
            <div className={zoom ? 'w-[200%]' : 'w-full'}>
              {Array.from({ length: paper.pages }, (_, i) => i + 1).map((page) => (
                <img
                  key={page}
                  ref={(el) => { pageRefs.current[page] = el; }}
                  src={pageUrl(paper.id, page)}
                  alt={`${title}, strona ${page}`}
                  loading="lazy"
                  width={1240}
                  height={1754}
                  className="mb-3 block h-auto w-full scroll-mt-28 rounded-md bg-white"
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">Odpowiedzi: {answered} z {paper.items.length}. Zapisują się same.</p>
          {paper.items.map((item) => (
            <section key={item.no} className="study-panel space-y-3 p-4" aria-label={`Zadanie ${item.no}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold">Zadanie {item.no} <span className="text-sm font-semibold text-[var(--text-secondary)]">0–{item.points} pkt</span></h2>
                <TactileButton variant="secondary" size="sm" onClick={() => jumpTo(item.page)}>Strona {item.page}</TactileButton>
              </div>
              <ItemInput item={item} value={draft.answers[item.no] ?? ''} onChange={(v) => setDraft((d) => ({ ...d, answers: { ...d.answers, [item.no]: v } }))} />
            </section>
          ))}
        </div>
      )}

      <nav aria-label="Widok arkusza" className="fixed inset-x-0 bottom-0 z-20 flex justify-center gap-2 bg-[var(--bg-surface)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-float)]">
        <TactileButton variant="secondary" className={tab === 'sheet' ? 'btn-picked' : ''} aria-pressed={tab === 'sheet'} onClick={() => setTab('sheet')}><FileText size={18} />Arkusz</TactileButton>
        <TactileButton variant="secondary" className={tab === 'card' ? 'btn-picked' : ''} aria-pressed={tab === 'card'} onClick={() => { setTab('card'); window.scrollTo(0, 0); }}><ListChecks size={18} />Odpowiedzi {answered}/{paper.items.length}</TactileButton>
        {tab === 'sheet' && (
          <TactileButton variant="secondary" aria-label={zoom ? 'Pomniejsz strony' : 'Powiększ strony'} aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
            {zoom ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
          </TactileButton>
        )}
      </nav>

      <BottomSheet open={confirm === 'submit'} onClose={() => setConfirm(null)} title="Oddać arkusz?" subtitle={`Odpowiedzi: ${answered} z ${paper.items.length}`}>
        <div className="flex gap-3">
          <TactileButton variant="secondary" fullWidth onClick={() => setConfirm(null)}>Wróć do arkusza</TactileButton>
          <TactileButton variant="success" fullWidth data-press="release" onClick={() => { setConfirm(null); setDraft((d) => ({ ...d, stage: 'review' })); window.scrollTo(0, 0); }}>Oddaj arkusz</TactileButton>
        </div>
      </BottomSheet>
      <BottomSheet open={confirm === 'exit'} onClose={() => setConfirm(null)} title="Wyjść z arkusza?" subtitle="Odpowiedzi są zapisane, a czas biegnie dalej.">
        <div className="space-y-3">
          <TactileButton fullWidth onClick={() => setConfirm(null)}>Pisz dalej</TactileButton>
          <TactileButton variant="secondary" fullWidth onClick={onExit}>Wyjdź i wróć później</TactileButton>
          <TactileButton variant="danger" fullWidth data-press="release" onClick={() => { try { localStorage.removeItem(ckeDraftKey(paper.id)); } catch { /* jw. */ } onDone(); }}>Odrzuć podejście</TactileButton>
        </div>
      </BottomSheet>
    </div>
  );
}
