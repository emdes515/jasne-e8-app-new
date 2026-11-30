import type { SubjectId, TaskEvalOutcome } from '../types/domain';

interface ItemBase {
  no: string;
  points: number;
  /** Strona arkusza, od 1. */
  page: number;
}

export type CkePaperItem = ItemBase &
  (
    | { kind: 'choice'; options: string[]; key: string }
    | { kind: 'pf'; statements: number; key: string }
    | { kind: 'pair'; options: string[]; options2: string[]; key: string }
    | { kind: 'short'; accepted: string[] }
    | { kind: 'open'; criteria: string; answer: string }
  );

/** Wpis w public/cke/index.json */
export interface CkePaperInfo {
  id: string;
  subject: SubjectId;
  year: number;
  minutes: number;
  maxPoints: number;
  tasks: number;
  pages: number;
  audio: boolean;
}

export interface CkePaper extends CkePaperInfo {
  items: CkePaperItem[];
}

/** Porównanie krótkiej odpowiedzi: bez wielkości liter, końcowej kropki, podwójnych spacji i rodzaju apostrofu. */
export function normalizeShort(text: string): string {
  return text.toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
}

/** Zadania, których program nie oceni sam: otwarte oraz krótkie odpowiedzi spoza listy (uczeń porównuje z kluczem). */
export function needsSelfScore(item: CkePaperItem, answer: string): boolean {
  if (item.kind === 'open') return true;
  return item.kind === 'short' && answer.trim() !== '' && !item.accepted.some((a) => normalizeShort(a) === normalizeShort(answer));
}

export function scoreItem(item: CkePaperItem, answer: string, selfPoints = 0): number {
  if (needsSelfScore(item, answer)) return Math.max(0, Math.min(item.points, selfPoints));
  if (item.kind === 'short') return answer.trim() ? item.points : 0;
  return item.kind !== 'open' && answer === item.key ? item.points : 0;
}

export function outcomeFor(points: number, max: number): TaskEvalOutcome {
  return points <= 0 ? 'wrong' : points >= max ? 'correct' : 'partial';
}

export function pageUrl(id: string, page: number): string {
  return `/cke/${id}/arkusz-${String(page).padStart(2, '0')}.webp`;
}
