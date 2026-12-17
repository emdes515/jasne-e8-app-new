import { isLessonFreeToOpen } from '../../context/AppStateContext';

interface ResumeOrOpenLessonArgs {
  lessonId: string;
  hearts: number;
  hasPausedTasks: boolean;
  hasPausedTheory: boolean;
  lessonCompleted: boolean;
  openLessonTheory: (lessonId?: string, review?: boolean) => void;
  startLessonTasks: (lessonId?: string) => boolean;
}

/**
 * Deep-link do zalecanej lekcji: przy zerze serc pokazuje teorię tylko dla
 * lekcji darmowych (isLessonFreeToOpen, w tym QA_UNLOCK_ALL_TASKS), wznawia
 * zapisane zadania, w pozostałych przypadkach otwiera teorię lekcji.
 */
export function resumeOrOpenLesson({
  lessonId,
  hearts,
  hasPausedTasks,
  hasPausedTheory,
  lessonCompleted,
  openLessonTheory,
  startLessonTasks,
}: ResumeOrOpenLessonArgs): void {
  if (hearts <= 0 && !isLessonFreeToOpen(lessonId)) {
    openLessonTheory(lessonId, lessonCompleted);
  } else if (hasPausedTasks && !hasPausedTheory) {
    startLessonTasks(lessonId);
  } else {
    openLessonTheory(lessonId, lessonCompleted);
  }
}
