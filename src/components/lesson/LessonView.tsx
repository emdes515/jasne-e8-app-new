'use client';

import React from 'react';
import { useAppState } from '../../context/AppStateContext';
import { contentRegistry, useContentRegistryVersion } from '../../services/content/contentRegistry';
import { BentoTheoryTabs } from './BentoTheoryTabs';
import { LessonSlides } from './LessonSlides';
import { MissingContent } from './MissingContent';
import { TaskRunner } from './TaskRunner';
import { LessonSummaryModal } from './LessonSummaryModal';

export function LessonView() {
  const {
    state,
    lessonViewStage,
    selectedLessonId,
    closeLessonTheory,
    saveTheoryCard,
    startLessonTasks,
    lastSessionSummary,
  } = useAppState();

  useContentRegistryVersion();

  if (lessonViewStage === 'theory') {
    const lesson = contentRegistry.getLessonById(selectedLessonId);
    if (!lesson) return <MissingContent onExit={() => closeLessonTheory()} />;
    if (lesson.slides) {
      return (
        <LessonSlides
          key={lesson.id}
          lesson={lesson}
          slides={lesson.slides}
          savedCard={state.theoryCards?.[lesson.id]}
          review={state.openTheory?.review ?? false}
          onCardChange={(cardId) => saveTheoryCard(lesson.id, cardId)}
          onClose={closeLessonTheory}
          onStartTasks={() => startLessonTasks(lesson.id)}
        />
      );
    }
    return (
      <BentoTheoryTabs
        key={lesson.id}
        lesson={lesson}
        savedCard={state.theoryCards?.[lesson.id]}
        review={state.openTheory?.review ?? false}
        onCardChange={(cardId) => saveTheoryCard(lesson.id, cardId)}
        onClose={closeLessonTheory}
        onStartTasks={() => {
          startLessonTasks(lesson.id);
        }}
      />
    );
  }

  if (lessonViewStage === 'tasks') {
    return <TaskRunner key={state.activeSession?.sessionId} />;
  }

  if (lessonViewStage === 'summary' && lastSessionSummary) {
    return <LessonSummaryModal summary={lastSessionSummary} />;
  }

  return null;
}
