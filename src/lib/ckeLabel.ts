import type { SubjectId } from '../types/domain';

const SUBJECT: Record<SubjectId, string> = { math: 'Matematyka', polish: 'Język polski', english: 'Język angielski' };
// Egzamin 2019 odbył się w kwietniu, 2020 w czerwcu (zasady oceniania CKE: „czerwiec 2020”, na arkuszu wydrukowano kwiecień), pozostałe w maju.
const MONTH: Record<number, string> = { 2019: 'kwiecień', 2020: 'czerwiec' };

export function ckeMonth(year: number): string {
  return MONTH[year] ?? 'maj';
}

/** „Matematyka · maj 2024” zamiast kodu arkusza. */
export function ckeSheetLabel(subjectId: SubjectId, year: number): string {
  return `${SUBJECT[subjectId]} · ${ckeMonth(year)} ${year}`;
}
