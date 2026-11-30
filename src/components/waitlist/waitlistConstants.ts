import type { SubjectId } from '../../types/domain';
import type { WaitlistGrade, WaitlistRole } from '../../lib/waitlist';

export const SUBJECT_OPTIONS: ReadonlyArray<{
  id: SubjectId;
  label: string;
  shortLabel: string;
  scopeNote: string;
}> = [
  {
    id: 'math',
    label: 'Matematyka',
    shortLabel: 'Matematyka',
    scopeNote: '20\u00A0działów E8 gotowych',
  },
  {
    id: 'polish',
    label: 'Język polski',
    shortLabel: 'Polski',
    scopeNote: '13\u00A0Paszportów Lektur',
  },
  {
    id: 'english',
    label: 'Język angielski',
    shortLabel: 'Angielski',
    scopeNote: 'Słuchanie + zadania CKE',
  },
];

export const GRADE_OPTIONS: ReadonlyArray<{
  id: WaitlistGrade;
  label: string;
  badge: string;
}> = [
  { id: 'grade8', label: 'Klasa\u00A08', badge: 'Egzamin w\u00A0maju' },
  { id: 'grade7', label: 'Klasa\u00A07', badge: 'Wcześniejszy start' },
  { id: 'other', label: 'Inna klasa / powtórka', badge: 'Tryb powtórkowy' },
];

export const ROLE_OPTIONS: ReadonlyArray<{
  id: WaitlistRole;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'parent_guardian',
    label: 'Rodzic / Opiekun\u00A018+',
    shortLabel: 'Rodzic / Opiekun\u00A018+',
    description:
      'Zapisujesz siebie lub dziecko i\u00A0od razu rezerwujesz kod\u00A0-50% na\u00A0E8Pass.',
  },
  {
    id: 'student_under_16',
    label: 'Uczeń (<16\u00A0lat)',
    shortLabel: 'Uczeń (<16\u00A0lat)',
    description:
      'Wybierasz przedmioty, a\u00A0potwierdzenie zapisu przekażesz rodzicowi jednym linkiem.',
  },
  {
    id: 'student_16_plus',
    label: 'Uczeń\u00A016+',
    shortLabel: 'Uczeń\u00A016+',
    description:
      'Samodzielnie zapisujesz się na\u00A0listę startową zgodnie z\u00A0art.\u00A08\u00A0RODO.',
  },
];

export function formatSubjectList(subjects: readonly SubjectId[]): string {
  const map: Record<SubjectId, string> = {
    math: 'Matematyka',
    polish: 'Język polski',
    english: 'Język angielski',
  };
  return subjects.map((id) => map[id]).join(', ');
}

export function formatGradeLabel(grade: WaitlistGrade): string {
  const found = GRADE_OPTIONS.find((item) => item.id === grade);
  return found ? found.label : 'Klasa\u00A08';
}
