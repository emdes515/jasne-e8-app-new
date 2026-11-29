'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Timer,
  Coins,
  FileText,
  Play,
  History,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { contentRegistry, useSubjectContent } from '../../services/content/contentRegistry';
import { ExamAttemptRecord, SubjectId, TaskDefinition } from '../../types/domain';
import { ckeMonth, ckeSheetLabel } from '../../lib/ckeLabel';
import type { CkePaper, CkePaperInfo } from '../../lib/ckePaper';
import { CkePaperView } from './CkePaperView';
import {
  STAGGER_CONTAINER_VARIANTS,
  STAGGER_ITEM_VARIANTS,
} from '../../lib/motionPresets';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import { SessionTransitionLoader } from '../ui/BulbLoadingScreen';
import { ExamRunnerView } from './ExamRunnerView';
import {
  ExamSummaryView,
  ExamTaskEvaluationDetail,
} from './ExamSummaryView';

const SUBJECT_LABEL: Record<SubjectId, string> = {
  math: 'Matematyka',
  polish: 'Język polski',
  english: 'Język angielski',
};

function pluralPl(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (abs === 1) return `${count} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} ${few}`;
  }
  return `${count} ${many}`;
}

export function ExamLobbyView({ onRunningChange }: { onRunningChange: (running: boolean) => void }) {
  const { state, playSound } = useAppState();
  useSubjectContent(state.activeSubject);
  const [papers, setPapers] = useState<CkePaperInfo[] | null>(null);
  const [paperError, setPaperError] = useState(false);
  const [activePaper, setActivePaper] = useState<CkePaper | null>(null);
  const sheets = (papers ?? []).filter((paper) => paper.subject === state.activeSubject);
  const [examMode, setExamMode] = useState<'lobby' | 'running' | 'summary'>(
    'lobby'
  );
  const [startingExam, setStartingExam] = useState(false);
  const [activeExamConfig, setActiveExamConfig] = useState<{
    title: string;
    subtitle: string;
    tasks: TaskDefinition[];
    durationMinutes: number;
  } | null>(null);
  const [lastRecord, setLastRecord] = useState<ExamAttemptRecord | null>(null);
  const [lastDetails, setLastDetails] = useState<ExamTaskEvaluationDetail[]>(
    []
  );

  const subjectLabel = SUBJECT_LABEL[state.activeSubject];

  function startMiniExam() {
    const miniTasks = contentRegistry.getMiniExamTasksForSubject(state.activeSubject);
    setActiveExamConfig({
      title: `Miniarkusz · ${subjectLabel} E8`,
      subtitle: `${miniTasks.length} zadań · 15 minut · bez utraty serc`,
      tasks: miniTasks,
      durationMinutes: 15,
    });
    playSound('tap');
    setStartingExam(true);
  }

  useEffect(() => {
    fetch('/cke/index.json')
      .then((res) => (res.ok ? (res.json() as Promise<CkePaperInfo[]>) : Promise.reject(new Error(String(res.status)))))
      .then(setPapers)
      .catch(() => setPaperError(true));
  }, []);

  async function startCkePaper(info: CkePaperInfo) {
    playSound('tap');
    try {
      const res = await fetch(`/cke/${info.id}/karta.json`);
      if (!res.ok) throw new Error(String(res.status));
      setActivePaper((await res.json()) as CkePaper);
      window.scrollTo(0, 0);
    } catch {
      setPaperError(true);
    }
  }

  useEffect(() => {
    onRunningChange(examMode === 'running' || activePaper !== null);
    return () => onRunningChange(false);
  }, [examMode, activePaper, onRunningChange]);

  if (activePaper) {
    return <CkePaperView paper={activePaper} onExit={() => setActivePaper(null)} onDone={() => setActivePaper(null)} />;
  }

  if (examMode === 'running') {
    return (
      <ExamRunnerView
        title={activeExamConfig?.title ?? `Miniarkusz · ${subjectLabel} E8`}
        tasks={activeExamConfig?.tasks}
        durationMinutes={activeExamConfig?.durationMinutes}
        onAbortExam={() => setExamMode('lobby')}
        onFinishExam={(rec, det) => {
          setLastRecord(rec);
          setLastDetails(det);
          setExamMode('summary');
        }}
      />
    );
  }

  if (examMode === 'summary' && lastRecord) {
    return (
      <ExamSummaryView
        record={lastRecord}
        details={lastDetails}
        onBackToLobby={() => setExamMode('lobby')}
        onRetryExam={() => {
          playSound('tap');
          setExamMode('running');
        }}
      />
    );
  }

  return (
    <>
      <AnimatePresence>
        {startingExam && (
          <SessionTransitionLoader
            key="exam-transition-loader"
            mode="exam"
            title={activeExamConfig?.title ?? `Miniarkusz · ${subjectLabel} E8`}
            subtitle={activeExamConfig?.subtitle ?? '5 zadań · 15 minut · bez utraty serc'}
            onDone={() => {
              setStartingExam(false);
              setExamMode('running');
            }}
          />
        )}
      </AnimatePresence>

      <motion.div
        variants={STAGGER_CONTAINER_VARIANTS}
        initial={false}
        animate="visible"
        className="space-y-5"
      >
      {/* Top Header with Focused Lumi */}
      <motion.section
        variants={STAGGER_ITEM_VARIANTS}
        className="study-panel p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5"
      >
        <LumiMascot mood="focused" loadout={state.loadout} size="md" />
        <div className="text-center sm:text-left">
          <h1 className="page-heading">
            Egzamin
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
            Rozwiąż zadania na czas. Arkusz nie zużywa serc. Podpowiedzi i wzory są w nim wyłączone.
          </p>
        </div>
      </motion.section>

      {/* 2 Exam Cards: Mini-Arkusz & Oficjalne Arkusze CKE */}
      <motion.section
        variants={STAGGER_ITEM_VARIANTS}
        className="space-y-4"
      >
        {/* Card 1: Miniarkusz (ACTIVE) */}
        <div className="sheet flex flex-col">
          <div className="sheet-head">
            <div>
              <h2 className="text-xl font-extrabold font-display text-[var(--text-primary)]">
                Miniarkusz
              </h2>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                {subjectLabel}
              </p>
            </div>
            <Timer className="w-5 h-5 shrink-0 text-[var(--text-primary)]" />
          </div>
          <div className="sheet-body flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                <span>5 zadań</span>
                <span aria-hidden="true">·</span>
                <span>15 minut</span>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--accent-text)]">+40 monet</span>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--success)]">Bez utraty serc</span>
              </div>

              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                Cztery zadania zamknięte lub liczbowe i jedno otwarte. Po oddaniu zobaczysz wynik i rozwiązania.
              </p>
            </div>

            <TactileButton
              variant="primary"
              size="lg"
              className="w-full sm:w-auto shrink-0"
              disabled={contentRegistry.getMiniExamTasksForSubject(state.activeSubject).length === 0}
              onClick={startMiniExam}
            >
              <Play className="w-5 h-5" />
              <span>Rozpocznij miniarkusz</span>
            </TactileButton>
          </div>
        </div>

        {/* Card 2: Oficjalne Arkusze CKE z Firebase */}
        <div className="sheet flex flex-col">
          <div className="sheet-head">
            <div>
              <h2 className="text-xl font-extrabold font-display text-[var(--text-primary)]">
                Oficjalne arkusze E8
              </h2>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Arkusze CKE · {subjectLabel}
                {sheets.length > 0
                  ? ` · ${pluralPl(sheets.length, 'arkusz', 'arkusze', 'arkuszy')}`
                  : ''}
              </p>
            </div>
            <FileText className="w-5 h-5 shrink-0 text-[var(--text-primary)]" />
          </div>
          {sheets.length === 0 ? (
            <div className="sheet-body">
              <p className="text-sm text-[var(--text-secondary)]">
                {paperError ? 'Nie udało się pobrać arkuszy. Sprawdź połączenie i odśwież stronę.' : 'Ładuję arkusze…'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {paperError && <p className="px-4 py-3 text-sm text-[var(--danger-text)]">Nie udało się otworzyć arkusza. Spróbuj ponownie.</p>}
              {sheets.map((sheet) => (
                <div key={sheet.id} className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0">
                    <p className="text-base font-extrabold">{ckeMonth(sheet.year)} {sheet.year}</p>
                    <p className="mt-0.5 text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                      {pluralPl(sheet.tasks, 'zadanie', 'zadania', 'zadań')} · {sheet.minutes} min · {sheet.maxPoints} pkt
                      {sheet.subject === 'english' && (sheet.audio ? ' · z nagraniem' : ' · bez nagrania')}
                    </p>
                  </div>
                  <TactileButton variant="secondary" size="sm" className="shrink-0" aria-label={`Otwórz arkusz: ${ckeSheetLabel(sheet.subject, sheet.year)}`} onClick={() => void startCkePaper(sheet)}>
                    <Play className="w-3.5 h-3.5" />
                    <span>Otwórz</span>
                  </TactileButton>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.section>

      {/* Recent Mini-Exam Attempts History */}
      <motion.section
        variants={STAGGER_ITEM_VARIANTS}
        className="study-panel p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--text-primary)]" />
          <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
            Historia podejść ({state.examHistory.length})
          </h2>
        </div>

        {state.examHistory.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)] py-2">
            Wynik pojawi się tutaj po oddaniu pierwszego arkusza.
          </p>
        ) : (
          <div className="rounded-md border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
            {state.examHistory.map((att) => (
              <div
                key={att.id}
                className="p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                    {att.title ?? `Arkusz · ${SUBJECT_LABEL[att.subjectId]}`}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                    Dzień: {att.playerDay} • Punkty CKE: {att.pointsEarned}/
                    {att.pointsMax}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="text-xs font-bold text-[var(--accent-text)]">
                    +{att.xpEarned} XP
                  </span>
                  {att.coinsEarned > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-text)]">
                      <Coins className="w-3.5 h-3.5" />+{att.coinsEarned}
                    </span>
                  )}
                  <span
                    className={`px-3 py-1 rounded-md font-extrabold font-display text-sm ${
                      att.scorePercent >= 80
                        ? 'bg-[var(--success)]/15 text-[var(--success)] border border-[var(--success)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    {att.scorePercent}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.section>
      </motion.div>
    </>
  );
}
