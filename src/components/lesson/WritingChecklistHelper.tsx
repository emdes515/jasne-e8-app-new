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
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[var(--text-secondary)]">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex min-h-[28px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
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

        <div className="flex items-center gap-2 tabular-nums font-semibold shrink-0">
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
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {config.title}
            </span>
            <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
              {config.targetLabel}
            </span>
          </div>

          <ul className="space-y-1">
            {config.items.map((item) => {
              const isChecked = Boolean(checkedIds[item.id]);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    onClick={() => toggleItem(item.id)}
                    className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs transition-colors hover:bg-[var(--bg-elevated)]/60 cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        isChecked
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {isChecked && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span
                      className={
                        isChecked
                          ? 'text-[var(--text-secondary)] line-through'
                          : 'text-[var(--text-primary)]'
                      }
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
