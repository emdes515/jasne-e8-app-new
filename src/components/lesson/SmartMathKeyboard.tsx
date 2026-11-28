'use client';

import React, { useRef, useState } from 'react';
import { Keyboard, Delete } from 'lucide-react';
import { TactileButton } from '../ui/TactileButton';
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
          className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)] hover:border-[var(--accent-primary)] cursor-pointer self-start sm:self-auto"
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
          className="p-3 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] space-y-2.5"
        >
          {isMath && (
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pb-2 border-b border-[var(--border-subtle)]">
              {E8_SYMBOL_KEYS.map((sym) => (
                <TactileButton
                  key={sym.id}
                  variant="secondary"
                  size="sm"
                  disabled={disabled}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleKeyPress(sym.label)}
                  aria-label={sym.ariaLabel}
                  className="text-sm font-extrabold text-[var(--accent-text)]"
                >
                  {sym.label}
                </TactileButton>
              ))}
            </div>
          )}

          <div className={`grid gap-2 ${isMath ? 'grid-cols-4' : 'grid-cols-3'}`}>
            {(isMath ? MATH_MAIN_KEYS : PLAIN_MAIN_KEYS).map((k) => {
              const isDelete = k === '⌫';
              const isClear = k === 'C';
              const isOp = k === '−' || k === ',' || k === '/' || k === '+';
              return (
                <TactileButton
                  key={k}
                  variant={isDelete ? 'danger' : 'secondary'}
                  size="sm"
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
                  className={`min-h-[46px] text-base font-extrabold tabular-nums ${
                    isOp || isClear ? 'text-[var(--accent-text)]' : ''
                  }`}
                >
                  {isDelete ? <Delete className="w-4 h-4" /> : k}
                </TactileButton>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
