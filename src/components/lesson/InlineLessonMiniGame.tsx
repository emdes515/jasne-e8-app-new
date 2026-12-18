'use client';

// src/components/lesson/InlineLessonMiniGame.tsx
// Krótka rozgrzewka (30–45 s) wpleciona w ostatnią kartę teorii. Zastępuje
// puste przejście do zadań: uczeń łączy pary dopasowane do działu lekcji,
// bez utraty serc i bez presji czasu.

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { CheckCircle2, Gamepad2, RotateCcw } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { GameRoundResult } from '../../types/games';
import type { LessonDefinition } from '../../types/domain';
import { selectLessonMiniGame } from '../../data/lessonMiniGames';
import { DeferredCancelContext, DeferredContent, retryableImport } from '../ui/DeferredContent';
import { TactileButton } from '../ui/TactileButton';

const GameEngineHost = dynamic(
  () => retryableImport(() => import('../games/engines/GameEngineHost').then((module) => module.GameEngineHost)),
  { loading: () => <DeferredContent label="Ładowanie rozgrzewki…" /> },
);

interface InlineLessonMiniGameProps {
  lesson: LessonDefinition;
  /** Wywoływane po ukończonej rundzie — rodzic może oznaczyć rozgrzewkę jako zaliczoną. */
  onFinished?: (result: GameRoundResult) => void;
}

type MiniGameStatus = 'idle' | 'playing' | 'done';

export function InlineLessonMiniGame({ lesson, onFinished }: InlineLessonMiniGameProps) {
  const { recordGameResult, playSound } = useAppState();
  const preset = useMemo(() => selectLessonMiniGame(lesson), [lesson]);
  const [status, setStatus] = useState<MiniGameStatus>('idle');
  const completedRef = useRef(false);
  const panelRef = useRef<HTMLElement>(null);
  const restoreFocusRef = useRef(false);

  useLayoutEffect(() => {
    if (status !== 'playing' && restoreFocusRef.current) {
      restoreFocusRef.current = false;
      panelRef.current?.querySelector('button')?.focus({ preventScroll: true });
    }
  }, [status]);

  const exitGame = () => {
    restoreFocusRef.current = true;
    setStatus(completedRef.current ? 'done' : 'idle');
  };

  if (!preset) return null;

  const handleComplete = (result: GameRoundResult) => {
    recordGameResult(result);
    // Zostajemy w 'playing': host sam pokazuje podsumowanie, a „done” ustawia dopiero onExit.
    completedRef.current = true;
    onFinished?.(result);
  };

  const panel = 'w-full min-w-0 rounded-[1.125rem] [overflow-wrap:anywhere] shadow-[0_4px_0_var(--border-3d-edge)]';

  if (status === 'playing') {
    return (
      <div className={`${panel} touch-manipulation`}>
        <DeferredCancelContext.Provider value={exitGame}>
          <GameEngineHost
            gameId={preset.id}
            chapterId={preset.chapterId}
            name={preset.title}
            engineType={preset.engineType}
            config={preset.config}
            onComplete={handleComplete}
            exitLabel="Dalej"
            onExit={exitGame}
          />
        </DeferredCancelContext.Provider>
      </div>
    );
  }

  if (status === 'done') {
    return (
      <section ref={panelRef} className={`${panel} study-panel p-3 min-[390px]:p-4 sm:p-5`}>
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 shadow-[0_3px_0_var(--border-3d-edge)] place-items-center rounded-xl bg-[var(--success)]/12 text-[var(--success)]">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold font-display uppercase tracking-wide text-[var(--success)]">
              Rozgrzewka zaliczona
            </p>
            <h3 className="mt-1 text-base font-extrabold font-display text-[var(--text-primary)]">
              {preset.title}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
              Świetnie, teraz zastosuj to samo w zadaniach CKE. Rozgrzewka nie zabiera serc.
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap">
          <TactileButton
            variant="secondary"
            size="sm" className="w-full min-w-0 max-w-full sm:w-auto"
            onClick={() => {
              playSound('tap');
              setStatus('playing');
            }}
          >
            <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
            <span>Zagraj ponownie</span>
          </TactileButton>
          <span className="text-center text-xs text-[var(--text-secondary)]">
            Zadania czekają poniżej.
          </span>
        </div>
      </section>
    );
  }

  return (
    <section ref={panelRef} className={`${panel} study-panel p-3 min-[390px]:p-4 sm:p-5`}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 shadow-[0_3px_0_var(--border-3d-edge)] place-items-center rounded-xl bg-[var(--accent-primary)]/12 text-[var(--accent-text)]">
          <Gamepad2 className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-extrabold font-display uppercase tracking-wide text-[var(--accent-text)]">
            Rozgrzewka {preset.durationSec} s · bez utraty serc
          </p>
          <h3 className="mt-1 text-base font-extrabold font-display text-[var(--text-primary)]">
            {preset.title}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
            {preset.intro}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap">
        <TactileButton
          variant="secondary"
          size="sm" className="w-full min-w-0 max-w-full sm:w-auto"
          onClick={() => {
            playSound('tap');
            setStatus('playing');
          }}
        >
          <Gamepad2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Zagraj teraz</span>
        </TactileButton>
        <span className="text-center text-xs text-[var(--text-secondary)]">
          Możesz też od razu przejść do zadań.
        </span>
      </div>
    </section>
  );
}
