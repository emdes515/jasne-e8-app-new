'use client';

// src/components/games/engines/ErrorHuntEngine.tsx
// Dyktando błędów / Error Hunt: krótki tekst z błędami, uczeń dotyka błędnych wyrazów
// i od razu widzi poprawkę z regułą. Tryb `punctuation`: dotyka wyrazu, PO którym brakuje znaku
// interpunkcyjnego albo stoi on niepotrzebnie (cały wyraz to duży, 44 px cel dotyku). Pomyłka (klik w poprawny wyraz) resetuje tylko combo.
// Bez limitu czasu (tryb „bez presji”). Wyrazy to zwykłe przyciski: Tab + Enter/Spacja.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { ErrorHuntConfig } from '../../../types/games';
import type { GameEngineRoundController } from './gameEngineTypes';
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
  const punct = config.mode === 'punctuation';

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
      controller.onMoveWrong(punct
          ? `Po „${token.text}” interpunkcja jest poprawna. Szukaj dalej.`
          : `„${token.text}” jest napisane poprawnie. Szukaj dalej.`);
      flashTimerRef.current = setTimeout(() => setFlashId(null), WRONG_FLASH_MS);
    },
    [controller, flashId, found, punct, text, totalErrors]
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
    <div className="min-w-0 space-y-3">
      <p className="text-xs font-bold uppercase leading-snug tracking-wide text-[var(--text-secondary)]">
        Tekst {textIndex + 1} z {config.texts.length} · znaleziono {found.size} z {errorsInText} błędów
      </p>
      <p lang={config.lang} className={`min-w-0 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-base text-[var(--text-primary)] shadow-[0_3px_0_0_var(--border-3d-edge)] [overflow-wrap:anywhere] sm:p-4 sm:text-lg ${punct ? 'leading-[3rem]' : 'leading-10'}`}>
        {text.tokens.map((token) => {
          const isFound = found.has(token.id);
          return (
            <React.Fragment key={token.id}>
              <button
                type="button"
                disabled={isFound}
                onClick={() => handleWord(token)}
                aria-label={
                  isFound && token.error
                    ? `${token.error.correct}, poprawiono ${punct ? 'interpunkcję' : 'błąd'}`
                    : punct
                      ? `${token.text}, sprawdź interpunkcję po tym wyrazie`
                      : undefined
                }
                className={`touch-manipulation select-none rounded-md transition-[background-color,box-shadow,transform] duration-100 ${punct ? 'inline-flex min-h-11 min-w-8 items-center justify-center px-1.5' : 'px-1 py-0.5'} motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
                  isFound
                    ? 'bg-[var(--accent-primary)] font-bold text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                    : flashId === token.id
                      ? 'bg-[var(--danger)]/12 underline decoration-wavy decoration-[var(--combo-fire)] shadow-[0_2px_0_0_var(--danger-edge)]'
                      : 'cursor-pointer hover:bg-[var(--bg-elevated)] hover:shadow-[0_2px_0_0_var(--border-3d-edge)] active:translate-y-px active:shadow-none'
                }`}
              >
                {isFound && token.error ? token.error.correct : token.text}
                {isFound && <Check aria-hidden="true" className="ml-1 inline size-3.5" />}
              </button>{' '}
            </React.Fragment>
          );
        })}
      </p>
      <div role="status" className="min-h-[3.5rem] text-sm leading-relaxed text-[var(--text-secondary)] [overflow-wrap:anywhere]">
        {lastHit ? (
          <>
            <strong className="text-[var(--text-primary)]">
              {lastHit.wrong} → {lastHit.correct}
            </strong>
            . {lastHit.rule}
          </>
        ) : (
          punct
          ? 'Dotknij wyrazu, po którym brakuje znaku interpunkcyjnego albo stoi on niepotrzebnie.'
          : 'Kliknij wyrazy, które są napisane błędnie.'
        )}
      </div>
      {textDone && (
        <TactileButton fullWidth className="touch-manipulation" onClick={handleNext}>
          {isLast ? 'Zakończ rundę' : 'Dalej'}
        </TactileButton>
      )}
    </div>
  );
}
