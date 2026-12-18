'use client';

import React, { useRef, useState } from 'react';
import { Keyboard, Delete } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { clampSelection, insertRawText, wrapOrInsertPair } from '../../lib/mathEditor';

interface SmartMathKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  onSubmit?: () => void;
  variant?: 'math' | 'plain';
}

const MAX_NUMERIC_LENGTH = 28;

/** Wspólna baza klawisza Tactile 3D: lip 3px -> 1px po wciśnięciu, bez opóźnienia dotyku i zaznaczania tekstu. */
const KEY_BASE_CLASS =
  'min-w-0 inline-flex items-center justify-center rounded-xl border-2 font-display font-extrabold tabular-nums select-none touch-manipulation cursor-pointer transition-[border-color,box-shadow,translate] duration-100 ease-out active:translate-y-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] disabled:cursor-not-allowed disabled:opacity-75 disabled:active:translate-y-0';

const KEY_TONE_CLASS = {
  digit:
    'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] hover:border-[var(--text-secondary)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] disabled:active:shadow-[0_3px_0_0_var(--border-3d-edge)]',
  accent:
    'bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] hover:border-[var(--accent-primary)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] disabled:active:shadow-[0_3px_0_0_var(--border-3d-edge)]',
  danger:
    'bg-[var(--danger)] text-[var(--on-danger)] border-[var(--danger-edge)] shadow-[0_3px_0_0_var(--danger-edge)] active:shadow-[0_1px_0_0_var(--danger-edge)] disabled:active:shadow-[0_3px_0_0_var(--danger-edge)]',
} as const;

const E8_SYMBOL_KEYS = [
  { id: 'x', label: 'x', ariaLabel: 'Niewiadoma x' },
  { id: 'y', label: 'y', ariaLabel: 'Niewiadoma y' },
  { id: 'sqrt', label: '√', ariaLabel: 'Pierwiastek kwadratowy' },
  { id: 'sq', label: '²', ariaLabel: 'Do kwadratu' },
  { id: 'cube', label: '³', ariaLabel: 'Do sześcianu' },
  { id: 'pi', label: 'π', ariaLabel: 'Liczba pi' },
  { id: 'pct', label: '%', ariaLabel: 'Procent' },
  { id: 'parens', label: '( )', ariaLabel: 'Nawiasy' },
] as const;

const MATH_MAIN_KEYS = [
  '7', '8', '9', '−',
  '4', '5', '6', ',',
  '1', '2', '3', '/',
  'C', '0', '+', '⌫',
] as const;

const PLAIN_MAIN_KEYS = [
  '7', '8', '9',
  '4', '5', '6',
  '1', '2', '3',
  'C', '0', '⌫',
] as const;

