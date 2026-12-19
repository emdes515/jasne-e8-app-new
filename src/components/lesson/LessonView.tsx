'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flame } from 'lucide-react';
import { type SessionCompletionSummary, useAppState } from '../../context/AppStateContext';
import {
  contentRegistry,
  SUBJECT_CHAPTERS,
  useContentRegistryVersion,
} from '../../services/content/contentRegistry';
import { buildLessonTaskContext } from '../../lib/lessonChat';
import { BentoTheoryTabs } from './BentoTheoryTabs';
import { TaskRunner } from './TaskRunner';
import { LessonSummaryModal, type NextMissionInfo } from './LessonSummaryModal';
import { LessonTutorBubble } from './LessonTutorBubble';
import { LessonTutorChatSheet } from './LessonTutorChatSheet';
import { useLessonChatAccess } from './useLessonChatAccess';
import { COMBO_TIMEOUT_MS, getComboMultiplier, isComboExpired } from '../../lib/gamification';
import { SPRING_BOUNCY } from '../../lib/motionPresets';
import { triggerHaptic } from '../../lib/haptics';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import type { OpenGamesHandler } from '../layout/gameNavigation';

export interface LessonViewProps {
  onOpenGames?: OpenGamesHandler;
}

const COMBO_PILL_MIN_STREAK = 2;
const COMBO_PILL_MAX_TIER = 4;

/**
 * Pigułka serii poprawnych odpowiedzi w sesji lekcji: `Seria x2`, `x3`, `x4+`.
 * Korzysta z `session.comboCount` (zeruje się po błędzie, wygasa po 90 s bez odpowiedzi).
 */
