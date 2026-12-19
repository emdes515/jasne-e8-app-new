'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BookOpenCheck,
  Calculator,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  ExternalLink,
  GlassWater,
  GraduationCap,
  IdCard,
  Lightbulb,
  ListChecks,
  PenLine,
  Ruler,
  ScrollText,
  Target,
} from 'lucide-react';
import {
  computeRecruitmentPoints,
  E8_2027_START_ISO,
  E8_BRING,
  E8_FAQ,
  E8_FORBIDDEN,
  E8_LEKTURY,
  E8_ROOM_RULES,
  E8_SCHEDULE,
  E8_SOURCES,
  E8_SUBJECTS,
  GRADE_LABELS,
  type E8SubjectKey,
  type SchoolGrade,
} from '../../data/e8Requirements';
import { triggerHaptic } from '../../lib/haptics';
import { LumiMascot } from '../mascot/LumiMascot';

/** Tactile 3D: miękka krawędź (lip) kart i pigułek; bez poziomego wystawania. */
const CARD = 'min-w-0 shadow-[0_3px_0_0_var(--border-3d-edge)]';
const PILL_LIP =
  'touch-manipulation select-none shadow-[0_2px_0_0_var(--border-3d-edge)] transition-[background-color,color,box-shadow,translate] duration-100 active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0';

const CHECKS_KEY = 'jasne-e8-requirements-checks';

/** Odhaczone umiejętności, lektury i przybory, tylko wygoda w tej przeglądarce. */
function useChecklist() {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  useEffect(() => {
    // Odczyt po hydracji (storage nie istnieje na serwerze).
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(CHECKS_KEY);
        if (raw) setChecked(JSON.parse(raw) as Record<string, boolean>);
      } catch {
        /* brak dostępu do storage, lista działa bez zapisu */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(CHECKS_KEY, JSON.stringify(next));
      } catch {
        /* ignorujemy */
      }
      return next;
    });
  return { checked, toggle };
}

function useCountdown(targetIso: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // Czas czytamy dopiero po hydracji, żeby SSR i klient renderowały to samo.
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);
  if (now === null) return null;
  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
  };
}

const SECTIONS = [
  { id: 'e8-terminy', label: 'Terminy' },
  { id: 'e8-przedmioty', label: 'Przedmioty' },
  { id: 'e8-lektury', label: 'Lektury' },
  { id: 'e8-sala', label: 'Na sali' },
  { id: 'e8-punkty', label: 'Punkty' },
  { id: 'e8-faq', label: 'Pytania' },
] as const;

function SectionHeading({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-base sm:text-lg font-extrabold font-display text-[var(--text-primary)]">
      <Icon className="w-5 h-5 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
      {children}
    </h2>
  );
}

function CheckRow({ id, label, note, checked, onToggle }: { id: string; label: string; note?: string; checked: boolean; onToggle: (id: string) => void }) {
  return (
    <label className="flex items-start gap-3 min-h-11 py-2 cursor-pointer touch-manipulation">
      <input
        type="checkbox"
        checked={checked}
        onChange={() => onToggle(id)}
        className="mt-0.5 w-5 h-5 shrink-0 accent-[var(--success)] cursor-pointer"
      />
      <span className={`min-w-0 text-sm leading-snug [overflow-wrap:anywhere] ${checked ? 'text-[var(--text-secondary)] line-through' : 'text-[var(--text-primary)]'}`}>
        {label}
        {note && <span className="block text-xs text-[var(--text-secondary)] no-underline">{note}</span>}
      </span>
    </label>
  );
}