export function SmartMathKeyboard({
  value,
  onChange,
  disabled = false,
  onSubmit,
  variant = 'math',
}: SmartMathKeyboardProps) {
  const { playSound } = useAppState();
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectionRef = useRef<{ start: number; end: number }>({
    start: value.length,
    end: value.length,
  });

  const syncSelection = () => {
    const el = inputRef.current;
    if (!el || (typeof document !== 'undefined' && document.activeElement !== el)) return;
    selectionRef.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
  };

  const restoreCaret = (start: number, end: number) => {
    selectionRef.current = { start, end };
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || useSystemKeyboard) return;
      el.setSelectionRange(start, end);
    });
  };

  const handleFocus = () => {
    syncSelection();
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleKeyPress = (key: string) => {
    if (disabled) return;
    playSound('tap');

    if (key === 'C') {
      onChange('');
      restoreCaret(0, 0);
      return;
    }

    const el = inputRef.current;
    const isFocused = typeof document !== 'undefined' && el !== null && document.activeElement === el;
    const rawStart = isFocused ? el.selectionStart ?? selectionRef.current.start : selectionRef.current.start;
    const rawEnd = isFocused ? el.selectionEnd ?? selectionRef.current.end : selectionRef.current.end;
    const { start, end } = clampSelection(value, rawStart, rawEnd);

    if (key === '⌫') {
      if (start !== end) {
        const nextText = value.slice(0, start) + value.slice(end);
        onChange(nextText);
        restoreCaret(start, start);
      } else if (start > 0) {
        const nextText = value.slice(0, start - 1) + value.slice(start);
        onChange(nextText);
        restoreCaret(start - 1, start - 1);
      }
      return;
    }

    if (key === '( )') {
      const next = wrapOrInsertPair({ text: value, start, end }, '(', ')', MAX_NUMERIC_LENGTH);
      onChange(next.text);
      restoreCaret(next.start, next.end);
      return;
    }

    const insertVal = key === '−' ? '-' : key;
    const next = insertRawText({ text: value, start, end }, insertVal, MAX_NUMERIC_LENGTH);
    onChange(next.text);
    restoreCaret(next.start, next.end);
  };

  const isMath = variant === 'math';

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label
          htmlFor="numeric-math-input"
          className="text-xs font-extrabold font-display text-[var(--text-secondary)]"
        >
          {isMath ? 'Twoja odpowiedź:' : 'Twoja odpowiedź liczbowa:'}
        </label>

        <button
          type="button"
          onClick={() => {
            playSound('tap');
            setUseSystemKeyboard((prev) => !prev);
            setTimeout(() => inputRef.current?.focus(), 60);
          }}
          className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)] hover:border-[var(--accent-primary)] cursor-pointer select-none touch-manipulation self-start sm:self-auto"
        >
          <Keyboard className="w-3.5 h-3.5" />
          <span>
            {useSystemKeyboard
              ? isMath
                ? 'Klawiatura E8'
                : 'Przyciski cyfrowe'
              : 'Klawiatura telefonu'}
          </span>
        </button>
      </div>

      <input
        ref={inputRef}
        id="numeric-math-input"
        type="text"
        inputMode={useSystemKeyboard ? (isMath ? 'text' : 'numeric') : 'none'}
        disabled={disabled}
        value={value}
        onFocus={handleFocus}
        onClick={syncSelection}
        onKeyUp={syncSelection}
        onSelect={syncSelection}
        onChange={(e) => {
          onChange(e.target.value);
          selectionRef.current = {
            start: e.target.selectionStart ?? e.target.value.length,
            end: e.target.selectionEnd ?? e.target.value.length,
          };
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onSubmit && !disabled) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={isMath ? 'Wpisz wynik, np. 10, 3/4 lub 2x' : 'Wpisz liczbę, np. 4'}
        className="w-full min-h-[54px] px-4 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none text-lg font-extrabold font-display tabular-nums text-[var(--text-primary)]"
      />

      {!useSystemKeyboard && (
        <div
          aria-label={isMath ? 'Klawiatura matematyczna E8' : 'Klawiatura cyfrowa'}
          className="p-3 pb-3.5 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] space-y-2.5 max-w-full overflow-hidden"
        >
          {isMath && (
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-x-1.5 gap-y-2 pb-3 border-b border-[var(--border-subtle)]">
              {E8_SYMBOL_KEYS.map((sym) => (
                <button
                  key={sym.id}
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleKeyPress(sym.label)}
                  aria-label={sym.ariaLabel}
                  className={`${KEY_BASE_CLASS} ${KEY_TONE_CLASS.accent} min-h-[44px] px-0 text-sm`}
                >
                  {sym.label}
                </button>
              ))}
            </div>
          )}

          <div className={`grid gap-x-2 gap-y-2.5 ${isMath ? 'grid-cols-4' : 'grid-cols-3'}`}>
            {(isMath ? MATH_MAIN_KEYS : PLAIN_MAIN_KEYS).map((k) => {
              const isDelete = k === '⌫';
              const isClear = k === 'C';
              const isOp = k === '−' || k === ',' || k === '/' || k === '+';
              return (
                <button
                  key={k}
                  type="button"
                  disabled={disabled}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleKeyPress(k)}
                  aria-label={
                    isDelete
                      ? 'Usuń znak'
                      : isClear
                      ? 'Wyczyść odpowiedź'
                      : `Klawisz ${k}`
                  }
                  className={`${KEY_BASE_CLASS} min-h-[46px] px-0 text-base ${
                    isDelete
                      ? KEY_TONE_CLASS.danger
                      : isOp || isClear
                      ? KEY_TONE_CLASS.accent
                      : KEY_TONE_CLASS.digit
                  }`}
                >
                  {isDelete ? <Delete className="w-4 h-4" aria-hidden="true" /> : k}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