function LessonComboStreakPill({
  count,
  lastAnsweredAt,
}: {
  count: number;
  lastAnsweredAt: number | null;
}) {
  const prefersReduced = useHydrationSafeReducedMotion();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (count < COMBO_PILL_MIN_STREAK) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [count]);

  const expired = isComboExpired(lastAnsweredAt, nowMs, false);
  const streak = expired ? 0 : count;
  const visible = streak >= COMBO_PILL_MIN_STREAK;
  const tier = Math.min(streak, COMBO_PILL_MAX_TIER);
  const multiplier = getComboMultiplier(streak);
  const remainingPct =
    visible && lastAnsweredAt
      ? Math.max(0, Math.min(100, Math.round(((COMBO_TIMEOUT_MS - (nowMs - lastAnsweredAt)) / COMBO_TIMEOUT_MS) * 100)))
      : 0;
  const label = `Seria x${tier}${streak > COMBO_PILL_MAX_TIER - 1 ? '+' : ''}`;
  const hot = streak >= 3;

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          key={`combo-streak-${tier}`}
          role="status"
          aria-label={`${label}${multiplier > 1 ? `, mnożnik XP x${multiplier.toFixed(1)}` : ''}`}
          initial={prefersReduced ? false : { scale: 0.55, rotate: -8, opacity: 0, y: 6 }}
          animate={{ scale: 1, rotate: 0, opacity: 1, y: 0 }}
          exit={prefersReduced ? { opacity: 0 } : { scale: 0.7, opacity: 0, y: 4 }}
          transition={prefersReduced ? { duration: 0.12 } : SPRING_BOUNCY}
          style={{
            boxShadow: hot
              ? '0 2px 0 0 color-mix(in srgb, var(--combo-fire) 55%, black), 0 0 14px 0 color-mix(in srgb, var(--combo-fire) 38%, transparent)'
              : '0 2px 0 0 color-mix(in srgb, var(--combo-fire) 55%, black)',
          }}
          className="relative mb-[2px] sm:mb-[3px] inline-flex max-w-full min-h-7 sm:min-h-8 items-center gap-1 sm:gap-1.5 overflow-hidden rounded-full border border-[var(--combo-fire)] bg-[var(--bg-elevated)] px-2 sm:px-3 py-0.5 sm:py-1 font-display text-[11px] sm:text-xs font-extrabold tabular-nums text-[var(--combo-fire)]"
        >
          <motion.span
            aria-hidden="true"
            className="inline-flex"
            animate={hot && !prefersReduced ? { scale: [1, 1.18, 1], rotate: [0, -6, 4, 0] } : { scale: 1 }}
            transition={hot && !prefersReduced ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
          >
            <Flame className="h-3.5 w-3.5 fill-current" />
          </motion.span>
          <span className="whitespace-nowrap">{label}</span>
          {multiplier > 1 && (
            <span className="whitespace-nowrap rounded-full bg-[var(--combo-fire)]/15 px-1 sm:px-1.5 text-[10px] sm:text-[11px] leading-4 sm:leading-5">
              XP x{multiplier.toFixed(1)}
            </span>
          )}
          {remainingPct > 0 && (
            <span
              aria-hidden="true"
              className="absolute inset-x-2.5 sm:inset-x-3 bottom-[2px] sm:bottom-[3px] h-[2px] overflow-hidden rounded-full bg-[var(--combo-fire)]/20"
            >
              <span
                className="block h-full rounded-full bg-[var(--combo-fire)] transition-[width] duration-500 ease-linear"
                style={{ width: `${remainingPct}%` }}
              />
            </span>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Następna lekcja w kolejności ścieżki przedmiotu po ukończonej lekcji lub powtórce lekcji.
 * Gdy kolejny dział jest zamknięty, wskazuje pierwszą pominiętą lekcję, która go odblokuje.
 * Misje ratunkowe i powtórki bez przypisanej lekcji nie mają „następnej misji”.
 */
function resolveNextMission(
  summary: SessionCompletionSummary,
  completedLessonIds: readonly string[],
  isLessonSequenceLocked: (lessonId: string) => boolean
): NextMissionInfo | undefined {
  const completedLessonId = summary.source === 'lesson' ? summary.contentId : summary.reviewLessonId;
  if (!completedLessonId) return undefined;
  const completed = contentRegistry.getLessonById(completedLessonId);
  if (!completed) return undefined;
  const lessons = contentRegistry.getLessonsForSubject(completed.subjectId);
  const index = lessons.findIndex((lesson) => lesson.id === completed.id);
  const following = index >= 0 ? lessons[index + 1] : undefined;
  const next = following && isLessonSequenceLocked(following.id)
    ? lessons.find((lesson) => !completedLessonIds.includes(lesson.id) && !isLessonSequenceLocked(lesson.id))
    : following;
  if (!next) return undefined;
  return {
    lessonId: next.id,
    nodeNumber: next.nodeNumber,
    title: next.title,
    chapterTitle: next.chapterTitle,
  };
}

export function LessonView({ onOpenGames }: LessonViewProps = {}) {
  const {
    state,
    lessonViewStage,
    isLessonSequenceLocked,
    selectedLessonId,
    closeLessonTheory,
    openLessonTheory,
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
              Ta lekcja się nie wczytała
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Wróć do mapy i otwórz ją jeszcze raz.
            </p>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                closeLessonTheory();
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] px-4 text-sm font-extrabold font-display text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)] cursor-pointer select-none touch-manipulation transition-[transform,box-shadow] duration-100 motion-reduce:transition-none motion-safe:active:translate-y-[1px] motion-safe:active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
            >
              Wróć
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
      <div className="-mx-3.5 px-3 sm:mx-0 sm:px-0 space-y-3 sm:space-y-4">
        <TaskRunner
          key={state.activeSession?.sessionId}
          hudAccessory={
            session ? (
              <LessonComboStreakPill
                count={session.comboCount}
                lastAnsweredAt={session.lastAnsweredAt}
              />
            ) : null
          }
        />
        {session && currentTask && currentTaskSessionKey && (
          <>
            <LessonTutorBubble
              subtitle="Podpowie, od czego zacząć"
              ariaLabel="Zapytaj Lumi o to zadanie"
              onOpen={() => {
                playSound('tap');
                triggerHaptic('tap');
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
                'Wypisz, co już wiesz z treści, i sprawdź, o co pyta polecenie.'
              }
            />
          </>
        )}
      </div>
    );
  }

  if (lessonViewStage === 'summary' && lastSessionSummary) {
    return (
      <LessonSummaryModal
        summary={lastSessionSummary}
        onOpenGames={onOpenGames}
        nextMission={resolveNextMission(
          lastSessionSummary,
          state.completedLessonIds,
          isLessonSequenceLocked
        )}
        onStartNextMission={(lessonId) => openLessonTheory(lessonId)}
      />
    );
  }

  return null;
}
