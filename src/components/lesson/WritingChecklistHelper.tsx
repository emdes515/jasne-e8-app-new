'use client';

import { useId, useState } from 'react';
import { Check, ChevronDown, ClipboardList } from 'lucide-react';
import { MAX_OPEN_TEXT_LENGTH } from '../../lib/mathEditor';

export type WritingSubjectId = 'polish' | 'english';

export interface WritingChecklistHelperProps {
  subjectId: WritingSubjectId;
  text: string;
  maxChars?: number;
}

interface ChecklistItem {
  id: string;
  label: string;
}

const CHECKLIST_CONFIG: Record<
  WritingSubjectId,
  {
    title: string;
    targetLabel: string;
    items: ChecklistItem[];
  }
> = {
  polish: {
    title: 'Checklista CKE (Język polski)',
    targetLabel: 'min. 200 słów (wypracowanie)',
    items: [
      { id: 'pl-thesis', label: 'Teza lub cel wypowiedzi' },
      { id: 'pl-args', label: '2 argumenty z odwołaniem do lektury' },
      { id: 'pl-summary', label: 'Podsumowanie i wniosek' },
      { id: 'pl-words', label: 'Min. 200 słów przy wypracowaniu' },
    ],
  },
  english: {
    title: 'Checklista CKE (Język angielski)',
    targetLabel: '50–120 słów (e-mail E8)',
    items: [
      { id: 'en-greeting', label: 'Powitanie' },
      { id: 'en-points', label: 'Rozwinięcie 3 punktów polecenia' },
      { id: 'en-farewell', label: 'Pożegnanie' },
      { id: 'en-words', label: 'Zakres 50–120 słów dla e-maila E8' },
    ],
  },
};

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function getWordLabel(count: number): string {
  if (count === 1) return 'słowo';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'słowa';
  }
  return 'słów';
}

export function WritingChecklistHelper({
  subjectId,
  text,
  maxChars = MAX_OPEN_TEXT_LENGTH,
}: WritingChecklistHelperProps) {
  const [expanded, setExpanded] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const panelId = useId();

  const config = CHECKLIST_CONFIG[subjectId];
  const wordCount = countWords(text);
  const charCount = text.length;
  const checkedCount = config.items.filter((item) => checkedIds[item.id]).length;

  const isTargetMet =
    subjectId === 'polish'
      ? wordCount >= 200
      : wordCount >= 50 && wordCount <= 120;

  function toggleItem(id: string) {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 px-1 pb-0.5 text-[11px] text-[var(--text-secondary)]">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] select-none touch-manipulation cursor-pointer transition-[border-color,box-shadow,translate] duration-100 ease-out hover:border-[var(--accent-primary)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
        >
          <ClipboardList className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
          <span>Checklista CKE</span>
          <span className="tabular-nums text-[var(--text-secondary)]">
            ({checkedCount}/{config.items.length})
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform ${
              expanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums font-semibold min-w-0">
          <span
            className={
              isTargetMet ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
            }
            title={config.targetLabel}
          >
            {wordCount} {getWordLabel(wordCount)}
          </span>
          <span aria-hidden="true" className="text-[var(--border-subtle)]">
            ·
          </span>
          <span>
            {charCount}/{maxChars} zn.
          </span>
        </div>
      </div>

      {expanded && (
        <div
          id={panelId}
          className="max-w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-3 shadow-[0_3px_0_0_var(--border-3d-edge)] space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
            <span className="min-w-0 text-xs font-bold text-[var(--text-primary)]">
              {config.title}
            </span>
            <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
              {config.targetLabel}
            </span>
          </div>

          <ul className="space-y-1.5">
            {config.items.map((item) => {
              const isChecked = Boolean(checkedIds[item.id]);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    onClick={() => toggleItem(item.id)}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left text-xs select-none touch-manipulation cursor-pointer transition-[background-color,border-color,box-shadow,translate] duration-100 ease-out active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
                      isChecked
                        ? 'border-[var(--accent-primary)]/50 bg-[var(--bg-elevated)] shadow-[0_1px_0_0_var(--border-3d-edge)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 shadow-[0_3px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                        isChecked
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {isChecked && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span
                      className={`min-w-0 break-words ${
                        isChecked
                          ? 'text-[var(--text-secondary)] line-through'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