function ProgressBar({ done, total, label }: { done: number; total: number; label: string }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs font-bold text-[var(--text-secondary)]">
        <span>{label}</span>
        <span className="tabular-nums">
          {done}/{total} ({percent}%)
        </span>
      </div>
      <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full bg-[var(--success)] transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

const MAX_TOTAL = 200;
const TARGET_PRESETS = [120, 150, 170, 185] as const;
const TOGGLE_LIP =
  'touch-manipulation select-none cursor-pointer transition-[background-color,color,box-shadow,translate] duration-100 active:translate-y-[3px] motion-reduce:transition-none motion-reduce:active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';
/** Bilet 3D: obrys 2 px, twarda dolna krawędź i miękki cień pod spodem (bez grubej dolnej ramki). */
const TICKET =
  'relative min-w-0 rounded-2xl bg-[var(--bg-elevated)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_4px_0_0_var(--border-3d-edge),0_12px_18px_-10px_rgba(0,0,0,0.35)]';
const KEY_ON = 'bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_4px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]';
const KEY_OFF =
  'bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)] hover:text-[var(--text-primary)] active:shadow-[inset_0_0_0_2px_var(--border-subtle),0_1px_0_0_var(--border-3d-edge)]';

const KEY_OFF_TEXT = KEY_OFF.replace('text-[var(--text-secondary)]', 'text-[var(--text-primary)]');

/** Przerywana linia perforacji z wcięciami po bokach (wcięcia mają kolor tła karty). */
function Perforation() {
  return (
    <div aria-hidden="true" className="relative -mx-3 h-5 sm:-mx-4">
      <span className="absolute -left-2.5 top-0 h-5 w-5 rounded-full bg-[var(--bg-surface)] shadow-[inset_-2px_0_0_0_var(--border-subtle)]" />
      <span className="absolute -right-2.5 top-0 h-5 w-5 rounded-full bg-[var(--bg-surface)] shadow-[inset_2px_0_0_0_var(--border-subtle)]" />
      <span className="absolute inset-x-4 top-1/2 -translate-y-px border-t-2 border-dashed border-[var(--border-control)]" />
    </div>
  );
}

const formatPoints = (value: number) => value.toLocaleString('pl-PL', { maximumFractionDigits: 2 });

/** Jeden z dwóch członów punktacji: etykieta, wartość z 100 i mini pasek. */
function PartTile({ label, value, fill }: { label: string; value: number; fill: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-[var(--bg-surface)] p-2.5 shadow-[inset_0_0_0_2px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)]">
      <div className="min-w-0 truncate text-xs font-bold text-[var(--text-secondary)]">{label}</div>
      <div className="mt-1 flex items-baseline gap-1 text-[var(--text-primary)]">
        <span className="text-xl font-extrabold font-display tabular-nums">{formatPoints(value)}</span>
        <span className="text-xs font-bold text-[var(--text-secondary)]">z 100</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]" aria-hidden="true">
        <div className="h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${value}%`, background: fill }} />
      </div>
    </div>
  );
}

