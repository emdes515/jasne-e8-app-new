import type { TaskVisualAsset } from './contentPacks';
import type { SubjectId } from './domain';

export interface RuleSlide {
  type: 'rule';
  title: string;
  principle: string;
  formula?: string;
  example: { text: string; note?: string };
}

export interface CkeSlide {
  type: 'cke';
  source: { subjectId: SubjectId; year: number; number: string; /** Strona oryginału w public/cke. */ page?: number };
  prompt: string;
  /** Rysunek jest tylko na stronie arkusza, więc pokazujemy ją od razu. */
  originalOpen?: boolean;
  visual?: TaskVisualAsset;
  options?: string[];
  connection: string;
  solution: string[];
  answer: string;
}

export interface TrapSlide {
  type: 'trap_wrong' | 'trap_right';
  title: string;
  work: string[];
  note: string;
}

export interface TrapFindSlide {
  type: 'trap_find';
  prompt: string;
  lines: string[];
  wrongLine: number;
  explanation: string;
  fix: string;
}

export type LessonSlide = RuleSlide | CkeSlide | TrapSlide | TrapFindSlide;

/** Plik public/lessons/<chapterId>.json */
export interface LessonSlidesPack {
  schemaVersion: 1;
  chapterId: string;
  lessons: Array<{ lessonId: string; title: string; slides: LessonSlide[] }>;
}

/** Zapis postępu w theoryCards: numer slajdu od 1. */
export const slideId = (index: number) => `s${index + 1}`;
