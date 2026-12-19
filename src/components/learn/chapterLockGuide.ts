export interface LockGuideLesson {
  id: string;
  title: string;
}

export interface LockGuideChapter {
  chapterId: string;
  chapterNumber: number;
  title: string;
  lessons: readonly LockGuideLesson[];
}

export interface ChapterLockGuide {
  prerequisiteChapterId: string;
  prerequisiteChapterNumber: number;
  prerequisiteChapterTitle: string;
  remainingCount: number;
  summaryText: string;
  targetLesson: LockGuideLesson | null;
  canOpenMissingLesson: boolean;
  unavailableLabel: 'W przygotowaniu' | null;
}

export interface ResolveChapterLockGuideInput {
  lockedChapterIndex: number;
  chapters: readonly LockGuideChapter[];
  completedLessonIds: readonly string[];
  /** Zwraca true, jeśli lekcja jest otwarta do uruchomienia dla ucznia. */
  isLessonOpen: (lessonId: string) => boolean;
}

export function formatRemainingMissions(count: number): string {
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount === 1) {
    return 'została 1 misja';
  }
  const mod10 = safeCount % 10;
  const mod100 = safeCount % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `zostały ${safeCount} misje`;
  }
  return `zostało ${safeCount} misji`;
}

export function formatLockGuideSummary(
  chapterNumber: number,
  remainingCount: number
): string {
  return `Dokończ Dział ${chapterNumber}: ${formatRemainingMissions(remainingCount)}`;
}

/**
 * Wyznacza dokładnie jedną konkretną zaległość odblokowującą kliknięty dział
 * oraz pierwszą nieukończoną otwartą lekcję z poprzedzającego działu.
 * Jeśli w poprzednich działach nie ma żadnej otwartej lekcji, ukrywa CTA
 * i zwraca etykietę „W przygotowaniu”.
 */
export function resolveChapterLockGuide({
  lockedChapterIndex,
  chapters,
  completedLessonIds,
  isLessonOpen,
}: ResolveChapterLockGuideInput): ChapterLockGuide | null {
  if (lockedChapterIndex <= 0 || lockedChapterIndex >= chapters.length) {
    return null;
  }

  const completedSet = new Set(completedLessonIds);

  for (let i = lockedChapterIndex - 1; i >= 0; i -= 1) {
    const candidate = chapters[i];
    const incompleteLessons = candidate.lessons.filter(
      (lesson) => !completedSet.has(lesson.id)
    );
    if (incompleteLessons.length === 0) continue;

    const firstOpenMissing =
      incompleteLessons.find((lesson) => isLessonOpen(lesson.id)) ?? null;
    if (!firstOpenMissing) continue;

    return {
      prerequisiteChapterId: candidate.chapterId,
      prerequisiteChapterNumber: candidate.chapterNumber,
      prerequisiteChapterTitle: candidate.title,
      remainingCount: incompleteLessons.length,
      summaryText: formatLockGuideSummary(
        candidate.chapterNumber,
        incompleteLessons.length
      ),
      targetLesson: firstOpenMissing,
      canOpenMissingLesson: true,
      unavailableLabel: null,
    };
  }

  let fallbackChapter = chapters[lockedChapterIndex - 1];
  let fallbackRemaining = 0;

  for (let i = lockedChapterIndex - 1; i >= 0; i -= 1) {
    const candidate = chapters[i];
    const incompleteCount = candidate.lessons.filter(
      (lesson) => !completedSet.has(lesson.id)
    ).length;
    if (incompleteCount > 0) {
      fallbackChapter = candidate;
      fallbackRemaining = incompleteCount;
      break;
    }
  }

  return {
    prerequisiteChapterId: fallbackChapter.chapterId,
    prerequisiteChapterNumber: fallbackChapter.chapterNumber,
    prerequisiteChapterTitle: fallbackChapter.title,
    remainingCount: fallbackRemaining,
    summaryText:
      fallbackRemaining > 0
        ? formatLockGuideSummary(fallbackChapter.chapterNumber, fallbackRemaining)
        : `Dział ${fallbackChapter.chapterNumber} nie ma jeszcze otwartych lekcji`,
    targetLesson: null,
    canOpenMissingLesson: false,
    unavailableLabel: 'W przygotowaniu',
  };
}
