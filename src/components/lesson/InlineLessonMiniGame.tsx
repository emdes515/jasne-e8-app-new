'use client';

// src/components/lesson/InlineLessonMiniGame.tsx
// Krótka rozgrzewka (30–45 s) wpleciona w ostatnią kartę teorii. Zastępuje
// puste przejście do zadań: uczeń łączy pary dopasowane do działu lekcji,
// bez utraty serc i bez presji czasu.

import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Gamepad2, RotateCcw } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { GameRoundResult } from '../../types/games';
import type { LessonDefinition } from '../../types/domain';
import { selectLessonMiniGame } from '../../data/lessonMiniGames';
import { GameEngineHost } from '../games/engines/GameEngineHost';
import { TactileButton } from '../ui/TactileButton';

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

  if (!preset) return null;

  const handleComplete = (result: GameRoundResult) => {
    recordGameResult(result);
    // Zostajemy w 'playing': host sam pokazuje podsumowanie, a „done” ustawia dopiero onExit.
    completedRef.current = true;
    onFinished?.(result);
  };

  if (status === 'playing') {
    return (
      <GameEngineHost
        gameId={preset.id}
        chapterId={preset.chapterId}
        name={preset.title}
        engineType={preset.engineType}
        config={preset.config}
        onComplete={handleComplete}
        exitLabel="Dalej"
        onExit={() => setStatus(completedRef.current ? 'done' : 'idle')}
      />
    );
  }

  if (status === 'done') {
    return (
      <section className="study-panel p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--success)]/12 text-[var(--success)]">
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
              Świetnie — teraz zastosuj to samo w zadaniach CKE. Rozgrzewka nie zabiera serc.
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={() => {
              playSound('tap');
              setStatus('playing');
            }}
          >
            <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
            <span>Zagraj ponownie</span>
          </TactileButton>
          <span className="text-xs text-[var(--text-secondary)]">
            Zadania czekają poniżej.
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="study-panel p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-primary)]/12 text-[var(--accent-text)]">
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
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <TactileButton
          variant="secondary"
          size="sm"
          onClick={() => {
            playSound('tap');
            setStatus('playing');
          }}
        >
          <Gamepad2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Zagraj teraz</span>
        </TactileButton>
        <span className="text-xs text-[var(--text-secondary)]">
          Możesz też od razu przejść do zadań.
        </span>
      </div>
    </section>
  );
}
