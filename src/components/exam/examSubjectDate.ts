import { chooseExamDateIso } from '../../services/content/liveOpsService';
import type { SubjectId } from '../../types/domain';

/** Krótka etykieta egzaminu dla zegara w widoku Start. */
export const EXAM_COMPACT_LABEL: Record<SubjectId, string> = {
  math: 'E8 Matematyka',
  polish: 'E8 Polski',
  english: 'E8 Angielski',
};

export const EXAM_SUBJECT_NAME: Record<SubjectId, string> = {
  math: 'Matematyka',
  polish: 'Język polski',
  english: 'Język angielski',
};

export const EXAM_SUBJECT_GENITIVE: Record<SubjectId, string> = {
  math: 'matematyki',
  polish: 'języka polskiego',
  english: 'języka angielskiego',
};

/**
 * Egzaminy E8 odbywają się przez trzy kolejne dni (zob. `E8_SCHEDULE`):
 * polski, matematyka, język obcy. Data z Remote Config i LiveOps dotyczy matematyki.
 */
const DAYS_FROM_MATH_EXAM: Record<SubjectId, number> = {
  polish: -1,
  math: 0,
  english: 1,
};

/** Termin egzaminu z przedmiotu, wyliczony względem terminu matematyki. */
export function getSubjectExamDateIso(
  subjectId: SubjectId,
  mathExamDateIso?: string | null,
): string {
  const mathIso = chooseExamDateIso(mathExamDateIso, null);
  const offset = DAYS_FROM_MATH_EXAM[subjectId];
  if (offset === 0) return mathIso;

  const [datePart] = mathIso.split('T');
  const shifted = new Date(`${datePart}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + offset);
  // Zmieniamy tylko dzień, godzina i strefa zostają bez zmian.
  return `${shifted.toISOString().slice(0, 10)}${mathIso.slice(datePart.length)}`;
}