/** Bilet rekrutacyjny 0 do 200 pkt: łączny wynik, pasek warstwowy (egzamin + świadectwo) i status celu. */
function RecruitmentGauge({
  exam,
  certificate,
  total,
  target,
  onTarget,
}: {
  exam: number;
  certificate: number;
  total: number;
  target: number;
  onTarget: (value: number) => void;
}) {
  const reached = total >= target;
  const gap = Math.round(Math.abs(target - total) * 100) / 100;
  const examLeft = Math.round((100 - exam) * 100) / 100;
  const certLeft = Math.round((100 - certificate) * 100) / 100;
  const biggest = examLeft >= certLeft ? { name: 'na egzaminie', value: examLeft } : { name: 'na świadectwie', value: certLeft };
  const pct = (value: number) => `${Math.min(100, Math.max(0, (value / MAX_TOTAL) * 100))}%`;

  return (
    <div className={`${TICKET} px-3 pt-3 pb-3 sm:px-4 sm:pt-4 sm:pb-4`}>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2" aria-live="polite">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--text-secondary)]">Twój wynik rekrutacyjny</div>
          <div className="flex items-baseline gap-1.5 text-[var(--text-primary)]">
            <span className="text-4xl sm:text-5xl font-extrabold font-display tabular-nums leading-none">{formatPoints(total)}</span>
            <span className="text-sm font-extrabold font-display text-[var(--text-secondary)]">z {MAX_TOTAL} pkt</span>
          </div>
        </div>
        <div
          className={`inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold font-display ${
            reached
              ? 'bg-[var(--success)] text-white shadow-[0_3px_0_0_var(--success-edge)]'
              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)]'
          }`}
        >
          {reached ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Target className="h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />}
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {reached ? (gap > 0 ? `Cel ${target} pkt osiągnięty, zapas ${formatPoints(gap)}` : `Cel ${target} pkt osiągnięty`) : `Do celu ${target} pkt brakuje ${formatPoints(gap)}`}
          </span>
        </div>
      </div>

      <Perforation />

      <div className="space-y-3">
        <div>
          <div className="relative py-1.5">
            <div
              role="progressbar"
              aria-label="Punkty rekrutacyjne"
              aria-valuemin={0}
              aria-valuemax={MAX_TOTAL}
              aria-valuenow={Math.round(total * 100) / 100}
              aria-valuetext={`${formatPoints(total)} z ${MAX_TOTAL} punktów: egzamin ${formatPoints(exam)}, świadectwo ${formatPoints(certificate)}`}
              className="flex h-6 overflow-hidden rounded-full bg-[var(--bg-surface)] shadow-[inset_0_2px_0_0_var(--border-3d-edge),inset_0_0_0_2px_var(--border-subtle)]"
            >
              <div
                className="h-full shrink-0 bg-[var(--accent-primary)] shadow-[inset_0_-3px_0_0_var(--accent-primary-edge)] transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: pct(exam) }}
              />
              <div
                className="h-full shrink-0 bg-[var(--info)] shadow-[inset_0_-3px_0_0_var(--info-edge)] transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: pct(certificate) }}
              />
            </div>
            <span aria-hidden="true" className="pointer-events-none absolute top-1.5 bottom-1.5 left-1/2 w-px -translate-x-1/2 bg-[var(--bg-surface)] opacity-70" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 w-[3px] -translate-x-1/2 rounded-full bg-[var(--text-primary)] shadow-[0_0_0_2px_var(--bg-elevated)] transition-[left] duration-300 motion-reduce:transition-none"
              style={{ left: pct(target) }}
            />
          </div>
          <div className="mt-0.5 flex justify-between text-[10px] font-bold tabular-nums text-[var(--text-secondary)]" aria-hidden="true">
            <span>0</span>
            <span>100</span>
            <span>200</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <PartTile label="Egzamin" value={exam} fill="var(--accent-primary)" />
          <PartTile label="Świadectwo" value={certificate} fill="var(--info)" />
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          {examLeft === 0 && certLeft === 0
            ? 'Pełna pula punktów. Lepiej już się nie da.'
            : `Najwięcej zostało do zdobycia ${biggest.name}: ${formatPoints(biggest.value)} pkt.`}
        </p>
      </div>

      <Perforation />

      <div role="group" aria-label="Cel rekrutacyjny" className="space-y-2">
        <div className="text-xs font-bold text-[var(--text-secondary)]">Cel z wybranej szkoły (orientacyjnie)</div>
        <div className="grid grid-cols-4 gap-2 pb-1">
          {TARGET_PRESETS.map((preset) => {
            const active = preset === target;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={active}
                aria-label={`Cel ${preset} punktów`}
                onClick={() => {
                  triggerHaptic('tap');
                  onTarget(preset);
                }}
                className={`min-h-[44px] min-w-0 rounded-xl px-1 text-sm font-extrabold font-display tabular-nums ${TOGGLE_LIP} ${active ? KEY_ON : KEY_OFF}`}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Przełącznik dodatkowych punktów ze świadectwa (kciukowy cel dotyku, haptyczny tap). */
function BonusToggle({ label, bonus, on, onChange }: { label: string; bonus: string; on: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        triggerHaptic('tap');
        onChange(!on);
      }}
      className={`flex min-h-[44px] w-full min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-sm font-bold ${TOGGLE_LIP} ${
        on ? KEY_ON : KEY_OFF_TEXT
      }`}
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
      <span className="flex shrink-0 items-center gap-1.5 font-extrabold font-display tabular-nums">
        {bonus}
        <span aria-hidden="true" className={`flex h-5 w-5 items-center justify-center rounded-md ${on ? 'bg-[var(--on-accent)] text-[var(--accent-primary)]' : 'bg-[var(--bg-surface)] shadow-[inset_0_0_0_2px_var(--border-control)]'}`}>
          {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
      </span>
    </button>
  );
}

/** Ilustracja: stolik egzaminacyjny z arkuszem, długopisem, linijką i wodą. */
function ExamDeskIllustration() {
  return (
    <svg viewBox="0 0 320 170" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="Stolik egzaminacyjny: arkusz, długopis, linijka i butelka wody na podłodze">
      <rect x="20" y="70" width="280" height="14" rx="4" fill="var(--accent-primary)" opacity="0.85" />
      <rect x="40" y="84" width="10" height="76" rx="3" fill="var(--accent-primary-edge)" />
      <rect x="270" y="84" width="10" height="76" rx="3" fill="var(--accent-primary-edge)" />
      <g transform="rotate(-4 120 50)">
        <rect x="80" y="22" width="90" height="50" rx="4" fill="var(--bg-surface)" stroke="var(--border-control)" strokeWidth="2" />
        <rect x="90" y="31" width="50" height="5" rx="2" fill="var(--text-secondary)" opacity="0.6" />
        <rect x="90" y="42" width="66" height="4" rx="2" fill="var(--text-secondary)" opacity="0.35" />
        <rect x="90" y="51" width="58" height="4" rx="2" fill="var(--text-secondary)" opacity="0.35" />
        <rect x="90" y="60" width="40" height="4" rx="2" fill="var(--text-secondary)" opacity="0.35" />
      </g>
      <g transform="rotate(28 200 55)">
        <rect x="178" y="50" width="56" height="7" rx="3" fill="#1F2937" />
        <polygon points="234,50 244,53.5 234,57" fill="#111827" />
      </g>
      <rect x="196" y="58" width="84" height="10" rx="2" fill="var(--info)" opacity="0.8" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={202 + i * 9} y="58" width="1.5" height={i % 2 ? 4 : 6} fill="var(--bg-surface)" />
      ))}
      <g>
        <rect x="292" y="122" width="16" height="38" rx="5" fill="var(--info)" opacity="0.35" stroke="var(--info)" strokeWidth="2" />
        <rect x="295" y="114" width="10" height="9" rx="2" fill="var(--info)" />
      </g>
      <rect x="10" y="160" width="300" height="3" rx="1.5" fill="var(--border-subtle)" />
    </svg>
  );
}

export function RequirementsView() {
  const countdown = useCountdown(E8_2027_START_ISO);
  const { checked, toggle } = useChecklist();
  const [subjectKey, setSubjectKey] = useState<E8SubjectKey>('polish');
  const subject = E8_SUBJECTS.find((s) => s.key === subjectKey) ?? E8_SUBJECTS[0];

  const skillIds = useMemo(
    () => subject.groups.flatMap((group, g) => group.items.map((_, i) => `${subject.key}-${g}-${i}`)),
    [subject]
  );
  const skillsDone = skillIds.filter((id) => checked[id]).length;
  const lekturyDone = E8_LEKTURY.filter((_, i) => checked[`lek-${i}`]).length;

  const [calc, setCalc] = useState({
    polishPercent: 70,
    mathPercent: 70,
    foreignPercent: 80,
    grades: [5, 5, 5, 5] as [SchoolGrade, SchoolGrade, SchoolGrade, SchoolGrade],
    honours: false,
    volunteering: false,
    contestPoints: 0,
  });
  const [target, setTarget] = useState<number>(150);
  const points = computeRecruitmentPoints(calc);

  return (
    <div className="space-y-4 pb-[3px]">
      <header className={`study-feature p-4 sm:p-5 flex items-center gap-4 ${CARD}`}>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold font-display text-[var(--accent-text)]">
            <ScrollText className="w-4 h-4" aria-hidden="true" />
            <span>Przewodnik po egzaminie</span>
          </div>
          <h1 className="page-heading [overflow-wrap:anywhere]">Wymagania E8 2027</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Wszystko o egzaminie ósmoklasisty w jednym miejscu: terminy, co trzeba umieć, lektury, zasady na sali i punkty do liceum.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-2" aria-live="polite">
            {countdown ? (
              <div className="grid grid-cols-3 gap-2 min-w-0 sm:w-auto">
                {[
                  [countdown.days, 'dni'],
                  [countdown.hours, 'godz.'],
                  [countdown.minutes, 'min'],
                ].map(([value, unit]) => (
                  <div key={unit} className="min-w-0 rounded-xl bg-[var(--bg-elevated)] px-2 sm:px-3 py-1.5 text-center sm:min-w-16 shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_2px_0_0_var(--border-3d-edge)]">
                    <div className="text-lg font-extrabold font-display tabular-nums text-[var(--text-primary)]">{value}</div>
                    <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">{unit}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-12" />
            )}
            <p className="text-xs text-[var(--text-secondary)]">do egzaminu z polskiego</p>
          </div>
        </div>
        <LumiMascot mood="focused" size="md" decorative className="hidden sm:block shrink-0" />
      </header>

      <nav aria-label="Sekcje przewodnika" className="flex flex-wrap gap-x-1.5 gap-y-2 pb-0.5">
        {SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className={`min-h-11 inline-flex items-center rounded-xl bg-[var(--bg-elevated)] px-3 text-xs font-extrabold font-display text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${PILL_LIP} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]`}
          >
            {section.label}
          </a>
        ))}
      </nav>

      <section id="e8-terminy" className={`study-feature p-4 sm:p-5 space-y-3 scroll-mt-20 ${CARD}`}>
        <SectionHeading icon={CalendarDays}>Harmonogram 2027</SectionHeading>
        <ol className="relative space-y-2 border-l-2 border-[var(--border-subtle)] ml-2 pl-4">
          {E8_SCHEDULE.map((entry) => (
            <li key={entry.label} className="relative">
              <span
                aria-hidden="true"
                className={`absolute -left-[23px] top-1.5 w-3 h-3 rounded-full ${
                  entry.kind === 'exam' ? 'bg-[var(--accent-primary)]' : entry.kind === 'results' ? 'bg-[var(--success)]' : 'bg-[var(--info)]'
                }`}
              />
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-sm font-extrabold font-display text-[var(--text-primary)]">{entry.label}</span>
                <span className="text-xs font-bold text-[var(--accent-text)]">
                  {entry.date} ({entry.weekday})
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{entry.detail}</p>
            </li>
          ))}
        </ol>
        <p className="text-xs text-[var(--text-secondary)]">
          Egzamin jest obowiązkowy, ale nie ma progu zaliczenia. Wyniki podawane są w procentach i centylach.
        </p>
      </section>

      <section id="e8-przedmioty" className={`study-feature p-4 sm:p-5 space-y-4 scroll-mt-20 ${CARD}`}>
        <SectionHeading icon={GraduationCap}>Co trzeba umieć</SectionHeading>
        <div role="tablist" aria-label="Przedmiot" className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--bg-elevated)] p-1 min-w-0">
          {E8_SUBJECTS.map((s) => (
            <button
              key={s.key}
              type="button"
              role="tab"
              aria-selected={subjectKey === s.key}
              onClick={() => setSubjectKey(s.key)}
              className={`min-h-11 min-w-0 rounded-xl px-1 text-xs sm:text-sm font-extrabold font-display cursor-pointer touch-manipulation select-none transition-[background-color,color,box-shadow] duration-100 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                subjectKey === s.key ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-[0_2px_0_0_var(--border-3d-edge)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {s.name.replace('Język ', '')}
            </button>
          ))}
        </div>

        <div role="tabpanel" aria-label={subject.name} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0 rounded-xl bg-[var(--bg-elevated)] p-3 shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_2px_0_0_var(--border-3d-edge)]">
              <Clock3 className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              <div className="mt-1 text-xl font-extrabold font-display tabular-nums text-[var(--text-primary)]">{subject.minutes} min</div>
              <div className="text-xs text-[var(--text-secondary)]">z dostosowaniem do {subject.extendedMinutes} min</div>
            </div>
            <div className="min-w-0 rounded-xl bg-[var(--bg-elevated)] p-3 shadow-[inset_0_0_0_1.5px_var(--border-subtle),0_2px_0_0_var(--border-3d-edge)]">
              <PenLine className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              <ul className="mt-1 space-y-0.5 text-xs text-[var(--text-primary)] list-disc pl-4">
                {subject.tools.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-extrabold font-display text-[var(--text-primary)]">Jak wygląda arkusz</h3>
            <ul className="space-y-1 text-sm text-[var(--text-secondary)] list-disc pl-5">
              {subject.sheet.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {subject.generalGoals.map((goal) => (
              <span key={goal} className="rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--text-secondary)]">
                {goal}
              </span>
            ))}
          </div>

          <ProgressBar done={skillsDone} total={skillIds.length} label="Odhaczone umiejętności" />

          <div className="space-y-2">
            {subject.groups.map((group, g) => (
              <details key={group.title} className="group min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_2px_0_0_var(--border-3d-edge)]" open={g === 0}>
                <summary className="min-h-11 px-3 flex items-center justify-between gap-2 cursor-pointer touch-manipulation select-none list-none text-sm font-extrabold font-display text-[var(--text-primary)]">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{group.title}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-[var(--text-secondary)]">
                    {group.items.filter((_, i) => checked[`${subject.key}-${g}-${i}`]).length}/{group.items.length}
                    <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </span>
                </summary>
                <div className="px-3 pb-2 divide-y divide-[var(--border-subtle)]">
                  {group.items.map((item, i) => {
                    const id = `${subject.key}-${g}-${i}`;
                    return <CheckRow key={id} id={id} label={item} checked={!!checked[id]} onToggle={toggle} />;
                  })}
                </div>
              </details>
            ))}
          </div>

          <ul className="space-y-1.5">
            {subject.tips.map((tip) => (
              <li key={tip} className="flex items-start gap-2 rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]">
                <Lightbulb className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--accent)]" aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="e8-lektury" className={`study-feature p-4 sm:p-5 space-y-3 scroll-mt-20 ${CARD}`}>
        <SectionHeading icon={BookOpenCheck}>Lektury obowiązkowe (klasy VII i VIII)</SectionHeading>
        <ProgressBar done={lekturyDone} total={E8_LEKTURY.length} label="Przeczytane i powtórzone" />
        <div className="grid sm:grid-cols-2 gap-x-4 divide-y sm:divide-y-0 divide-[var(--border-subtle)]">
          {E8_LEKTURY.map((lektura, i) => (
            <CheckRow
              key={lektura.title}
              id={`lek-${i}`}
              label={`${lektura.title}: ${lektura.author}`}
              note={lektura.note}
              checked={!!checked[`lek-${i}`]}
              onToggle={toggle}
            />
          ))}
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Wypracowanie może wymagać odwołania do lektury obowiązkowej. Pełna lista jest wydrukowana na początku arkusza.
        </p>
      </section>

      <section id="e8-sala" className={`study-feature p-4 sm:p-5 space-y-4 scroll-mt-20 ${CARD}`}>
        <SectionHeading icon={ListChecks}>Dzień egzaminu</SectionHeading>
        <ExamDeskIllustration />
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-sm font-extrabold font-display text-[var(--success-text)]">Spakuj</h3>
            <div className="divide-y divide-[var(--border-subtle)]">
              {E8_BRING.map((item) => {
                const Icon = { pen: PenLine, ruler: Ruler, id: IdCard, water: GlassWater }[item.id];
                return (
                  <div key={item.id} className="flex items-center gap-2">
                    <Icon className="w-4 h-4 shrink-0 text-[var(--success-text)]" aria-hidden="true" />
                    <div className="flex-1">
                      <CheckRow id={`bring-${item.id}`} label={item.label} note={item.note} checked={!!checked[`bring-${item.id}`]} onToggle={toggle} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-extrabold font-display text-[var(--danger-text)]">Zostaw w domu lub w szatni</h3>
            <ul className="mt-2 space-y-2">
              {E8_FORBIDDEN.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-[var(--text-primary)]">
                  <Ban className="w-4 h-4 mt-0.5 shrink-0 text-[var(--danger-text)]" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div>
          <h3 className="text-sm font-extrabold font-display text-[var(--text-primary)]">Zasady na sali</h3>
          <ol className="mt-2 space-y-1.5 list-decimal pl-5 text-sm text-[var(--text-secondary)]">
            {E8_ROOM_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        </div>
      </section>

      <section id="e8-punkty" className={`study-feature p-4 sm:p-5 space-y-4 scroll-mt-20 ${CARD}`}>
        <SectionHeading icon={Calculator}>Kalkulator punktów do szkoły średniej</SectionHeading>
        <p className="text-xs text-[var(--text-secondary)]">
          Maksymalnie 200 pkt: do 100 z egzaminu (polski i matematyka × 0,35, język obcy × 0,3) i do 100 ze świadectwa.
        </p>
        <RecruitmentGauge exam={points.exam} certificate={points.certificate} total={points.total} target={target} onTarget={setTarget} />
        <div className="space-y-3">
          {(
            [
              ['polishPercent', 'Polski'],
              ['mathPercent', 'Matematyka'],
              ['foreignPercent', 'Język obcy'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block">
              <span className="flex justify-between text-sm font-bold text-[var(--text-primary)]">
                {label}
                <span className="tabular-nums text-[var(--accent-text)]">{calc[key]}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={calc[key]}
                onChange={(event) => setCalc((prev) => ({ ...prev, [key]: Number(event.target.value) }))}
                className="w-full h-11 accent-[var(--accent-primary)] cursor-pointer"
              />
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['Polski', 'Matematyka', 'Przedmiot 1', 'Przedmiot 2'] as const).map((label, index) => (
            <label key={label} className="block text-xs font-bold text-[var(--text-secondary)]">
              {label}
              <select
                value={calc.grades[index]}
                onChange={(event) =>
                  setCalc((prev) => {
                    const grades = [...prev.grades] as typeof prev.grades;
                    grades[index] = Number(event.target.value) as SchoolGrade;
                    return { ...prev, grades };
                  })
                }
                className="mt-1 w-full min-h-11 rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 text-sm text-[var(--text-primary)]"
              >
                {([6, 5, 4, 3, 2] as const).map((grade) => (
                  <option key={grade} value={grade}>
                    {grade}: {GRADE_LABELS[grade]}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          <BonusToggle label="Świadectwo z wyróżnieniem" bonus="+7" on={calc.honours} onChange={(next) => setCalc((p) => ({ ...p, honours: next }))} />
          <BonusToggle label="Wolontariat" bonus="+3" on={calc.volunteering} onChange={(next) => setCalc((p) => ({ ...p, volunteering: next }))} />
          <label className="flex min-h-11 min-w-0 items-center justify-between gap-2 text-sm font-bold text-[var(--text-primary)] touch-manipulation sm:col-span-2">
            Konkursy (0 do 18 pkt)
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={18}
              value={calc.contestPoints}
              onChange={(e) => setCalc((p) => ({ ...p, contestPoints: Number(e.target.value) }))}
              className="w-20 min-h-11 shrink-0 rounded-xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 text-sm tabular-nums text-[var(--text-primary)]"
            />
          </label>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Dwa dodatkowe przedmioty wybiera szkoła średnia. Kalkulator jest orientacyjny, progi zależą od szkoły i roku.
        </p>
      </section>

      <section id="e8-faq" className={`study-feature p-4 sm:p-5 space-y-2 scroll-mt-20 ${CARD}`}>
        <SectionHeading icon={ScrollText}>Najczęstsze pytania</SectionHeading>
        {E8_FAQ.map((item) => (
          <details key={item.q} className="group min-w-0 rounded-xl border border-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)]">
            <summary className="min-h-11 px-3 flex items-center justify-between gap-2 cursor-pointer touch-manipulation select-none list-none py-1 text-sm font-bold text-[var(--text-primary)] [overflow-wrap:anywhere]">
              {item.q}
              <ChevronDown className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-3 pb-3 text-sm text-[var(--text-secondary)]">{item.a}</p>
          </details>
        ))}
      </section>

      <footer className="px-1 pb-2 space-y-1.5">
        <p className="text-xs font-bold text-[var(--text-secondary)]">Źródła (stan na grudzień 2026):</p>
        <ul className="space-y-1">
          {E8_SOURCES.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-[var(--info-text)] hover:underline">
                {source.label}
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Budowa arkuszy podana według egzaminu z 2026 r. CKE może ją nieznacznie zmienić.
        </p>
      </footer>
    </div>
  );
}
