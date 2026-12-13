'use client';

// src/components/games/engines/ErrorHuntEngine.tsx
// Dyktando błędów: krótki tekst z błędami ortograficznymi, uczeń klika błędne wyrazy
// i od razu widzi poprawkę z regułą. Pomyłka (klik w poprawny wyraz) resetuje tylko combo.
// Bez limitu czasu (tryb „bez presji”). Wyrazy to zwykłe przyciski: Tab + Enter/Spacja.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { ErrorHuntConfig } from '../../../types/games';
import type { GameEngineRoundController } from './GameEngineHost';
import { TactileButton } from '../../ui/TactileButton';

type HuntText = ErrorHuntConfig['texts'][number];
type HuntToken = HuntText['tokens'][number];

const WRONG_FLASH_MS = 900;

export function countErrors(texts: ReadonlyArray<HuntText>): number {
  return texts.reduce((sum, t) => sum + t.tokens.filter((tok) => tok.error).length, 0);
}

/** Wynik kliknięcia wyrazu: trafienie (błąd znaleziony) albo pudło. */
export function evaluateWordClick(text: HuntText, tokenId: string): 'hit' | 'miss' | null {
  const token = text.tokens.find((t) => t.id === tokenId);
  if (!token) return null;
  return token.error ? 'hit' : 'miss';
}

export interface ErrorHuntEngineProps {
  config: ErrorHuntConfig;
  controller: GameEngineRoundController;
  roundKey?: number;
}

export function ErrorHuntEngine({ config, controller }: ErrorHuntEngineProps) {
  const [textIndex, setTextIndex] = useState(0);
  const [found, setFound] = useState<ReadonlySet<string>>(new Set());
  const [flashId, setFlashId] = useState<string | null>(null);
  const [lastHit, setLastHit] = useState<{ wrong: string; correct: string; rule: string } | null>(null);
  const totalFoundRef = useRef(0);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalErrors = countErrors(config.texts);

  const text = config.texts[textIndex];
  const errorsInText = text ? text.tokens.filter((t) => t.error).length : 0;
  const textDone = found.size >= errorsInText;

  useEffect(() => {
    controller.onProgress(0, totalErrors);
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [controller, totalErrors]);

  const handleWord = useCallback(
    (token: HuntToken) => {
      if (!text || found.has(token.id) || flashId) return;
      if (evaluateWordClick(text, token.id) === 'hit' && token.error) {
        setFound((prev) => new Set(prev).add(token.id));
        setLastHit({ wrong: token.text, correct: token.error.correct, rule: token.error.rule });
        totalFoundRef.current += 1;
        controller.onMoveCorrect();
        controller.onProgress(totalFoundRef.current, totalErrors);
        return;
      }
      setFlashId(token.id);
      controller.onMoveWrong(`„${token.text}” jest napisane poprawnie. Szukaj dalej.`);
      flashTimerRef.current = setTimeout(() => setFlashId(null), WRONG_FLASH_MS);
    },
    [controller, flashId, found, text, totalErrors]
  );

  const handleNext = useCallback(() => {
    if (textIndex + 1 >= config.texts.length) {
      controller.onFinish();
      return;
    }
    setTextIndex((i) => i + 1);
    setFound(new Set());
    setLastHit(null);
  }, [config.texts.length, controller, textIndex]);

  if (!text) return null;
  const isLast = textIndex + 1 >= config.texts.length;

  return (
    <div className="space-y-3">
      <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
        Tekst {textIndex + 1} z {config.texts.length} · znaleziono {found.size} z {errorsInText} błędów
      </p>
      <p className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-lg leading-10 text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)]">
        {text.tokens.map((token) => {
          const isFound = found.has(token.id);
          return (
            <React.Fragment key={token.id}>
              <button
                type="button"
                disabled={isFound}
                onClick={() => handleWord(token)}
                aria-label={isFound && token.error ? `${token.error.correct}, poprawiono błąd` : undefined}
                className={`rounded-md px-1 py-0.5 transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--accent-text)] ${
                  isFound
                    ? 'bg-[var(--accent-primary)] font-bold text-[var(--on-accent)]'
                    : flashId === token.id
                      ? 'bg-[var(--bg-elevated)] underline decoration-wavy decoration-[var(--combo-fire)]'
                      : 'cursor-pointer hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {isFound && token.error ? token.error.correct : token.text}
                {isFound && <Check aria-hidden="true" className="ml-1 inline size-3.5" />}
              </button>{' '}
            </React.Fragment>
          );
        })}
      </p>
      <div role="status" className="min-h-[3.5rem] text-sm text-[var(--text-secondary)]">
        {lastHit ? (
          <>
            <strong className="text-[var(--text-primary)]">
              {lastHit.wrong} → {lastHit.correct}
            </strong>
            . {lastHit.rule}
          </>
        ) : (
          'Kliknij wyrazy, które są napisane błędnie.'
        )}
      </div>
      {textDone && (
        <TactileButton fullWidth onClick={handleNext}>
          {isLast ? 'Zakończ rundę' : 'Dalej'}
        </TactileButton>
      )}
    </div>
  );
}
