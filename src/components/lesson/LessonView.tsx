'use client';

import React, { useState } from 'react';
import { useAppState } from '../../context/AppStateContext';
import {
  contentRegistry,
  SUBJECT_CHAPTERS,
  useContentRegistryVersion,
} from '../../services/content/contentRegistry';
import { buildLessonTaskContext } from '../../lib/lessonChat';
import { BentoTheoryTabs } from './BentoTheoryTabs';
import { TaskRunner } from './TaskRunner';
import { LessonSummaryModal } from './LessonSummaryModal';
import { LessonTutorBubble } from './LessonTutorBubble';
import { LessonTutorChatSheet } from './LessonTutorChatSheet';
import { useLessonChatAccess } from './useLessonChatAccess';
import type { OpenGamesHandler } from '../layout/gameNavigation';

export interface LessonViewProps {
  onOpenGames?: OpenGamesHandler;
}

export function LessonView({ onOpenGames }: LessonViewProps = {}) {
  const {
    state,
    lessonViewStage,
    selectedLessonId,
    closeLessonTheory,
    saveTheoryCard,
    startLessonTasks,
    lastSessionSummary,
    playSound,
  } = useAppState();
  const [openTutorTaskKey, setOpenTutorTaskKey] = useState<string | null>(null);
  const tutorAccess = useLessonChatAccess();

  useContentRegistryVersion();

  if (lessonViewStage === 'theory') {
    const lesson = contentRegistry.getLessonById(selectedLessonId);
    if (!lesson) {
      return (
        <div className="mx-auto max-w-md py-8">
          <div className="study-panel p-6 text-center space-y-3">
            <h1 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
              Nie udało się wczytać tej lekcji
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Wróć do ścieżki nauki i wybierz temat ponownie.
            </p>
            <button
              type="button"
              onClick={() => closeLessonTheory()}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--on-accent)] cursor-pointer"
            >
              Wróć do nauki
            </button>
          </div>
        </div>
      );
    }
    return (
      <BentoTheoryTabs
        key={lesson.id}
        lesson={lesson}
        savedCard={state.theoryCards?.[lesson.id]}
        review={state.openTheory?.review ?? false}
        tutorAccess={tutorAccess}
        onCardChange={(cardId) => saveTheoryCard(lesson.id, cardId)}
        onClose={closeLessonTheory}
        onStartTasks={() => {
          startLessonTasks(lesson.id);
        }}
      />
    );
  }

  if (lessonViewStage === 'tasks') {
    const session = state.activeSession;
    const currentTaskId = session?.taskIds[session.currentIndex] ?? '';
    const currentTask = currentTaskId ? contentRegistry.getTaskById(currentTaskId) : undefined;
    const lesson = contentRegistry.getLessonById(
      session?.reviewLessonId ?? (session?.source === 'lesson' ? session.contentId : '')
    );
    const chapterMeta =
      currentTask?.chapterId
        ? SUBJECT_CHAPTERS[currentTask.subjectId]?.find(
            (chapter) => chapter.chapterId === currentTask.chapterId
          )
        : undefined;
    const resolvedChapterTitle =
      lesson?.chapterTitle ?? chapterMeta?.title ?? currentTask?.topicTag ?? 'Zadania E8';
    const taskPosition = session
      ? `Zadanie ${session.currentIndex + 1} z ${session.taskIds.length}`
      : 'Zadanie';
    const currentTaskSessionKey =
      session && currentTask ? `${session.sessionId}:${currentTask.id}` : null;

    return (
      <div className="space-y-4">
        <TaskRunner key={state.activeSession?.sessionId} />
        {session && currentTask && currentTaskSessionKey && (
          <>
            <LessonTutorBubble
              subtitle="Wskazówka do zadania"
              ariaLabel="Zapytaj Lumi o to zadanie"
              onOpen={() => {
                playSound('tap');
                setOpenTutorTaskKey(currentTaskSessionKey);
              }}
            />
            <LessonTutorChatSheet
              key={currentTaskSessionKey}
              open={openTutorTaskKey === currentTaskSessionKey}
              onClose={() => setOpenTutorTaskKey(null)}
              context={{
                lessonId: lesson?.id ?? session.contentId,
                chapterTitle: resolvedChapterTitle,
                activeTabTitle: taskPosition,
              }}
              subjectId={currentTask.subjectId}
              stage="tasks"
              taskId={currentTask.id}
              taskContext={buildLessonTaskContext(currentTask, resolvedChapterTitle)}
              {...tutorAccess}
              freeHint={
                currentTask.hints[0] ??
                'Wypisz dane z treści zadania i sprawdź, o co dokładnie pyta polecenie.'
              }
            />
          </>
        )}
      </div>
    );
  }

  if (lessonViewStage === 'summary' && lastSessionSummary) {
    return <LessonSummaryModal summary={lastSessionSummary} onOpenGames={onOpenGames} />;
  }

  return null;
}
