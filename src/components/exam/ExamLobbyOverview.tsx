'use client';

import { useEffect, useState } from 'react';
import { useAppState } from '../../context/AppStateContext';
import { resolveExamDateIso } from '../../services/content/liveOpsService';
import type { ChapterDescriptor } from '../../services/content/contentRegistry';
import type { RemoteCkeSheet } from '../../types/contentPacks';
import type { TaskDefinition } from '../../types/domain';
import { ExamCountdownCard } from './ExamCountdownCard';
import { ExamPredictorCard } from './ExamPredictorCard';

export interface ExamLobbyOverviewProps {
  taskPool: readonly TaskDefinition[];
  chapters: readonly ChapterDescriptor[];
  fullSheets: readonly RemoteCkeSheet[];
  onChooseMiniExam: () => void;
  onChooseFullSheet: () => void;
}

export function ExamLobbyOverview({
  taskPool,
  chapters,
  fullSheets,
  onChooseMiniExam,
  onChooseFullSheet,
}: ExamLobbyOverviewProps) {
  const { state } = useAppState();
  const [examDateIso, setExamDateIso] = useState<string | undefined>(undefined);
  const isMath = state.activeSubject === 'math';

  useEffect(() => {
    let active = true;
    void resolveExamDateIso().then((iso) => {
      if (active) setExamDateIso(iso);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      className={`grid gap-4 xl:gap-5 ${
        isMath ? 'xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]' : ''
      }`}
    >
      <ExamCountdownCard
        variant="lobby"
        subjectId={state.activeSubject}
        examDateIso={examDateIso}
      />
      {isMath && (
        <ExamPredictorCard
          taskPool={taskPool}
          chapters={chapters}
          fullSheets={fullSheets}
          onChooseMiniExam={onChooseMiniExam}
          onChooseFullSheet={onChooseFullSheet}
        />
      )}
    </div>
  );
}
